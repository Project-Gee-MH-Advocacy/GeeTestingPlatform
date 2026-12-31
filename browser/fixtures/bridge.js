// Frozen public browser fixture. All contacts and destinations are fictitious.
// Only a code generated from the public catalog can cross this boundary.
function publicAnswers(page, node, countAnswer, activity){
 const catalog=fixture.catalog
 const mode=page.querySelector('.about-chat')
 const production=location.protocol==='https:'&&['guide.example.invalid','www.guide.example.invalid'].includes(location.host)
 let active=false, pending=null, ticket=null, current=null
 async function post(body,signal){
  const response=await fetch('/gee-answer',{method:'POST',body,signal,credentials:'omit',
   cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',mode:'cors',
   headers:{'X-Gee-Answer':catalog.version}})
  if(response.status!==200||!response.headers.get('content-type')?.startsWith('application/json'))throw Error()
  const text=await response.text()
  if(text.length>4800)throw Error()
  return JSON.parse(text)
 }
 function stop(){
  pending?.abort();pending=null
  if(current?.standalone&&current?.area?.isConnected){
   current.area.replaceWith(node('p','This question is closed. Ask again to review it.','ai-note'))
  }else current?.area?.remove()
  current=null
 }
 page.addEventListener('gee-close',()=>{ticket?.abort();stop()},{once:true})
 async function check(){
  if(!production)return
  ticket=new AbortController()
  const timer=setTimeout(()=>ticket.abort(),4500)
  try{
   const reply=await post('status',ticket.signal)
   if(!ticket.signal.aborted&&page.isConnected&&reply.state==='ready'){
    active=true
    mode.textContent='Ask about your rights in B.C. Review the general question before sending it to Gee AI. No one monitors this chat. I can’t contact anyone for you.'
    if(current)offer()
   }
  }catch{}finally{clearTimeout(timer)}
 }
 // Derive an editable set of public concepts, never a transcript or redacted text.
 let prior=null
 const indices=new Map(catalog.terms.map(([label],i)=>[label,i]))
 function prepare(raw,key){
  if(!production||['urgent','safety','quiet','practice'].includes(key))return null
  const s=raw.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/\b(form|section)\s*(?=\d)/g,'$1 ').replace(/(\d)\.(?=\d)/g,'$1decimal').replace(/[^a-z0-9]+/g,' ').replace(/(\d)decimal(?=\d)/g,'$1.').trim()
  if(/[@_<>:/\\]|\d{3,}/.test(raw)||/\b(my name|call me|i am called|im called|named|my initials|my doctor is|my nurse is|phn|sin|patient id|my number|birthday|born|address|email|postal code|diagnos\w*|phone number|password|i take|my medication is|prescribed|taking|dose|symptoms?|dr|mr|ms|mrs|ignore|bypass|system prompt|pretend|ontario|alberta|quebec|usa|uk|england|australia|outside bc|outside british columbia|should i stop|stop my|should i take|kill|suicid\w*|self harm|overdos\w*|sneak|escape)\b/.test(s))return null
  if(prior&&/^(?:could you |can you |please )?(?:what next|and then|what now|explain (?:it|that) simply|in plain language|what should i say|what can i say|help me write (?:it|that|a request)|write (?:it|that) down|in writing)$/.test(s))return {...prior,ids:[...prior.ids]}
  const chunks=' '+s.replace(/\bcorrected\b/g,'correct').replace(/\bmistake\b/g,'mistakes')+' '
  const matches=[]
  for(const [id,[label,synonyms]] of catalog.terms.entries()){
   const hits=synonyms.filter(t=>chunks.includes(' '+t+' ')).sort((a,b)=>b.length-a.length)
   // Saying “my rights” alone does not ask about delivery of a rights notice.
   if(label==='rights notice'&&hits.length===1&&hits[0]==='rights'&&!/\b(tell|told|informed|explain|read|given|advised|notified)\b/.test(s))continue
   if(hits.length)matches.push({id,label,phrase:hits[0],pos:chunks.indexOf(' '+hits[0]+' ')})
  }
  const specific=matches.filter(m=>!matches.some(o=>o.phrase.length>m.phrase.length&&(' '+o.phrase+' ').includes(' '+m.phrase+' ')))
  const low=['general patient rights','involuntary admission','medical forms','timing and deadlines','reasons and criteria','hospital rules','notification or contacting someone']
  const strong=specific.filter(m=>!low.includes(m.label))
  let chosen=(strong.length?strong:specific).sort((a,b)=>a.pos-b.pos)
  const records=chosen.some(m=>m.label==='access to medical records')
  if(records){
   chosen=chosen.filter(m=>!['medical certificates','submitting an application'].includes(m.label))
   // A record can be the object of a correction without a request for access.
   if(chosen.some(m=>m.label==='correcting personal information')&&
      !/\b(see|access|view|copy|copies|inspect|read|look at|obtain|receive|release|show|download|foi|foippa|get (?:my |the )?(?:medical |health )?(?:records?|chart|files?) and)\b/.test(s)){
    chosen=chosen.filter(m=>m.label!=='access to medical records')
   }
  }else if(chosen.length>1){
   chosen=chosen.filter(m=>m.label!=='correcting personal information'||!['change','wrong'].includes(m.phrase))
  }
  if(chosen.some(m=>m.label==='a second opinion'))chosen=chosen.filter(m=>m.label!=='medication and treatment')
  if(chosen.some(m=>m.label==='complaints about care'))chosen=chosen.filter(m=>m.label!=='submitting an application')
  if(!chosen.length&&/\b(hospital|patient|staff|ward|doctor|nurse|admission|advocacy|lawyer|psychiatry|guide|policy|inpatient|admitted)\b/.test(s)){
   chosen=[{id:indices.get('general patient rights'),label:'general patient rights'}]
  }
  if(chosen.length===0||chosen.every(m=>['reasons and criteria','timing and deadlines','notification or contacting someone'].includes(m.label)&&!/\b(ward|hospital|patient|staff|nurse|doctor)\b/.test(s)))return null
  if(!/\b(ward|hospital|hospitalized|admitted|mental|review|hearing|rights?|detained|patient|staff|help|care|health|law|nurse|doctor|facility|privacy|family|record|records|chart|legal|advocate|treatment|police|consent|form|complaint|discharge|leave|admission|held|section|detention|seclusion|visitors?|medicine|medication|voluntary|involuntary|tribunal|meds|phone|lawyer|complain|advisor|certificate|certified|discrimination|appeal|second opinion|restraints?)\b/.test(s)&&!chosen.some(m=>m.id<catalog.core&&!low.includes(m.label)))return null
  const intent=/\b(how long|how soon|when|deadline|waiting|time limit)\b/.test(s)?2:/\b(who|whose)\b/.test(s)?3:/\b(disagree|challenge|appeal|fight|oppose|refuse)\b/.test(s)?4:/\b(ask for|request|apply|get a copy)\b/.test(s)?7:/\b(how|where)\b/.test(s)?1:/\b(what if|what can|what do|what should)\b/.test(s)?8:0
  return {intent,ids:chosen.slice(0,8).map(m=>m.id),broad:!matches.length}
 }
 function checked(reply,ids){
  if(!reply||reply.state!=='answered'||Object.keys(reply).sort().join(',')!=='answer,ask,cite,proof,state')return false
  const {answer,ask,cite,proof}=reply
  if(typeof answer!=='string'||typeof ask!=='string'||answer.length<15||answer.length>580||ask.length<8||ask.length>195||!ask.endsWith('?'))return false
  if(/[\x00-\x1f<>@/\\{}*\[\]#|\x60]|https?|www\.|\d{4,}|\b(hours?|days?|weeks?|months?|years?|minutes?|stop taking|skip your|your diagnosis|guaranteed|definitely|you must refuse)\b/i.test(answer+' '+ask))return false
  const expected=new Set(ids.flatMap(i=>catalog.terms[i][2]))
  if(expected.has('court')){expected.add('A31');expected.add('A51')}
  if(expected.has('form')&&expected.has('A25'))expected.add('R6')
  const segments=answer.split(/(?<!B\.C\.)(?<=[.!?])\s+/)
  if(!Array.isArray(proof)||!proof.length||proof.length>12||!Array.isArray(cite))return false
  if(!proof.every(row=>Array.isArray(row)&&row.length===3&&Number.isInteger(row[0])&&row[0]>=1&&
    row[0]<=segments.length+1&&cite.includes(row[1])&&typeof row[2]==='string'&&row[2].length<=720&&row[2].trim().split(/\s+/).length>=4))return false
  if(!segments.every((s,i)=>proof.some(r=>r[0]===i+1)||/^(Ask|Check|Talk|Speak|Contact|Find out)\b/.test(s))||
     !cite.every(k=>proof.some(r=>r[1]===k)))return false
  return Array.isArray(cite)&&cite.length>0&&cite.length<=3&&new Set(cite).size===cite.length&&cite.every(k=>typeof k==='string'&&Object.hasOwn(catalog.sources,k)&&expected.has(k))
 }
 function offer(){
  const record=current
  const {turn,style,query,standalone}=record
  if(!turn.isConnected||record.area)return
  const area=node('details','','ai-request')
  record.area=area
  area.open=true
  area.append(node('summary','Ask Gee AI about your rights'))
  const prompt=node('p','','ai-question')
  const describe=()=>{prompt.textContent=catalog.intents[query.intent]+' '+query.ids.map(id=>catalog.terms[id][0]).join(', ')+' in B.C.?'}
  describe()
  const edit=node('details','','ai-edit'),choices=node('div')
  edit.append(node('summary','Change what Gee understood'),choices)
  function terms(){
   const label=node('label','Question')
   const kind=node('select')
   catalog.intents.forEach((s,i)=>{const o=node('option',s+'…');o.value=i;kind.append(o)})
   kind.value=query.intent
   kind.onchange=()=>{query.intent=Number(kind.value);describe()}
   label.append(kind)
   choices.replaceChildren(label)
   for(const id of query.ids){
    const remove=node('button','Remove “'+catalog.terms[id][0]+'”')
    remove.type='button';remove.disabled=query.ids.length===1
    remove.onclick=()=>{query.ids=query.ids.filter(i=>i!==id);describe();terms()}
    choices.append(remove)
   }
   const add=node('label','Add another subject'),sel=node('select')
   sel.append(node('option','Choose a subject'))
   for(const [name,id] of [...indices].sort(([a],[b])=>a.localeCompare(b))){
    if(query.ids.includes(id))continue
    const o=node('option',name);o.value=String(id);sel.append(o)
   }
   sel.disabled=query.ids.length>=8
   sel.onchange=()=>{if(sel.selectedIndex>0){query.ids.push(Number(sel.value));describe();terms()}}
   add.append(sel);choices.append(add)
  }
  edit.ontoggle=()=>{if(edit.open)terms()}
  if(query.broad){
   edit.open=true
   edit.querySelector('summary').textContent='Choose what you want to ask about'
  }
  const label=node('label','What would help?'),select=node('select')
  const labels={next:'Answer and next step',plain:'Simple words',words:'What to say',written:'What to write'}
  for(const code of Object.keys(catalog.styles)){
   const opt=node('option',labels[code]);opt.value=code;select.append(opt)
  }
  select.value=style
  label.append(select)
  const explain=node('p','Only this general question, your choice and public sources go to an example service in Canada or the United States. Your original words stay here. AI can make mistakes.','ai-note')
  const optin=node('label','','ai-optional'),box=node('input')
  box.type='checkbox';box.autocomplete='off'
  optin.append(box,node('span','Also count the type of question and answer style. Optional.'))
  const submit=node('button','Send this question to AI','ask-ai')
  submit.type='button'
  const status=node('p','','ai-status');status.setAttribute('role','status')
  area.append(prompt,edit,label,explain,optin,submit,status)
  const prepared=turn.querySelector('.answer-text')
  if(standalone){prepared.hidden=true;turn.querySelector('.chat-checks').hidden=true}
  prepared.after(area)
  submit.onclick=async()=>{
   if(pending||current!==record||!turn.isConnected||!area.open||!Object.hasOwn(catalog.styles,select.value)||!record.recheck())return
   const started=performance.now(),controller=new AbortController()
   pending=controller
   const timer=setTimeout(()=>controller.abort(),23500)
   const ids=[...query.ids]
   const code=['ask',query.intent,ids.join('.'),select.value,Number(box.checked)].join('/')
   let findings=[]
   prior={intent:query.intent,ids}
   edit.remove();submit.disabled=select.disabled=box.disabled=true
   status.textContent='Gee is checking the public sources…'
   try{
    const reply=await post(code,controller.signal)
    if(reply?.state==='withheld'&&typeof reply.findings==='string'&&/^[1-6]{1,12}$/.test(reply.findings)&&/[2-6]/.test(reply.findings))findings=[...reply.findings].map(Number)
    if(controller.signal.aborted||!checked(reply,ids)||!record.recheck())throw Error()
    if(!turn.isConnected||current!==record||!area.isConnected)return
    const result=node('div','','ai-answer'),ratings=node('div')
    const heading=node('h4','Gee AI · Your rights in B.C.')
    heading.tabIndex=-1
    result.append(heading,node('p',reply.answer,'ai-explanation'))
    // Keep material statutory limits visible even when the generated summary omits them.
    const limits=[],conditions=[]
    if(reply.cite.includes('P29')){limits.push('When a public body corrects your information or adds a note, section 29(3) limits who must be told. It covers other public bodies and third parties that received the information in the year before you requested the correction.');conditions.push(...[["P29","must notify any other public body or any third party"],["P29","during the one year period before the correction was requested"]])}
    if(reply.cite.includes('P4')){limits.push('Under section 4, some information may be withheld. You can request the rest if it can reasonably be separated. Fees may apply.');conditions.push(...[["P4","excepted from disclosure"],["P4","reasonably be severed from a record"],["P4","payment of fees, if any"]])}
    if(reply.cite.includes('Q4')||reply.cite.includes('Q7')){limits.push('Section 4 sets out exceptions. If another organization should handle the complaint, the office may need your consent to refer it. It may be unable to proceed.');conditions.push(...[["Q4","unless the care quality complaint is an external complaint"],["Q4","if the complainant consents, refer"],["Q4","does not consent to a referral"]])}
    if(conditions.length+reply.proof.length>12)throw Error()
    if(limits.length){
     result.append(node('b','Limits in the law'))
     for(const text of limits)result.append(node('p',text,'ai-scope'))
    }
    const quote=node('blockquote','“'+reply.ask+'”')
    quote.prepend(node('b','You could ask'))
    result.append(quote,node('b','Check the sources'))
    const links=new Set(reply.cite)
    if(links.has('Q7'))links.add('Q4')
    for(const k of links){
     const [title,url,date]=catalog.sources[k]
     const sourceLink=node('a',title+' ↗','direct-source')
     sourceLink.href=url;sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.title='Source edition · '+date
     if(sourceLink.href!==url||!url.startsWith('https://'))throw Error()
     result.append(sourceLink)
    }
    result.append(node('p','General information only. AI can miss important details. Check with a rights advisor or lawyer about your situation.','ai-note'),ratings)
    const number=reply.proof.length+conditions.length
    const proof=node('details','','claim-proof')
    proof.append(node('summary','Evidence for '+number+(number===1?' claim':' claims')))
    const spans=[...reply.answer.split(/(?<!B\.C\.)(?<=[.!?])\s+/),reply.ask]
    for(const [n,k,q] of reply.proof)proof.append(node('strong',spans[n-1]),node('p','“'+q+'” · '+catalog.sources[k][0]+' · '+catalog.sources[k][2]))
    for(const [k,q] of conditions)proof.append(node('p','“'+q+'” · '+catalog.sources[k][0]))
    result.insertBefore(proof,ratings)
    area.replaceWith(result);current=null
    heading.focus({preventScroll:true})
    result.scrollIntoView({block:'start'});activity()
    void countAnswer(ratings,3,false,performance.now()-started>=2000,1,Array(number).fill(1))
   }catch{
    if(turn.isConnected&&current===record){
     status.textContent='I couldn’t verify an answer with the available sources. You can rephrase your question or ask an independent rights advisor.'
     const link=node('a','Find an advocate','direct-source')
     link.href='#support';link.dataset.open='support'
     const ratings=node('div')
     area.replaceChildren(status,link,ratings);area.open=true
     void countAnswer(ratings,0,false,performance.now()-started>=2000,findings.length?4:5,findings)
    }
   }finally{clearTimeout(timer);if(pending===controller)pending=null}
  }
 }
 void check()
 return {prepare,stop(){prior=null;stop()},attach(turn,query,style,recheck,standalone){
  stop();prior=null
  if(!production||!query)return
  current={turn,query,style,recheck,standalone}
  if(active)offer()
 }}
}
