function mountGeeChat(host,launch){
 const dialog=document.createElement('dialog')
 dialog.className='gee-chat'
 dialog.setAttribute('aria-labelledby','gee-title')
 dialog.innerHTML=`
 <div class="gc-top">
  <svg class="gc-mark"></svg>
  <div><h2 id="gee-title" tabindex="-1">Gee Agent</h2><div>On-device AI · Apple</div></div>
  <div class="gc-settings">
   <button type="button" class="gc-size" aria-label="Text size" title="Text size" aria-controls="gc-sizes" aria-expanded="false">Aa</button>
   <div id="gc-sizes" hidden role="group" aria-label="Text size">
    <span>Text size</span>
    <button type="button" data-size="100">Normal</button>
    <button type="button" data-size="135">Large</button>
    <button type="button" data-size="200">Extra large</button>
   </div>
  </div>
  <button type="button" class="gc-reset" aria-label="Clear chat" title="Clear chat"><svg></svg><span>Clear chat</span></button>
  <button type="button" class="gc-close" aria-label="Close chat">×</button>
 </div>
 <nav class="gc-about" aria-label="About Gee">
   <button data-info="story">Why am I named Gee?</button>
   <button data-info="how">How I work</button>
   <button data-info="contract">My AI operating contract</button>
   <button data-info="sources">My data sources</button>
   <button data-info="complaints" aria-haspopup="dialog">Complaints</button>
 </nav>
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
   <textarea aria-label="Message Gee" aria-describedby="gee-hint" placeholder="Type a message…" rows="1" maxlength="400" autocomplete="off" autocorrect="off" spellcheck="false" data-gramm="false" data-gramm_editor="false"></textarea>
   <button type="button" class="gc-send" disabled>Send <svg></svg></button>
  </div>
 </div>`
 host.append(dialog)
 const get=s=>dialog.querySelector(s)
 const info=document.createElement('dialog')
 info.className='gc-info'
 info.setAttribute('aria-labelledby','gc-info-title')
 info.innerHTML='<header><strong id="gc-info-title"></strong><button type="button" aria-label="Close information">Done</button></header><article tabindex="0"></article>'
 document.querySelector('main').prepend(get('.gc-mark').cloneNode(true))
 dialog.append(info)
 const reader=info.querySelector('article')
 info.querySelector('button').onclick=()=>info.close()
 let invoked
 const menu=document.createElement('select')
 menu.dataset.sections=''
 menu.setAttribute('aria-label','Contract section')
 menu.hidden=true
 reader.before(menu)
 info.onclose=()=>{
  reader.replaceChildren();menu.replaceChildren();menu.hidden=true
  invoked?.focus({preventScroll:true});invoked=null
 }
 const shortLabels={story:'Why Gee?',how:'How it works',contract:'Contract',sources:'Sources',complaints:'Complaints'}
 for(const link of dialog.querySelectorAll('[data-info]')){
  link.title=link.textContent;link.textContent=shortLabels[link.dataset.info]
  link.setAttribute('aria-haspopup','dialog')
 }
 for(const trigger of dialog.querySelectorAll('[data-info]'))trigger.onclick=()=>{
  stopReading()
  invoked=trigger
  info.querySelector('strong').textContent=trigger.title
  reader.replaceChildren(document.getElementById('gc-'+trigger.dataset.info).content.cloneNode(true))
  if(trigger.dataset.info==='complaints')collegeSections(reader.querySelector('.college-list'))
  const search=reader.querySelector('input')
  if(search)search.oninput=()=>{
   const q=search.value.toLowerCase().trim()
   for(const group of reader.querySelectorAll('details')){
    for(const item of group.querySelectorAll('p'))item.hidden=!item.textContent.toLowerCase().includes(q)
    group.hidden=!group.querySelector('p:not([hidden])')
    group.open=!!q&&!group.hidden
   }
   reader.querySelector('output').textContent=reader.querySelectorAll('details p:not([hidden])').length+' matches'
  }
  if(trigger.dataset.info==='contract'){
   const headings=[...reader.querySelectorAll('h2,h3')]
   menu.hidden=!headings.length
   menu.replaceChildren(new Option('Jump to section',''))
   headings.forEach((h,i)=>menu.add(new Option(h.textContent,i)))
   menu.onchange=()=>{
    const chosen=headings[menu.value]
    if(!chosen)return
    for(let n=chosen.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true
    chosen.tabIndex=-1;chosen.focus({preventScroll:true});chosen.scrollIntoView({block:'start'})
   }
  }
  info.showModal()
  reader.scrollTop=0
 }

 const log=get('.gc-log'),scroll=get('.gc-scroll'),input=get('textarea'),send=get('.gc-send'),choices=get('.gc-prompts'),turn=get('.gc-turn')
 const sizeTrigger=get('.gc-size'),sizes=get('#gc-sizes')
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
  if(sizes.hidden)return
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hideSizes(true)}
  else if(['ArrowDown','ArrowUp'].includes(event.key)){
   event.preventDefault()
   sizeOptions[(sizeOptions.indexOf(document.activeElement)+(event.key==='ArrowDown'?1:2))%3].focus()
  }
 })
 function dismiss(event){if(!event.target.closest('.gc-settings'))hideSizes()}
 dialog.addEventListener('pointerdown',dismiss)
 dialog.addEventListener('focusin',dismiss)
 applySize('100')
 const refs=Object.fromEntries(
 ['notice','advisor','hearing','form','board','glossary','physicianComplaint','nurseComplaint'].map(k=>[k,[k,'https://example.invalid/'+k,'00000000','Synthetic reference']]))
 const home=['talk','rights','advisor','localGame']
 const colleges=Object.fromEntries(['physicianComplaint','nurseComplaint'].map(key=>[key,{
  title:key,label:'Fictional '+key,intro:'Synthetic directory',steps:['Read the fictional form.'],
  help:'Synthetic help',url:'https://example.invalid/'+key
 }]))
 function collegeSections(list){
  for(const [key,item] of Object.entries(colleges)){
   const [name,url,id,location]=refs[key]
   const details=elem('details',''),body=elem('div','','college-guide'),steps=elem('ol','')
   const link=elem('a',name),help=elem('a',item.help)
   link.href=url;help.href=item.url||'tel:'+item.phone
   for(const a of [link,help]){a.target='_blank';a.rel='noopener noreferrer'}
   for(const line of item.steps)steps.append(elem('li',line))
   body.append(elem('p',item.intro),link,steps,help,elem('p','Keep a copy and note the date you sent it.'),elem('small',location+' · Asset '+id+' · SEQ 0'))
   details.append(elem('summary',item.title),body);list.append(details)
  }
 }
 const topics={
  complaints:['How do I file a formal complaint?','Which professional is your concern about? Choose a college below for the form and filing steps. Leave names and medical details out of this chat.',['physicianComplaint','nurseComplaint']],
  ...Object.fromEntries(Object.entries(colleges).map(([key,c])=>[key,[c.label,[c.intro,...c.steps.map((line,i)=>(i+1)+'. '+line),'Send the form directly to the college. Keep a copy.'].join('\n\n'),['complaints','rights'],[key]]])),
  rights:['What are my rights if I’m held in a B.C. hospital against my will?','If you’re detained under section 22 in B.C., you should get a written rights notice and an explanation out loud. You can ask to meet an independent rights advisor or request a hearing about continued detention.',['advisor','hearing','notice'],['notice','advisor','hearing']],
  advisor:['How can I ask to meet an independent rights advisor?','You can ask out loud or in writing. Try saying “I’d like to meet an independent rights advisor. Can you help me arrange that?”',['practice','hearing','rights'],['advisor']],
  hearing:['How do I ask for a hearing?','A review panel looks at whether you still meet the requirements for detention. You or someone acting for you can request a hearing. Ask your care team for Form 7.',['form','panel','practice'],['hearing','board']],
  notice:['How do I get my rights notice?','Try asking “Could you give me my written rights notice and go through it with me one point at a time?”',['advisor','hearing'],['notice']],
  panel:['What does the review panel decide about my detention?','The question is whether the legal conditions for keeping you detained still apply. You might ask “What facts are you relying on today?”',['form','practice','advisor'],['hearing']],
  form:['Show me Form 7 for a review hearing.','Form 7 is the application for a review panel hearing. Open the Board’s instructions below for the fillable form and ways to send it. Don’t enter any personal details in this chat.',['practice','panel','advisor'],['board','form']],
  practice:['Help me practise asking for a review hearing.','',home],
  talk:['Can we just talk?','Of course. What’s on your mind?',['story','joke','localGame']],
  story:['Tell me a short story.','',['more','joke','localGame']],
  joke:['Make me laugh.','',['more','story','localGame']],
  more:['Tell me more.','',['story','joke','localGame']],
  chat:['','',['more','story','localGame']],
  continueStory:['Continue the story.','',home],
  twist:['Give it a surprise ending.','',home],
  shorter:['Make it shorter.','',home],
  anotherJoke:['Tell me another joke.','',home],
  listen:['Just listen for a bit.','',home],
  example:['Give me an example.','',home],
  simpler:['Explain it more simply.','',home],
  change:['Let’s change the subject.','',home],
  kind:['A little encouragement, please.','It’s okay to take this one question at a time. You don’t need to figure everything out tonight.',['game','advisor','rights']],
  localGame:['Play an on-device AI game','The local model couldn’t make a round. Try again or choose the classic game.',['localGame','game','rights']],
  firstPick:['First choice','',['localGame','talk','rights']],
  secondPick:['Second choice','',['localGame','talk','rights']],
  game:['Let’s play a game.','Would you rather live in a treehouse or a houseboat?',['tree','boat','rights']],
  tree:['A treehouse.','A little library up in the branches sounds lovely. I’d put a pulley by the door for snacks.',['boat','kind','rights']],
  boat:['A houseboat.','Breakfast on the water, with ducks for neighbours. I hope they don’t expect you to share.',['tree','kind','rights']],
  identity:['Who are you?','I’m Gee. I’m an AI on this Mac. I use Apple’s local model for everyday chat and games. I use prepared answers for rights questions. I can refer back to our conversation in this tab. I may miss details in long chats. Clear chat, close the chat or reload to start fresh.',home],
  hello:['Hello!','Hi! What would you like to talk about?',home],
  urgent:['Give me words to ask for help.','Please use the call button now or tell someone nearby, “I need urgent help. Please stay with me and get help.” If staff aren’t safe or available, ask someone else nearby or contact local emergency services. I can’t call anyone from this chat.',['urgent']],
  terminology:['','Diagnosis means finding out what illness, condition or injury someone has. A health professional may use signs, symptoms and tests to do this. You can ask about the word without sharing any personal details.',['advisor','rights','talk'],['glossary']],
  private:['','Please keep personal details private. I can help with a general question, such as “How do I ask for a review hearing?”',['hearing','advisor']],
  contact:['','Please keep personal details private. I can help with a general question, such as “How do I ask for a review hearing?”',['hearing','advisor']],
  rightsHelp:['','For rights questions, I can walk through these topics using the local guide. Which one fits best?',['rights','advisor','hearing','form']],
  boundary:['','Let’s stick to general conversation. What would you like to talk about?',home],
  unknown:['','Could you rephrase that or pick a topic?',home]
 }
 const rules=Object.entries(__GEE_RULES__).map(([key,pattern])=>[key,new RegExp(pattern)])
 function screen(value){
  if(value.length>400||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))return 'unknown'
  const plain=value.normalize('NFKC').toLowerCase().replace(/[’'\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
  if(!plain)return 'unknown'
  return rules.find(([,rule])=>rule.test(plain))?.[0]||'chat'
 }
 // This closure lives only in this page. Never serialize the transcript to browser storage.
 const conversation=[]
 const gameRows=__CLASSIC_GAME__
 const encoder=new TextEncoder()
 const ignore=new Set('the and you our what which when where why how can could did was were for that this with have has had about again tell remember earlier from said say mention mentioned first last please'.split(' '))
 function terms(value){
  return new Set((value.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>1&&!ignore.has(t)))
 }
 // Keep all approved rows in memory. Only the context sent to Apple is bounded.
 function contextFor(message){
  const query=terms(message)
  const ranked=conversation.map((row,index)=>{
   const fromUser=terms(row.user),fromGee=terms(row.gee)
   let score=0
   for(const term of query)score+=fromUser.has(term)?5:fromGee.has(term)?2:0
   if(index===0&&/\b(first|beginning|start)\b/i.test(message))score+=100
   return {index,score}
  }).sort((a,b)=>b.score-a.score||b.index-a.index)
  const picked=new Set()
  let remaining=7600-encoder.encode(message).length
  function take(i){
   if(i<0||i>=conversation.length||picked.has(i))return
   const cost=encoder.encode(JSON.stringify(conversation[i])).length+1
   if(cost<=remaining){picked.add(i);remaining-=cost}
  }
  if(ranked[0]?.score)take(ranked[0].index)
  take(conversation.length-1)
  take(0)
  for(const {index,score} of ranked)if(score)take(index)
  for(let i=conversation.length-1;i>=0&&remaining>90;i--)take(i)
  return Array.from(picked).sort((a,b)=>a-b).map(i=>conversation[i])
 }
 const conversational=new Set(['talk','story','joke','more','chat','hello','kind','continueStory','twist','shorter','anotherJoke','listen','example','simpler','change'])
 const normal=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[?.!,]/g,'').replace(/\s+/g,' ').trim()
 const known=new Map(Object.entries(topics).filter(([,v])=>v[0]).map(([key,v])=>[normal(v[0]),key]))
 let last='',busy=false,timer
 function resolve(text){
  const t=normal(text)
  if(/^(?:what (?:does (?:a |the term )?diagnosis mean|is (?:a )?diagnosis)|define diagnosis|explain (?:the word )?diagnosis)[?.!]*$/.test(text.normalize('NFKC').trim().toLowerCase()))return 'terminology'
  // Match only a complete generic filing question. Never echo personal details.
  if(/^(?:(?:how|where) (?:do|can|should) i )?(?:complain about|report|(?:file|make|submit) a (?:formal )?complaint (?:about|against)) my (?:doctor|psychiatrist)$/.test(t))return 'physicianComplaint'
  const route=screen(text.trim())
  if(['private','contact','urgent','boundary'].includes(route))return route
  const doctor=/\b(?:doctors?|physicians?|psychiatrists?|surgeons?|cpsbc)\b/.test(t)
  const nurse=/\b(?:nurses?|nursing|rn|lpn|np|rpn|bccnm)\b/.test(t)
  if(/\b(?:complain\w*|cpsbc|bccnm)\b/.test(t)||((doctor||nurse)&&(/\b(?:report|misconduct|mistreat\w*|college)\b/.test(t)||last==='complaints')))
   return doctor===nurse?'complaints':doctor?'physicianComplaint':'nurseComplaint'
  if(/^(what is your name|whats your name|who made you|who created you|what model are you|are you a robot|are you ai|what are you)$/.test(t))return 'identity'
  if(t==='how do i reach a rights advisor')return 'advisor'
  if(t==='tell me more'&&!conversational.has(last))return ({rights:'advisor',hearing:'form',panel:'form',form:'practice',notice:'advisor',advisor:'practice'})[last]||'talk'
  if(/^(?:what are my rights|my rights|rights)(?: in bc)?$/.test(t))return 'rights'
  if(route==='rightsHelp'&&/\b(?:hospital|held|detained|detention)\b/.test(t)&&/\bright[s]?\b/.test(t)&&!/(?:notice|advisor|adviser|hearing|panel)/.test(t))return 'rights'
  if(/^(?:what are my rights in bc for what|rights in bc for what|what rights are you talking about)$/.test(t))return 'rights'
  if(known.has(t)&&!['localGame','firstPick','secondPick'].includes(known.get(t)))return known.get(t)
  if(!t)return 'unknown'
  if(t==='play an on-device ai game'||t==='play a game')return 'localGame'
  if(/^(hi|hello|hey)( gee)?$/.test(t))return 'hello'
  if(/^(who are you|are you (a human|real|an ai)|what is your name)$/.test(t))return 'identity'
  if(/^(i am |im |i feel )?(lonely|sad|overwhelmed|scared|frustrated)$/.test(t))return 'kind'
  if(/^(lets talk|chat|talk|can we talk|i want to talk)$/.test(t))return 'talk'
  if(!conversational.has(last)&&/^(what (can|should) i say|what do i say|help me practise|practice|practise)$/.test(t))return 'practice'
  if(/^(what next|whats next|how do i do that|tell me more|and then)$/.test(t))return conversational.has(last)?'more':({rights:'advisor',hearing:'form',panel:'form',form:'practice',notice:'advisor',advisor:'practice',talk:'game'})[last]||'chat'
  const general=t.replace(/^(please |can you |could you )/,'').replace(/^(tell me about |explain |what is |what are |how do i (get |request |ask for |speak (with|to) )?|show me |i need |i want )/,'').replace(/^(a |an |the |my )/,'')
  if(/^(independent )?(rights )?advis[oe]r$/.test(general))return 'advisor'
  if(/^(patient |involuntary )?rights( in bc)?$/.test(general))return 'rights'
  if(/^(review )?panel$/.test(general))return 'panel'
  if(/^(review panel |review )?hearing$|^(challenge|appeal|contest) (my )?detention$|^(detention|mhrb|review)$/.test(general))return 'hearing'
  if(/^form (7|seven)( again)?$/.test(general))return 'form'
  if(/^(rights )?notice$/.test(general))return 'notice'
  return route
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
 function localVoice(){
  const voices=speech?.getVoices().filter(v=>v.localService===true&&/^en(-|_|$)/i.test(v.lang))||[]
  return voices.find(v=>/^en[-_]CA$/i.test(v.lang))||voices.find(v=>v.default)||
   voices.find(v=>/^en[-_]US$/i.test(v.lang)&&/Samantha|Alex/.test(v.name))||voices[0]
 }
 localVoice() // Start loading installed voices before the first click.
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
  card.append(row)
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
   utterance.rate=.94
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
 function add(text,user=false,sources=[],generated=false){
  const card=elem('div','',user?'gc-you':'gc-gee')
  card.append(elem('b',user?'You':'Gee','gc-speaker'),elem('p',text))
  const tools=elem('div','','gc-tools')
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
    details.append(link(key),elem('div','Asset '+id+' · SEQ 0','gc-id'),elem('p',passage))
   }
   tools.append(link(sources[0]),details)
   const note=elem('div','This answer hasn’t been independently verified or reviewed by a lawyer, doctor or nurse.','gc-warning')
   note.insertAdjacentHTML('afterbegin','<svg></svg>')
   card.append(note)
  }
  if(!user&&!generated){
   card.querySelector('p').after(tools)
   readControl(tools,[text,card.querySelector('.gc-warning')?.textContent].filter(Boolean).join(' '))
  }
  log.append(card)
  return card
 }
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 function reveal(top,instant=false){
  scroll.scrollTo({top:Math.max(0,top),behavior:instant||motion.matches?'instant':'smooth'})
 }
 function update(){send.disabled=busy||!input.value.trim()}
 // Ordered intent patterns and approved follow-ups. Only topic IDs survive a turn.
 const plans={
  start:['rights','advisor','talk'],
  rightsHelp:['rights','advisor','hearing','form','notice','panel'],
  rights:['notice','advisor','hearing'],
  advisor:['practice','notice','hearing','rights'],
  notice:['practice','advisor','hearing','rights'],
  hearing:['form','panel','practice','advisor'],
  form:['practice','panel','advisor','hearing'],
  panel:['practice','form','advisor','hearing'],
  practice:['advisor','form','panel','talk'],
  talk:['story','localGame','joke','kind'],
  story:['continueStory','twist','shorter','joke'],
  joke:['anotherJoke','story','localGame','talk'],
  kind:['listen','kind','localGame','story'],
  game:['localGame','joke','story','talk'],
  ideas:['example','more','simpler','change'],
  chat:['more','example','change','story'],
  change:['localGame','story','joke','kind'],
  fallback:['talk','rights','advisor']
 }
 const matches={
  form:/\bform (?:7|seven)\b/,advisor:/\badvis[oe]r\b/,notice:/\bnotice\b/,
  panel:/\bpanel\b/,hearing:/\bhearing|detention|detained|challenge\b/,
  practice:/\bpracti[cs]e|what (?:do|can|should) i say|help me ask|wording\b/,
  joke:/\b(?:jokes?|funny|laugh|humou?r|pun|funnier)\b/,
  story:/\b(?:story|stories|tale|fiction|character|plot|chapter)\b/,
  game:/\b(?:games?|play|quiz|riddles?)\b/,
  kind:/\b(?:lonely|sad|overwhelmed|frustrated|upset|scared|encouragement|rough day|listen)\b/,
  ideas:/\b(?:ideas?|recommend\w*|suggest\w*|examples?|explain|how to|how do|tips?|advice)\b/,
  change:/\b(?:change (?:the )?(?:topic|subject)|something else|switch topics)\b/
 }
 const completed=new Set(),declined=new Set()
 let focus=''
 function actionCount(text){
  let count=0
  for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){
   if(/^\s*(?:[-*•]|\d+[.)])\s+|\b(?:you (?:can|could|might|should)|how about|why not|lets|let’s|i recommend|i suggest)\b|^(?:try|consider)\b/i.test(sentence))
    count+=1+(sentence.match(/\bor\b|;|,\s+(?:then |and )?(?=[a-z])/gi)||[]).length
   else if(sentence.includes('?'))count++
  }
  return count
 }
 function ranked(key,message,defaults,generated,text){
  if(key==='complaints'||Object.hasOwn(colleges,key))return defaults
  if(key==='urgent')return ['urgent']
  if(key==='localGame'||key==='game')return defaults
  if(['firstPick','secondPick','tree','boat'].includes(key))return ['localGame','talk']
  if(['private','unknown','contact','boundary'].includes(key))return plans.fallback
  if(conversational.has(key)&&!generated)return defaults
  const input=normal(message)
  const rights=['rightsHelp','rights','advisor','notice','hearing','form','panel','practice']
  const legal=rights.includes(key)
  if(legal&&key!=='rightsHelp')completed.add(key)
  if(key==='practice'&&last==='advisor')completed.add('advisor')
  const goalFor={continueStory:'story',twist:'story',anotherJoke:'joke',listen:'kind',
   example:'ideas',simpler:'ideas',shorter:focus,more:focus,hello:'talk',identity:'talk'}
  let goal=goalFor[key]||key
  const hits=[]
  for(const [id,pattern] of Object.entries(matches)){
   if(legal!==rights.includes(id))continue
   const found=pattern.exec(input)
   if(!found)continue
   const before=input.slice(0,found.index)
   const group={game:['localGame','game'],joke:['joke','anotherJoke'],story:['story','continueStory','twist']}[id]||[id]
   if(/\b(?:no|no more|skip|stop|dont want|dont like|without|not|already (?:have|got|filed|submitted|requested|asked for|spoke to|met)) (?:any |a |the |my |an |to play |more |another )*$/.test(before)){
    group.forEach(k=>declined.add(k))
   }else{
    group.forEach(k=>declined.delete(k))
    hits.push([id,found.index])
   }
  }
  hits.sort((a,b)=>b[1]-a[1])
  if(key==='chat')goal=hits[0]?.[0]||(/^(yes|yeah|please|go on|keep going|another one|continue|why|how come)$/.test(input)&&!rights.includes(focus)?focus:'chat')
  if(key==='rightsHelp'&&/\b(?:already|submitted|filed|filled out)\b/.test(input)&&matches.form.test(input)){
   completed.add('form')
   goal='hearing'
  }
  const preferred=plans[goal]||plans.chat
  const priority=legal?hits.map(([id])=>id).filter(id=>id!==key&&!completed.has(id)):[]
  if(legal&&/\b(?:filed|submitted|already requested)\b/.test(input))priority.unshift('panel')
  const order=[...new Set([...priority,...preferred])]
  focus=goal
  const seen=new Set()
  const candidates=order.filter(id=>{
   const label=topics[id]?.[0]
   if(!label||id===key||completed.has(id)||declined.has(id)||seen.has(normal(label)))return false
   seen.add(normal(label))
   return true
  })
  // Reserve space for actions already in the answer. A matching button counts once.
  const included={advisor:'practice',notice:'practice',hearing:'form',panel:'practice',form:'form',practice:'practice'}[key]
  let room=3
  if(included&&!candidates.slice(0,3).includes(included))room--
  if(generated)room-=Math.min(2,actionCount(text))
  if(!candidates.length)return ['change']
  return candidates.slice(0,room)
 }
 function labelFor(key){
  if(key==='advisor'&&!dialog.classList.contains('gc-start'))return 'How do I reach a rights advisor?'
  if(key==='practice'){
   if(last==='advisor')return 'Help me ask to meet a rights advisor.'
   if(last==='notice')return 'Help me ask for my written rights notice.'
  }
  return topics[key][0]
 }
 function ready(keys,generatedLabels=null){
  if(generatedLabels){
   keys=[]
   for(const label of generatedLabels){
    if(typeof label!=='string'||screen(label)!=='chat'||keys.some(k=>normal(k.label)===normal(label)))continue
    keys.push({label})
   }
  }
  choices.replaceChildren()
  keys=[...new Set(keys)].slice(0,3)
  busy=false
  turn.textContent=dialog.classList.contains('gc-start')?'Your turn · Select a reply to send it.':'Your turn'
  for(const key of keys){
   const dynamic=typeof key==='object'
   const label=dynamic?key.label:labelFor(key)
   const button=elem('button',label)
   button.type='button'
   if(dialog.classList.contains('gc-start')){
    const icons={localGame:'M12 3v18M3 12h18M6 6l12 12M6 18 18 6',rights:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z M8 12l3 3 5-6',advisor:'M3 13v-2a9 9 0 1 1 18 0v6q0 4-6 4h-3M3 11h4v7H5q-2 0-2-2ZM21 11h-4v7h4',talk:'M4 17a9 9 0 1 1 6 4l-7 1Z M8 12h.1m3.9 0h.1m3.9 0h.1'}
    button.innerHTML='<svg></svg><span>'+label+'</span><span aria-hidden="true">↗</span>'
   }
   button.onclick=()=>dynamic?submit(null,label):submit(key)
   choices.append(button)
  }
  update()
 }
 let generation=0,session=new AbortController()
 function reset(){
  generation++
  session.abort()
  session=new AbortController()
  conversation.length=0
  completed.clear();declined.clear();focus=''
  delete gameRows.firstPick;delete gameRows.secondPick
  topics.firstPick[0]='First choice';topics.firstPick[1]=''
  topics.secondPick[0]='Second choice';topics.secondPick[1]=''
  stopReading()
  hideSizes();clearTimeout(timer);busy=false;last='';input.value=''
  choices.replaceChildren();log.replaceChildren();turn.textContent='';update()
 }
 function begin(){
  reset()
  dialog.classList.add('gc-start')
  ready(plans.start);scroll.scrollTop=0
 }
 input.oninput=update
 input.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();submit()}
 })
 send.onclick=()=>submit()
 function submit(suggestion,generatedLabel){
  if(busy||(!generatedLabel&&!suggestion&&!input.value.trim()))return
  stopReading()
  const submitted=generatedLabel||input.value.trim()
  let key=suggestion||(generatedLabel?'chat':resolve(submitted))
  if(conversational.has(key)){
   const route=screen(suggestion?topics[key][0]:submitted)
   if(route!=='chat')key=route
  }
  const approved=!['private','unknown','urgent','contact','boundary','rightsHelp'].includes(key)
  const message=(key==='complaints'||Object.hasOwn(colleges,key))?topics[key][0]:approved?(suggestion?(labelFor(key)):submitted):''
  // Only approved topic markers from an unmatched rights question are used.
  const generalGoal=key==='rightsHelp'?normal(input.value).match(/already|submitted|filed|filled out|form (?:7|seven)|advis[oe]r|hearing|notice|panel|detention|practi[cs]e|what should i say/g)?.join(' ')||'':''
  if(!suggestion&&!generatedLabel)input.value=''
  dialog.classList.remove('gc-start')
  busy=true;update();choices.replaceChildren()
  let [,reply,next,sources]=topics[key]
  const blocked=!approved
  if(!blocked)add(message,true)
  turn.textContent='Gee is replying…'
  if(!blocked){
   const dots=elem('span','','gc-dots')
   dots.setAttribute('aria-hidden','true')
   dots.append(elem('i',''),elem('i',''),elem('i',''))
   turn.prepend(dots)
  }
  if(suggestion||generatedLabel)turn.focus({preventScroll:true})
  else input.focus()
  reveal(scroll.scrollHeight,blocked)
  const current=++generation
  const finish=async()=>{
   let text=reply,shortened=false,buttons=null
   if(conversational.has(key)){
    try{
     const r=await fetch('/chat',{method:'POST',credentials:'omit',
      headers:{'X-Gee':'chat','Content-Type':'application/json'},
      body:JSON.stringify({message,history:contextFor(message)}),cache:'no-store',signal:AbortSignal.any([session.signal,AbortSignal.timeout(25000)])})
     if(!r.ok)throw Error()
     const {suggestions=[],...row}=await r.json()
     if(current!==generation)return
     // Validate the entire response before it enters the transcript or UI.
     if(row.user!==message||typeof row.gee!=='string'||!Array.isArray(suggestions)||
        [row.gee,...suggestions].some(v=>typeof v!=='string'||screen(v)!=='chat'))throw Error()
     buttons=suggestions.slice(0,3)
     if(actionCount(row.gee)>2){
      text='Let’s take this one step at a time.'
      shortened=true
     }else{
      text=row.gee
      buttons=buttons.slice(0,3-Math.min(2,actionCount(text)))
      conversation.push(row)
     }

    }catch{
     if(current!==generation)return
     text='I couldn’t get a local AI reply. Try again in a moment, or choose a prepared topic.'
     next=['rights','advisor','game']
    }
   }
   if(key==='localGame'){
    try{
     const r=await fetch('/game',{method:'POST',headers:{'X-Gee':'game'},credentials:'omit',cache:'no-store',signal:AbortSignal.any([session.signal,AbortSignal.timeout(14000)])})
     if(!r.ok)throw Error()
     const [round,left,right]=await r.json()
     if(current!==generation)return
     text=round.gee
     conversation.push(round)
     for(const [id,row] of [['firstPick',left],['secondPick',right]]){
      gameRows[id]=row
      topics[id][0]=row.user
      topics[id][1]=row.gee
     }
     next=['firstPick','secondPick','localGame']
    }catch{}
    if(current!==generation)return
   }
   if(Object.hasOwn(gameRows,key))conversation.push(gameRows[key])
   if(key==='practice'){
    const line=last==='advisor'?'Please help me arrange a private meeting with a rights advisor.':last==='notice'?'Please explain my rights notice in plain language.':['hearing','form','panel'].includes(last)?'I’d like a review panel hearing. Could you help me fill out Form 7?':'Could we go through my options one at a time?'
    text='Draft in your words\n“'+line+'”'
   }
   const following=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<48
   const generated=conversational.has(key)&&conversation.length&&text===conversation[conversation.length-1].gee
   const response=add(text,false,sources,generated)
   if(generated)response.querySelector('b').textContent='Gee · On-device AI'
   if(blocked)response.classList.add('gc-instant')
   last=blocked?'':key
   if(buttons?.length)ready([],buttons)
   else if(buttons!==null)ready(['change'])
   else ready(ranked(key,key==='rightsHelp'?generalGoal:message,next,generated||shortened,text))
   if(following||blocked){
    const bottom=scroll.scrollHeight-scroll.clientHeight
    const top=response.offsetTop-14
    reveal(bottom<top+22?bottom:top,blocked)
   }
  }
  if(blocked)finish()
  else timer=setTimeout(finish,conversational.has(key)?0:motion.matches?180:620)
 }
 get('.gc-reset').onclick=()=>{begin();input.focus()}
 get('.gc-close').onclick=()=>dialog.close()
 dialog.onclose=reset
 window.addEventListener('pagehide',()=>{reset();dialog.close()})
 window.addEventListener('pageshow',e=>{if(e.persisted)begin()})
 function open(){begin();dialog.showModal();get('#gee-title').focus();scroll.scrollTop=0}
 launch.disabled=false
 launch.setAttribute('aria-haspopup','dialog')
 launch.querySelector('.gee-badge').textContent='Local preview'
 launch.onclick=open
 return open
}

mountGeeChat(document.body,document.querySelector('.gee-launch'))()