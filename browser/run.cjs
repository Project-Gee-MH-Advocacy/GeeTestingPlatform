'use strict'

const { chromium } = require('playwright')
const suites = {
  monitor: require('./monitor.cjs'),
  sources: require('./sources.cjs'),
  consent: require('./consent.cjs'),
  search: require('./search.cjs')
}

async function main() {
  const browser = await chromium.launch({ args: ['--mute-audio'] })
  try {
    for (const [name, check] of Object.entries(suites)) {
      console.log('Running browser suite', name)
      try {
        await check(browser)
      } catch (err) {
        console.error('FAIL', name, err)
        process.exitCode = 1
      } finally {
        await Promise.all(browser.contexts().map(ctx => ctx.close()))
      }
    }
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 2
})
