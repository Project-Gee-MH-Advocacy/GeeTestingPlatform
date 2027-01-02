import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import axe from 'axe-core'
import { start, visit } from '../../GeeAgentPatientJourneyTests/test/local.mjs'

let local
before(async () => { local = await start() })
after(async () => { await local?.stop() })

for (const width of [390, 1280]) {
  test('Check the chat at ' + width + 'px', { timeout: 30000 }, async t => {
    const { page, answers } = await visit(t, local, width)
    await page.evaluate(axe.source)
    const violations = await page.evaluate(async () => {
      const results = await window.axe.run(document, { resultTypes: ['violations'] })
      return results.violations.map(({ id, nodes }) => [id, nodes.length])
    })
    assert.deepEqual(violations, [], 'Chat accessibility violations')

    // Compare two renders in the same browser. Never save patient screenshots.
    const field = page.getByRole('textbox', { name: 'Ask Gee', exact: true })
    const send = page.locator('dialog .send-question')
    async function snapshot() {
      await page.evaluate(() => document.fonts.ready.then(() => true))
      const boxes = await Promise.all([field.boundingBox(), send.boundingBox()])
      for (const box of boxes) {
        assert.ok(box && box.x >= 0 && box.y >= 0 && box.width > 0 && box.height > 0 &&
          box.x + box.width <= width && box.y + box.height <= 844, 'Chat controls must fit')
      }
      const [input, button] = boxes
      assert.ok(input.x + input.width <= button.x, 'Send must not cover the draft')
      // The list of suggestions above the composer can change after typing.
      const y = Math.floor(Math.min(input.y, button.y))
      const image = await page.screenshot({
        clip: { x: 0, y, width, height: 844 - y }, animations: 'disabled', caret: 'hide'
      })
      return { boxes, image }
    }
    await field.focus()
    const original = await snapshot()
    await field.fill('What is a review hearing?')
    const resized = width === 390 ? 844 : 768
    await page.setViewportSize({ width: resized, height: 640 })
    await page.waitForFunction(w => innerWidth === w, resized)
    assert.equal(await field.inputValue(), 'What is a review hearing?')
    await page.setViewportSize({ width, height: 844 })
    await page.waitForFunction(w => innerWidth === w, width)
    await field.fill('')
    const restored = await snapshot()
    assert.deepEqual(restored.boxes, original.boxes, 'Chat controls moved after resize')
    assert.ok(original.image.equals(restored.image), 'Composer changed after resize and clearing the draft')
    assert.deepEqual(answers, [], 'A draft must stay local')
  })
}
