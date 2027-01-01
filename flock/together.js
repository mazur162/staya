const together=(()=>{
 const $=name=>document.getElementById(name)
 const cal='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4m8-4v4M3 10h18m-12 5 2 2 4-4"/></svg>'
 const icon=wet=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+(wet?'<path d="M6 15a4.5 4.5 0 1 1 1-9 6 6 0 0 1 11.5 2A3.6 3.6 0 0 1 18 15M9 14l-2 5m7-5-3 7m7-3-1 2"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')+'</svg>'
 const slotsText=list=>list.slice().sort(([a],[b])=>a-b).map(([a,b])=>time(a)+'–'+time(b)).join(' · ')
 const modal=$('calendarBox'),msg=$('calStatus'),apply=$('calApply'),google=$('googleRead')
 let client='',snapshot,ready,sequence=0
 const own=()=>room.people.find(p=>p.mine)
 function refresh(){
  showConflict()
  const active=own()?.calendar
  for(const b of document.querySelectorAll('.calLink')){
   b.innerHTML=cal+'<span>'+(active?'Мой календарь':online&&b.id==='myCalendar'?'Google Календарь':b.id==='crewCalendar'?'Сверить календари':'Взять время из календаря')+'</span><i aria-hidden="true">›</i>'
   b.onclick=open
  }
  if(room.sharedSlots){
   const {low,high}=group()
   if(low>high)return
   const possible=room.sharedSlots.filter(([a,b])=>b-a>=low+60)
   const status=!room.sharedSlots.length?'Общего времени нет. Выберите другую дату.':!possible.length?'Мало времени на дорогу и прогулку. Измени длительность или дату.':'Всем удобно · '+slotsText(possible)
   $('common').textContent=status
   $('groupHint').textContent=status
  }
 }
 function report(message){
  draft=undefined;msg.textContent=message;apply.hidden=true;ready=undefined
 }
 function preview(list,n){
  if(n!==sequence||!modal.open)return
  if(list.length>100)return report('Слишком много интервалов. Сократи период поездки.')
  ready=list
  msg.textContent=list.length?'Свободно · '+slotsText(list):'Всё время занято. Группа увидит, что нужно выбрать другой день.'
  apply.hidden=false
  apply.textContent=!list.length?'Отметить занятость':id&&!own()?'Присоединиться с этим временем':!id?'Создать поездку с этим временем':'Учесть в поездке'
 }
 function open(){
  try{validateTimes()}catch(e){timePanel.open=true;return notice(e.message)}
  const day=$('day').value
  if(!day)return notice('Сначала укажи дату')
  snapshot={day,from:min('from'),to:deadline(),id,revision:room.revision}
  $('calDay').textContent=date(day)+' · '+time(snapshot.from)+'–'+time(snapshot.to)+' МСК'
  $('calName').hidden=!id||!!own()
  $('calNick').value=$('nick').value
  $('calClear').hidden=!own()?.calendar
  report(own()?.calendar?'В календаре · '+(slotsText(own().windows)||'Всё занято'):'')
  modal.showModal()
  if(!online&&client&&!window.google&&!$('googleApi')){
   const s=document.createElement('script')
   s.id='googleApi';s.src='https://accounts.google.com/gsi/client'
   s.onload=()=>google.hidden=false
   s.onerror=()=>s.remove()
   document.head.append(s)
  }
 }
 modal.onclose=()=>{sequence++;ready=undefined;$('calFile').value='';msg.textContent=''}
 $('calClose').onclick=()=>modal.close()
 $('calPick').onclick=()=>$('calFile').click()
 $('calFile').onchange=()=>{
  const files=[...$('calFile').files]
  $('calFile').value=''
  if(!files.length)return
  const n=++sequence
  if(files.some(x=>!x.name.toLowerCase().endsWith('.ics'))||files.reduce((s,x)=>s+x.size,0)>8*1024*1024)return report('Выбери распакованные .ics до 8 МБ суммарно.')
  report('Проверяю события на устройстве…')
  const worker=new Worker('calendar-reader.mjs',{type:'module'})
  const fail=()=>{if(n===sequence)report('Не удалось прочитать .ics. Проверь файл или укажи время вручную.');worker.terminate()}
  const timer=setTimeout(fail,8000)
  worker.onmessage=({data})=>{clearTimeout(timer);worker.terminate();if(data.error)fail();else preview(data.slots,n)}
  worker.onerror=()=>{clearTimeout(timer);fail()}
  worker.postMessage({...snapshot,files})
 }
 google.onclick=()=>{
  const n=++sequence,{day,from,to}=snapshot
  const zero=Date.parse(day+'T00:00:00+03:00'),iso=m=>new Date(zero+m*60000).toISOString()
  const fail=()=>{if(n===sequence)report('Google не ответил. Повтори вход или выбери файл .ics.')}
  report('Жду разрешения Google…')
  try{
   window.google.accounts.oauth2.initTokenClient({client_id:client,scope:'https://www.googleapis.com/auth/calendar.freebusy',include_granted_scopes:false,error_callback:fail,callback:async v=>{
    if(!v.access_token||n!==sequence)return fail()
    try{
     const r=await fetch('https://www.googleapis.com/calendar/v3/freeBusy',{method:'POST',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+v.access_token,'Content-Type':'application/json'},body:JSON.stringify({timeMin:iso(from),timeMax:iso(to),timeZone:'Europe/Moscow',items:[{id:'primary'}]})})
     const c=(await r.json()).calendars.primary
     if(!r.ok||c.errors?.length||!Array.isArray(c.busy))throw Error()
     const {freeIntervals}=await import('./calendar-reader.mjs')
     preview(freeIntervals(c.busy.map(b=>[b.start,b.end].map(t=>(Date.parse(t)-zero)/60000)),from,to),n)
    }catch{fail()}
   }}).requestAccessToken()
  }catch{fail()}
 }
 async function submit(windows){
  const s=snapshot
  if(s.day!==$('day').value||s.id!==id||s.revision!==room.revision||s.from!==min('from')||s.to!==deadline())return report('Условия изменились. Открой календарь снова.')
  if(!$('calName').hidden){
   const name=$('calNick').value.trim()
   if(!name){$('calNick').focus();return}
   $('quickName').value=$('nick').value=name
  }
  apply.disabled=$('calClear').disabled=true
  try{
   if(!await save(windows,windows===null?undefined:draft))return report('Проверь имя и время поездки.')
   modal.close()
   if(windows!==null)timePanel.open=false
   notice(windows===null?'Календарь отключён':$('common').textContent)
  }catch(e){msg.textContent=e.message}
  finally{apply.disabled=$('calClear').disabled=false}
 }
 apply.onclick=()=>{if(ready)submit(ready)}
 $('calClear').onclick=()=>submit(null)
 function sky(r){
  const f=r.weather,ow=f.provider==='OpenWeather'
  const slots=(f.slots||[]).filter(s=>s.to>r.route.out[1]&&s.from<r.route.main[0])
  const changes=r.weatherChange?.changes||[],caution=r.weatherChange?.caution||[]
  const wet=slots.some(s=>s.wet)
  const max=slots.length?Math.max(...slots.map(s=>s.risk)):f.rain
  const text=changes.map(x=>esc(x.before)+(x.after===x.before?' · '+time(x.from)+' → '+time(x.to):' → '+esc(x.after)+' · '+time(x.to))).join('<br>')
  return '<details class="skyBox" '+(changes.length||caution.length?'open':'')+'><summary>'+icon(wet)+'<span>'+(changes.length?'План изменён из-за осадков':f.low+'…'+f.high+' °C · осадки до '+max+'%')+'</span></summary>'+
   (text?'<div>'+text+'</div>':'')+(caution.length?'<div>Возможны осадки · '+caution.map(esc).join(', ')+'</div>':'')+
   '<div class="skyLine">'+slots.map(s=>'<span class="'+(s.wet?'wet':'')+'">'+time(s.from)+'<b>'+s.temp+'°</b>'+s.risk+'%</span>').join('')+'</div><a target="_blank" rel="noopener" href="'+(ow?'https://openweathermap.org/':'https://open-meteo.com/')+'">'+(ow?'OpenWeather':'Open-Meteo')+' ↗</a></details>'
 }
 let online=false,linked=false,draft,days=[],comparing=false,lastRead=0,reading=false,stale=false
 const compare=$('compareDays'),data=$('weekResults'),mcp=$('mcpStart')
 function setup(opts){
  client=opts.googleClientId
  online=!!opts.composio;linked=!!opts.connected;days=opts.weekends||[]
  $('mcpEntry').hidden=!online
  updateEntry()
 }
 function updateEntry(){
  mcp.innerHTML=cal+(linked?'Обновить занятость':'Подключить Google Календарь')
  $('detachGoogle').hidden=!linked
  $('mcpInfo').textContent='Через Composio · только занятость основного календаря. Сверим день поездки и выходные за ближайшие 2 недели. Фоновая проверка включается отдельно в «Компании».'
 }
 mcp.onclick=async()=>{
  const n=++sequence
  let popup
  report(linked?'Сверяю свободное время…':'Откроется окно Google…')
  mcp.disabled=true
  try{
   if(!linked){
    popup=window.open('about:blank','_blank')
    if(!popup)throw Error('Разреши открыть окно Google и повтори.')
    popup.opener=null
    try{popup.document.body.textContent='Подключаем Google Календарь…'}catch{}
    const link=await api('calendarConnect')
    if(n!==sequence){popup.close();return}
    popup.location.replace(link.url)
    report('Подтверди доступ в Google и вернись сюда.')
   }
   const end=Date.now()+300000
   while(n===sequence&&Date.now()<end){
    if(popup)await new Promise(r=>setTimeout(r,3000))
    if(n!==sequence)return
    const reply=await api('calendarRead',{from:snapshot.from,to:snapshot.to,day:snapshot.day})
    if(n!==sequence)return
    if(reply.pending)continue
    linked=true;updateEntry();preview(reply.slots,n);draft=reply.ref
    if(reply.free?.length)msg.textContent+=' · Есть время и в другие дни · '+reply.free.map(d=>date(d).slice(0,5)).join(', ')
    return
   }
   if(n===sequence)report('Время входа истекло. Попробуй ещё раз.')
  }catch(e){if(n===sequence)report(e.message);try{if(popup?.location.href==='about:blank')popup.close()}catch{}}
  finally{mcp.disabled=false}
 }
 $('detachGoogle').onclick=async()=>{
  if(!confirm('Отключить Google Календарь и удалить импортированное из Google время из всех поездок этого профиля?'))return
  ++sequence
  try{
   await api('calendarDisconnect')
   linked=false;updateEntry();report('Календарь отключён.')
   if(id)sync(await api('read'))
   modal.close();notice('Календарь отключён.')
  }catch(e){report(e.message)}
 }
 function showConflict(){
  const a=$('scheduleAlert'),conflict=room.calendarConflict
  a.hidden=!own()||!(conflict||stale||room.sharedSlots?.length===0)
  a.textContent=stale?'Не все календари обновились · Проверить ещё раз':conflict?'Поездка пересекается с занятостью · Найти другую дату':'Нет общего времени · Сравнить выходные'
  $('dateFinder').hidden=!own()
  if(data.dataset.revision!==String(room.revision))data.replaceChildren()
 }
 async function check(){
  if(!id||!own()||!room.people.some(p=>p.linked)||document.hidden||reading||modal.open||comparing||Date.now()-lastRead<300000)return
  reading=true;lastRead=Date.now()
  try{
   const value=await api('calendarSync')
   if(value.id!==id)return
   stale=value.stale
   if(value.revision>room.revision)sync(value)
  }catch{stale=true}
  finally{reading=false;showConflict()}
 }
 $('scheduleAlert').onclick=()=>{jump('crew');compare.click();compare.scrollIntoView({block:'center'})}
 function renderDates(c){
  data.dataset.revision=room.revision
  const title=document.createElement('p')
  title.textContent=stale?'Не все календари обновились. Перепроверьте время.':c.city==null?'Выбери город в подборе для сравнения билетов и погоды.':cities[c.city]+' · электрички туда и обратно на человека'
  data.replaceChildren(title)
  for(const row of c.rows){
   const current=room.day===row.day,chosen=own()?.days?.includes(row.day)
   const line=document.createElement('div'),head=document.createElement('strong')
   const best=!stale&&row.day===c.best
   const label=new Date(row.day).toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
   head.textContent=label+(current?' · сейчас':'')+(best?' · выбор Вольта':'')
   line.append(head);line.className='dateOption'+(best?' dateBest':'')
   const add=t=>{const small=document.createElement('small');small.textContent=t;line.append(small)}
   if(row.missing)add('Ждём ответов · '+row.missing)
   else if(!row.slot)add('Недостаточно общего времени')
   else{
    add('Все свободны · '+slotsText([row.slot]))
    if(row.out!=null)add('Поезда · '+time(row.out)+'–'+time(row.back)+' · '+(row.fare==null?'цена неизвестна':row.fare+' ₽'))
    else if(c.city!=null)add(row.error?'Расписание недоступно':'Нет подходящей пары поездов')
   }
   if(row.rain!=null){
    const w=document.createElement('small')
    w.className='weatherLabel';w.innerHTML=icon(row.rain>=65)
    w.append(row.low+'…'+row.high+' °C · осадки до '+row.rain+'%');w.title=row.source;line.append(w)
   }else if(c.city!=null&&(row.slot||row.missing))add('Прогноза пока нет')
   if(!current){
    const b=document.createElement('button')
    b.type='button';b.textContent=(chosen?'✓ Подходит':'Мне подходит')+' · '+row.votes+'/'+room.people.length
    b.setAttribute('aria-pressed',String(!!chosen))
    b.onclick=run(async()=>{b.disabled=true;try{await voteDay(row.day);await findDates()}finally{b.disabled=false}})
    line.append(b)
    if(room.owner&&room.people.every(p=>p.days?.includes(row.day))&&row.slot&&!stale){
     const move=document.createElement('button')
     move.type='button';move.textContent='Перенести на '+date(row.day).slice(0,5)
     move.onclick=run(async()=>{if(confirm('Перенести поездку? Поезда и программу нужно будет подобрать заново.')){sync(await api('changeDay',{day:row.day}));jump('assistant')}})
     line.append(move)
    }
   }
   data.append(line)
  }
 }
 async function findDates(){
  if(comparing)return
  comparing=true;compare.disabled=true;data.textContent='Сверяю календари, поезда и прогноз…'
  try{
   const v=await api('weekends',{city:chosen()?view:room.pin?.city??room.destination??null})
   if(v.id!==id||v.revision<room.revision)throw Error('Ответы изменились. Повтори сравнение.')
   stale=v.stale
   const {comparison,...next}=v
   if(next.revision>room.revision)sync(next)
   showConflict();renderDates(comparison)
  }catch(e){data.textContent=e.message}
  finally{comparing=false;compare.disabled=false}
 }
 compare.onclick=findDates
 function event(r){
  const link=$('addGoogle')
  link.hidden=!r?.route?.main||!!r.demo||!!(r.savedRevision&&r.savedRevision!==room.revision)
  if(link.hidden){link.removeAttribute('href');return}
  const {out,main,name}=r.route
  const stamp=t=>new Date(Date.parse(r.day+'T00:00:00+03:00')+t*60000).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const url=new URL('https://calendar.google.com/calendar/render')
  url.search=new URLSearchParams({action:'TEMPLATE',text:'Поездка · '+name,dates:stamp(out[0])+'/'+stamp(main[1]),ctz:'Europe/Moscow',location:name,details:'Из Москвы · '+time(out[0])+' · № '+out[2]+'\nОбратно · '+time(main[0])+' · № '+main[2]+'\nВ Москве · '+time(main[1])})
  link.href=url.href
 }
 return {refresh,sky,icon,setup,event,check}
})()
