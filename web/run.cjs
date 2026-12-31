'use strict'

// Run from the repository root with node web/run.cjs. No external dependencies.
const { test } = require('node:test')
test('Ask Gee routing, privacy, wording and navigation', require('./routing.cjs'))
test('Search, direct links, filters and reset', require('./search.cjs'))
test('Consent and reply verification with a simulated service', require('./consent.cjs'))
test('Corrupted source passages are withheld', require('./evidence.cjs'))
