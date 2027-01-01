;(()=>{
 const get=id=>document.getElementById(id)
 const data=new URLSearchParams(location.hash.slice(1)).get('tgWebAppData')
 if(location.hash)history.replaceState(null,'',location.pathname)
 let timer
 for(const button of document.querySelectorAll('[data-copy]'))button.onclick=async()=>{
  const toast=get('toast')
  try{
   await navigator.clipboard.writeText(button.dataset.copy)
   toast.textContent=button.dataset.copy.startsWith('/ask')?'Вставь в чат с Вольтом.':'Вставь в чат друзей с Вольтом.'
  }catch{toast.textContent=button.dataset.copy}
  clearTimeout(timer)
  toast.hidden=false
  timer=setTimeout(()=>{toast.hidden=true},3500)
 }
 if(!data)return
 fetch('session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data}),signal:AbortSignal.timeout(12000)})
 .then(res=>{if(!res.ok)throw Error();return res.json()})
 .then(({token,rooms})=>{
  for(const r of rooms){
   const a=document.createElement('a')
   a.href='./#'+encodeURIComponent(r.id)
   a.textContent=r.label
   a.onclick=()=>sessionStorage.setItem('voltTrip:'+r.id,token)
   get('list').append(a)
  }
  get('trips').hidden=!rooms.length
 }).catch(()=>{
  get('status').textContent='Чтобы увидеть поездки из чатов, переоткрой «Стаю» из меню Вольта.'
  get('status').hidden=false
 })
})()
