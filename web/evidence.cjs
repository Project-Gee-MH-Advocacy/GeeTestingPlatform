'use strict'

const assert = require('node:assert/strict')
const { session, checkMetrics, data } = require('./harness.cjs')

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

  // List a topic that relies on each passage, in the order used by evidence.json.
  // Adding or removing a passage must update this table.
  const topics = {
    admission: ['time', 'time', 'time', 'time'],
    first: ['certificates', 'certificates'],
    second: ['certificates', 'certificates'],
    reason: ['sign', 'sign', 'reason', 'reason', 'sign', 'sign', 'advisor', 'advisor', 'unavailable', 'opinion'],
    notice: ['notice', 'notice', 'notice', 'notice'],
    advisor: ['advisor', 'advisor', 'advisor', 'advisor'],
    panel: ['panel', 'panel', 'panel'],
    form: ['form', 'form', 'form', 'lawyer', 'lawyer', 'lawyer', 'unavailable', 'unavailable', 'unavailable'],
    opinion: ['opinion', 'opinion'],
    meeting: ['meeting', 'meeting', 'meeting', 'meeting', 'leave'],
    lawyer: ['lawyer', 'lawyer', 'lawyer', 'lawyer']
  }
  const passages = record => record.provider?.excerpts || record.spans
  const original = data('evidence')
  assert.deepEqual(Object.keys(topics).sort(), Object.keys(original).sort())

  function open(topic, changeEvidence) {
    const view = session({ changeEvidence })
    view.page.askTopic(topic)
    checkMetrics(view.metrics)
    return view
  }
  for (const topic of new Set(Object.values(topics).flat())) {
    assert.equal(open(topic).metrics.at(-1)[3], 1, topic + ' must pass before its source is changed')
  }

  let changes = 0
  function withheld(topic, label, change) {
    const view = open(topic, change)
    assert.equal(view.metrics.at(-1)[3], 4, label)
    assert.match(view.q('.answer-text').textContent, /withheld/, label)
    assert.equal(view.q('.gee-turn').querySelectorAll('a').length, 0, label)
    assert.equal(view.q('.qa-show'), undefined, label)
    changes++
  }
  for (const [key, used] of Object.entries(topics)) {
    assert.equal(used.length, passages(original[key]).length, key + ' passage count')
    used.forEach((topic, i) => {
      withheld(topic, `${key} passage ${i}`, refs => { passages(refs[key])[i] = 'Unrelated fictional text.' })
    })
    withheld(used[0], key + ' missing', refs => { delete refs[key] })
    for (const [field, value] of Object.entries({
      asset: 'FFFFFFFF', part: 'FFFFFFFF', seq: 1, url: 'https://example.invalid/other'
    })) withheld(used[0], `${key} ${field}`, refs => { refs[key][field] = value })
    if (original[key].provider) {
      withheld(used[0], key + ' review date', refs => { refs[key].provider.checked = '2000-01-01' })
    }
  }
  console.log(changes, 'single source changes withheld across', Object.keys(topics).length, 'records.')
}
