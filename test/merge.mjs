// Run locally on a reviewed checkout. Only the explicit publisher talks to GitHub.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync, statSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const platform = dirname(dirname(fileURLToPath(import.meta.url)))
const owner = 'Project-Gee-MH-Advocacy'
const context = 'Gee / merge tests'
const journeys = 'GeeAgentPatientJourneyTests'
const integration = 'GeeAgentIntegrationTests'
export const needsBackend = repo => repo === journeys || repo === integration
export const dependencies = repo => repo === 'GeeBackendService' ? [integration, journeys]
  : needsBackend(repo) ? ['GeeBackendService'] : []
const repos = new Set(['GeeAgentBusinessLogicImpl', 'GeeAgentFactChecker', 'GeeAgentMCP', 'GeeAgentOrchestrator',
  integration, journeys, 'GeeAgentTelemetry', 'GeeAwsInfrastructureCDK', 'GeeBackendService', 'GeeDeveloperTools',
  'GeeFrontendWebApplication',
  'GeeLargeLanguageModelPrompts', 'GeePrivacySafeguards', 'GeeTechnicalDocumentation', 'GeeTestingPlatform'])

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
}

function clean(cwd) {
  assert.equal(realpathSync(git(cwd, 'rev-parse', '--show-toplevel')), realpathSync(cwd))
  assert.equal(git(cwd, 'status', '--porcelain', '--untracked-files=all'), '', 'Uncommitted files in ' + cwd)
  return git(cwd, 'rev-parse', 'HEAD')
}

export function validate(pr, repo, sha, main) {
  assert.equal(pr.state, 'open', 'Pull request is closed')
  assert.equal(pr.base.repo.full_name, owner + '/' + repo)
  assert.equal(pr.base.ref, 'main')
  assert.equal(pr.head.sha, sha, 'Check out the exact pull request head')
  // GitHub can still show the base from when the request was opened.
  assert.match(main, /^[0-9a-f]{40}$/)
  return main
}

export function runChecks(repo, lib, run) {
  assert.ok(repos.has(repo), 'Unknown Project Gee repository')
  run('java', 'test/ScriptTests.java', '../' + repo)
  run('java', 'test/JavaCoverage.java', lib, repo)
  if (repo === 'GeeAwsInfrastructureCDK') {
    run('npm', '--prefix', '../GeeAwsInfrastructureCDK', 'test')
  }
  if (repo === 'GeeBackendService') {
    run('node', '--test', 'ci/site-release.test.cjs', 'ci/dev-workers/test.cjs', 'ci/dev-web/deploy.test.cjs')
    run('node', 'test/patient.mjs')
  }
  if (repo === 'GeeDeveloperTools') {
    run('npm', '--prefix', '../GeeDeveloperTools', 'test')
  }
  if (repo === 'GeeTechnicalDocumentation') {
    // These scripts resolve their assets relative to the reviewed checkout.
    // Without --check the request diagram generator would rewrite the files.
    run('node', '../GeeTechnicalDocumentation/documentation/scripts/check-docs.mjs')
    run('node', '../GeeTechnicalDocumentation/documentation/scripts/request-flow.mjs', '--check')
  }
  if (repo === journeys) {
    run('node', '--test', '../GeeAgentPatientJourneyTests/test/journeys.test.mjs')
  }
  if (repo === integration) {
    run('node', '../GeeAgentIntegrationTests/test/run.mjs')
  }
  if (repo === 'GeeTestingPlatform') {
    run('node', '--test', 'test/merge.test.mjs', 'test/runner.test.mjs', 'test/patient.test.mjs')
    run('node', 'web/run.cjs')
  }
  if (repo === 'GeeFrontendWebApplication' || repo === 'GeeTestingPlatform') {
    run('bash', 'modules/check.sh')
    run('node', '--test', 'modules/source-finder.browser.mjs')
  }
}

export function publish(inspect, check, report, inputs = []) {
  const verify = () => {
    const base = inspect()
    for (const input of inputs) {
      assert.equal(input.checkout(), input.sha, input.repo + ' changed during tests')
      assert.equal(input.main(), input.sha, 'Run tests against the current ' + input.repo + ' main')
    }
    return base
  }
  const base = verify()
  report('pending', 'Running local checks on the reviewed commit')
  try {
    check()
    assert.equal(verify(), base, 'Base changed during checks. Rebase and rerun.')
  } catch (error) {
    report('failure', 'Checks failed or revision changed. Review the local output.')
    throw error
  }
  if (inputs.length === 2) {
    report('success', 'Backend and patient tests passed. Integration ' + inputs[0].sha.slice(0, 12)
      + ', journeys ' + inputs[1].sha.slice(0, 12))
  } else {
    report('success', inputs.length
      ? 'All required tests passed with GeeBackendService ' + inputs[0].sha
      : 'Java coverage and script tests passed for this revision. Web checks where applicable.')
  }
}

// The release tests read workflow and policy files relative to the backend root.
function runsInTarget(repo, tool, args) {
  return repo === 'GeeBackendService' && tool === 'node' && args[0] === '--test'
}

function usageError(message) {
  console.error(message)
  console.error('Run node test/merge.mjs --help for usage or --list for repository names.')
  process.exitCode = 2
}

