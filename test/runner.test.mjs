import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import diagnose from './doctor.cjs'

const root = dirname(import.meta.dirname)
function run(cwd, ...args) {
  const result = spawnSync(process.execPath, ['run.cjs', ...args], {
    cwd, env: { ...process.env, GEE_USE_CHROME: '' }, encoding: 'utf8', timeout: 10000
  })
  assert.ifError(result.error)
  return result
}

function fixture(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'gee-runner-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  copyFileSync(join(root, 'run.cjs'), join(dir, 'run.cjs'))
  for (const [file, code] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(file)), { recursive: true })
    writeFileSync(join(dir, file), code)
  }
  return dir
}

test('help and tool list agree with the JSON matrix without running tests', () => {
  const matrix = run(root, '--matrix')
  assert.equal(matrix.status, 0)
  const { include } = JSON.parse(matrix.stdout)
  const list = run(root, '--list')
  assert.equal(list.status, 0)
  const rows = list.stdout.trim().split('\n').slice(1)
  assert.deepEqual(rows.map(row => ({
    suite: row.split(' ')[0], chromium: row.includes('Playwright Chromium')
  })), include)
  assert.match(list.stdout, /beta +JDK 21, Playwright Chromium, OpenSSL/)
  assert.match(list.stdout, /web +none/)
  for (const flag of ['--help', '-h']) {
    const help = run(root, flag)
    assert.equal(help.status, 0)
    assert.match(help.stdout, /--no-browser/)
    assert.match(help.stdout, /--doctor/)
    assert.match(help.stdout, /GEE_USE_CHROME=1/)
    assert.ok(help.stdout.endsWith(list.stdout))
    assert.doesNotMatch(help.stdout, /Running /)
  }
})

test('reject a mixed or unknown selection before running even a valid suite', () => {
  for (const bad of ['--no-browser', 'unknown', 'constructor', '--help']) {
    const result = run(root, 'web', bad)
    assert.equal(result.status, 2)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /--help/)
  }
})

test('browser-free selection matches every non-Chromium suite even if tools are missing', t => {
  const dir = fixture(t, { 'web/run.cjs': '', 'journeys/flows.cjs': '' })
  const { include } = JSON.parse(run(root, '--matrix').stdout)
  const result = spawnSync(process.execPath, ['run.cjs', '--no-browser'], {
    cwd: dir, env: { PATH: dir }, encoding: 'utf8', timeout: 10000
  })
  assert.equal(result.status, 2)
  assert.deepEqual([...result.stdout.matchAll(/^Running (\w+)$/gm)].map(match => match[1]),
    include.filter(row => !row.chromium).map(row => row.suite))
  assert.match(result.stdout, /2 passed, 0 failed, 4 blocked/)
})

test('summarise outcomes and retry only failures and blocks, with failure taking precedence', t => {
  const dir = fixture(t, {
    'web/run.cjs': 'process.exit(1)',
    'journeys/flows.cjs': 'process.exit(0)',
    'journeys/private_form.cjs': 'process.exit(2)'
  })
  const mixed = run(dir, 'forms', 'access', 'web')
  assert.equal(mixed.status, 1)
  assert.match(mixed.stdout, /access PASS \d+ ms/)
  assert.match(mixed.stdout, /1 passed, 1 failed, 1 blocked/)
  assert.match(mixed.stdout, /Rerun: node run.cjs web forms\n$/)
  const pass = run(dir, 'access')
  assert.equal(pass.status, 0)
  assert.doesNotMatch(pass.stdout, /Rerun/)
})

test('doctor checks only selected tools and rejects mixed modes before probing', () => {
  const check = (...args) => spawnSync(process.execPath, ['run.cjs', '--doctor', ...args],
    { cwd: root, env: { PATH: '' }, encoding: 'utf8', timeout: 10000 })
  const light = check('web', 'access')
  assert.equal(light.status, 0, light.stderr)
  assert.match(light.stdout, /Ready to run: node run.cjs web access/)
  assert.doesNotMatch(light.stdout, /Bash|Java|JDK|OpenSSL|Chrom|Running /)
  const local = check('--no-browser')
  assert.equal(local.status, 2)
  assert.match(local.stdout, /BLOCKED Bash/)
  assert.match(local.stdout, /BLOCKED JDK 21/)
  assert.match(local.stdout, /Blocked: agent, unit, telemetry, services/)
  assert.match(local.stdout, /Ready to run: node run.cjs web access/)
  assert.doesNotMatch(local.stdout, /Chrom|OpenSSL|Running /)
  for (const bad of ['--list', '--matrix', '--doctor', 'unknown']) {
    const result = check('web', bad)
    assert.equal(result.status, 2)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /--help/)
  }
})

