// One policy for the agenda and the assistant. Availability is per session.
globalThis.StayaTickets=(()=>{
 const name=e=>e.title.toLowerCase().replace(/[^а-яёa-z0-9]/gi,'')
 const sold=e=>e.available===false||e.remaining===0
 const short=(e,n)=>sold(e)||(e.tiers?.length>0&&!e.tiers.some(t=>t.min<=n&&n<=t.max))||(Number.isInteger(e.remaining)&&e.remaining<n)
 const offer=e=>!sold(e)&&(e.available===true||e.offer===true)
 const stamp=e=>e.checked?' · '+new Date(e.checked).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'})+' мск':''
 const label=e=>e.source==='Timepad'?'Открыть Timepad':e.source==='Вшаге'?'Афиша Вшаге':e.url.startsWith('https://quicktickets.ru/')?'К сеансу в Quick Tickets':'К продавцам на Спонтанно'
 function status(e,n){
  if(e.tiers?.length){
   const t=e.tiers.find(x=>x.min<=n&&n<=x.max)
   return t?'Timepad · «'+t.name+'» · остаток '+t.stock+' · лимит заказа позволяет взять '+n+'. Расположение мест нужно уточнить.':'Timepad · нет подтверждения на '+n+' чел. одним заказом по одному тарифу'
  }
  if(e.source==='Timepad')return e.available===false?'Регистрация закрыта':'Уточните тариф и число мест в Timepad'
  if(sold(e))return 'Касса не показывает свободных мест'
  if(Number.isInteger(e.remaining))return 'Мест в продаже · '+e.remaining+(short(e,n)?' · на группу не хватает':' · расположение уточни')
  if(e.available===true)return 'Касса показывает места · количество неизвестно'
  if(e.offer)return 'Продажа по данным афиши · '+(e.sellers||[]).join(', ')
  return 'Наличие мест неизвестно'
 }
 function options(rows,except,{n,start,end,busy=[],day}){
  const priority=e=>Number(e.remaining>=n)*10+Number(offer(e))*4+Number(e.available===true)*2+Number(!!e.length)
  const seen=new Set()
  return rows.filter(e=>e.day===day&&!short(e,n)&&e.at!=null&&e.at>=start&&e.at<end&&e.at+(e.length||0)<=end&&
    !except.some(x=>x.url===e.url||x.at===e.at&&name(x)===name(e))&&
    !busy.some(x=>x.link!==e.url&&x.at+x.duration+15>e.at&&e.at+(e.length||0)+15>x.at))
    .sort((a,b)=>priority(b)-priority(a)||Math.abs(a.at-(except.at(-1)?.at??start))-Math.abs(b.at-(except.at(-1)?.at??start)))
    .filter(e=>{const id=e.at+'|'+name(e);if(seen.has(id))return false;seen.add(id);return true})
 }
 return {status,short,offer,options,label,stamp}
})()
