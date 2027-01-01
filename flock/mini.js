;(()=>{
 const get=id=>document.getElementById(id)
 const data=new URLSearchParams(location.hash.slice(1)).get('tgWebAppData')
 const invite=new URLSearchParams(location.search).get('join')
 const wanted=new URLSearchParams(location.search).get('trip')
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
 function status(t){
  get('status').textContent=t
  get('status').hidden=!t
 }
 function el(tag,text){
  const x=document.createElement(tag)
  x.textContent=text
  return x
 }
 const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long',timeZone:'Europe/Moscow'})
 function view(r,token){
  page('route')
  get('trips').hidden=get('home').hidden=true
  status('')
  get('route').hidden=false
  get('where').textContent=r.city
  get('when').textContent=date(r.day)+' · '+r.count+' чел.'
  get('times').replaceChildren()
  r.legs.forEach(([a,b],i)=>{
   const section=el('div',legLabel(r,i))
   section.append(el('strong',a+' → '+b))
   get('times').append(section)
  })
  get('fare').textContent=r.fare?'≈ '+r.fare.toLocaleString('ru-RU')+' ₽ за поезда туда и обратно на человека':'Цена билетов уточняется у перевозчика'
  trainDetails(get('route').querySelector('.ticket'),r)
  get('stops').replaceChildren()
  for(const x of r.stops){
   const row=el('li',''),label=el('div',x.name)
   label.append(el('small',[x.duration?x.duration+' мин':'',Number.isFinite(x.walk)&&x.walk>0?'пешком до места '+x.walk+' мин':''].filter(Boolean).join(' · ')))
   row.append(el('time',x.at),label)
   get('stops').append(row)
  }
  get('edit').href='./#'+encodeURIComponent(r.id)
  get('edit').onclick=()=>{
   sessionStorage.setItem('voltTrip:'+r.id,token)
   sessionStorage.setItem('voltPlan',r.id)
  }
  window.scrollTo(0,0)
 }
 const main=get('planner'),clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 const dayShift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
 const parts=(tag,cls,...items)=>{const x=document.createElement(tag);x.className=cls;x.append(...items);return x}
 const div=(cls,...items)=>parts('div',cls,...items)
 const hint=t=>parts('p','hint',t)
 const btn=(txt,fn,cls='minor')=>{
  const b=parts('button',cls,txt)
  b.type='button';b.onclick=fn
  return b
 }
 const toast=t=>{
  clearTimeout(timer);get('toast').textContent=t;get('toast').hidden=false
  timer=setTimeout(()=>get('toast').hidden=true,3500)
 }
 const header=(step,title,accent,pose)=>{
  const hero=div('stephead '+pose,parts('h1','',title,el('span',accent)),div('wolf'))
  if(step)hero.append(parts('small','kicker',step))
  return hero
 }
 let session,token,active,mode,locked=false,polling=false,seq=0
 const api=async(op,x={},retry=true)=>{
  const response=await fetch('mini',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,ticket:session?.ticket,...x}),signal:AbortSignal.timeout(op==='build'?65000:20000)})
  if(response.status===401&&retry&&op!=='open'){
   session=await api('open',{data},false)
   return api(op,x,false)
  }
  const result=await response.json()
  if(!response.ok)throw Object.assign(Error(result.error||'Не получилось обновить поездку.'),{status:response.status})
  return result
 }
 function page(name,keep=false){
  mode=name;seq++
  clearTimeout(timer);get('toast').hidden=true
  for(const id of ['planner','route','trips','home'])get(id).hidden=id!==name
  get('askHome').append(get('quickPlan'))
  main.replaceChildren();status('')
  if(!keep)window.scrollTo(0,0)
 }
 async function run(label,fn){
  if(locked)return
  locked=true;status('')
  get('progress').textContent=label
  get('busy').hidden=!label
  try{await fn()}
  catch(err){
   if(err.status===409&&active)await api('read',{code:active.code}).then(x=>room(x)).catch(()=>{})
   const msg=err.status?err.message:'Связь прервалась. Проверь «Мои поездки» или повтори попытку.'
   status(msg);toast(msg)
   if(err.status===401){get('openBot').hidden=false;get('newTrip').hidden=true}
   if(!mode){
    page('home');status(msg)
    if(!session){
     guestSetup()
     get('newTrip').hidden=true
     get('openBot').hidden=false
    }else{
     get('list').replaceChildren(btn('Обновить поездки',reload))
     get('trips').hidden=false
    }
   }
  }finally{locked=false;get('busy').hidden=true}
 }
 function home(items){
  page('home');active=null;token=items.token
  get('newTrip').disabled=false
  if(choice)resetRequest()
  initFields(session)
  const list=get('list')
  list.replaceChildren()
  for(const d of items.drafts){
   const b=btn('',()=>run('Загружаю ответы…',async()=>room(await api('read',{code:d.code}))))
   b.className='tripRow '+(d.voting?'poll':'draft')
   b.append(parts('span','',date(d.day),el('small',(d.voting?'Голосование':'Собираем ответы')+' · '+d.count+' чел.')))
   list.append(b)
  }
  for(const r of items.rooms){
   const b=btn('',()=>view(r,token))
   b.className='tripRow saved'
   b.append(postcard(session.cities.indexOf(r.city)))
   b.append(parts('span','',r.city+' · '+date(r.day),el('small',r.legs[0][0]+' → '+r.legs[1][1]+' · '+r.count+' чел.')))
   list.append(b)
  }
  const n=list.children.length
  get('trips').hidden=!n
  if(n>3){
   const overflow=Array.from(list.children).slice(3)
   overflow.forEach(b=>b.hidden=true)
   const more=btn('Ещё поездки · '+overflow.length,()=>{more.remove();overflow.forEach(b=>b.hidden=false)})
   list.append(more)
  }
 }
 const reload=()=>run('Открываю поездки…',async()=>home(await api('list')))
 get('back').onclick=reload
 get('again').onclick=()=>{resetRequest();reload()}
 const topbar=(label,fn=reload)=>btn(label,fn,'back')
 function editor(d,seed=null){
  page('planner');active=d
  const me=d?.people?.find(x=>x.me)
  const defaults=me||seed
  const tomorrow=dayShift(session.today,1),last=dayShift(session.today,29)
  const chosen=new Set(defaults?.interests||[]),cities=new Set(defaults?.cities||[])
  const form=parts('form','survey')
  const field=(label,input)=>parts('label','field',label,input)
  const input=(type,value)=>{const x=document.createElement('input');x.type=type;x.value=value;return x}
  const name=input('text',me?.name||'')
  name.maxLength=24;name.placeholder='Имя или ник';name.autocomplete='given-name'
  const day=input('date',d?.day||seed?.day||tomorrow)
  day.min=tomorrow;day.max=last;day.required=true
  const start=input('time',clock(defaults?.from??480)),end=input('time',clock(defaults?.to??1260))
  start.required=end.required=true
  main.append(topbar(d&&!d.guest?'К поездке':'Мои поездки',d&&!d.guest?()=>room(d):reload),
   header(d?date(d.day):'',d?'Твой ':'Новая ',d?'ответ':'поездка',d?'reply':'create'))
  if(seed)main.append(hint('Взял город, часы и интересы из твоего плана. После ответов друзей подберу варианты для всех.'))
  if(d?.guest)main.append(hint('Тебя пригласили в поездку · уже '+d.count+' чел.'))
  if(!d)form.append(field('Дата поездки',day))
  form.append(div('timeset',field('Выезд после',start),field('Домой до',end)),hint('Время московское. Поездка на один день.'))
  const chips=div('chips interests')
  for(const [i,t] of session.tags.entries()){
   const b=btn(t,()=>{
    if(chosen.has(i))chosen.delete(i);else chosen.add(i)
    b.setAttribute('aria-pressed',chosen.has(i))
   },'chip')
   b.dataset.interest=t
   b.setAttribute('aria-pressed',chosen.has(i));chips.append(b)
  }
  form.append(el('h3','Что тебе интересно?'),chips)
  const picks=div('chips'),toggle=el('summary',''),dest=parts('details','citypick',toggle,picks)
  const caption=()=>toggle.textContent=cities.size?Array.from(cities,i=>session.cities[i]).join(', '):'Город на выбор Вольта'
  caption();picks.append(hint('До трёх пожеланий. Если нет удобных поездов, предложу другие города.'))
  session.cities.forEach((t,i)=>{
   const b=btn(t,()=>{
    if(cities.has(i))cities.delete(i)
    else if(cities.size<3)cities.add(i)
    else return toast('Можно отметить до трёх городов.')
    b.setAttribute('aria-pressed',cities.has(i));caption()
   },'chip')
   b.setAttribute('aria-pressed',cities.has(i));picks.append(b)
  })
  const errors=parts('p','error');errors.setAttribute('role','alert')
  const send=parts('button','cta',me?'Сохранить ответ':d?'Присоединиться':'Создать поездку')
  send.type='submit'
  form.addEventListener('input',()=>{errors.textContent=''})
  form.append(dest,field('Как тебя зовут?',name),hint('Имя, часы и интересы увидят участники поездки.'),errors,send)
  form.onsubmit=e=>{
   e.preventDefault()
   const from=start.valueAsNumber/60000,to=end.valueAsNumber/60000
   if(to-from<180){errors.textContent='Оставь минимум 3 часа на дорогу и прогулку.';return}
   errors.textContent=''
   run('Сохраняю ответ…',async()=>{
    const result=await api(d?'respond':'create',{code:d?.code,day:day.value,from,to,name:name.value.trim(),cities:[...cities],interests:[...chosen]})
    room(result);if(me)toast('Ответ сохранён')
   })
  }
  main.append(form)
 }
 get('newTrip').onclick=()=>{if(session&&!locked)editor(null)}
 function inviteBar(d){
  const link='https://t.me/StayaVoltTripBot?start=join_'+d.code
  const share=parts('a',d.count===1?'main':'moreFriends',d.count===1?'Позвать друзей':'Пригласить ещё')
  share.href='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('Поездка из Москвы · '+date(d.day))
  share.target='_blank';share.rel='noopener noreferrer'
  const copy=btn('Скопировать ссылку',async()=>{
   try{await navigator.clipboard.writeText(link);toast('Ссылка скопирована')}
   catch{fallback.hidden=false;fallback.select()}
  },'copyLink')
  const fallback=document.createElement('input')
  fallback.readOnly=true;fallback.hidden=true;fallback.value=link
  fallback.setAttribute('aria-label','Приглашение')
  return div('share',share,copy,fallback,hint('По ссылке можно присоединиться до начала подбора. До 12 человек.'))
 }
 function askConfirmation(label,message,fn){
  const block=div('closeRow')
  const first=btn(label,()=>{
   block.replaceChildren(hint(message),div('pair',btn('Назад',()=>block.replaceChildren(first)),btn('Подтвердить',fn,'warn')))
  },'quiet')
  block.append(first);return block
 }
 // The same landmarks as the website's city guide. Only these fixed paths go into the SVG.
 const buildings=[
  'M72 99V61h56v38M85 61V48h30v13M89 48Q77 40 100 23q23 17 11 25M100 23V12m-5 5h10M95 99V79q5-10 10 0v20',
  'M74 99V51h52v48M70 51l30-34 30 34ZM90 99V82a10 10 0 0 1 20 0v17M83 61h5m9 0h5m9 0h5',
  'M55 99V58h90v41M51 58l49-23 49 23ZM69 72v13m14-13v13m34-13v13m14-13v13m-31-13v27',
  'M39 99h122M56 99V65h88v34M64 99a17 17 0 0 1 34 0m4 0a17 17 0 0 1 34 0M52 57h96'
 ]
 function postcard(index){
  const path=buildings[[0,1,2,2,1,1,0,1,0,0,3,2,2,1,0,1,0,2][index]??3]
  const art=div('postcard')
  art.innerHTML='<svg aria-hidden="true" viewBox="0 0 200 120"><circle cx="'+(index%2?68:132)+'" cy="49" r="30"/><path d="M25 99h150M43 99V75m-9 0 9-20 9 20ZM157 99V81m-8 0 8-17 8 17Z"/><path d="'+path+'"/></svg>'
  return art
 }
 function room(d,keep=false){
  if(d.saved){active=null;view(d.saved,token);return}
  if(d.guest&&d.phase==='collect'&&d.count<12){editor(d);return}
  const y=window.scrollY
  const expanded=new Set(Array.from(main.querySelectorAll('details[open]'),x=>x.dataset.key))
  page('planner',keep);active=d
  main.append(topbar('Мои поездки'))
  if(d.guest){
   main.append(header(date(d.day),'Приём ','закрыт','closed'),hint(d.phase==='saved'?'Маршрут уже сохранён.':'Попроси организатора открыть сбор ответов или прислать новую ссылку.'))
   return
  }
  mode='room'
  const act=(op,args={},msg='')=>run(msg,async()=>{
   const result=await api(op,{rev:d.rev,code:d.code,round:d.round,...args})
   if(result.closed){home(await api('list'));return}
   room(result,op==='vote')
   if(op==='save')toast('План сохранён у всех участников')
  })
  const start=Math.max(...d.people.map(p=>p.from)),end=Math.min(...d.people.map(p=>p.to))
  const fits=end-start>=180
  const votes=d.people.filter(x=>x.voted).length
  const voting=d.phase==='vote'
  main.append(header(date(d.day),voting?'Куда ':'Кто ',voting?'едем?':'едет?',voting?'ballot':'crew'))
  const names=div('roster')
  d.people.forEach((p,i)=>{
   const description=p.interests.map(x=>session.tags[x]).concat(p.cities.map(x=>session.cities[x])).join(' · ')
   const line=div('person',el('b',p.name+(p.me?' · ты':'')+(i===0?' · организатор':'')),el('time',clock(p.from)+'–'+clock(p.to)))
   line.append(el('small',(description||'Любые интересы')+(voting?(p.voted?' · голос учтён':' · ждём голос'):'')))
   names.append(line)
  })
  const common=div(fits?'common':'common problem',el('small',d.count===1?'Твоё время':'Общее время'),el('strong',fits?clock(start)+'–'+clock(end):'Меньше 3 часов'))
  if(!voting){
   main.append(common,names,btn('Изменить мой ответ',()=>editor(d),'textAction'))
   if(!fits)main.append(hint('Нужно хотя бы 3 общих часа. Проверьте выезд и возвращение.'))
   if(d.owner&&d.count===1)main.append(inviteBar(d))
   if(d.owner){
    const build=btn(d.count===1?'Подобрать для себя':'Собрать маршруты',()=>act('build',{},'Сверяю поезда, погоду и время в пути…'),d.count===1?'outline':'cta')
    build.disabled=!fits
    main.append(build)
    if(d.count>1){
     main.append(hint('Запусти подбор, когда все ответят. После этого откроется голосование.'))
     if(d.count<12){
      const more=parts('details','more',el('summary','Позвать ещё друзей'),inviteBar(d))
      more.dataset.key='invite';main.append(more)
     }
    }
   }else main.append(hint('Организатор запустит подбор. Варианты появятся здесь автоматически.'))
  }else{
   const roster=parts('details','voters',parts('summary','','Участники · '+d.count,el('time',clock(start)+'–'+clock(end))),names)
   roster.dataset.key='roster'
   main.append(roster,div('votehint',el('b',d.count===1?'Выбери подходящий маршрут':'Проголосовали '+votes+' из '+d.count),hint('Отметь все подходящие варианты. Повторное нажатие снимает голос.')))
   d.options.forEach((r,i)=>{
    const ok=r.votes===d.count
    const card=parts('article','candidate'+(r.selected?' chosen':''))
    const index=session.cities.indexOf(r.city)
    if(index>=0)card.append(postcard(index))
    card.append(div('line',el('h3',r.city),el('b',r.votes+' / '+d.count)),
     div('train',r.legs[0][0]+' → '+r.legs[1][1],el('span',r.temperature?r.temperature.join('…').replaceAll('-','−')+' °C':'')),
     hint('В городе '+r.legs[0][1]+'–'+r.legs[1][0]+(r.fare?' · ≈ '+r.fare+' ₽ за поезда':' · цена уточняется')))
    const body=parts('details','stops',el('summary','Программа · '+r.stops.length+([' место',' места',' места',' места'][r.stops.length-1]||' мест')))
    body.dataset.key=d.round+i
    for(const x of r.stops)body.append(div('place',el('time',x.at),el('span',x.name)))
    card.append(parts('p','sample',r.stops.map(x=>x.name).filter(x=>x!=='Обед').slice(0,2).join(' → ')),body)
    const on=btn(r.selected?'Мне подходит':'Проголосовать',()=>act('vote',{index:i,yes:!r.selected}),'vote')
    on.setAttribute('aria-pressed',r.selected)
    on.setAttribute('aria-label',(r.selected?'Снять голос · ':'Проголосовать · ')+r.city)
    card.append(on)
    if(ok&&d.owner){
     const save=btn('Сохранить маршрут',()=>act('save',{index:i},'Проверяю поезда и сохраняю план…'),'cta')
     save.setAttribute('aria-label','Сохранить маршрут · '+r.city)
     card.append(save)
    }
    else if(ok)card.append(hint('Все согласны. Ждём сохранения организатором.'))
    main.append(card)
   })
   if(!d.options.some(r=>r.votes===d.count)&&d.count>1)main.append(hint(votes===d.count?'Пока нет общего варианта. Можно добавить голос или изменить пожелания.':'Для сохранения нужен маршрут, который выбрали все.'))
   if(d.owner)main.append(askConfirmation('Вернуться к ответам','Голоса сбросятся. Ответы друзей останутся.',()=>act('reset')))
   else main.append(hint('Нужно поменять время? Попроси организатора снова открыть сбор ответов.'))
  }
  main.append(askConfirmation(d.owner?'Закрыть поездку':'Я не еду',d.owner?'Черновик и ссылка станут недоступны для всех.':'Твой ответ и голоса будут удалены из этой поездки.',()=>act(d.owner?'cancel':'leave')))
  if(keep){
   for(const item of main.querySelectorAll('details'))if(expanded.has(item.dataset.key))item.open=true
   window.scrollTo(0,y)
  }
 }
 async function refresh(){
  if(document.hidden||locked||mode!=='room'||polling||!active)return
  const n=seq;polling=true
  try{
   const next=await api('read',{code:active.code})
   if(seq!==n||locked)return
   if(next.saved||next.rev!==active.rev)room(next,true)
   else status('')
  }catch(e){
   if(seq!==n||locked)return
   if(e.status===404){reload();toast(e.message)}
   else status(e.status?e.message:'Обновлю ответы, когда вернётся связь.')
  }finally{polling=false}
 }
 setInterval(refresh,5000)
 document.addEventListener('visibilitychange',refresh)
 // Personal searches use the website's route engine. A group draft never becomes
 // the target of a personal refinement or save.
 const form=get('quickPlan'),question=get('question'),town=get('askCity'),day=get('askDay')
 const from=get('askFrom'),to=get('askTo'),cap=get('askCap'),send=get('sendQ')
 const initialPlaceholder=question.placeholder
 const shortDay=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'})
 let catalog,choice,choices=[],lastText='',guestToken
 function legLabel(r,i){
  return i?'В Москву':r.kind==='outside'?'Из Лобни':'Из Москвы'
 }
 function trainDetails(ticket,{station,kind,numbers,backup}){
  ticket.querySelector('.connections')?.remove()
  const details=parts('details','connections',el('summary','Подробнее о поездах'))
  if(kind==='outside')details.append(hint('До Лобни добираешься самостоятельно. Обратно поезд идёт на Савёловский вокзал в Москве.'))
  else if(station&&station!=='Москва')details.append(hint((kind==='rail'?'Поезд дальнего следования · ':'')+station+' вокзал'))
  const trains=(numbers||[]).map((n,i)=>n?(i?'Обратно':'Туда')+' № '+n:'').filter(Boolean)
  if(trains.length)details.append(hint(trains.join(' · ')))
  if(backup)details.append(hint('Запасной обратно'+(backup[2]?' № '+backup[2]:'')+' · '+clock(backup[0])+' → '+clock(backup[1])))
  if(details.childElementCount>1)ticket.append(details)
 }
 function budgetNote({draft:r,ideas=[]}){
  const {cap}=r.budget||{}
  if(cap==null)return ''
  const amounts=[r.route.out[3],r.route.main[3]]
  const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽'
  for(const stop of [...r.program,...ideas]){
   const show=stop.link&&r.sessions?.find(x=>x.url===stop.link&&x.at===stop.at)
   const price=String(show?.price||'').replace(/\s/g,'').match(/^(?:от)?(\d+)(?:[-–—]\d+)?(?:₽|руб)/i)
   if(price)amounts.push(Number(price[1]))
  }
  const known=amounts.filter(Number.isFinite)
  if(!known.length)return 'Лимит '+money(cap)+' на человека. Цен пока нет, проверить бюджет не удалось.'
  const sum=known.reduce((a,b)=>a+b,0)
  return (sum>cap?'Уже выше лимита на '+money(sum-cap):'Известные расходы от '+money(sum)+' из '+money(cap))+' на человека. Расходы без цены не учтены.'
 }
 function defaults(){
  town.value=''
  day.value=dayShift(catalog.today,1)
  from.value='08:00';to.value='21:00';cap.value=''
 }
 function initFields(opts){
  if(!catalog){
   catalog=opts
   opts.cities.forEach((c,i)=>town.add(new Option(c,String(i))))
   day.min=opts.today;day.max=dayShift(opts.today,29)
   defaults()
  }
  send.disabled=false
  captions()
 }
 function captions(){
  get('townCaption').textContent=town.selectedOptions[0]?.textContent||'На выбор Вольта'
  get('dayCaption').textContent=day.value?shortDay.format(Date.parse(day.value)).replace('.',''):'Дата'
  get('hourCaption').textContent=(from.value||'—')+' – '+(to.value||'—')
  get('capCaption').textContent=cap.value?'До '+Number(cap.value).toLocaleString('ru-RU')+' ₽':'Бюджет'
 }
 function resetRequest(){
  choices=[];choice=null;lastText=''
  question.value=''
  question.placeholder=initialPlaceholder
  expand()
  get('askError').textContent=''
  get('examples').hidden=false
  form.querySelector('.promptLabel').textContent='Напиши Вольту'
  send.setAttribute('aria-label','Собрать маршрут')
  if(catalog){defaults();captions()}
 }
 function pickValues(x){
  const {draft,personal}=x
  town.value=String(draft.city)
  day.value=draft.day
  from.value=clock(personal.from)
  to.value=clock(personal.to)
  cap.value=draft.budget?.cap??''
  captions()
 }
 function groupFromChoice(){
  const {draft,personal}=choice
  editor(null,{day:draft.day,from:personal.from,to:personal.to,
   interests:personal.interests.filter(i=>i<session.tags.length),cities:[draft.city]})
 }
 function leaveResults(){
  resetRequest()
  if(session)reload()
  else page('home')
 }
 function display(x){
  page('planner');active=null
  choice=x
  pickValues(x)
  const {draft:r}=x
  const {out,main:back,kind,station}=r.route
  main.append(topbar('Новый запрос',leaveResults),header('','План ','поездки','routeTitle'))
  if(choices.length>1){
   const variants=div('variants')
   variants.setAttribute('role','group')
   variants.setAttribute('aria-label','Варианты поездки')
   choices.forEach((alt,i)=>{
    const name=alt.draft.route.name||catalog.cities[alt.draft.city]
    const button=btn('',()=>display(alt),'variant')
    button.append(el('b',name),el('small',clock(alt.draft.route.out[0])+' – '+clock(alt.draft.route.main[1])))
    button.setAttribute('aria-pressed',String(alt===x))
    variants.append(button)
   })
   main.append(variants)
  }
  const trains=div('times')
  for(const [i,t] of [out,back].entries())trains.append(div('',legLabel(r.route,i),el('strong',clock(t[0])+' → '+clock(t[1]))))
  const fare=[out[3],back[3]].every(Number.isFinite)?'≈ '+Math.round(out[3]+back[3]).toLocaleString('ru-RU')+' ₽ за поезда туда и обратно':'Стоимость билетов уточни у перевозчика'
  const ticket=div('ticket',el('h2',catalog.cities[r.city]),div('when',date(r.day)),trains,parts('p','fare',fare))
  const note=budgetNote(x)
  if(note)ticket.append(hint(note))
  trainDetails(ticket,{station,kind,numbers:[out[2],back[2]],backup:r.route.alt})
  main.append(ticket)
  if(r.missing?.length)main.append(parts('p','missing','Не вошло в план · '+r.missing.join(', ')))
  const actions=div('planActions')
  if(session){
   const save=btn('Сохранить план',saveChoice,'cta')
   save.id='saveSolo'
   actions.append(save)
  }else{
   const link=parts('a','main','Открыть Вольта в Telegram')
   link.href=get('openBot').href
   actions.append(link)
  }
  actions.append(btn('Уточнить',()=>{question.focus();form.scrollIntoView({block:'center'})},'outline'))
  main.append(actions)
  const list=parts('ol','timeline')
  const entries=[...r.program,...(x.ideas||[])].sort((a,b)=>a.at-b.at)
  for(const item of entries){
   const line=div('',item.note)
   const meta=[item.duration?item.duration+' мин':'',item.walkMinutes?'пешком до места '+item.walkMinutes+' мин':'',item.info&&!/https?:/i.test(item.info)?item.info:''].filter(Boolean)
   if(meta.length)line.append(el('small',meta.join(' · ')))
   list.append(parts('li','',el('time',clock(item.at)),line))
  }
  main.append(div('headrow',el('h2','Программа дня'),el('span','мск')),list)
  form.querySelector('.promptLabel').textContent='Уточни план'
  question.placeholder='Например, выезд после 10:00, домой до 19:00'
  send.setAttribute('aria-label','Пересчитать маршрут')
  get('examples').hidden=true
  main.append(form)
  if(session&&r.day>session.today&&x.personal.to-x.personal.from>=180){
   main.append(btn('Собрать компанию на эту дату',groupFromChoice,'groupFrom outline'))
  }
 }
 async function plannerRequest(args){
  const response=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({...args,token:session?token:guestToken,test:!session}),signal:AbortSignal.timeout(65000)})
  const result=await response.json()
  if(!response.ok||result.error)throw Object.assign(Error(result.error||'Вольт не ответил. Попробуй ещё раз.'),{status:response.status})
  return result
 }
 async function guestSetup(){
  guestToken=crypto.randomUUID()
  try{initFields(await plannerRequest({op:'options'}))}
  catch{status('Не удалось открыть подбор. Проверь соединение и открой приложение заново.')}
 }
 function saveChoice(){
  if(!choice||!session)return
  run('Сохраняю в «Мои поездки»…',async()=>{
   const accept=()=>plannerRequest({op:'accept',draftId:choice.draftId,miniTicket:session.ticket})
   let saved
   try{saved=await accept()}catch(err){
    if(err.status!==401)throw err
    session=await api('open',{data},false)
    saved=await accept()
   }
   // The plan is already committed. A failed refresh must not prompt another accept.
   resetRequest()
   let items
   try{items=await api('list')}catch{
    page('home')
    get('list').replaceChildren(btn('Обновить поездки',reload))
    get('trips').hidden=false
    status('План сохранён. Обнови «Мои поездки», чтобы открыть его.')
    return
   }
   const trip=items.rooms.find(r=>r.id===saved.id)
   if(trip)view(trip,items.token)
   else home(items)
   toast('План сохранён в «Моих поездках»')
  })
 }
 form.addEventListener('input',()=>{get('askError').textContent='';captions()})
 form.addEventListener('change',captions)
 for(const node of form.querySelectorAll('[data-text]')){
  node.onclick=()=>{question.value=node.dataset.text;question.focus();get('askError').textContent=''}
 }
 const toggles=[get('hours'),get('budget')]
 function expand(id){
  for(const b of toggles){
   b.setAttribute('aria-expanded',String(b.id===id))
   get(b.getAttribute('aria-controls')).hidden=b.id!==id
  }
 }
 for(const b of toggles)b.onclick=()=>expand(b.getAttribute('aria-expanded')==='true'?null:b.id)
 form.addEventListener('invalid',e=>{
  if(e.target===cap)expand('budget')
  if(e.target===from||e.target===to)expand('hours')
 },true)
 question.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.repeat){e.preventDefault();if(!send.disabled)form.requestSubmit()}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(locked||!catalog||send.disabled)return
  const error=get('askError')
  error.textContent=''
  if(from.value>=to.value){expand('hours');error.textContent='Возвращение должно быть позже выезда.';return}
  const text=question.value.trim()||'Подбери маршрут на день'
  const previous=choice?.draft
  const context={city:Number(town.value),auto:town.value==='',day:day.value,from:from.value,to:to.value,
   minimum:choice?.personal.walk||180,maximum:choice?.personal.limit||43200,interests:choice?.personal.interests||[],
   budget:cap.value?{cap:cap.valueAsNumber}:{}}
  const history=previous?[lastText.slice(0,220),(catalog.cities[previous.city]+' '+previous.day+' '+previous.program.map(p=>p.note).join(', ')).slice(0,220)]:[]
  question.blur();send.disabled=true
  try{
   await run('Сверяю расписание, места и время в пути…',async()=>{
    const result=await plannerRequest({op:'ask',question:text,context,previous:choice?.draftId,history})
    choices=[result,...(result.variants||[])]
    lastText=text
    question.value=''
    expand()
    display(result)
   })
  }finally{
   send.disabled=false
   if(get('status').textContent){
    error.textContent=get('status').textContent
    status('');get('toast').hidden=true
    error.scrollIntoView({block:'nearest'})
   }
  }
 }
 get('newTrip').disabled=true
 if(!data){
  guestSetup()
  if(invite&&/^[A-Za-z0-9_-]{24}$/.test(invite))get('openBot').href='https://t.me/StayaVoltTripBot?start=join_'+invite
  get('newTrip').hidden=true;get('openBot').hidden=false
  if(wanted||invite)status('Открой приглашение в Telegram.')
  return
 }
 // The read-only launcher on servers without the group planner links to saved trips.
 async function chatTrips(){
  page('home')
  get('newTrip').hidden=true
  get('openBot').hidden=true
  const group=document.querySelector('#home .secondary')
  group.className='main'
  group.textContent='Создать поездку в чате'
  get('trips').before(group)
  const response=await fetch('session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data}),signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Object.assign(Error('Открой «Стаю» заново в Telegram.'),{status:response.status})
  const items=await response.json()
  const list=get('list')
  list.replaceChildren()
  for(const r of items.rooms){
   const a=el('a',r.label)
   a.href='./#'+encodeURIComponent(r.id)
   a.onclick=()=>sessionStorage.setItem('voltTrip:'+r.id,items.token)
   list.append(a)
  }
  get('trips').hidden=!items.rooms.length
 }
 get('home').hidden=true
 run('Загружаю поездки…',async()=>{
  try{session=await api('open',{data})}
  catch(err){
   if(err.status===404){guestSetup();return chatTrips()}
   throw err
  }
  const items=await api('list')
  token=items.token
  initFields(session)
  get('newTrip').disabled=false
  if(invite){
   try{room(await api('read',{code:invite}))}
   catch(e){home(items);status(e.status?e.message:'Не удалось открыть приглашение. Попробуй ещё раз.')}
   return
  }
  const selected=items.rooms.find(r=>r.id===wanted)
  if(selected){view(selected,token);return}
  home(items)
  if(wanted)status('Поездка уже недоступна. Выбери другую или собери новую.')
 })
})()