test('doctor reports all missing tools and keeps unrelated suites usable', async () => {
  const suites = { web: {}, agent: { bash: true, jdk: true, javac: true },
    services: { jdk: true }, beta: { jdk: true, bash: true, openssl: true, chromium: true } }
  const tools = { bash: 'GNU bash', java: 'jdk.compiler@21.0.3', javac: 'javac 21', openssl: 'OpenSSL' }
  const calls = []
  const run = name => { calls.push(name); return tools[name] }
  const launch = async () => ({ close: async () => calls.push('closed') })
  const check = node => diagnose(suites, { node, run, launch })
  assert.deepEqual((await check('24.0.0')).ready, Object.keys(suites))
  assert.deepEqual(calls, ['bash', 'java', 'javac', 'openssl', 'closed'])
  tools.javac = 'javac 17.0.5'
  tools.openssl = ''
  assert.deepEqual((await check('24.0.0')).blocked, ['agent', 'beta'])
  tools.java = 'jdk.compiler@210'
  assert.deepEqual((await check('24.0.0')).ready, ['web'])
  assert.deepEqual((await check('22.0.0')).ready, [])
})

test('doctor launches one browser, closes it, and leaves reports and suites untouched', t => {
  const dir = browserFixture(t, `exports.chromium = { async launch(options) {
    console.log('launch', options.channel ?? 'bundled')
    return { close() { console.log('closed') } }
  } }`)
  mkdirSync(join(dir, 'reports'))
  const report = join(dir, 'reports', 'gee-contract-results.json')
  writeFileSync(report, 'previous')
  const result = spawnSync(process.execPath, ['run.cjs', '--doctor', 'forms', 'contract', 'advocacy'], {
    cwd: dir, env: { PATH: '', GEE_USE_CHROME: '1' }, encoding: 'utf8', timeout: 10000
  })
  assert.equal(result.status, 2, result.stderr)
  assert.deepEqual(result.stdout.match(/launch .+|closed/g), ['launch chrome', 'closed'])
  assert.match(result.stdout, /Blocked: contract/)
  assert.match(result.stdout, /Ready to run: GEE_USE_CHROME=1 node run.cjs forms advocacy/)
  assert.doesNotMatch(result.stdout, /Running |Bash|OpenSSL/)
  assert.equal(readFileSync(report, 'utf8'), 'previous')
})

test('doctor gives browser setup hints without revealing local error details', t => {
  const dir = browserFixture(t, "exports.chromium = { launch: async () => { throw Error('private path') } }")
  const result = run(dir, '--doctor', 'web', 'forms')
  assert.equal(result.status, 2)
  assert.match(result.stdout, /npx playwright install chromium/)
  assert.match(result.stdout, /Ready to run: node run.cjs web/)
  assert.doesNotMatch(result.stdout + result.stderr, /private path/)
  writeFileSync(join(dir, 'node_modules/playwright/index.js'),
    "throw Object.assign(new Error('missing'), { code: 'MODULE_NOT_FOUND' })")
  const missing = run(dir, '--doctor', 'forms')
  assert.equal(missing.status, 2)
  assert.match(missing.stdout, /npm ci --ignore-scripts/)
  assert.doesNotMatch(missing.stdout, /Ready to run/)
})

test('a stale report cannot turn an incomplete run into a pass', t => {
  const report = 'reports/gee-contract-results.json'
  const dir = fixture(t, { [report]: '{}', 'tests/contract.cjs': 'process.exit(0)' })
  const result = run(dir, 'contract')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /No fresh report/)
  assert.match(result.stdout, /Rerun: node run.cjs contract/)
  assert.equal(existsSync(join(dir, report)), false)
})

