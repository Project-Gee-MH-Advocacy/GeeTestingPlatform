// Frozen public browser fixture. All contacts and destinations are fictitious.
  const production=['guide.example.invalid','www.guide.example.invalid'].includes(location.host)&&location.protocol==='https:'
  // One numeric report per displayed reply. Never use chat text, account data or persistent storage.
  async function report(code){
   if(!production||!(/^(a[0-4][01][01][0-5]7(?:[1-6]{0,12}|[89])|r[01]|b[0-3])$/).test(code))return false
   try{
    const response=await fetch('/answer-metrics',{method:'POST',body:code,headers:{'X-Gee-Metrics':'1'},
     credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true})
    return response.status===204
   }catch{return false}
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
