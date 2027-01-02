'use strict'

class BrowserUnavailable extends Error {}

// Use the Playwright browser by default. Never silently switch engines on failure.
async function launch(options = {}) {
  let chromium
  try {
    chromium = require('playwright').chromium
  } catch (cause) {
    if (cause.code !== 'MODULE_NOT_FOUND') throw cause
    throw new BrowserUnavailable('Playwright is missing. Run npm ci --ignore-scripts.', { cause })
  }
  const chrome = process.env.GEE_USE_CHROME === '1'
  try {
    return await chromium.launch(chrome ? { ...options, channel: 'chrome' } : options)
  } catch (cause) {
    const hint = chrome
      ? 'Chrome could not start. Check Chrome or unset GEE_USE_CHROME and run npx playwright install chromium.'
      : 'Chromium could not start. Run npx playwright install chromium or set GEE_USE_CHROME=1 for installed Chrome.'
    throw new BrowserUnavailable(hint, { cause })
  }
}

// A setup block must never mask a failed check that ran before the launch.
launch.reportFailure = error => {
  if (error instanceof BrowserUnavailable) {
    console.error(error.message)
    console.error(String(error.cause).split('\n')[0])
    if (process.exitCode !== 1) process.exitCode = 2
  } else {
    console.error(error)
    process.exitCode = 1
  }
}

launch.BrowserUnavailable = BrowserUnavailable
module.exports = launch
