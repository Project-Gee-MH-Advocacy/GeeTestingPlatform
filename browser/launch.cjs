'use strict'

const { chromium } = require('playwright')

// Use the Playwright browser by default. Never silently switch engines on failure.
module.exports = function launch(options = {}) {
  return chromium.launch(process.env.GEE_USE_CHROME === '1'
    ? { ...options, channel: 'chrome' }
    : options)
}
