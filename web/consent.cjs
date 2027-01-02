'use strict'

const assert = require('node:assert/strict')
const { session, checkMetrics } = require('./harness.cjs')

module.exports = async function consent() {
  const hearing = 'How do I request an MHRB hearing?'
  const pass = {
    state: 'answered',
    answer: 'A review panel decides whether detention should continue.',
    ask: 'How do I get help with a review hearing?',
    cite: ['A25'],
    proof: [[1, 'A25', 'whether the detention of the patient should continue']]
  }
  let payload = pass, hold = false, release

  function checkPreparedHearing(q) {
    assert.match(q('h3').textContent, /review hearing/, hearing)
    assert.equal(q('.qa-action')?.href, 'https://example.invalid/forms/7', hearing)
  }

  // Capture calls in memory. Validate them outside fetch so a client error
  // handler cannot turn a failed assertion into an expected offline response.
  const calls = []
  async function fixture(protocol = 'https:', preview = false, ready = true) {
    const requests = []
    async function fetch(url, options) {
      const { body } = options
      calls.push({ url, ...options })
      requests.push(body)
      if (body !== 'status' && hold) await new Promise(resolve => { release = resolve })
      const value = body === 'status' ? { state: ready ? 'ready' : 'offline' } : payload
      return {
        status: 200,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify(value)
      }
    }
    const simulated = session({ protocol, preview, fetch })
    await new Promise(resolve => setImmediate(resolve))
    return { ...simulated, requests }
  }

  for (const [protocol, preview, ready] of [
    ['file:', false, true], ['https:', true, true], ['https:', false, false]
  ]) {
    const local = await fixture(protocol, preview, ready)
    assert.equal(local.ask('Can I ask for a hearing?'), undefined)
    assert.match(local.q('h3').textContent, /review hearing/)
    assert.equal(local.ask(hearing), undefined)
    checkPreparedHearing(local.q)
    local.page.endSession()
    assert.deepEqual(local.requests, ready ? [] : ['status'])
  }

  const { q, ask, page, env, requests, shown, metrics, limits } = await fixture()
  for (const [key, [title, , nonclaim]] of Object.entries(limits)) {
    if (!nonclaim && key !== 'help') {
      page.clearQuestions()
      page.askTopic(key)
      assert(q('.ai-request') && !q('.ai-request').open, key + ' optional preview')
      if (key === 'certificates') assert.match(q('.ai-question').textContent, /Form 4\.1, Form 4\.2/)
    }
    if (!nonclaim || ['private', 'unknown'].includes(key)) continue
    page.clearQuestions()
    page.askTopic(key)
    assert(!q('.ai-request'), key + ' button')
    page.clearQuestions()
    assert(!ask(title), title)
  }

  // The public acronym does not make an identifier or an unknown word safe.
  for (const text of [hearing + ' PHN 0000000000', 'How do I request an MHRBX hearing?']) {
    assert.equal(ask(text), undefined)
    assert.match(q('h3').textContent, /private/)
  }
  for (const text of [
    'My name is TestExample. Can I ask for a review hearing?', 'I can’t breathe, help',
    'Can I have a review? PHN 0000000000', 'What is the capital of Peru?',
    'Should I stop taking my medication?', 'I feel alone.', 'I am TestExample and need a lawyer',
    'I feel unsafe and need a review hearing', 'Can I visit ward 23?',
    'I cannot catch my breath and need a lawyer'
  ]) assert(!ask(text), text)
  for (const prompt of [
    'I have trouble breathing', 'What next?', 'What should I say?',
    'I can barely breathe', 'It is worse', 'What about now?'
  ]) {
    assert(!ask(prompt), prompt)
    assert.match(q('.answer-text').textContent, /Use the call button or tell someone safe nearby now/)
    assert.equal(q('.gee-turn').role, 'alert')
  }
  assert.deepEqual(requests, ['status'])

  for (const [question, expected] of [
    ['How do I ask for a review hearing in BC?', /review hearings/],
    ['Who can recall me from extended leave?', /recall from leave/],
    ['How can I complain about hospital staff?', /complaints about care/],
    ['Can my family visit me?', /visitors/],
    ['Can I contact a lawyer if I am detained?', /legal help/],
    ['Can I say no to medication?', /medication and treatment/],
    ['What does section 35 say about transfers?', /section 35/],
    ['Can I get a second opinion?', /second opinion/],
    ['Can I challenge discrimination if I am in seclusion?', /discrimination/]
  ]) {
    assert(ask(question), question)
    assert.match(q('.ai-question').textContent, expected, question)
    assert(!q('input'))
  }

  // A prepared answer changed on screen is withheld before its sentence is shown.
  for (const [selector, value] of [
    ['h3', 'A different question'], ['.answer-text', 'You can leave today.'],
    ['.answer-phrase', '“I agree to stay.”'], ['.direct-source', 'A different source']
  ]) {
    ask('Can I request a hearing?')
    const button = q('.qa-show'), count = shown.length
    q(selector).textContent = value
    button.onclick()
    assert.equal(shown.length, count, selector)
    assert.match(q('.prepared-answer').textContent, /withheld/, selector)
    page.clearQuestions()
  }

  // Previewing a general question only permits a readiness check.
  async function send() {
    q('.ai-request').open = true
    await q('.ask-ai').onclick()
  }
  // Follow the README example from its prepared answer through explicit consent.
  const before = metrics.length
  const area = ask(hearing)
  checkPreparedHearing(q)
  assert.match(q('.ai-question').textContent, /review hearings/)
  assert.equal(area.open, false)
  area.open = true
  assert.deepEqual(requests, ['status'])
  await q('.ask-ai').onclick()
  assert.deepEqual(requests, ['status', 'ask/7/18/next/0'])
  assert.deepEqual(metrics.slice(before).map(row => row[3]), [1, 1], 'local and verified replies')
  assert(q('.ai-answer').textContent.includes(pass.answer))
  assert.match(q('.ai-source').href, /#section25$/)
  q('.ai-answer').querySelector('.qa-show').onclick()
  assert.equal(shown.at(-1), pass.ask)
  q('.qa-switch').onclick()
  assert(!page.textContent.includes('withheld'))
  assert.equal(metrics.at(-2)[3], 1)
  assert(ask('Help me write it'))
  assert.equal(q('select').value, 'written')
  assert.match(q('.ai-question').textContent, /review hearings/)

  for (const text of [
    'How can I correct mistakes in my medical records?', 'How do I get a mistake in my chart corrected?'
  ]) {
    assert(ask(text)?.open, text)
    assert.match(q('.ai-question').textContent, /correcting personal information/)
    assert.doesNotMatch(q('.ai-question').textContent, /access to medical records|rights notice/)
  }
  assert(ask('What are my rights if I want a second opinion?'))
  assert.doesNotMatch(q('.ai-question').textContent, /rights notice/)
  assert(ask('Should I be told about my rights?'))
  assert.match(q('.ai-question').textContent, /rights notice/)

  // Remove the access topic before sending and check the exact remaining code.
  assert(ask('How can I see my medical records and correct mistakes?').open)
  assert.match(q('.ai-question').textContent, /correcting personal information/)
  assert.match(q('.ai-question').textContent, /access to medical records/)
  const edit = q('.ai-edit')
  edit.open = true
  edit.ontoggle()
  edit.querySelector('button').onclick()
  assert.doesNotMatch(q('.ai-question').textContent, /access to medical records/)
  assert.match(q('.ai-question').textContent, /correcting personal information/)
  q('.ai-request').querySelectorAll('select').at(-1).value = 'written'
  env.geeShareCounts = true
  payload = { ...pass, ask: '<img src=x onerror=alert(1)>' }
  assert.equal(requests.length, 2)
  await send()
  assert.equal(requests.at(-1), 'ask/1/42/written/1')
  assert.match(q('.ai-status').textContent, /couldn’t verify/)
  env.geeShareCounts = false

  const sent = requests.length
  ask('Can I request a hearing?')
  q('.direct-source').href += '?changed'
  await send()
  assert.match(q('.answer-text').textContent, /withheld/)
  assert.equal(requests.length, sent)

  // Each reply below breaks exactly one rule. Keep the prepared answer instead.
  const extra = text => ({ ...pass, answer: pass.answer + ' ' + text })
  for (const bad of [
    extra('You may go home today.'),
    extra('Ask the desk at 604-555-0100.'),
    extra('Ask for help at www.example.invalid today.'),
    extra('Ask about how to stop taking it.'),
    { ...pass, cite: ['P29'], proof: [[1, 'P29', 'a source for a different question']] },
    { state: 'offline' }, { ...pass, proof: [] },
    { ...pass, proof: [[1, 'P29', 'a mismatched source reference']] },
    { ...pass, cite: ['P29'] }, { ...pass, cite: ['A25', 'A25'] },
    { ...pass, answer: 'The hearing must happen in 3 days.' }, { ...pass, extra: true }
  ]) {
    payload = bad
    const start = metrics.length
    ask(hearing)
    await send()
    assert(!q('.ai-answer'))
    assert.match(q('.ai-status').textContent, /couldn’t verify/)
    assert(!q('.prepared-answer').hidden)
    checkPreparedHearing(q)
    assert.equal(q('.ai-source').href, '/get-help')
    assert.deepEqual(metrics.slice(start).map(row => row[3]), [1, 5], 'local and unavailable replies')
  }
  payload = { ...pass, cite: ['unit'] }
  ask('Can my family visit me?')
  await send()
  assert(!q('.ai-answer'))
  payload = {
    state: 'answered', answer: 'The Chilliwack psychiatry guide is one local example.',
    ask: 'Can you explain the policy for this unit?', cite: ['unit'],
    proof: [[1, 'unit', 'a fictional local handbook excerpt']]
  }
  ask('Can my family visit me?')
  await send()
  assert(q('.ai-answer'))
  for (const [question, cite, limit] of [
    ['How do I correct errors in my chart?', 'P29', /year before you requested/],
    ['How can I see my hospital records?', 'P4', /reasonably be separated/],
    ['Where can I complain about my care?', 'Q7', /consent to refer/]
  ]) {
    payload = {
      state: 'answered', answer: 'You can ask where to send a request.', ask: 'Who should I ask?',
      cite: [cite], proof: [[1, cite, 'an excerpt for this fictional test']]
    }
    assert(ask(question), question)
    await send()
    assert(q('.ai-answer'), question)
    assert.match(q('.ai-scope').textContent, limit)
    assert(q('.ai-answer').querySelector('.qa-show'))
    if (cite === 'Q7') assert(q('.ai-answer').querySelectorAll('a').some(a => a.href.endsWith('#section4')))
  }

  // Fire the simulated deadline while a valid reply is held in flight.
  hold = true
  payload = pass
  const sentBeforeTimeout = requests.length
  const schedule = env.setTimeout
  let expire
  ask(hearing)
  env.setTimeout = callback => { expire = callback }
  const late = send()
  env.setTimeout = schedule
  expire()
  assert(calls.at(-1).signal.aborted)
  release()
  await late
  assert(!q('.ai-answer'))
  checkPreparedHearing(q)
  assert.equal(q('.ai-source').href, '/get-help')
  assert.equal(requests.length, sentBeforeTimeout + 1, 'no automatic retry')

  // Clearing before a held reply arrives must abort the request and prevent restoration.
  ask(hearing)
  const waiting = send()
  q('.erase').onclick()
  assert(calls.at(-1).signal.aborted)
  release()
  await waiting
  assert(!q('.ai-answer'))
  assert(!ask('Help me write it'))
  page.endSession()
  assert(requests.slice(1).every(s => /^ask\/\d\/[0-9.]+\/(next|written)\/[01]$/.test(s)))
  for (const call of calls) {
    assert.equal(call.method, 'POST')
    assert.equal(call.url, '/gee-answer')
    assert.equal(call.credentials, 'omit')
    assert.equal(call.referrerPolicy, 'no-referrer')
    assert.deepEqual({ ...call.headers }, { 'X-Gee-Answer': '0000000000000001' })
  }
  checkMetrics(metrics)
}
