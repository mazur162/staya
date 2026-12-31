const $=x=>document.getElementById(x),time=n=>(n>=1440?'+'+Math.floor(n/1440)+' дн. ':'')+[Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':'),min=id=>{let [h,m]=$(id).value.split(':');return +h*60 + +m},date=d=>d.split('-').reverse().join('.')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let id=location.hash.slice(1),token=localStorage.flockToken||=crypto.randomUUID(),room={people:[],ideas:[]},cities=[],view=0,route=null,editing=null,timer,epoch=0,feedSeq=0
let footEnabled=false,selected=[], atlas=[],tags=[],interests=[]
const mapLink=(city,place)=>'https://yandex.ru/maps/?text='+encodeURIComponent(cities[city]+' '+place)
const places=[
 ['Лавра и музей','Прогулка по Блинной горе','Музей советского детства','https://cccp-toys.ru/'],
 ['Кремль и пастила','Коломенский кремль','Музей коломенской пастилы','https://kolomnapastila.ru/museum/'],
 ['Волга и театр','Набережная Степана Разина','Тверской театр драмы','https://tverdrama.ru/afisha/']]

function notice(s,expression='think'){$('notice').dataset.pose=expression;$('notice').hidden=false;$('notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,4800)}
const testMode=new URLSearchParams(location.search).get('test')==='1'
$('qa').hidden=!testMode
function track(step){api('track',{step}).catch(()=>{})}
function recent(){
 const list=JSON.parse(localStorage.stayaRecent||'[]').filter(x=>x.expires>Date.now())
 if(room.id&&room.people.some(p=>p.mine)){
 const item={id:room.id,day:room.day,qa:room.qa,expires:room.expires,city:room.pin?.city}
 localStorage.stayaRecent=JSON.stringify([item,...list.filter(x=>x.id!==room.id)].slice(0,8))
 }
 $('historyList').replaceChildren()
 for(const x of list.filter(x=>x.id!==id)){
 const a=document.createElement('a')
 a.href='./'+(x.qa?'?test=1':'')+'#'+encodeURIComponent(x.id)
 a.textContent=(x.qa?'Тест · ':'')+date(x.day)+' · '+(cities[x.city]||'Выбираем город')
 $('historyList').append(a)
 }
 $('recent').hidden=!$('historyList').childElementCount
}
async function api(op,data={}){
 const res=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id,token,test:testMode,revision:room.revision,...data}),signal:AbortSignal.timeout(op==="ask"?130000:80000)})
 if(!res.ok&&res.status>=500)throw Error('Сервис временно недоступен. Повтори через минуту.')
 const v=await res.json();if(v.error){if(v.error.includes('изменил'))track('conflict');throw Error(v.error)};return v
}
const run=fn=>async e=>{e?.preventDefault();try{await fn(e)}catch(err){notice(err.message)}}
const hours=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
function span(id){
 const value=$(id).value.trim()
 if(!value&&id==='limit')return 43200
 const m=value.match(/^(\d{1,3})(?:[:.]([0-5]\d))?$/)
 return m?Number(m[1])*60+Number(m[2]||0):NaN
}
const deadline=()=>min('to')+1440*Math.round((Date.parse($('returnDay').value)-Date.parse($('day').value))/86400000)
function validateTimes(){
 if(!(span('walk')>=1&&span('limit')>=span('walk')&&span('limit')<=43200))throw Error('Укажи время в формате 2:45. Максимум не может быть меньше минимума.')
 if(!(deadline()>min('from')))throw Error('Укажи возвращение после выезда.')
}
function group(){
 const p=room.people.length?room.people:[{from:min('from'),to:deadline(),walk:span('walk'),limit:span('limit'),vote:+$('city').value}]
 const start=Math.max(...p.map(x=>x.from)),end=Math.min(...p.map(x=>x.to))
 const votes=cities.map((_,i)=>room.people.filter(x=>(x.votes||[x.vote]).includes(i)).length)
 const top=Math.max(...votes),leaders=cities.map((_,i)=>i).filter(i=>votes[i]===top)
 const low=Math.max(...p.map(x=>x.walk??room.walk)),high=Math.min(...p.map(x=>x.limit??43200))
 return {start,end,votes,leaders,low,high}
}
function draw(){
 const {start,end,votes,leaders,low,high}=group()
 const durationLabel=value=>{const [h,m]=value.split(':');return /^\d+:\d{2}$/.test(value)?[+h?h+' ч':'',+m?+m+' мин':''].filter(Boolean).join(' ')||'0 мин':value}
 $('lengthText').textContent='В городе от '+durationLabel($('walk').value)+($('limit').value?' до '+durationLabel($('limit').value):'')+' · изменить'
 $('groupHint').hidden=!room.people.length
 $('groupHint').textContent='Группа · '+room.people.length+' чел. · '+time(start)+'–'+time(end)+' · '+(low<=high?'от '+hours(low)+(high<43200?' до '+hours(high):''):'длительности не совпадают')+'. '
 $('groupHint').classList.toggle('mismatch',end<=start||low>high)
 if(end<=start)$('groupHint').textContent='Общего времени нет. Между окнами '+(start-end)+' мин. Нужен запас на дорогу и прогулку.'
 $('tomorrow').hidden=$('weekend').hidden=!!id
 $('count').textContent=room.people.length||''
 $('mode').textContent=id?date(room.day):cities.length+' городов'
 $('people').innerHTML=room.people.map(p=>'<div class="line"><div><b>'+esc(p.name)+(p.mine?' · ты':'')+'</b><small>'+((p.votes||[p.vote]).map(i=>cities[i]).join(', ')||'Любой город')+(p.interests?.length?' · '+p.interests.map(i=>tags[i]).join(', '):'')+'</small></div>'+time(p.from)+'–'+time(p.to)+'</div>').join('')
 $('common').textContent=!(end>start)?'Общего времени нет. Измените границы поездки.':(id?'Все свободны с ':'Поездка с ')+time(start)+' до '+time(end)
 const conflict=!(high>=low&&low>0&&end>start)
 if(!(high>=low&&low>0))$('common').textContent='Длительности не совпадают. Проверь минимум и максимум.'
 else if(!conflict)$('common').textContent+=' · в городе '+(high===43200?'от '+hours(low):hours(low)+'–'+hours(high))
 $('common').className=conflict?'warn':'tag'
 $('browse').value=view
 $('guideCity').value=view
 $('toggleVote').textContent=selected.includes(view)?'✓ Мой голос · отменить':'+ Мой голос за город «'+cities[view]+'»'
 $('toggleVote').setAttribute('aria-pressed',String(selected.includes(view)))
 $('choices').innerHTML=selected.map(i=>'<button type="button" data-unvote="'+i+'">'+cities[i]+' ×</button>').join('')+(selected.length?'<button type="button" id="anywhere">Любой город</button>':'<small>Подходит любой город</small>')+'<button id="moreCity" type="button">+ Город</button>'
 $('ticketCity').hidden=!id||selected.length<2
 const prev=+$('city').value
 $('city').replaceChildren(...selected.map(i=>new Option(cities[i],i)))
 if(selected.includes(prev))$('city').value=prev
 else $('tickets').value=0
 matches()
 $('prefs').innerHTML=tags.map((tag,i)=>'<button type="button" data-tag="'+i+'" aria-pressed="'+interests.includes(i)+'">'+tag+'</button>').join('')
 const shortlist=[...new Set([view,...votes.map((_,i)=>i).sort((a,b)=>votes[b]-votes[a])])].slice(0,3).sort((a,b)=>a-b)
 $('votes').innerHTML=shortlist.map(i=>'<button data-city="'+i+'" aria-pressed="'+(i===view)+'"><span class="poster sheet'+Math.floor(i/3)+' band'+(i%3)+' pic0">'+postcard(i,0)+'</span>'+cities[i]+'<small>'+places[i][0]+'</small><b>'+(votes[i]?'Голосов · '+votes[i]:selected.includes(i)?'Мой голос ✓':'Посмотреть')+'</b></button>').join('')
 const mine=room.people.find(p=>p.mine)
 const timesChanged=mine&&(mine.from!==min('from')||mine.to!==deadline()||(mine.walk??room.walk)!==span('walk')||(mine.limit??43200)!==span('limit'))
 const votesChanged=mine&&JSON.stringify(mine.votes||[mine.vote])!==JSON.stringify(selected)
 $('saveTime').hidden=!timesChanged
 $('saveVotes').hidden=!votesChanged
 const lead=!votes.some(Boolean)?'':leaders.length>1?'Пока ничья. ':'Лидер — '+cities[leaders[0]]+'. '
 $('why').textContent=lead+(votesChanged?'Голоса ещё не сохранены.':mine?'В группе учтены твои сохранённые ответы.':id?'Присоединись к поездке, чтобы друзья увидели твои голоса.':'Можно голосовать за несколько городов.')
 $('save').textContent=!id?'Создать поездку':room.people.some(p=>p.mine)?'Сохранить ответ':'Присоединиться'
 $('leave').hidden=!room.people.some(p=>p.mine)
 $('day').disabled=!!id
 $('ticketLabel').hidden=!id||!selected.length
 $('ticketLabel').firstChild.textContent='Мои билеты · '+places[+$('city').value][2]
 if(!editing)$('submitIdea').textContent=id?'+ Добавить в план':'Создать поездку и добавить'
 $('ideas').innerHTML=room.ideas.slice().sort((a,b)=>a.at-b.at).map(x=>'<div class="line"><div><strong>'+esc(x.note)+'</strong><small>'+cities[x.city]+' · '+time(x.at)+'–'+time(x.at+x.duration)+'</small>'+(x.link?'<a href="'+x.link+'" target="_blank" rel="noopener">Страница события ↗</a>':'')+'</div><button data-edit="'+x.id+'">Изменить</button><button data-remove="'+x.id+'">Убрать</button></div>').join('')
 show()
}
function show(){
 agreementPanel()
 const r=route||room.pin,el=$('plan')
 $('calendar').hidden=!r?.route?.main||r.demo||!!(r.savedRevision&&r.savedRevision!==room.revision)
 if(!r){
  el.innerHTML='<div class="emptyPlan"><strong>Что войдёт в маршрут</strong><ol><li>Электрички туда и обратно</li><li>Места и встречи по времени</li><li>Запас по 30 минут на дорогу до станции и от неё</li></ol><button id="startPlan">Выбрать время и пожелания ↑</button></div>'
  if($('conversation').querySelector('.itinerary')){
   el.innerHTML='<button id="startPlan" class="primary">Открыть маршрут Алисы →</button>'
   $('startPlan').onclick=()=>jump('conversation')
  }else $('startPlan').onclick=()=>jump('assistant')
  return
 }
 const {out,main,alt,name,station,url}=r.route
 const {start,end}=group()
 let s='<h3>'+name+' · '+date(r.day)+'</h3><p>'+(r.demo?'Учебное расписание, не для поездки':r.changed?'Предпросмотр изменений':r.stamp?'Общий сохранённый план · обнови поезда перед выездом':'Расписание Туту · возможен кэш до 15 минут')+'</p>'
 if(!main){
 const a=r.alternative
 el.innerHTML=s+'<p class="warn">Нет пары поездов в выбранное время. '+(a?'Ближайший вариант с нужной длительностью прогулки — выезд в '+time(a.start)+', возвращение в '+time(a.end)+'. Согласуйте новое время с друзьями.':'Сократи прогулку или выбери другой город.')+'</p>';return
 }
 s+='<p class="tag">В городе '+hours(main[0]-out[1]-60)+' · возврат '+date(new Date(Date.parse(r.day)+Math.floor(main[1]/1440)*86400000).toISOString().slice(0,10))+' к '+time(main[1]%1440)+'</p>'
 if(main[1]>=1440)s+='<p>Занятия предложены на первый день. Ночлег и следующие дни планируются отдельно.</p>'
 if(r.savedRevision&&r.savedRevision!==room.revision)s+='<p class="warn">Предыдущая версия · ответы или идеи изменились. Перед выездом пересоберите план. <button id="rebuild">Пересчитать</button></p>'
 if(out[0]<start||main[1]>end)s+='<p class="warn">Поезда не укладываются в новое общее время. Обнови подбор.</p>'
 if(r.ai?.error)s+='<p class="warn">'+esc(r.ai.error)+'</p>'
 else if(r.ai?.sources){
 s+='<div class="aiBox"><strong>Алиса · Alice AI Flash</strong><p>'+esc(r.ai.why)+'</p><details><summary>Источники по городу · '+r.ai.sources.length+'</summary><p>Поиск от '+new Date(r.ai.stamp).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК. Сверь дату, часы работы, сеансы и свободные места у продавца.</p>'+r.ai.sources.map(x=>'<a rel="noopener noreferrer" target="_blank" href="'+encodeURI(x.url).replaceAll('%25','%')+'">'+esc(x.title)+' ↗</a><small>'+esc(x.text)+'</small>').join('')+'</details></div>'
 }
 const row=(t,v)=>'<div class="line routeStop"><time>'+time(t)+'</time><div>'+v+'</div></div>'
 if(r.weather)s+='<p>Прогноз на дату подбора · '+r.weather.low+'…'+r.weather.high+' °C · осадки '+r.weather.rain+'% · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo ↗</a></p>'
 const first=out[1]+30,last=main[0]-returnBuffer(r)
 s+=row(out[0],station+' вокзал · № '+esc(out[2])+'<small>Прибытие в '+time(out[1])+'</small>')
 let cursor=first
 const items=(r.snapshot||room.ideas).concat(r.program||[]).filter(x=>x.city===r.city).sort((a,b)=>a.at-b.at)
 if(!items.length&&!r.program?.length)s+=row(first,places[r.city][1]+'<small>Идея Вольта · до '+time(last)+'</small>')
 for(const x of items){
 const bad=x.at<cursor||x.at+x.duration>last
 s+=row(x.at,esc(x.note)+' · до '+time(x.at+x.duration)+timingInfo(x)+(x.tag?'<small>Вольт · '+x.tag+' · <a target="_blank" rel="noopener" href="'+(x.link||mapLink(r.city,x.note))+'">'+(x.link?'Билеты':'На карте')+' ↗</a></small>':'')+(bad?'<small class="warn">Пересечение или не успеваем к поезду</small>':''))
 cursor=Math.max(cursor,x.at+x.duration)
 }
 if(r.program?.length)s+='<p>Проверь праздничные часы работы и билеты. После изменения идей собери день заново.</p>'
 s+=row(last,'Пора на станцию')+row(main[0],'В Москву · № '+esc(main[2])+'<small>Возвращение в '+time(main[1])+'</small>')
 s+=alt&&alt[1]<=end?row(alt[0],'Запасной поезд · в Москве в '+time(alt[1])):'<p class="warn">Запасного поезда в этом окне нет.</p>'
 if(!r.demo){
 for(const [link,title] of [[r.outUrl,'Туту · расписание туда'],[url,'Туту · расписание обратно']])if(/^https:\/\/(www\.)?tutu\.ru\//.test(link))s+='<a target="_blank" rel="noopener" href="'+encodeURI(link)+'">'+title+' ↗</a>'
 if(!r.stamp)s+='<br><button class="primary" id="pin">Сохранить маршрут для всех</button>'
 }
 if(route&&room.pin)s+=' <button id="back">К общему плану</button>'
 el.innerHTML=s
 if(!r.demo&&(!r.savedRevision||r.savedRevision===room.revision))routeTickets(el,r,partySize(),r.snapshot||room.ideas)
 travelInfo(el,r,items)
 if(!r.demo&&(r.mapDraft||r===room.pin)){
 const previous=route
 mountTripMap(el,r.mapDraft,next=>{
 route={...next.draft,snapshot:next.ideas,mapDraft:next.draftId,changed:true,previous}
 show();jump('result')
 },r.changed?()=>{route=r.previous;show()}:null)
 if(r.changed){
 const accept=document.createElement('button')
 accept.textContent='Сохранить изменения для всех';accept.className='primary'
 accept.onclick=run(async()=>{const v=await api('accept',{draftId:r.mapDraft});route=null;sync(v,true);notice('Общий маршрут обновлён','cheer')})
 el.append(accept)
 }
 }
 if($('rebuild'))$('rebuild').onclick=()=>{$('destination').value=String(r.city);$('chat').requestSubmit()}
 if($('back'))$('back').onclick=()=>{route=null;show()}
 if($('pin'))$('pin').onclick=run(async()=>{if(!id&&!await save())return;if(!requireMember())return;const next=await api('pin',{city:r.city,from:r.from,to:r.to});route=null;sync(next);invite()})
}
let events=[],ticketLink=null
function guideMode(listings){
 $('placesTab').setAttribute('aria-pressed',String(!listings))
 $('eventsTab').setAttribute('aria-pressed',String(listings))
 $('events').classList.toggle('listings',listings)
 window.voltReact?.('fun',true)
}
$('eventsTab').onclick=()=>guideMode(true)
$('placesTab').onclick=()=>guideMode(false)
$('guideCity').onchange=()=>pick(+$('guideCity').value)
async function leisure(){
 const seq=++feedSeq
 const [theme,spot,venue,url]=places[view]
 const target=$('events')
 $('guideCity').value=view
 $('eventsTab').textContent='Афиша · '+date($('day').value).slice(0,5)
 const n=room.people.filter(p=>p.vote===view).reduce((a,p)=>a+p.tickets,0)
 target.innerHTML='<details class="venueInfo"><summary>Часы работы и билеты</summary><a target="_blank" rel="noopener" href="'+url+'">'+venue+' ↗</a><p>'+(view===0?'По обычному графику экскурсии каждый час с 10:00. Уточни сеанс на выбранную дату. ':view===1?'Нужна предварительная запись. ':'')+'Свободные места проверь в кассе. Билетов со слов участников · '+n+'.</p></details><button id="suggest">+ Предложить прогулку</button><div id="sessions"></div>'
 const descriptions=['Прогуляйтесь по исторической части города и найдите детали старой архитектуры.','Здесь можно сбавить темп, пройтись вместе и сделать остановку для отдыха.',[
 'Сравните игрушки разных поколений и найдите знакомые игры из детства.',
 'Познакомьтесь с историей пастилы. Для посещения нужна предварительная запись.',
 'Посмотрите дворцовые интерьеры и живопись областной картинной галереи.',
 'Узнайте, как устроены эксперименты дубненских физиков.',
 'Посмотрите на Александров глазами сестёр Цветаевых.',
 'Рассмотрите, как свет меняет рисунок хрусталя и стекла.',
 'Изучите историю города по находкам археологов.',
 'Сравните старинные планы города и современный Дмитров.',
 'Узнайте, какие сладости подавали к чаю до появления кондитерских фабрик.',
 'Выберите одну выставку, оставив время на прогулку к монастырю.',
 'Пройдите путь от идей Циолковского до первых космических полётов.',
 'Познакомьтесь с историей кимрских сапожников и городских ремёсел.',
 'Загляните в дом, где жил и работал композитор Чайковский.',
 'Узнайте, как менялся Можайск на протяжении веков.',
 'Выберите зал с русской живописью и сравните любимые картины.',
 'Проследите, как менялось мастерство тульских оружейников.',
 'Поднимитесь к мемориалу и посмотрите на долину канала.',
 'Познакомьтесь с историей дороги из Москвы в Петербург.'
 ][view],'Выберите точку для группового снимка и попробуйте снять город с необычного ракурса.']
 $('suggest').hidden=true
 $('suggest').insertAdjacentHTML('beforebegin','<div id="activities">'+atlas[view].slice(1).map((x,i)=>'<div class="activity"><div class="poster sheet'+Math.floor(view/3)+' band'+(view%3)+' pic'+i+'">'+postcard(view,i)+'</div><div><small>'+[tags[0],tags[1],view===16?'История':tags[2],tags[4]][i]+' · ≈ '+[45,45,75,25][i]+' мин</small><h3>'+esc(x)+'</h3><p>'+descriptions[i]+'</p><a target="_blank" rel="noopener" href="'+mapLink(view,x)+'">На карте ↗</a> <button data-spot="'+i+'">+ В план</button></div></div>').join('')+'</div>')
 $('activities').onclick=e=>{const i=e.target.dataset.spot;if(i!==undefined)fill({note:atlas[view][+i+1],city:view,at:720,duration:[45,45,75,25][i]})}
 $('suggest').onclick=()=>fill({note:spot,city:view,at:12*60,duration:60})
 events=[]
 target.prepend($('sessions'))
 guideMode($('eventsTab').getAttribute('aria-pressed')==='true')
 $('sessions').textContent='Сверяю афишу и кассы…'
 const day=$('day').value,city=view
 await new Promise(done=>setTimeout(done,180))
 if(seq!==feedSeq)return
 try{
 const v=await api('events',{city,day})
 if(seq!==feedSeq)return
 events=v.events
 const showAll=()=>{
 const filter=$('saleOnly')?.checked
 const cards=events.map((e,i)=>{
 if(filter&&!tickets.offer(e))return ''
 const photo=e.image?'<img referrerpolicy="no-referrer" loading="lazy" alt="" src="'+e.image+'">':''
 const where=[e.venue,e.price,e.length?e.length+' мин':''].filter(Boolean).join(' · ')
 return '<article class="eventCard">'+photo+'<div><small>'+sessionTime(e)+' · '+esc(e.category||e.source)+'</small><h3>'+esc(e.title)+'</h3><p>'+esc(where)+'</p>'+(e.teaser?'<p>'+esc(e.teaser)+'</p>':'')+'<strong>'+esc(saleStatus(e))+'</strong><small>'+esc(e.source)+checkedTime(e)+'</small>'+ticketLinkHtml(e)+'<button type="button" data-instead="'+i+'">'+(e.available===false?'Найти замену':'Мест не хватило')+'</button> '+(e.available===false?'':'<button data-session="'+i+'">+ В план</button>')+'</div></article>'
 }).filter(Boolean)
 $('saleCards').innerHTML=cards.join('')||'<p>Нет подтверждения продажи. Убери фильтр, чтобы посмотреть всю афишу.</p>'
 $('saleCards').querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove())
 }
 $('sessions').innerHTML='<h3>Афиша · '+esc(cities[city])+' · '+date(day)+'</h3>'+(v.failed?'<p>Не ответили источники · '+v.failed+' из '+v.sources+'.</p>':'')+(events.length?ticketSummary(partySize())+'<div id="otherTickets" tabindex="-1" class="ticketOptions" aria-live="polite"></div><label class="saleFilter"><input type="checkbox" id="saleOnly"> Только с отметкой о продаже</label><div id="saleCards"></div><small>Проверь количество мест и время в кассе. Бронирований нет.</small>':'<p>На эту дату нет подтверждённых сеансов. Выбери «Места» или измени дату.</p>')+'<button id="refreshShows">Обновить афишу</button>'
 if(events.length){$('saleOnly').onchange=showAll;showAll()}
 $('refreshShows').onclick=leisure
 }catch{if(seq===feedSeq)$('sessions').textContent='Афиша не ответила. Повтори подбор позже.'}
}
function sessionTime(e){return e.at==null?'Уточни время':time(e.at)}
function checkedTime(e){return e.checked?' · '+new Date(e.checked).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'})+' мск':''}
const tickets=globalThis.StayaTickets
function partySize(){return Math.max(1,room.people.length)}
function saleStatus(e){return tickets.status(e,partySize())}
function ticketSummary(n){
 return '<div class="ticketSummary"><strong>Билеты на компанию · '+n+' чел.</strong><small>Уточните у продавца, есть ли '+n+' '+(n===1?'место':n<5?'места':'мест')+'. Места рядом не гарантированы. Оплата у продавца.</small></div>'
}
function ticketLinkHtml(e){
 return '<a class="ticketAction" data-seller href="'+esc(e.url).replaceAll('"','&quot;')+'" target="_blank" rel="noopener noreferrer">'+tickets.label(e)+' ↗</a>'
}
function ticketList(host,rows,params,initial=[]){
 const rejected=[...initial]
 function render(){
 const choices=tickets.options(rows,rejected,params).slice(0,3)
 host.innerHTML='<strong>'+(rejected.length?'Другие варианты на этот день':'Афиша для вашей компании')+'</strong><small>'+date(params.day)+' · '+params.n+' чел. · проверьте длительность и дорогу</small>'+
 (choices.length?choices.map((e,i)=>'<div><b>'+sessionTime(e)+' · '+esc(e.title)+'</b><small>'+esc([e.venue,e.price,e.length?e.length+' мин':'длительность не указана'].filter(Boolean).join(' · '))+'</small><small>'+esc(tickets.status(e,params.n))+tickets.stamp(e)+'</small>'+ticketLinkHtml(e)+'<button type="button" data-reject="'+i+'">Мест не хватило</button></div>').join(''):'<p>Других сеансов в это время не нашли. Можно выбрать прогулку или изменить дату.</p>')+'<button type="button" data-again>Начать подбор заново</button>'
 host.onclick=ev=>{
 if(ev.target.hasAttribute('data-again')){rejected.length=0;render();return}
 const x=choices[ev.target.dataset.reject]
 if(!x)return
 rejected.push(x);track('ticket_alternatives');render()
 }
 }
 render()
}
function routeTickets(el,r,n,ideas){
 if(!r?.sessions?.length||!r.route?.main)return
 const details=document.createElement('details')
 details.className='ticketsInPlan'
 const summary=document.createElement('summary')
 summary.textContent='Проверить билеты · '+n+' чел.'
 const box=document.createElement('div');box.className='ticketOptions'
 details.append(summary,box)
 const stops=ideas.filter(x=>x.city===r.city)
 const fixed=stops.filter(x=>!x.link)
 const params={n,day:r.day,start:r.route.out[1]+30,end:r.route.main[0]-returnBuffer(r),busy:fixed}
 const first=rows=>rows.filter(e=>[...stops,...(r.program||[])].some(x=>x.link===e.url))
 const list=document.createElement('div')
 box.innerHTML=ticketSummary(n)
 box.append(list)
 const drawTickets=rows=>{
 const selected=first(rows)
 ticketList(list,[...selected,...rows.filter(e=>!selected.includes(e))],params)
 }
 drawTickets(r.sessions)
 details.addEventListener('toggle',async()=>{
 if(!details.open)return
 list.textContent='Сверяю афишу и кассы…'
 try{
 const {events:rows,failed}=await api('events',{city:r.city,day:r.day})
 drawTickets(rows)
 if(failed)list.prepend('Часть источников не ответила. ')
 }catch{list.textContent='Не получилось обновить афишу. Попробуй позже.'}
 })
 el.append(details)
}
document.addEventListener('click',e=>{if(e.target.closest('a[data-seller]'))track('ticket_open')})
function sync(v,init=false){
 if(v.id===room.id&&v.revision<room.revision)return
 if(room.id===v.id&&room.day!==v.day){
 init=true
 $('clearChat').click()
 notice('Новая дата · '+date(v.day)+'. Проверь своё время и пересобери план.')
 }
 if(room.id&&room.revision!==v.revision){route=null;epoch++}room=v;id=v.id;$('day').value=v.day;$('returnDay').min=v.day
 $('qa').hidden=!v.qa
 const guest=!v.people.some(p=>p.mine)
 $('arrival').hidden=!guest
 document.body.classList.toggle('guest',guest)
 document.body.classList.add('sharedTrip')
 $('poll').hidden=guest
 const dates=[...new Set(v.people.flatMap(p=>p.days||[]))].sort()
 $('otherDays').replaceChildren(...dates.map(day=>{
 const btn=document.createElement('button')
 const people=v.people.filter(p=>p.days?.includes(day))
 btn.textContent=date(day)+' · '+people.length+' из '+v.people.length
 btn.title=people.map(p=>p.name).join(', ')
 btn.setAttribute('aria-pressed',String(people.some(p=>p.mine)))
 btn.onclick=run(()=>voteDay(day));return btn
 }))
 if(v.owner&&!guest)for(const day of dates.filter(d=>v.people.every(p=>p.days?.includes(d)))){
 const btn=document.createElement('button')
 btn.className='primary';btn.textContent='Перенести на '+date(day)
 btn.onclick=run(async()=>{
 if(confirm('Все выбрали '+date(day)+'. Перенести поездку с теми же часами и идеями? Поезда и программу нужно подобрать заново.'))sync(await api('changeDay',{day}))
 })
 $('otherDays').append(btn)
 }
 $('answer').textContent='Присоединиться · '+v.people.length+' в группе'
 document.querySelector('header h1').textContent=guest?(v.people[0]?.name?.length<=10?v.people[0].name+' зовёт в поездку':'Тебя зовут в поездку'):'Наша поездка'
 document.querySelector('header small').textContent='Из Москвы · '+date(v.day)
 document.querySelector('header p').textContent=''
 document.querySelector('#assistant h2').textContent=guest?'Когда можешь поехать?':'Моё время и город'
 
 recent()
 if(init){
 const mine=v.people.find(p=>p.mine)
 $('walk').value=hours(mine?.walk??v.walk)
 $('limit').value=mine?.limit&&mine.limit<43200?hours(mine.limit):''
 $('returnDay').value=new Date(Date.parse(v.day)+Math.floor((mine?.to??v.people[0]?.to??0)/1440)*86400000).toISOString().slice(0,10)
 view=v.pin?.city??mine?.vote??group().leaders[0];selected=mine?(mine.votes||[mine.vote]):[]
 if(mine){interests=mine.interests||[];$('nick').value=mine.name;$('from').value=time(mine.from);$('to').value=time(mine.to%1440);$('tickets').value=mine.tickets}
 $('city').value=mine?.vote??view;$('place').value=view
 }
 draw();leisure()
}
async function voteDay(day){
 if(!day||day===room.day)return notice('Выбери другую дату')
 sync(await api('dateVote',{day}))
}
$('voteDay').onclick=run(()=>voteDay($('extraDate').value))
$('quickName').oninput=()=>$('nick').value=$('quickName').value
$('nick').oninput=()=>$('quickName').value=$('nick').value
$('answer').onclick=run(async()=>{
 if(!$('quickName').value.trim()){$('quickName').focus();return notice('Укажи имя или ник')}
 if(await save())jump('assistant')
})
function requireMember(){
 if(room.people.some(p=>p.mine))return true
 jump('crew');$('nick').focus({preventScroll:true});notice('Укажи имя и сохрани свой ответ в группе.');return false
}
async function save(){
 if(!cities.length)return false
 if(!id&&!$('nick').value.trim())$('nick').value='Организатор'
 if(!$('join').reportValidity())return false
 validateTimes()
 const fresh=!id
 const v=await api(id?'join':'create',{votes:selected,test:new URLSearchParams(location.search).get('test')==='1',interests,name:$('nick').value,from:min('from'),to:deadline(),day:$('day').value,vote:selected.length?+$('city').value:null,walk:span('walk'),limit:span('limit'),tickets:+$('tickets').value})
 if(fresh)history.replaceState(null,'','#'+v.id)
 sync(v);notice(fresh?'Поездка создана. Ссылка в адресной строке.':'Ответ сохранён','cheer')
 return true
}
$('join').onsubmit=run(async()=>{const fresh=!id;if(await save()&&fresh)invite()})
$('rotate').onclick=run(async()=>{
 if(!confirm('Старая ссылка перестанет работать у всех. Нужно будет переслать новую. Продолжить?'))return
 const old=id,v=await api('rotate')
 localStorage.stayaRecent=JSON.stringify(JSON.parse(localStorage.stayaRecent||'[]').filter(x=>x.id!==old))
 history.replaceState(null,'','#'+v.id)
 sync(v);$('url').value=location.href
 $('expiry').textContent='Старая ссылка отключена. Поделись новой ссылкой.'+(v.qa?' Тестовый режим.':'')
})
function invite(){
 $('rotate').hidden=!room.owner
 $('expiry').textContent=(room.qa?'Тестовая ссылка · не для пилота. ':'')+'Доступ до '+new Date(room.expires).toLocaleDateString('ru-RU')
 $('url').value=location.href;$('invite').showModal()}
$('share').onclick=run(async()=>{if(id||await save())invite()})
$('close').onclick=()=>$('invite').close()
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);api('copied').catch(()=>{});$('invite').close();notice('Ссылка скопирована','yes')}catch{$('url').select()}}
$('leave').onclick=run(async()=>{sync(await api('leave'));$('nick').value='';$('tickets').value=0})
function pick(i){
 $('destination').value=String(i);view=i;$('filter').value=''
 if(!editing)$('place').value=i
 route=null;epoch++;draw();leisure()
}
$('browse').onchange=()=>pick(+$('browse').value)
$('prefs').onclick=e=>{
 const i=e.target.dataset.tag
 if(i===undefined)return
 interests=interests.includes(+i)?interests.filter(x=>x!==+i):[...interests,+i]
 route=null;epoch++;draw()
}
const elCity=$('city')
elCity.onchange=()=>{$('tickets').value=0;draw()}
function matches(){
 const q=$('filter').value.trim().toLowerCase().replaceAll('ё','е')
 $('matches').innerHTML=!q?'':cities.map((c,i)=>c.toLowerCase().replaceAll('ё','е').includes(q)?'<button data-match="'+i+'">'+c+' ↗</button>':'').join('')||'Такого города пока нет'
}
$('filter').oninput=matches
$('filter').onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()}
$('matches').onclick=e=>{if(e.target.dataset.match!==undefined)pick(+e.target.dataset.match)}
function toggle(i){
 selected=selected.includes(i)?selected.filter(n=>n!==i):[...selected,i]
 draw()
}
$('toggleVote').onclick=()=>toggle(view)
$('choices').onclick=e=>{if(e.target.dataset.unvote!==undefined)toggle(+e.target.dataset.unvote);else if(e.target.id==='anywhere'){selected=[];draw()}else if(e.target.id==='moreCity'){jump('dest');$('filter').focus({preventScroll:true})}}
$('votes').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.city)}
for(const k of ['from','to','day','returnDay','walk','limit'])$(k).onchange=()=>{if(k==='day'){$('returnDay').min=$('returnDay').value=$('day').value;leisure()}epoch++;route=null;draw()}
async function search(demo){
 if(!demo&&!id&&!await save())return
 if(!demo&&id&&!requireMember())return
 if(id&&room.people.some(p=>p.mine&&(p.from!==min('from')||p.to!==deadline()||(p.walk??room.walk)!==span('walk')||(p.limit??43200)!==span('limit')||JSON.stringify(p.votes||[p.vote])!==JSON.stringify(selected)||p.vote!==(selected.length?+elCity.value:null)||JSON.stringify(p.interests||[])!==JSON.stringify(interests))))return notice('Сначала сохрани новый ответ в группе.')
 validateTimes()
 const {start,end,low,high}=group()
 if(low>high)return notice('Нет общей длительности. Измените минимум или максимум.')
 if(!(end>start))return notice('Проверь общее время.')
 const seq=++epoch,city=view
 const args={interests,demo,city,day:$('day').value,from:start,to:end,walk:low,limit:high}
 $('live').disabled=true;$('live').textContent='Ищу поезда и события…'
 try{
 const result=await api('route',args)
 if(seq!==epoch)return notice('Параметры изменились. Повтори поиск.')
 route={...args,...result}
 show();jump('result')
 }finally{$('live').disabled=false;$('live').textContent='Собрать программу'}
}
$('live').onclick=run(()=>search(false));$('demo').onclick=run(()=>search(true))
function fill(x){
 ticketLink=x.link||null;editing=x.id||null;$('note').value=x.note;$('place').value=x.city;$('at').value=time(x.at);$('duration').value=x.duration||''
 $('submitIdea').textContent=editing?'Сохранить правку':id?'+ Добавить в план':'Создать поездку и добавить';$('cancel').hidden=false;jump('friends');$('note').focus({preventScroll:true});reactAt('friends','yes')
}
$('events').onclick=e=>{
 const old=events[e.target.dataset.instead]
 if(old){
 const window=group(),current=route||room.pin
 const leg=current?.city===view&&current.day===$('day').value&&current.route?.main?current:null
 const params={n:partySize(),day:$('day').value,start:leg?Math.max(window.start,leg.route.out[1]+30):window.start,end:leg?Math.min(window.end,leg.route.main[0]-returnBuffer(leg)):window.end,busy:room.ideas.filter(x=>x.city===view&&x.link!==old.url)}
 const host=$('otherTickets')
 ticketList(host,events,params,[old]);host.focus();host.scrollIntoView({block:'start'})
 track('ticket_alternatives');return
 }
 const item=events[e.target.dataset.session]
 if(!item||item.available===false)return
 fill({link:item.url,note:[item.title,item.venue].filter(Boolean).join(' · ').slice(0,100),at:item.at??720,duration:item.length||'',city:view})
 if(item.at==null)$('at').value=''
 if(!item.length||item.at==null)notice('Проверь начало и длительность у организатора и заполни время.')
}
$('cancel').onclick=()=>{editing=null;ticketLink=null;$('add').reset();$('place').value=view;$('cancel').hidden=true;$('submitIdea').textContent=id?'+ Добавить в план':'Создать поездку и добавить'}
$('add').onsubmit=run(async()=>{
 const idea={link:ticketLink,idea:editing,city:+$('place').value,note:$('note').value,at:min('at'),duration:+$('duration').value}
 $('submitIdea').disabled=true
 try{
  if(!id&&!await save())return
  if(!requireMember())return
  sync(await api('edit',idea))
  $('cancel').click()
  notice('Идея сохранена','cheer')
  window.voltReact?.('friends',true)
 }finally{$('submitIdea').disabled=false}
})
$('ideas').onclick=run(async e=>{
 const {edit,remove}=e.target.dataset
 if(edit)fill(room.ideas.find(x=>x.id===edit))
 if(remove&&requireMember()&&confirm('Убрать идею из общего плана?'))sync(await api('remove',{idea:remove}))
})
window.onhashchange=()=>location.reload()
run(async()=>{
 const opts=await api('options');Object.assign($('extraDate'),{min:opts.today,max:opts.max})
 footEnabled=opts.footEnabled;cities=opts.cities;atlas=opts.atlas;tags=opts.tags
 for(let i=3;i<cities.length;i++)places.push([i===16?'Прогулка и мемориал':'Прогулка и музей',atlas[i][1],atlas[i][3],mapLink(i,atlas[i][3])])
 cities.forEach((name,i)=>$('destination').add(new Option(name,i)))
 $('sendQ').disabled=false
 const saturday=new Date(Date.parse(opts.today)+((6-new Date(opts.today).getUTCDay()+7)%7||7)*86400000).toISOString().slice(0,10)
 function setDay(day){$('day').value=day;$('day').dispatchEvent(new Event('change'))}
 $('tomorrow').onclick=()=>setDay(opts.day)
 $('weekend').onclick=()=>setDay(saturday)
 $('flex').onclick=()=>{$('from').value='00:00';$('to').value='23:59';$('from').dispatchEvent(new Event('change'))}
 $('destination').onchange=()=>{if($('destination').value!=='')pick(+$('destination').value);else{epoch++;route=null;draw()}}
 $('browse').add(new Option('Выбери город','',false,false));$('browse').options[0].disabled=true
 for(const k of ['city','place','browse','guideCity'])cities.forEach((name,i)=>$(k).add(new Option(name,i)))
 for(let i=0;i<13;i++)$('tickets').add(new Option(i,i))
 Object.assign($('returnDay'),{min:opts.day,max:opts.max,value:opts.day})
 Object.assign($('day'),{min:opts.today,max:opts.max,value:opts.day})
 if(id){try{sync(await api('read'),true)}catch(err){$('tripError').textContent=err.message+' Открой «Стаю» по логотипу или запроси новую ссылку.';$('tripError').hidden=false;$('sendQ').disabled=$('share').disabled=true;return}track(room.people.some(p=>p.mine)?'open':'invite_open')}else{draw();leisure();recent();track('open')}
 document.addEventListener('input',()=>track('input'),{once:true})
 setInterval(async()=>{if(id&&!document.hidden&&!editing)try{const v=await api('read');$('syncState').textContent='';if(v.id===id&&v.revision>room.revision){const sameDay=room.day===v.day;sync(v);if(sameDay)notice('Друзья обновили план')}}catch(err){$('syncState').textContent=err.message.includes('устарела')?'Ссылка больше не действует. Запроси новую у организатора.':'Не удалось обновить ответы. Повторим через 8 секунд.'}},8000)
})()

