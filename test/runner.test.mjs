import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

const root = dirname(import.meta.dirname)
function run(cwd, ...args) {
  const result = spawnSync(process.execPath, ['run.cjs', ...args], { cwd, encoding: 'utf8', timeout: 10000 })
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
