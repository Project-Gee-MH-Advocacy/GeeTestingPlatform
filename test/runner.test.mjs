import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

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
  for (const file of ['browser/launch.cjs', 'journeys/private_form.cjs', 'journeys/advocacy.cjs', 'beta/run.cjs']) {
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
