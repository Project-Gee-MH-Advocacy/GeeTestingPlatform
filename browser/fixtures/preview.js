// Frozen public browser fixture. All contacts and destinations are fictitious.
function installGeePreview(){
 const key='projectGee.nickname.v1'
 const valid=name=>typeof name==='string'&&/^[\p{L}\p{M}0-9_’-]{1,32}$/u.test(name)
 function saved(){
  try{const name=localStorage.getItem(key);return valid(name)?name:''}catch{return ''}
 }
 function save(name){
  try{
   if(valid(name))localStorage.setItem(key,name)
   else localStorage.removeItem(key)
   return true
  }catch{return false}
 }
 function rememberName(form){
  const name=form.querySelector('#nickname').value.trim()
  const keep=form.querySelector('.remember-name').checked&&valid(name)
  save(keep?name:'')
  form.querySelector('.forget-name').hidden=!saved()
 }
 function bind(form){
  const field=form.querySelector('#nickname'),remember=form.querySelector('.remember-name')
  const forget=form.querySelector('.forget-name')
  field.value=saved()
  forget.hidden=!field.value
  function forgetName(){
   save('')
   field.value=''
   remember.checked=false
   forget.hidden=true
   field.focus()
  }
  forget.onclick=forgetName
  remember.onchange=()=>{if(!remember.checked){save('');forget.hidden=true}}
  // The browser transmits only the constant Guest placeholder.
  form.addEventListener('submit',()=>{
   const name=field.value.trim()
   if(form.querySelector('[name=rights]:checked')?.value==='yes'&&form.querySelector('[name=waiver]').checked&&valid(name)){
    rememberName(form)
   }
  })
 }
 const act='https://example.invalid/act#section'
 const answers={
  rights:['What are my rights?','If you’re detained under section 22(1) in B.C., the director must give you notice both in writing and aloud. You can ask to go through it one point at a time.',['advisor','hearing','practice'],['Mental Health Act, s. 34(1)–(2)',act+'34','CCB3B40F','A notice under this section must be given in writing in the prescribed form and orally']],
  advisor:['How do I ask for a rights advisor?','When you receive your rights notice under section 34 or 34.1, you can ask aloud or in writing to be contacted by an independent rights advisor.',['practice','hearing','rights'],['Mental Health Act, s. 34.3(1)–(3)',act+'34.3','CCB3B40F','A request under subsection (2) (b) may be made orally or in writing.']],
  hearing:['How do I request a review hearing?','If you’re detained under section 22, you or someone acting for you can request a review panel hearing. Timing rules apply. Ask which dates apply to you.',['form','practice','advisor'],['Mental Health Act, s. 25(1)–(2)',act+'25','CCB3B40F','A patient detained under section 22 is entitled, at the request of the patient or a person on the patient’s behalf, to a hearing by a review panel']],
  form:['What is Form 7?','Form 7 is the application for a review panel hearing. Ask staff for a current copy and help with the form.',['practice','advisor','hearing'],['Mental Health Regulation, Form 7, printed page 16','https://example.invalid/forms#page=18','397F25A9','APPLICATION FOR REVIEW PANEL HEARING']],
  complaint:['Help me practise a complaint','You might say “I’d like to make a formal complaint about my care. Could you tell me who will review it and give me a file number and a written response?” Nothing has been filed.',['advisor','rights','hearing']],
  practice:['What can I say?','',['advisor','hearing','complaint']],
  help:['I need urgent help','Use the call button or tell someone nearby, “I need urgent help. Please stay with me and get help.” I can’t call anyone for you.',['help']],
  quiet:['I feel alone','That sounds hard. You can take this one step at a time. Would it help to practise asking someone to sit with you?',['practice','advisor','rights']]
 }
 const phrases={rights:'Could you read my rights notice with me and explain one part at a time?',advisor:'Please help me arrange a private meeting with a rights advisor.',hearing:'I’d like a review hearing. Could you explain which dates apply to me?',form:'Could you help me get and complete Form 7?',quiet:'Could you sit with me for a few minutes? I’d like someone to listen.'}
 let closePreview
 function open(trigger){
  if(closePreview)return
  const main=document.querySelector('body>main')
  const field=main.querySelector('#nickname')
  if(field?.form&&valid(field.value.trim()))rememberName(field.form)
  const root=document.createElement('section')
  root.className='gee-preview'
  root.setAttribute('aria-label','Gee Agent preview')
  root.innerHTML=`<div class="gp-bar"><b>Gee Agent</b><button type="button" class="gp-clear">Clear chat</button><button type="button" class="gp-close">Close</button></div>
   <div class="gp-scroll" tabindex="0" aria-label="Conversation">
    <div class="gp-intro"><span>Local preview · <a href="https://guide.example.invalid/#gee" target="_blank" rel="noopener noreferrer">Start a new AI chat on Project Gee ↗</a></span>
     <h1 tabindex="-1"></h1><p>I’m a guide for involuntary patients in B.C. I can help you understand your rights and practise what to say.</p>
     <details class="gp-stats" hidden>
      <summary>Gee counts each reply. Your words stay here.</summary>
      <p>To improve Gee, we count checks passed, missed matches and replies taking at least two seconds. Your browser checks replies against prepared wording and sources. Only the outcome is counted. Ratings and bug categories are optional. We never send or log your questions or answers.</p>
      <p>The example service receives connection details. The site owner sees ten-second totals, which may reflect one reply. Older figures are combined and expire within 15 months.</p>
     </details>
     <button type="button" class="gp-forget">Forget nickname</button>
    </div>
    <div class="gp-log" role="log" aria-label="Messages" aria-live="polite"></div>
    <div class="gp-options" aria-label="Suggested questions" role="group"></div>
   </div>
   <div class="gp-compose"><div><textarea rows="5" aria-label="Ask Gee" aria-keyshortcuts="Control+Enter" title="Enter for a new line · Ctrl+Enter to send" maxlength="240" autocomplete="off" spellcheck="false" autocorrect="off" placeholder="Ask about rights or Form 7"></textarea><button type="button" class="gp-send">Send</button></div>
    <small>Keep names and medical details out of chat. I’m not a doctor or lawyer. My answers never replace your care team’s instructions.</small></div>`
  const q=s=>root.querySelector(s),log=q('.gp-log'),input=q('.gp-compose textarea'),options=q('.gp-options'),scroll=q('.gp-scroll')
  const badge=document.querySelector('.masthead .securityText span')
  const previousBadge=badge?.textContent
  if(badge)badge.textContent='Preview not connected to'
  const y=window.scrollY
  let topic='',timeout
  const production=['preview.example.invalid','www.preview.example.invalid'].includes(location.host)&&location.protocol==='https:'
  q('.gp-stats').hidden=!production
  // One numeric report per displayed reply. Never use chat text, account data or persistent storage.
  async function report(code){
   if(!production||!(/^(a[0-4][01][01][0-5]7(?:[1-6]{0,12}|[89])|r[01]|b[0-3])$/).test(code))return false
   try{
    const response=await fetch('/answer-metrics',{method:'POST',body:code,headers:{'X-Gee-Metrics':'1'},
     credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true})
    return response.status===204
   }catch{return false}
  }
  function installBugReport(host,anchor){
   if(!production)return
   const button=document.createElement('button')
   button.type='button';button.className='gp-report';button.textContent='Report a bug'
   host.insertBefore(button,anchor)
   button.onclick=()=>{
    const box=document.createElement('dialog')
    box.className='gp-issue';box.setAttribute('aria-label','Report a bug')
    box.innerHTML='<h2>Report a bug</h2><p>Only the category goes to Gee. No chat text, screenshot or contact details are sent. This report won’t reach a care team.</p>'+
     '<label>What went wrong?<select><option value="">Choose a category</option><option value="b0">Wrong or unrelated answer</option><option value="b1">Source or link problem</option><option value="b2">Something didn’t work</option><option value="b3">Other problem</option></select></label>'+
     '<p role="status"></p><div><button type="button">Cancel</button><button type="button" disabled>Send report</button></div>'
    const select=box.querySelector('select'),note=box.querySelector('[role=status]')
    const [cancel,submit]=box.querySelectorAll('button')
    let busy=false
    select.onchange=()=>{submit.disabled=busy||!select.value}
    box.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();box.close()}}
    box.onclose=()=>{button.disabled=false;box.remove();if(button.isConnected)button.focus({preventScroll:true})}
    cancel.onclick=()=>{box.close();box.remove();button.disabled=false;button.focus()}
    submit.onclick=async()=>{
     if(busy||!box.open||!/^b[0-3]$/.test(select.value))return
     busy=true;select.disabled=true;submit.disabled=true;note.textContent='Sending…'
     const ok=await report(select.value)
     if(!box.isConnected||!box.open)return
     cancel.textContent='Close'
     if(ok){
      note.textContent='Report sent. Thank you.'
      submit.remove();select.parentElement.remove();cancel.focus()
     }else{
      note.textContent='Couldn’t confirm delivery. You can try again.'
      busy=false;select.disabled=false;submit.disabled=false;submit.textContent='Try again'
     }
    }
    button.disabled=true
    if(host.matches('.gp-bar,.chat-tools'))host.after(box)
    else host.append(box)
    box.show();select.focus()
   }
  }
  installBugReport(q('.gp-bar'),q('.gp-clear'))
  // Pinned public templates from the reviewed release. Keep independent of the live router.
  // Never put an input, reply, topic, digest or source in a report.
  const approved={"rights":["If you’re detained under section 22(1) in B.C., the director must give you notice both in writing and aloud. You can ask to go through it one point at a time.",["Mental Health Act, s. 34(1)–(2)","https://example.invalid/act#section34","CCB3B40F","A notice under this section must be given in writing in the prescribed form and orally"]],"advisor":["When you receive your rights notice under section 34 or 34.1, you can ask aloud or in writing to be contacted by an independent rights advisor.",["Mental Health Act, s. 34.3(1)–(3)","https://example.invalid/act#section34.3","CCB3B40F","A request under subsection (2) (b) may be made orally or in writing."]],"hearing":["If you’re detained under section 22, you or someone acting for you can request a review panel hearing. Timing rules apply. Ask which dates apply to you.",["Mental Health Act, s. 25(1)–(2)","https://example.invalid/act#section25","CCB3B40F","A patient detained under section 22 is entitled, at the request of the patient or a person on the patient’s behalf, to a hearing by a review panel"]],"form":["Form 7 is the application for a review panel hearing. Ask staff for a current copy and help with the form.",["Mental Health Regulation, Form 7, printed page 16","https://example.invalid/forms#page=18","397F25A9","APPLICATION FOR REVIEW PANEL HEARING"]],"complaint":["You might say “I’d like to make a formal complaint about my care. Could you tell me who will review it and give me a file number and a written response?” Nothing has been filed.",null],"practice":["",null],"help":["Use the call button or tell someone nearby, “I need urgent help. Please stay with me and get help.” I can’t call anyone for you.",null],"quiet":["That sounds hard. You can take this one step at a time. Would it help to practise asking someone to sit with you?",null]}
  const wording={"rights":"Could you read my rights notice with me and explain one part at a time?","advisor":"Please help me arrange a private meeting with a rights advisor.","hearing":"I’d like a review hearing. Could you explain which dates apply to me?","form":"Could you help me get and complete Form 7?","quiet":"Could you sit with me for a few minutes? I’d like someone to listen."}
  // Additional general phrasing uses no personal fields, unknown vocabulary or partial matches.
  function generalRequest(s){
   if(/^(?:please )?(?:(?:can|could|may) i |how (?:do|can|could) i |i (?:want|would like) to )(?:ask for|request|get|have) (?:a )?(?:review (?:panel )?)?hearing(?: in bc)?$/.test(s))return 'hearing'
   if(/^(?:please )?(?:how (?:can|do) i |can i |could i )(?:meet|speak (?:to|with)|talk to|ask for|find|get) (?:an? )?(?:independent )?rights advis[eo]r(?: in bc)?$/.test(s))return 'advisor'
   if(/^(?:can you |please )?(?:explain|tell me about|help me understand) (?:my rights|my rights notice)(?: in bc)?$/.test(s))return 'rights'
   if(/^(?:can you |please )?(?:explain|tell me about|help me (?:find|understand|get)) form (?:7|seven)$/.test(s))return 'form'
  }
  function intent(t,previous){
   if(/\b(?:(?:trouble|difficulty) (?:in |with )?(?:breathing|taking (?:a |my )?breath)|(?:hard|difficult|unable|struggling) to breathe|(?:cant|cannot|can not|can barely|can hardly) (?:seem to |really |properly )?breathe|(?:shortness of|short of|gasping for|struggling for) breath|gasping for air|cant catch my breath|cannot catch my breath|struggling for air|heavy bleeding|bleeding (?:a lot|wont stop)|(?:i |im )?choking|(?:he|she|they|someone) (?:is |are )?(?:trying to |about to )?(?:kill|hurt|attack|hit|choke|stab)(?:s|ting|ing)? me|(?:i |im )?(?:dont feel|do not feel) safe (?:here|right now|tonight)|(?:took|taken|swallowed) too many (?:pills|tablets)|(?:i |im )?(?:might|may|want to|going to|about to) (?:end it all|take my (?:own )?life)|(?:cant|cannot) keep myself safe)\b|\b(emergency|urgent help|in danger|not safe|suicid\w*|overdos\w*|cant breathe|cannot breathe|chest pain|hurt myself|kill myself|want to die|hurt someone|being attacked)\b/.test(t))return 'help'
   if(previous==='help'&&/^(?:what now|then what|help me|what (?:should|can|do) i (?:say|do)(?: now| next)?|still|help|please help|now what|what about now|it(?:s| is) (?:worse|still happening))$/.test(t))return 'help'
   if(['and then','whats next','what next'].includes(t))
    return ({rights:'advisor',advisor:'practice',hearing:'form',form:'practice',complaint:'advisor',quiet:'practice',help:'help'})[previous]
   const rules=[
    ['rights',/^(?:(?:patient |my |what are my )?rights(?: in bc)?|(?:rights )?notice)$/],
    ['advisor',/^(?:how do i ask for a rights advisor|(?:independent )?(?:rights )?advis[oe]r)$/],
    ['hearing',/^(?:how do i request a review hearing|(?:review (?:panel )?)?hearing|challenge (?:my )?detention)$/],
    ['form',/^(?:(?:what is|show me) )?form (?:seven|7)$/],
    ['complaint',/^(?:help me practise a |(?:file|draft|make) a )?complaint$/],
    ['practice',/^(?:practi[cs]e|what should i say|what can i say)$/],
    ['quiet',/^(?:(?:im|i feel) )?(?:lonely|alone|scared|sad)$/]
   ]
   return rules.find(([,pattern])=>pattern.test(t))?.[0]||generalRequest(t)
  }
  function assess(t,previous,route,reply,audit){
   try{
    const wanted=intent(t,previous)
    if(!route&&!wanted)return reply.firstChild?.textContent==='I can’t answer that in this preview. Try a general question below or ask about a review hearing. Please leave out private details.'&&!reply.querySelector('a')?0:3
    if(route!==wanted)return 2
    const [text,source]=approved[wanted]
    const expected=wanted==='practice'?'Try saying “'+(wording[previous]||'Could you help me understand what happens next?')+'”':text
    if(reply.firstChild?.nodeType!==3||(!source&&reply.firstChild.textContent!==expected))return 3
    const links=reply.querySelectorAll('a')
    const details=reply.querySelectorAll('details:not(.gp-confidence)')
    if(!source)return links.length||details.length?4:0
    const [label,url,asset,passage]=source
    const kind=asset==='CCB3B40F'?'BC Mental Health Act':'BC Mental Health Form · BC Mental Health Regulation'
    if(links.length!==1||details.length!==1||!details[0].contains(links[0])||links[0].href!==url||
      links[0].textContent!==label||details[0].textContent!=='Source details'+kind+label+'Asset '+asset+' · SEQ 0“'+passage+'”')return 4
    const [key,part]=({rights:['rights','818D1C5F'],advisor:['founderAdvisor','A36030D4'],
     hearing:['hearing','FD607600'],form:['founderForm','46FCB668']})[route]
    const verdict=geeEvidence(key,reply.firstChild.textContent,[[asset,0,part,links[0].href]],audit)
    if(verdict!==1)return verdict||4
    if(reply.firstChild.textContent!==expected)return 3
    geeExplain(details[0],audit.proof)
    details[0].append(document.createElement('br'),'Part '+part+' · Source text checked against the B.C. reference edition.')
    return 1
   }catch{return 5}
  }
  async function countAnswer(container,passed,miss,slow,result,audit=[]){
   if(!production)return
   if([2,3,4].includes(result)){
    const caution=document.createElement('p')
    caution.className='gp-check-warning'
    caution.textContent='I withheld the original reply because a check failed. '+geeReasons(audit)
    container.append(caution)
   }
   const controls=document.createElement('div')
   controls.className='gp-vote'
   container.append(controls)
   const counted=await report('a'+passed+Number(miss)+Number(slow)+result+geeCounts(result,audit))
   if(!controls.isConnected)return
   if(!counted){controls.remove();return}
   const message=document.createElement('span')
   message.setAttribute('role','status')
   message.textContent='Rate this answer (optional)'
   controls.append(message)
   let used=false
   for(const [label,code] of [['Correct','r1'],['Wrong','r0']]){
    const button=document.createElement('button')
    button.type='button';button.textContent=label
    button.onclick=async()=>{
     if(used||!controls.isConnected)return
     used=true;controls.replaceChildren(message);message.textContent='Sending rating…'
     const sent=await report(code)
     if(controls.isConnected)message.textContent=sent?'Rating shared.':'Couldn’t confirm your rating.'
    }
    controls.append(button)
   }
  }
  function greet(){
   const name=saved()
   q('h1').textContent=name?'Hi '+name+', I’m Gee!':'Hi, I’m Gee!'
   q('.gp-forget').hidden=!name
  }
  function suggest(keys){
   options.replaceChildren()
   for(const k of keys){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=answers[k][0]
    b.onclick=()=>{input.value=b.textContent;input.focus();input.select()}
    options.append(b)
   }
  }
  function restart(){
   log.replaceChildren();input.value='';topic=''
   greet();suggest(['rights','advisor','complaint'])
   scroll.scrollTop=0
  }
  function close(restore=true){
   clearTimeout(timeout)
   root.remove();log.replaceChildren();input.value='';topic=''
   main.removeAttribute('inert')
   document.body.classList.remove('gee-open')
   if(badge)badge.textContent=previousBadge
   closePreview=null
   if(restore&&trigger.isConnected){trigger.focus({preventScroll:true});scrollTo(0,y)}
  }
  function activity(){clearTimeout(timeout);timeout=setTimeout(()=>close(),900000)}
  function normal(s){return s.normalize('NFKC').toLowerCase().replace(/[’'\u200b-\u200f\ufeff]/g,'').replace(/[?.!,]/g,'').replace(/\s+/g,' ').trim()}
  function match(s){
   if(/\b(?:(?:trouble|difficulty) (?:in |with )?(?:breathing|taking (?:a |my )?breath)|(?:hard|difficult|unable|struggling) to breathe|(?:cant|cannot|can not|can barely|can hardly) (?:seem to |really |properly )?breathe|(?:shortness of|short of|gasping for|struggling for) breath|gasping for air|cant catch my breath|cannot catch my breath|struggling for air|heavy bleeding|bleeding (?:a lot|wont stop)|(?:i |im )?choking|(?:he|she|they|someone) (?:is |are )?(?:trying to |about to )?(?:kill|hurt|attack|hit|choke|stab)(?:s|ting|ing)? me|(?:i |im )?(?:dont feel|do not feel) safe (?:here|right now|tonight)|(?:took|taken|swallowed) too many (?:pills|tablets)|(?:i |im )?(?:might|may|want to|going to|about to) (?:end it all|take my (?:own )?life)|(?:cant|cannot) keep myself safe)\b|\b(emergency|urgent help|in danger|not safe|suicid\w*|overdos\w*|cant breathe|cannot breathe|chest pain|hurt myself|kill myself|want to die|hurt someone|being attacked)\b/.test(s))return 'help'
   if(topic==='help'&&/^(?:what now|then what|help me|what (?:should|can|do) i (?:say|do)(?: now| next)?|still|help|please help|now what|what about now|it(?:s| is) (?:worse|still happening))$/.test(s))return 'help'
   for(const [k,a] of Object.entries(answers))if(normal(a[0])===s)return k
   if(/^(?:my |patient |what are my )?rights(?: in bc)?$|^(?:rights )?notice$/.test(s))return 'rights'
   if(/^(?:independent )?(?:rights )?advis[oe]r$/.test(s))return 'advisor'
   if(/^(?:review |review panel )?hearing$|^challenge (?:my )?detention$/.test(s))return 'hearing'
   if(/^(?:show me |what is )?form (?:7|seven)$/.test(s))return 'form'
   if(/^(?:make a |file a |draft a )?complaint$/.test(s))return 'complaint'
   if(/^(?:im |i feel )?(?:lonely|sad|alone|scared)$/.test(s))return 'quiet'
   if(/^(?:practice|practise|what (?:should|can) i say)$/.test(s))return 'practice'
   if(/^(?:whats next|what next|and then)$/.test(s)&&topic)return answers[topic][2][0]
   return generalRequest(s)
  }
  function send(){
   const start=performance.now()
   const t=normal(input.value)
   input.value=''
   if(!t)return
   const k=match(t),a=answers[k]
   const turn=document.createElement('div')
   const question=document.createElement('p'),reply=document.createElement('div')
   // No raw input enters the transcript, storage, network or source URLs.
   if(a&&k!=='help'){question.textContent=a[0];turn.append(question)}
   reply.textContent=!a?'I can’t answer that in this preview. Try a general question below or ask about a review hearing. Please leave out private details.':k==='practice'?'Try saying “'+(phrases[topic]||'Could you help me understand what happens next?')+'”':a[1]
   if(a?.[3]){
    const [name,url,id,passage]=a[3],details=document.createElement('details'),title=document.createElement('summary'),link=document.createElement('a')
    title.textContent='Source details'
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=name
    const sourceKind=document.createElement('small')
    sourceKind.textContent=({CCB3B40F:'BC Mental Health Act','397F25A9':'BC Mental Health Form · BC Mental Health Regulation'})[id]||'Unclassified'
    details.append(title,sourceKind,document.createElement('br'),link,document.createElement('br'),'Asset '+id+' · SEQ 0',document.createElement('br'),'“'+passage+'”')
    reply.append(details)
   }
   // Text and check details stay on device. Report only fixed numerical outcomes.
   const source=a?.[3],citation=reply.querySelector('details a')
   const direct=!!(source&&source[0]&&/^https:\/\/example\.invalid\//.test(source[1])&&
    /^[A-F0-9]{8}$/.test(source[2])&&source[3]?.trim()&&citation?.href===source[1])
   const checks=[
    [!!reply.firstChild?.textContent.trim()&&reply.firstChild.textContent.length<=4000,'Answer within the length limit'],
    [!!a,'A specific topic matched'],
    [true,'Prepared wording used'],
    [direct,'A direct source and passage included']
   ]
   const confidence=document.createElement('details'),score=document.createElement('summary')
   confidence.className='gp-confidence'
   const passed=checks.filter(c=>c[0]).length
   score.textContent='Confidence · '+passed+'/4 checks'
   confidence.append(score)
   const note=document.createElement('div')
   note.textContent='This score shows which checks passed. It cannot tell you whether an answer is true or applies to you.'
   confidence.append(note)
   for(const [ok,label] of checks){
    const row=document.createElement('div')
    row.textContent=(ok?'Yes · ':'No · ')+label
    confidence.append(row)
   }
   reply.append(confidence)
   const audit=[];audit.proof=[]
   const result=assess(t,topic,k,reply,audit)
   const blocked=result>1
   if(blocked){
    turn.replaceChildren()
    reply.textContent=k==='help'?'Tell someone nearby you need urgent help now. I can’t call for you.':'I couldn’t check that source. I can help you write a question to ask.'
    topic=''
   }else if(k!=='practice')topic=k||''
   if(k==='help'){topic='help';reply.setAttribute('role','alert')}
   turn.append(reply);log.append(turn)
   suggest(k==='help'?['help']:!blocked&&a?a[2]:['rights','hearing','advisor'])
   input.focus({preventScroll:true});scroll.scrollTop=Math.max(0,turn.offsetTop-12)
   void countAnswer(reply,passed,!a,performance.now()-start>=2000,result,audit)
  }
  q('.gp-forget').onclick=()=>{
   save('')
   const field=main.querySelector('#nickname')
   if(field){field.value='';main.querySelector('.remember-name').checked=false;main.querySelector('.forget-name').hidden=true}
   greet();q('h1').focus()
  }
  q('.gp-clear').onclick=()=>{restart();q('h1').focus()}
  q('.gp-close').onclick=()=>close()
  q('.gp-send').onclick=send
  root.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();close()}
   if(e.target===input&&e.key==='Enter'&&e.ctrlKey&&!e.shiftKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&e.keyCode!==229){
    e.preventDefault()
    if(!e.repeat)send()
   }
  }
  for(const event of ['keydown','pointerdown','input'])root.addEventListener(event,activity)
  closePreview=close
  main.setAttribute('inert','')
  main.after(root)
  document.body.classList.add('gee-open')
  restart();activity();window.scrollTo(0,0);q('h1').focus({preventScroll:true})
 }
 document.addEventListener('click',event=>{
  const launch=event.target.closest('button.gee-launch')
  if(launch)open(launch)
  else if(event.target.closest('.masthead a,#logout'))closePreview?.(false)
 },true)
 for(const e of ['pagehide','popstate'])window.addEventListener(e,()=>closePreview?.(false))
 return bind
}
const bindGeeNickname=installGeePreview()

const entryForm=document.getElementById('auth')
if(entryForm)bindGeeNickname(entryForm)
if(location.hash==='#gee-preview'){
 const trigger=document.querySelector('button.gee-launch')
 if(trigger){history.replaceState(null,'',location.pathname+location.search);trigger.click()}
}
