// Exercise the built event handlers against a minimal DOM. No browser, URL or socket is opened.
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'

const site = new URL('../../GeeFrontendWebApplication/dist/', import.meta.url)
const html = await readFile(new URL('index.html', site), 'utf8')
let focused
class Element extends EventTarget {
  value = ''
  children = []
  hidden = false
  dataset = {}
  textContent = ''
  attributes = {}
  setAttribute(key, value) { this.attributes[key] = value }
  focus() { focused = this }
  append(child) { this.children.push(child) }
  get firstElementChild() { return this.children[0] }
  replaceChildren(...items) { this.children = items }
  click() { this.dispatchEvent(new Event('click')) }
  input(text) {
    this.value = text
    this.dispatchEvent(new Event('input'))
  }
}

function readFixture() {
  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], new Element()]))
  const filters = [...html.matchAll(/data-filter="([^"]+)"/g)].map(([, filter]) =>
    Object.assign(new Element(), { dataset: { filter } }))
  for (const match of html.matchAll(/<li data-type="(\w+)" data-number="(\d+)" id="(\w+)">([\s\S]*?)<\/li>/g)) {
    const [, type, number, id, body] = match
    elements.results.append(Object.assign(elements[id], { id, dataset: { type, number }, textContent: body.replace(/<[^>]+>/g, ' ') }))
  }
  return { elements, filters }
}

test('HTML exposes the core resources and only reviewed destinations before scripts run', () => {
  assert.match(html, /connect-src 'none'/)
  assert.match(html, /name="referrer" content="no-referrer"/)
  assert.doesNotMatch(html, /<form\b|<input[^>]*\sname=|<script[^>]* src="https?:/)
  const links = [...html.matchAll(/<a href="(https:[^"]+)"/g)].map(match => new URL(match[1]))
  assert.deepEqual(links.map(url => url.hostname), ['projectgee.com', 'www.bcmhrb.ca', 'www.bclaws.gov.bc.ca',
    'www2.gov.bc.ca', 'www.bclaws.gov.bc.ca', 'projectgee.com'])
  assert.ok(links.every(url => !url.search && !url.username && !url.password))
})

test('the packaged page keeps the two inputs separate and clears the working session', async t => {
  const { elements: e, filters } = readFixture()
  const visible = () => e.results.children.filter(row => !row.hidden).map(row => row.id)
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => { calls++; throw new Error('unexpected fetch') }
  globalThis.document = {
    getElementById: key => e[key],
    createElement: () => new Element(),
    querySelectorAll: selector => { assert.equal(selector, 'button[data-filter]'); return filters }
  }
  globalThis.window = new EventTarget()
  const enabled = Promise.withResolvers()
  Object.defineProperty(e.guide, 'hidden', { set(value) { if (value === false) enabled.resolve() } })
  t.after(() => {
    window.dispatchEvent(new Event('pagehide'))
    globalThis.fetch = original
    delete globalThis.window
    delete globalThis.document
  })
  await import(new URL('src/page.mjs', site))
  const deadline = setTimeout(() => enabled.reject(new Error('guide did not initialise')), 3000)
  try { await enabled.promise } finally { clearTimeout(deadline) }
  assert.deepEqual(visible(), ['form7', 'review', 'form11', 'admission'])
  e.search.input('Form 7 and Section 25')
  assert.deepEqual(visible(), ['form7', 'review'])
  filters[1].click()
  assert.deepEqual(visible(), ['form7'])
  assert.equal(filters[1].attributes['aria-pressed'], 'true')
  e.search.input('section 25')
  assert.match(e.empty.textContent, /All/)
  filters[0].click()
  assert.deepEqual(visible(), ['review'])
  e.search.input('orchard')
  assert.equal(e.empty.hidden, false)
  assert.ok(!e.empty.textContent.includes('orchard'))
  assert.equal(e.topic.value, '')
  e.clear.click()
  assert.equal(focused, e.search)
  assert.equal(e.search.value, '')
  e.topic.input('Form 7 or Form 11?')
  e.choose.click()
  const ready = e.decisions.firstElementChild
  e.choose.click()
  assert.equal(e.decisions.firstElementChild, ready)
  const first = e.decisions.firstElementChild
  assert.equal(first.textContent, 'Review hearing')
  first.click()
  const previous = e.decisions.firstElementChild
  e.topic.input('Form 11')
  previous.click()
  assert.equal(e.search.value, '')
  e.choose.click()
  e.decisions.firstElementChild.click()
  assert.deepEqual(visible(), ['form11'])
  e.topic.input('Interpreter for hearing or rights advice meeting?')
  e.choose.click()
  assert.match(e.decisions.children[1].textContent, /meeting/)
  e.decisions.children[1].click()
  assert.match(e.notice.textContent, /meeting/)
  e.topic.input('simpler')
  e.choose.click()
  assert.match(e.notice.textContent, /meeting/)
  e.topic.input('MHRB patient ID 123456')
  e.choose.click()
  assert.doesNotMatch(e.notice.textContent, /123456/)
  assert.equal(e.decisions.children.length, 0)
  e.topic.input('hearing')
  e.choose.click()
  const late = e.decisions.firstElementChild
  window.dispatchEvent(new Event('pagehide'))
  late.click()
  assert.equal(e.topic.value + e.search.value + e.notice.textContent, '')
  assert.equal(e.decisions.children.length, 0)
  assert.equal(visible().length, 4)
  assert.equal(calls, 0)
})
