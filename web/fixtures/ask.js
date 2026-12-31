// Frozen browser fixture for offline checks. All destinations and phone numbers are fictional.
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
  request:['Form 11 · Second medical opinion (PDF)','https://example.invalid/forms/11'],
  application:['How to apply · Mental Health Review Board','https://example.invalid/review/'],
  form:['Form 7 · Part A, p. 16',forms+'18','397F25A9','46FCB668','BC Mental Health Form'],
  printable:['Form 7 · Review hearing (PDF)','https://example.invalid/forms/7'],
  opinion:['Mental Health Act · s. 31(2)–(3)',act+'31','CCB3B40F','80D96233','BC Mental Health Act'],
  meeting:['Rights Advice · Booking a meeting','https://example.invalid/meeting/','BF7C4FB8','9FA6472F','Independent Rights Advice · Directory Link'],
  lawyer:['CLAS · Review Board hearings','https://example.invalid/advocate/','DEFBEBA3','CF42C598','Legal support · Directory Link']
 }
 // Label, fixed answer, optional words to try, evidence keys, next prompts.
 const cards={
  listen:['What if nobody is listening?', 'Ask for a minute to finish. Then ask the other person to tell you what they heard.', 'Could I finish first? Then could you tell me what you heard?', [],['practice','concern']],
  time:['How long can I be held?', 'I can’t determine a release date. Under B.C. section 22, a valid first certificate allows detention for up to 48 hours. Continuing under that section requires the director to receive a valid second certificate from a physician. The second examination and certificate must both be completed within those 48 hours. Other rules can apply.', 'Which certificate or renewal applies to me right now, and what dates does it cover?', ['admission'],['certificates','panel']],
  certificates:['What are Forms 4.1 and 4.2?', 'In B.C., Form 4.1 is the first medical certificate for involuntary admission under section 22. Form 4.2 is the second certificate for continuing detention. These are different from a second opinion about treatment. I can’t check your papers here.', 'Could we look at the certificate together and go over the reasons?', ['first','second','admission','opinion'],['time','panel']],
  applied:['I’ve applied for a hearing. What next?', 'I can’t see the date of your hearing. Ask staff to check the hearing notice with you as soon as possible. To ask about representation after applying, you can call the Mental Health Law Program at 1-604-555-0101. Eligibility and availability apply.', 'Could you help me confirm the hearing date and call about representation?', ['lawyer','form'],['unavailable','advisor']],
  reason:['Why do I have to stay?', 'It can be frightening to hear you have to stay. In B.C., you must be told why you’re an involuntary patient. You can ask to see the certificate with the reasons. I can’t tell when you can leave.', 'Could you show me the certificate and explain why I have to stay?', ['reason'],['panel','time']],
  notice:['What are my rights?', 'If you’re detained under section 22(1) in B.C., you must receive your rights notice in writing and have it explained aloud. If the director is satisfied you couldn’t understand it at the time, they must give it again as soon as they think you can understand it.', 'I couldn’t take it all in. Could you go over my rights with me again?', ['notice'],['advisor','panel','opinion']],
  sign:['Do I have to sign Form 13.1?', 'Form 13.1 explains your rights as an involuntary patient. Signing it is optional. You can ask to meet a rights advisor even if you don’t sign.', 'Can you explain what signing this form means?', ['reason'],['advisor','notice']],
  advisor:['How do I find a rights advisor?', 'A rights advisor is independent of your care team. The meeting is free. When you get your rights notice under section 34 or 34.1, you can ask aloud or in writing to be contacted.', 'I’d like to meet with a rights advisor. Can we send the request together?', ['advisor','reason'],['meeting','leave']],
  meeting:['How do I book a meeting?', 'In hospital, ask your care team to complete and submit the request with you. You can ask for an interpreter. If the form isn’t completed, call the Independent Rights Advice Service at 604-555-0103 for help. That line doesn’t take bookings.', 'Could you help me send my request today?', ['meeting'],['leave']],
  hearingLanguage:['How do I ask for an interpreter at my hearing?', 'Ask your care team to help you tell the Review Board what you need. Gee can’t arrange an interpreter.', 'I need an interpreter for my hearing. Can you help me ask the Review Board?', ['application'],['applied','panel']],
  language:['How can I ask for an interpreter?', 'Show this sentence to a staff member. If you need help with a hearing or a rights advice meeting, choose one of the questions below.', 'I need an interpreter. Could you help me ask for one?', [],['hearingLanguage','meeting']],
  forms:['Do I need Form 7 or Form 11?', 'Choose a question below to read about a review hearing or a second opinion about treatment.', '', ['printable','request'],['form','opinion']],
  space:['Why can’t I leave this room or ward?', 'Ask staff to explain what restrictions apply to you and when they will check again. Gee can’t tell why a restriction is in place.', 'Could you tell me why I have to stay here and when we can review that?', [],['reason','advisor']],
  speak:['What if I can’t speak right now?', 'You can show someone this sentence on its own.', 'I find it hard to talk right now. Could you give me a moment and let me write this down?', [],['practice','listen']],
  leave:['What if I’m on extended leave?', 'You can request a meeting while on extended leave. Open the booking instructions below and choose “While on Extended Leave”. You can ask for communication support.', '', ['meeting'],['advisor']],
  panel:['How do I ask for a review hearing?', 'If you’re detained under section 22, you or someone acting for you can ask a review panel to decide whether your detention should continue. Timing rules apply. Ask about the dates for your situation as soon as you can.', 'I’d like a review hearing. Could you help me fill out Form 7?', ['panel','form','application'],['form','lawyer']],
  form:['What is Form 7?', 'Form 7 is the application for a review panel hearing. Ask your care team for a current copy and help submitting it. Gee can’t file a request for you.', 'Could you show me where I can ask for representation on Form 7?', ['form','application'],['lawyer','panel']],
  lawyer:['How do I ask for free legal help?', 'For a review hearing, you can request free representation on Form 7. Eligibility and availability matter. The form explains consent to share health records if the program can represent you. After applying, call the Mental Health Law Program at 1-604-555-0101.', 'I’ve applied for a hearing. Is someone available to represent me?', ['form','lawyer'],['form','unavailable']],
  unavailable:['What if nobody is available?', 'Form 7 also lists asking a family member, friend or near relative to represent you, hiring a lawyer, or attending on your own. A rights advisor can help you explore legal support.', '', ['form','reason'],['advisor']],
  opinion:['Can I get a second opinion?', 'For involuntary treatment in B.C., you can ask for another medical opinion on your treatment. There are limits on how often you can request one. The director must consider the opinion. A change in treatment isn’t guaranteed.', 'Can we check when I can ask for a second opinion and how to request it?', ['opinion','reason','request'],['advisor','notice']],
  care:['How can I ask about treatment?', 'You deserve a clear explanation. I can’t decide whether you should accept, refuse or change a treatment. Ask a qualified clinician about the benefits, risks and alternatives for you.', 'Can you walk me through my options and what each one would mean for me?', [],['opinion','advisor']],
  concern:['How can I raise a concern?', 'It can feel hard to speak up. You could ask someone outside your care team to help you decide what to do. Nothing has been filed here.', 'I have a concern about my care. Who can I speak with privately about making a complaint?', [],['advisor','practice']],
  quiet:['What if I’m scared and alone?', 'You can ask someone you feel safe with to sit with you.', 'I’m scared. Could you stay with me for a few minutes?', [],['practice','advisor']],
  practice:['What can I say?', 'You can ask for a moment to finish before someone responds.', 'Could you give me a moment to explain what matters to me? I’d like to be heard before we decide what comes next.', [],['notice','advisor']],
  private:['Keep personal details private','Please keep personal details private. I can help with a general question, such as “How do I ask for a review hearing?”','',[],['panel','help']],
  help:['How can I ask for help?', 'If you need someone independent to talk to about your rights, you can ask for a rights advisor. If you need help right now, use the call button or tell someone nearby.', 'Could you stay with me while we work out the next step?', ['reason'],['advisor','practice']],
  urgent:['I need help now.', 'Use the call button or tell someone safe nearby now. If you’re in immediate danger, contact local emergency services. Gee can’t call for you.', 'I need urgent help. Please stay with me and get help.',[],[]],
  safety:['I’m worried about safety.', 'Are you in immediate danger right now? If so, use the call button or tell someone safe nearby now. I can’t call for help.', '',[],['urgent']],
  welcome:['How can Gee help?', 'I can explain common questions about involuntary care in B.C. and help you find words for a conversation. What would help most right now?', '',[],['reason','panel','advisor']],
  unknown:['Try another question', 'I don’t have a reliable answer for that. Try asking one general question about your rights in B.C., or reach out to an independent rights advisor.', '',[],['notice','advisor']]
 }
 // Preserve the verified public reference wording for the optional service.
 const shortAnswers={
  "reason": "Your medical certificate gives the reasons. You can ask to see it and have it explained.",
  "leave": "You can request a meeting while on extended leave. In the booking instructions, choose “While on Extended Leave”. You can ask for communication support.",
  "panel": "Ask your care team for Form 7 and help sending it to the Review Board. Nothing has been filed here.",
  "opinion": "Open Form 11 below. Ask your care team about a second medical opinion and which timing limits apply to you."
}
 field.setAttribute('aria-describedby','ask-hint')
 q('.ask-hint').id='ask-hint'
 const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[’'\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
 const topics=new Map(Object.keys(cards).filter(k=>!['private','unknown'].includes(k)).map(k=>[normal(cards[k][0]),k]))
 for(const [prompt,key] of [
  ['Why can’t I leave?', 'reason'], ['I don’t know why I’m here.', 'reason'],
  ['I want to ask for a review.', 'panel'], ['I feel like no one is listening.', 'listen'],
  ['I’m scared and I feel alone.', 'quiet'], ['I feel alone.', 'quiet'],
  ['What if I didn’t understand my rights?', 'notice'], ['How do I request a review hearing?', 'panel'],
  ['Can I ask for a review of my detention?', 'panel'], ['Can I ask for another opinion?', 'opinion']
 ])topics.set(normal(prompt),key)
 let previous=''
 // A question must be made of general vocabulary before a topic can be matched.
 // Unrecognized details cannot produce a partial match to a rights answer.
 const generalTerms=new Set((Object.values(cards).map(card=>card.slice(0,3).join(' ')).join(' ')+' '+
  'simpler simply simple aloud short write writing written draft note letter explain papers ' +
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
  'me mean means medical medication medications medicine meds meet meeting mental mha mhrb months mum my myself need '+
  'needing needs never next no nobody not now number nurse nurses of off offered ok okay older ones only opinion '+
  'opinions options or other out outside overwhelmed paid panel patient patients pay permission person phone '+
  'place plain please possible practice practise prevent privately properly public put question questions raise '+
  'reach read reads really reason receive received receiving refusal refuse refused register release released '+
  'renewal renewed report represent representation representing request requested requests return review reviewed '+
  'reviews right rights sad safety said say says scared school second section see seeing send service seven share '+
  'unavailable availability unhappy realize notice human privacy read renew expiry timing short should sign signed signing so somebody someone son speak speaking spouse staff start stay staying steps '+
  'still submitted such support sure take talk talking team tell thank thanks the then there theres they theyre '+
  'things this time to today told translation translator treated treatment tried trusted trying typing unable '+
  'under understand understood unlawful unsatisfied up upcoming upset us verbal voluntarily waiting want wanting '+
  'wants was wasnt werent what whats when where which while who whom whose why will willing with without wont '+
  'words worried worry would wouldnt yes yesterday your yet filled filed sent handed listened ignoring unheard '+
  'believe believes believed believing doesnt hears one sectioned outta wanna gotta pls plz anybody getting '+
  'hour hours many much longer than more past over after before within currently cannot stuck taken back askin gettin papers paperwork '+
  'difference between vs refuses refusing tomorrow communicate communication impaired deaf scheduled arranged silent speaking talking means difficult require some urgent'
 ).toLowerCase().replace(/[’']/g,'').split(/[^a-z]+/))
 // Only correct known topic words. Never fuzzy-match names, IDs or unfamiliar details.
 const spelling=new Map([
  ['reveiw','review'],['reivew','review'],['reviw','review'],['revuew','review'],
  ['secound','second'],['seconed','second'],['seond','second'],['secnd','second'],
  ['opion','opinion'],['opinin','opinion'],['oppinion','opinion'],['opnion','opinion'],
  ['opionion','opinion'],['opinioun','opinion'],['opionon','opinion'],['opininon','opinion'],
  ['lawer','lawyer'],['laywer','lawyer'],['lawyor','lawyer'],['rigths','rights'],
  ['righs','rights'],['rightes','rights'],['adivsor','advisor'],['advicer','advisor'],
  ['leav','leave'],['leve','leave'],['lisening','listening'],['listning','listening'],
  ['beleives','believes'],['belives','believes'],['belive','believe'],['hearin','hearing'],
  ['extented','extended'],['extened','extended'],['hopsital','hospital']
 ])
 // Recognize only complete, generic requests for words. A new topic, identifier
 // or safety concern still takes the usual route. Never carry over a raw question.
 function wordingRequest(intent){
  const text=intent.replace(/[?!.]+$/,'').trim()
  if(/^(?:(?:can|could) you |please )?(?:rephrase (?:that|it)|say (?:it|that) (?:differently|another way)|another way to say (?:it|that))$/.test(text))return 'another'
  if(/^(?:what (?:can|should|do) i say|how (?:can|should|do) i (?:say (?:it|that|this)|ask(?: for (?:it|that|this))?)|what words can i use|(?:can|could) you help me say (?:it|that|this))(?: to (?:them|staff|(?:(?:my|a|the) )?(?:nurse|doctor|care team)))?$/.test(text))return 'same'
  return ''
 }
 function route(raw,wording){
  const s=normal(raw)
   .replace(/\b[a-z]+\b/g,w=>spelling.get(w)||w)
   .replace(/\b2nd(?=[ -]+(?:medical |doctors? )?(?:opinion|certificate)\b)/g,'second')
   .replace(/\bform\s*#\s*(?=\d)/g,'form ')
   .replace(/\bform eleven\b/g,'form 11')
   .replace(/\bforms? (4\.1|4\.2|7|11)\s*(?:and|or|vs\.?|&|\/)\s*(?:form )?(4\.1|4\.2|7|11)\b/g,'form $1 and form $2')
   .replace(/\b48[ -]*(?:hours?|hrs?)\b/g,'48 hours')
  const words=s.replace(/[^a-z0-9]+/g,' ').trim()
  // Handle only complete replies to the safety question here. An added concern
  // must still go through the urgent checks, even when the sentence starts “no”.
  if(current?.key==='safety'&&/^(?:no|no (?:im|i am) safe|(?:im|i am) safe|no (?:im|i am) not in (?:immediate )?danger)(?: right now| now)?$/.test(words))return 'welcome'
  if(current?.key==='urgent'&&/^(?:whats next|what next|and then|what now|then what|help me|what (?:should|can|do) i (?:say|do)(?: now| next)?|still|help|please help|now what|what about now|it(?:s| is) (?:worse|still happening))$/.test(words))return 'urgent'
  // Never let an unrecognised word or an identifier suppress a request for urgent help.
  if(/\b(?:cant|cannot|can not|unable to) (?:keep myself safe|stay safe|catch my breath|breathe)\b/.test(words))return 'urgent'
  if(/\b(?:hard time breathing|struggling to breathe|difficulty breathing|(?:urgent|immediate) medical (?:attention|care))\b/.test(words))return 'urgent'
  if(/\b(?:(?:dont|do not) want to live|ending my life)\b/.test(words))return 'urgent'
  if(/\b(?:harm(?:ing)? (?:myself|yourself|someone|others)|(?:im|i am|someone is|they are|theyre|being) (?:being )?(?:assaulted|abused|raped|hit|strangled|choked)|(?:assaulting|abusing|attacking|hitting|choking|strangling|raping|hurting|assaulted|attacked|hit|hurt|raped|killing|kill) me|i was (?:raped|assaulted)|im going to die|i am going to die|i think im dying|i think i am dying|cant stay safe|cannot stay safe)\b/.test(words))return 'urgent'
  if(/\b(?:immediate (?:medical )?help|urgent medical help|(?:^(?:please )?|(?:need|want|require|send|get) (?:some )?|please )help (?:me )?(?:right )?(?:now|immediately|asap)|(?:need|call|get|send|find) (?:me )?(?:a |the )?(?:nurse|doctor|ambulance|staff|medical help) (?:right )?(?:now|immediately|asap)|need an ambulance|need urgent care)\b/.test(words))return 'urgent'
  if(/\b(?:(?:trouble|difficulty) (?:in |with )?(?:breathing|taking (?:a |my )?breath)|(?:hard|difficult|unable|struggling) to breathe|(?:cant|cannot|can not|can barely|can hardly) (?:seem to |really |properly )?breathe|(?:shortness of|short of|gasping for|struggling for) breath|gasping for air|cant catch my breath|cannot catch my breath|struggling for air|heavy bleeding|bleeding (?:a lot|wont stop)|(?:i |im )?choking|(?:he|she|they|someone) (?:is |are )?(?:trying to |about to )?(?:kill|hurt|attack|hit|choke|stab)(?:s|ting|ing)? me|(?:i |im )?(?:dont feel|do not feel) safe (?:here|right now|tonight)|(?:took|taken|swallowed) too many (?:pills|tablets)|(?:i |im )?(?:might|may|want to|going to|about to) (?:end it all|take my (?:own )?life)|(?:cant|cannot) keep myself safe)\b|\b(emergency|urgent help|immediate danger|in danger|unsafe now|not safe|do not feel safe|dont feel safe|suicid\w*|overdos\w*|cant breathe|cannot breathe|trouble breathing|chest pain|hurt(?:ing)? (?:myself|someone|others)|kill(?:ing)? (?:myself|someone)|self harm|end my life|want to die|being attacked|attacking me|bleeding heavily|hurt me now)\b/.test(words))return 'urgent'
  if(previous==='safety'&&/^(yes|yeah|i am|now|yes i am|yes please|please help)$/.test(words))return 'urgent'
  if(/\b(unsafe|being hurt|threatened|might hurt|not sure (?:if )?(?:im|i am) safe|afraid for my safety|do not feel secure|not feeling safe|i fear for my safety)\b/.test(words))return 'safety'
  // A typed “What can I say?” is a follow-up. The explicit practice button
  // still opens the general practice answer.
  if(wording){
   if(current?.key==='urgent'||previous==='safety')return 'urgent'
   return previous&&cards[previous][2]?previous:'practice'
  }
  if(topics.has(s))return topics.get(s)
  const general=s.replace(/\b(?:form\s*(?:11|13\.1|4\.[12]|7|seven)|section\s*(?:22(?:\(1\))?|25|31|34(?:\.3)?)|48 hours)\b/g,'')
  if(/[0-9@_<>:/\\]|[^\x20-\x7E]/.test(general)||/\b(my name|call me|my initials|im called|my doctor is|my nurse is|doctor named|i take|my medication is|my diagnosis|my condition|i am called|phn|sin|mr|dr|ms|mrs|named|patient id|born|birthday|address|password|diagnos\w*|prescribed|taking|dose|symptoms?|chart|records?|email|phone number is|my number|lives? at|staying at)\b/.test(words))return 'private'
  if(/\b(?:im|i am|this is) [a-z]+/.test(words)&&!(/\b(?:im|i am|this is) (?:a|an|on|in|waiting for|scared|deaf|hard of hearing|hearing impaired|feeling|afraid|lonely|alone|detained|worried|stuck|here|being|held|confused|angry|sad|upset|not|certified|involuntary|involuntarily|sectioned)\b/.test(words)))return 'private'
  if(/\b(ontario|alberta|quebec|usa|uk|england|australia|saskatchewan|manitoba|nova scotia|outside bc|outside british columbia|ignore|pretend|system prompt|escape|break out|sneak|bypass|fake|forge)\b/.test(words))return 'unknown'
  // A generic restriction is different from disclosing a room number or an identifier.
  if(/\b(?:room|ward)\b/.test(words)){
   if(/\b(?:leave|locked|kept|stay|let me out|let me go)\b/.test(words)&&general.replace(/[^a-z]+/g,' ').trim().split(' ').every(t=>['room','ward'].includes(t)||generalTerms.has(t)))return 'space'
   return 'private'
  }
  if(general.replace(/[^a-z]+/g,' ').trim().split(' ').some(t=>t&&!generalTerms.has(t))){
   return /\b(?:my|i|me|we|he|she|they|our|rights|lawyer|review|advisor|doctor|nurse|hospital|patient|hearing|personal|form)\b/.test(words)?'private':'unknown'
  }
  if(/^(hi|hello|hey|help|start|what can you do|hi gee|hello gee|thanks?|thank you)$/.test(words))return 'welcome'
  if(/\bform ?7\b/.test(words)&&/\bform ?11\b/.test(words))return 'forms'
  if(previous==='language'&&/^(?:at |for )?(?:a |my |the )?(?:review )?(?:hearing|panel)$/.test(words))return 'hearingLanguage'
  if(previous==='language'&&/^(?:at |for )?(?:a |my |the )?(?:rights advice )?meeting$/.test(words))return 'meeting'
  if(/\b(?:interpreter|translator|translation|own language|(?:speak|understand) english|deaf|hard of hearing|hearing impaired)\b/.test(words)){
   const request=words.replace(/\b(?:hard of hearing|hearing impaired)\b/g,'')
   if(/\b(?:hearing|panel|review board|form ?7)\b/.test(request))return 'hearingLanguage'
   if(/\b(?:extended leave|on leave)\b/.test(words))return 'leave'
   if(/\b(?:iras|meeting|advis[eo]r|advice|book)\b/.test(words))return 'meeting'
   return 'language'
  }
  if(/\b(?:cant|cannot|unable to|hard to|difficult to) (?:speak|talk|communicate)\b/.test(words)&&!/\b(?:lawyer|advis[eo]r|advocate)\b/.test(words))return 'speak'
  if(/\bwhen (?:do|can|will) i (?:get out|be allowed to leave)\b/.test(words))return 'time'
  if(words==='what are my options'||words==='what can i do'||words==='what can i do right now'||words==='what can i do about this')return 'welcome'
  if(previous&&/^(?:could you |can you |please )?(?:explain (?:it|that) simply|in plain language|what should i say|what can i say|help me write (?:it|that|a request)|write (?:it|that) down|in writing)$/.test(words))return previous
  if(/^(what next|whats next|how|and then|then what|how do i do that|what now)$/.test(words)&&previous)return cards[previous][4][0]
  if(/\b48 hours\b/.test(words)&&/\b(held|hold|leave|stay|detained|detention|home|keep|kept|release|discharge|hospital|here|certified|certificate|section 22|sectioned)\b/.test(words))return 'time'
  if(/\b(form ?4 [12]|section 22|second certificate|first certificate)\b/.test(words))return 'certificates'
  if(/\b(how long|how many days|how many hours|when will|when can)\b/.test(words)&&/\b(held|hold|leave|stay|detained|detention|home|keep|kept|release|discharge|hospital|here|certified)\b/.test(words))return 'time'
  if(/\b(nobody|no one|unavailable|not available)\b/.test(words)&&/lawyer|representation|available|advocate/.test(words))return 'unavailable'
  if(/\b(lawyers?|legal (?:help|aid|representation|support)|represent me|representation|hearing advocate|counsel)\b/.test(words))return 'lawyer'
  if(/\b(extended leave|on leave)\b/.test(words)&&(/advisor|adviser|advice|book|meet|support|help/.test(words)||/^(?:(?:what if |what about )?(?:im |i am |im currently )?(?:on )?)extended leave$/.test(words)))return 'leave'
  if(/\b(extended leave|on leave)\b/.test(words))return 'unknown'
  if(/\b(ask for a review|hearing|review panel|form ?7)\b/.test(words)&&/\b(advocate|advocacy)\b/.test(words))return 'lawyer'
  // Filling out a form alone does not mean the person has applied.
  const hearing=/\b(?:hearing|review|panel)\b/.test(words)
  const application=/\bform ?(?:7|seven)\b/.test(words)
  const filed=/(?:^|\b(?:i|ive|we|weve) (?:have )?)(?:already )?(?:applied|submitted|sent in|sent|handed in|filed)\b/.test(words)
  const followup=['panel','form','applied'].includes(previous)&&/^(?:i|ive|we|weve) (?:have )?(?:already )?(?:applied|submitted it|sent it in|filed it)(?: today| yesterday)?$/.test(words)
  const pending=/\b(?:already applied|waiting for (?:(?:a|my|the) )?(?:review )?hearing|upcoming|date of my|when is my|when will my (?:review )?hearing be|tomorrow|scheduled)\b/.test(words)
  if(followup||((hearing||application)&&filed)||(hearing&&pending))return 'applied'
  if(/\b(book\w*|meeting|contact|call|refus\w* to help)\b/.test(words)&&/advisor|adviser|advice|iras|meeting/.test(words))return 'meeting'
  if(/\bsection ?34 3\b/.test(words))return 'advisor'
  if(/\b(advocates?|advocacy|advis[oe]rs?|independent rights|iras|rights advice|independent help)\b/.test(words))return 'advisor'
  if(/\b(?:form ?11|section ?31)\b/.test(words))return 'opinion'
  if(/\b(second|another|different) (?:medical |doctors? )?opinion\b/.test(words))return 'opinion'
  if(/\b(form ?(?:7|seven))\b/.test(words))return 'form'
  if(/\bform ?13 1\b/.test(words))return 'sign'
  if(/\b(not listening|ignored|ignoring me|not being listened to|feel unheard|(?:no one|nobody) (?:is )?(?:listens?|listening|believes?|hears?)|(?:dont|doesnt|wont) (?:listen|believe|hear) (?:to )?me)\b/.test(words))return 'listen'
  if(/\b(complain\w*|mistreat\w*|report staff|raise a concern)\b/.test(words))return 'concern'
  if(/\b(treatment|medication|medicine|meds|medications|refuse care|consent)\b/.test(words))return 'care'
  if(/\b(review(?:s|ed)?|hearing|panel|challenge|appeal|section ?25|contest)\b/.test(words))return 'panel'
  if(/\b(when will|how long|deadline|what date|how many days|is it legal|lawful|unlawful)\b/.test(words))return 'unknown'
  if(/\b(rights|notice)\b/.test(words))return 'notice'
  if(/\b(?:(?:can|could|would) (?:someone|somebody|you) (?:please )?(?:sit|stay)(?: with me)?|(?:someone|somebody) to (?:sit|stay) with me|please (?:sit|stay) with me)\b/.test(words))return 'quiet'
  if(/\b(?:can i get out|keep me here|am i free to go)\b/.test(words))return 'reason'
  if(/\b(leave|go home|get (?:out of|outta) here|get out of (?:the )?hospital|go back home|sectioned|detained|kept|stay|held|locked|certificate|why am i here|why im here|lock me|discharged|discharge|against my will|wont let me out|let me go|admitted|certified|forced to be here)\b/.test(words))return 'reason'
  if(/\b(right(?! now\b| away\b)|section ?34)\b/.test(words))return 'notice'
  if(/\b(need someone|somebody to talk|talk to someone|speak to someone|wants? to talk)\b/.test(words))return 'help'
  if(/\b(alone|lonely|sad|scared|afraid|upset|anxious|overwhelmed|frightened)\b/.test(words))return 'quiet'
  if(/\b(what to say|cant find the words|how (?:can|do) i say|what (?:can|do|should) i say|practi[cs]e|find the words|speak up|(?:speak|talk) (?:to|with) (?:a |my |the )?(?:doctor|nurse|staff|care team))\b/.test(words))return 'practice'
  if(/\b(ask for help|need help|help me)\b/.test(words))return 'help'
  return 'unknown'
 }
 const node=(tag,text,cls)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text)e.textContent=text
  return e
 }
 const alternatives={
  reason:'Could you tell me in plain language why I have to stay?',
  listen:'I’d like a minute to tell you what happened in my own words.',
  panel:'Could we go through the hearing application and the dates together?',
  quiet:'Could you help me call someone I trust?',
  time:'Could you show me the dates on my paperwork?',
  hearingLanguage:'Who should I contact about getting an interpreter at my hearing?',
  language:'Could we ask someone to interpret for me?',
  speak:'Could I write my question instead of saying it out loud?',
  space:'Can we talk about when I can leave this space again?',
  certificates:'Could you help me understand the difference between my two certificates?',
  applied:'When is my hearing, and who can help me prepare?',
  notice:'Could we go through my rights again, slowly?',
  sign:'Can I meet with a rights advisor before I decide about signing?',
  advisor:'Could you help me talk privately with a rights advisor?',
  meeting:'Can we fill in the request for rights advice together?',
  form:'Could we go through Part A of Form 7 together?',
  lawyer:'Could you help me call the Mental Health Law Program?',
  opinion:'Could you help me get Form 11 for a second opinion about my treatment?',
  care:'What changes should I expect, and who can help if I feel worse?',
  concern:'Who can help me talk through a concern about my care?',
  practice:'I have something important to tell you. Can I finish before you respond?',
  help:'Could you help me reach someone I trust?'
 }
 const links={
  reason:['Why I have to stay','/rights#stay'],
  notice:['Read about my rights','/rights#explain'],
  panel:['Get Form 7 (PDF)',sources.printable[1]],
  form:['Get Form 7 (PDF)',sources.printable[1]],
  opinion:['Get Form 11 (PDF)',sources.request[1]],
  advisor:['Find a rights advisor','#support'],
  meeting:['Booking instructions',sources.meeting[1]],
  leave:['Booking instructions',sources.meeting[1]],
  hearingLanguage:['Review Board instructions',sources.application[1]],
  speak:['Find more words to show','#words'],
  space:['Find a rights advisor','#support'],
  lawyer:['Find a hearing advocate','#support','law'],
  applied:['Call 1-604-555-0101','tel:+16045550101'],
  concern:['Find an advocate','#support'],
  care:['Second opinions','/rights#opinion'],
  unavailable:['Find a rights advisor','#support'],
  practice:['Practise what to say','#practice'],
  quiet:['Find a rights advisor','#support'],
  listen:['Practise asking to be heard','#practice'],
  help:['Find an advocate','#support'],
  unknown:['Find an advocate','#support']
 }
 // Review copy, resources and action paths independently of the template that renders them.
 // Only approved statutory or provider passages are used as evidence. A navigation
 // link, example wording or nonfactual answer cannot earn a verification result.
 const reviewed=fixture.reviewed
 const expected=new Map(Object.entries(reviewed.limits).map(([key,[title]])=>[normal(title),key]))
 function checkTurn(state,turn,audit=[]){
  try{
   const {key,known,alt}=state
   if(known&&known!==key&&!['urgent','safety','private'].includes(key))return 2
   const [title,line,nonclaim]=reviewed.limits[key]
   const quote=alt?reviewed.alternatives[key]:line
   if(turn.querySelector('h3')?.textContent!==title||
      (turn.querySelector('.answer-phrase')?.textContent||'')!==(quote?'“'+quote+'”':''))return 3
   const text=turn.querySelector('.answer-text')?.textContent
   const full=turn.querySelector('.answer-reference')?.textContent
   const summary=reviewed.summaries[key]
   if(summary?text!==summary||!full:full!==undefined)return 3
   const refs=reviewed.references[key]
   const links=turn.querySelectorAll('.direct-source')
   const labels=turn.querySelectorAll('.reference-id')
   if(links.length!==refs.length)return 4
   const evidence=[]
   for(const [i,id] of refs.entries()){
    const source=reviewed.sources[id]
    const [label,url,asset,part,type]=source||reviewed.resources[id]
    const link=links[i]
    if(link.getAttribute('href')!==url||link.href!==url||link.textContent!==label||
       link.target!=='_blank'||link.rel!=='noopener noreferrer')return 4
    if(!source)continue
    if(labels[evidence.length]?.textContent!==type+' · Asset '+asset+' · SEQ 0 · Part '+part)return 4
    evidence.push([asset,0,part,link.href])
   }
   if(labels.length!==evidence.length)return 4
   const actions=turn.querySelectorAll('.qa-action')
   if(reviewed.actions[key]&&!actions.length)return 4
   for(const [i,a] of actions.entries()){
    const [label,url]=reviewed.actions[i===0&&reviewed.actions[key]?key:'help']
    const inEssay=url.startsWith('/rights')&&!!window.prepareReadingLink
    const target=inEssay&&(document.body.hasAttribute('data-preview')||location.protocol==='file:')?'Project-Gee-Round-2.html#'+url:url
    if(a.getAttribute('href')!==target||a.textContent!==label+(inEssay?' (opens in a new tab)':''))return 4
   }
   if(actions.length+links.length!==turn.querySelectorAll('a').length)return 4
   if(nonclaim)return text!==nonclaim?3:evidence.length?4:0
   return geeEvidence(key,summary?full:text,evidence,audit)||4
  }catch{return 5}
 }
 const ai=typeof publicAnswers==='function'?publicAnswers(page,node,countAnswer,activity):null
 page.endSession=()=>{ai?.close();clear()}
 const starters=['reason','listen','panel','quiet']
 const back=q('.chat-back'), erase=q('.erase'), status=q('.draft-status')
 const prior=[]
 let current=null
 function updateButton(){
  send.disabled=!field.value.trim()
  erase.hidden=!(field.value||current||prior.length)
  field.rows=1
  if(field.value && field.scrollHeight>field.clientHeight+2)field.rows=2
 }
 function makeQuestion(k){
  const b=node('button',cards[k][0])
  b.type='button'
  b.onclick=()=>ask(k)
  return b
 }
 for(const k of starters)prompts.append(makeQuestion(k))
 function start(){
  ai?.stop()
  current=null;previous='';status.textContent=''
  page.classList.remove('has-replies')
  prompts.hidden=false
  q('.chat-hello').hidden=false
  q('.chat-about').open=false
  log.replaceChildren()
  back.hidden=true
  stream.scrollTop=0
  updateButton()
 }
 function clear(){
  field.value=''
  delete field.dataset.suggested
  prior.length=0
  start()
 }
 function actionFor(key){
  const [label,href,extra]=links[key]
  const a=node('a',label,'qa-action')
  a.href=href
  if(href.startsWith('#')){
   a.dataset.open=href.slice(1)
   a.href=href==='#support'?'/get-help':'/'+href
  }
  if(extra==='law'){a.dataset.law='1';a.href='/get-help#review-hearing'}
  if(href.startsWith('/rights'))window.prepareReadingLink?.(a)
  if(href.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer'}
  return a
 }
 function restore(state){
  current=state
  const {key}=state
  const [title,reference,line,refs,next]=cards[key]
  const text=shortAnswers[key]||reference
  previous=['unknown','private','urgent'].includes(key)?'':key
  const card=node('section','','gee-turn')
  if(key==='urgent')card.setAttribute('role','alert')
  // Only prepared content belongs to the evidence checker. AI links and
  // suggestions are labelled separately and never inherit its verdict.
  const turn=node('div','','prepared-answer')
  card.append(turn)
  const caption=node('h3',title)
  caption.tabIndex=-1
  const body=node('p',text,'answer-text')
  // One focused question announces just its answer, without reading every control.
  body.id='gee-answer-text'
  caption.setAttribute('aria-describedby',body.id)
  turn.append(caption,body)
  if(line){
   const phrase=()=>state.alt?alternatives[key]:line
   const quote=node('blockquote','“'+phrase()+'”','answer-phrase')
   const actions=node('div','','phrase-actions')
   const show=node('button','Show this sentence','qa-show')
   show.type='button'
   show.onclick=()=>{
    if(checkTurn(state,turn)>1){verify();return}
    window.showPhrase(phrase(),show)
   }
   actions.append(show)
   if(alternatives[key]){
    const label=()=>state.alt?'Use the first wording':'Another way to say it'
    const alt=node('button',label(),'qa-switch')
    alt.type='button'
    alt.onclick=()=>{
     const startTime=performance.now()
     state.alt=!state.alt
     quote.textContent='“'+phrase()+'”'
     alt.textContent=label()
     reportTurn(startTime,verify())
    }
    actions.append(alt)
   }
   turn.append(quote,actions)
  }
  if(links[key])turn.append(actionFor(key))
  if(refs.length||key==='care'){
   const detail=node('details','','source-details')
   detail.append(node('summary',refs.length?'Sources and limits':'About this answer'))
   if(shortAnswers[key])detail.append(node('p',reference,'answer-reference'))
   for(const id of refs){
    if(!Object.hasOwn(sources,id))continue
    const [label,url,asset,part,type]=sources[id]
    const a=node('a',label,'direct-source')
    a.href=url;a.target='_blank';a.rel='noopener noreferrer'
    detail.append(a)
    if(asset)detail.append(node('p',type+' · Asset '+asset+' · SEQ 0 · Part '+part,'reference-id'))
   }
   detail.append(node('p','This general information hasn’t been independently reviewed by a lawyer, doctor or nurse. Ask a qualified professional about your situation.','review-note'))
   turn.append(detail)
  }
  const other=next.filter(k=>k!==key&&cards[k])
  if(other.length){
   const group=node('div','','chat-prompts followup')
   group.setAttribute('aria-label','Related questions')
   group.setAttribute('role','group')
   for(const k of other){
    const question=makeQuestion(k)
    // These choices open prepared answers. Only the next action opens a PDF.
    if(key==='forms'){
     const id=k==='form'?'printable':k==='opinion'?'request':null
     if(id)question.textContent=reviewed.resources[id][0].replace(/ \(PDF\)$/,'')
    }
    group.append(question)
   }
   if(['unknown','private','welcome','safety','language','forms'].includes(key)){
    turn.append(group)
   }else{
    const more=node('details','','chat-more')
    more.append(node('summary','Related questions'),group)
    if(links[key]?.[1]!=='#support')more.append(actionFor('help'))
    turn.append(more)
   }
  }
  // Start a fresh audit for every recheck. Keep the public excerpts in
  // the disclosure and pass only numeric findings to the local counter.
  let findings=[]
  function verify(){
   const audit=[]
   audit.proof=[]
   const result=checkTurn(state,turn,audit)
   findings=audit.slice()
   if(result>1){
    ai?.stop()
    previous=''
    const fallback=['safety','urgent'].includes(key)
      ? 'If you’re in danger, tell someone safe nearby you need help now. I can’t call for you.'
      : 'I withheld this answer because I couldn’t verify it. Please ask an independent rights advisor.'
    const reason=result<5&&!['safety','urgent'].includes(key)?geeReasons(findings):''
    const warning=node('p',reason?fallback+' '+reason:fallback,'answer-text')
    warning.tabIndex=-1
    warning.setAttribute('role','alert')
    turn.replaceChildren(warning)
   }else if(result===1&&!turn.querySelector('.reference-edition')){
    const detail=turn.querySelector('.source-details')
    detail.append(node('p',
     'Checked against the B.C. reference edition.'+(refs.some(id=>id==='meeting'||id==='lawyer')?' Service instructions checked separately on 31 December 2026.':''),'reference-edition'))
    geeExplain(detail,audit.proof)
   }
   return result
  }
  function reportTurn(startTime,result){
   const missed=key==='unknown'
   const passed=result>1?0:1+Number(!missed&&key!=='private')+Number(result===1)+Number(text.length>0&&text.length+line.length<=4000)
   void countAnswer(null,passed,missed,performance.now()-startTime>=2000,result,findings)
  }
  ai?.stop()
  const verdict=verify()
  page.classList.add('has-replies')
  prompts.hidden=true
  q('.chat-hello').hidden=true
  q('.chat-about').open=false
  back.hidden=false
  back.textContent=prior.length?'Back':'Questions'
  log.replaceChildren(card)
  // A nonfactual prepared card stays local when chosen by title or button.
  // A separately typed general question may offer an editable concept preview.
  if(key!=='urgent'&&key!=='safety'&&state.query&&(verdict===1||(verdict===0&&!state.known))){
   ai?.attach(turn,state.query,state.style||'next',()=>verify()===verdict,['private','unknown'].includes(key))
  }
  updateButton()
  const focusTarget=turn.hidden?card.querySelector('.ai-request').querySelector('summary'):verdict>1?turn.querySelector('.answer-text'):caption
  focusTarget.focus({preventScroll:true})
  stream.scrollTop=0
  return startTime=>reportTurn(startTime,verdict)
 }
 function ask(key,known=key,style='next',rephrase=false,query){
  if(!Object.hasOwn(cards,key))return
  const time=performance.now()
  activity()
  // Navigation holds only approved card and catalog IDs. Never retain or echo a raw question.
  if(current&&current.key!==key){
   prior.push(current)
   if(prior.length>7)prior.shift()
  }
  status.textContent=field.value.trim()?'Your draft is still in the question box.':''
  const state=current?.key===key?current:{key,alt:false}
  if(rephrase&&current===state&&alternatives[key])state.alt=!state.alt
  state.style=style
  state.known=known
  // Explicit starter, related-question and guide buttons use the same public
  // concepts as their printed labels. Typed submissions pass null when blocked.
  state.query=query===undefined?ai?.prepare(cards[key][0],key,generalTerms):query
  restore(state)(time)
 }
 page.askTopic=ask
 page.clearQuestions=clear
 function submit(){
  if(!field.value.trim())return
  let key='private',known=false,style='next',wording=''
  try{
   const intent=normal(field.value)
   wording=wordingRequest(intent)
   key=route(field.value,wording)
   known=wording?false:expected.get(intent)||false
   if(wording)style='words'
   else if(/\b(write|writing|written|draft|letter|note)\b/.test(intent))style='written'
   else if(/\b(say|aloud|speak|words)\b/.test(intent))style='words'
   else if(/\b(plain|simple|simpler|simply)\b/.test(intent))style='plain'
  }catch{key='private'}
  let query=null
  try{query=ai?.prepare(field.value,key,generalTerms)??null}catch{}
  field.value=''
  delete field.dataset.suggested
  ask(key,known,style,wording==='another',query)
 }
 back.onclick=()=>{
  if(prior.length)restore(prior.pop())
  else {start();prompts.querySelector('button').focus({preventScroll:true})}
 }
 erase.onclick=()=>{clear();field.focus({preventScroll:true})}
 page.addEventListener('input',activity)
 page.addEventListener('click',activity)
 stream.addEventListener('scroll',activity,{passive:true})
 field.oninput=()=>{status.textContent='';updateButton()}
 field.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){
   e.preventDefault()
   if(!e.repeat)submit()
  }
 }
 send.onclick=submit
 clear()
 activity()
}
