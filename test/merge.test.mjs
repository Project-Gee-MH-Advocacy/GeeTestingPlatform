import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dependencies, needsBackend, publish, runChecks, validate } from './merge.mjs'

function cli(...args) {
  // No git, Java or GitHub CLI available. Help and planning must work offline.
  const result = spawnSync(process.execPath, [join(import.meta.dirname, 'merge.mjs'), ...args], {
    env: { PATH: '' }, encoding: 'utf8', timeout: 10000
  })
  assert.ifError(result.error)
  return result
}

test('show help and a plan from the same checks the runner would execute', () => {
  const help = cli('--help')
  assert.equal(help.status, 0)
  assert.match(help.stdout, /--plan REPO/)
  assert.match(help.stdout, /--publish PR_NUMBER/)
  assert.equal(cli('-h').stdout, help.stdout)
  const list = cli('--list')
  assert.equal(list.status, 0)
  const repos = list.stdout.trim().split('\n')
  assert.ok(repos.includes('GeeTestingPlatform') && repos.includes('GeeDeveloperTools'))
  assert.deepEqual(repos, [...new Set(repos)].sort())
  for (const repo of repos) {
    const result = cli('--plan', repo)
    assert.equal(result.status, 0, result.stderr)
    const commands = []
    runChecks(repo, 'JACOCO_LIB', (...args) => {
      const cwd = args.some(arg => arg.startsWith('ci/')) ? 'GeeBackendService' : 'GeeTestingPlatform'
      commands.push(`${commands.length + 1}. [${cwd}] ${args.join(' ')}`)
    })
    assert.deepEqual(result.stdout.trim().split('\n').slice(1), commands)
    assert.match(result.stdout, /No checks run/)
    assert.equal(result.stderr, '')
  }
})

test('the shell and coverage runners list the same repositories without starting checks', () => {
  const list = cli('--list')
  assert.equal(list.status, 0)
  const options = { encoding: 'utf8', timeout: 30000 }
  for (const script of ['ScriptTests.java', 'JavaCoverage.java']) {
    const file = join(import.meta.dirname, script)
    const names = execFileSync('java', [file, '--list'], options)
    assert.equal(names.replaceAll('\r\n', '\n'), list.stdout, script)
    const help = execFileSync('java', [file, '--help'], options)
    assert.match(help, /Usage: java test\//)
    assert.match(help, /--list/)
    assert.match(help, /--all/)
  }
})

test('reject invalid plans and publication arguments without running checks', () => {
  for (const args of [[], ['--plan'], ['--plan', '../other'], ['--list', 'GeeAgentMCP'],
    ['--plan', 'GeeAgentMCP', '--publish', '1'], ['lib', 'GeeAgentMCP', '--publish', '0'],
    ['lib', 'GeeAgentMCP', '--publish', '1', 'extra'], ['lib', 'GeeAgentMCP', 'unexpected']]) {
    const result = cli(...args)
    assert.equal(result.status, 2, args.join(' '))
    assert.match(result.stderr, /--help/)
    assert.doesNotMatch(result.stderr, /AssertionError|ENOENT/)
    assert.equal(result.stdout, '')
  }
})

test('explain a missing JaCoCo installation before starting tests or posting a status', () => {
  for (const path of [import.meta.dirname, join(import.meta.dirname, 'missing-lib')]) {
    const result = cli(path, 'GeeTestingPlatform', '--publish', '1')
    assert.equal(result.status, 2)
    assert.match(result.stderr, /JaCoCo.*jacocoagent\.jar.*jacococli\.jar/)
    assert.doesNotMatch(result.stderr, /ENOENT|AssertionError/)
    assert.equal(result.stdout, '')
  }
})

test('a missing sibling checkout names the project before Git or Java runs', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gee-plan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const folder = join(dir, 'GeeTestingPlatform', 'test')
  mkdirSync(folder, { recursive: true })
  const script = join(folder, 'merge.mjs')
  copyFileSync(join(import.meta.dirname, 'merge.mjs'), script)
  for (const jar of ['jacocoagent.jar', 'jacococli.jar']) writeFileSync(join(dir, jar), '')
  const result = spawnSync(process.execPath, [script, dir, 'GeeDeveloperTools'], {
    env: { PATH: '' }, encoding: 'utf8', timeout: 10000
  })
  assert.equal(result.status, 2)
  assert.match(result.stderr, /GeeDeveloperTools beside GeeTestingPlatform/)
  assert.equal(result.stdout, '')
})

test('check the candidate repository and stop when any test fails', () => {
  for (const repo of ['GeeBackendService', 'GeeAwsInfrastructureCDK', 'GeeAgentMCP', 'GeeFrontendWebApplication',
    'GeeTestingPlatform', 'GeeAgentPatientJourneyTests', 'GeeAgentIntegrationTests', 'GeeDeveloperTools',
    'GeeTechnicalDocumentation']) {
    const calls = []
    runChecks(repo, 'lib', (...args) => calls.push(args))
    assert.deepEqual(calls[0], ['java', 'test/ScriptTests.java', '../' + repo])
    assert.deepEqual(calls[1], ['java', 'test/JavaCoverage.java', 'lib', repo])
    const docs = [
      ['node', '../GeeTechnicalDocumentation/documentation/scripts/check-docs.mjs'],
      ['node', '../GeeTechnicalDocumentation/documentation/scripts/request-flow.mjs', '--check']
    ]
    assert.deepEqual(calls.filter(call => call.some(arg => arg.includes('/documentation/scripts/'))),
      repo === 'GeeTechnicalDocumentation' ? docs : [])
    assert.equal(calls.some(call => call.includes('modules/source-finder.browser.mjs')),
      repo === 'GeeFrontendWebApplication' || repo === 'GeeTestingPlatform')
    assert.equal(needsBackend(repo), ['GeeAgentIntegrationTests', 'GeeAgentPatientJourneyTests'].includes(repo))
    assert.deepEqual(calls.filter(call => call.includes('test/patient.mjs')),
      repo === 'GeeBackendService' ? [['node', 'test/patient.mjs']] : [])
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
  const backend = { repo: 'GeeBackendService', sha, checkout: () => sha, main: () => sha }
  const states = []
  const run = check => publish(() => 'base', check, (state, detail) => {
    states.push(state)
    if (state === 'success') assert.ok(detail.includes(sha))
  }, [backend])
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

test('check both suites against their current main before and after a backend run', () => {
  const names = dependencies('GeeBackendService')
  assert.deepEqual(names, ['GeeAgentIntegrationTests', 'GeeAgentPatientJourneyTests'])
  for (const name of names) {
    assert.deepEqual(dependencies(name), ['GeeBackendService'])
    for (const source of ['checkout', 'main']) {
      const inputs = names.map((repo, index) => {
        const sha = String(index).repeat(40)
        return { repo, sha, checkout: () => sha, main: () => sha }
      })
      const states = []
      const run = check => publish(() => 'base', check, (state, detail) => {
        states.push(state)
        if (state === 'success') {
          for (const input of inputs) assert.ok(detail.includes(input.sha.slice(0, 12)))
        }
      }, inputs)
      run(() => {})
      assert.deepEqual(states, ['pending', 'success'])
      states.length = 0
      assert.throws(() => run(() => { inputs.find(i => i.repo === name)[source] = () => 'stale' }), new RegExp(name))
      assert.deepEqual(states, ['pending', 'failure'])
      states.length = 0
      assert.throws(() => run(() => assert.fail('stale suite ran')), new RegExp(name))
      assert.deepEqual(states, [])
    }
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
