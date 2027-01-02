import assert from 'node:assert/strict'
import test from 'node:test'
import { requireJourneys as checkEvents, suites, verifyInputs } from './patient.mjs'
import { dependencies } from './merge.mjs'

test('a changed backend or test checkout invalidates the result', () => {
  assert.deepEqual(suites, dependencies('GeeBackendService'))
  const inputs = ['GeeBackendService', ...suites].map((repo, index) => [repo, String(index).repeat(40)])
  const revisions = new Map(inputs)
  verifyInputs(inputs, repo => revisions.get(repo))
  for (const [changed] of inputs) {
    assert.throws(() => verifyInputs(inputs, repo => repo === changed ? 'moved' : revisions.get(repo)),
      new RegExp(changed))
  }
})

test('require every journey at both widths and both visual checks', async () => {
  const requireJourneys = events => checkEvents(events, () => {})
  const pass = name => ({ type: 'test:pass', data: { name } })
  const events = [390, 1280].flatMap(width => [
    ...Array.from({ length: 75 }, (_, i) => pass(width + 'px · journey ' + i)),
    pass('Check the chat at ' + width + 'px')
  ])
  await requireJourneys(events)
  await assert.rejects(requireJourneys([]), /Missing required/)
  await assert.rejects(requireJourneys(events.slice(1)), /Missing required/)
  await assert.rejects(requireJourneys(events.slice(0, -1)), /Missing accessibility/)
  await assert.rejects(requireJourneys([...events.slice(0, -1), events[75]]), /Missing accessibility/)
  await assert.rejects(requireJourneys([pass('390px · something else'), ...events.slice(1)]), /journeys differ/)
  for (const invalid of [events[0], { type: 'test:fail', data: { name: 'fixture' } },
    { type: 'test:pass', data: { name: 'skipped', skip: true } },
    { type: 'test:pass', data: { name: 'todo', todo: true } }]) {
    await assert.rejects(requireJourneys([...events, invalid]), /failed, repeated or skipped/)
  }
})
