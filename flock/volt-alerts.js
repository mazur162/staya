;(()=>{
 const get=x=>document.getElementById(x)
 const box=get('voltAlert'),connect=get('voltConnect'),step=get('voltStep'),open=get('voltOpen'),allow=get('voltAllow')
 const backup=document.createElement('details')
 const summary=document.createElement('summary'),copy=document.createElement('button')
 summary.textContent='Telegram открылся без подписки?'
 copy.type='button'
 copy.textContent='Скопировать команду'
 backup.append(summary,'Вставь команду в личный чат @StayaVoltTripBot и отправь её.',copy)
 step.append(backup)
 backup.hidden=true
 copy.onclick=async()=>{
  if(open.hidden||Date.now()>=expires)return
  try{
   await navigator.clipboard.writeText('/start '+new URL(open.href).searchParams.get('start'))
   notice('Команда скопирована. Отправь её только Вольту')
  }catch{notice('Браузер не разрешил копирование. Открой ссылку ещё раз.')}
 }
 let current='',expires=0,timer
 function reset(){
  step.hidden=open.hidden=backup.hidden=true
  backup.open=false
  connect.hidden=false
  open.removeAttribute('href')
  clearTimeout(timer)
  expires=0
 }
 function explain(message){
  get('voltText').textContent=message
  step.hidden=false
 }
 const panel=document.createElement('div'),friends=document.createElement('div')
 const make=(tag,text,cls)=>{
  const e=document.createElement(tag)
  e.textContent=text
  if(cls)e.className=cls
  return e
 }
 const control=(label,handler,cls)=>{
  const b=make('button',label,cls)
  b.type='button'
  b.onclick=async()=>{
   b.disabled=true
   try{await handler()}catch(e){notice(e.message)}finally{b.disabled=false}
  }
  return b
 }
 panel.id='voltBallot'
 friends.id='voltGroup'
 panel.hidden=friends.hidden=true
 get('decision').before(panel)
 box.append(friends)
 let displayed,groupState
 async function reload(trip){
  const v=await api('read')
  if(v.id===trip&&current===trip&&v.revision>=room.revision)sync(v)
 }
 function showBallot(r){
  const v=r.alerts?.ballot
  const key=JSON.stringify([r.id,v])
  if(key===displayed)return
  displayed=key
  panel.replaceChildren()
  panel.hidden=!v
  if(typeof agreementPanel==='function'&&r===room)agreementPanel()
  if(!v)return
  const vote=async act=>{
   await api('tgVote',{choice:v.id,act})
   await reload(r.id)
   notice(act==='apply'?'Общий план обновлён':act==='close'?'Голосование закрыто':'Голос сохранён')
  }
  const list=make('details','')
  list.append(make('summary','Программа дня'))
  for(const s of v.stops)list.append(make('div',s))
  const bar=make('progress','')
  bar.max=v.total;bar.value=v.yes;bar.setAttribute('aria-label','Голосов за')
  const controls=make('div','','voltChoices')
  for(const [act,label,yes] of [['yes','За',1],['no','Против',0]]){
   const b=control(label,()=>vote(act))
   b.setAttribute('aria-pressed',String(v.mine===yes))
   controls.append(b)
  }
  const until=new Date(v.expires).toLocaleTimeString('ru',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'})
  const t=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+(m>=1440?' +'+Math.floor(m/1440):'')
  panel.append(make('small','Новый вариант · голосование до '+until+' мск'),make('b',v.title),
    make('small','Сейчас · '+r.day.slice(5).split('-').reverse().join('.')+' · '+t(r.pin.route.out[0])+' → '+t(r.pin.route.main[1])),list,bar,
    make('div','За '+v.yes+' из '+v.total+' · Против '+v.no+' · Ждём '+(v.total-v.no-v.yes)),controls)
  if(v.canApply)panel.append(control('Обновить общий план',()=>vote('apply'),'voltCommit'))
  else if(v.complete)panel.append(make('small','Все за. Организатор может обновить план.'))
  if(v.canClose)panel.append(control('Закрыть без изменений',()=>vote('close'),'voltCancel'))
 }
 function showFriends(r){
  const a=r.alerts
  const state=JSON.stringify([r.id,r.owner,a?.group,a?.subscribed,a?.ready])
  if(state===groupState)return
  groupState=state
  friends.hidden=!a?.subscribed||!a.ready
  friends.replaceChildren()
  if(friends.hidden)return
  const chat=make('a','Обсудить с Вольтом ↗')
  chat.href='https://t.me/StayaVoltTripBot?start=plan'
  chat.target='_blank';chat.rel='noopener noreferrer'
  friends.append(chat)
  if(!r.owner)return
  if(a.group){
   friends.append(control('Отключить общий чат',async()=>{
    await api('tgUnlink')
    await reload(r.id)
   }))
   return
  }
  const choose=control('Добавить в чат друзей',async()=>{
   const v=await api('tgGroup')
   if(current!==r.id)return
   const link=make('a','Выбрать чат в Telegram ↗')
   link.href=v.url;link.target='_blank';link.rel='noopener noreferrer'
   const hint=make('small','Все в чате увидят программу и счёт голосования. Личные календари останутся скрыты. Ссылка действует 10 минут.')
   choose.replaceWith(hint,link)
   setTimeout(()=>{if(link.isConnected){hint.remove();link.replaceWith(choose)}},600000)
  })
  friends.append(choose)
 }
 window.voltAlerts=r=>{
  showBallot(r);showFriends(r)
  const a=r.alerts
  if(current!==r.id||!a||a.subscribed||!a.ready)reset()
  current=r.id
  const linked=r.people.some(x=>x.mine&&x.linked)
  get('voltPermission').hidden=!a||!linked
  if(!allow.disabled)allow.checked=!!a?.permitted
  box.hidden=!a||(!a.ready&&!a.subscribed)
  if(box.hidden)return
  box.classList.toggle('live',a.subscribed)
  get('voltTitle').textContent=a.subscribed?'Вольт на связи':'Вольт в Telegram'
  const count=a.count?'Календари в фоне · '+a.count+'.':'Проверку календаря можно включить в «Компании».'
  const warning={calendar:'Не все календари ответили.',weather:'Пока нет прогноза на прогулку.',telegram:'Есть задержка доставки.',retry:'Повторю проверку позже.'}[a.issue]
  const checked=a.checked?new Date(a.checked).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'})+' мск':''
  get('voltHint').textContent=!a.ready?'Проверки на паузе. Сохрани новый маршрут.':a.subscribed?
   [warning||'Сверяю погоду и время каждые 30 минут.','После согласия всех напомню о выходе туда и обратно. До вокзала 30 мин + 15 на посадку. Изменить в боте — /road 40.',count,checked&&'Последняя проверка в '+checked].filter(Boolean).join(' '):
   'Если помешают осадки или изменятся планы друзей, предложу другой маршрут или дату.'
  connect.hidden=!!expires
  connect.textContent=a.subscribed?'Отключить':'Подключить Telegram'
  if(expires)get('voltHint').textContent='Личная ссылка действует 10 минут.'
 }
 allow.onchange=async()=>{
  const trip=current
  allow.disabled=true
  try{
   const v=await api('tgConsent',{enable:allow.checked})
   if(current===trip){room.alerts=v.alerts;notice(v.alerts.permitted?'Фоновая проверка разрешена':'Фоновая проверка отключена')}
  }catch(e){notice(e.message)}
  finally{allow.disabled=false;window.voltAlerts(room)}
 }
 connect.onclick=async()=>{
  const trip=current,off=room.alerts?.subscribed
  connect.disabled=true
  reset()
  try{
   const v=await api(off?'tgOff':'tgLink')
   if(trip!==current)return
   if(off){room.alerts=v.alerts;notice('Уведомления об этой поездке отключены')}
   else{
    expires=Date.now()+600000
    open.href=v.url;open.hidden=backup.hidden=false
    explain('В чате с Вольтом нажми «Начать».')
    timer=setTimeout(()=>{reset();explain('Срок ссылки вышел. Запроси новую.');window.voltAlerts(room)},600000)
   }
  }catch(e){explain(e.message)}
  finally{connect.disabled=false;window.voltAlerts(room)}
 }
})()
