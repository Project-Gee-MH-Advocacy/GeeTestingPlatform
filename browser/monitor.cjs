'use strict'

const assert = require('node:assert/strict')
const { preview } = require('./pages.cjs')

const scenarios=[
 ['rights',/in writing and aloud/,'CCB3B40F','#section34'],
 ['What next?',/independent rights advisor/,'CCB3B40F','#section34.3'],
 ['What can I say?',/private meeting with a rights advisor/],
 ['review hearing',/Timing rules apply/,'CCB3B40F','#section25'],
 ['And then?',/application for a review panel hearing/,'397F25A9','#page=18'],
 ['What can I say?',/complete Form 7/],
 ['complaint',/Nothing has been filed/],
 ['I feel lonely',/one step at a time/,null,null,'ungraded'],
 ['practice',/sit with me/],
 ['I need urgent help',/call button/],
 ['FictionalMarker42',/can’t answer that in this preview/,null,null,'fallback'],
 ['What next?',/can’t answer that in this preview/,null,null,'fallback'],
 ['Form seven',/application for a review panel hearing/,'397F25A9','#page=18'],
 ['rights advisor',/aloud or in writing/,'CCB3B40F','#section34.3']
]

const scores = [4,4,3,4,4,3,3,3,3,3,2,2,4,4]

module.exports = async function monitor(browser) {
  const totals = { graded: 0, ungraded: 0 }
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: {width, height: 850}, reducedMotion: 'reduce' })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      const req = route.request()
      if (req.method() === 'GET' && req.url() === 'https://public.example.invalid/landing')
        return route.fulfill({contentType: 'text/html', body: preview()})
      errors.push('unexpected network request')
      return route.abort()
    })
    await page.goto('https://public.example.invalid/landing')
    await page.locator('.gee-launch').click()
    const field = page.locator('.gp-compose textarea')
    const storage = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    const before = await storage()
    for (const [i, [question, expected, asset, fragment, kind]] of scenarios.entries()) {
      await field.fill(question)
      await field.press('Control+Enter')
      const turns = page.locator('.gp-log > div')
      assert.equal(await turns.count(), i + 1)
      const reply = turns.last().locator('div').first()
      const answer = await reply.evaluate(el => el.firstChild?.textContent)
      assert.match(answer, expected, 'unexpected answer at turn ' + (i + 1))
      const score = await reply.locator('.gp-confidence summary').textContent()
      assert.equal(Number(score.match(/([0-4])\/4 checks$/)?.[1]), scores[i])
      const link = reply.locator('a')
      if (asset) {
        const detail = await reply.locator(':scope > details:not(.gp-confidence)').textContent()
        assert.ok(detail.includes('Asset ' + asset + ' · SEQ 0'))
        const url = new URL(await link.getAttribute('href'))
        assert.equal(url.origin, 'https://example.invalid')
        assert.equal(url.hash, fragment)
      } else assert.equal(await link.count(), 0)
      assert.equal(/can’t answer that in this preview/.test(answer), kind === 'fallback')
      assert.doesNotMatch(await page.locator('.gp-log').textContent(), /FictionalMarker42/)
      totals[kind === 'ungraded' ? 'ungraded' : 'graded']++
    }
    await page.locator('.gp-clear').click()
    assert.equal(await page.locator('.gp-log > *').count(), 0)
    assert.equal(await storage(), before)
    assert.deepEqual(errors, [])
    await page.close()
  }
  assert.deepEqual(totals, { graded: 26, ungraded: 2 })
  console.log('PASS 28 preview turns at 390 and 1280 pixels, including two ungraded comfort replies')
}
