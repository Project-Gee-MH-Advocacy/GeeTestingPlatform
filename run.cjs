'use strict'

const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const python = process.env.TEST_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const suites = {
  agent: { args: ['bash', 'agent/test.sh'] },
  web: { args: [process.execPath, 'web/run.cjs'] },
  unit: { args: [python, '-B', 'tests/test_gateway.py'] },
  access: { args: [process.execPath, 'journeys/flows.cjs'] },
  forms: { args: [process.execPath, 'journeys/private_form.cjs'], chromium: true },
  advocacy: { args: [process.execPath, 'journeys/advocacy.cjs'], chromium: true },
  telemetry: { args: [python, '-B', 'telemetry/run.py'] },
  services: { args: [python, '-B', 'services/run.py'], serviceDependencies: true },
  browser: { args: [process.execPath, 'browser/run.cjs'], chromium: true },
  beta: { args: [process.execPath, 'beta/run.cjs'], chromium: true, serviceDependencies: true },
  dashboard: { args: [process.execPath, 'dashboard/run.cjs'], chromium: true, python: true },
  contract: {
    args: [process.execPath, 'tests/contract.cjs'],
    chromium: true, python: true,
    report: 'gee-contract-results.json', variable: 'GEE_REPORT'
  },
  guidance: {
    args: [python, '-B', 'tests/gateway.py'],
    chromium: true,
    report: 'gee-guidance-results.json', variable: 'GUIDE_REPORT'
  }
}

const chosen = process.argv.slice(2)
// Derive CI selection and setup from the same definitions as the local default run.
if (chosen.length === 1 && chosen[0] === '--matrix') {
  const include = Object.entries(suites).map(([suite, spec]) => {
    const entry = spec.args.find(arg => /\.(?:cjs|py|sh)$/.test(arg))
    if (!/^[a-z][a-z0-9-]*$/.test(suite) || !entry || !fs.existsSync(path.join(__dirname, entry))) {
      throw new Error('Invalid suite or missing entry point for ' + suite)
    }
    return {
      suite,
      python: Boolean(spec.args[0] === python || spec.python || spec.serviceDependencies),
      services: Boolean(spec.serviceDependencies),
      chromium: Boolean(spec.chromium)
    }
  })
  console.log(JSON.stringify({ include }))
  process.exit(0)
}
if (!chosen.length) chosen.push(...Object.keys(suites))
if (chosen.some(name => !Object.hasOwn(suites, name))) {
  console.error('Choose one or more of', Object.keys(suites).join(', '))
  process.exit(2)
}

let status = 0
for (const name of chosen) {
  const { args: [command, ...args], variable, report } = suites[name]
  const env = { ...process.env, TEST_PYTHON: python, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1' }
  // Always run the contributor version without an inherited private checkout.
  delete env.GEE_SOURCE_ROOT
  const output = report && path.join(__dirname, 'reports', report)
  if (output) {
    fs.mkdirSync(path.dirname(output), { recursive: true })
    fs.rmSync(output, { force: true })
    env[variable] = output
  }
  console.log('\nRunning', name)
  const result = spawnSync(command, args, { cwd: __dirname, stdio: 'inherit', env, timeout: 600000 })
  if (result.error) console.error(result.error.message)
  let code = result.status ?? 2
  if (output && !fs.existsSync(output)) {
    console.error('Incomplete suite. No fresh report for', name)
    code = 2
  }
  console.log(name, code === 0 ? 'PASS' : code === 1 ? 'FAIL' : 'BLOCKED')
  if (code === 1) status = 1
  else if (code !== 0 && !status) status = 2
}
process.exitCode = status
