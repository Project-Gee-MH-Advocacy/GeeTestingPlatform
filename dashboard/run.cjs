'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

async function check(page, data) {
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', route => {
    errors.push('Unexpected network request')
    return route.abort()
  })
  page.setDefaultTimeout(6000)
  await page.setContent(await fs.readFile(path.join(__dirname, 'preview.html'), 'utf8'))
  await page.addScriptTag({ path: path.join(__dirname, 'render.js') })
  await page.evaluate(input => window.mount(input), data)
  const q = id => page.locator('#' + id)
  async function download(id) {
    const [file] = await Promise.all([page.waitForEvent('download'), q(id).click()])
    const contents = await fs.readFile(await file.path(), 'utf8')
    await file.delete()
    assert.doesNotMatch(contents, /fictional-marker|@|https?:|\d{10,}/)
    return contents
  }

  assert.equal(await q('build').inputValue(), '3')
  const report = JSON.parse(await download('json'))
  const manifest = [...data.contract, ...Object.keys(data.guided)]
  assert.equal(report.cases.length, 552)
  assert.deepEqual(report.cases.map(row => row.id), manifest)
  assert.deepEqual(report.summary, { passed: 552, failed: 0, missing: 0, p95: 1083, ungraded: 60 })
  const turns = report.cases.flatMap(row => row.answers)
  assert.equal(turns.length, 1140)
  assert.deepEqual(turns.map(turn => turn.ms), data.builds[0].ms)
  assert.equal(turns.map(turn => turn.checks).join(''), data.builds[0].checks)
  assert.deepEqual(turns.flatMap((turn, i) => turn.ungraded ? [i] : []), data.builds[0].ungraded)
  assert.equal((await download('csv')).split('\n').length, 553)

  await q('next').click()
  assert.equal(await q('count').innerText(), '11–20 of 552')
  await q('previous').click()
  assert.ok(await q('previous').isDisabled())
  for (const [suite, count] of [['mac', 85], ['preset', 47], ['guided', 420]]) {
    await q('suite').selectOption(suite)
    assert.equal(await q('count').innerText(), '1–10 of ' + count)
  }
  await q('query').fill('/private/')
  assert.equal(await q('count').innerText(), '1–10 of 60')
  await q('query').fill('RIGHTS/private/0')
  assert.equal(await download('csv'), 'id,result\nrights/private/0,Passed')
  const single = q('cases').locator('details')
  await single.locator('summary').press('Enter')
  assert.equal((await single.innerText()).match(/\d+ ms/g)?.length, 3)
  await q('query').fill('fictional-marker')
  assert.ok(await q('csv').isDisabled())
  assert.equal(await q('count').innerText(), 'No matches')
  assert.equal(JSON.parse(await download('json')).cases.length, 552)
  await q('clear').click()
  assert.equal(await q('count').innerText(), '1–10 of 552')

  await q('build').selectOption('2')
  assert.match(await q('metrics').innerText(), /131 passed · 1 failed · 420 missing · p95 —/)
  await q('query').fill('mac/phn')
  const failed = q('cases').locator('details').filter({ hasText: 'mac/phn · Failed' })
  await failed.locator('summary').click()
  assert.match(await failed.innerText(), /Failed[\s\S]*echo/)
  await q('build').selectOption('1')
  assert.equal(await q('query').inputValue(), 'mac/phn')
  assert.match(await q('metrics').innerText(), /552 passed · 0 failed · 0 missing · p95 — · ungraded —/)
  await q('build').selectOption('3')
  assert.match(await q('metrics').innerText(), /p95 1083 ms/)

  assert.equal(await q('state').innerText(), 'Incomplete data')
  for (const [index, loads] of [4, 12, 48].entries()) {
    await q('period').selectOption(String(index))
    assert.equal(await q('trends').innerText(), 'Loads ' + loads + ' · First paint —')
  }
  const guests = q('guests').locator('details')
  assert.equal(await guests.count(), 2)
  await guests.first().locator('summary').click()
  assert.match(await guests.first().innerText(), /Same origin · Headless browser[\s\S]*HTTP 303 · 17 ms · 0 B/)
  await q('source').selectOption('4')
  assert.equal(await guests.count(), 1)
  await guests.locator('summary').click()
  assert.match(await guests.innerText(), /External[\s\S]*HTTP — · — · —/)
  await q('tools').check()
  assert.equal(await q('guests').innerText(), 'No matching visits')
  await q('source').selectOption({ value: '' })
  assert.equal(await guests.count(), 1)
  await q('tools').uncheck()
  assert.equal(await guests.count(), 2)
  await q('clear').click()
  assert.doesNotMatch(await page.locator('body').innerText(), /fictional-marker|NaN|Infinity|undefined|null/)
  for (const zoom of [100, 200]) {
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%' }, zoom)
    for (const width of [320, 390, 760, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Horizontal overflow at ' + width + 'px and ' + zoom + '% text')
    }
  }
  assert.deepEqual(errors, [])
}

async function main() {
  const python = process.env.TEST_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
  const input = execFileSync(python, ['-B', path.join(__dirname, 'fixture.py')], { encoding: 'utf8' })
  assert.doesNotMatch(input, /fictional-marker/)
  const data = JSON.parse(input)
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ acceptDownloads: true, serviceWorkers: 'block' })
    await check(page, data)
    console.log('PASS synthetic dashboard exports, history, search, traffic, missing data and responsive layout')
  } finally {
    await browser.close()
  }
}

main().catch(err => {
  console.error(err)
  process.exitCode = err.code === 'ERR_ASSERTION' ? 1 : 2
})
