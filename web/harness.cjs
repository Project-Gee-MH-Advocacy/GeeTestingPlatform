'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// Load only the relevant browser functions. No browser, server or model is started.
const read = file => fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8')
const data = file => JSON.parse(read(file + '.json'))
function load(file, context) {
  vm.runInNewContext(read(file + '.js'), context, { filename: file + '.js', timeout: 5000 })
}

// A small in-memory DOM for the controls exercised below. It does not model layout.
class Element {
  constructor(tag, className = '') {
    Object.assign(this, {
      tag, className, children: [], dataset: {}, handlers: {}, text: '', value: '',
      open: false, checked: false, disabled: false, classList: { add() {}, remove() {} }
    })
  }

  get isConnected() { return this.tag === 'body' || !!this.parent?.isConnected }
  get textContent() { return this.text + this.children.map(node => node.textContent).join(' ') }
  set textContent(value) { this.replaceChildren(); this.text = value }
  setAttribute(key, value) { this[key] = value }
  getAttribute(key) { return this[key] }
  addEventListener(type, callback) { this.handlers[type] = callback }
  focus() {}
  scrollIntoView() {}

  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = null
  }
  append(...nodes) {
    for (const node of nodes) {
      node.remove()
      node.parent = this
      this.children.push(node)
    }
  }
  after(node) {
    node.parent = this.parent
    this.parent.children.splice(this.parent.children.indexOf(this) + 1, 0, node)
  }
  replaceWith(node) { this.after(node); this.remove() }
  replaceChildren(...nodes) {
    for (const child of [...this.children]) child.remove()
    this.text = ''
    this.append(...nodes)
  }
  contains(node) { return this === node || this.children.some(child => child.contains(node)) }
  querySelectorAll(selector) {
    const match = node => selector.startsWith('.')
      ? node.className.split(' ').includes(selector.slice(1))
      : node.tag === selector
    return this.children.flatMap(child => [
      ...(match(child) ? [child] : []), ...child.querySelectorAll(selector)
    ])
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] }
}

function session({ fetch, protocol = 'https:', preview = false, changeEvidence } = {}) {
  const body = new Element('body')
  body.hasAttribute = key => key === 'data-preview' && preview
  const page = new Element('article')
  body.append(page)
  for (const name of [
    'chat-stream', 'send-question', 'chat-log', 'chat-prompts', 'ask-hint', 'erase',
    'draft-status', 'chat-hello', 'chat-about', 'chat-back', 'about-chat'
  ]) page.append(new Element('div', name))
  const field = new Element('textarea')
  page.append(field)
  const q = selector => page.querySelector(selector)
  const shown = [], metrics = []
  const fixture = { evidence: data('evidence'), reviewed: data('reviewed') }
  changeEvidence?.(fixture.evidence)
  const env = {
    fixture, location: { protocol, host: 'guide.example.invalid' },
    document: { body, activeElement: body, createElement: tag => new Element(tag) },
    performance: { now: () => 1 }, showPhrase: line => shown.push(line)
  }
  env.window = env
  load('check-evidence', env)
  if (fetch) {
    fixture.catalog = data('catalog')
    Object.assign(env, { fetch, setTimeout, clearTimeout, AbortController })
    load('bridge', env)
  }
  load('ask', env)
  env.startQuestions(page, (container, ...row) => {
    assert.equal(container, null)
    metrics.push(row)
  }, () => {})
  function ask(text) {
    field.value = text
    field.oninput()
    q('.send-question').onclick()
    assert.equal(field.value, '')
    assert.equal(q('.chat-log').children.length, 1)
    return q('.ai-request')
  }
  return { page, q, ask, env, shown, metrics, field, limits: fixture.reviewed.limits }
}

function checkMetrics(metrics) {
  assert.ok(metrics.length > 0)
  for (const [score, missed, slow, result, findings, ...extra] of metrics) {
    assert.ok(Number.isInteger(score) && score >= 0 && score <= 4)
    assert.equal(typeof missed, 'boolean')
    assert.equal(typeof slow, 'boolean')
    assert.ok(Number.isInteger(result) && result >= 0 && result <= 5)
    assert.ok(Array.isArray(findings) && !('proof' in findings))
    assert.ok(findings.every(n => Number.isInteger(n) && n >= 1 && n <= 6))
    assert.equal(extra.length, 0)
  }
}

module.exports = { session, checkMetrics, data, load }
