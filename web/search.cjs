'use strict'

const assert = require('node:assert/strict')
const { data, load } = require('./harness.cjs')

module.exports = function search() {
  const make = () => ({
    dataset:{}, hidden:false, textContent:'', children:[], value:'',
    setAttribute(name, value) { this[name] = value },
    append(child) { this.children.push(child) },
    focus() {this.focused = true}
  })
  const rows = data('sources').map(({ title, dataset }) => ({
    ...make(),
    dataset,
    querySelector: () => ({ textContent: title })
  }))
  const nodes = {}, find = key => nodes[key] ??= make()
  const root = {dataset:{}, querySelector:find, querySelectorAll:() => rows}
  let unpinned = 0
  const sandbox = {
    document:{querySelector:() => root, createElement:make}, window:{
      location:{hash:'#hearing'},
      dispatchEvent(event) {assert.equal(event.type, 'gee:unpin');unpinned++}
    }, CustomEvent:class {constructor(type) {this.type = type}}
  }
  load('sources', sandbox)
  sandbox.sources()
  sandbox.sources() // Reinitialization must not duplicate filters.
  const field = find('#search'), filters = find('.filters'), reset = find('#clear-search')
  const visible = () => rows.filter(row => !row.hidden).map(row => row.dataset.key)
  const query = q => {field.value = q;field.oninput();return visible()}
  const pick = tag => filters.children.find(btn => btn.dataset.tag===tag).onclick()
  assert.equal(rows.length, 8)
  assert.equal(filters.children.length, 5)
  assert.deepEqual(visible(), ['form7', 'review', 'clas'])
  const pins = {
    law:['law'], support:['meeting', 'advisor', 'clas'], notice:['notice'], form11:['form11'],
    hearing:['form7', 'review', 'clas'], clas:['clas'], form7:['form7'],
    advisor:['advisor'], review:['review'], meeting:['meeting']
  }
  for (const [key, expect] of Object.entries(pins)) {
    sandbox.window.filterSourcesByHash('#'+key)
    assert.deepEqual(visible(), expect, key)
  }
  sandbox.window.filterSourcesByHash('')
  assert.equal(visible().length, 8)
  assert.equal(unpinned, 0)
  const cases = [
    ['CLAS', 'clas'], ['legal help', 'clas'], ['hearing advocate', 'clas'], ['lawyer', 'clas'], ['How do I get a lawyer?', 'clas'],
    ['Can I get a free lawyer?', 'clas'], ['hearing representation', 'clas'], ['mental health law program', 'clas'],
    ['Who can represent me at a review hearing?', 'clas'], ['community legal assistance society', 'clas'],
    ['Why can’t I leave?', 'notice'], ['What if I didn’t understand my rights?', 'law'],
    ['Can I ask for another opinion?', 'form11'], ['Can I get a second opinion about treatment?', 'form11'],
    ['Can I ask for a review of my detention?', 'form7'], ['They said I can’t leave', 'notice'],
    ['I didn’t understand my rights', 'law'], ['I disagree with my treatment', 'form11'],
    ['I want a review hearing', 'form7'], ['review hearings', 'form7'], ['Form 7.', 'form7'],
    ['Can I leave?', 'notice'], ['form7', 'form7'], ['7', 'form7'], ['Form 11', 'form11'],
    ['Form13.1.', 'notice'], ['13.1', 'notice'], ['section 34', 'law'], ['section 34(1)–(3)', 'law'],
    ['34.3', 'advisor'], ['s. 34.3', 'advisor'], ['§25', 'review'], ['section 25.', 'review'],
    ['How do I find an independent rights adviser?', 'meeting'], ['How do I book a meeting with a rights advisor?', 'meeting'],
    ['another opinion', 'form11'], ['I’m on extended leave', 'meeting'], ['How do I apply for a hearing?', 'form7'],
    ['2nd opinion', 'form11'], ['sec. 34', 'law'], ['s25', 'review'], ['discharge', 'form7'], ['appeal', 'form7'], ['How do I ask for a review?', 'form7']
  ]
  for (const [q, key] of cases) assert.equal(query(q)[0], key, q)
  for (const q of ['zzzz', 'Form 25', 'section 7', 'section 34.2']) assert.deepEqual(query(q), [], q)
  assert.deepEqual(query('Form 7 and section 25'), ['form7', 'review'])
  assert.deepEqual(query('§34.3'), ['advisor'])
  assert.equal(query('BC Mental Health Act').length, 3)
  assert.equal(query('Can I leave?').length, 3)
  assert.equal(query('Why can’t I leave?').length, 1)
  assert.equal(query('forms').length, 3)
  query('Form 7')
  pick('support')
  assert.equal(visible().length, 0)
  assert.equal(find('#no-matches').hidden, false)
  pick('all')
  assert.deepEqual(visible(), ['form7'])
  reset.onclick()
  assert.equal(field.focused, true)
  assert.equal(visible().length, 8)
  assert.equal(reset.hidden, true)
  assert.equal(find('#no-matches').hidden, true)
  assert.ok(unpinned>0)
  for (const [tag, n] of Object.entries({forms:3, rights:5, hearing:3, support:3, all:8})) {
    pick(tag)
    assert.equal(visible().length, n, tag)
    assert.equal(filters.children.filter(b => b['aria-pressed']==='true').length, 1)
  }
  console.log(cases.length, 'search cases plus mixed references, topic filters, reset and',
    Object.keys(pins).length, 'direct links.')
}
