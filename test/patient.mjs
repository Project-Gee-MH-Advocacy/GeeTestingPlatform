// One offline gate for the backend candidate, a release rehearsal or a build worker.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { run } from 'node:test'

const root = resolve(import.meta.dirname, '../..')
export const suites = ['GeeAgentIntegrationTests', 'GeeAgentPatientJourneyTests']

export function verifyInputs(revisions, read) {
  for (const [repo, sha] of revisions) {
    assert.equal(read(repo), sha, repo + ' changed during patient tests')
  }
}

// A successful Node exit alone also permits empty, skipped and todo tests.
export async function requireJourneys(events, log = console.log) {
  const phone = new Set(), desktop = new Set()
  const checks = new Set()
  const failures = []
  for await (const { type, data } of events) {
    if (type === 'test:fail' || (type === 'test:pass' && (data.skip || data.todo))) {
      failures.push(new Error('Incomplete patient test: ' + data.name, { cause: data.details?.error }))
    }
    if (type !== 'test:pass') continue
    const match = /^(390|1280)px · (.+)$/.exec(data.name)
    if (match) {
      const names = match[1] === '390' ? phone : desktop
      if (names.has(match[2])) failures.push(new Error('Duplicate journey: ' + data.name))
      names.add(match[2])
      if (names.size % 25 === 0) log(match[1] + 'px · ' + names.size + ' journeys checked')
    }
    if (data.name === 'Check the chat at 390px' || data.name === 'Check the chat at 1280px') checks.add(data.name)
  }
  if (failures.length) throw new AggregateError(failures, 'Patient tests failed, repeated or skipped')
  assert.ok(phone.size >= 75, 'Missing required phone journeys')
  assert.deepEqual(phone, desktop, 'Phone and desktop journeys differ')
  assert.equal(checks.size, 2, 'Missing accessibility or visual checks')
  log(phone.size + ' journeys passed at each width, plus both chat checks')
}

async function main() {
  function revision(repo) {
    const git = (...args) => execFileSync('git', args, { cwd: resolve(root, repo), encoding: 'utf8' }).trim()
    assert.equal(realpathSync(git('rev-parse', '--show-toplevel')), resolve(root, repo), 'Expected checkout ' + repo)
    assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Use a clean ' + repo)
    return git('rev-parse', 'HEAD')
  }
  const inputs = ['GeeBackendService', ...suites].map(repo => [repo, revision(repo)])
  for (const [repo, sha] of inputs) console.log(repo, sha)
  execFileSync(process.execPath, [resolve(root, suites[0], 'test/run.mjs')], {
    stdio: 'inherit', timeout: 300000
  })
  verifyInputs(inputs, revision)
  await requireJourneys(run({
    files: [resolve(root, suites[1], 'test/journeys.test.mjs'), resolve(import.meta.dirname, 'patient-browser.mjs')],
    concurrency: 1
  }))
  verifyInputs(inputs, revision)
}

if (import.meta.main) await main()
