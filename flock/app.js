const $=x=>document.getElementById(x),time=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':'),min=id=>{let [h,m]=$(id).value.split(':');return +h*60 + +m},date=d=>d.split('-').reverse().join('.')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let id=location.hash.slice(1),token=localStorage.flockToken||=crypto.randomUUID(),room={people:[],ideas:[]},cities=[],view=0,route=null,editing=null,timer,epoch=0,feedSeq=0
let atlas=[],tags=[],interests=[]
const mapLink=(city,place)=>'https://yandex.ru/maps/?text='+encodeURIComponent(cities[city]+' '+place)
const places=[
 ['Лавра и музей','Прогулка по Блинной горе','Музей советского детства','https://cccp-toys.ru/'],
 ['Кремль и пастила','Коломенский кремль','Музей коломенской пастилы','https://kolomnapastila.ru/museum/'],
 ['Волга и театр','Набережная Степана Разина','Тверской театр драмы','https://tverdrama.ru/afisha/']]
const icons=['<path d="M7 40V21h12v19m4 0V14h14v26m4 0V21h12v19" fill="white"/><path d="M7 21q-4-5 6-12 9 7 6 12M23 14q-3-5 7-12 10 7 7 12M41 21q-3-5 6-12 10 7 6 12" fill="#ffbc3e"/>','<path fill="#ff865c" d="M6 41V18h13v9h6v-5h7v5h7v-9h13v23z"/><path fill="#264cd3" d="M3 18L12 3l10 15zm33 0L46 3l9 15z"/><path d="M23 41v-5q6-9 12 0v5" fill="#ffedcd"/>','<path d="M3 29h54M7 28V11m46 17V11M7 23Q30 0 53 23M22 18v11m16-11v11" fill="none"/><path d="M3 35q6 5 13 0t13 0 13 0 14 0M3 41q6 5 13 0t13 0 13 0 14 0" stroke="#2771bb" fill="none"/>']
function notice(s){$('notice').hidden=false;$('notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,4800)}
async function api(op,data={}){
 const res=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id,token,revision:room.revision,...data}),signal:AbortSignal.timeout(45000)})
 const v=await res.json();if(v.error)throw Error(v.error);return v
}
const run=fn=>async e=>{e?.preventDefault();try{await fn(e)}catch(err){notice(err.message)}}
function group(){
 const p=room.people.length?room.people:[{from:min('from'),to:min('to'),vote:+$('city').value}]
 const start=Math.max(...p.map(x=>x.from)),end=Math.min(...p.map(x=>x.to))
 const votes=cities.map((_,i)=>room.people.filter(x=>x.vote===i).length)
 const top=Math.max(...votes),leaders=cities.map((_,i)=>i).filter(i=>votes[i]===top)
 return {start,end,votes,leaders}
}
function draw(){
 const {start,end,votes,leaders}=group()
 $('count').textContent=room.people.length||''
 $('mode').textContent=id?date(room.day):'Предпросмотр'
 $('people').innerHTML=room.people.map(p=>'<div class="line"><div><b>'+esc(p.name)+(p.mine?' · ты':'')+'</b><small>'+cities[p.vote]+' · '+(p.interests||[]).map(i=>tags[i]).join(', ')+'</small></div>'+time(p.from)+'–'+time(p.to)+'</div>').join('')
 $('common').textContent=!(end>start)?'Общего времени нет. Измените границы поездки.':(id?'Все свободны с ':'Поездка с ')+time(start)+' до '+time(end)
 $('common').className=end>start?'tag':'warn'
 $('browse').value=view
 $('prefs').innerHTML=tags.map((tag,i)=>'<button type="button" data-tag="'+i+'" aria-pressed="'+interests.includes(i)+'">'+tag+'</button>').join('')
 const shortlist=[...new Set([view,...votes.map((_,i)=>i).sort((a,b)=>votes[b]-votes[a])])].slice(0,3).sort((a,b)=>a-b)
 $('votes').innerHTML=shortlist.map(i=>'<button data-city="'+i+'" aria-pressed="'+(i===view)+'"><svg viewBox="0 0 60 46" stroke="#1b365b" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true">'+icons[i%3]+'</svg>'+cities[i]+'<small>'+places[i][0]+'</small><b>'+(votes[i]?'Голосов · '+votes[i]:i===view?'Выбрано ✓':'Выбрать')+'</b></button>').join('')
 $('why').textContent=(room.people.length?(leaders.length>1?'Пока ничья. ':'Лидер — '+cities[leaders[0]]+'. '):'')+'Смотрим '+cities[view]+'. Чтобы учесть голос, сохрани ответ в разделе «Кто едет».'
 $('save').textContent=!id?'Создать поездку':room.people.some(p=>p.mine)?'Сохранить ответ':'Присоединиться'
 $('leave').hidden=!room.people.some(p=>p.mine)
 $('day').disabled=$('walk').disabled=!!id
 $('ticketLabel').hidden=!id
 $('ticketLabel').firstChild.textContent='Мои билеты · '+places[+$('city').value][2]
 $('ideas').innerHTML=room.ideas.slice().sort((a,b)=>a.at-b.at).map(x=>'<div class="line"><div><strong>'+esc(x.note)+'</strong><small>'+cities[x.city]+' · '+time(x.at)+'–'+time(x.at+x.duration)+'</small>'+(x.link?'<a href="'+x.link+'" target="_blank" rel="noopener">Выбор мест ↗</a>':'')+'</div><button data-edit="'+x.id+'">Изменить</button><button data-remove="'+x.id+'">Убрать</button></div>').join('')
 show()
}
function show(){
 const r=route||room.pin,el=$('plan')
 if(!r){el.innerHTML='<p>Подберу электрички под общее время и заложу по 30 минут на дорогу от станции и обратно.</p>';return}
 const {out,main,alt,name,station,url}=r.route
 const {start,end}=group()
 let s='<h3>'+name+' · '+date(r.day)+'</h3><p>'+(r.demo?'Учебное расписание, не для поездки':r.stamp?'Общий сохранённый план · обнови поезда перед выездом':'Расписание Туту · возможен кэш до 15 минут')+'</p>'
 if(!main){
 const a=r.alternative
 el.innerHTML=s+'<p class="warn">Нет пары поездов в выбранное время. '+(a?'Ближайший вариант с нужной длительностью прогулки — выезд в '+time(a.start)+', возвращение в '+time(a.end)+'. Согласуйте новое время с друзьями.':'Сократи прогулку или выбери другой город.')+'</p>';return
 }
 if(r.savedRevision&&r.savedRevision!==room.revision)s+='<p class="warn">После сохранения менялись ответы или идеи. Собери день заново.</p>'
 if(out[0]<start||main[1]>end)s+='<p class="warn">Поезда не укладываются в новое общее время. Обнови подбор.</p>'
 const row=(t,v)=>'<div class="line"><time>'+time(t)+'</time><div>'+v+'</div></div>'
 const first=out[1]+30,last=main[0]-30
 s+=row(out[0],station+' вокзал · № '+esc(out[2])+'<small>Прибытие в '+time(out[1])+'</small>')
 let cursor=first
 const items=room.ideas.concat(r.savedRevision&&r.savedRevision!==room.revision?[]:r.program||[]).filter(x=>x.city===r.city).sort((a,b)=>a.at-b.at)
 if(!items.length&&!r.program?.length)s+=row(first,places[r.city][1]+'<small>Идея Чижа · до '+time(last)+'</small>')
 for(const x of items){
 const bad=x.at<cursor||x.at+x.duration>last
 s+=row(x.at,esc(x.note)+' · до '+time(x.at+x.duration)+(x.tag?'<small>Чиж · '+x.tag+' · <a target="_blank" rel="noopener" href="'+(x.link||mapLink(r.city,x.note))+'">'+(x.link?'Билеты':'На карте')+' ↗</a></small>':'')+(bad?'<small class="warn">Пересечение или не успеваем к поезду</small>':''))
 cursor=Math.max(cursor,x.at+x.duration)
 }
 if(r.program?.length)s+='<p>Между занятиями заложено от 15 минут при автоподборе. Проверь расстояния, часы работы и билеты. После изменения идей собери день заново.</p>'
 s+=row(last,'Пора на станцию')+row(main[0],'В Москву · № '+esc(main[2])+'<small>Возвращение в '+time(main[1])+'</small>')
 s+=alt&&alt[1]<=end?row(alt[0],'Запасной поезд · в Москве в '+time(alt[1])):'<p class="warn">Запасного поезда в этом окне нет.</p>'
 if(!r.demo){
 for(const [link,title] of [[r.outUrl,'Билеты туда'],[url,'Обратно']])if(/^https:\/\/(www\.)?tutu\.ru\//.test(link))s+='<a target="_blank" rel="noopener" href="'+encodeURI(link)+'">'+title+' ↗</a>'
 if(!r.stamp)s+='<br><button class="primary" id="pin">Сохранить маршрут для всех</button>'
 }
 if(route&&room.pin)s+=' <button id="back">К общему плану</button>'
 el.innerHTML=s
 if($('back'))$('back').onclick=()=>{route=null;show()}
 if($('pin'))$('pin').onclick=run(async()=>{if(!id&&!await save())return;if(!requireMember())return;const next=await api('pin',{city:r.city,from:r.from,to:r.to});route=null;sync(next);invite()})
}
let events=[],ticketLink=null
async function leisure(){
 const seq=++feedSeq
 const [theme,spot,venue,url]=places[view]
 const target=$('events')
 const n=room.people.filter(p=>p.vote===view).reduce((a,p)=>a+p.tickets,0)
 target.innerHTML='<h3>'+cities[view]+'</h3><p>'+spot+' · прогулка без сеанса</p><a target="_blank" rel="noopener" href="'+url+'">'+venue+' ↗</a><p>'+(view===0?'По обычному графику экскурсии каждый час с 10:00. Уточни сеанс на выбранную дату. ':view===1?'Нужна предварительная запись. ':'')+'Свободные места проверь в кассе. Отметили покупку билетов — '+n+' из '+room.people.length+'.</p><button id="suggest">+ Предложить прогулку</button><div id="sessions"></div>'
 $('suggest').insertAdjacentHTML('beforebegin','<div id="activities">'+atlas[view].slice(1).map((x,i)=>'<button data-spot="'+i+'">+ '+esc(x)+'</button>').join('')+'</div>')
 $('activities').onclick=e=>{const i=e.target.dataset.spot;if(i!==undefined)fill({note:atlas[view][+i+1],city:view,at:720,duration:60})}
 $('suggest').onclick=()=>fill({note:spot,city:view,at:12*60,duration:60})
 if(view!==2)return
 $('sessions').textContent='Сверяю афишу…'
 try{
 const v=await api('events',{day:$('day').value})
 if(seq!==feedSeq)return
 events=v.events
 $('sessions').innerHTML=events.map((e,i)=>'<div class="line"><div>'+time(e.at)+' · '+esc(e.title)+'<small>'+(e.length?e.length+' мин':'Уточни длительность')+'</small><a href="'+e.url+'" target="_blank" rel="noopener">Выбор мест ↗</a></div><button data-session="'+i+'">В план</button></div>').join('')||'На выбранную дату сеансов с билетной ссылкой не найдено.'
 }catch{if(seq===feedSeq)$('sessions').textContent='Афиша не ответила. Проверь время на сайте театра.'}
}
function sync(v,init=false){
 if(v.id===room.id&&v.revision<room.revision)return
 if(room.id&&room.revision!==v.revision){route=null;epoch++}room=v;id=v.id;$('day').value=v.day;$('walk').value=v.walk
 if(init){
 const mine=v.people.find(p=>p.mine)
 view=mine?.vote??v.pin?.city??group().leaders[0]
 if(mine){interests=mine.interests||[];$('nick').value=mine.name;$('from').value=time(mine.from);$('to').value=time(mine.to);$('tickets').value=mine.tickets}
 $('city').value=mine?.vote??view;$('place').value=view
 }
 draw();leisure()
}
function requireMember(){
 if(room.people.some(p=>p.mine))return true
 $('nick').focus();notice('Укажи имя и сохрани свой ответ в группе.');return false
}
async function save(){
 if(!$('join').reportValidity())return false
 const fresh=!id
 const v=await api(id?'join':'create',{test:new URLSearchParams(location.search).get('test')==='1',interests,name:$('nick').value,from:min('from'),to:min('to'),day:$('day').value,vote:+$('city').value,walk:+$('walk').value,tickets:+$('tickets').value})
 if(fresh)history.replaceState(null,'','#'+v.id)
 sync(v);notice(fresh?'Поездка создана. Ссылка в адресной строке.':'Ответ сохранён')
 return true
}
$('join').onsubmit=run(async()=>{const fresh=!id;if(await save()&&fresh)invite()})
function invite(){$('url').value=location.href;$('invite').showModal()}
$('share').onclick=run(async()=>{if(id||await save())invite()})
$('close').onclick=()=>$('invite').close()
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);api('copied').catch(()=>{});$('invite').close();notice('Ссылка скопирована')}catch{$('url').select()}}
$('leave').onclick=run(async()=>{sync(await api('leave'));$('nick').value='';$('tickets').value=0})
function pick(i){
 if(+elCity.value!==i)$('tickets').value=0
 elCity.value=view=i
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
elCity.onchange=()=>{$('tickets').value=0;pick(+elCity.value)}
$('votes').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.city)}
for(const k of ['from','to','day','walk'])$(k).onchange=()=>{epoch++;route=null;draw();if(k==='day')leisure()}
async function search(demo){
 if(!demo&&!id&&$('nick').value.trim()&&!await save())return
 if(!demo&&id&&!requireMember())return
 if(id&&room.people.some(p=>p.mine&&(p.from!==min('from')||p.to!==min('to')||p.vote!==+elCity.value||JSON.stringify(p.interests||[])!==JSON.stringify(interests))))return notice('Сначала сохрани новый ответ в группе.')
 const {start,end}=group()
 if(!demo&&id&&room.people.find(p=>p.mine)?.vote!==view)return notice('Выбери город в разделе «Мой голос» и сохрани ответ.')
 if(!(end>start))return notice('Проверь общее время.')
 const seq=++epoch,city=view
 const args={interests,demo,city,day:$('day').value,from:start,to:end,walk:+$('walk').value}
 $('live').disabled=true;$('live').textContent='Сверяю расписание…'
 try{
 const result=await api('route',args)
 if(seq!==epoch)return notice('Параметры изменились. Повтори поиск.')
 route={...args,...result}
 show();$('result').scrollIntoView({block:'start'})
 }finally{$('live').disabled=false;$('live').textContent='Собрать мой день'}
}
$('live').onclick=run(()=>search(false));$('demo').onclick=run(()=>search(true))
function fill(x){
 ticketLink=x.link||null;editing=x.id||null;$('note').value=x.note;$('place').value=x.city;$('at').value=time(x.at);$('duration').value=x.duration||''
 $('submitIdea').textContent=editing?'Сохранить правку':'+ Добавить в план';$('cancel').hidden=false;$('note').focus()
}
$('events').onclick=e=>{const item=events[e.target.dataset.session];if(item)fill({link:item.url,note:item.title+' · Тверской театр драмы',at:item.at,duration:item.length,city:2})}
$('cancel').onclick=()=>{editing=null;ticketLink=null;$('add').reset();$('place').value=view;$('cancel').hidden=true;$('submitIdea').textContent='+ Добавить в план'}
$('add').onsubmit=run(async()=>{if(!requireMember())return;sync(await api('edit',{link:ticketLink,idea:editing,city:+$('place').value,note:$('note').value,at:min('at'),duration:+$('duration').value}));$('cancel').click();notice('Идея сохранена для всех')})
$('ideas').onclick=run(async e=>{
 const {edit,remove}=e.target.dataset
 if(edit)fill(room.ideas.find(x=>x.id===edit))
 if(remove&&requireMember()&&confirm('Убрать идею из общего плана?'))sync(await api('remove',{idea:remove}))
})
window.onhashchange=()=>location.reload()
run(async()=>{
 const opts=await api('options')
 cities=opts.cities;atlas=opts.atlas;tags=opts.tags
 for(let i=3;i<cities.length;i++)places.push([i===16?'Прогулка и мемориал':'Прогулка и музей',atlas[i][1],atlas[i][3],mapLink(i,atlas[i][3])])
 $('browse').add(new Option('Выбери город','',false,false));$('browse').options[0].disabled=true
 for(const k of ['city','place','browse'])cities.forEach((name,i)=>$(k).add(new Option(name,i)))
 for(let i=0;i<13;i++)$('tickets').add(new Option(i,i))
 Object.assign($('day'),{min:opts.today,max:opts.max,value:opts.day})
 if(id)sync(await api('read'),true);else{draw();leisure()}
 setInterval(async()=>{if(id&&!document.hidden&&!editing)try{const v=await api('read');if(v.revision>room.revision){sync(v);notice('Друзья обновили план')}}catch{}},8000)
})()
