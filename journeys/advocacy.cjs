// Synthetic origin and one in-memory fixture. No network, external libraries or live patient data.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs')
const fixture=fs.readFileSync(__dirname+'/../fixtures/guided.js','utf8')
const css=['features','advocacy'].map(n=>fs.readFileSync(__dirname+'/fixtures/'+n+'.css','utf8')).join('\n')
const key='projectGee.dev.advocacy.v1'
const example='Fictional passphrase for synthetic tests'
const failures=[]
;(async()=>{
 const browser=await chromium.launch()
 try{
 const p=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:390,height:844}})
 p.setDefaultTimeout(5500)
 p.on('pageerror',err=>failures.push(err.message))
 let stale=false
 await p.route('**/*',route=>{
  if(route.request().url()!=='https://dev.invalid/'||!route.request().isNavigationRequest()){failures.push('unexpected request');return route.abort()}
  const js=fixture.replace(/ const dev=(\{[^\n]+\})\n/,(_,json)=>{
   let c=JSON.parse(json)
   for(const [k,r] of Object.entries(c.refs))r.review={checked:'2030-01-10',professional:'No professional review recorded',flags:stale&&k==='notice'?['Recheck due']:[]}
   return ' const dev='+JSON.stringify(c)+'\n'
  })
  return route.fulfill({contentType:'text/html',body:'<!doctype html><html data-advocacy><meta charset="utf-8"><style>svg{width:20px;height:20px}'+css+'</style><body><button class="gee-launch"><span class="gee-badge"></span></button><script>'+js+'</script></body></html>'})
 })
 const dialog=p.locator('.av')
 const button=name=>dialog.getByRole('button',{name,exact:true})
 const click=name=>button(name).click()
 const choose=i=>dialog.locator('.av-path').nth(i).click()
 const paths=[3,3,4,3,3]
 const saved=()=>p.evaluate(k=>localStorage.getItem(k),key)
 const read=()=>dialog.innerText()
 const password=async text=>{for(const f of await dialog.locator('input').all())await f.fill(text)}
 await p.goto('https://dev.invalid/')
 assert.equal(await dialog.locator('.av-path').count(),5)
 await click('Simple reading')
 assert.equal(await dialog.evaluate(el=>getComputedStyle(el).fontSize),'23px')
 await click('Read aloud')
 assert.match(await read(),/No local English voice|Stop reading/)
 await click('Standard view')
 for(const [i,n] of paths.entries()){
  await choose(i)
  for(let j=0;j<n;j++){
   assert.match(await read(),new RegExp('Step '+(j+1)+' of '+n))
   if(j<n-1)await click('Next step')
  }
  if(i!==3){
   await click('Finish journey')
   await click('All journeys')
  }else await click('All journeys')
 }
 await click('Review sources')
 assert.equal(await dialog.locator('.dev-cite').count(),6)
 for(const item of await dialog.locator('.dev-cite').all()){
  await item.locator('summary').click()
  assert.match(await item.innerText(),/Source checked 2030-01-10/)
  assert.match(await item.innerText(),/Asset .*SEQ 0.*Part/)
  assert.match(await item.locator('a').getAttribute('href'),/^https:\/\/example.invalid\//)
 }
 await click('All journeys')
 await choose(3);await click('Next step');await click('Next step')
 const combinations=await p.evaluate(()=>{
  const root=document.querySelector('.av')
  const press=t=>[...root.querySelectorAll('button')].find(b=>b.textContent===t).click()
  const results=new Set()
  for(let i=0;i<243;i++){
   press('Build a practice letter')
   for(let j=0;j<5;j++)root.querySelectorAll('.av-path')[Math.floor(i/3**j)%3].click()
   const text=root.querySelector('.av-letter').textContent
   if(!text.includes('file number')||text.indexOf('9 am')>=text.indexOf('10 am')||text.includes('undefined'))throw Error('Letter order')
   results.add(text)
   press('Clear letter')
   if(root.querySelector('.av-letter'))throw Error('Draft remained')
  }
  return results.size
 })
 assert.equal(combinations,243)
 assert.equal(await saved(),null)
 await click('Build a practice letter')
 for(let i=0;i<5;i++)await choose(0)
 await click('Edit choices');await choose(2);for(let i=0;i<4;i++)await choose(i===3?2:0)
 assert.match(await read(),/follow-up conversation/)
 await click('Keep choices in my plan')
 await click('Choose a journey')
 await choose(4)
 for(let i=0;i<3;i++){
  await click('Add to my plan')
  await dialog.locator('select').selectOption(''+(23-i))
  await choose(i)
  if(i<2)await click('Return to my step')
 }
 assert.equal(await dialog.locator('.av-item').count(),3)
 assert.match(await dialog.locator('.av-item').first().innerText(),/Conversation · 21 May/)
 await button('Mark done').first().click()
 await click('Save encrypted plan')
 await password('short');await click('Save on this device')
 assert.match(await read(),/at least 15/)
 await password(example)
 await dialog.locator('input').last().fill('different fictional password')
 await click('Save on this device')
 assert.match(await read(),/do not match/)
 await password(example);await click('Save on this device')
 await click('Lock and clear memory')
 const cipher=await saved()
 assert(cipher&&![example,'Fraser','practice','Conversation'].some(t=>cipher.includes(t)))
 assert.equal(await p.evaluate(()=>localStorage.length),1)
 await p.reload()
 await click('Unlock saved plan')
 await password(example+' wrong');await click('Unlock')
 await dialog.getByText(/Could not open/).waitFor()
 assert.equal(await saved(),cipher)
 await password(example);await click('Unlock')
 await button('Reopen').waitFor()
 await click('Review practice letter')
 assert.match(await read(),/follow-up conversation/)
 await p.keyboard.press('Escape')
 await p.locator('.av-trigger').click()
 assert.equal(await dialog.locator('.av-letter').count(),0)
 await p.evaluate(k=>{const a=JSON.parse(localStorage.getItem(k));a[2]=(a[2][0]==='A'?'B':'A')+a[2].slice(1);localStorage.setItem(k,JSON.stringify(a))},key)
 await click('Unlock saved plan');await password(example);await click('Unlock')
 await dialog.getByText(/Could not open/).waitFor()
 await click('Cancel');await click('Delete saved plan');await click('Cancel')
 assert(await saved())
 await click('Delete saved plan');await click('Delete permanently')
 assert.equal(await saved(),null)
 await click('Choose a journey')
 for(const width of [320,390,768,1280]){
  await p.setViewportSize({width,height:740})
  for(const mode of ['Simple reading','Standard view']){
   await click(mode)
   assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
 }
 // Abort a pending encryption by closing the dialog. It cannot write later.
 await choose(0);await click('Add to my plan');await choose(0)
 await click('Save encrypted plan');await password(example)
 await dialog.evaluate(el=>{
  el.querySelector('.av-actions button').click()
  el.querySelector('.dev-x').click()
 })
 await p.locator('.av-trigger').click()
 await click('My plan')
 assert.equal(await dialog.locator('.av-item').count(),0)
 await click('Choose a journey')
 await choose(4);await click('Add to my plan');await choose(1)
 await click('Save encrypted plan');await password(example)
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}})
 await click('Save on this device')
 await dialog.getByText(/Could not open/).waitFor()
 assert.equal(await saved(),null)
 await p.evaluate(()=>{
  Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
  delete document.hidden
 })
 assert.equal(await dialog.count(),0)
 await p.locator('.av-trigger').click()
 await click('My plan')
 assert.equal(await dialog.locator('.av-item').count(),0)
 stale=true;await p.reload();await choose(1)
 assert.match(await read(),/needs review/)
 assert.equal(await dialog.locator('blockquote').count(),0)
 assert.deepEqual(failures,[])
 console.log('PASS · five journeys, six sources, 243 letter variants, encrypted plan, stale source and responsive layouts')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
