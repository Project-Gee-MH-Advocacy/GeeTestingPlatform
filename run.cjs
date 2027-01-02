'use strict'

const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const suites = {
  agent: { args: ['bash', 'agent/test.sh'], jdk: true, javac: true },
  web: { args: [process.execPath, 'web/run.cjs'] },
  unit: { args: ['bash', 'tests/gateway.sh', 'unit'], jdk: true },
  access: { args: [process.execPath, 'journeys/flows.cjs'] },
  forms: { args: [process.execPath, 'journeys/private_form.cjs'], chromium: true },
  advocacy: { args: [process.execPath, 'journeys/advocacy.cjs'], chromium: true },
  telemetry: { args: ['bash', 'telemetry/run.sh'], jdk: true },
  services: { args: ['java', 'services/Run.java'], jdk: true },
  browser: { args: [process.execPath, 'browser/run.cjs'], chromium: true },
  beta: { args: [process.execPath, 'beta/run.cjs'], chromium: true, jdk: true, bash: true, openssl: true },
  dashboard: { args: [process.execPath, 'dashboard/run.cjs'], chromium: true, jdk: true, bash: true },
  contract: {
    args: [process.execPath, 'tests/contract.cjs'], jdk: true,
    chromium: true,
    report: 'gee-contract-results.json', variable: 'GEE_REPORT'
  },
  guidance: {
    args: ['bash', 'tests/gateway.sh', 'guidance'], jdk: true,
    chromium: true,
    report: 'gee-guidance-results.json', variable: 'GUIDE_REPORT'
  }
}

let chosen = process.argv.slice(2)
const names = Object.keys(suites)
const usesBash = spec => spec.args[0] === 'bash' || spec.bash
if (chosen.length === 1 && ['--help', '-h', '--list'].includes(chosen[0])) {
  if (chosen[0] !== '--list') {
    console.log('Usage: node run.cjs [suite ... | --no-browser | --list | --matrix]')
    console.log('       node run.cjs --doctor [suite ... | --no-browser]')
    console.log('Use --doctor to check tools without running suites or changing reports.')
    console.log('Run all suites with no arguments. Use --no-browser to run only suites without Chromium.')
    console.log('Use --list for requirements or --matrix for JSON. Neither runs tests.')
    console.log('Set GEE_USE_CHROME=1 to use installed Chrome with Playwright instead of its Chromium download.')
    console.log('Exit codes: 0 passed, 1 failed, 2 blocked or invalid selection.\n')
  }
  console.log('Suite        Requirements beyond Node.js 24')
  for (const [name, spec] of Object.entries(suites)) {
    const needs = [spec.jdk && 'JDK 21', spec.chromium && 'Playwright Chromium', spec.openssl && 'OpenSSL',
      usesBash(spec) && 'Bash']
    console.log(name.padEnd(12), needs.filter(Boolean).join(', ') || 'none')
  }
  process.exit(0)
}
// Derive CI selection and setup from the same definitions as the local default run.
if (chosen.length === 1 && chosen[0] === '--matrix') {
  const include = Object.entries(suites).map(([suite, spec]) => {
    const entry = spec.args.find(arg => /\.(?:cjs|java|sh)$/.test(arg))
    if (!/^[a-z][a-z0-9-]*$/.test(suite) || !entry || !fs.existsSync(path.join(__dirname, entry))) {
      throw new Error('Invalid suite or missing entry point for ' + suite)
    }
    return {
      suite,
      chromium: Boolean(spec.chromium)
    }
  })
  console.log(JSON.stringify({ include }))
  process.exit(0)
}
const doctor = chosen[0] === '--doctor'
if (doctor) chosen.shift()
if (!chosen.length) chosen = names
if (chosen.length === 1 && chosen[0] === '--no-browser') {
  chosen = names.filter(name => !suites[name].chromium)
}
if (chosen.some(name => !Object.hasOwn(suites, name))) {
  console.error('Choose one or more of', names.join(', '))
  console.error('Run node run.cjs --help for usage and requirements.')
  process.exit(2)
}

if (doctor) {
  const selected = Object.fromEntries(chosen.map(name => [name, { ...suites[name], bash: usesBash(suites[name]) }]))
  require('./test/doctor.cjs')(selected).then(result => {
    for (const line of result.messages) console.log(line)
    if (result.blocked.length) {
      console.log('Blocked:', result.blocked.join(', '))
      process.exitCode = 2
    }
    if (result.ready.length) {
      const chrome = process.env.GEE_USE_CHROME === '1' && result.ready.some(name => suites[name].chromium)
      console.log('Ready to run:', chrome ? 'GEE_USE_CHROME=1 node run.cjs' : 'node run.cjs', result.ready.join(' '))
    }
  })
  return
}

const failed = []
const blocked = []
for (const name of chosen) {
  const { args: [command, ...args], variable, report } = suites[name]
  const env = { ...process.env }
  // Always run the contributor version without an inherited private checkout.
  delete env.GEE_SOURCE_ROOT
  const output = report && path.join(__dirname, 'reports', report)
  if (output) {
    fs.mkdirSync(path.dirname(output), { recursive: true })
    fs.rmSync(output, { force: true })
    env[variable] = output
  }
  console.log('\nRunning', name)
  const start = performance.now()
  const result = spawnSync(command, args, { cwd: __dirname, stdio: 'inherit', env, timeout: 600000 })
  if (result.error) console.error(result.error.message)
  let code = result.status ?? 2
  if (output && !fs.existsSync(output)) {
    console.error('Incomplete suite. No fresh report for', name)
    code = 2
  }
  const elapsed = Math.round(performance.now() - start)
  console.log(name, code === 0 ? 'PASS' : code === 1 ? 'FAIL' : 'BLOCKED', elapsed, 'ms')
  if (code === 1) failed.push(name)
  else if (code !== 0) blocked.push(name)
}
const passed = chosen.length - failed.length - blocked.length
console.log('\nSuites:', passed, 'passed,', failed.length, 'failed,', blocked.length, 'blocked')
if (failed.length) console.log('Failed:', failed.join(', '))
if (blocked.length) console.log('Blocked:', blocked.join(', '))
const retry = [...failed, ...blocked]
if (retry.length) {
  const chrome = process.env.GEE_USE_CHROME === '1' && retry.some(name => suites[name].chromium)
  console.log('Rerun:', chrome ? 'GEE_USE_CHROME=1 node run.cjs' : 'node run.cjs', retry.join(' '))
}
process.exitCode = failed.length ? 1 : blocked.length ? 2 : 0
