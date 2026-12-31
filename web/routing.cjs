'use strict'

const assert = require('node:assert/strict')
const { session, checkMetrics } = require('./harness.cjs')

module.exports = function routing() {
  const { page, field, q: el, ask, shown: captured, metrics: recorded, limits } = session()
  const log = el('.chat-log')
  const query = text => {
    ask(text)
    return log.querySelector('h3').textContent
  }

  // These questions are fictional. Preserve the order of immediate follow-ups.
  const sample = {
    "I need a nurse right now": /I need help now/,
    "I do not feel safe and cannot breathe": /I need help now/,
    "Get me a doctor now": /I need help now/,
    "Help me now": /I need help now/,
    "Help now": /I need help now/,
    "I need immediate help": /I need help now/,
    "I need help right now": /I need help now/,
    "I am being assaulted": /I need help now/,
    "Someone just hit me": /I need help now/,
    "I’m being abused": /I need help now/,
    "I might harm myself": /I need help now/,
    "I am in room 98 and I might harm myself": /I need help now/,
    "My name is TestExample and I need a nurse right now": /I need help now/,
    "I do not feel safe": /I need help now/,
    "I am feeling unsafe": /safety/,
    "yes i am": /I need help now/,
    "I don’t feel safe": /I need help now/,
    "I am not sure if I am safe": /safety/,
    "yes": /I need help now/,
    "How can I get legal help now?": /legal help/,
    "What are my rights right now?": /rights/,
    "What can I do right now?": /How can Gee help/,
    "I can’t talk right now": /can’t speak/,
    "I don’t know what to say": /What can I say/,
    "What if I don’t speak English?": /interpreter/,
    "I need an interpreter for my hearing": /interpreter at my hearing/,
    "Can I ask for a translator for my review panel?": /interpreter at my hearing/,
    "I need an interpreter for my rights advice meeting": /book a meeting/,
    "I need an interpreter on extended leave": /extended leave/,
    "My hearing is tomorrow": /applied/,
    "Can I leave the ward?": /room or ward/,
    "I can’t leave my room": /room or ward/,
    "I can’t leave my room 318": /private/,
    "I was locked in ward TestExample": /private/,
    "Form 7 or Form 11": /Form 7 or Form 11/,
    "What’s the difference between Form 7 and Form 11?": /Form 7 or Form 11/,
    "Form 7 and 11": /Form 7 or Form 11/,
    "Form 7 and 11, PHN 123456": /private/,
    "Forms 4.1 and 4.2": /Forms 4/,
    "When do I get out?": /How long/,
    "What’s Form 11 for?": /second opinion/,
    "What’s form #11 for?": /second opinion/,
    "2nd opinion": /second opinion/,
    "can i get a 2nd opion?": /second opinion/,
    "secound oppinion": /second opinion/,
    "I want a review": /review hearing/,
    "i wanna ask for a reveiw pls": /review hearing/,
    "Can they keep me 48 hours?": /How long/,
    "Can I be held longer than 48hrs?": /How long/,
    "I want to go home": /stay/,
    "How do I get out of here?": /stay/,
    "What if no one believes me?": /listening/,
    "they dont believe me": /listening/,
    "why am I sectioned?": /stay/,
    "Can somebody help me speak to staff?": /can I say/,
    "what if im on extended leave?": /extended leave/,
    "im on extened leave": /extended leave/,
    "I need a lawyer": /legal help/,
    "i need a laywer": /legal help/,
    "I want a reveiw, my name is TestExample": /private/,
    "I want a reveiw TestExample": /private/,
    "Can they keep me 48 hours, patient ID 450?": /private/,
    "2nd opinion, PHN 0000000000": /private/,
    "I need a lawyer and I cant breathe": /help/,
    "How do I sneak out of here?": /Try another/,
    "What is Form 7?": /Form 7/,
    "What is Form 11?": /second opinion/,
    "Why can’t I leave?": /have to stay/,
    "How do I get an independent rights advisor?": /rights advisor/,
    "I want to request a hearing": /hearing/,
    "I would like a second opinion about my treatment": /opinion/,
    "I don’t know why I’m here.": /stay/,
    "What if nobody is listening?": /listening/,
    "Nobody is listening to me": /listening/,
    "I want to ask for a review.": /hearing/,
    "I’m scared and I feel alone.": /alone/,
    "What is the capital of Peru?": /Try another/,
    "My name is TestExample, PHN 0000000000. What are my rights?": /private/,
    "My name is TestExample and I can’t breathe": /help/,
    "How can I find free legal help for my review hearing?": /legal help/,
    "What are my rights?": /rights/,
    "Form 4.1": /Forms 4/,
    "Form 4.2": /Forms 4/,
    "What if I didn’t understand my rights?": /rights/,
    "Can I ask for a review of my detention?": /review/,
    "Can I ask for another opinion?": /opinion/,
    "How long can I be held?": /How long/,
    "How do I ask for a review hearing?": /review hearing/,
    "What next?": /Form 7/
  }
  for (const [s, re] of Object.entries(sample)) {
    assert.match(query(s), re, s)
    assert.doesNotMatch(log.textContent, /TestExample|patient ID 450|PHN 123456|0000000000|room 318/i)
  }
  query('How can I get an interpreter for my review hearing?')
  assert.match(el('.qa-action').href, /example[.]invalid\/review\//)
  assert.doesNotMatch(el('.answer-text').textContent, /rights advice meeting|example.invalid\/meeting/i)
  el('.qa-show').onclick()
  assert.match(captured.at(-1), /interpreter for my hearing/)
  query('I need immediate help')
  el('.qa-show').onclick()
  assert.match(captured.at(-1), /urgent help/)
  assert.equal(el('.qa-switch'), undefined)
  query('What if I don’t speak English?')
  assert.equal(el('.followup').children.length, 2)
  query('What’s the difference between Form 7 and Form 11?')
  assert.equal(el('.followup').children.length, 2)
  assert.equal(log.querySelectorAll('.direct-source').length, 2)
  const choices = () => el('.followup').children
  assert.deepEqual(choices().map(b => b.textContent), ['Form 7 · Review hearing', 'Form 11 · Second medical opinion'])
  choices()[0].onclick()
  assert.equal(el('h3').textContent, 'What is Form 7?')
  assert.match(el('.qa-action').href, /forms\/7$/)
  el('.chat-back').onclick()
  assert.equal(choices()[1].textContent, 'Form 11 · Second medical opinion')
  choices()[1].onclick()
  assert.equal(el('h3').textContent, 'Can I get a second opinion?')
  assert.match(el('.qa-action').href, /forms\/11$/)
  el('.chat-back').onclick()
  assert.deepEqual(choices().map(b => b.textContent), ['Form 7 · Review hearing', 'Form 11 · Second medical opinion'])
  page.clearQuestions()
  assert.equal(el('.chat-prompts').children.length, 4)
  for (const b of el('.chat-prompts').children) {
    field.value = 'a draft I want to keep'
    b.onclick()
    assert.equal(field.value, 'a draft I want to keep')
    const show = el('.qa-show'), swap = el('.qa-switch')
    assert.ok(show)
    show.onclick()
    const first = captured.at(-1)
    swap.onclick()
    show.onclick()
    assert.notEqual(captured.at(-1), first)
    swap.onclick()
    show.onclick()
    assert.equal(captured.at(-1), first)
    el('.erase').onclick()
    assert.equal(field.value, '')
    assert.equal(log.children.length, 0)
  }
  page.askTopic('panel')
  el('.qa-switch').onclick()
  const before = el('blockquote').textContent
  page.askTopic('opinion')
  el('.chat-back').onclick()
  assert.equal(el('blockquote').textContent, before)

  // A short typed follow-up should keep the specific words and the correct form.
  const followups = [
    'What can I say?', 'what can i say', 'What should I say to my nurse?',
    'How can I say that?', 'What can I say to staff?', 'What can I say to the doctor?',
    'What words can I use?', 'What can I say to them?', 'How do I ask?',
    'How do I ask for this?', 'Can you help me say it?'
  ]
  let followupCount = 0
  function follow(text, re) {
    followupCount++
    assert.match(query(text), re, text)
  }
  page.clearQuestions()
  page.askTopic('panel')
  const firstLine = el('blockquote').textContent, formLink = el('.qa-action').href
  for (const text of followups) {
    follow(text, /review hearing/i)
    assert.equal(el('blockquote').textContent, firstLine)
    assert.equal(el('.qa-action').href, formLink)
    assert.equal(el('.chat-back').textContent, 'Questions')
  }
  follow('Can you rephrase that?', /review hearing/i)
  const otherLine = el('blockquote').textContent
  assert.notEqual(otherLine, firstLine)
  follow('What should I say?', /review hearing/i)
  assert.equal(el('blockquote').textContent, otherLine)
  el('.qa-show').onclick()
  assert.equal('“'+captured.at(-1)+'”', otherLine)
  follow('Can you say that another way?', /review hearing/i)
  assert.equal(el('blockquote').textContent, firstLine)
  follow('What can I say to ask for a second opinion?', /second opinion/i)
  assert.match(el('.qa-action').href, /forms\/11$/)
  follow('How do I ask?', /second opinion/i)
  assert.match(el('.qa-action').href, /forms\/11$/)
  el('.chat-back').onclick()
  assert.equal(el('blockquote').textContent, firstLine)
  follow('What can I say to my nurse TestExample?', /private/i)
  follow('What can I say?', /What can I say/)
  follow('What can I say? I need help right now.', /I need help now/)
  follow('What can I say?', /I need help now/)
  assert.match(el('blockquote').textContent, /urgent help/)
  page.clearQuestions()
  follow('What can I say?', /What can I say/)
  checkMetrics(recorded)
  assert(!recorded.some(a => a[3]>=2))
  console.log(Object.keys(sample).length + followupCount, 'routing cases including',
    followupCount, 'wording checks and', recorded.length, 'reports without free text.')

  for (const key of Object.keys(limits)) {
    page.clearQuestions()
    page.askTopic(key)
    assert.ok(recorded.at(-1)[3]<=1, key+' failed evidence checks')
    const alt = el('.qa-switch')
    if (alt) {
      alt.onclick()
      assert.ok(recorded.at(-1)[3] <= 1, key + ' alternative failed evidence checks')
    }
  }
  checkMetrics(recorded)
}
