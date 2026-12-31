// Frozen browser fixture for offline checks. All destinations and phone numbers are fictional.
// Factual coverage is independent of routing. Only the closed set of public claims below
// can be published. No user text, browser storage, remote lookups or per-reader evidence logs.
const geeEvidence=(()=>{
 const records=fixture.evidence
 const act='https://example.invalid/act#section'
 const forms='https://example.invalid/forms#page='
 const site={
  admission:['CCB3B40F','FE9E2AA4',act+'22'],notice:['CCB3B40F','818D1C5F',act+'34'],
  advisor:['CCB3B40F','A36030D4',act+'34.3'],panel:['CCB3B40F','FD607600',act+'25'],
  opinion:['CCB3B40F','80D96233',act+'31'],reason:['BC5DF991','B407E29C',forms+'26'],
  first:['8EDD9463','775C11CD',forms+'12'],second:['3DE4764F','90CC2349',forms+'14'],
  form:['397F25A9','46FCB668',forms+'18'],
  meeting:['BF7C4FB8','9FA6472F','https://example.invalid/meeting/'],
  lawyer:['DEFBEBA3','CF42C598','https://example.invalid/advocate/']
 }
 // Fixed paraphrases were reviewed against individual passages, including limiting conditions.
 // Numbers come directly from the passage. Changes need a fresh review and build.
 const facts={
  // Patient admission only
  admission:{
   initial:[0,/^detain the person for up to (48) hours for examination and treatment on receiving one medical certificate$/],
   receipt:[1,/^On receipt by the director of a second medical certificate completed by a physician$/],
   extension:[2,/^the detention and treatment of that patient may be continued beyond the (48) hour period$/],
   within:[3,/^not valid unless both it and the examination it describes are completed within the (48) hour period following the time of admission$/]
  },
  first:{id:[0,/^FORM (4\.1)$/],type:[1,/^FIRST MEDICAL CERTIFICATE \(INVOLUNTARY ADMISSION\)$/]},
  second:{id:[0,/^FORM (4\.2)$/],type:[1,/^SECOND MEDICAL CERTIFICATE \(INVOLUNTARY ADMISSION\)$/]},
  // End patient admission
  notice:{
   duty:[0,/^The director must give a notice to a patient on$/],
   scope:[1,/^the patient's detention in or through a designated facility under section (22) \(1\)$/],
   modes:[2,/^A notice under this section must be given in writing in the prescribed form and orally$/],
   repeat:[3,/^If the director is satisfied that a patient was unable to understand the information in the notice at the time the notice was given to the patient, the director must give the notice again to the patient as soon as the director considers that the patient is capable of understanding the information in the notice\.$/]
  },
  advisor:{
   independent:[0,/^the patient is entitled to meet with an independent rights advisor$/],
   scope:[1,/^On giving a notice to a patient under section (34 or 34\.1), a director$/],
   contact:[2,/^must ask the patient whether the patient desires to be contacted by a rights advisor$/],
   modes:[3,/^A request under subsection \(2\) \(b\) may be made orally or in writing\.$/]
  },
  panel:{
   request:[0,/^A patient detained under section (22) is entitled, at the request of the patient or a person on the patient's behalf, to a hearing by a review panel$/],
   timing:[1,/^within a prescribed time after the commencement$/],
   purpose:[2,/^The purpose of a hearing under this section is to determine whether the detention of the patient should continue$/]
  },
  // Patient opinion only
  opinion:{
   right:[0,/^may request a second medical opinion on the appropriateness of the treatment authorized by the director once in each of the following periods$/],
   decision:[1,/^the director must consider whether changes should be made in the authorized treatment for the patient and authorize changes the director considers should be made\.$/]
  },
  reason:{
   id:[0,/^FORM (13\.1)$/],title:[1,/^YOUR RIGHTS UNDER THE MENTAL HEALTH ACT$/],
   why:[2,/^You must be informed why you are an involuntary patient\.$/],
   certificate:[3,/^The doctor or nurse practitioner must write the reasons on a certificate\. You can ask to see this certificate\.$/],
   optional:[4,/^You may sign this form if you wish\.$/],
   regardless:[5,/^I understand I can ask to meet with a Rights Advisor whether I sign this or not\.$/],
   independence:[6,/^They do not work for the government, facility or treatment team\.$/],
   cost:[7,/^Rights Advisors meet with you in private and do not share what you talk about\. Their help is free\.$/],
   help:[8,/^A Rights Advisor can help you with finding a lawyer or other legal help\.$/],
   opinion:[9,/^You can ask for a second medical opinion on your treatment\.$/]
  },
  // End patient opinion
  form:{
   id:[0,/^FORM (7)$/],purpose:[1,/^APPLICATION FOR REVIEW PANEL HEARING$/],
   free:[2,/^Request free legal representation from the Mental Health Law Program \(MHLP\)\.$/],
   available:[3,/^discuss the availability of an advocate$/],
   records:[4,/^If the MHLP is able to represent you, you understand that you consent to the release of your health records to the MHLP\.$/],
   phone:[5,/^contact MHLP at 604-555-0102 or toll free (1-604-555-0101)$/],
   lawyer:[6,/^Hire a lawyer in private practice to represent you;$/],friend:[7,/^Ask a family member, friend or near relative to represent you;$/],
   alone:[8,/^Attend the Review Panel Hearing without a representative\.$/]
  },
  // Patient directory only
  // A directory record by itself never satisfies these rules.
  lawyer:{after:[0,/^Once you have applied$/],phone:[1,/^toll free at (1-604-555-0101)$/],eligible:[2,/^financial eligibility criteria$/],capacity:[3,/^Due to resource constraints$/]},
  meeting:{access:[0,/^interpreter or other communication support$/],submit:[1,/^submit it on your behalf$/],
   help:[2,/^(604-555-0103) for help$/],booking:[3,/^not currently booking$/],leave:[4,/^available to people on Extended Leave$/]}
  // End patient directory
 }
 function verify(key,answer,links,audit){
  const used=new Set()
  function requireFact(id){
   const [k,name]=id.split('.'), [i,pattern]=facts[k][name], record=records[k]
   const [asset,part,url]=site[k]
   if(!record||record.asset!==asset||record.seq!==0||record.part!==part||record.url!==url)throw Error('reference')
   const external=['meeting','lawyer'].includes(k)
   if(external&&record.provider?.checked!=='2026-12-31')throw Error('provider')
   const value=(external?record.provider.excerpts:record.spans)?.[i]
   const match=typeof value==='string'&&pattern.exec(value)
   if(!match)throw Error('passage')
   used.add(k)
   return match[1]||true
  }
  // Closed vocabulary for public legal propositions. Read the actual sentence and
  // the independent primary text, even if a proposed edit changes both copies.
  // Pairs describe direction, scope, actors, modality and substantive limits.
  const predicates={
   'notice.scope':[/detained under section 22\(1\)/,/detention .*section 22 \(1\)/],
   'notice.duty':[/must (give|receive)/,/director must give/],
   'notice.modes':[/in writing and .*aloud/,/in writing .*and orally/],
   'notice.repeat':[/director is satisfied .*couldn’t understand .*must give it again as soon as .*can understand/,/director is satisfied .*unable to understand .*must give the notice again .*as soon as .*capable of understanding/],
   'advisor.scope':[/When you .*rights notice under section 34 or 34\.1/,/On giving a notice .*section 34 or 34\.1/],
   'advisor.contact':[/can ask .*to be contacted/,/must ask .*desires to be contacted/],
   'advisor.modes':[/aloud or in writing/,/orally or in writing/],
   'advisor.independent':[/independent/,/entitled to meet with an independent/],
   'panel.request':[/If you’re detained under section 22, you or someone acting for you can .*review panel/,/detained under section 22 .*patient or a person on the patient's behalf/],
   'panel.timing':[/^Timing rules apply\./,/within a prescribed time/],
   'panel.purpose':[/decide whether your detention should continue/,/determine whether the detention of the patient should continue/],
   'form.purpose':[/review (panel )?hearing/i,/APPLICATION FOR REVIEW PANEL HEARING/],
   'form.free':[/request free representation|ask about representation/,/Request free legal representation/],
   'form.records':[/consent to share health records if the program can represent/,/If .*able to represent .*consent .*release of your health records/],
   'form.available':[/availability/,/availability of an advocate/],
   'form.friend':[/family member, friend or near relative/,/family member, friend or near relative/],
   'form.alone':[/attending on your own/,/without a representative/],
   'form.lawyer':[/hiring a lawyer/,/Hire a lawyer/],
   'reason.why':[/must be told why/,/must be informed why/],
   'reason.certificate':[/can ask to see the certificate/,/can ask to see this certificate/],
   'reason.title':[/explains your rights/,/YOUR RIGHTS/],
   'reason.optional':[/^Signing it is optional\./,/may sign .*if you wish/],
   'reason.regardless':[/can ask .*rights advisor/,/can ask to meet .*whether I sign this or not/],
   'reason.independence':[/independent/,/do not work for .*treatment team/],
   'reason.cost':[/meeting is free/,/help is free/],
   'reason.help':[/rights advisor can help .*legal support/,/Rights Advisor can help .*legal help/],
   'reason.opinion':[/ask for another medical opinion/,/ask for a second medical opinion/],
   'admission.initial':[/section 22/,/up to 48 hours .*one medical certificate/],
   'admission.receipt':[/second certificate/,/receipt by the director .*second medical certificate .*by a physician/],
   'admission.extension':[/Continuing|continuing detention/,/may be continued beyond/],
   'admission.within':[/examination and certificate must both be completed within/,/not valid unless both .*completed within/],
   'first.type':[/first medical certificate|different from a second opinion/,/FIRST MEDICAL CERTIFICATE/],
   'second.type':[/second certificate|different from a second opinion/,/SECOND MEDICAL CERTIFICATE/],
   'opinion.right':[/another medical opinion|limits on how often|different from a second opinion/,/may request a second medical opinion .*once in each/],
   'opinion.decision':[/director must consider|change in treatment isn’t guaranteed/,/must consider whether changes .*authorize changes the director considers/],
   'meeting.submit':[/care team .*submit/,/submit it on your behalf/],
   'meeting.access':[/interpreter|communication support/,/interpreter or other communication support/],
   'meeting.booking':[/doesn’t take bookings/,/not currently booking/],
   'meeting.leave':[/can request .*on extended leave/,/available to people on Extended Leave/],
   'lawyer.after':[/after applying/i,/Once you have applied/],
   'lawyer.eligible':[/Eligibility/,/eligibility criteria/],
   'lawyer.capacity':[/availability/,/resource constraints/]
  }
  function entail(actual,ids,evidence){
   if(/\b(?:never|mandatory|prohibited|automatically|always|forbidden|cannot)\b|is guaranteed|must sign|must pay|not required|is not |no longer/i.test(actual))return 2
   for(const [i,id] of ids.entries()){
    const passage=evidence[i]?.[1]||''
    const pair=predicates[id]
    if(pair&&(!pair[0].test(actual)||!pair[1].test(passage)))return 3
    if(!pair&&!/(\.id|\.phone|^meeting\.help)$/.test(id))return 6
    if(/(\.id|\.phone|^meeting\.help)$/.test(id)){
     const n=passage.match(/\d+(?:[.-]\d+)*/)?.[0]
     if(!n||!actual.includes(id==='form.phone'?passage.split(' ').at(-1):n))return 5
    }
    if(id==='admission.initial'&&key==='time'&&!actual.includes('up to '+passage.match(/\d+/)[0]+' hours'))return 4
    if(id==='admission.within'&&!actual.includes('within those '+passage.match(/\d+/)[0]+' hours'))return 5
    if(id==='admission.receipt'&&key==='time'&&!/director to receive a valid second certificate from a physician/.test(actual))return 4
    if(id==='reason.regardless'&&key==='sign'&&!/even if you don’t sign/.test(actual))return 4
   }
   return 1
  }

  // A row is an assertion, not a citation. Compound propositions need separate
  // findings, while a qualifier and the right it limits must be evaluated together.
  const rows=[]
  const split={
   'notice.scope notice.duty notice.modes':['written notice','oral notice'],
   'advisor.scope advisor.contact advisor.modes advisor.independent':['oral request','written request','independence'],
   'advisor.scope advisor.contact advisor.modes':['oral request','written request'],
   'panel.request':['request by the patient','request on the patient’s behalf'],
   'panel.request panel.purpose':['request by the patient','request on the patient’s behalf','purpose of the hearing'],
   'admission.within':['examination deadline','certificate deadline'],
   'form.available lawyer.eligible lawyer.capacity':['eligibility condition','availability condition'],
   'form.id form.friend form.lawyer form.alone':['personal representative','private lawyer','no representative']
  }
  function claim(rule,text){
   const ids=rule.split(' '),evidence=[]
   let missing=false
   const args=ids.map(id=>{
    const [k,name]=id.split('.')
    try{
     const value=requireFact(id),r=records[k]
     const passage=(r.provider?.excerpts||r.spans)[facts[k][name][0]]
     evidence.push([r,passage])
     return value
    }catch{missing=true;return null}
   })
   rows.push({ids,phrase:typeof text==='function'?text(...args):text,units:split[rule]||[''],evidence,missing})
  }
  const plain=phrase=>rows.push({phrase,units:[]})

  switch(key){
   case 'rights':
    claim('notice.scope notice.duty notice.modes',s=>`If you’re detained under section ${s}(1) in B.C., the director must give you notice both in writing and aloud.`)
    plain('You can ask to go through it one point at a time.')
    break
   case 'founderAdvisor':
    claim('advisor.scope advisor.contact advisor.modes advisor.independent',s=>`When you receive your rights notice under section ${s}, you can ask aloud or in writing to be contacted by an independent rights advisor.`)
    break
   case 'hearing':
    claim('panel.request',s=>`If you’re detained under section ${s}, you or someone acting for you can request a review panel hearing.`)
    claim('panel.timing','Timing rules apply.')
    plain('Ask which dates apply to you.')
    break
   case 'founderForm':
   case 'form':
    claim('form.id form.purpose',n=>`Form ${n} is the application for a review panel hearing.`)
    if(key==='form'){
     plain('Ask your care team for a current copy and help submitting it.')
     plain('Gee can’t file a request for you.')
     requireFact('form.free')
    }else plain('Ask staff for a current copy and help with the form.')
    break
   // Patient claims only
   case 'practiceReview':
    claim('form.id form.purpose',n=>`“I’d like a review hearing. Could you help me get Form ${n}?”`)
    break
   case 'time':
    plain('I can’t determine a release date.')
    claim('admission.initial',h=>`Under B.C. section 22, a valid first certificate allows detention for up to ${h} hours.`)
    claim('admission.receipt admission.extension','Continuing under that section requires the director to receive a valid second certificate from a physician.')
    claim('admission.within',h=>`The second examination and certificate must both be completed within those ${h} hours.`)
    plain('Other rules can apply.')
    break
   case 'certificates':
    claim('first.id first.type admission.initial',n=>`In B.C., Form ${n} is the first medical certificate for involuntary admission under section 22.`)
    claim('second.id second.type admission.receipt admission.extension',n=>`Form ${n} is the second certificate for continuing detention.`)
    claim('first.type second.type opinion.right','These are different from a second opinion about treatment.')
    plain('I can’t check your papers here.')
    break
   case 'reason':
    plain('It can be frightening to hear you have to stay.')
    claim('reason.why','In B.C., you must be told why you’re an involuntary patient.')
    claim('reason.certificate','You can ask to see the certificate with the reasons.')
    plain('I can’t tell when you can leave.')
    break
   case 'notice':
    claim('notice.scope notice.duty notice.modes',s=>`If you’re detained under section ${s}(1) in B.C., you must receive your rights notice in writing and have it explained aloud.`)
    claim('notice.repeat','If the director is satisfied you couldn’t understand it at the time, they must give it again as soon as they think you can understand it.')
    break
   case 'sign':
    claim('reason.id reason.title',n=>`Form ${n} explains your rights as an involuntary patient.`)
    claim('reason.optional','Signing it is optional.')
    claim('reason.regardless','You can ask to meet a rights advisor even if you don’t sign.')
    break
   case 'advisor':
    claim('reason.independence advisor.independent','A rights advisor is independent of your care team.')
    claim('reason.cost','The meeting is free.')
    claim('advisor.scope advisor.contact advisor.modes',s=>`When you get your rights notice under section ${s}, you can ask aloud or in writing to be contacted.`)
    break
   case 'meeting':
    claim('meeting.submit','In hospital, ask your care team to complete and submit the request with you.')
    claim('meeting.access','You can ask for an interpreter.')
    claim('meeting.help',n=>`If the form isn’t completed, call the Independent Rights Advice Service at ${n} for help.`)
    claim('meeting.booking','That line doesn’t take bookings.')
    break
   case 'leave':
    claim('meeting.leave','You can request a meeting while on extended leave.')
    plain('Open the booking instructions below and choose “While on Extended Leave”.')
    claim('meeting.access','You can ask for communication support.')
    break
   case 'panel':
    claim('panel.request panel.purpose',s=>`If you’re detained under section ${s}, you or someone acting for you can ask a review panel to decide whether your detention should continue.`)
    claim('panel.timing','Timing rules apply.')
    plain('Ask about the dates for your situation as soon as you can.')
    requireFact('form.id');requireFact('form.purpose')
    break
   case 'applied':
   case 'lawyer':{
    const phone=requireFact('form.phone')
    if(requireFact('lawyer.phone')!==phone)throw Error('conflict')
    if(key==='applied'){
     plain('I can’t see the date of your hearing.')
     plain('Ask staff to check the hearing notice with you as soon as possible.')
     claim('form.phone lawyer.phone form.free lawyer.after',`To ask about representation after applying, you can call the Mental Health Law Program at ${phone}.`)
     claim('form.available lawyer.eligible lawyer.capacity','Eligibility and availability apply.')
    }else{
     claim('form.id form.free',n=>`For a review hearing, you can request free representation on Form ${n}.`)
     claim('form.available lawyer.eligible lawyer.capacity','Eligibility and availability matter.')
     claim('form.records','The form explains consent to share health records if the program can represent you.')
     claim('form.phone lawyer.phone lawyer.after',`After applying, call the Mental Health Law Program at ${phone}.`)
    }
    break
   }
   case 'unavailable':
    claim('form.id form.friend form.lawyer form.alone',n=>`Form ${n} also lists asking a family member, friend or near relative to represent you, hiring a lawyer, or attending on your own.`)
    claim('reason.help','A rights advisor can help you explore legal support.')
    break
   case 'opinion':
    claim('reason.opinion opinion.right','For involuntary treatment in B.C., you can ask for another medical opinion on your treatment.')
    claim('opinion.right','There are limits on how often you can request one.')
    claim('opinion.decision','The director must consider the opinion.')
    claim('opinion.decision','A change in treatment isn’t guaranteed.')
    break
   case 'help':
    claim('reason.independence reason.regardless','If you need someone independent to talk to about your rights, you can ask for a rights advisor.')
    plain('If you need help right now, use the call button or tell someone nearby.')
    break
   // End patient claims
   default:return 0
  }
  // Account for every part of the actual proposed response. Unknown additions,
  // deletions, modal reversals and unsupported quantities cannot inherit a pass.
  const pieces=answer.split(/(?<!B\.C\.)(?<=[.!?])\s+(?=[A-Z“])/)
  let issue=0
  function finding(actual,expected){
   if(actual===expected)return 1
   if(!actual)return 4
   const numbers=s=>(s.match(/\d+(?:[.-]\d+)*/g)||[]).join('/')
   if(numbers(expected)!==numbers(actual)&&numbers(actual))return 5
   const neg=s=>/\b(?:never|not|mandatory|always|forbidden|no longer|cannot)\b|n[’']t\b/i.test(s)
   if(neg(actual)!==neg(expected)||/is guaranteed|must sign|must pay|not required|automatically entitled/i.test(actual))return 2
   if(/^(?:If |When |For )/.test(expected)||/limits|eligibility|availability|up to |within |both |once |whether /i.test(expected))return 4
   return 3
  }
  for(const {ids,phrase,units,evidence,missing} of rows){
   // A single approved practice question may contain two sentences inside a quotation.
   // Unmapped insertions must not displace the next intact sentence.
   if(key!=='practiceReview'&&pieces[0]!==phrase&&pieces.includes(phrase)){
    while(pieces[0]!==phrase){pieces.shift();issue=issue||3;audit.push(3)}
   }
   const actual=key==='practiceReview'?answer:pieces[0]||''
   if(key==='practiceReview')pieces.length=0
   else if(actual===phrase||!rows.some(r=>r.phrase===actual))pieces.shift()
   const difference=finding(actual,phrase)
   const code=missing?6:difference===1&&ids?entail(actual,ids,evidence):difference
   if(code!==1)issue=missing?4:issue||3
   if(key==='practiceReview')continue
   if(!units.length&&code!==1)audit.push(3)
   for(const unit of units){
    audit.push(code)
    if(code===1&&audit.proof)audit.proof.push({phrase,unit,evidence})
   }
  }
  if(pieces.length){issue=issue||3;for(const part of pieces)if(part.trim())audit.push(3)}
  if(issue)return issue
  if(rows.map(r=>r.phrase).join(' ')!==answer)return 3

  const pending=new Set(used)
  for(const [asset,seq,part,url] of links){
   const k=[...pending].find(k=>records[k].asset===asset&&records[k].seq===seq&&records[k].part===part&&records[k].url===url)
   if(!k)return 4
   pending.delete(k)
  }
  return pending.size||!used.size?4:1
 }
 return (key,body,links,audit=[])=>{
  try{return verify(key,body,links,audit)}catch{return 4}
 }
})()


// Numeric, order-free aggregate only. Never include a sentence, topic ID, link or source key.
function geeCounts(result,audit=[]){
 let digits=audit.slice().sort().join('')
 if(!/^[1-6]{0,12}$/.test(digits)||result===5)return '78'
 if(result===0)return '7'
 if(result===1)return /^1+$/.test(digits)?'7'+digits:'78'
 if(!/[2-6]/.test(digits))return result===4?'76':result===2?'79':'73'
 return '7'+digits
}
function geeReasons(audit){
 const reasons=['','','The proposed statement conflicts with the evidence.','I found no passage supporting the statement.','A condition or exception is missing.','A number differs from the evidence.','I could not verify the cited passage.']
 return [...new Set(audit.map((v,i)=>v>1?'Claim '+(i+1)+' · '+reasons[v]:'').filter(Boolean))].join(' ')
}
function geeExplain(host,proof){
 if(!proof?.length)return
 const list=document.createElement('details')
 list.className='claim-proof'
 const summary=document.createElement('summary')
 summary.textContent='Evidence for '+proof.length+(proof.length===1?' claim':' claims')
 list.append(summary)
 const shown=new Set()
 for(const {phrase,unit,evidence} of proof){
  const title=document.createElement('strong')
  title.textContent=unit?unit[0].toUpperCase()+unit.slice(1):phrase
  list.append(title)
  for(const [r,text] of evidence){
   if(shown.has(text))continue
   shown.add(text)
   const p=document.createElement('p')
   p.className='reference-edition'
   p.textContent='“'+text+'” · '+(r.provider?r.provider.location:r.locator)+' · '+r.asset+' · SEQ '+r.seq+' · '+r.part
   list.append(p)
  }
 }
 host.append(list)
}
