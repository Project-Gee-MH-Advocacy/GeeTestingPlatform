'use strict'

const assert = require('node:assert/strict')
const { session, checkMetrics } = require('./harness.cjs')

module.exports = async function consent() {
  const pass={state:'answered',answer:'A review panel decides whether detention should continue.',ask:'How do I get help with a review hearing?',cite:['A25'],proof:[[1,'A25','whether the detention of the patient should continue']]}
  const tick=()=>new Promise(resolve=>setImmediate(resolve))
  let payload=pass,hold=false,release
  async function fixture(protocol='https:',preview=false,ready=true){
   const requests=[]
   const simulated = session({ protocol, preview, fetch: async (url,opts) => {
     assert.equal(opts.method, 'POST')
     assert.equal(url,'/gee-answer')
     assert.equal(opts.credentials,'omit')
     assert.equal(opts.referrerPolicy,'no-referrer')
     assert.match(opts.headers['X-Gee-Answer'],/^[0-9a-f]{16}$/)
     requests.push(opts.body)
     if(opts.body!=='status'&&hold)await new Promise(r=>{release=r})
     const val=opts.body==='status'?{state:ready?'ready':'offline'}:payload
     return {status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify(val)}
   }})
   await tick()
   return { ...simulated, requests }
  }
  for(const [protocol,preview,ready] of [['file:',false,true],['https:',true,true],['https:',false,false]]){
   const a=await fixture(protocol,preview,ready)
   assert.equal(a.ask('Can I ask for a hearing?'),undefined)
   assert.match(a.q('h3').textContent,/review hearing/)
   a.page.endSession()
   assert.deepEqual(a.requests,ready?[]:['status'])
  }
  const {q,ask,page,env,requests,shown,metrics,limits}=await fixture()
  for(const [key,[title,,nonclaim]] of Object.entries(limits)){
   if(!nonclaim&&key!=='help'){
    page.clearQuestions()
    page.askTopic(key)
    assert(q('.ai-request')&&!q('.ai-request').open,key+' optional preview')
    if(key==='certificates')assert.match(q('.ai-question').textContent,/Form 4.1, Form 4.2/)
   }
   if(!nonclaim||['private','unknown'].includes(key))continue
   page.clearQuestions()
   page.askTopic(key)
   assert(!q('.ai-request'),key+' button')
   page.clearQuestions()
   assert(!ask(title),title)
  }
  for(const text of ['My name is TestExample. Can I ask for a review hearing?','I can’t breathe, help','Can I have a review? PHN 0000000000','What is the capital of Peru?','Should I stop taking my medication?','I feel alone.','I am TestExample and need a lawyer','I feel unsafe and need a review hearing','Can I visit ward 23?','I cannot catch my breath and need a lawyer'])assert(!ask(text),text)
  for(const prompt of ['I have trouble breathing','What next?','What should I say?','I can barely breathe','It is worse','What about now?']){
   assert(!ask(prompt),prompt)
   assert.match(q('.answer-text').textContent,/Use the call button or tell someone safe nearby now/)
   assert.equal(q('.gee-turn').role,'alert')
  }
  assert.deepEqual(requests,['status'])
  for(const [question,expect] of [
     ['Who can recall me from extended leave?',/recall from leave/],
     ['How can I complain about hospital staff?',/complaints about care/],
     ['Can my family visit me?',/visitors/],
     ['Can I contact a lawyer if I am detained?',/legal help/],
     ['Can I say no to medication?',/medication and treatment/],
     ['What does section 35 say about transfers?',/section 35/],
     ['Can I get a second opinion?',/second opinion/],
     ['Can I challenge discrimination if I am in seclusion?',/discrimination/]
  ]){
   const area=ask(question)
   assert(area,question)
   assert.match(q('.ai-question').textContent,expect,question)
   assert(!q('input'))
  }
  assert.deepEqual(requests,['status'])

  // An offer only prepares a preview. Only explicit confirmation can send a code.
  const send=async()=>{q('.ai-request').open=true;await q('.ask-ai').onclick()}
  const area=ask('How do I ask for a review hearing in BC?')
  assert.equal(area.open,false)
  await send()
  assert.match(requests.at(-1),/^ask\/7\/[0-9.]+\/next\/0$/)
  assert(q('.ai-answer').textContent.includes(pass.answer))
  assert.match(q('.ai-source').href,/#section25$/)
  q('.ai-answer').querySelector('.qa-show').onclick()
  assert.equal(shown.at(-1),pass.ask)
  q('.qa-switch').onclick()
  assert(!page.textContent.includes('withheld'))
  assert.equal(metrics.at(-2)[3],1)
  assert(ask('Help me write it'))
  assert.equal(q('select').value,'written')
  assert.match(q('.ai-question').textContent,/review hearings/)
  for(const text of ['How can I correct mistakes in my medical records?', 'How do I get a mistake in my chart corrected?']){
   assert(ask(text)?.open,text)
   assert.match(q('.ai-question').textContent,/correcting personal information/)
   assert.doesNotMatch(q('.ai-question').textContent,/access to medical records|rights notice/)
  }
  assert(ask('What are my rights if I want a second opinion?'))
  assert.doesNotMatch(q('.ai-question').textContent,/rights notice/)
  assert(ask('Should I be told about my rights?'))
  assert.match(q('.ai-question').textContent,/rights notice/)
  assert(ask('How can I see my medical records and correct mistakes?').open)
  assert.match(q('.ai-question').textContent,/correcting personal information/)
  assert.match(q('.ai-question').textContent,/access to medical records/)
  const edit=q('.ai-edit')
  edit.open=true;edit.ontoggle()
  edit.querySelector('button').onclick()
  q('.ai-request').querySelectorAll('select').at(-1).value='written'
  env.geeShareCounts=true
  payload={...pass,ask:'<img src=x onerror=alert(1)>'}
  await send()
  assert.match(requests.at(-1),/^ask\/1\/[0-9]+\/written\/1$/)
  assert.match(q('.ai-status').textContent,/couldn’t verify/)
  env.geeShareCounts=false
  const sent=requests.length
  ask('Can I request a hearing?')
  q('.direct-source').href+='?changed'
  await send()
  assert.match(q('.answer-text').textContent,/withheld/)
  assert.equal(requests.length,sent)
  for(const bad of [{state:'offline'},{...pass,proof:[]},{...pass,proof:[[1,'P29','a mismatched source reference']]},{...pass,cite:['P29']},{...pass,cite:['A25','A25']},{...pass,answer:'The hearing must happen in 3 days.'},{...pass,extra:true}]){
   payload=bad
   ask('Can I request a hearing?')
   await send()
   assert(!q('.ai-answer'));assert.match(q('.ai-status').textContent,/couldn’t verify/)
   assert(!q('.prepared-answer').hidden)
  }
  payload={...pass,cite:['unit']}
  ask('Can my family visit me?')
  await send()
  assert(!q('.ai-answer'))
  payload={state:'answered',answer:'The Chilliwack psychiatry guide is one local example.',ask:'Can you explain the policy for this unit?',cite:['unit'],proof:[[1,'unit','a fictional local handbook excerpt']]}
  ask('Can my family visit me?')
  await send()
  assert(q('.ai-answer'))
    for(const [question,cite,limit] of [
     ['How do I correct errors in my chart?','P29',/year before you requested/],
     ['How can I see my hospital records?','P4',/reasonably be separated/],
     ['Where can I complain about my care?','Q7',/consent to refer/]
    ]){
     payload={state:'answered',answer:'You can ask where to send a request.',ask:'Who should I ask?',cite:[cite],proof:[[1,cite,'an excerpt for this fictional test']]}
     assert(ask(question),question)
     await send()
     assert(q('.ai-answer'),question)
     assert.match(q('.ai-scope').textContent,limit)
     assert(q('.ai-answer').querySelector('.qa-show'))
     if(cite==='Q7')assert(q('.ai-answer').querySelectorAll('a').some(a=>a.href.endsWith('#section4')))
    }

  // A late reply must not restore a cleared draft.
  hold=true;payload=pass
  ask('Can I ask for a hearing?')
  const waiting=send()
  q('.erase').onclick();release();await waiting
  assert(!q('.ai-answer'));assert(!ask('Help me write it'))
  page.endSession()
  assert(requests.slice(1).every(s=>/^ask\/\d\/[0-9.]+\/(next|written)\/[01]$/.test(s)))
  checkMetrics(metrics)
}