function main(args) {
  const [library, repo, flag, number] = args
  if (args.length === 1 && ['--help', '-h'].includes(library)) {
    console.log(`Usage: node test/merge.mjs JACOCO_LIB REPO [--publish PR_NUMBER]

  --list        List supported repositories.
  --plan REPO   Show the checks for one repository without running them.

Run from GeeTestingPlatform with Node.js 24 and JDK 21. Keep sibling checkouts
under their GitHub names. JACOCO_LIB is the JaCoCo 0.8.16 lib directory.
See README.md for each repository's dependencies.

Checks run locally. Only --publish writes a GitHub status for an open pull
request. It requires gh and clean checkouts at the reviewed revisions.`)
    return
  }
  if (args.length === 1 && library === '--list') {
    console.log([...repos].sort().join('\n'))
    return
  }
  if (library === '--plan' && args.length === 2 && repos.has(repo)) {
    console.log(`Plan for ${repo}. No checks run or status posted.`)
    let step = 0
    runChecks(repo, 'JACOCO_LIB', (tool, ...args) => {
      const cwd = runsInTarget(repo, tool, args) ? repo : 'GeeTestingPlatform'
      console.log(`${++step}. [${cwd}]`, tool, ...args)
    })
    return
  }
  const publishArgs = args.length === 4 && flag === '--publish' && /^[1-9][0-9]*$/.test(number)
  if (!library || library.startsWith('--') || !repos.has(repo) || (args.length !== 2 && !publishArgs)) {
    return usageError('Expected a JaCoCo directory and a supported repository, optionally followed by --publish PR_NUMBER.')
  }
  if (process.versions.node.split('.')[0] !== '24') return usageError('Use Node.js 24.')
  const hasFile = path => statSync(path, { throwIfNoEntry: false })?.isFile()
  if (!['jacocoagent.jar', 'jacococli.jar'].every(file => hasFile(join(library, file)))) {
    return usageError('Use the JaCoCo 0.8.16 lib directory containing jacocoagent.jar and jacococli.jar.')
  }
  const target = resolve(platform, '..', repo)
  for (const name of [repo, ...dependencies(repo)]) {
    if (!statSync(resolve(platform, '..', name, '.git'), { throwIfNoEntry: false })) {
      return usageError(`Expected a Git checkout named ${name} beside GeeTestingPlatform.`)
    }
  }
  const lib = realpathSync(library)
  const sha = git(target, 'rev-parse', 'HEAD')
  const runner = git(platform, 'rev-parse', 'HEAD')
  console.log('Checking', repo, sha, 'with GeeTestingPlatform', runner)

  function check() {
    const home = mkdtempSync(join(tmpdir(), 'gee-merge-'))
    try {
      const env = { HOME: home, TMPDIR: home, LANG: 'en_US.UTF-8', PATH: process.env.PATH,
        AWS_EC2_METADATA_DISABLED: 'true', npm_config_update_notifier: 'false' }
      for (const key of ['JAVA_HOME', 'GEE_USE_CHROME', 'PLAYWRIGHT_BROWSERS_PATH']) {
        if (process.env[key]) env[key] = process.env[key]
      }
      const cache = process.platform === 'darwin' ? join(homedir(), 'Library', 'Caches')
        : process.env.XDG_CACHE_HOME || join(homedir(), '.cache')
      env.PLAYWRIGHT_BROWSERS_PATH ??= join(cache, 'ms-playwright')
      runChecks(repo, lib, (tool, ...args) => {
        if (tool === 'java') args.unshift('-Djava.io.tmpdir=' + home)
        const cwd = runsInTarget(repo, tool, args) ? target : platform
        execFileSync(tool === 'node' ? process.execPath : tool, args,
          { cwd, env, stdio: 'inherit', timeout: 1200000 })
      })
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }

  if (!flag) return check()
  // Never derive a status destination or a shell command from pull request text.
  const api = (...args) => JSON.parse(execFileSync('gh', ['api', '--hostname', 'github.com',
    ...args], { encoding: 'utf8', timeout: 30000 }))
  const path = 'repos/' + owner + '/' + repo
  const inputs = dependencies(repo).map(name => {
    const checkout = () => clean(resolve(platform, '..', name))
    return { repo: name, sha: checkout(), checkout,
      main: () => api('repos/' + owner + '/' + name + '/git/ref/heads/main').object.sha }
  })
  publish(() => {
    assert.equal(clean(target), sha, 'Candidate changed during tests')
    assert.equal(clean(platform), runner, 'Test runner changed during tests')
    const base = validate(api(path + '/pulls/' + number), repo, sha, api(path + '/git/ref/heads/main').object.sha)
    git(target, 'merge-base', '--is-ancestor', base, sha)
    return base
  }, check, (state, description) => {
    const result = api(path + '/statuses/' + sha, '--method', 'POST',
      '-f', 'context=' + context, '-f', 'state=' + state, '-f', 'description=' + description)
    assert.equal(result.state, state)
    assert.equal(result.context, context)
    console.log(context, state, sha)
  }, inputs)
}

if (import.meta.main) main(process.argv.slice(2))
