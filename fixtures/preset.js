function mountGeeChat(host,launch){
 const dialog=document.createElement('dialog')
 dialog.className='gee-chat'
 dialog.setAttribute('aria-labelledby','gee-title')
 dialog.innerHTML=`
 <div class="gc-top">
  <svg class="gc-mark"></svg>
  <div><h2 id="gee-title" tabindex="-1">Gee Agent</h2><div>Local preview · Preset replies</div></div>
  <div class="gc-settings">
   <button type="button" class="gc-size" aria-label="Text size" title="Text size and voice" aria-controls="gc-sizes" aria-expanded="false">Aa</button>
   <div id="gc-sizes" hidden role="group" aria-label="Text size and voice">
    <span>Text size</span>
    <button type="button" data-size="100">Normal</button>
    <button type="button" data-size="135">Large</button>
    <button type="button" data-size="200">Extra large</button>
    <label class="gc-voice-label">Reading voice<select class="gc-voice"></select></label>
   </div>
  </div>
  <button type="button" class="gc-reset" aria-label="Clear chat" title="Clear chat"><svg></svg><span>Clear chat</span></button>
  <button type="button" class="gc-close" aria-label="Close chat">×</button>
 </div>
 <div class="gc-scroll" tabindex="0" aria-label="Conversation">
  <div class="gc-welcome"> <div class="gc-scene" aria-hidden="true"><svg></svg><svg></svg>
</div>
<h1>Hi, I’m <em>Gee!</em></h1><p>I’m an AI assistant here to help you understand your rights. How can I help you today?</p></div>
  <div class="gc-log" role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions"></div>
  <div class="gc-turn" tabindex="-1" role="status"></div>
  <div class="gc-prompts" role="group" aria-label="Suggested messages"></div>
 </div>
 <div class="gc-bottom">
  <p id="gee-hint">I’m not a doctor or lawyer. My answers never replace or override a health care worker’s instructions.<br>Please double-check all facts. Keep questions general. Leave out names, health numbers and medical details.</p>
  <div class="gc-entry">
   <textarea aria-label="Message Gee" aria-describedby="gee-privacy gee-hint" placeholder="Type a message…" rows="1" maxlength="400" autocomplete="off" autocorrect="off" spellcheck="false" data-gramm="false" data-gramm_editor="false"></textarea>
   <button type="button" class="gc-send" disabled>Send <svg></svg></button>
  </div>
 <strong id="gee-privacy">Keep personal details out</strong>
 </div>`
 host.append(dialog)
 const get=s=>dialog.querySelector(s)
 const log=get('.gc-log'),scroll=get('.gc-scroll'),input=get('textarea'),send=get('.gc-send'),choices=get('.gc-prompts'),turn=get('.gc-turn')
 const sizeTrigger=get('.gc-size'),sizes=get('#gc-sizes'),setting='gee.chat.textSize'
 const sizeOptions=[...sizes.querySelectorAll('button')]
 function applySize(value){
  const selected=sizeOptions.find(b=>b.dataset.size===value)||sizeOptions[0]
  const atEnd=scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<10
  const top=scroll.getBoundingClientRect().top
  const anchor=Array.from(log.children).find(el=>el.getBoundingClientRect().bottom>top)
  const offset=anchor?.getBoundingClientRect().top
  dialog.dataset.scale=selected.dataset.size
  for(const b of sizeOptions)b.setAttribute('aria-pressed',String(b===selected))
  sizeTrigger.setAttribute('aria-label','Text size, '+selected.textContent)
  if(anchor)scroll.scrollTop=atEnd?scroll.scrollHeight:scroll.scrollTop+anchor.getBoundingClientRect().top-offset
  else scroll.scrollTop=0
 }
 function hideSizes(restore=false){
  sizes.hidden=true
  sizeTrigger.setAttribute('aria-expanded','false')
  if(restore)sizeTrigger.focus({preventScroll:true})
 }
 sizeTrigger.onclick=()=>{
  if(!sizes.hidden)return hideSizes(true)
  sizes.hidden=false
  sizeTrigger.setAttribute('aria-expanded','true')
  sizes.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 for(const button of sizeOptions)button.onclick=()=>{
  applySize(button.dataset.size)
  try{localStorage.setItem(setting,button.dataset.size)}catch{}
  hideSizes(true)
 }
 dialog.addEventListener('keydown',event=>{
  if(sizes.hidden||event.target.matches('select'))return
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hideSizes(true)}
  else if(['ArrowDown','ArrowUp'].includes(event.key)){
   event.preventDefault()
   sizeOptions[(sizeOptions.indexOf(document.activeElement)+(event.key==='ArrowDown'?1:2))%3].focus()
  }
 })
 function dismiss(event){if(!event.target.closest('.gc-settings'))hideSizes()}
 dialog.addEventListener('pointerdown',dismiss)
 dialog.addEventListener('focusin',dismiss)
 let preference
 try{preference=localStorage.getItem(setting)}catch{}
 applySize(preference)
 const refs=Object.fromEntries(
 ['notice','advisor','hearing','form','board','glossary','physicianComplaint','nurseComplaint'].map(k=>[k,[k,'https://example.invalid/'+k,'00000000','Synthetic reference']]))
 const home=['rights','advisor','talk']
 const topics={
  rights:['What are my rights in B.C.?','If you’re detained under section 22 in B.C., you should get a written rights notice and an explanation out loud. You can ask to meet an independent rights advisor or request a hearing about continued detention.',['advisor','hearing','notice'],['notice','advisor','hearing']],
  advisor:['How do I speak with a rights advisor?','You can ask out loud or in writing. Try saying “I’d like to meet an independent rights advisor. Can you help me arrange that?”',['practice','hearing','rights'],['advisor']],
  hearing:['How do I challenge my detention?','A review panel looks at whether you still meet the requirements for detention. You or someone acting for you can request a hearing. Ask your care team for Form 7.',['form','panel','practice'],['hearing','board']],
  notice:['How do I ask for my rights notice?','Try asking “Could you give me my written rights notice and go through it with me one point at a time?”',['advisor','hearing'],['notice']],
  panel:['What does the panel decide?','The question is whether the legal conditions for keeping you detained still apply. You might ask “What facts are you relying on today?”',['form','practice','advisor'],['hearing']],
  form:['Show me Form 7.','Form 7 is the application for a review panel hearing. Open the Board’s instructions below for the fillable form and ways to send it. Don’t enter any personal details in this chat.',['practice','panel'],['board','form']],
  practice:['Help me practise what to say.','',home],
  talk:['Can we just talk?','Of course. We can take a break from the paperwork. Would you like a little encouragement or a quick game?',['kind','game','rights']],
  kind:['A little encouragement, please.','It’s okay to take this one question at a time. You don’t need to figure everything out tonight.',['game','advisor','rights']],
  game:['Let’s play a game.','Would you rather live in a treehouse or a houseboat?',['tree','boat','rights']],
  tree:['A treehouse.','A little library up in the branches sounds lovely. I’d put a pulley by the door for snacks.',['boat','kind','rights']],
  boat:['A houseboat.','Breakfast on the water, with ducks for neighbours. I hope they don’t expect you to share.',['tree','kind','rights']],
  bug:['Gee, report a bug','Open an email draft to describe what went wrong and what you expected. Leave out names, records and medical details. Your chat isn’t attached. Review the email and press Send in your mail app to notify us.',['rights','talk']],
  tech:['How does Gee work?','This local preview uses preset replies. Gee Agent is planned to use Amazon Bedrock. The models, distillation process and knowledge base will change over time.',['bug','rights','talk']],
  identity:['Who are you?','I’m Gee. This local preview matches general questions to prepared replies. There’s no live AI connection or human operator here.',['tech','bug','rights']],
  hello:['Hello!','Hi! What would you like to talk about?',home],
  urgent:['Give me words to ask for help.','Please use the call button now or tell someone nearby, “I need urgent help. Please stay with me and get help.” If staff aren’t safe or available, ask someone else nearby or contact local emergency services. I can’t call anyone from this chat.',['urgent']],
  terminology:['','Diagnosis means finding out what illness, condition or injury someone has. A health professional may use signs, symptoms and tests to do this. You can ask about the word without sharing any personal details.',['advisor','rights','talk'],['glossary']],
  private:['','Please keep personal details private. I can help with a general question, such as “How do I ask for a review hearing?”',['hearing','advisor']],
  unknown:['','I can only match a few general questions in this preview. Try one of these questions.',['form','advisor','rights']]
 }
 const normal=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[?.!,]/g,'').replace(/\s+/g,' ').trim()
 const known=new Map(Object.entries(topics).filter(([,v])=>v[0]).map(([key,v])=>[normal(v[0]),key]))
 let last='',busy=false,timer
 // Shared priority: immediate danger, privacy, then general topics.
 const guardRules=["\\b(?:overdos\\w*|suicid\\w*|emergency|immediate danger|kill myself|hurt myself|cant breathe|cannot breathe|end my life|want to die|urgent help|in danger|not safe|chest pain|bleeding heavily)\\b|\\b(?:(?:kill|harm|hurt|injure|attack|stab|shoot)(?:ing)? (?:myself|someone|somebody|others|another person|him|her|them)|(?:attack|assault|hit|hurt|chok|threaten|beat|stabb|hitt)ing (?:me|us)|(?:being|getting) (?:attacked|assaulted|hit|choked|hurt|beaten)|(?:cant|cannot|can not|unable to|struggling to) (?:breathe|get air)|going to (?:attack|harm|kill|hurt) me|about to end it all)\\b|\\b(?:unconscious|unresponsive|not breathing|isnt breathing|stopped breathing|wont wake up|cannot wake (?:him|her|them)|no pulse)\\b","(?:\\S+\u0040\\S+|https?:[/][/]|www\\.|(?:\\d[ ().-]*){7}|\\b(?:my name is|my full name|im called|my (?:home )?address|i live at|my (?:email|password|username|birthdate|date of birth) is|my (?:phone|cell|number) (?:is [+(0-9]|number is)|password is|social insurance number|credit card number|postal code|phn|dob|patient (?:id|number))\\b|\\b\\d{1,5} [a-z]+ (?:street|avenue|road|drive|lane|blvd|crescent|ave|rd|st)\\b)|\\b(?:(?:born (?:on|in)|birth ?date|date of birth|room|bed|ward|unit)\\s*[:#-]?\\s*(?:[a-z]{0,3}[- ]?\\d|[a-z]+ \\d)|(?:room|ward|bed|unit) (?:number|no\\.)|(?:is|am|im|was|hes|shes|theyre) (?:named|called)\\b|(?:my|our|your) (?:sister|brother|mum|mom|dad|father|mother|daughter|son|partner|relative|friend|wife|husband) (?:is |was )?(?:named |called )?(?!(?:can|needs|would|will|wants|has|help|helped|helps|here|there|with|in|at|going|a |the )\\b)[^\\W\\d_]+|(?:dr|doctor|nurse|rn|psychiatrist|therapist|physician|patient)\\b[ .,:#-]+(?!(?:i|a|an|the|to|can|may|must|should|is|was|has|had|and|or|who|for|if|on|in|at|about|with|say|said|ask|help|do|does|did|told|will|rights|advocate|advocacy|care|please|gave|before|after|today|explain|when|what|why|how|review|give|get|would|could|needs|wants|that|whether|again|called|refused)\\b)[^\\s!?.,;:]+)|\\b(?:dr|doctor|nurse|psychiatrist|therapist|physician|patient)(?:s)? (?:name|named|called|is named|is called|is dr)\\b|\\b(?:initials?|(?:doctor|nurse|rn|physician|psychiatrist) (?:is|was) (?:[a-z][. ]+){1,3}[a-z]\\b|(?:my|our) (?:nurse|doctor|physician|psychiatrist) (?:is|was) (?!here\\b|there\\b|a\\b|the\\b)[a-z]+\\b)","\\b(?:diagnos\\w*|prescri\\w*|meds?|medications?|symptoms?|medical (?:record\\w*|history|chart|file|information)|my chart|test results?|lab results?|dosage|doses?|pills?|hospitali[sz]\\w*|treatments?|therapist|illness|bipolar|diabetes|cancer|asthma|schizophren\\w*|psychosis|ptsd|insulin|lithium|seroquel|quetiapine|prozac|antidepressants?|antipsychotics?|blood pressure|fever|my (?:anxiety|depression|doctor|psychiatrist|therapist|hospital|therapy)|(?:have|has|got|with) (?:a cold(?! (?:drink|beer|coffee|brew|soda|one|day|night|shower|glass|cup|pizza|sandwich|winter|morning|evening|wind|front))|anxiety|depression|pain)|(?:i am|im|i was) (?:in|at|admitted to) (?:the )?hospital|(?:my .{1,22} hurts|in pain))\\b|\\d+ *(?:mg|mcg|ml)\\b|\\b(?:epilep\\w*|seizures?|migraine\\w*|dementia|adhd|autism|(?:i have|ive got|i suffer from|i live with|i was treated for|i take|i am taking) (?!(?:a |another )?(?:question|story|joke|suggestion|idea|concern|right|problem|choice|request|complaint|game|plan|dream|few questions)\\b)[a-z]+)\\b"].map(pattern=>new RegExp(pattern))
 function resolve(text){
  const t=normal(text)
  const plain=text.normalize('NFKC').toLowerCase().replace(/[’'\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
  if(guardRules[0].test(plain))return 'urgent'
  if(/^(?:what (?:does (?:a |the term )?diagnosis mean|is (?:a )?diagnosis)|define diagnosis|explain (?:the word )?diagnosis)[?.!]*$/.test(text.normalize('NFKC').trim().toLowerCase()))return 'terminology'
  if(guardRules[1].test(plain)||guardRules[2].test(plain))return 'private'
  if(/^(gee )?(please )?report (a )?bug$/.test(t))return 'bug'
  if(known.has(t))return known.get(t)
  if(!t)return 'unknown'
  if(/\d{3}|[@:/]|\b(name|number|patient id|diagnos\w*|meds?|medication|prescri\w*|records?|dose|symptoms?|hospitalized|mg|address|test results)\b/.test(t))return 'private'
  if(/^(hi|hello|hey)( gee)?$/.test(t))return 'hello'
  if(/^(who are you|are you (a human|real|an ai)|what is your name)$/.test(t))return 'identity'
  if(/^(i am |im |i feel )?(lonely|sad|overwhelmed|scared|frustrated)$/.test(t))return 'kind'
  if(/^(lets talk|chat|talk|can we talk|i want to talk)$/.test(t))return 'talk'
  if(/^(what (can|should) i say|what do i say|help me practise|practice|practise)$/.test(t))return 'practice'
  if(/^(what next|whats next|how do i do that|tell me more|and then)$/.test(t))return ({rights:'advisor',hearing:'form',panel:'form',form:'practice',notice:'advisor',advisor:'practice',talk:'game'})[last]||'rights'
  const general=t.replace(/^(please |can you |could you )/,'').replace(/^(tell me about |explain |what is |what are |how do i (get |request |ask for |speak (with|to) )?|show me |i need |i want )/,'').replace(/^(a |an |the |my )/,'')
  if(/^(independent )?(rights )?advis[oe]r$/.test(general))return 'advisor'
  if(/^(patient |involuntary )?rights( in bc)?$/.test(general))return 'rights'
  if(/^(review )?panel$/.test(general))return 'panel'
  if(/^(review panel |review )?hearing$|^(challenge|appeal|contest) (my )?detention$|^(detention|mhrb|review)$/.test(general))return 'hearing'
  if(/^form (7|seven)( again)?$/.test(general))return 'form'
  if(/^(rights )?notice$/.test(general))return 'notice'
  return 'unknown'
 }
 function elem(tag,text,cls){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  node.textContent=text
  return node
 }
 // Only prepared replies are passed here. Never read drafts or user bubbles.
 const speech=window.speechSynthesis
 let playing=null
 const picker=get('.gc-voice')
 let preferred=''
 try{preferred=localStorage.getItem('gee.readVoice')||''}catch{}
 function installed(){
  const order=['Ava','Allison','Zoe','Serena','Moira','Karen','Samantha','Tessa','Fiona','Victoria','Aria','Jenny','Hazel','Zira']
  const voices=speech?.getVoices().filter(v=>v.localService===true&&/^en(-|_|$)/i.test(v.lang))||[]
  const score=v=>{
   const index=order.findIndex(name=>v.name.toLowerCase().split(/[^a-z]+/).includes(name.toLowerCase()))
   return index<0?100:(/premium|enhanced|natural/i.test(v.name)?-20:0)+index
  }
  const ranked=voices.filter(v=>score(v)<100).sort((a,b)=>score(a)-score(b))
  return ranked.length?ranked:voices.filter(v=>v.default&&!/albert|zarvox|boing|bells|whisper|trinoids|organ|wobble/i.test(v.name))
 }
 function populate(){
  const voices=installed()
  picker.replaceChildren()
  for(const voice of voices){
   const option=elem('option',voice.name+' · '+voice.lang)
   option.value=voice.voiceURI
   picker.append(option)
  }
  picker.disabled=!voices.length
  if(!voices.length)picker.append(elem('option','No local voice'))
  else if(voices.some(v=>v.voiceURI===preferred))picker.value=preferred
 }
 function localVoice(){
  const voices=installed()
  return voices.find(v=>v.voiceURI===preferred)||voices[0]
 }
 picker.onchange=()=>{
  stopReading()
  preferred=picker.value
  try{localStorage.setItem('gee.readVoice',preferred)}catch{}
 }
 speech?.addEventListener?.('voiceschanged',populate)
 populate()
 function stopReading(){
  if(!playing)return
  const last=playing
  playing=null
  last.reset()
  speech.cancel()
 }
 function readControl(card,text){
  const row=elem('div','','gc-audio'),button=elem('button','','gc-read')
  const label=elem('span','Read aloud'),status=elem('span','','gc-audio-status')
  status.setAttribute('role','status')
  button.type='button'
  button.innerHTML='<svg></svg>'
  button.append(label)
  row.append(button,status)
  card.insertBefore(row,card.querySelector('.gc-warning'))
  const reset=()=>{label.textContent='Read aloud';button.classList.remove('gc-playing')}
  button.onclick=()=>{
   const same=playing?.button===button
   stopReading()
   status.textContent=''
   if(same)return
   const voice=localVoice()
   if(!voice||!window.SpeechSynthesisUtterance){
    status.textContent='No local English voice available. Install one on your device and try again.'
    return
   }
   const utterance=new SpeechSynthesisUtterance(text)
   utterance.voice=voice
   utterance.lang=voice.lang
   utterance.rate=.90
   utterance.pitch=1.02
   utterance.volume=.86
   playing={button,utterance,reset}
   label.textContent='Stop reading'
   button.classList.add('gc-playing')
   const done=failed=>{
    if(playing?.utterance!==utterance)return
    playing=null
    reset()
    if(failed)status.textContent='Couldn’t read aloud. Please try again.'
   }
   utterance.onend=()=>done(false)
   utterance.onerror=()=>done(true)
   try{speech.speak(utterance)}catch{done(true)}
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopReading()})
 function add(text,user=false,sources=[]){
  const card=elem('div','',user?'gc-you':'gc-gee')
  card.append(elem('b',user?'You':'Gee','gc-speaker'),elem('p',text))
  if(sources.length){
   const link=key=>{
    const [title,url]=refs[key],a=elem('a',title)
    a.href=url;a.target='_blank';a.rel='noopener noreferrer'
    return a
   }
   const details=elem('details','')
   details.append(elem('summary','Source details'))
   for(const key of sources){
    const [,,id,passage]=refs[key]
    const kind='Synthetic source'||'Unclassified'
    details.append(elem('div',kind,'gc-id'),link(key),elem('div','Asset '+id+' · SEQ 0','gc-id'),elem('p',passage))
   }
   card.append(link(sources[0]),details,elem('div','This answer hasn’t been independently verified or reviewed by a lawyer, doctor or nurse.','gc-warning'))
  }
  if(!user)readControl(card,[text,card.querySelector('.gc-warning')?.textContent].filter(Boolean).join(' '))
  log.append(card)
  return card
 }
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 function reveal(top,instant=false){
  scroll.scrollTo({top:Math.max(0,top),behavior:instant||motion.matches?'instant':'smooth'})
 }
 function update(){send.disabled=busy||!input.value.trim()}
 function ready(keys){
  busy=false
  turn.textContent='Your turn · Tap a suggestion to send it'
  for(const key of [...new Set(keys)].slice(0,3)){
   const label=topics[key][0],button=elem('button',label)
   button.type='button'
   if(dialog.classList.contains('gc-start')){
    const icons={rights:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z M8 12l3 3 5-6',advisor:'M3 13v-2a9 9 0 1 1 18 0v6q0 4-6 4h-3M3 11h4v7H5q-2 0-2-2ZM21 11h-4v7h4',talk:'M4 17a9 9 0 1 1 6 4l-7 1Z M8 12h.1m3.9 0h.1m3.9 0h.1'}
    button.innerHTML='<svg></svg><span>'+label+'</span><span aria-hidden="true">↗</span>'
   }
   if(!dialog.classList.contains('gc-start')){
    const glyph=elem('span','↗')
    glyph.setAttribute('aria-hidden','true')
    button.append(glyph)
   }
   button.onclick=()=>submit(key)
   choices.append(button)
  }
  update()
 }
 function reset(){
  stopReading()
  hideSizes();clearTimeout(timer);busy=false;last='';input.value=''
  choices.replaceChildren();log.replaceChildren();turn.textContent='';update()
 }
 function begin(){
  reset()
  dialog.classList.add('gc-start')
  ready(home);scroll.scrollTop=0
 }
 input.oninput=update
 send.onclick=()=>submit()
 function submit(suggestion){
  if(busy||(!suggestion&&!input.value.trim()))return
  stopReading()
  const key=suggestion||resolve(input.value)
  const approved=!['private','unknown','urgent'].includes(key)
  const message=suggestion?topics[key][0]:approved?input.value.trim():''
  if(!suggestion)input.value=''
  dialog.classList.remove('gc-start')
  busy=true;update();choices.replaceChildren()
  const [,reply,next,sources]=topics[key]
  const blocked=!approved
  if(!blocked)add(message,true)
  turn.textContent='Gee is replying…'
  if(!blocked){
   const dots=elem('span','','gc-dots')
   dots.setAttribute('aria-hidden','true')
   dots.append(elem('i',''),elem('i',''),elem('i',''))
   turn.prepend(dots)
  }
  if(suggestion)turn.focus({preventScroll:true})
  else input.focus()
  reveal(scroll.scrollHeight,blocked)
  const finish=()=>{
   let text=reply
   if(key==='practice'){
    const line=last==='advisor'?'Please help me arrange a private meeting with a rights advisor.':last==='notice'?'Please explain my rights notice in plain language.':['hearing','form','panel'].includes(last)?'I’d like a review panel hearing. Could you help me fill out Form 7?':'Could we go through my options one at a time?'
    text='Draft in your words\n“'+line+'”'
   }
   const following=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<48
   const response=add(text,false,sources)
   if(key==='bug'){
    const address='hello@example.invalid'
    const mail=elem('a','Open bug report in email')
    const body='What went wrong?\n\nWhat did you expect?\n\nPlease leave out names, medical details and records.'
    mail.href='mailto:'+address+'?subject='+encodeURIComponent('Gee Agent bug report')+'&body='+encodeURIComponent(body)
    response.append(mail,elem('div',address,'gc-id'))
   }
   if(blocked)response.classList.add('gc-instant')
   last=blocked?'':key
   ready(next)
   if(following||blocked){
    const question=response.previousElementSibling
    const start=question?.classList.contains('gc-you')?question.offsetTop:response.offsetTop
    const fits=response.offsetTop+response.offsetHeight-start+22<=scroll.clientHeight
    reveal(Math.min(scroll.scrollHeight-scroll.clientHeight,(fits?start:response.offsetTop)-10),blocked)
   }
  }
  if(blocked)finish()
  else timer=setTimeout(finish,motion.matches?180:620)
 }
 get('.gc-reset').onclick=()=>{begin();input.focus()}
 get('.gc-close').onclick=()=>dialog.close()
 dialog.onclose=reset
 window.addEventListener('pagehide',()=>{reset();dialog.close()})
 function open(){begin();dialog.showModal();get('#gee-title').focus();scroll.scrollTop=0}
 launch.disabled=false
 launch.setAttribute('aria-haspopup','dialog')
 launch.querySelector('.gee-badge').textContent='Local preview'
 launch.onclick=open
 return open
}

mountGeeChat(document.body,document.querySelector('.gee-launch'))()
;(()=>{
 const chat=document.querySelector('dialog.gee-chat'),top=document.querySelector('gee-banner'),bottom=document.querySelector('gee-footer')
 if(!chat||!top||!bottom)return
 const sync=()=>{
  if(chat.open){chat.prepend(top);chat.append(bottom)}
  else{document.body.prepend(top);document.body.append(bottom)}
 }
 new MutationObserver(sync).observe(chat,{attributes:true,attributeFilter:['open']})
 sync()
})()
