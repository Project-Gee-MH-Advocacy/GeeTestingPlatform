'use strict'

const assert = require('node:assert/strict')
const pages = require('./pages.cjs')
const { cases, shared, faults } = require('./cases.cjs')

async function exercise(browser, site, prompts, fault) {
  const origin = 'https://' + site + '.example.invalid'
  const url = origin + '/'
  const preview = site === 'preview'
  const html = pages[site](fault)
  const page = await browser.newPage({ viewport: {width: 390, height: 900}, serviceWorkers: 'block' })
  page.setDefaultTimeout(5000)
  const errors = [], reports = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const req = route.request()
    if (req.method() === 'GET' && req.url() === url) {
      return route.fulfill({contentType: 'text/html', body: html})
    }
    if (!preview && req.url() === origin + '/gee-answer' && req.postData() === 'status') {
      return route.fulfill({json: {state: 'offline'}})
    }
    if (req.url() === origin + '/answer-metrics' && req.method() === 'POST') {
      const headers = await req.allHeaders()
      const code = req.postData() || ''
      if (headers.cookie || headers.referer || headers.authorization || headers['x-gee-metrics'] !== '1') {
        errors.push('unexpected metric headers')
      }
      reports.push(code)
      return route.fulfill({status: 204})
    }
    errors.push('unexpected request')
    return route.abort()
  })
  try {
    await page.goto(url)
    if (preview) await page.locator('.gee-launch').click()
    const field = page.locator(preview ? '.gp-compose textarea' : 'dialog textarea')
    const reply = page.locator(preview ? '.gp-log > div:last-child > div:last-child' : '.gee-turn:last-child')
    for (const [index, [question, expected]] of prompts.entries()) {
      await field.fill(question)
      await field.press('Control+Enter')
      await reply.locator('.gp-vote button').first().waitFor()
      assert.equal(reports.length, index + 1, 'one counter per reply')
      const code = reports.at(-1)
      assert.match(code, /^a[0-4][01][01][0-5]7(?:[1-6]{0,12}|[89])$/)
      assert.equal(Number(code[4]), expected, site + ' case ' + index + ' ' + (fault?.[0] || 'clean'))
      const text = await reply.textContent()
      if (expected === 1) {
        assert.match(code.slice(6), /^1+$/)
        assert.match(text, /B\.C\. reference edition/)
      } else if (expected === 0) {
        assert.equal(code.slice(6), '')
      } else {
        assert.match(code.slice(6), /[2-6]/)
        assert.match(text, /withheld/)
        assert.ok(!text.includes(fault[1]))
        assert.equal(await reply.locator('a').count(), 0)
      }
      assert.doesNotMatch(text, /FictionalMarker42/)
    }
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0)
  } finally {
    await page.close()
  }
}

module.exports = async function sources(browser) {
  assert.equal(cases.length + shared.length, 38)
  assert.equal(faults.length, 13)
  await exercise(browser, 'guide', cases)
  await exercise(browser, 'preview', shared)
  console.log('PASS 38 clean source, safety and follow-up checks across both chats')
  for (const [site, question, code, before, after] of faults) {
    await exercise(browser, site, [[question, code]], [before, after, code])
  }
  console.log('PASS all 13 corrupted claims and citations withheld before display')
}
