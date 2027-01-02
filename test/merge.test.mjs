import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { needsBackend, publish, runChecks, validate } from './merge.mjs'

test('check the candidate repository and stop when any test fails', () => {
  for (const repo of ['GeeBackendService', 'GeeAwsInfrastructureCDK', 'GeeAgentMCP', 'GeeFrontendWebApplication',
    'GeeTestingPlatform', 'GeeAgentPatientJourneyTests', 'GeeAgentIntegrationTests', 'GeeDeveloperTools']) {
    const calls = []
    runChecks(repo, 'lib', (...args) => calls.push(args))
    assert.deepEqual(calls[0], ['java', 'test/ScriptTests.java', '../' + repo])
    assert.deepEqual(calls[1], ['java', 'test/JavaCoverage.java', 'lib', repo])
    assert.equal(calls.some(call => call.includes('modules/source-finder.browser.mjs')),
      repo === 'GeeFrontendWebApplication' || repo === 'GeeTestingPlatform')
    assert.equal(needsBackend(repo), ['GeeAgentIntegrationTests', 'GeeAgentPatientJourneyTests'].includes(repo))
    assert.deepEqual(calls.filter(call => call.some(arg => arg.endsWith('/test/run.mjs'))),
      repo === 'GeeAgentIntegrationTests' ? [['node', '../GeeAgentIntegrationTests/test/run.mjs']] : [])
    assert.deepEqual(calls.filter(call => call.some(arg => arg.endsWith('journeys.test.mjs'))),
      repo === 'GeeAgentPatientJourneyTests'
        ? [['node', '--test', '../GeeAgentPatientJourneyTests/test/journeys.test.mjs']] : [])
    assert.deepEqual(calls.filter(([command]) => command === 'npm'),
      ['GeeDeveloperTools', 'GeeAwsInfrastructureCDK'].includes(repo)
        ? [['npm', '--prefix', '../' + repo, 'test']] : [])
    assert.deepEqual(calls.filter(call => call.some(arg => arg.startsWith('ci/'))),
      repo === 'GeeBackendService'
        ? [['node', '--test', 'ci/site-release.test.cjs', 'ci/dev-workers/test.cjs', 'ci/dev-web/deploy.test.cjs']] : [])
    assert.ok(calls.every(([command]) => ['java', 'node', 'bash', 'npm'].includes(command)))
    for (let fail = 0; fail < calls.length; fail++) {
      let step = 0
      const states = []
      assert.throws(() => publish(() => 'same', () => runChecks(repo, 'lib', () => {
        if (step++ === fail) throw Error('failed test')
      }), state => states.push(state)), /failed test/)
      assert.deepEqual(states, ['pending', 'failure'])
      assert.equal(step, fail + 1)
    }
  }
  assert.throws(() => runChecks('../other', 'lib', () => {}), /Unknown/)
})

test('publish only for the same open request, repository, head and base', () => {
  const repo = 'GeeAgentMCP'
  const pr = { state: 'open', base: { ref: 'main', sha: 'a'.repeat(40),
    repo: { full_name: 'Project-Gee-MH-Advocacy/' + repo } }, head: { sha: 'b'.repeat(40) } }
  let main = 'c'.repeat(40)
  const inspect = () => validate(pr, repo, 'b'.repeat(40), main)
  assert.equal(inspect(), main)
  const states = []
  const report = state => states.push(state)
  publish(inspect, () => {}, report)
  assert.deepEqual(states, ['pending', 'success'])
  assert.throws(() => validate(pr, 'GeeBackendService', pr.head.sha, main))
  assert.throws(() => validate(pr, repo, 'c'.repeat(40), main))
  assert.throws(() => validate({ ...pr, state: 'closed' }, repo, pr.head.sha, main))
  for (const change of [() => { main = 'd'.repeat(40) }, () => { pr.head.sha = 'e'.repeat(40) }]) {
    states.length = 0
    assert.throws(() => publish(inspect, change, report))
    assert.deepEqual(states, ['pending', 'failure'])
  }
  states.length = 0
  assert.throws(() => publish(inspect, () => {}, report))
  assert.deepEqual(states, [])
})

test('only publish backend-dependent suites tested against the same current backend', () => {
  const sha = 'a'.repeat(40)
  const backend = { sha, checkout: () => sha, main: () => sha }
  const states = []
  const run = check => publish(() => 'base', check, (state, detail) => {
    states.push(state)
    if (state === 'success') assert.ok(detail.includes(sha))
  }, backend)
  run(() => {})
  assert.deepEqual(states, ['pending', 'success'])
  for (const read of ['checkout', 'main']) {
    states.length = 0
    assert.throws(() => run(() => { backend[read] = () => 'b'.repeat(40) }), /backend/i)
    assert.deepEqual(states, ['pending', 'failure'])
    states.length = 0
    assert.throws(() => run(() => assert.fail('stale backend ran')), /backend/i)
    assert.deepEqual(states, [])
    backend[read] = () => sha
  }
})

test('real script runner rejects unpaired scripts, including extensionless launchers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gee-pair-'))
  try {
    execFileSync('git', ['init', '--quiet', dir])
    for (const [file, name] of [['backup.sh', 'BackupSh'], ['check.bash', 'CheckBash'], ['go', 'Go']]) {
      const path = join(dir, file)
      writeFileSync(path, '#!/usr/bin/env bash\nexit 0\n')
      assert.throws(() => execFileSync('java', ['test/ScriptTests.java', dir], { stdio: 'pipe' }),
        error => error.stderr.toString().includes('needs test/scripts/' + name + 'Test.java for ' + file))
      rmSync(path)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
