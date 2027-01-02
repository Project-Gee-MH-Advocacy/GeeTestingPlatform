const assert=require('node:assert/strict'),path=require('node:path'),launch=require('../browser/launch.cjs')
;(async()=>{
 const b=await launch()
 try{
  for (const role of ['admin','Friend or Family Member','Medical Treatment Provider','Retained Legal Counsel']){
   const p=await b.newPage({serviceWorkers:'block'})
   p.setDefaultTimeout(4000)
   const calls=[]
   await p.route('**/*',r=>{
    if(new URL(r.request().url()).origin!=='https://preview.invalid')return r.abort()
    const url=new URL(r.request().url())
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<main></main>'})
    if(url.pathname==='/form.js')return r.fulfill({path:path.resolve(__dirname,'fixtures/form.mjs'),contentType:'text/javascript'})
    calls.push([url.pathname,new URLSearchParams(r.request().postData())])
    return r.fulfill({json:[{challenge:'NEW_PASSWORD_REQUIRED'},{challenge:'MFA_SETUP',setupKey:'fictional'},{signedIn:true}][calls.length-1]})
   })
   await p.goto('https://preview.invalid/')
   await p.evaluate(async role=>{
    const {mountPrivateForm}=await import('/form.js')
    mountPrivateForm(document.querySelector('main'),role,()=>document.title='Signed in')
   },role)
   await p.fill('[name=username]','alex')
   await p.fill('[name=password]','short')
   await p.click('button')
   await p.fill('[autocomplete=new-password]','Long fictional passphrase 2!')
   await p.click('button')
   await p.fill('[autocomplete=one-time-code]','123456')
   await p.click('button')
   await p.waitForFunction(()=>document.title==='Signed in')
   assert.equal(await p.locator('code,input').count(),0)
   assert.deepEqual(calls.map(c=>c[0]),[role==='admin'?'/admin':'/sign-in','/challenge','/challenge'])
   assert.equal(calls[0][1].get('role'),role==='admin'?null:role)
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0)
   await p.close()
  }
  console.log('Four private browser flows passed against simulated responses')
 } finally {await b.close()}
})().catch(launch.reportFailure)
