'use strict'

const assert = require('node:assert/strict')
const { session, checkMetrics } = require('./harness.cjs')

// Reproduce source changes in memory. Every altered case must fail closed even
// though its question and the prepared answer still match the original fixture.
module.exports = function evidence() {
  for (const [question, change] of [
    ['Can I ask for a review hearing?', refs => { refs.panel.spans[1] = 'without any time limit' }],
    ['How long can I be held?', refs => { refs.admission.spans[3] = refs.admission.spans[3].replace('48', '72') }],
    ['How do I get an independent rights advisor?', refs => { refs.advisor.part = 'FFFFFFFF' }],
    ['Why can’t I leave?', refs => { refs.reason.seq = 1 }]
  ]) {
    const clean = session()
    clean.ask(question)
    assert.equal(clean.metrics.at(-1)[3], 1, 'The control case must reach a verified answer')

    const changed = session({ changeEvidence: change })
    changed.ask(question)
    assert.equal(changed.metrics.at(-1)[3], 4, question)
    assert.match(changed.q('.answer-text').textContent, /withheld/)
    assert.equal(changed.q('.gee-turn').querySelectorAll('a').length, 0)
    assert.equal(changed.q('.qa-show'), undefined)
    checkMetrics(changed.metrics)
  }
}
