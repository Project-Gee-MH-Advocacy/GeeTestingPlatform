'use strict'
// The same role and versioning scenarios as the release handler, here against a local state model.
const assert = require('node:assert/strict')
const { model } = require('./fixtures/model.cjs')
const pdf=Buffer.from('%PDF-1.4\n% Fictional test bytes\n%%EOF').toString('base64')
let state, cookies, now
async function invoke(path, body, expected=200, signed=true) {
  const {status, data, session}=state.request({path, body, signed, now, session:cookies[0]})
  if(session!==undefined) cookies=session?[session]:[]
  assert.equal(status, expected, path+' returned '+status+' instead of '+expected)
  return data
}
const test=require('node:test')
const admin={email:'admin',password:'temporary'}
const provider={role:'Medical Treatment Provider',email:'example@example.org'}
const legal={role:'Legal Counsel',email:'law@example.org',year:'2012',lsbc:'FICT-100'}
const friend={role:'Friend or Family Member',email:'friend@example.org'}
const member={name:'Fictional Example',password:'irrelevant fake password'}
const answers=Array.from({length:10},(_,n)=>'fixture '+n)
const record={title:'Fictional',category:'Personal Account',created:'2026-12-30',event:'2026-12-18',notes:'fictional note',people:[],roles:[]}
const upload={name:'sample.pdf',bytes:pdf}
const reset=()=>{state=model();cookies=[];now=Date.now()}
const login=()=>invoke('/login',admin)
const logout=()=>invoke('/logout',{})
test.beforeEach(reset)
test('IAM required, no dashboard session before login',async()=>{
 await invoke('/',null,403,false)
 await invoke('/state',{},401)
 await invoke('/audit',{},401)
 assert.equal((await invoke('/session',{})).signedIn,false)
})
test('Admin sign-in accepts original credential, rejects invalid passwords and logout replay',async()=>{
 await invoke('/login',{...admin,password:'x'},400)
 await login()
 const old=cookies
 assert.equal((await invoke('/state',{})).u.owner,1)
 await logout();cookies=old;await invoke('/state',{},401)
 await invoke('/login',{...admin,password:'wrong'},400)
 await login()
})
test('Rate limit blocks excess attempts, then recovers',async()=>{
 for(let i=0;i<7;i++)await invoke('/login',{...admin,password:'wrong'},400)
 await invoke('/login',admin,429);now+=61000;await login()
})
test('Idle timeout and absolute expiry survive active polling',async()=>{
 await login();now+=14*60000;await invoke('/check',{})
 now+=61000;await invoke('/check',{},401)
 await login()
 for(let i=0;i<47;i++){now+=600000;await invoke('/documents',{})}
 now+=601000;await invoke('/check',{},401)
})
test('Single-use invite binds email and role, expires and can be revoked',async()=>{
 await login()
 const invite={...provider,...await invoke('/invite',provider)}
 await invoke('/challenge',{...invite,email:legal.email},400)
 await invoke('/challenge',{...invite,role:friend.role},400)
 await invoke('/challenge',{...invite,code:'wrong'},400)
 await invoke('/revoke',provider);await invoke('/challenge',invite,400)
 const second={...provider,...await invoke('/invite',provider)}
 now+=25*3600000;await invoke('/challenge',second,400)
})
test('Provider needs access code and exact consent, no PHN, no replay, revocation ends session',async()=>{
 await login();const owner=cookies
 const data={...provider,...member,...await invoke('/invite',provider)}
 cookies=[]
 await invoke('/register',data,400)
 const result=await invoke('/challenge',data)
 assert(result.provider&&!result.questions&&result.agreement.includes('lawfully permitted'))
 await invoke('/register',data,400)
 await invoke('/register',{...data,consent:'yes',agreement:'changed'},400)
 await invoke('/register',{...data,consent:'yes',agreement:result.agreement})
 await invoke('/challenge',data,400)
 assert(JSON.stringify(state.persisted).includes('lawfully permitted'))
 await logout();await invoke('/login',data)
 const signed=cookies;cookies=owner;await invoke('/revoke',provider);cookies=signed
 await invoke('/state',{},401);await invoke('/login',data,400)
})
test('Legal counsel needs matching LSBC ID and year, no personal questions',async()=>{
 await login();const data={...legal,...member,...await invoke('/invite',legal)};await logout()
 assert((await invoke('/challenge',data)).counsel)
 await invoke('/register',{...data,year:'1998'},400)
 await invoke('/register',{...data,lsbc:'wrong'},400)
 await invoke('/register',{...data,password:'short'},400)
 await invoke('/register',data)
 assert(!JSON.stringify(state.persisted).includes(legal.lsbc)&&!JSON.stringify(state.checks).includes(legal.lsbc))
})
test('Friend requires all ten responses, seven fails and eight passes',async()=>{
 await login();await invoke('/invite',friend,400);await invoke('/answers',{answers})
 const data={...friend,...member,...await invoke('/invite',friend)}
 await logout();assert.equal((await invoke('/challenge',data)).questions.length,10)
 await invoke('/register',{...data,answers:answers.slice(0,9)},400)
 await invoke('/register',{...data,answers:answers.map((a,i)=>i<7?a:'wrong')},400)
 await invoke('/register',{...data,answers:answers.map((a,i)=>i<8?a.toUpperCase():'wrong')})
 assert(!JSON.stringify(state.checks).includes(answers[0])&&!JSON.stringify(state.persisted).includes(answers[0]))
})
test('PDF upload, byte-identical read, rename, recategorize, conflict, delete and restore',async()=>{
 await login()
 const saved=await invoke('/save',{...record,upload})
 assert.equal(saved.seq,0);assert.equal(saved.file.name,upload.name)
 assert.equal((await invoke('/file',saved)).bytes,pdf)
 const renamed=await invoke('/save',{...saved,filename:'renamed.pdf'})
 const next=await invoke('/save',{...renamed,category:'Legal Document'})
 assert.equal(next.category,'Legal Document');assert.equal(next.id,saved.id)
 assert.equal((await invoke('/file',next)).name,'renamed.pdf')
 await invoke('/save',saved,409);await invoke('/remove',saved,404)
 await invoke('/remove',next);assert(state.removed)
 await invoke('/file',{id:saved.id,seq:3},400)
 await invoke('/restore',{id:saved.id,seq:3});assert(!state.removed)
 assert.equal((await invoke('/file',{id:saved.id,seq:4})).bytes,pdf)
 assert.equal((await invoke('/history',saved)).length,5)
 const events=JSON.stringify(await invoke('/audit',{}))
 for(const a of ['Upload file','Download file','Delete file','Restore file'])assert(events.includes(a))
 assert(!events.includes(record.notes)&&!events.includes(pdf))
})
test('Reject invalid file names, size, category and unknown roles',async()=>{
 await login()
 for(const f of [{...upload,name:'../x.pdf'},{...upload,bytes:''},{...upload,bytes:Buffer.alloc(4194305).toString('base64')}])await invoke('/save',{...record,upload:f},400)
 await invoke('/save',{...record,category:'Other'},400)
 await invoke('/save',{...record,roles:['Owner']},400)
 assert.equal(state.stored,undefined)
})
test('Only admin mutates files, role grants current read only and removal blocks future reads',async()=>{
 await login();const owner=cookies
 const data={...provider,...member,...await invoke('/invite',provider)}
 const saved=await invoke('/save',{...record,upload});cookies=[]
 const {agreement}=await invoke('/challenge',data)
 await invoke('/register',{...data,consent:'yes',agreement})
 const other=cookies
 assert.equal((await invoke('/state',{})).records.length,0)
 for(const action of ['file','history'])await invoke('/'+action,saved,404)
 for(const action of ['save','remove','restore','audit','invite','access','revoke','answers'])await invoke('/'+action,saved,403)
 cookies=owner;const shared=await invoke('/save',{...saved,roles:[provider.role]})
 cookies=other;assert.equal((await invoke('/file',shared)).bytes,pdf);assert.equal((await invoke('/history',shared)).length,1)
 cookies=owner;const hidden=await invoke('/save',{...shared,roles:[]})
 cookies=other;await invoke('/file',hidden,404)
})
