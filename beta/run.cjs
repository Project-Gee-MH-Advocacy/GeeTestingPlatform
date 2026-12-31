'use strict'

const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const { access, operator } = require('./sessions.cjs')

async function check(name, fn) {
  try {
    await fn()
    console.log('PASS beta', name)
  } catch (error) {
    console.error('FAIL beta', name, error)
    process.exitCode = 1
  }
}

async function main() {
  await check('gate', require('./gate.cjs'))
  await check('monitoring', () => execFileSync(process.env.TEST_PYTHON || 'python3',
    ['-B', 'monitoring.py'], { cwd: __dirname, stdio: 'inherit' }))
  await check('TLS', require('./tls.cjs'))
  const browser = await chromium.launch()
  try {
    for (const [name, test] of Object.entries({ scorecard: require('./scorecard.cjs'), access, operator })) {
      await check(name, () => test(browser))
      await Promise.all(browser.contexts().map(context => context.close()))
    }
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