const sectionButtons=Array.from(document.querySelectorAll('[data-jump]'))
const bar=document.querySelector('main>nav')
let requested='',pending=false
function highlight(id){
 if(document.body.dataset.section===id)return
 document.body.dataset.section=id
 for(const tab of sectionButtons){
  if(tab.dataset.jump!==id){tab.removeAttribute('aria-current');continue}
  tab.setAttribute('aria-current','location')
  const row=tab.parentElement
  if(tab.offsetLeft<row.scrollLeft||tab.offsetLeft+tab.offsetWidth>row.scrollLeft+row.clientWidth)row.scrollLeft=tab.offsetLeft-(row.clientWidth-tab.offsetWidth)/2
 }
}
function currentSection(){
 pending=false
 const edge=bar.offsetHeight+40
 let active='assistant',top=-Infinity
 for(const btn of sectionButtons){
  const id=btn.dataset.jump,rect=$(id).getBoundingClientRect()
  if(rect.top<=edge&&(rect.top>top+3||id===requested&&Math.abs(rect.top-top)<4)){
   active=id;top=rect.top
  }
 }
 if(requested){
  const r=$(requested).getBoundingClientRect()
  if(r.top<innerHeight*.55&&r.bottom>edge)active=requested
  else requested=''
 }
 if(!requested&&scrollY+innerHeight>=document.documentElement.scrollHeight-4)active='fun'
 highlight(active)
}
function followScroll(){
 if(!pending){pending=true;requestAnimationFrame(currentSection)}
}
function jump(id){
 requested=id==='conversation'?'assistant':id
 const el=$(id)
 const top=scrollY+el.getBoundingClientRect().top-bar.offsetHeight-14
 window.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
 highlight(requested)
}
bar.addEventListener('click',e=>{
 const btn=e.target.closest('[data-jump]')
 if(!btn)return
 jump(btn.dataset.jump)
})
$('fromGuide').onclick=()=>jump('fun')
addEventListener('scroll',followScroll,{passive:true})
addEventListener('resize',followScroll)
currentSection()
const chatHistory=[]
let conversationId=0
function bubble(text,who){
 const line=document.createElement('div')
 line.className='bubble '+who
 line.textContent=text
 $('conversation').append(line)
 $('conversation').scrollTop=$('conversation').scrollHeight
 return line
}
$('clearChat').onclick=()=>{
 $('conversation').replaceChildren()
 chatHistory.length=0
 conversationId++
 $('clearChat').hidden=true
 $('question').value=''
 if(!room.pin&&!route)show()
}
$('chat').onsubmit=async e=>{
 e.preventDefault()
 if(!cities.length||$('sendQ').disabled)return
 if(id&&!room.people.some(p=>p.mine)){return $('quickName').focus()}
 const question=$('question').value.trim()||'Собери план поездки для всей компании'
 $('tripError').hidden=true
 try{validateTimes();if(!$('day').checkValidity()||!$('returnDay').checkValidity())throw Error('Проверь даты поездки.')}catch(err){$('tripError').textContent=err.message;$('tripError').hidden=false;$('bounds').open=true;return}
 const snapshot=epoch
 const seq=conversationId
 $('question').value=''
 $('sendQ').disabled=true;$('clearChat').hidden=false
 $('conversation').querySelectorAll('.thinking').forEach(el=>el.remove())
 $('conversation').querySelectorAll('button').forEach(x=>x.remove())
 bubble(question,'user')
 const line=bubble('Алиса подбирает варианты…','thinking')
 const auto=$('destination').value===''
 const context={auto,city:auto?view:+$('destination').value,day:$('day').value,interests,from:$('from').value,to:$('to').value,offset:Math.floor(deadline()/1440),minimum:span('walk'),maximum:span('limit')}
 $('sendQ').textContent='Собираю маршрут…'
 $('loadingState').textContent='Проверяю поезда и занятия на '+date(context.day)+' · '+context.from+'–'+context.to
 const tick=setTimeout(()=>{if(line.isConnected){line.classList.add('waiting');line.textContent='Сверяю электрички, афишу и время друзей…'}},5000)
 try{
 const data=await api('ask',{question,context,history:chatHistory.slice(-2).map(x=>x.slice(0,220))})
 clearTimeout(tick)
 if(seq!==conversationId)return
 if(epoch!==snapshot)throw Error('Условия изменились во время поиска. Повтори запрос с новыми параметрами.')
 const {draft:r,draftId,ideas,participants,votes,personal,guest}=data
 const {out,main,alt,name,station}=r.route
 $('day').value=r.day
 $('returnDay').min=r.day
 $('returnDay').value=new Date(Date.parse(r.day)+Math.floor(personal.to/1440)*86400000).toISOString().slice(0,10)
 $('from').value=time(personal.from);$('to').value=time(personal.to%1440)
 $('walk').value=hours(personal.walk);$('limit').value=personal.limit===43200?'':hours(personal.limit)
 interests=personal.interests
 view=r.city
 if(!auto)$('destination').value=String(r.city)
 draw();leisure()
 chatHistory.push(question,name+' '+date(r.day)+' · '+r.program.map(x=>x.note).join(', '))
 renderTrip(line,data,auto)
 }catch(err){
 clearTimeout(tick)
 if(seq!==conversationId)return
 line.dataset.failed='true'
 line.textContent=err.message||'Не удалось получить ответ.'
 if(!$('question').value)$('question').value=question
 const fix=document.createElement('button')
 fix.textContent='Изменить город или время'
 fix.onclick=()=>{jump('assistant');$('destination').focus()}
 line.append(fix)
 }
 finally{
 if(!line.classList.contains('itinerary'))line.className='bubble bot'
 $('sendQ').disabled=false;$('sendQ').textContent='Собрать маршрут →';$('loadingState').textContent=''
 if(seq===conversationId&&line.isConnected){if(!route&&!room.pin)show();if(document.body.dataset.section==='assistant')jump('conversation')}
 $('conversation').scrollTop=line.offsetTop
 }
}
$('calendar').onclick=()=>{
 const r=route||room.pin
 if(!r?.route.main||r.demo)return
 const {out,main,name}=r.route
 const timestamp=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const when=n=>timestamp(Date.parse(r.day)+(n-180)*60000)
 const cleanICS=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
 const events=[{at:out[0],duration:out[1]-out[0],note:'Москва → '+name+' № '+out[2]},...room.ideas.filter(x=>x.city===r.city),...(r.program||[]),{at:main[0],duration:main[1]-main[0],note:name+' → Москва № '+main[2]}]
 const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Staya//Trips//RU']
 events.forEach((x,i)=>content.push('BEGIN:VEVENT','UID:'+id+'-'+r.city+'-'+r.day+'-'+i+'@staya','DTSTAMP:'+timestamp(Date.now()),'DTSTART:'+when(x.at),'DTEND:'+when(x.at+x.duration),'SUMMARY:'+cleanICS(x.note),'END:VEVENT'))
 content.push('END:VCALENDAR','')
 const url=URL.createObjectURL(new Blob([content.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
 const link=document.createElement('a');link.href=url;link.download='Стая-'+name+'-'+r.day+'.ics';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}

function travelInfo(el,r,items){
 if(items.some(x=>Number.isFinite(x.walkMinutes))){
 const note=document.createElement('small')
 note.textContent='Пешие маршруты © openrouteservice.org, OpenStreetMap contributors. Заложено ещё 5 минут на переход. Если маршрут от вокзала не найден, заложено 30 минут.'
 el.append(note)
 }
 const row=atlas[r.city]
 if(!row)return
 if(r.sun){
 const p=document.createElement('p'),{rise,set}=r.sun
 const late=items.find(x=>['Фото','Природа'].includes(x.tag)&&(x.at<rise||x.at+x.duration>set))
 p.className='forecast'
 p.innerHTML='Световой день '+time(rise)+'–'+time(set)+' · <a href="https://sunrise-sunset.org/" target="_blank" rel="noopener">Sunrise-Sunset ↗</a>'
 if(late)p.append(document.createElement('br'),'Часть прогулки «'+late.note+'» может пройти в темноте.')
 el.append(p)
 }
 const box=document.createElement('details')
 box.innerHTML='<summary>Пешком между остановками</summary>'
 for(let i=1;i<items.length;i++){
 const x=items[i-1],y=items[i],a=row.indexOf(x.note),b=row.indexOf(y.note)
 if(a<1||b<1||a===b)continue
 const gap=y.at-x.at-x.duration,p=document.createElement('p'),button=document.createElement('button'),info=document.createElement('small')
 p.append(row[a]+' → '+row[b],document.createElement('br'),gap<0?'Планы пересекаются':'В запасе '+gap+' мин',document.createElement('br'))
 const link=(href,label)=>{const l=document.createElement('a');l.href=href;l.target='_blank';l.rel='noopener noreferrer';l.textContent=label+' ↗';p.append(l)}
 link('https://2gis.ru/search/'+encodeURIComponent(row[0]+' '+row[b]),'Найти место в 2ГИС')
 button.type='button'
 button.textContent='Проверить переход'
 button.onclick=run(async()=>{
 button.disabled=true
 info.textContent='Проверяю…'
 try{
 const v=await api('foot',{city:r.city,a,b})
 info.textContent=v.minutes?v.meters+' м · около '+v.minutes+' мин. '+(gap<v.minutes?'Не хватает '+(v.minutes-gap)+' мин.':'По времени успеваете.')+' © openrouteservice.org, OpenStreetMap contributors':v.points?'Сверьте путь на карте.':'Расчёт недоступен. Проверьте путь на карте.'
 if(v.minutes>gap)info.className='warn'
 if(v.points)link('https://yandex.ru/maps/?rtt=pd&rtext='+v.points.map(([x,y])=>y+','+x).join('~'),'Путь на карте')
 button.remove()
 }catch(e){button.disabled=false;info.textContent='';throw e}
 })
 if(footEnabled)p.append(' ',button,info)
 box.append(p)
 }
 if(box.children.length>1)el.append(box)
}

function postcard(city,type){
 const colors=['#ff8255','#b6d891','#96bbff','#ffcb55']
 const symbols=[
 '<path d="M65 99V55h70v44M60 55l40-26 40 26ZM78 67v32m15-32v32m14-32v32m15-32v32"/>',
 '<path d="M45 88q30-30 59 0t55-3M49 98h104M79 80V38L57 69h44L79 38m43 48V25L96 66h52l-26-41"/>',
 '<path d="M61 99V55l39-24 39 24v44H61M78 99V67h44v32m-22 0V67M71 55h58"/><circle cx="100" cy="47" r="4"/>',
 '<path d="M60 51h20l8-12h24l8 12h20v48H60z"/><circle cx="100" cy="74" r="17"/><path d="M124 60h6"/>'
 ]
 const motifs=[
 'M72 99V61h56v38M85 61V48h30v13M89 48Q77 40 100 23q23 17 11 25M100 23V12m-5 5h10M95 99V79q5-10 10 0v20',
 'M74 99V51h52v48M70 51l30-34 30 34ZM90 99V82a10 10 0 0 1 20 0v17M83 61h5m9 0h5m9 0h5',
 'M55 99V58h90v41M51 58l49-23 49 23ZM69 72v13m14-13v13m34-13v13m14-13v13m-31-13v27',
 'M39 99h122M56 99V65h88v34M64 99a17 17 0 0 1 34 0m4 0a17 17 0 0 1 34 0M52 57h96'
 ]
 const scene=type===0?'<path d="'+motifs[[0,1,2,2,1,1,0,1,0,0,3,2,2,1,0,1,0,2][city]]+'"/>':symbols[type]
 return '<svg aria-hidden="true" viewBox="0 0 200 120"><circle cx="'+(city%2?68:132)+'" cy="49" r="30" fill="'+colors[(city+type)%4]+'"/><g stroke="#173554" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="#fffdf6"><path d="M25 99h150M43 99V75m-9 0 9-20 9 20ZM157 99V81m-8 0 8-17 8 17Z"/>'+scene+'</g></svg>'
}
function reactAt(section,name){
 const art=document.querySelector('#'+section+' .illustrated span')
 if(!art)return
 if(art.querySelector('canvas')){window.voltReact?.(section);return}
 art.className='emote'
 art.dataset.pose=name
}
$('filter').addEventListener('input',()=>reactAt('dest',$('filter').value?'look':'think'))
$('prefs').addEventListener('click',()=>reactAt('crew',interests.includes(tags.indexOf('Еда'))?'food':'yes'))
$('add').addEventListener('input',()=>reactAt('friends','think'))
$('invite').addEventListener('close',()=>reactAt('crew','wave'))


for(const [section,name] of [['crew','heart'],['dest','stride'],['fun','camera'],['invite','heart'],['result','map'],['friends','camera']]){
 const title=$(section).querySelector('h2')
 const icon=document.createElement('span')
 icon.className='volt'
 icon.dataset.pose=name
 icon.setAttribute('aria-hidden','true')
 title.classList.add('illustrated')
 title.prepend(icon)
}
function votePose(){
 reactAt('dest',$('toggleVote').getAttribute('aria-pressed')==='true'?'yes':'think')
}
let lastVote=''
new MutationObserver(()=>{
 const key=$('toggleVote').textContent
 if(lastVote!==key){lastVote=key;votePose()}
}).observe($('toggleVote'),{attributes:true,attributeFilter:['aria-pressed']})
reactAt('crew','wave')
reactAt('friends','food')
reactAt('fun','look')
reactAt('result','pass')
votePose()
function timingInfo(x){
 let s=Number.isFinite(x.walkMinutes)?'Пешком '+x.walkMinutes+' мин + 5 мин запаса':x.estimated?'На переход заложено 15 мин · оценка':''
 if(x.backWalk!=null)s+=(s?'<br>':'')+'До вокзала пешком '+x.backWalk+' мин'
 if(x.slot)s+=(s?'<br>':'')+(x.holiday?'<a href="https://ok.ru/tverskayakartinnayagalereya/topic/157860585924833" target="_blank" rel="noopener">График дворца</a>':'2ГИС · обычный график')+' '+time(x.slot[0])+'–'+time(x.slot[1])
 else if(['Музеи','Еда'].includes(x.tag))s+=(s?'<br>':'')+'Часы работы не подтверждены'
 return s?'<small>'+s+'</small>':''
}

function returnBuffer(r){return Math.max(30,(r.program?.at(-1)?.backWalk??0)+10)}

function renderTrip(line,data,auto,undo){
 const {draft:r,draftId,ideas,participants,votes,guest}=data
 const {out,main,alt,name,station}=r.route
 const link=(url,label)=>typeof url==='string'&&/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url).replaceAll('"','&quot;')+'">'+esc(label)+' ↗</a>':''
 const item=(t,title,info)=>'<div class="step"><time>'+time(t)+'</time><div><b>'+esc(title)+'</b><small>'+info+'</small></div></div>'
 const status=e=>esc(saleStatus(e))
 const categories=[...new Set(data.selected.flat())]
 let html='<div class="tripCover poster sheet'+Math.floor(r.city/3)+' band'+r.city%3+' pic0">'+postcard(r.city,0)+'</div><h3>'+esc(name)+' · '+date(r.day)+'</h3><p>Участников · '+participants+' <br>Голосов за город · '+votes+' · В городе '+hours(main[0]-out[1]-60)+'</p>'
 if(auto)html+='<p>Автоподбор · '+esc(r.waterPlace||name)+' · выезд с '+time(r.from)+', в Москве до '+time(r.to)+'</p>'
 if(r.weather)html+='<p class="forecast">'+r.weather.low+'…'+r.weather.high+' °C · вероятность осадков '+r.weather.rain+'% · '+link('https://open-meteo.com/','Open-Meteo')+'</p>'
 if(categories.length)html+='<p>Интересы группы · '+esc(categories.join(', '))+'</p>'
 if(r.ai&&!r.ai.error)html+='<p class="tag">Alice AI Flash · '+(r.ai.sources?.length?'с источниками Яндекса':'по данным маршрута')+'</p>'
 if(r.ai?.error)html+='<p>'+esc(r.ai.error)+'</p>'
 if(main[1]>=1440)html+='<p>Программа на первый день. Ночлег не включён.</p>'
 html+=item(out[0],station+' вокзал → '+name,'Электричка № '+esc(out[2])+' · прибытие '+time(out[1])+' '+link(r.outUrl,'Расписание Туту'))
 const items=[...ideas,...r.program].sort((a,b)=>a.at-b.at)
 for(const x of items){
 const e=r.sessions?.find(a=>a.url===x.link)
 html+=item(x.at,x.note,timingInfo(x)+'До '+time(x.at+x.duration)+' · '+esc(x.tag||'Идея друзей')+' · '+link(x.link||mapLink(r.city,x.note),x.link?'К продавцу':'Карта')+(e?'<br>'+status(e):x.link?' · наличие не подтверждено':''))
 }
 if(!items.length)html+='<p>Для занятия слишком мало времени. Можно увеличить длительность прогулки.</p>'
 html+=item(main[0]-returnBuffer(r),'Выход к станции',returnBuffer(r)+' мин с запасом')+item(main[0],'Обратно в Москву','№ '+esc(main[2])+' · прибытие '+time(main[1])+' '+link(r.route.url,'Расписание Туту'))
 html+=alt?item(alt[0],'Запасная электричка','№ '+esc(alt[2])+' · в Москве '+time(alt[1])):'<p>Запасного рейса в этом окне нет.</p>'
 if(r.missing?.length)html+='<p>Не вошло в автоподбор · '+esc(r.missing.join(', '))+'. Можно попросить другой вариант.</p>'
 if(r.missingFeeds)html+='<small>Часть источников афиши не ответила.</small>'
 if(!r.sessions?.length)html+='<small>Касса не подтвердила доступные сеансы на эту дату. Места и часы работы проверь у площадки.</small>'
 if(r.sessions?.length){
 html+='<details><summary>Афиша и билеты · '+r.sessions.length+'</summary>'+r.sessions.map(x=>'<p>'+sessionTime(x)+' · '+link(x.url,x.title)+' · '+esc(x.venue||x.source||'')+'<br>'+status(x)+(x.checked?' · '+new Date(x.checked).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow'}):'')+'</p>').join('')+'</details>'
 }
 if(r.ai?.sources?.length)html+='<details><summary>Источники Яндекса</summary>'+r.ai.sources.map(x=>'<p>'+link(x.url,x.title)+'<small>'+esc(x.text)+'</small></p>').join('')+'</details>'
 html+='<small>Время московское. Проверь часы работы и билеты перед поездкой. Бронирований нет.</small>'
 line.innerHTML=html
 routeTickets(line,r,participants,ideas)
 travelInfo(line,r,items)
 mountTripMap(line,draftId,next=>renderTrip(line,{...data,...next},auto,()=>renderTrip(line,data,auto,undo)),undo)
 line.className='bubble itinerary'
 reactAt('result','cheer')
 const pin=document.createElement('button')
 pin.textContent=guest?'Добавить себя в группу':id?'Сохранить мои условия и план для всех':'Сохранить и пригласить друзей'
 pin.onclick=run(async()=>{
 if(guest){jump('assistant');$('quickName').focus();return}
 pin.disabled=true
 try{
 const fresh=!id
 const v=await api('accept',{draftId,test:new URLSearchParams(location.search).get('test')==='1'})
 if(fresh)history.replaceState(null,'','#'+v.id)
 $('destination').value=String(r.city)
 route=null;sync(v,true);pin.textContent='Сохранено ✓';if(fresh)invite();else jump('result')
 }catch(err){pin.disabled=false;throw err}
 })
 line.append(pin)
 const redo=document.createElement('button')
 redo.textContent='Уточнить пожелания'
 redo.onclick=()=>{$('question').focus()}
 line.append(redo)
}