test('only explicit Chrome selection sets the channel and preserves launch arguments', t => {
  const dir = fixture(t, {
    'node_modules/playwright/index.js': 'exports.chromium = { launch: options => options }'
  })
  copyFileSync(join(root, 'browser/launch.cjs'), join(dir, 'launch.cjs'))
  for (const value of ['', '0', 'true', '1']) {
    const result = spawnSync(process.execPath, ['-e',
      "require('./launch.cjs')({ args: ['--mute-audio'] }).then(options => console.log(JSON.stringify(options)))"], {
      cwd: dir, env: { GEE_USE_CHROME: value }, encoding: 'utf8', timeout: 10000
    })
    assert.equal(result.status, 0, result.stderr)
    const expected = { args: ['--mute-audio'] }
    if (value === '1') expected.channel = 'chrome'
    assert.deepEqual(JSON.parse(result.stdout), expected)
  }
})

function browserFixture(t, playwright) {
  const dir = fixture(t, {
    'node_modules/playwright/index.js': playwright,
    'fixtures/guided.js': '', 'journeys/fixtures/features.css': '', 'journeys/fixtures/advocacy.css': '',
    'beta/gate.cjs': 'module.exports = () => {}', 'beta/sessions.cjs': '',
    'beta/monitoring.sh': 'exit 0', 'beta/tls.cjs': 'module.exports = () => {}'
  })
  for (const file of ['browser/launch.cjs', 'test/doctor.cjs', 'journeys/private_form.cjs', 'journeys/advocacy.cjs', 'beta/run.cjs']) {
    mkdirSync(join(dir, dirname(file)), { recursive: true })
    copyFileSync(join(root, file), join(dir, file))
  }
  return dir
}

test('missing Playwright blocks browser checks and explains how to install dependencies', t => {
  const dir = browserFixture(t, "throw Object.assign(new Error('missing'), { code: 'MODULE_NOT_FOUND' })")
  const result = run(dir, 'forms', 'advocacy', 'beta')
  assert.equal(result.status, 2, result.stderr)
  assert.match(result.stderr, /npm ci --ignore-scripts/)
  assert.match(result.stdout, /0 passed, 0 failed, 3 blocked/)
  assert.match(result.stdout, /Rerun: node run.cjs forms advocacy beta/)
})

test('a browser that cannot open blocks checks but preserves earlier beta failures', t => {
  const dir = browserFixture(t, "exports.chromium = { launch: async () => { throw Error('no browser') } }")
  const blocked = run(dir, 'forms', 'advocacy', 'beta')
  assert.equal(blocked.status, 2, blocked.stderr)
  assert.match(blocked.stderr, /npx playwright install chromium/)
  assert.match(blocked.stdout, /0 passed, 0 failed, 3 blocked/)
  writeFileSync(join(dir, 'beta/gate.cjs'), "module.exports = () => { throw Error('gate failed') }")
  const failed = run(dir, 'beta')
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /gate failed/)
  assert.match(failed.stdout, /1 failed, 0 blocked/)
})

test('a broken Chrome install stays blocked without a fallback or a lost browser choice', t => {
  const dir = browserFixture(t, `exports.chromium = { async launch(options) {
    if (options.channel !== 'chrome') throw Error('unexpected fallback')
    throw Error('missing chrome executable')
  } }`)
  const result = spawnSync(process.execPath, ['run.cjs', 'forms'], {
    cwd: dir, env: { ...process.env, GEE_USE_CHROME: '1' }, encoding: 'utf8', timeout: 10000
  })
  assert.equal(result.status, 2, result.stderr)
  assert.match(result.stderr, /Chrome could not start/)
  assert.match(result.stderr, /missing chrome executable/)
  assert.match(result.stdout, /Rerun: GEE_USE_CHROME=1 node run.cjs forms/)
})

test('errors after launch still fail the suite', t => {
  const dir = browserFixture(t, `exports.chromium = { launch: async () => ({
    newPage() { throw Error('page failed') }, close() {}
  }) }`)
  const result = run(dir, 'forms')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /page failed/)
  assert.match(result.stdout, /forms FAIL/)
})

test('Chrome retries retain the selection only for suites needing a browser', t => {
  const dir = fixture(t, { 'journeys/private_form.cjs': 'process.exit(2)', 'web/run.cjs': 'process.exit(1)' })
  for (const [suite, status, prefix] of [['forms', 2, 'GEE_USE_CHROME=1 '], ['web', 1, '']]) {
    const result = spawnSync(process.execPath, ['run.cjs', suite], {
      cwd: dir, env: { ...process.env, GEE_USE_CHROME: '1' }, encoding: 'utf8', timeout: 10000
    })
    assert.equal(result.status, status)
    assert.ok(result.stdout.endsWith(`Rerun: ${prefix}node run.cjs ${suite}\n`))
  }
})
