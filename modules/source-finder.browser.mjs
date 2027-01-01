// Serve only built assets, entirely inside Playwright. No server or web requests.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { chromium } from 'playwright'

const origin = 'http://127.0.0.1'
const assets = new Map()
for (const file of ['index.html', 'style.css', 'src/page.mjs', 'src/guide.mjs',
  'src/search.mjs', 'modules/routing.mjs', 'modules/privacy.mjs']) {
  const body = await readFile(new URL('../../GeeFrontendWebApplication/dist/' + file, import.meta.url))
  const contentType = file.endsWith('.mjs') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html'
  assets.set('/' + file, { body, contentType: contentType + '; charset=utf-8' })
}

test('source finder works in a real browser without sending input', async t => {
  const browser = await chromium.launch(process.env.GEE_USE_CHROME === '1' ? { channel: 'chrome' } : {})
  t.after(() => browser.close())

  async function open(width, javaScriptEnabled = true) {
    const context = await browser.newContext({ viewport: { width, height: 720 }, javaScriptEnabled,
      serviceWorkers: 'block' })
    const errors = []
    let ready = false
    await context.route('**/*', route => {
      const request = route.request()
      const url = new URL(request.url())
      const asset = assets.get(url.pathname)
      if (!ready && request.method() === 'GET' && url.origin === origin && !url.search && asset) {
        return route.fulfill(asset)
      }
      errors.push('unexpected request')
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', () => errors.push('page error'))
    page.on('websocket', () => errors.push('socket'))
    await page.goto(origin + '/index.html')
    if (javaScriptEnabled) await page.locator('#guide').waitFor({ state: 'visible' })
    ready = true
    return { page, async finish() {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.ok(await page.getByRole('link', { name: /Find an advocate/ }).isVisible())
      await context.close()
      assert.deepEqual(errors, [])
    } }
  }

  for (const width of [320, 390, 768, 1024, 1440]) {
    await t.test(width + 'px keyboard, filters, guide and reset', async () => {
      const { page, finish } = await open(width)
      const search = page.getByRole('searchbox', { name: 'Search sources' })
      const rows = page.getByRole('listitem')
      const visible = () => rows.evaluateAll(items => items.map(item => item.id))
      const button = name => page.getByRole('button', { name, exact: true })
      const focus = () => page.evaluate(() => document.activeElement.id)
      await search.fill('Form 7 and Section 25')
      assert.deepEqual(await visible(), ['form7', 'review'])
      await button('Forms').press('Enter')
      assert.equal(await button('Forms').getAttribute('aria-pressed'), 'true')
      assert.deepEqual(await visible(), ['form7'])
      await button('All').press('Space')
      assert.deepEqual(await visible(), ['form7', 'review'])
      await search.fill('Form 25')
      assert.deepEqual(await visible(), [])
      assert.ok(await page.getByText(/No match/).isVisible())
      await page.locator('summary').press('Enter')
      const topic = page.getByLabel('What do you want to look up?')
      await topic.fill('Form 11')
      await topic.focus()
      await page.keyboard.down('Enter')
      await page.keyboard.down('Enter') // A held key must not confirm the lookup.
      await page.keyboard.up('Enter')
      assert.equal(await search.inputValue(), 'Form 25')
      assert.ok(await button('Show sources').evaluate(el => el === document.activeElement))
      await page.keyboard.press('Enter')
      assert.deepEqual(await visible(), ['form11'])
      assert.equal(await focus(), 'search')
      await button('Clear all').press('Enter')
      assert.equal(await search.inputValue(), '')
      assert.equal(await topic.inputValue(), '')
      assert.equal(await focus(), 'search')
      assert.equal(await rows.count(), 4)
      await finish()
    })
  }
  await t.test('all four links and help survive without JavaScript', async () => {
    const { page, finish } = await open(320, false)
    assert.equal(await page.getByRole('list').getByRole('link').count(), 4)
    assert.ok(await page.getByText('In immediate danger?').isVisible())
    await finish()
  })
})
