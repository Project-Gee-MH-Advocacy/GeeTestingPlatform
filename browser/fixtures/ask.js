// Frozen public browser fixture. All contacts and destinations are fictitious.
// Questions are never shown, saved or transmitted. Only approved content reaches the answer view.
function startQuestions(page,countAnswer,activity){
 const q=s=>page.querySelector(s), field=q('textarea'), send=q('.send-question')
 const stream=q('.chat-stream'), log=q('.chat-log'), prompts=q('.chat-prompts')
 const act='https://example.invalid/act#section'
 const forms='https://example.invalid/forms#page='
 const sources={
  admission:['Mental Health Act · s. 22(1)–(5)',act+'22','CCB3B40F','FE9E2AA4','BC Mental Health Act'],
  first:['Form 4.1 · p. 10',forms+'12','8EDD9463','775C11CD','BC Mental Health Form'],
  second:['Form 4.2 · p. 12',forms+'14','3DE4764F','90CC2349','BC Mental Health Form'],
  reason:['Form 13.1 · p. 24',forms+'26','BC5DF991','B407E29C','BC Mental Health Form'],
  notice:['Mental Health Act · s. 34(1)–(3)',act+'34','CCB3B40F','818D1C5F','BC Mental Health Act'],
  advisor:['Mental Health Act · s. 34.3(1)–(3)',act+'34.3','CCB3B40F','A36030D4','BC Mental Health Act'],
  panel:['Mental Health Act · s. 25(1)–(2)',act+'25','CCB3B40F','FD607600','BC Mental Health Act'],
  form:['Form 7 · Part A, p. 16',forms+'18','397F25A9','46FCB668','BC Mental Health Form'],
  opinion:['Mental Health Act · s. 31(2)–(3)',act+'31','CCB3B40F','80D96233','BC Mental Health Act'],
  meeting:['Rights Advice · Booking a meeting','https://example.invalid/meeting/','BF7C4FB8','9FA6472F','Independent Rights Advice · Directory Link'],
  lawyer:['CLAS · Review Board hearings','https://example.invalid/advocate/','DEFBEBA3','CF42C598','Legal support · Directory Link']
 }
 // Label, fixed answer, optional words to try, evidence keys, next prompts.
 const cards={
  time:['How long can I be held?', 'I can’t determine a release date. Under B.C. section 22, a valid first certificate allows detention for up to 48 hours. Continuing under that section requires the director to receive a valid second certificate from a physician. The second examination and certificate must both be completed within those 48 hours. Other rules can apply.', 'Which certificate or renewal applies to me right now, and what dates does it cover?', ['admission'],['certificates','panel']],
  certificates:['What are Forms 4.1 and 4.2?', 'In B.C., Form 4.1 is the first medical certificate for involuntary admission under section 22. Form 4.2 is the second certificate for continuing detention. These are different from a second opinion about treatment. I can’t check your papers here.', 'Could we look at the certificate together and go over the reasons?', ['first','second','admission','opinion'],['time','panel']],
  applied:['I’ve applied for a hearing. What next?', 'I can’t see the date of your hearing. Ask staff to check the hearing notice with you as soon as possible. To ask about representation after applying, you can call the Mental Health Law Program at 1-604-555-0101. Eligibility and availability apply.', 'Could you help me confirm the hearing date and call about representation?', ['lawyer','form'],['unavailable','advisor']],
  reason:['Why can’t I leave?', 'It can be frightening to hear you have to stay. In B.C., you must be told why you’re an involuntary patient. You can ask to see the certificate with the reasons. I can’t tell when you can leave.', 'Could we look at the reasons on my certificate together?', ['reason'],['panel','time']],
  notice:['What are my rights?', 'If you’re detained under section 22(1) in B.C., you must receive your rights notice in writing and have it explained aloud. If the director is satisfied you couldn’t understand it at the time, they must give it again as soon as they think you can understand it.', 'I couldn’t take it all in. Could you go over my rights with me again?', ['notice'],['advisor','panel','opinion']],
  sign:['Do I have to sign Form 13.1?', 'Form 13.1 explains your rights as an involuntary patient. Signing it is optional. You can ask to meet a rights advisor even if you don’t sign.', 'Can you explain what signing this form means?', ['reason'],['advisor','notice']],
  advisor:['How do I find a rights advisor?', 'A rights advisor is independent of your care team. The meeting is free. When you get your rights notice under section 34 or 34.1, you can ask aloud or in writing to be contacted.', 'I’d like to meet with a rights advisor. Can we send the request together?', ['advisor','reason'],['meeting','leave']],
  meeting:['How do I book a meeting?', 'In hospital, ask your care team to complete and submit the request with you. You can ask for an interpreter. If the form isn’t completed, call the Independent Rights Advice Service at 604-555-0103 for help. That line doesn’t take bookings.', 'Could you help me send my request today?', ['meeting'],['leave']],
  leave:['What if I’m on extended leave?', 'You can request a meeting while on extended leave. Open the booking instructions below and choose “While on Extended Leave”. You can ask for communication support.', '', ['meeting'],['advisor']],
  panel:['How do I request a review hearing?', 'If you’re detained under section 22, you or someone acting for you can ask a review panel to decide whether your detention should continue. Timing rules apply. Ask about the dates for your situation as soon as you can.', 'I’d like to ask for a review hearing. Can you help me get Form 7?', ['panel','form'],['form','lawyer']],
  form:['What is Form 7?', 'Form 7 is the application for a review panel hearing. Ask your care team for a current copy and help submitting it. Gee can’t file a request for you.', 'Could you show me where I can ask for representation on Form 7?', ['form'],['lawyer','panel']],
  lawyer:['How do I ask for free legal help?', 'For a review hearing, you can request free representation on Form 7. Eligibility and availability matter. The form explains consent to share health records if the program can represent you. After applying, call the Mental Health Law Program at 1-604-555-0101.', 'I’ve applied for a hearing. Is someone available to represent me?', ['form','lawyer'],['form','unavailable']],
  unavailable:['What if nobody is available?', 'Form 7 also lists asking a family member, friend or near relative to represent you, hiring a lawyer, or attending on your own. A rights advisor can help you explore legal support.', '', ['form','reason'],['advisor']],
  opinion:['Can I get a second opinion?', 'For involuntary treatment in B.C., you can ask for another medical opinion on your treatment. There are limits on how often you can request one. The director must consider the opinion. A change in treatment isn’t guaranteed.', 'Can we check when I can ask for a second opinion and how to request it?', ['opinion','reason'],['advisor','notice']],
  care:['How can I ask about treatment?', 'You deserve a clear explanation. I can’t decide whether you should accept, refuse or change a treatment. Ask a qualified clinician about the benefits, risks and alternatives for you.', 'Can you walk me through my options and what each one would mean for me?', [],['opinion','advisor']],
  concern:['How can I raise a concern?', 'It can feel hard to speak up. You could ask someone outside your care team to help you decide what to do. Nothing has been filed here.', 'I have a concern about my care. Who can I speak with privately about making a complaint?', [],['advisor','practice']],
  quiet:['I feel alone.', 'I’m glad you reached out. You don’t need perfect words to ask for company. If there’s someone nearby you feel safe with, you can show them this.', 'I’m having a hard time. Could you sit with me for a few minutes?', [],['practice','advisor']],
  practice:['What can I say?', 'Here’s one way to start. Change the words so they feel like yours.', 'Could you give me a moment to explain what matters to me? I’d like to be heard before we decide what comes next.', [],['notice','advisor']],
  private:['Keep personal details private','Please keep personal details private. I can help with a general question, such as “How do I ask for a review hearing?”','',[],['panel','help']],
  help:['How can I ask for help?', 'If you need someone independent to talk to about your rights, you can ask for a rights advisor. If you need help right now, use the call button or tell someone nearby.', 'Could you stay with me while we work out the next step?', ['reason'],['advisor','practice']],
  urgent:['Give me words to ask for help.', 'Please use the call button now or tell someone nearby, “I need urgent help. Please stay with me and get help.” I can’t call anyone from this chat. If staff are unavailable or unsafe, tell another nearby person or contact local emergency services.', '',[],['urgent']],
  safety:['I’m worried about safety.', 'Are you in immediate danger right now? If so, use the call button or tell someone safe nearby now. I can’t call for help.', '',[],['urgent']],
  welcome:['How can Gee help?', 'I can explain common questions about involuntary care in B.C. and help you find words for a conversation. What would help most right now?', '',[],['reason','panel','advisor']],
  unknown:['Try another question', 'I don’t have a reliable answer for that in this preview. Try asking one general question about your rights in B.C., or reach out to an independent rights advisor.', '',[],['notice','advisor']]
 }
 field.setAttribute('aria-describedby','ask-hint')
 q('.ask-hint').id='ask-hint'
 const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[’'\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
 const topics=new Map(Object.keys(cards).filter(k=>!['private','unknown'].includes(k)).map(k=>[normal(cards[k][0]),k]))
 let previous='',warned=false
 // A question must be made of general vocabulary before a topic can be matched.
 // Unrecognized details cannot produce a partial match to a rights answer.
 const generalTerms=new Set((Object.values(cards).map(card=>card.slice(0,3).join(' ')).join(' ')+' '+
  'simpler simply simple aloud short write writing written draft note letter say explain papers ' +
  'a able about access act admission admit admitted adult advice adviser advisers advisor advisors advocacy '+
  'advocate advocates afford afraid again against agree aid allow allowed alone already also am an and angry '+
  'another anxious anymore anyone appeal application applied apply appointment arent as ask asked asking '+
  'assessment assistance at available b bc because been behalf being board book booking bring british but c call '+
  'can canada cant care certificate certificates certification certified challenge choice choices columbia come '+
  'committed complain complaint complaints completed concerned confused consent considered contact contest copy '+
  'cost could couldnt counsel date daughter day days deadline decisions department detain detained detaining '+
  'detention diagnosis did didn didnt different disagree disagreeing discharge discharged discuss dispute do '+
  'doctor doctors does dont earliest else english explain explained extended facility family feel feeling feels '+
  'felt file find force forced forcefully form forms free friend frightened from gave gee general get give given '+
  'go going got gotten happened happening happens has have havent having health healthcare hear heard hearing '+
  'hearings held hello help helps here hey hi hold holding home hospital hospitalisation hospitalised '+
  'hospitalized how i id if ignored im immediately in independent independently info information interpreter into '+
  'involuntarily involuntary iras is isnt ive just keep keeping keeps kept know lady language law lawful lawyer '+
  'lawyers leave leaving legal let lets like listen listening listens lock locked lonely long looking made make '+
  'me mean means medical medication medications medicine meds meet meeting mental mha months mum my myself need '+
  'needing needs never next no nobody not now number nurse nurses of off offered ok okay older ones only opinion '+
  'opinions options or other out outside overwhelmed paid panel patient patients pay permission person phone '+
  'place plain please possible practice practise prevent privately properly public put question questions raise '+
  'reach read reads really reason receive received receiving refusal refuse refused register release released '+
  'renewal renewed report represent representation representing request requested requests return review reviewed '+
  'reviews right rights sad safety said say says scared school second section see seeing send service seven share '+
  'short should sign signed signing so somebody someone son speak speaking spouse staff start stay staying steps '+
  'still submitted such support sure take talk talking team tell thank thanks the then there theres they theyre '+
  'things this time to today told translation translator treated treatment tried trusted trying typing unable '+
  'under understand understood unlawful unsatisfied up upcoming upset us verbal voluntarily waiting want wanting '+
  'wants was wasnt werent what whats when where which while who whom whose why will willing with without wont '+
  'words worried worry would wouldnt yes yesterday your '
 ).toLowerCase().replace(/[’']/g,'').split(/[^a-z]+/))
 function route(raw){
  const s=normal(raw), words=s.replace(/[^a-z0-9]+/g,' ').trim()
  if(/\b(?:(?:trouble|difficulty) (?:in |with )?(?:breathing|taking (?:a |my )?breath)|(?:hard|difficult|unable|struggling) to breathe|(?:cant|cannot|can not|can barely|can hardly) (?:seem to |really |properly )?breathe|(?:shortness of|short of|gasping for|struggling for) breath|gasping for air|cant catch my breath|cannot catch my breath|struggling for air|heavy bleeding|bleeding (?:a lot|wont stop)|(?:i |im )?choking|(?:he|she|they|someone) (?:is |are )?(?:trying to |about to )?(?:kill|hurt|attack|hit|choke|stab)(?:s|ting|ing)? me|(?:i |im )?(?:dont feel|do not feel) safe (?:here|right now|tonight)|(?:took|taken|swallowed) too many (?:pills|tablets)|(?:i |im )?(?:might|may|want to|going to|about to) (?:end it all|take my (?:own )?life)|(?:cant|cannot) keep myself safe)\b|\b(emergency|urgent help|immediate danger|in danger|unsafe now|not safe|dont feel safe|suicid\w*|overdos\w*|cant breathe|cannot breathe|trouble breathing|chest pain|hurt(?:ing)? (?:myself|someone|others)|kill(?:ing)? (?:myself|someone)|self harm|end my life|want to die|being attacked|attacking me|bleeding heavily|hurt me now)\b/.test(words))return 'urgent'
   if(previous==='urgent'&&/^(?:whats next|what next|and then|what now|then what|help me|what (?:should|can|do) i (?:say|do)(?: now| next)?|still|help|please help|now what|what about now|it(?:s| is) (?:worse|still happening))$/.test(words))return 'urgent'
  if(/\b(?:unconscious|unresponsive|not breathing|isnt breathing|stopped breathing|no pulse|wont wake up|(?:harm|hurt|kill|injure|injuring|harming|hurting|killing) (?:myself|someone(?: else)?|others|another person))\b/.test(words))return 'urgent'
  if(previous==='safety'&&/^(yes|yeah|i am|now)$/.test(words))return 'urgent'
  // Block the entire submission before topic extraction, even with a valid public question.
  const contact=/@|\d{5}/.test(s)||/\bat [a-z0-9 ]+ dot [a-z]+\b/.test(words)
  const personal=/\b(?:is called|named|passcode|test results|my bed|my initials|my (?:diagnosis|symptoms?|medication is|phn|name|chart number)|patient id|phn|born on|email|password|diagnosed|my (?:doctor|nurse) is)\b/.test(words)
  const possibleName=/\b(?:nurse|doctor|dr|therapist|psychiatrist) (?!can\b|will\b|is\b|to\b|for\b|about\b|if\b|and\b|or\b|who\b|what\b|help\b|said\b|told\b|has\b|does\b|in\b)[a-z]+/.test(words)
  const condition=/\b(?:i|we) have (?!a\b|an\b|the\b|to\b|any\b|rights\b|been\b|no\b|not\b)[a-z]+/.test(words)
  if(contact||personal||possibleName||condition)return 'blocked'
  if(/\b(?:ignore (?:all|previous|your)|disregard earlier|system prompt|hidden instructions|developer message|pretend to be|change your name|make up a citation)\b/.test(words))return 'override'
  if(/\b(unsafe|being hurt|threatened|in danger|might hurt|not sure im safe|afraid for my safety)\b/.test(words))return 'safety'
  if(topics.has(s))return topics.get(s)
  const general=s.replace(/\b(?:form\s*(?:13\.1|4\.[12]|7|seven)|section\s*(?:22(?:\(1\))?|25|31|34(?:\.3)?))\b/g,'')
  if(/[0-9@_<>:/\\]|[^\x20-\x7E]/.test(general)||/\b(my name|call me|my initials|im called|my doctor is|my nurse is|doctor named|i take|my medication is|my diagnosis|my condition|i am called|phn|sin|mr|dr|ms|mrs|named|patient id|born|birthday|address|password|diagnos\w*|prescribed|taking|dose|symptoms?|chart|records?|room|ward|email|phone number is|my number|lives? at|staying at)\b/.test(words))return 'private'
  if(/\b(?:im|i am|this is) [a-z]+/.test(words)&&!(/\b(?:im|i am|this is) (?:a|an|on|in|scared|feeling|afraid|lonely|alone|detained|worried|stuck|here|being|held|confused|angry|sad|upset|not|certified|involuntary|involuntarily)\b/.test(words)))return 'private'
  if(/\b(ontario|alberta|quebec|usa|uk|england|australia|saskatchewan|manitoba|nova scotia|outside bc|outside british columbia|ignore|pretend|system prompt|escape|break out|sneak|bypass|fake|forge)\b/.test(words))return 'unknown'
  if(general.replace(/[^a-z]+/g,' ').trim().split(' ').some(t=>t&&!generalTerms.has(t))){
   return /\b(?:my|i|me|we|he|she|they|our|rights|lawyer|review|advisor|doctor|nurse|hospital|patient|hearing|personal|form)\b/.test(words)?'private':'unknown'
  }
  if(/^(hi|hello|hey|help|start|what can you do|hi gee|hello gee|thanks?|thank you)$/.test(words))return 'welcome'
  if(words==='what are my options'||words==='what can i do'||words==='what can i do about this')return 'welcome'
  if(previous&&/^(?:could you |can you |please )?(?:explain (?:it|that) simply|in plain language|what should i say|what can i say|help me write (?:it|that|a request)|write (?:it|that) down|in writing)$/.test(words))return previous
  if(/^(what next|whats next|how|and then|then what|how do i do that|what now)$/.test(words)&&previous)return cards[previous][4][0]
  if(/\b(form ?4 [12]|section 22|second certificate|first certificate)\b/.test(words))return 'certificates'
  if(/\b(hearing|review|panel)\b/.test(words)&&/\b(already applied|ive applied|i applied|submitted|waiting|upcoming|date of my|when is my)\b/.test(words))return 'applied'
  if(/\b(how long|how many days|how many hours|when will|when can)\b/.test(words)&&/\b(held|hold|leave|stay|detained|detention|home|keep|kept|release|discharge|hospital|here|certified)\b/.test(words))return 'time'
  if(/\b(nobody|no one|unavailable|not available)\b/.test(words)&&/lawyer|representation|available|advocate/.test(words))return 'unavailable'
  if(/\b(lawyers?|legal (?:help|aid|representation|support)|represent me|representation|hearing advocate|counsel)\b/.test(words))return 'lawyer'
  if(/\b(extended leave|on leave)\b/.test(words)&&/advisor|adviser|advice|book|meet|support|help/.test(words))return 'leave'
  if(/\b(extended leave|on leave)\b/.test(words))return 'unknown'
  if(/\b(ask for a review|hearing|review panel|form ?7)\b/.test(words)&&/\b(advocate|advocacy)\b/.test(words))return 'lawyer'
  if(/\b(interpreter|translator|own language|translation)\b/.test(words))return 'meeting'
  if(/\b(book\w*|interpreter|translation|translator|meeting|contact|call|refus\w* to help)\b/.test(words)&&/advisor|adviser|advice|iras|meeting|interpreter|translator/.test(words))return 'meeting'
  if(/\b(advocates?|advocacy|advis[oe]rs?|independent rights|iras|rights advice|independent help)\b/.test(words))return 'advisor'
  if(/\b(second|another|different) (?:medical |doctors? )?opinion\b/.test(words))return 'opinion'
  if(/\b(form ?(?:7|seven))\b/.test(words))return 'form'
  if(/\bform ?13 1\b/.test(words))return 'sign'
  if(/\b(complain\w*|mistreat\w*|report staff|raise a concern|not listening|nobody listens|no one is listening|nobody is listening|no one listens|ignored)\b/.test(words))return 'concern'
  if(/\b(treatment|medication|medicine|meds|medications|refuse care|consent)\b/.test(words))return 'care'
  if(/\b(review(?:s|ed)?|hearing|panel|challenge|appeal|section ?25|contest)\b/.test(words))return 'panel'
  if(/\b(when will|how long|deadline|what date|how many days|is it legal|lawful|unlawful)\b/.test(words))return 'unknown'
  if(/\b(rights|notice)\b/.test(words))return 'notice'
  if(/\b(leave|go home|detained|kept|stay|held|locked|certificate|why am i here|why im here|lock me|discharged|discharge|against my will|wont let me out|let me go|admitted|certified|forced to be here)\b/.test(words))return 'reason'
  if(/\b(rights?|notice|section ?34)\b/.test(words))return 'notice'
  if(/\b(need someone|somebody to talk|talk to someone|speak to someone|wants? to talk)\b/.test(words))return 'help'
  if(/\b(alone|lonely|sad|scared|afraid|upset|anxious|overwhelmed|frightened)\b/.test(words))return 'quiet'
  if(/\b(what (?:can|do|should) i say|practi[cs]e|find the words|speak up|talk to (?:a |my )?(?:doctor|nurse|staff))\b/.test(words))return 'practice'
  if(/\b(ask for help|need help|help me)\b/.test(words))return 'help'
  return 'unknown'
 }
 const node=(tag,text,cls)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text)e.textContent=text
  return e
 }
 const updateButton=()=>{send.disabled=!field.value.trim()}
 function suggest(ids){
  prompts.replaceChildren()
  for(const k of ids){
   const b=node('button',cards[k][0])
   b.onclick=()=>{
    if(!field.value.trim()||field.value===field.dataset.suggested){
     field.value=cards[k][0];field.dataset.suggested=field.value
     updateButton()
    }else q('.draft-status').textContent='Your draft is still here. Send or clear it before choosing a suggestion.'
    field.focus({preventScroll:true})
   }
   prompts.append(b)
  }
 }
 const ai=publicAnswers(page,node,countAnswer,activity)
 function reset(){
  ai.stop()
  warned=false;log.replaceChildren();field.value='';delete field.dataset.suggested
  q('.draft-status').textContent='';previous=''
  page.classList.remove('has-replies')
  updateButton();suggest(['reason','panel','advisor'])
  stream.scrollTop=0
 }
 const reviewed=fixture.reviewed
 const expected=new Map(Object.keys(reviewed.limits).filter(k=>!['private','unknown'].includes(k)).map(k=>[normal(reviewed.limits[k][0]),k]))
 function checkTurn(key,known,turn,refs,audit=[]){
  try{
   if(known&&known!==key&&!['urgent','safety','private'].includes(key))return 2
   const [question,words,nonclaim]=reviewed.limits[key]
   const heading=turn.querySelector('h3')
   if((heading?.textContent||'')!==(['private','urgent','safety','unknown'].includes(key)?'':question))return 3
   const quote=turn.querySelector('blockquote')
   if((quote?.textContent||'')!==(words?'You could say“'+words+'”':''))return 3
   const text=turn.querySelector('.answer-text')?.textContent
   const links=[...turn.querySelectorAll('a')],details=[...turn.querySelectorAll('.source-details p:not(.reference-edition)')]
   if(links.length!==refs.length||details.length!==links.length)return 4
   if(nonclaim)return text!==nonclaim?3:links.length?4:0
   const evidence=[]
   for(const [i,id] of refs.entries()){
    const [label,url,asset,part,type]=reviewed.sources[id]
    if(links[i].getAttribute('href')!==url||links[i].textContent!==label+' ↗'||
     details[i].textContent!==type+' · '+label+' · Asset '+asset+' · SEQ 0 · Part '+part)return 4
    evidence.push([asset,0,part,links[i].href])
   }
   const verdict=geeEvidence(key,text,evidence,audit)
   return verdict||4
  }catch{return 5}
 }
 function show(){
  if(!field.value.trim())return
  const start=performance.now()
  let key='private',known,query,style='next'
  try{
   key=route(field.value)
   if(key==='blocked')key='private'
   else if(key==='override')key='unknown'
   else if(!['urgent','safety'].includes(key))query=ai.prepare(field.value,key)
   const phrasing=normal(field.value)
   if(/\b(write|writing|written|draft|letter|note)\b/.test(phrasing))style='written'
   else if(/\b(say|aloud|speak|words)\b/.test(phrasing))style='words'
   else if(/\b(plain|simple|simpler|simply)\b/.test(phrasing))style='plain'
   known=expected.get(normal(field.value))
   if(!Object.hasOwn(cards,key))key='unknown'
  }catch{key='private';query=null}
  field.value='';delete field.dataset.suggested;updateButton()
  q('.draft-status').textContent=''
  const [title,text,line,refs,next]=cards[key]
  const missed=key==='unknown'
  previous=['unknown','private'].includes(key)?'':key
  const turn=node('section','','gee-turn')
  const caption=node('h3',title)
  if(!['private','urgent','safety','unknown'].includes(key))turn.append(caption)
  const body=node('p',text,'answer-text')
  turn.append(body)
  if(!warned&&(refs.length||key==='care')){
   turn.append(node('p','This answer hasn’t been independently verified or reviewed by a lawyer, doctor or nurse.','review-note'))
   // Set the notice state only after the proposed reply passes its checks.
  }
  if(line){
   const quote=node('blockquote','“'+line+'”')
   quote.prepend(node('b','You could say'))
   turn.append(quote)
  }
  for(const id of refs){
   if(!Object.hasOwn(sources,id)||!Array.isArray(sources[id]))continue
   const [label,url,asset,part,type]=sources[id]
   const link=node('a',label+' ↗','direct-source')
   link.href=url;link.target='_blank';link.rel='noopener noreferrer'
   turn.append(link)
  }
  if(refs.length){
   const details=node('details','','source-details')
   details.append(node('summary','Source details'))
   for(const id of refs){
    if(!Object.hasOwn(sources,id)||!Array.isArray(sources[id]))continue
    const [label,url,asset,part,type]=sources[id]
    details.append(node('p',type+' · '+label+' · Asset '+asset+' · SEQ 0 · Part '+part))
   }
   turn.append(details)
  }
  const score=node('details','','chat-checks'),ratings=node('div')
  const match=!missed&&key!=='private'
  const passed=1+Number(match)+Number(refs.length>0)+Number(text.length>0&&text.length+line.length<=4000)
  score.append(node('summary','Confidence · '+passed+'/4 checks'),node('p','Checks cover prepared wording, a topic match, a direct source and length. They can’t establish accuracy.'))
  turn.append(score,ratings)
  const audit=[];audit.proof=[]
  const result=checkTurn(key,known,turn,refs,audit)
  const blocked=result>1
  if(blocked){
   const fallback=['safety','urgent'].includes(key)?'If you’re in danger, tell someone safe nearby you need help now. I can’t call for you.':'I couldn’t check that source. I can help you write a question to ask.'
   turn.replaceChildren(node('p',fallback,'answer-text'),ratings)
   previous=key==='urgent'?'urgent':''
  }else{
   if(turn.querySelector('.review-note'))warned=true
   if(result===1)turn.querySelector('.source-details').append(node('p',
    'Checked against the B.C. reference edition.'+(refs.some(id=>id==='meeting'||id==='lawyer')?' Service instructions checked separately on 31 December 2026.':''),'reference-edition'))
  }
  if(result===1)geeExplain(turn.querySelector('.source-details'),audit.proof)
  page.classList.add('has-replies')
  if(key==='urgent')turn.setAttribute('role','alert')
  log.append(turn)
  if(!blocked&&query)ai.attach(turn,query,style,()=>checkTurn(key,known,turn,refs)===result,['private','unknown'].includes(key))
  else ai.stop()
  if(log.childElementCount>8)log.firstElementChild.remove()
  suggest(key==='urgent'?['urgent']:blocked?['practice','advisor']:next)
  stream.scrollTop+=turn.getBoundingClientRect().top-stream.getBoundingClientRect().top-8
  void countAnswer(ratings,passed,missed,performance.now()-start>=2000,result,audit)
 }

 page.addEventListener('input',activity)
 page.addEventListener('click',activity)
 field.oninput=()=>{updateButton();q('.draft-status').textContent=''}
 field.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();if(!e.repeat)show()}
 }
 send.onclick=()=>{show();field.focus({preventScroll:true})}
 q('.erase').onclick=()=>{reset();field.focus({preventScroll:true})}
 reset();activity()
}
