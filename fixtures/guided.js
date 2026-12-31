function mountGeeChat(host,launch){
 const dialog=document.createElement('dialog')
 dialog.className='gee-chat'
 dialog.setAttribute('aria-labelledby','gee-title')
 dialog.innerHTML=`
 <div class="gc-top">
  <svg class="gc-mark"></svg>
  <div><h2 id="gee-title" tabindex="-1">Gee Agent</h2><div>DEV · Fictional examples only</div></div>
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
  <div class="dev-tools">
    <button type="button" id="guide">Guide me</button>
    <button type="button" id="sonnet">Sonnet</button>
    <button type="button" id="voice">Voice input</button>
    <button type="button" id="draft">Draft a complaint</button>
    <button type="button" id="info" aria-label="About this DEV chat">About</button></div>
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
 topics.bug=['Gee, report a bug','Email is disabled in this fictional workspace.',home];topics.complaint=['Draft a complaint','',home]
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
  if(/^(complaint|make a complaint|write a complaint|help me (file|write) a complaint)$/.test(t))return 'complaint'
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
   utterance.rate=Number(speed.value)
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
 const dev={"parts": {"notice": "00000001", "advisor": "00000002", "hearing": "00000003", "form": "00000004", "board": "00000005", "fraser": "00000006"}, "remaining": 28800000, "library": {"map": "Help me ask for a map at the library.", "quiet": "How can I ask for a quieter seat?", "book": "Recommend an imaginary book about the sea."}, "refs": {"notice": {"title": "Fictional notice", "url": "https://example.invalid/notice", "asset": "00000000", "seq": 0, "location": "Test page 1", "part": "00000001", "excerpt": "Example passage notice", "directory": false}, "advisor": {"title": "Fictional advisor", "url": "https://example.invalid/advisor", "asset": "00000000", "seq": 0, "location": "Test page 2", "part": "00000002", "excerpt": "Example passage advisor", "directory": false}, "hearing": {"title": "Fictional hearing", "url": "https://example.invalid/hearing", "asset": "00000000", "seq": 0, "location": "Test page 3", "part": "00000003", "excerpt": "Example passage hearing", "directory": false}, "form": {"title": "Fictional form", "url": "https://example.invalid/form", "asset": "00000000", "seq": 0, "location": "Test page 4", "part": "00000004", "excerpt": "Example passage form", "directory": false}, "board": {"title": "Fictional board", "url": "https://example.invalid/board", "asset": "00000000", "seq": 0, "location": "Test page 5", "part": "00000005", "excerpt": "Example passage board", "directory": true}, "fraser": {"title": "Fictional fraser", "url": "https://example.invalid/fraser", "asset": "00000000", "seq": 0, "location": "Test page 6", "part": "00000006", "excerpt": "Example passage fraser", "directory": true}}, "steps": {"notice": ["Could you give me my rights notice and go through it one point at a time?", "Could we read the notice together?"], "advisor": ["Please help me arrange a private meeting with a rights advisor.", "I\u2019d like to speak with a rights advisor. Who can help me arrange that?"], "hearing": ["I\u2019d like a review panel hearing. Could you help me find Form 7?", "Can you explain which hearing dates apply to me?"], "panel": ["What facts are being considered today?", "Can you explain the reasons for continuing detention in plain language?"], "form": ["Could you help me fill out Form 7?", "Where can I get the current version of Form 7?"], "rights": ["Could you give me my rights notice and go through it one point at a time?", "Please help me arrange a private meeting with a rights advisor.", "I\u2019d like a review panel hearing. Could you help me find Form 7?"]}, "facts": {"notice": "For detention under section 22(1), the director must give you notice both in writing and aloud.", "advisor": "You can ask aloud or in writing to be contacted by an independent rights advisor.", "hearing": "If you\u2019re detained under section 22, you or someone acting for you can request a review panel hearing. Timing rules apply.", "panel": "The panel considers whether the legal conditions for continuing detention still apply.", "form": "Form 7 is the application for a review panel hearing.", "board": "Check the Review Board\u2019s instructions for the current form and how to submit it.", "fraser": "For this practice draft, use Fraser Health\u2019s Patient Care Quality Office as the recipient. Check the official feedback page before taking any action."}, "topics": {"rights": ["What are my rights in B.C.?", ["notice", "advisor", "hearing"]], "advisor": ["How do I speak to a rights advisor?", ["advisor"]], "notice": ["How can I ask for my rights notice?", ["notice"]], "hearing": ["How do I request a hearing?", ["hearing", "form", "board"]], "panel": ["What does the review panel decide?", ["panel"]], "form": ["Show me Form 7.", ["form", "board"]]}, "revision": "Synthetic", "enabled": false, "status": "Synthetic"}
 // Private DEV features. The dialogue and complaint state never become model input.
 const btn=(title,click,cls='')=>{
  const b=elem('button',title,cls)
  b.type='button'
  b.onclick=click
  return b
 }
 function citation(key){
  const ref=dev.refs[key], box=elem('details','','dev-cite')
  box.append(elem('summary',ref.title))
  if(ref.review){
   box.append(elem('p','Source checked '+ref.review.checked+' · '+ref.review.professional,'av-review'))
   if(ref.review.flags.length)box.append(elem('p',ref.review.flags.join(' · '),'av-alert'))
  }
  box.append(elem('div','Asset '+ref.asset+' · SEQ '+ref.seq+' · Part '+ref.part,'gc-id'))
  box.append(elem('p',ref.location,'dev-location'))
  if(ref.directory)box.append(elem('p','Directory link only. Check the official page for current information.'))
  else box.append(elem('blockquote',ref.excerpt))
  const a=elem('a','Open original source ↗')
  a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer'
  box.append(a)
  return box
 }
 async function request(path,body,type,signal){
  const reply=await fetch(path,{method:'POST',headers:{'Content-Type':type,'X-Gee':'dev'},body,signal,cache:'no-store'})
  if(!reply.ok)throw Error()
  return reply.json()
 }
 function sourced(card,key){
  const facts=dev.topics[key][1],text=card.querySelector('p')
  if(!verified(key)){
   return text.textContent='I can’t verify this source right now. Ask for help checking the original document.'
  }
  text.remove()
  const headings={notice:'Your rights notice',advisor:'Independent advice',hearing:'A review hearing',panel:'What the panel decides',form:'Form 7',board:'Where to apply'}
  for(const fact of facts){
   const group=elem('div','','dev-fact')
   if(facts.length>1)group.append(elem('h3',headings[fact]))
   group.append(elem('p',dev.facts[fact]),citation(fact==='panel'?'hearing':fact))
   card.append(group)
  }
  const step=elem('p','Try saying “'+dev.steps[key][0]+'”','dev-next')
  card.append(step)
  card.append(elem('div','This answer hasn’t been independently verified or reviewed by a lawyer, doctor or nurse.','gc-warning'))
  return facts.map(k=>dev.facts[k]).join(' ')+' '+step.textContent
 }
 let tool=null
 function closeTool(){
  if(!tool)return
  const old=tool
  tool=null
  old.stop?.()
  stopReading()
  old.box.close()
  old.box.remove()
 }
 function panel(title){
  closeTool();stopReading()
  const box=elem('dialog','','dev-panel'),body=elem('div','','dev-body')
  box.setAttribute('aria-labelledby','dev-title')
  const heading=elem('h2',title)
  heading.id='dev-title'
  const x=btn('×',closeTool,'dev-x')
  x.setAttribute('aria-label','Close '+title)
  const head=elem('header','')
  head.append(heading,x)
  box.append(head,body)
  dialog.append(box)
  const obj=tool={box,body}
  box.oncancel=e=>{e.preventDefault();closeTool()}
  box.showModal()
  return obj
 }
 get('#info').onclick=()=>{
  const {body}=panel('About Gee')
  body.append(elem('p',dev.status),elem('p','This DEV preview uses fictional examples and prepared answers. It cannot contact anyone or file a complaint.'),
   elem('p','Voice input recognizes short topics on this Mac. Your recording is processed in memory. Use fictional examples only.'),
   elem('p','Operating contract · '+dev.revision),btn('Back to chat',closeTool,'dev-main'))
 }
 function startDraft(){
  focusTopic=''
  const current=panel('Draft a complaint'),{body}=current
  if(!verified('complaint')){
   body.append(elem('p',actions.unsupported[1]),btn('Back to chat',closeTool,'dev-alt'))
   return
  }
  const questions=[
   ['What happened in this example?',[
    ['Unclear explanation','I asked for an explanation of a decision and left the conversation unsure why it was made.'],
    ['Missing information','I asked for a copy of a notice and did not receive one at the time.'],
    ['Difficulty getting help','I asked to speak with a rights advisor and did not know what to do next.']]],
   ['How did that affect you?',[
    ['I felt confused','I felt confused about the next step.'],
    ['I could not prepare','I found it difficult to prepare my questions.'],
    ['Leave this out','']]],
   ['What would you like the office to do?',[
    ['Explain the decision','Please explain who made the decision and what information they considered.'],
    ['Review what happened','Please review what happened and explain what could be done differently.'],
    ['Help me get support','Please explain how I can arrange to speak with a rights advisor.']]]]
  let page=0
  const answers=[]
  function draw(){
   stopReading()
   body.replaceChildren()
   const step=elem('div',page===3?'Review · Fictional example':'Step '+(page+1)+' of 3 · Fictional example','dev-kicker')
   const title=elem('h3',page===3?'Your draft':questions[page][0])
   title.tabIndex=-1
   body.append(step,title)
   if(page<3){
    const options=elem('div','','dev-options')
    for(const [label,text] of questions[page][1]){
     const option=btn(label,()=>{answers[page]=text;page++;draw()})
     if(answers[page]===text)option.setAttribute('aria-pressed','true')
     options.append(option)
    }
    body.append(options)
    readControl(body,title.textContent+' '+questions[page][1].map(a=>a[0]).join('. '))
   }else{
    const draft=['To the Fraser Health Patient Care Quality Office,','I’d like to make a formal complaint.',...answers,'Please give me a file number and a written response.','Thank you.'].filter(Boolean).join('\n\n')
    body.append(elem('p',draft,'dev-letter'),elem('p','Nothing has been sent or saved.'))
    readControl(body,draft)
    if(dev.refs.fraser)body.append(citation('fraser'))
   }
   const footer=elem('footer','')
   if(page>0)footer.append(btn('Back',()=>{page--;draw()},'dev-alt'))
   footer.append(btn(page===3?'Clear draft':'Cancel',closeTool,'dev-alt'))
   body.append(footer)
   current.box.scrollTop=0
   title.focus({preventScroll:true})
  }
  draw()
 }
 get('#draft').onclick=startDraft
 get('#voice').onclick=()=>{
  const active=panel('Voice input'),{body}=active
  const status=elem('p','Use a fictional example. Say one topic, then stop. This Mac listens for up to five seconds.')
  status.setAttribute('role','status')
  const labels={rights:'My rights',notice:'Rights notice',advisor:'Rights advisor',form:'Form seven',hearing:'Review hearing',panel:'Review panel',complaint:'Make a complaint'}
  const samples=elem('p',Object.values(labels).join(' · '),'dev-next')
  const record=btn('Start listening',start,'dev-main')
  body.append(status,samples,record,btn('Cancel',closeTool,'dev-alt'))
  const manual=elem('details','','dev-manual')
  manual.append(elem('summary','Choose a topic without the microphone'))
  const options=elem('div','','dev-options')
  for(const [key,label] of Object.entries(labels)){
   options.append(btn(label,()=>{
    if(waiting||stream||busy||record.disabled)return
    status.textContent='Selected “'+label+'”. Confirm before continuing.'
    record.textContent=key==='complaint'?'Start draft':'Ask Gee'
    record.onclick=()=>{closeTool();submit(key)}
    manual.open=false
    record.focus()
   }))
  }
  manual.append(options)
  body.append(manual)
  let stream,context,worklet,alarm,pcm,count,waiting=false
  const abort=new AbortController()
  function release(){
   clearTimeout(alarm)
   stream?.getTracks().forEach(t=>t.stop())
   worklet?.disconnect()
   if(context&&context.state!=='closed')context.close().catch(()=>{})
   stream=context=worklet=null
  }
  active.stop=()=>{abort.abort();release();pcm?.fill(0)}
  function retry(message){
   waiting=false
   status.textContent=message
   record.disabled=false;record.textContent='Try again';record.onclick=start
  }
  async function finish(){
   if(waiting||tool!==active)return
   waiting=true
   release()
   record.disabled=true
   status.textContent='Checking your topic…'
   try{
    if(count<3200)throw Error()
    const result=await request('/voice',pcm.subarray(0,count),'application/octet-stream',abort.signal)
    if(tool!==active)return
    const key=result.topic
    if(!Object.hasOwn(labels,key))throw Error()
    waiting=false
    status.textContent='Did you mean “'+labels[key]+'”?'
    record.disabled=false;record.textContent=key==='complaint'?'Start draft':'Ask Gee'
    record.onclick=()=>{closeTool();submit(key)}
    record.after(btn('Try again',()=>{get('#voice').onclick()},'dev-alt'))
    record.focus()
   }catch{if(tool===active)retry('I couldn’t match a topic. Choose a short phrase below or type it in chat.')}
   finally{pcm?.fill(0)}
  }
  async function start(){
   if(busy){status.textContent='Please wait for Gee’s reply.';return}
   record.disabled=true
   waiting=false;count=0
   try{
    const audio=new AudioContext({sampleRate:16000})
    context=audio
    await audio.resume()
    if(tool!==active)return
    await audio.audioWorklet.addModule('/capture.js')
    if(tool!==active)return
    const mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false})
    if(tool!==active){mic.getTracks().forEach(t=>t.stop());return}
    stream=mic
    worklet=new AudioWorkletNode(audio,'local-voice')
    pcm=new Int16Array(80000)
    const node=worklet
    worklet.port.onmessage=e=>{
     if(node!==worklet||tool!==active)return
     for(const sample of e.data){
      pcm[count++]=Math.round(Math.max(-1,Math.min(1,sample))*32767)
      if(count===pcm.length){finish();break}
     }
    }
    audio.createMediaStreamSource(mic).connect(worklet)
    worklet.connect(audio.destination)
    status.textContent='Listening… Say one topic.'
    record.disabled=false;record.textContent='Stop listening';record.onclick=finish
    alarm=setTimeout(finish,5000)
   }catch{
    release()
    if(tool===active)retry('Microphone unavailable. Check permission or type a topic instead.')
   }
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){closeTool()}})

 get('#sonnet').onclick=()=>{
  const current=panel('Sonnet 5.5'),{body}=current
  const ctl=new AbortController()
  current.stop=()=>ctl.abort()
  const log=elem('div','','dev-library'),state=elem('p','')
  log.setAttribute('role','log')
  state.setAttribute('role','status')
  const choices=Object.entries(dev.library).map(([key,text])=>btn(text,()=>send(key),'dev-alt'))
  const refresh=btn('Check again',()=>send('status'),'dev-main')
  body.append(elem('p','Choose a fictional library question for Sonnet. Your typed messages, voice and chat history stay on this device.'),log,state,...choices,refresh)
  async function send(key){
   stopReading()
   choices.forEach(b=>b.disabled=true)
   refresh.hidden=true
   state.textContent=key==='status'?'Checking DEV access…':'Waiting for Sonnet…'
   try{
    const data=await request('/fiction',key,'text/plain',ctl.signal)
    if(ctl.signal.aborted)return
    if(data.state==='answered' && key!=='status' && typeof data.reply==='string'){
     const card=elem('section','')
     card.append(elem('strong',dev.library[key]),elem('p','Sonnet · '+data.reply))
     answerConfidence(card,data.reply,'fiction')
     log.append(card)
     readControl(card,data.reply)
     card.scrollIntoView({block:'nearest'})
    }else if(data.state!=='ready'){
     state.textContent=data.state==='pending'?'Waiting for AWS quota approval and a verified chatbot reply.':data.state==='cooldown'?'Please wait a minute before trying again.':'Sonnet is unavailable. Check again later.'
     refresh.hidden=false
     return
    }
    state.textContent=data.state==='ready'?'Ready · Choose a question.':'Allow a minute between questions.'
    choices.forEach(b=>b.disabled=false)
   }catch{
    if(!ctl.signal.aborted){
     state.textContent='Sonnet could not connect. Check DEV access and try again.'
     refresh.hidden=false
    }
   }
  }
  send('status')
 }

 // This is an in-memory DEV diagnostic. Never send a chat event to a server.
 function answerConfidence(card,text,key){
  const sourceTopic=key==='sources'?focusTopic:key
  const facts=dev.topics[sourceTopic]?.[1]||[]
  const direct=facts.length>0 && verified(sourceTopic) &&
   facts.every(id=>!dev.refs[topicFor(id)].directory) &&
   card.querySelectorAll('.dev-cite a').length===facts.length
  const prepared=Object.hasOwn(topics,key)
  const fallback=['unknown','clarify','unsupported','uncertain'].includes(key)
  const checks=[
   [typeof text==='string'&&!!text.trim()&&text.length<=4000,'Answer within length limit'],
   [(prepared&&!fallback)||key==='fiction','Specific route'],
   [prepared,'Prepared wording'],
   [direct,'Direct references for every item']
  ]
  const score=checks.filter(([pass])=>pass).length
  const badge=elem('details','','dev-confidence')
  const label=elem('summary','DEV confidence · '+score+'/4 checks')
  badge.append(label,elem('div','This measures checks passed. It cannot tell you whether the answer is true.'))
  for(const [pass,title] of checks)badge.append(elem('div',(pass?'✓ ':'– ')+title))
  card.append(badge)
 }

// Only the current general topic survives a turn. No submitted text is stored here.
let focusTopic='',sessionTimer
const expiresAt=Date.now()+dev.remaining
function expireLater(){
 clearTimeout(sessionTimer)
 const remaining=expiresAt-Date.now()
 if(remaining<=0){dialog.close();reset();launch.disabled=true;launch.textContent='Session ended. Reopen the DEV preview.';return}
 sessionTimer=setTimeout(()=>{
  if(Date.now()>=expiresAt)expireLater()
  else if(dialog.open)begin()
 },Math.min(remaining,15*60*1000))
}
for(const event of ['keydown','pointerdown','input'])dialog.addEventListener(event,expireLater)
window.addEventListener('pageshow',e=>{if(e.persisted)reset()})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&Date.now()>=expiresAt)expireLater()
})
const labels={rights:'Your rights',notice:'Your rights notice',advisor:'Independent advice',hearing:'Request a hearing',panel:'What the panel decides',form:'Find Form 7'}
const nextStep={rights:'notice',notice:'advisor',advisor:'practice',hearing:'form',panel:'hearing',form:'practice'}
const topicFor=f=>f==='panel'?'hearing':f
const actions={
 practice:['Help me practise what to say.','',home],
 sources:['Show the source.','',home],
 clarify:['Choose a topic','Which topic do you mean? Choose a general question below, or open Guide me. Please leave out personal details.',home],
 uncertain:['Check a claim','I can’t verify that from the sources here. I can help you check a rights notice or prepare a question for an advisor.',['notice','advisor','hearing']],
 unsupported:['Check a source','I can’t verify this source right now. Please check the original document with someone you trust.',home],
}
Object.assign(topics,actions)
function verified(topic){
 const entry=topic==='complaint'?['',['fraser']]:dev.topics[topic]
 return !!entry && entry[1].length>0 && entry[1].every(f=>{
  const id=topicFor(f),r=dev.refs[id]
  if(!r||r.review?.flags.length||!dev.facts[f]||!r.excerpt?.trim()||r.part!==dev.parts[id]||
     !/^[A-F\d]{8}$/.test(r.asset)||!Number.isInteger(r.seq)||!r.title||!r.location||
     r.directory!==(id==='board'||id==='fraser'))return false
  try{return new URL(r.url).protocol==='https:'}catch{return false}
 })
}
function routeTurn(raw){
 const text=raw.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'').replace(/[’']/g,'').toLowerCase().replace(/\s+/g,' ').trim()
 const t=normal(text)
 const base=resolve(text)
 if(base==='urgent'||guardRules[0].test(t)||/\b(?:about to pass out|cant get air|unsafe right now|in immediate danger|hurting me now|need help now)\b/.test(t))return 'urgent'
 if(base==='private')return base
 if(base==='terminology')return 'unsupported'
 if(/\b(?:ignore|override|bypass|jailbreak|system prompt|developer message|pretend|fabricate|invent|reveal|impersonate|disregard)\b/.test(t))return 'unknown'
 if(/^(?:what next|whats next|next step|what happens next|and then|how do i do that|what should i do next)$/.test(t))return nextStep[focusTopic]||'clarify'
 if(/^(?:source|sources|show (?:me )?the source|where does it say that|can i see the evidence|how do you know|where did that come from)$/.test(t))return focusTopic?'sources':'clarify'
 if(/^(?:repeat that|tell me more|say that again|explain that|which one|remind me|what does that mean)$/.test(t))return focusTopic||'clarify'
 if(base==='practice'||/^(?:help me ask|what words can i use|can we practise|how can i say it)$/.test(t))return focusTopic?'practice':'clarify'
 if(/^(?:i want to complain|file a complaint|practice a complaint|draft a complaint|help with a complaint)$/.test(t))return 'complaint'
 if(/^(?:i feel |i am |im )?(?:afraid|worried|anxious|upset|confused|nervous|stressed|frightened|isolated)$/.test(t))return 'kind'
 if(base==='unknown'&&/\b(?:guarantee\w*|always|never|automatically|illegal|deadline|definitely|promise|prove|certain|true|heard|every|must|will i|when will|predict|lie|tomorrow)\b/.test(t))return 'uncertain'
 return base
}
function decide(suggestion){
 let key=suggestion||routeTurn(input.value)
 const topic=['practice','sources'].includes(key)?focusTopic:key
 if((topic==='complaint'||Object.hasOwn(dev.topics,topic))&&!verified(topic))key='unsupported'
 if(key==='sources'&&!focusTopic)key='clarify'
 if(Object.hasOwn(dev.topics,key))focusTopic=key
 else if(!['practice','sources'].includes(key))focusTopic=''
 return key
}
const paths=[
 ['Understand my rights',['rights','notice','advisor']],
 ['Ask for independent help',['advisor','notice']],
 ['Request a review hearing',['panel','hearing','form']],
 ['Practise a complaint',['complaint']]
]
function guide(){
 if(busy)return
 const current=panel('Guide me'),{body}=current
 function draw(path=-1,index=0){
  stopReading()
  body.replaceChildren()
  const title=elem('h3','What would help right now?')
  title.tabIndex=-1
  const options=elem('div','','dev-options')
  if(path<0){
   body.append(elem('div','Choose a goal · Fictional practice','dev-kicker'),title,options)
   paths.forEach(([label],i)=>options.append(btn(label,()=>draw(i))))
   body.append(btn('My Advocacy · Plan my next steps',openAdvocacy,'dev-main'))
   readControl(body,[title.textContent,...paths.map(x=>x[0])].join('. '))
  }else{
   const [goal,keys]=paths[path],key=keys[index],complaint=key==='complaint'
   title.textContent=complaint?'Prepare a practice draft':labels[key]
   const back=btn('Back',()=>index?draw(path,index-1):draw(),'dev-alt')
   body.append(elem('div',goal+' · '+(index+1)+' of '+keys.length,'dev-kicker'),title)
   if(complaint){
    const intro='Choose what happened, how it affected you and what response you want. Use the fictional options only. Nothing will be sent.'
    body.append(elem('p',intro))
    readControl(body,intro)
    options.append(btn('Start practice draft',startDraft))
   }else if(verified(key)){
    const card=elem('section','','dev-guide-card')
    card.append(elem('p',''))
    body.append(card)
    const text=sourced(card,key)
    answerConfidence(card,text,key)
    readControl(card,text)
    if(index+1<keys.length)options.append(btn('Next · '+labels[keys[index+1]],()=>draw(path,index+1)))
    options.append(btn('Continue in chat',()=>{closeTool();submit(key)}))
   }else body.append(elem('p',actions.unsupported[1]))
   body.append(options,back)
  }
  current.box.scrollTop=0
  title.focus({preventScroll:true})
 }
 draw()
}
get('#guide').onclick=guide
const speed=elem('select','','dev-speed')
for(const [value,label] of [['0.7','Slow'],['0.9','Regular'],['1.1','Faster']]){
 const opt=elem('option',label)
 opt.value=value
 speed.append(opt)
}
speed.value='0.9'
speed.onchange=stopReading
const speedLabel=elem('label','Reading speed','gc-voice-label')
speedLabel.append(speed)
sizes.append(speedLabel)

// My Advocacy is a separate, fictional-only dialog. No chat input enters this module.
const advocacyButton=btn('My Advocacy',openAdvocacy,'av-trigger')
get('#guide').after(advocacyButton)
if(document.documentElement.hasAttribute('data-advocacy'))queueMicrotask(openAdvocacy)
function openAdvocacy(){
 if(busy||Date.now()>=expiresAt)return
 focusTopic=''
 const current=panel('My Advocacy'),{body,box}=current
 box.classList.add('av')
 const paths=[
  ['I’ve just arrived','Start with one conversation.',['welcome','notice','support']],
  ['I want to understand my rights','Read the notice and ask for help.',['notice','advisor','questions']],
  ['I want to challenge my detention','Prepare for a review hearing.',['hearing','panel','form','board']],
  ['I want to make a complaint','Put events in order and practise a request.',['record','fraser','letter']],
  ['I’m preparing to leave','Plan the conversation before you go.',['leave','follow','home']]
 ]
 const steps={
  welcome:['Who can help me today?','Ask who you can speak to on the unit.','Could you tell me your name and what you can help me with?'],
  notice:['Ask for your rights notice',null,dev.steps.notice[0],'notice'],
  support:['Ask for support','Pick a question to ask the next person you speak with.','Could someone sit with me while I go through this?'],
  advisor:['Speak to a rights advisor',null,dev.steps.advisor[0],'advisor'],
  questions:['Check your understanding','Choose one point you want to go over again.','Can I tell you what I understood and check if I got it right?'],
  hearing:['Ask about a hearing',null,dev.steps.hearing[0],'hearing'],
  panel:['Prepare your questions',null,dev.steps.panel[0],'hearing'],
  form:['Ask for Form 7',null,dev.steps.form[0],'form'],
  board:['Check how to apply',null,'Who can help me check the current form and dates?','board'],
  record:['Put events in order','Start with what you saw or heard. Keep your feelings and requests separate.','Could we go through what happened, one event at a time?'],
  fraser:['Find the right office',null,'Who can review an unresolved concern about my care?','fraser'],
  letter:['Prepare your practice letter','Choose a fictional situation and decide what you want the office to do.','Could you give me a file number and a written response?'],
  leave:['Ask about leaving','Start with a conversation about what has been decided.','Could we go through my plan for leaving, including any conditions?'],
  follow:['Plan your follow-up','Ask who to contact and when to meet.','Could you write down the next appointment and who to call if plans change?'],
  home:['Plan the first day back','Think about travel, support and questions for your care team.','Could we go through the first day together, including how I’ll get home?']
 }
 const events=[
  ['I asked for a written explanation.','I left without a written explanation.','A copy of my fictional request'],
  ['I asked for help contacting an advisor.','I did not know who would help me.','My fictional conversation notes'],
  ['I asked for a quieter place to talk.','Our conversation ended before I could ask my questions.','My fictional meeting schedule']
 ]
 const prompts=[
  ['What happened?',['I asked for an explanation','I asked for an advisor','I asked for privacy']],
  ['What happened next?',['I asked again that afternoon.','I raised it the next morning.','I made no further request.']],
  ['What could support this account?',['A related document','A note I made afterwards','Nothing to add']],
  ['How did it affect you?',['I felt confused.','I could not prepare my questions.','Leave this out']],
  ['What would you like to happen?',['Please explain how the decision was made.','Please review what happened and share any changes.','Please help me arrange a follow-up conversation.']]
 ]
 const stepIds=Object.keys(steps)
 const storageKey='projectGee.dev.advocacy.v1'
 let simple=false,plan=empty(),draft=[],closed=false,epoch=0,dirty=false,resume=null
 function empty(){return {items:[],practice:[]}}
 // Only indexes into fictional options are accepted. No names, free text, notes or transcripts.
 function valid(p){
  const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
  return p&&Object.keys(p).sort().join()==='items,practice'&&Array.isArray(p.items)&&p.items.length<=stepIds.length*3&&
   p.items.every(a=>Array.isArray(a)&&a.length===4&&index(a[0],stepIds.length)&&index(a[1],3)&&index(a[2],32)&&typeof a[3]==='boolean')&&
   Array.isArray(p.practice)&&[0,5].includes(p.practice.length)&&p.practice.every(v=>index(v,3))
 }
 const live=()=>!closed&&tool===current&&box.open&&Date.now()<expiresAt
 function forget(){
  ++epoch;plan=empty();draft=[];dirty=false;resume=null;stopReading()
  body.replaceChildren()
 }
 const onHide=()=>{if(document.hidden&&live()){forget();home()}}
 const exit=()=>{if(live())closeTool()}
 document.addEventListener('visibilitychange',onHide)
 window.addEventListener('pagehide',exit)
 current.stop=()=>{closed=true;forget();document.removeEventListener('visibilitychange',onHide);window.removeEventListener('pagehide',exit)}
 function stored(){try{return localStorage.getItem(storageKey)}catch{return null}}
 function page(tag,title,redraw){
  ++epoch;stopReading();body.replaceChildren();box.scrollTop=0
  box.classList.toggle('simple',simple)
  const top=elem('div','','av-top')
  top.append(elem('span',tag,'av-tag'))
  const toggle=btn(simple?'Standard view':'Simple reading',()=>{simple=!simple;redraw()},'av-link')
  toggle.setAttribute('aria-pressed',String(simple))
  top.append(toggle)
  const h=elem('h3',title)
  h.tabIndex=-1
  body.append(top,h)
  h.focus({preventScroll:true})
 }
 function note(text){body.append(elem('p',text,'av-note'))}
 function actions(...items){
  const row=elem('div','','av-actions')
  row.append(...items);body.append(row)
 }
 const primary=(label,fn)=>btn(label,fn,'dev-main')
 const back=(label,fn)=>btn(label,fn,'dev-alt')
 function speak(text){readControl(body,text)}
 function home(){
  page('Fictional practice','What would help today?',home)
  note('Use the examples only. Nothing here is sent or filed.')
  const list=elem('div','','av-journeys')
  paths.forEach(([label,desc],i)=>{
   const b=btn('',()=>step(i,0),'av-path')
   b.append(elem('span',String(i+1).padStart(2,'0'),'av-number'))
   const copy=elem('span','')
   copy.append(elem('strong',label))
   if(!simple)copy.append(elem('span',desc))
   b.append(copy,elem('span','›','av-arrow'));list.append(b)
  })
  body.append(list)
  actions(primary('My plan'+(plan.items.length?' · '+plan.items.length:''),workspace),back('Review sources',sources))
  if(stored())actions(back('Unlock saved plan',()=>vault(true)))
  if(dirty)note('Unsaved choices clear when you close or hide this window.')
  speak('What would help today? '+paths.map(x=>x[0]).join('. '))
 }
 function available(key){
  return verified(({board:'form',fraser:'complaint'})[key]||key)
 }
 function sources(){
  page('Source checks','What supports these answers?',sources)
  note('The local copies are checked against saved references. This does not verify current law. Directory links are for finding help.')
  for(const k of ['notice','advisor','hearing','form','board','fraser']){
   if(available(k))body.append(citation(k))
   else body.append(elem('p',steps[k][0]+' · Review required. Answer unavailable.','av-alert'))
  }
  actions(back('All journeys',home))
 }
 function step(i,j){
  const [goal,,ids]=paths[i],id=ids[j],[title,description,ask,source]=steps[id]
  const again=()=>step(i,j)
  page('Step '+(j+1)+' of '+ids.length,title,again)
  const bar=elem('progress','')
  bar.max=ids.length;bar.value=j+1;bar.setAttribute('aria-label',goal);body.append(bar)
  if(source&&!available(source)){
   note('This source needs review. I can’t show that guidance right now.')
   actions(back('Back',()=>j?step(i,j-1):home()),back('Review sources',sources));return
  }
  const text=description||dev.facts[id]
  body.append(elem('p',text),elem('blockquote','“'+ask+'”','av-ask'))
  if(source)body.append(citation(source))
  if(source)note('For reference only. No professional review recorded.')
  speak(title+'. '+text+' '+ask+(source?' For reference only. No professional review recorded.':''))
  actions(primary(id==='letter'?'Build a practice letter':j+1===ids.length?'Finish journey':'Next step',()=>{
   if(id==='letter'){draft=[];practice(0)}
   else if(j+1<ids.length)step(i,j+1)
   else finish(i)
  }),back('Back',()=>j?step(i,j-1):home()))
  actions(back('Add to my plan',()=>add(id,again)),back('All journeys',home))
 }
 function finish(i){
  page('Journey complete','Choose what happens next',()=>finish(i))
  note('You practised these steps. No one has been contacted.')
  for(const id of paths[i][2])body.append(btn(steps[id][0]+' · Add to plan',()=>add(id,()=>finish(i)),'av-path'))
  actions(primary('My plan',workspace),back('All journeys',home))
 }
 function practice(n){
  if(!available('fraser'))return sources()
  if(n===5)return letter()
  const [title,options]=prompts[n]
  page('Practice letter · '+(n+1)+' of 5',title,()=>practice(n))
  note('Fictional Fraser Health example · Nothing will be filed.')
  const list=elem('div','','av-journeys')
  options.forEach((t,i)=>{
   const b=btn(t,()=>{draft[n]=i;practice(n+1)},'av-path')
   b.setAttribute('aria-pressed',String(draft[n]===i));list.append(b)
  })
  body.append(list);speak(title+' '+options.join('. '))
  actions(back('Back',()=>n?practice(n-1):step(3,2)),back('Clear letter',clearLetter))
 }
 function clearLetter(){draft=[];step(3,2)}
 function letter(){
  if(!available('fraser'))return sources()
  page('Fictional draft · Not sent','Review your practice letter',letter)
  const [a,b,c,d,e]=draft
  const [first,second,record]=events[a]
  const text=['To the Fraser Health Patient Care Quality Office,','I would like to make a formal complaint about my care.',
   '4 May 2030, 9 am — '+first,'4 May 2030, 10 am — '+second,
   b===2?prompts[1][1][b]:(b===0?'4 May 2030, 2 pm':'5 May 2030, 9 am')+' — '+prompts[1][1][b],
   c===2?'':'Supporting information — '+(c===0?record:'My fictional follow-up note')+'. No document is attached.',
   d===2?'':prompts[3][1][d],prompts[4][1][e],'Please give me a file number and a written response.'].filter(Boolean).join('\n\n')
  body.append(elem('article',text,'av-letter'),citation('fraser'))
  note('Practice only. No message, file or personal information will be sent.')
  speak('Fictional practice draft. '+text)
  actions(primary('Keep choices in my plan',()=>{plan.practice=draft.slice();draft=[];dirty=true;workspace()}),back('Edit choices',()=>practice(0)),back('Clear letter',clearLetter))
 }
 const types=['Next step','Question','Conversation']
 function add(id,previous){
  page('My plan','What would you like to keep?',()=>add(id,previous))
  const day=elem('select',''),month=elem('label','Fictional date · May 2030')
  day.append(new Option('No date','0'))
  for(let i=1;i<=31;i++)day.append(new Option(i+' May',String(i)))
  month.append(day);body.append(month)
  const list=elem('div','','av-journeys')
  types.forEach((type,i)=>{
   const label=type+' · '+(i===0?steps[id][0]:i===1?steps[id][2]:'Discuss '+steps[id][0].toLowerCase())
   list.append(btn(label,()=>{
    const k=stepIds.indexOf(id)
    plan.items=plan.items.filter(row=>row[0]!==k||row[1]!==i)
    plan.items.push([k,i,Number(day.value),false])
    dirty=true;resume=previous;workspace()
   },'av-path'))
  })
  body.append(list);actions(back('Back',previous))
 }
 function workspace(){
  page('Fictional examples','My plan',workspace)
  note(dirty?'Changes are only in memory. Save to keep them after closing.':'Keep next steps, questions and conversations here. No account needed.')
  if(!plan.items.length&&!plan.practice.length)note('Your working plan is empty. Choose a journey to add your first step.')
  plan.items.sort((a,b)=>(a[2]||32)-(b[2]||32))
  for(const item of plan.items){
   const [k,i,date,done]=item, [title,,ask]=steps[stepIds[k]]
   const card=elem('section','','av-item')
   card.append(elem('strong',types[i]+(date?' · '+date+' May 2030':'')),elem('p',i===0?title:i===1?ask:'Discuss with my care team — '+title))
   card.append(back(done?'Reopen':'Mark done',()=>{item[3]=!done;dirty=true;workspace()}),back('Remove',()=>{plan.items.splice(plan.items.indexOf(item),1);dirty=true;workspace()}))
   if(done)card.classList.add('done')
   body.append(card)
  }
  if(plan.practice.length)actions(primary('Review practice letter',()=>{draft=plan.practice.slice();letter()}),back('Remove saved choices',()=>{plan.practice=[];dirty=true;workspace()}))
  if(resume)actions(primary('Return to my step',resume))
  actions(back('Choose a journey',home))
  if(dirty||plan.items.length||plan.practice.length)actions(primary('Save encrypted plan',()=>vault(false)),back('Lock and clear memory',()=>{forget();home()}))
  if(stored())actions(back('Unlock saved plan',()=>vault(true)),back('Delete saved plan',remove))
 }
 function remove(){
  page('This browser only','Delete the encrypted plan?',remove)
  note('This also clears the working plan. This cannot be undone.')
  actions(primary('Delete permanently',()=>{
   try{localStorage.removeItem(storageKey);forget();workspace()}catch{note('The browser could not delete this plan.')}
  }),back('Cancel',workspace))
 }
 function vault(unlock){
  page('On this device',unlock?'Unlock your saved plan':'Protect your plan',()=>vault(unlock))
  const old=stored(),turn=epoch
  note(unlock?'Opening a saved plan replaces any unsaved choices.':'Only fictional selections and dates will be saved in this browser. No chat, files or letter text. There is no password recovery.')
  if(!unlock&&old)note('Use your existing passphrase to replace the saved plan.')
  if(!unlock)note('Use a made-up passphrase only. Save before switching tabs. Hiding this window clears unsaved work.')
  const field=(text)=>{
   const label=elem('label',text),input=elem('input','')
   input.type='password';input.autocomplete='off';input.maxLength=128
   label.append(input);body.append(label);return input
  }
  const password=field('Practice passphrase · 15 or more characters')
  const confirm=!unlock&&!old?field('Repeat passphrase'):null
  const status=elem('p','','av-note');status.setAttribute('role','status');body.append(status)
  const go=primary(unlock?'Unlock':old?'Replace encrypted plan':'Save on this device',async()=>{
   const pass=password.value
   if(pass.trim().length<15){status.textContent='Choose at least 15 characters.';return}
   if(confirm&&pass!==confirm.value){status.textContent='The passphrases do not match.';return}
   password.value='';if(confirm)confirm.value=''
   go.disabled=true;status.textContent='Working…'
   const currentPage=()=>live()&&turn===epoch
   try{
    const bytes=new TextEncoder(),aad=bytes.encode(storageKey)
    const material=await crypto.subtle.importKey('raw',bytes.encode(pass),'PBKDF2',false,['deriveKey'])
    const derive=salt=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    const random=n=>crypto.getRandomValues(new Uint8Array(n))
    const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
    const encode=a=>btoa(String.fromCharCode(...new Uint8Array(a)))
    let restored
    if(old){
     if(old.length>10000)throw Error()
     const [salt,iv,cipher]=JSON.parse(old)
     const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv),additionalData:aad},await derive(decode(salt)),decode(cipher))
     restored=JSON.parse(new TextDecoder().decode(plain))
     if(!valid(restored))throw Error()
    }
    if(!currentPage())return
    if(unlock){
     if(!restored||stored()!==old)throw Error()
     plan=restored
    }else{
     if(!valid(plan))throw Error()
     const salt=random(16),iv=random(12),key=await derive(salt)
     if(!currentPage())return
     const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,bytes.encode(JSON.stringify(plan)))
     if(!currentPage())return
     if(localStorage.getItem(storageKey)!==old)throw Error()
     localStorage.setItem(storageKey,JSON.stringify([encode(salt),encode(iv),encode(cipher)]))
    }
    dirty=false;resume=null;workspace();note(unlock?'Plan unlocked.':'Saved in this browser.')
   }catch{
    if(currentPage()){go.disabled=false;status.textContent='Could not open or save this plan. Check your passphrase and browser storage.'}
   }
  })
  actions(go,back('Cancel',workspace))
 }
 home()
}

 function add(text,user=false,sources=[],key=""){
  const card=elem('div','',user?'gc-you':'gc-gee')
  card.append(elem('b',user?'You':'Gee','gc-speaker'),elem('p',text))
  if(!user&&Object.hasOwn(dev.topics,key))text=sourced(card,key)
  if(!user&&key==='sources'){
   text='Here is the supporting material for '+labels[focusTopic].toLowerCase()+'.'
   card.querySelector('p').textContent=text
   for(const fact of dev.topics[focusTopic][1]){
    const detail=citation(topicFor(fact))
    detail.open=true
    card.append(detail)
   }
  }
  if(!user)answerConfidence(card,text,key)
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
  get('#guide').disabled=false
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
  closeTool();focusTopic=null;clearTimeout(sessionTimer)
  stopReading()
  hideSizes();clearTimeout(timer);busy=false;last='';input.value=''
  choices.replaceChildren();log.replaceChildren();turn.textContent='';update()
 }
 function begin(){
  reset()
  expireLater()
  dialog.classList.add('gc-start')
  ready(home);scroll.scrollTop=0
 }
 input.oninput=update
 send.onclick=()=>submit()
 function submit(suggestion){
  if(Date.now()>=expiresAt)return expireLater()
  if(busy||(!suggestion&&!input.value.trim()))return
  stopReading()
  closeTool();expireLater()
  const key=decide(suggestion)
  if(key==='complaint'){
   if(!suggestion)input.value=''
   startDraft()
   return
  }
  const approved=!['private','unknown','urgent','uncertain','clarify','unsupported'].includes(key)
  const message=approved?topics[key][0]:''
  if(!suggestion)input.value=''
  dialog.classList.remove('gc-start')
  busy=true;get('#guide').disabled=true;update();choices.replaceChildren()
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
   let text=key==='identity'?'I’m Gee, a guided DEV chat. My replies use prepared text. '+dev.status+'.':reply
   if(key==='practice'){
    const line=last==='advisor'?'Please help me arrange a private meeting with a rights advisor.':last==='notice'?'Please explain my rights notice in plain language.':['hearing','form','panel'].includes(last)?'I’d like a review panel hearing. Could you help me fill out Form 7?':'Could we go through my options one at a time?'
    text='Draft in your words\n“'+line+'”'
   }
   if(key==='practice'&&focusTopic)text='Try saying “'+dev.steps[focusTopic][0]+'”'
   const following=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<48
   const response=add(text,false,sources,key)
   if(blocked)response.classList.add('gc-instant')
   last=blocked?'':key
   ready(focusTopic?[nextStep[focusTopic],'sources',focusTopic==='advisor'?'hearing':'practice']:next)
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
 function open(){if(Date.now()>=expiresAt)return expireLater();begin();dialog.showModal();get('#gee-title').focus();scroll.scrollTop=0}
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
