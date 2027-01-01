const seenPlans=new Set()
function observePlan(){
 const bounds=($('decision').hidden?$('plan'):$('decision')).getBoundingClientRect()
 if(bounds.top>innerHeight-45||bounds.bottom<document.querySelector('main>nav').offsetHeight+45||!bounds.height)return
 const key=id+'/'+room.planVersion
 if(!id||!room.planVersion||route||!room.people.some(p=>p.mine)||document.hidden||$('result').hidden||$('result').closest('[hidden]')||seenPlans.has(key))return
 seenPlans.add(key)
 api('viewPlan',{version:room.planVersion}).catch(()=>seenPlans.delete(key))
}
function tripClock(day,minutes){
 const clock=time(minutes%1440)
 if(minutes<1440)return clock
 const d=new Date(Date.parse(day)+Math.floor(minutes/1440)*86400000)
 return clock+' ('+date(d.toISOString().slice(0,10)).slice(0,5)+')'
}
function invitationInfo(){
 const header=document.querySelector('main>header, .stage>header')
 if(!header||!document.body.classList.contains('guest'))return
 const city=room.pin?.city??room.destination
 const label=cities[city]||'Город выбираем вместе'
 header.querySelector('small').textContent=label+' · '+date(room.day)
 const pin=room.pin
 const current=pin?.route?.main&&pin.savedRevision===room.revision
 header.querySelector('p').textContent=current?
  (pin.route.kind==='outside'?'Из Лобни в ':'Из Москвы в ')+time(pin.route.out[0])+', в Москве в '+tripClock(pin.day,pin.route.main[1])+'. Укажи своё время.':
  'Когда выезжаешь и к какому часу нужно быть в Москве?'
}
function tripSummary(pin,stops){
 const box=$('approvalSummary')
 const key=id+'/'+room.planVersion
 const expanded=box.querySelector('details')?.open&&box.dataset.version===key
 box.dataset.version=key
 box.replaceChildren()
 const add=(parent,tag,text,cls)=>{
  const el=document.createElement(tag)
  if(cls)el.className=cls
  el.textContent=text
  parent.append(el)
  return el
 }
 const {out,main,name}=pin.route
 add(box,'strong',name+' · '+date(pin.day))
 const legs=add(box,'div','','trainPair')
 for(const [title,minute] of [[pin.route.kind?pin.route.station:'Из Москвы',out[0]],['Вокзал в Москве',main[1]]]){
  const leg=add(legs,'div',title)
  add(leg,'b',tripClock(pin.day,minute))
 }
 const slot=room.sharedSlots?.find(([lo,hi])=>lo<=out[0]&&hi>=main[1])
 const end=Math.min(slot?.[1]??Infinity,...room.people.map(p=>p.to))
 const slack=end-main[1]
 if(Number.isFinite(slack)){
  const mins=Math.abs(slack)
  const span=[Math.floor(mins/60)?Math.floor(mins/60)+' ч':'',mins%60?mins%60+' мин':''].filter(Boolean).join(' ')
  const message=slack<0?'Позже нужного времени на '+span:slack===0?'Без запаса по времени':'Запас до '+tripClock(pin.day,end)+' — '+span
  add(box,'p',message,slack<=0?'tight':'marginTime')
 }
 const calc=estimate(pin,pin.snapshot||room.ideas,room.people.length,pin.budget||{meal:700,museum:450,event:1500})
 const cost=calc.costs.length?(calc.unknown.length?'Учтено ':'≈ ')+rub(calc.cost)+' / чел. · '+rub(calc.total)+' за всех':'Стоимость пока неизвестна'
 add(box,'p',cost,'partyCost')
 if(calc.over>0)add(box,'p','Сверх бюджета на человека: '+rub(calc.over),'tight')
 const details=add(box,'details','','stopList')
 details.open=!!expanded
 add(details,'summary','Программа · поезд обратно в '+tripClock(pin.day,main[0]))
 for(const x of stops){
  const row=add(details,'div','')
  add(row,'b',tripClock(pin.day,x.at))
  add(row,'span',x.note)
 }
 if(calc.unknown.length)add(details,'p','Цена неизвестна · '+[...new Set(calc.unknown)].join(', '))
}
function agreementPanel(){
 invitationInfo()
 const mine=room.people.find(p=>p.mine),version=room.planVersion
 const status=$('decision')
 status.hidden=true
 const open=$('reviewPlan')
 open.hidden=true
 document.querySelector('[data-jump="result"] span').textContent='План'
 if(!mine||!room.pin||room.people.length<2)return
 open.hidden=false
 open.onclick=()=>{track('review_open');route=null;show();jump('result')}
 if(room.alerts?.ballot){
  const b=room.alerts.ballot
  document.querySelector('[data-jump="result"] span').textContent='План · '+b.yes+'/'+b.total
  open.textContent=b.complete?'Все за · открыть новый вариант →':'Голосование · посмотреть новый вариант →'
  return
 }
 if(!version){
 open.textContent='Ответы изменились · пересобрать план →'
 open.onclick=()=>{track('rebuild_start');jump('assistant');pick(room.pin.city);$('chat').requestSubmit()}
 return
 }
 const agreed=room.people.filter(p=>p.confirmed)
 const complete=agreed.length===room.people.length
 const progress=agreed.length+' из '+room.people.length
 open.textContent=complete?'Все согласны · открыть план →':mine.confirmed?'Твой ответ принят · '+progress+' →':'Проверь и подтверди план →'
 document.querySelector('[data-jump="result"] span').textContent=complete?'План ✓':'План · '+agreed.length+'/'+room.people.length
 if(route)return
 const pin=room.pin
 const stops=[...(pin.snapshot||room.ideas).filter(x=>x.city===pin.city),...pin.program].sort((a,b)=>a.at-b.at)
 tripSummary(pin,stops)
 leisurePanel(pin)
 status.hidden=false
 status.classList.toggle('done',complete)
 $('decisionTitle').textContent=complete?'Все согласны':mine.confirmed?'Твой ответ принят':'Подходит поездка?'
 $('decisionCount').textContent=progress
 const waiting=room.people.filter(p=>!p.confirmed).map(p=>p.mine?'ты':p.name)
 $('pending').textContent=complete?'Если план изменится, подтвердите его заново.':waiting.length===1&&!mine.confirmed?'Остался только твой ответ':'Ждём ответа · '+waiting.join(', ')
 const button=$('confirmTrip')
 button.disabled=!!pin.route.kind&&!mine.stationYes&&!mine.confirmed
 if(pin.route.kind){
  const box=document.createElement('section')
  box.className='railInventory'
  const count=room.people.filter(p=>p.stationYes).length
  const title=document.createElement('strong')
  title.textContent='Выезд · '+pin.route.station+' в '+time(pin.route.out[0])+' · согласны '+count+'/'+room.people.length
  const detail=document.createElement('p')
  const no=room.people.filter(p=>p.stationNo).map(p=>p.name)
  detail.textContent=(pin.route.kind==='outside'?'До Лобни добираемся самостоятельно. Обратно на Савёловский вокзал.':'Поезд дальнего следования. Нужны билеты в обе стороны.')+(no.length?' Не подходит · '+no.join(', '):'')
  box.append(title,detail)
  for(const yes of [true,false]){
   const b=document.createElement('button')
   b.type='button'
   b.textContent=yes?'Успею к поезду':'Не подходит'
   b.setAttribute('aria-pressed',String(yes?mine.stationYes:mine.stationNo))
   b.onclick=run(async()=>{sync(await api('station',{version,station:pin.route.station,yes}))})
   box.append(b)
  }
  $('approvalSummary').append(box)
 }
 button.textContent=mine.confirmed?'Отозвать согласие':'Подтвердить поездку'
 button.className=mine.confirmed?'':'primary'
 button.onclick=run(async()=>{
 const label=button.textContent
 button.disabled=true
 button.textContent=mine.confirmed?'Отзываю согласие…':'Сохраняю ответ…'
 try{
 if(!mine.confirmed)track('confirm_attempt')
 const next=await api('confirm',{version,yes:!mine.confirmed})
 sync(next)
 $('notice').hidden=true
 }finally{button.disabled=false;if(button.textContent.endsWith('…'))button.textContent=label}
 })
 observePlan()
}
document.addEventListener('DOMContentLoaded',()=>{
 if(typeof $!=='function')return
 document.addEventListener('visibilitychange',observePlan)

// Inline plans count only when their contents enter the viewport.
const observer=new IntersectionObserver(observePlan,{rootMargin:'-105px 0px -45px 0px'})
 for(const key of ['plan','decision'])observer.observe(document.getElementById(key))
},{once:true})

