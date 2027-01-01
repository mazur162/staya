// The three layouts share the planner, timetable and group controls.
;(()=>{
 const field=document.getElementById('day'),dayMs=86400000
 const form=document.getElementById('chat'),submit=document.getElementById('sendQ')
 const txt=document.getElementById('question')
 const week=document.querySelector('.week')
 const tag=document.querySelector('.dateDisplay')
 const dayName=new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'UTC'})
 const shortDate=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'})
 const format=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})
 const month=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})
 const ymd=t=>new Date(t).toISOString().slice(0,10)
 let savedDay='',lastWeek=0
 function showDate(){
  if(!field.value || (savedDay===field.value && (!week||lastWeek)))return
  savedDay=field.value
  const t=Date.parse(savedDay)
  if(!Number.isFinite(t))return
  const formatted=format.format(t)
  tag.textContent=week?month.format(t).replace(/\s*г\.$/,''):formatted
  tag.dataset.short=shortDate.format(t)
  tag.parentElement.title=formatted+', '+dayName.format(t)
  if(!week)return
  const start=Date.parse(field.min)||t,end=Date.parse(field.max)||t+6*dayMs
  if(!lastWeek||t<lastWeek||t>=lastWeek+7*dayMs){
   lastWeek=Math.max(start, Math.min(end-6*dayMs,t-new Date(t).getUTCDay()*dayMs+dayMs))
   if(new Date(t).getUTCDay()===0)lastWeek=Math.max(start,t-6*dayMs)
   week.replaceChildren()
   for(let i=0;i<7;i++){
    const d=lastWeek+i*dayMs,e=document.createElement('button')
    e.type='button';e.dataset.date=ymd(d);e.disabled=d>end||d<start
    e.setAttribute('aria-label',format.format(d)+', '+dayName.format(d))
    const w=document.createElement('span'),n=document.createElement('strong')
    w.textContent=dayName.format(d);n.textContent=new Date(d).getUTCDate()
    e.append(w,n)
    e.onclick=()=>{
     if(field.value===e.dataset.date)return
     field.value=e.dataset.date
     for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
    }
    week.append(e)
   }
  }
  for(const x of week.children)x.setAttribute('aria-pressed',String(x.dataset.date===field.value))
 }
 new MutationObserver(showDate).observe(field,{attributes:true,attributeFilter:['min','max']})
 new MutationObserver(showDate).observe(document.getElementById('timeRange'),{childList:true})
 field.addEventListener('change',showDate)
 field.addEventListener('input',showDate)
 showDate()
 if(!location.hash && new URLSearchParams(location.search).get('ask')==='1'){
  txt.focus({preventScroll:true})
  if(txt.getBoundingClientRect().bottom>innerHeight)txt.scrollIntoView({block:'center'})
 }
 txt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.repeat){e.preventDefault();if(!submit.disabled)form.requestSubmit()}})
 txt.addEventListener('input',()=>{txt.style.height='auto';txt.style.height=Math.min(180,txt.scrollHeight+2)+'px'})
 const drawSubmit=()=>{
  const busy=submit.disabled&&submit.textContent.includes('Собираю')
  submit.setAttribute('aria-busy',String(busy))
  submit.setAttribute('aria-label',busy?'Ищу маршрут':'Собрать маршрут')
  if(!submit.querySelector('span')){
   const span=document.createElement('span')
   span.textContent=busy?'Ищу маршрут':'Собрать маршрут'
   submit.replaceChildren(span,arrow.cloneNode(true))
   if(!txt.value)txt.style.height=''
  }
 }
 const arrow=submit.querySelector('svg').cloneNode(true)
 new MutationObserver(drawSubmit).observe(submit,{childList:true,attributes:true,attributeFilter:['disabled']})
 drawSubmit()
 const budget=document.getElementById('vCap'),amount=document.getElementById('priceText')
 function updateBudget(){amount.textContent=Number.isFinite(budget.valueAsNumber)?'До '+budget.valueAsNumber.toLocaleString('ru-RU')+' ₽':''}
 budget.addEventListener('input',updateBudget)
 document.querySelector('.voltBudget').addEventListener('toggle',updateBudget)
 const pickOther=document.getElementById('random')
 if(pickOther)pickOther.onclick=()=>{
  if(!cities.length||room.id||submit.disabled)return
  const dest=document.getElementById('destination')
  const pool=cities.map((_,i)=>i).filter(i=>String(i)!==dest.value)
  if(!pool.length)return
  pick(pool[Math.floor(Math.random()*pool.length)])
  document.getElementById('chooseCity').focus({preventScroll:true})
 }
 document.querySelectorAll('[data-idea]').forEach(b=>b.onclick=()=>{
  const t=b.dataset.idea==='water'?'Хочу погулять у воды и вернуться в Москву к 19:00':'Хочу в музей и в уютное кафе в центре'
  if(!txt.value.includes(t))txt.value=(txt.value.trim()?txt.value.trim()+'. ':'')+t
  txt.value=txt.value.slice(0,txt.maxLength)
  txt.dispatchEvent(new Event('input',{bubbles:true}));txt.focus()
 })
})()

