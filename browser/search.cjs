'use strict'

const assert = require('node:assert/strict')
const { searchPage } = require('./pages.cjs')

module.exports = async function search(browser) {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({viewport: {width, height: 800}, serviceWorkers: 'block'})
    page.setDefaultTimeout(5000)
    const url = 'https://guide.example.invalid/sources'
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().method() === 'GET' && route.request().url() === url) {
        return route.fulfill({contentType: 'text/html', body: searchPage()})
      }
      errors.push('Unexpected request')
      return route.abort()
    })
    await page.goto(url + '#hearing')
    const field = page.locator('#search')
    const visible = page.locator('#results li:visible')
    const keys = () => visible.evaluateAll(items => items.map(e => e.dataset.key))
    const clear = page.locator('#clear-search')
    assert.deepEqual(await keys(), ['form7', 'review', 'clas'])
    await clear.click()
    assert.ok(await field.evaluate(el => document.activeElement === el))
    for (const [query, expected] of [
      ['Form 7', ['form7']], ['Form 7 and section 25', ['form7', 'review']],
      ['§34.3', ['advisor']], ['Form 25', []], ['section 7', []],
      ['Form 13.1', ['notice']], ['2nd opinion', ['form11']], ['zzzz', []]
    ]) {
      await field.fill(query)
      assert.deepEqual(await keys(), expected, query)
      assert.equal(await page.locator('#no-matches').isVisible(), !expected.length)
    }
    await clear.click()
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    for (const [tag, size] of Object.entries({ forms: 3, hearing: 3, rights: 5, support: 3, all: 8 })) {
      await page.locator('[data-tag="' + tag + '"]').click()
      assert.equal(await visible.count(), size)
      assert.equal(await page.locator('.filters [aria-pressed="true"]').count(), 1)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS search, filters, empty state, focus and 200% text at', width)
  }
}
