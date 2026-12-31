'use strict'

const assert = require('node:assert/strict')
const { origin } = require('./model.cjs')

// Minimal five-task scorecard fixture. A reload clears every observation.
const page = `<!doctype html><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <form autocomplete="off">
    ${['Find', 'Inspect', 'Explain', 'Clear', 'Exit'].map(task => `<p><label>${task}
      <select required><option value="">Choose</option><option value="1">Unaided</option>
      <option value="2">Helped</option><option value="3">Missed</option><option value="4">Skipped</option>
      </select></label></p>`).join('')}
    <label><input type="checkbox">Stop for review</label><button>Add session</button>
  </form><output>0 of 5</output>
  <script>
    const counts = [0, 0, 0, 0, 0]
    const form = document.querySelector('form'), button = form.querySelector('button')
    const report = document.querySelector('output')
    let total = 0
    form.onsubmit = event => {
      event.preventDefault()
      if (button.disabled) return
      form.querySelectorAll('select').forEach((select, i) => { if (select.value === '1') counts[i]++ })
      report.textContent = ++total + ' of 5'
      if (total === 5) {
        button.disabled = true
        report.textContent += counts.every((n, i) => n >= [4,4,5,4,5][i]) ? ' targets met' : ' repeat'
      }
      form.reset()
    }
    form.querySelector('input').onchange = () => { button.disabled = true }
  </script>`

module.exports = async function scorecard(browser) {
  const p = await browser.newPage({ viewport: { width: 320, height: 800 }, serviceWorkers: 'block' })
  p.setDefaultTimeout(5000)
  await p.route('**/*', r => r.request().url() === origin + '/scores'
    ? r.fulfill({ contentType: 'text/html', body: page }) : r.abort())
  await p.goto(origin + '/scores')
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const fields = await p.locator('select').all()
  assert.equal(fields.length, 5)
  for (const help of [-1, 2]) {
    for (let i = 0; i < 5; i++) {
      for (const [j, field] of fields.entries()) await field.selectOption(i === 0 && j === help ? '2' : '1')
      await p.click('button')
    }
    assert.match(await p.innerText('output'), help === -1 ? /targets met/ : /repeat/)
    assert(await p.isDisabled('button'))
    await p.reload()
    assert.equal(await p.innerText('output'), '0 of 5')
  }
  await p.check('input')
  await p.uncheck('input')
  assert(await p.isDisabled('button'))
}