;(()=>{
const $=id=>document.getElementById(id)
const dialog=$('sample'),composer=$('question')
if(!dialog||!composer||!$('tryExample'))return
const time=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
let lastExample=''
const hasDraft=()=>composer.value.trim() && composer.value!==lastExample
function updateLabel(){
 $('customize').firstChild.textContent=hasDraft()?'К моему запросу ':'Вставить запрос '
}
// Example uses the server's timetable snapshot, never creates a room or sends a prompt.
let sampleStep=0, activeExample=480
async function example(from){
 const gen=++sampleStep, target=$('previewDay')
 const option=Math.floor(from/60)
 activeExample=from
 $('sample').querySelectorAll('[data-hour]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.hour===option))
 target.textContent='Сверяю время выезда и возвращения…'
 try{
  const r=await api('route',{id:'',demo:true,day:'2026-12-26',city:1,interests:[2,3],from,to:1140,walk:180,limit:43200})
  if(gen!==sampleStep)return
  const {out,main,alt}=r.route || {}
  target.replaceChildren()
  const msg=document.createElement('p')
  target.append(msg)
  if(!main||!out){
   const proposal=r.alternative
   if(!proposal){msg.textContent='На прогулку не хватит трёх часов. Попробуй выехать раньше.';return}
   msg.textContent='Если выехать после '+time(from)+', на прогулку не останется трёх часов. Предлагаю выехать на '+(from-proposal.start)+' мин раньше. В Москве будем в '+time(proposal.end)+'.'
   const change=document.createElement('button')
   change.type='button'
   change.textContent='Выехать в '+time(proposal.start)
   change.onclick=()=>example(proposal.start)
   target.append(change)
   return
  }
  const slack=1140-main[1]
  const reason=from===480?'Сначала в музей пастилы, потом на обед. ':from===540?'Перенёс музей и обед на более позднее время. ':'Так на прогулку хватит времени. '
  const buffer=[slack>=60?Math.floor(slack/60)+' ч':'',slack%60?slack%60+' мин':''].filter(Boolean).join(' ')
  msg.textContent=reason+'В Москве будем в '+time(main[1])+(buffer?', с запасом '+buffer:'')+'.'
  const agenda=document.createElement('ol')
  for(const [at,title] of [[out[0],'Москва → Коломна'],...r.program.map(x=>[x.at,x.note]),[main[0],'Коломна → Москва']]){
   const row=document.createElement('li'),stamp=document.createElement('time')
   stamp.textContent=time(at)
   row.append(stamp,title)
   agenda.append(row)
  }
  target.append(agenda)
  if(alt){
   const backup=document.createElement('small')
   backup.textContent='Запасная электричка в '+time(alt[0])+' · в Москве в '+time(alt[1])
   target.append(backup)
  }
 }catch(err){if(gen===sampleStep)target.textContent=err.message}
}
$('tryExample').onclick=()=>{
 updateLabel()
 dialog.showModal()
 dialog.scrollTop=0
 example(activeExample)
}

$('dismissSample').onclick=()=>dialog.close()
dialog.addEventListener('close',()=>{sampleStep++})
dialog.querySelectorAll('[data-hour]').forEach(b=>b.onclick=()=>example(+b.dataset.hour*60))
$('customize').onclick=()=>{
 dialog.close()
 if(!hasDraft()){
  lastExample='Хочу в Коломну, в музей пастилы и на обед в центре. Выехать после '+time(activeExample)+' и вернуться до 19:00.'
  composer.value=lastExample
  composer.dispatchEvent(new Event('input',{bubbles:true}))
 }
 composer.focus()
}
})()