function leisurePanel(pin){
 const poll=room.leisure
 if(!poll&&!pin.leisureResult)return
 const box=document.createElement('section')
 box.className='leisurePoll'
 const add=(tag,text)=>{
  const el=document.createElement(tag)
  el.textContent=text
  box.append(el)
  return el
 }
 $('approvalSummary').append(box)
 if(pin.leisureResult){
  const x=pin.leisureResult
  add('strong','Все выбрали · '+x.title)
  if(x.task)add('p',x.task)
  add('p',x.conditional?'В программе есть резерв времени. Уточните адрес, начало и места у организатора. Брони нет.':'Программа обновлена. Проверьте время и подтвердите поездку заново.')
  return
 }
 add('strong','Что выберем вместе?')
 add('p','Ответили '+poll.answered+' из '+poll.total+'. Когда все выберут один вариант, Алиса пересоберёт день. Время поездов не изменится.')
 for(const option of poll.options){
  const button=add('button','')
  button.type='button'
  button.setAttribute('aria-pressed',String(option.id===poll.mine))
  const label=document.createElement('span')
  label.textContent=option.title+(option.duration?' · '+option.duration+' мин':'')
  if(option.conditional||option.video||option.task){
   const small=document.createElement('small')
   small.textContent=option.task?'Последние 10 минут прогулки · '+option.task:option.conditional?'Предварительно · нужно согласовать с площадкой':'Пауза для просмотра · без посещения музея'
   label.append(small)
  }
  const count=document.createElement('b')
  count.textContent=option.count+' / '+poll.total
  button.append(label,count)
  button.onclick=run(async()=>{
   if(poll.mine===option.id)return
   const buttons=box.querySelectorAll('button')
   buttons.forEach(b=>b.disabled=true)
   try{
    count.textContent='…'
    const next=await api('leisureVote',{choice:option.id,version:poll.version})
    sync(next)
   }finally{
    count.textContent=option.count+' / '+poll.total
    buttons.forEach(b=>b.disabled=false)
   }
  })
 }
 if(poll.blocked)add('p','Вариант не помещается между поездами с учётом остальных пожеланий. Сохранили прежний план. Можно поменять голос.')
 else if(poll.answered===poll.total)add('p',poll.options.at(-1).count===poll.total?'Все решили оставить план.':'Голоса разделились. План пока прежний.')
 else if(poll.mine)add('p','Голос принят. До единогласия можно выбрать другой вариант.')
}
