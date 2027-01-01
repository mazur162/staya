function wishPanel(r){
 const changes=(r.program||[]).filter(x=>x.replaced).map(x=>'Время поездки не совпадает с графиком «'+x.replaced+'». Замена по расписанию '+(x.note.startsWith('Клинский краеведческий музей')?'музейного центра':x.osmHours?'OSM':'2ГИС')+' — «'+x.note+'». Уточните условия входа перед поездкой.')
 for(const x of r.program||[])if(x.info)changes.push('Для выставки выделен час по графику площадки. Это время посещения по плану. Вход для всей группы нужно уточнить.')
 const alt=r.program?.find(x=>x.link)
 if(r.withdrawn?.length)changes.push('Не получилось подтвердить места на всю группу на «'+r.withdrawn.join('», «')+'». '+(alt?'Включила «'+alt.note+'». Проверьте количество мест в кассе.':'Собрала день без этого сеанса. Другой подходящий сеанс не подтверждён.'))
 const summary=changes.length?'<aside style="padding:14px;background:#e8f6ef;color:#193f32;border-radius:16px;margin:12px 0"><b>Изменения в плане</b>'+changes.map(s=>'<div>'+esc(s)+'</div>').join('')+'</aside>':''
 if(!r.gaps?.length)return summary
 const link=(url,label)=>/^https:\/\/(www\.klinvk\.ru|tchaikovsky\.house|yandex\.ru|afisha\.yandex\.ru|quicktickets\.ru|shopotgoroda\.ru|www\.youtube\.com|dmkray\.ru|therails\.cc)\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url).replaceAll('"','&quot;')+'">'+esc(label)+' ↗</a>':''
 return summary+'<section style="padding:14px 16px;background:#fff4e9;color:#242639;border-radius:18px;margin:12px 0"><strong>Что не вошло и почему</strong>'+r.gaps.map((g,i)=>'<div style="margin-top:10px"><b>'+esc(g.tag)+'</b><div style="margin:4px 0 8px">'+esc(g.why)+'</div>'+(g.local?'<div style="padding:10px 0;border-top:1px solid #e9cdb8"><small>В этом городе · по согласованию</small><div>'+link(g.local.url,g.local.title)+'</div><p>'+esc(g.local.note)+'</p></div>':'')+(g.extra?'<p>'+link(g.extra.url,g.extra.title)+'</p>':'')+(g.options?.length?'<details><summary>Другие места · проверьте доступность</summary>'+g.options.map(p=>'<p>'+esc(p.name)+' · '+placeLinks(p)+'<small>'+esc(p.hours||'График неизвестен')+'</small></p>').join('')+'</details>':'')+link(g.url,g.action)+' '+(g.source?link(g.source,'График музея'):'')+'<div data-wish="'+i+'"></div></div>').join('')+'</section>'
}
const fromRasp=url=>typeof url==='string'&&url.startsWith('https://rasp.yandex.ru/')
function extraRail(city){
 const sites=[['Электрички.net','https://moskva.elektrichki.net/']]
 if(['Тверь','Клин','Солнечногорск'].includes(city))sites.push(['МТ ППК','https://mtppk.ru/passengers/raspis/'])
 return sites.map(([name,url])=>{
  const a=document.createElement('a')
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' · '+name+' ↗'
  return a
 })
}
const stationLabel=r=>r.kind==='outside'?'станция '+r.station:r.station+' вокзал'
function trainWarning(r){
 if(r.kind==='outside')return '<p><strong>Выезд из Лобни, за пределами Москвы.</strong> Дорога до Лобни не включена. Согласуйте с друзьями, успеет ли каждый. Обратно на Савёловский вокзал.</p>'
 if(r.kind==='rail')return '<p><strong>Поезд дальнего следования.</strong> Проверьте цену и места для всей компании до согласования. Возвращение на '+esc(stationLabel(r))+'.</p>'
 return ''
}
const railLabel=url=>fromRasp(url)?'Яндекс Расписания':'Туту'
function railCredit(r){
 if(!fromRasp(r.outUrl)&&!fromRasp(r.route?.url))return ''
 return '<div style="margin:12px 0"><iframe loading="lazy" title="Яндекс Расписания" src="https://yandex.st/rasp/media/apicc/copyright_vert_mono.html" width="240" height="130" style="max-width:100%;border:0"></iframe><br><small>Данные предоставлены сервисом <a target="_blank" rel="noopener" href="https://rasp.yandex.ru/">Яндекс.Расписания</a></small></div>'
}
const $=x=>document.getElementById(x),time=n=>(n>=1440?'+'+Math.floor(n/1440)+' дн. ':'')+[Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':'),min=id=>{let [h,m]=$(id).value.split(':');return +h*60 + +m},date=d=>d.split('-').reverse().join('.')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let id=location.hash.slice(1),token=sessionStorage.getItem('voltTrip:'+id)||(localStorage.flockToken||=crypto.randomUUID()),room={people:[],ideas:[]},cities=[],view=0,route=null,editing=null,timer,epoch=0,feedSeq=0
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
async function api(op,data={},progress){
 if(progress&&window.TextDecoderStream)data={...data,stream:true}
 // Only read-only requests may be repeated after an ambiguous network failure.
 const repeatable=op==='options'||op==='read'
 let res
 for(let attempt=0;attempt<(repeatable?3:1);attempt++){
 if(attempt)await new Promise(resolve=>setTimeout(resolve,attempt*900))
 try{
 res=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id,token,test:testMode,revision:room.revision,...data}),signal:AbortSignal.timeout(repeatable?12000:op==="ask"?130000:80000)})
 if(!repeatable||res.status<500)break
 }catch(e){
 if(!repeatable)throw Error('Связь прервалась. Проверь состояние поездки перед повтором.')
 if(attempt===2)throw Error('Нет связи с сервером. Проверь интернет и повтори попытку.')
 }
 }
 if(!res.ok&&res.status>=500)throw Error('Сервис временно недоступен. Повтори через минуту.')
 let v
 if(res.headers.get('content-type')?.includes('ndjson')){
 const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
 let buffer=''
 for(;;){
 const {value,done}=await reader.read()
 if(done)break
 buffer+=value
 const parts=buffer.split('\n');buffer=parts.pop()
 for(const part of parts.filter(Boolean)){
 const event=JSON.parse(part)
 if(event.preview)progress?.(event.preview)
 else if(event.step)progress?.(event.step)
 else v=event.result
 }
 }
 if(!v)throw Error('Связь прервалась. Повтори запрос.')
 }else v=await res.json()
 if(v.error){if(v.error.includes('изменил'))track('conflict');throw Object.assign(Error(v.error),{near:v.near,day:v.day,allowShift:v.allowShift,railLinks:v.railLinks})};return v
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
 const [start,end]=room.sharedSlots?room.sharedSlots[0]||[0,0]:[Math.max(...p.map(x=>x.from)),Math.min(...p.map(x=>x.to))]
 const votes=cities.map((_,i)=>room.people.filter(x=>(x.votes||[x.vote]).includes(i)).length)
 const top=Math.max(...votes),leaders=cities.map((_,i)=>i).filter(i=>votes[i]===top)
 const low=Math.max(...p.map(x=>x.walk??room.walk)),high=Math.min(...p.map(x=>x.limit??43200))
 return {start,end,votes,leaders,low,high}
}
function draw(){
 requestAnimationFrame(refreshWindow)
 const {start,end,votes,leaders,low,high}=group()
 const durationLabel=value=>{const [h,m]=value.split(':');return /^\d+:\d{2}$/.test(value)?[+h?h+' ч':'',+m?+m+' мин':''].filter(Boolean).join(' ')||'0 мин':value}
 $('lengthText').textContent='В городе от '+durationLabel($('walk').value)+($('limit').value?' до '+durationLabel($('limit').value):'')+' · изменить'
 $('groupHint').hidden=!room.people.length
 $('groupHint').textContent='Группа · '+room.people.length+' чел. · '+time(start)+'–'+time(end)+' · '+(low<=high?'от '+hours(low)+(high<43200?' до '+hours(high):''):'длительности не совпадают')+'. '
 if(room.people.length&&low<=high)$('groupHint').textContent=room.people.length===1?'Пока только ты. Пригласи друзей по ссылке.':'Всем удобно с '+time(start)+' до '+time(end)+' · '+room.people.length+' чел.'
 $('groupHint').classList.toggle('mismatch',end<=start||low>high)
 if(end<=start)$('groupHint').textContent='Общего времени нет. Между окнами '+(start-end)+' мин. Нужен запас на дорогу и прогулку.'
 $('tomorrow').hidden=$('weekend').hidden=!!id
 $('count').textContent=room.people.length||''
 $('mode').textContent=selected.length?'Выбрано · '+selected.length:'Можно несколько'
 $('people').innerHTML=room.people.map(p=>'<div class="line"><div><b>'+esc(p.name)+(p.mine?' · ты':'')+'</b><small>'+((p.votes||[p.vote]).map(i=>cities[i]).join(', ')||'Любой город')+(p.interests?.length?' · '+p.interests.map(i=>tags[i]).join(', '):'')+'</small></div>'+(p.calendar?'Календарь ✓':time(p.from)+'–'+time(p.to))+'</div>').join('')
 $('common').textContent=!(end>start)?'Общего времени нет. Измените границы поездки.':(id?'Все свободны с '+time(start)+' до '+time(end):time(start)+' – '+time(end))
 const conflict=!(high>=low&&low>0&&end>start)
 if(!(high>=low&&low>0))$('common').textContent='Длительности не совпадают. Проверь минимум и максимум.'
 else if(!conflict)$('common').textContent+=' · в городе '+(high===43200?'от '+durationLabel(hours(low)):durationLabel(hours(low))+'–'+durationLabel(hours(high)))
 $('common').className=conflict?'warn':'tag'
 together.refresh()
 window.voltAlerts?.(room)
 updateCity()
 $('ticketCity').hidden=!id||selected.length<2
 const prev=+$('city').value
 $('city').replaceChildren(...selected.map(i=>new Option(cities[i],i)))
 if(selected.includes(prev))$('city').value=prev
 else $('tickets').value=0
 $('welcomeTopics').querySelector('summary').textContent=interests.length?'Мои интересы · '+interests.length:'Мои интересы · по желанию'
 $('welcomePrefs').innerHTML=tags.map((tag,i)=>'<button type="button" data-tag="'+i+'" aria-pressed="'+interests.includes(i)+'">'+esc(tag)+'</button>').join('')
 $('prefs').innerHTML=tags.map((tag,i)=>'<button type="button" data-tag="'+i+'" aria-pressed="'+interests.includes(i)+'">'+tag+'</button>').join('')
 const ranking=votes.map((_,i)=>i).sort((a,b)=>votes[b]-votes[a])
 const relevant=new Set([...(chosen()?[view]:[]),...ranking.filter(i=>votes[i]||selected.includes(i))])
 const shortlist=[...new Set([...relevant,...ranking])].slice(0,Math.max(3,relevant.size))
 $('votes').innerHTML=shortlist.map(i=>'<button data-city="'+i+'" aria-pressed="'+selected.includes(i)+'"><span class="poster sheet'+Math.floor(i/3)+' band'+(i%3)+' pic0">'+postcard(i,0)+'</span>'+cities[i]+'<small>'+places[i][0]+'</small><b>'+(selected.includes(i)?'✓ Мой голос':'+ Голосовать')+(votes[i]?' · '+votes[i]:'')+'</b></button>').join('')
 const mine=room.people.find(p=>p.mine)
 const timesChanged=mine&&(mine.from!==min('from')||mine.to!==deadline()||(mine.walk??room.walk)!==span('walk')||(mine.limit??43200)!==span('limit'))
 const votesChanged=mine&&JSON.stringify(mine.votes||[mine.vote])!==JSON.stringify(selected)
 const cityChanged=room.owner&&!room.pin&&room.destination!==(chosen()?view:null)&&(chosen()||room.destination!=null)
 $('saveTime').textContent=timesChanged?'Сохранить время':'Сохранить город'
 $('saveTime').hidden=!timesChanged&&!cityChanged
 $('saveVotes').hidden=!votesChanged
 const lead=!votes.some(Boolean)?'':leaders.length>1?'Пока ничья. ':'Лидер — '+cities[leaders[0]]+'. '
 $('why').textContent=lead+(votesChanged?'Голоса ещё не сохранены.':mine?'':id?'Присоединись, чтобы голосовать.':selected.length?'Создай поездку, чтобы сохранить голоса.':'')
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
 el.querySelector('.tripMap')?.dispose?.()
 together.event(r)
 $('calendar').hidden=!r?.route?.main||r.demo||!!(r.savedRevision&&r.savedRevision!==room.revision)
 if(!r){
  el.innerHTML='<div class="emptyPlan"><strong>Что войдёт в маршрут</strong><ol><li>Электрички туда и обратно</li><li>Места и встречи по времени</li><li>По 30 минут на дорогу от станции и обратно</li></ol><button id="startPlan">Перейти к подбору</button></div>'
  if($('conversation').querySelector('.itinerary')){
   el.innerHTML='<button id="startPlan" class="primary">Открыть маршрут Вольта</button>'
   $('startPlan').onclick=()=>jump('conversation')
  }else $('startPlan').onclick=()=>jump('assistant')
  return
 }
 const {out,main,alt,name,station,url}=r.route
 const {start,end}=group()
 const outsideTime=out&&main&&(room.sharedSlots||[[start,end]]).every(([a,b])=>out[0]<a||main[1]>b)
 let s='<h3>'+name+' · '+date(r.day)+'</h3><p>'+(r.demo?'Учебное расписание, не для поездки':r.changed?'Предпросмотр изменений':r.stamp?'Общий сохранённый план · обнови поезда перед выездом':'Расписание поездов · возможен кэш до 15 минут')+'</p>'
 if(!main){
 const a=r.alternative
 el.innerHTML=s+'<p class="warn">Нет пары поездов в выбранное время. '+(a?'Ближайший вариант с нужной длительностью прогулки — выезд в '+time(a.start)+', возвращение в '+time(a.end)+'. Согласуйте новое время с друзьями.':'Сократи прогулку или выбери другой город.')+'</p>';return
 }
 s+='<p class="tag">В городе '+hours(main[0]-out[1]-60)+' · возврат '+date(new Date(Date.parse(r.day)+Math.floor(main[1]/1440)*86400000).toISOString().slice(0,10))+' к '+time(main[1]%1440)+'</p>'
 if(main[1]>=1440)s+='<p>Занятия предложены на первый день. Ночлег и следующие дни планируются отдельно.</p>'
 if(r.savedRevision&&r.savedRevision!==room.revision)s='<p class="warn">Согласование сброшено. '+(outsideTime?'Поезда не подходят по времени.':'Условия поездки изменились.')+' <button class="primary" id="rebuild">Пересобрать план</button></p><h3>Прошлый план · '+esc(name)+'</h3>'
 if((!r.savedRevision||r.savedRevision===room.revision)&&(outsideTime))s+='<p class="warn">Поезда не укладываются в новое общее время. Обнови подбор.</p>'
 if(r.ai?.error)s+='<p class="warn">'+esc(r.ai.error)+'</p>'
 else if(r.ai?.sources){
 s+='<div class="aiBox"><strong>Вольт</strong><p>'+esc(r.ai.why)+'</p><details><summary>Источники по городу · '+r.ai.sources.length+'</summary><p>Поиск от '+new Date(r.ai.stamp).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК. Сверь дату, часы работы, сеансы и свободные места у продавца.</p>'+r.ai.sources.map(x=>'<a rel="noopener noreferrer" target="_blank" href="'+encodeURI(x.url).replaceAll('%25','%')+'">'+esc(x.title)+' ↗</a><small>'+esc(x.text)+'</small>').join('')+'</details></div>'
 }
 const row=(t,v)=>'<div class="line routeStop"><time>'+time(t)+'</time><div>'+v+'</div></div>'
 if(r.weather)s+=together.sky(r)
 const first=out[1]+30,last=main[0]-returnBuffer(r)
 s+=trainWarning(r.route)+row(out[0],stationLabel(r.route)+' · № '+esc(out[2])+'<small>Прибытие в '+time(out[1])+'</small>')
 let cursor=first
 const items=(r.snapshot||room.ideas).concat(r.program||[]).filter(x=>x.city===r.city).sort((a,b)=>a.at-b.at)
 if(!items.length&&!r.program?.length)s+=row(first,places[r.city][1]+'<small>Идея Вольта · до '+time(last)+'</small>')
 for(const x of items){
 const bad=x.at<cursor||x.at+x.duration>last
 s+=row(x.at,esc(x.note)+' · до '+time(x.at+x.duration)+timingInfo(x)+(x.tag?'<small>Вольт · '+x.tag+' · <a target="_blank" rel="noopener" href="'+(x.link||mapLink(r.city,x.note))+'">'+(x.link?'Билеты':x.poi?'Яндекс Карты':'На карте')+' ↗</a></small>':'')+(bad?'<small class="warn">Пересечение или не успеваем к поезду</small>':''))
 cursor=Math.max(cursor,x.at+x.duration)
 }
 if(r.program?.length)s+='<p>Проверь праздничные часы работы и билеты. После изменения идей собери день заново.</p>'
 s+=row(last,'Пора на станцию')+row(main[0],'В Москву · № '+esc(main[2])+'<small>Возвращение в '+time(main[1])+'</small>')
 s+=alt&&alt[1]<=end?row(alt[0],'Запасной поезд · в Москве в '+time(alt[1])):'<p class="warn">Запасного поезда в этом окне нет.</p>'
 if(!r.demo){
 for(const [link,title] of [[r.outUrl,railLabel(r.outUrl)+' · расписание туда'],[url,railLabel(url)+' · расписание обратно']])if(fromRasp(link)||/^https:\/\/(www\.)?tutu\.ru\//.test(link))s+='<a target="_blank" rel="noopener" href="'+encodeURI(link)+'">'+title+' ↗</a>'
 s+=railCredit(r)+wishPanel(r)
 if(!r.stamp)s+='<br><button class="primary" id="pin">Сохранить маршрут для всех</button>'
 }
 if(route&&room.pin)s+=' <button id="back">К общему плану</button>'
 el.innerHTML=s
 if(!$('decision').hidden){
 el.querySelector('h3')?.remove()
 el.querySelector('p')?.remove()
 }
 if(!r.demo&&(!r.savedRevision||r.savedRevision===room.revision))routeTickets(el,r,partySize(),r.snapshot||room.ideas)
 if(r===room.pin&&r.savedRevision===room.revision)railInventory(el,r,partySize())
 travelInfo(el,r,items)
 savedTools(el,r,items.filter(x=>!r.program?.includes(x)))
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
 if($('rebuild'))$('rebuild').onclick=()=>{track('rebuild_start');jump('assistant');pick(r.city);$('chat').requestSubmit()}
 if($('back'))$('back').onclick=()=>{route=null;show()}
 if($('pin'))$('pin').onclick=run(async()=>{if(!id&&!await save())return;if(!requireMember())return;const next=await api('pin',{city:r.city,from:r.from,to:r.to});route=null;sync(next);invite()})
}
let events=[],ticketLink=null
let guideKind='places',extraSeq=0,conditionsKey=''
const chosen=()=>$('destination').value!==''
function updateCity(){
 $('chooseCity').textContent=chosen()?cities[view]:'На выбор Вольта'
 $('chooseCity').disabled=false
 $('townGuide').hidden=!chosen()
 $('townGuide').textContent=$('returnDay').value>$('day').value?'Досуг и ночлег →':'Места и афиша →'
 $('live').hidden=!chosen()
 $('demo').textContent=chosen()?'Пример маршрута':'Пример · Сергиев Посад'
 $('live').textContent=chosen()?'Маршрут · '+cities[view]:'Подобрать с Вольтом'
 $('demo').hidden=chosen()&&view>2
 if(!editing&&!ticketLink&&(!$('note').value.trim()||!$('place').value))$('place').value=$('destination').value
 ideaTown()
}
function ideaTown(){
 const city=$('place').value
 $('ideaTown').textContent=cities[city]||'Город пока не выбран'
 if(city!==''&&city!==$('destination').value&&!editing)$('cancel').hidden=false
}
function conditions(){
 const city=view,day=$('day').value,key=chosen()&&day?city+'|'+day:''
 if(key===conditionsKey)return
 conditionsKey=key
 const box=$('conditions')
 box.hidden=true
 if(!key)return
 api('guide',{kind:'conditions',city,day}).then(({forecast:f,sun})=>{
  if(key!==conditionsKey)return
  const parts=[f&&f.low+'…'+f.high+' °C',f&&'Осадки '+f.rain+'%',sun&&'Закат '+time(sun.set)].filter(Boolean)
  box.innerHTML=f?together.icon(f.slots?.some(s=>s.wet)):''
  if(f)box.title=(f.provider||'Open-Meteo')+' · прогноз на день'
  for(const part of parts){const span=document.createElement('span');span.textContent=part;box.append(span)}
  box.hidden=!parts.length
 }).catch(()=>{})
}
function guideMode(kind){
 guideKind=kind
 const seq=++extraSeq
 for(const button of document.querySelectorAll('.guideModes button'))button.setAttribute('aria-pressed',String(button.id===kind+'Tab'))
 const extra=!['places','events'].includes(kind)
 $('events').hidden=extra||!chosen()
 $('events').classList.toggle('listings',kind==='events')
 $('extraPanel').hidden=!extra||!chosen()
 if(extra&&chosen())renderExtra(kind,seq)
}
for(const button of document.querySelectorAll('.guideModes button'))button.onclick=()=>{
 guideMode(button.id.slice(0,-3))
 window.voltReact?.('fun',true)
}
function freeSlot(item){
 const {start,end}=group(),plan=route||room.pin
 const train=plan?.city===view&&plan.day===$('day').value&&plan.route?.main?plan.route:null
 const busy=room.ideas.filter(x=>x.city===view)
 for(const [from,to] of item.hours??[[0,1440]]){
  const first=Math.max(start,from,train?train.out[1]+30:0)
  const last=Math.min(end,to,train?train.main[0]-30:1440)-item.minutes
  const preferred=item.hours?780:720
  const fits=t=>t>=first&&t<=last&&!busy.some(x=>x.at<t+item.minutes&&x.at+x.duration>t)
  if(fits(preferred))return preferred
  for(let t=Math.ceil(first/5)*5;t<=last;t+=5)if(fits(t))return t
 }
 return null
}
async function renderExtra(kind,seq){
 const panel=$('extraPanel'),city=view,day=$('day').value,until=$('returnDay').value
 panel.textContent='Ищу варианты…'
 const data=await api('guide',{kind,city,day,until}).catch(()=>({unavailable:true}))
 if(seq!==extraSeq)return
 panel.replaceChildren()
 const tip=document.createElement('small')
 tip.textContent={cafe:(data.source==='osm'?'© OpenStreetMap contributors':'2ГИС')+' · Обычные часы работы. В праздники уточни график.',sights:'Википедия · В радиусе 3 км от центра',stay:'Маршрут · '+date(day)+' — '+date(until)+' · Цены и наличие у отеля'}[kind]
 panel.append(tip)
 if(!data.items?.length){
  const retry=document.createElement('button')
  retry.textContent=data.unavailable?'Сервис недоступен · повторить':'Нет вариантов · обновить'
  retry.onclick=()=>guideMode(kind)
  panel.append(retry)
  return
 }
 const list=document.createElement('div')
 list.className='guideGrid'
 for(const item of data.items){
  const card=document.createElement('div'),title=document.createElement('h3'),meta=document.createElement('p'),actions=document.createElement('div')
  title.textContent=item.name
  const schedule=item.hours?.map(([a,b])=>time(a)+'–'+(b===1440?'24:00':time(b))).join(', ')
  meta.textContent=[item.meta,kind==='cafe'?(schedule??'Уточни часы работы')||'Выходной':''].filter(Boolean).join(' · ')
  const link=document.createElement('a')
  link.target='_blank';link.rel='noopener noreferrer';link.href=item.url
  link.textContent={cafe:'На карте ↗',sights:'Об истории ↗',stay:'Проверить номера ↗'}[kind]
  actions.append(link)
  if(item.minutes){
   const add=document.createElement('button'),slot=freeSlot(item)
   add.disabled=slot===null
   add.textContent=add.disabled?'Нет окна':'+ В план · '+time(slot)
   add.onclick=()=>fill({note:[item.name,kind==='cafe'&&item.meta].filter(Boolean).join(' · ').slice(0,100),city,at:slot,duration:item.minutes})
   actions.append(add)
  }
  card.append(title,meta,actions);list.append(card)
 }
 panel.append(list)
}
async function leisure(){
 const seq=++feedSeq
 conditions()
 $('guidePick').hidden=chosen()
 if($('changeTown'))$('changeTown').hidden=!chosen()
 if($('quickTowns'))$('quickTowns').hidden=chosen()
 $('townLabel').textContent=chosen()?cities[view]+' · '+date($('day').value).slice(0,5):'Места, кафе и афиша'
 document.querySelector('.guideModes').hidden=!chosen()
 $('stayTab').hidden=!($('returnDay').value>$('day').value)
 if(!chosen()){guideMode('places');events=[];$('events').replaceChildren();return}
 if(guideKind==='stay'&&$('stayTab').hidden)guideKind='places'
 const [theme,spot,venue,url]=places[view]
 const target=$('events')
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
 guideMode(guideKind)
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
function railInventory(el,r,n,draftId){
 if(!r.route?.main||r.demo)return
 const info=document.createElement('section')
 info.className='railInventory'
 const text=document.createElement('p')
 info.append(text)
 const display=v=>{
  if(r.route.kind!=='rail'){
   text.textContent='Электричка · число сидячих мест для компании не подтверждено.'
   return
  }
  const time=v?.checked?new Date(v.checked).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow'}):''
  const counts=v?.counts||[]
  const known=counts.length===2&&counts.every(Number.isInteger)
  const status=counts.some(x=>Number.isInteger(x)&&x<n)?'Не хватает мест':known?'Мест достаточно':'Остаток не подтверждён'
  text.textContent=status+' · '+n+' чел.'+(time?' · '+time+' МСК':'')+'\nТуда '+(counts[0]??'—')+' · обратно '+(counts[1]??'—')+'. Места рядом не гарантированы. Брони нет.'
 }
 const current=()=>r.seats?.checked>Date.now()-120000?r.seats:null
 display(current())
 if(r.route.kind==='rail'&&(draftId||r===room.pin)){
  const refresh=document.createElement('button')
  refresh.type='button'
  refresh.textContent='Проверить места на всех'
  refresh.onclick=run(async()=>{
   refresh.disabled=true
   text.textContent='Сверяю оба поезда с кассой…'
   try{
    const {seats}=await api('seats',draftId?{draftId}:{version:room.planVersion??r.savedRevision})
    r.seats=seats
    display(seats)
    setTimeout(()=>{if(info.isConnected&&r.seats===seats)display(null)},120000)
   }catch(e){display(null);throw e}finally{refresh.disabled=false}
  })
  info.append(refresh)
  if(draftId&&!current())setTimeout(()=>{if(info.isConnected&&!refresh.disabled&&!current())refresh.click()},350)
  if(current())setTimeout(()=>{if(info.isConnected)display(current())},r.seats.checked+120010-Date.now())
 }
 el.append(info)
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
 const nextCity=v.pin?.city??v.destination
 const previousCity=room.pin?.city??room.destination
 if(!init&&room.id===v.id&&previousCity!==nextCity&&$('destination').value===String(previousCity??'')){
 $('destination').value=nextCity??''
 view=nextCity??0
 }
 if(room.id===v.id&&room.day!==v.day){
 init=true
 $('clearChat').click()
 notice('Новая дата · '+date(v.day)+'. Проверь своё время и пересобери план.')
 }
 if(room.id&&room.revision!==v.revision){route=null;epoch++}room=v;id=v.id;$('day').value=v.day;$('returnDay').min=v.day
 $('qa').hidden=!v.qa
 const guest=!v.people.some(p=>p.mine)
 $('arrival').hidden=!guest;if(guest&&init)timePanel.open=true
 document.body.classList.toggle('guest',guest);document.body.classList.toggle('firstInvite',guest&&!v.pin)
 document.body.classList.add('sharedTrip')
 $('poll').hidden=guest
 if(guest)$('quickName').autocomplete='nickname'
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
 $('answer').textContent='Присоединиться'
 document.querySelector('header h1').textContent=guest?(v.people[0]?.name?.length<=10?v.people[0].name+' зовёт в поездку':'Тебя зовут в поездку'):'Наша поездка'
 document.querySelector('header small').textContent=(cities[nextCity]||'Из Москвы')+' · '+date(v.day)
 document.querySelector('header p').textContent=guest?'Укажи свободное время. Я учту его в общем плане.':'Я Вольт. Помогу выбрать маршрут с учётом пожеланий друзей.'
 document.querySelector('#assistant h2').textContent=guest?'Когда можешь поехать?':'Моё время и город'
 
 recent()
 if(init){
 const mine=v.people.find(p=>p.mine)
 $('walk').value=hours(mine?.walk??v.walk)
 $('limit').value=mine?.limit&&mine.limit<43200?hours(mine.limit):''
 $('returnDay').value=new Date(Date.parse(v.day)+Math.floor((mine?.to??v.people[0]?.to??0)/1440)*86400000).toISOString().slice(0,10)
 const dest=v.pin?.city??v.destination??(v.destination===undefined?mine?.vote??(group().votes.some(Boolean)?group().leaders[0]:null):null)
 if(v.pin?.budget)setExpenses(v.pin.budget)
 $('destination').value=dest??''
 view=dest??0;selected=mine?(mine.votes||[mine.vote].filter(Number.isInteger)):[]
 if(mine){interests=mine.interests||[];$('nick').value=mine.name;$('from').value=time(mine.from);$('to').value=time(mine.to%1440);$('tickets').value=mine.tickets}
 $('city').replaceChildren(new Option('',mine?.vote??view))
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
 track('join_submit')
 $('answer').disabled=true
 try{
 if(await save()){
 timePanel.open=false
 jump('assistant')
 $('notice').hidden=true; $('groupHint').textContent='Ты в компании. '+$('groupHint').textContent
 }
 }finally{$('answer').disabled=false}
})
function requireMember(){
 if(room.people.some(p=>p.mine))return true
 jump('crew');$('nick').focus({preventScroll:true});notice('Укажи имя и сохрани свой ответ в группе.');return false
}
async function save(windows,calendarDraft){
 if(!cities.length)return false
 if(!id&&!$('nick').value.trim())$('nick').value='Организатор'
 if(!$('join').reportValidity())return false
 if(!$('nick').value.trim())throw Error('Укажи имя или ник')
 validateTimes()
 const fresh=!id
 const v=await api(id?'join':'create',{windows,calendarDraft,destination:chosen()?view:null,votes:selected,test:new URLSearchParams(location.search).get('test')==='1',interests,name:$('nick').value,from:min('from'),to:deadline(),day:$('day').value,vote:selected.length?+$('city').value:null,walk:span('walk'),limit:span('limit'),tickets:+$('tickets').value})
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
$('nativeInvite').hidden=typeof navigator.share!=='function'
$('nativeInvite').onclick=run(async()=>{
 try{
 await navigator.share({title:'Поездка со Стаей',text:'Поехали вместе? Укажи, когда тебе удобно.',url:location.href})
 track('native_share')
 $('invite').close()
 }catch(e){if(e.name!=='AbortError')notice('Скопируй ссылку и отправь её друзьям')}
})
function invite(){
 track('share_open')
 $('rotate').hidden=!room.owner
 $('expiry').textContent=(room.qa?'Тестовая ссылка · не для пилота. ':'')+'Доступ до '+new Date(room.expires).toLocaleDateString('ru-RU')
 $('url').value=location.href;$('invite').showModal()}
$('share').onclick=run(async()=>{
 if(!id){
 $('share').disabled=true
 try{if(await save())invite()}finally{$('share').disabled=false}
 return
 }
 if(room.owner&&!room.pin&&room.destination!==(chosen()?view:null)&&(chosen()||room.destination!=null)){
  notice('Сохрани город для группы перед приглашением.');jump('assistant');$('saveTime').focus({preventScroll:true});return
 }
 invite()
})
$('close').onclick=()=>$('invite').close()
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);api('copied').catch(()=>{});$('invite').close();notice('Ссылка скопирована','yes')}catch{$('url').select()}}
$('leave').onclick=run(async()=>{sync(await api('leave'));$('nick').value='';$('tickets').value=0})
function pick(i){
 const next=i===null?'':String(i)
 if(next===$('destination').value)return
 $('destination').value=next;view=i??0
 route=null;epoch++;draw();leisure()
 $('destination').dispatchEvent(new Event('change',{bubbles:true}))
}
let voting=false
function openPicker(vote=false){
 voting=vote
 $('pickerTitle').textContent=vote?'За какие города ты?':'Куда поедем?'
 $('autoPick').hidden=vote
 $('doneVotes').hidden=!vote
 $('filter').value=''
 matches()
 $('cityPicker').showModal()
 $('filter').focus()
}
$('chooseCity').onclick=$('guidePick').onclick=()=>openPicker()
if($('changeTown'))$('changeTown').onclick=()=>openPicker()
$('moreCity').onclick=()=>openPicker(true)
$('closePicker').onclick=$('doneVotes').onclick=()=>$('cityPicker').close()
$('autoPick').onclick=()=>{$('cityPicker').close();pick(null)}
function matches(){
 const norm=s=>s.trim().toLowerCase().replaceAll('ё','е')
 const query=norm($('filter').value)
 $('autoPick').hidden=voting||!!query
 $('matches').innerHTML=cities.map((name,i)=>norm(name).includes(query)?'<button data-match="'+i+'" aria-pressed="'+(voting?selected.includes(i):String(i)===$('destination').value)+'">'+name+'</button>':'').join('')||'Такого города пока нет'
 $('doneVotes').textContent='Готово · '+selected.length
}
$('filter').oninput=matches
$('filter').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('matches').querySelector('button')?.click()}}
$('matches').onclick=e=>{
 const i=e.target.dataset.match
 if(i===undefined)return
 if(!voting){$('cityPicker').close();pick(+i);return}
 toggle(+i)
 e.target.setAttribute('aria-pressed',String(selected.includes(+i)))
 $('doneVotes').textContent='Готово · '+selected.length
}
function toggle(i){
 epoch++
 selected=selected.includes(i)?selected.filter(n=>n!==i):[...selected,i]
 draw()
 reactAt('dest',selected.includes(i)?'yes':'think')
}
$('votes').onclick=e=>{
 const b=e.target.closest('button')
 if(b){toggle(+b.dataset.city);$('votes').querySelector('[data-city="'+b.dataset.city+'"]')?.focus({preventScroll:true})}
}
$('welcomePrefs').onclick=$('prefs').onclick=e=>{
 const i=e.target.dataset.tag
 if(i===undefined)return
 interests=interests.includes(+i)?interests.filter(x=>x!==+i):[...interests,+i]
 route=null;epoch++;draw()
}
const elCity=$('city')
elCity.onchange=()=>{$('tickets').value=0;draw()}
for(const k of ['from','to','day','returnDay','walk','limit'])$(k).onchange=()=>{
 if(k==='day')$('returnDay').min=$('returnDay').value=$('day').value
 epoch++;route=null;draw()
 if(k==='day'||k==='returnDay')leisure()
 else if(chosen()&&['cafe','sights'].includes(guideKind))guideMode(guideKind)
}
async function search(demo){
 if(!demo&&!chosen()){jump('assistant');$('chat').requestSubmit();return}
 if(demo&&!chosen())pick(0)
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
 route={...args,...result};if(['cafe','sights'].includes(guideKind))guideMode(guideKind)
 show();jump('result')
 }finally{$('live').disabled=false;updateCity()}
}
$('live').onclick=run(()=>search(false));$('demo').onclick=run(()=>search(true))
let editBase
function fill(x){
 editBase={day:room.day,revision:room.revision}
 ticketLink=x.link||null;editing=x.id||null;$('note').value=x.note;$('place').value=x.city;ideaTown();$('at').value=time(x.at);$('duration').value=x.duration||''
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
$('cancel').onclick=()=>{editing=null;ticketLink=null;$('add').reset();$('place').value=$('destination').value;ideaTown();$('cancel').hidden=true;$('submitIdea').textContent=id?'+ Добавить в план':'Создать поездку и добавить'}
$('add').onsubmit=run(async()=>{
 if($('place').value===''){openPicker();return}
 const idea={link:ticketLink,idea:editing,city:+$('place').value,note:$('note').value,at:min('at'),duration:+$('duration').value}
 $('submitIdea').disabled=true
 try{
  if(!id&&!await save())return
  if(!requireMember())return
  sync(await api('edit',{...idea,...(editing?editBase:{day:room.day})}))
  $('cancel').click()
  notice('Идея сохранена','cheer')
  window.voltReact?.('friends',true)
 }finally{$('submitIdea').disabled=false}
})
$('ideas').onclick=run(async e=>{
 const {edit,remove}=e.target.dataset
 if(edit)fill(room.ideas.find(x=>x.id===edit))
 if(remove&&requireMember()&&confirm('Убрать идею из общего плана?'))sync(await api('remove',{idea:remove,day:room.day}))
})
window.onhashchange=()=>location.reload()
run(async()=>{
 const retryStart=message=>{
 const info=$('tripError')
 info.hidden=false
 info.textContent=message+' '
 const retry=document.createElement('button')
 retry.type='button';retry.textContent='Повторить загрузку'
 retry.onclick=()=>location.reload()
 info.append(retry)
 $('sendQ').disabled=$('share').disabled=true
 }
 let opts
 try{opts=await api('options')}catch(e){retryStart(e.message);return}
 together.setup(opts);Object.assign($('extraDate'),{min:opts.today,max:opts.max})
 footEnabled=opts.footEnabled;cities=opts.cities;atlas=opts.atlas;tags=opts.tags
 // Reuse the same catalogue and destination selection as the main planner.
 if($('quickTowns'))for(const [i,name] of cities.slice(0,3).entries()){
  const town=document.createElement('button')
  town.type='button'
  town.innerHTML='<span class="poster">'+postcard(i,0)+'</span><span>'+esc(name)+'<small>'+esc(places[i][0])+'</small></span>'
  town.onclick=()=>{pick(i);$('changeTown')?.focus({preventScroll:true})}
  $('quickTowns').append(town)
 }
 for(let i=3;i<cities.length;i++)places.push([i===16?'Прогулка и мемориал':'Прогулка и музей',atlas[i][1],atlas[i][3],mapLink(i,atlas[i][3])])

 $('sendQ').disabled=false
 const saturday=new Date(Date.parse(opts.today)+((6-new Date(opts.today).getUTCDay()+7)%7||7)*86400000).toISOString().slice(0,10)
 function setDay(day){$('day').value=day;$('day').dispatchEvent(new Event('change'))}
 $('tomorrow').onclick=()=>setDay(opts.day)
 $('weekend').onclick=()=>setDay(saturday)
 $('flex').onclick=()=>{$('from').value='00:00';$('to').value='23:59';$('from').dispatchEvent(new Event('change'))}
 for(let i=0;i<13;i++)$('tickets').add(new Option(i,i))
 Object.assign($('returnDay'),{min:opts.day,max:opts.max,value:opts.day})
 Object.assign($('day'),{min:opts.today,max:opts.max,value:opts.day})
 if(id){try{sync(await api('read'),true)
 if(sessionStorage.getItem('voltPlan')===id){
  sessionStorage.removeItem('voltPlan')
  if(room.pin)jump('result')
 }
 }catch(err){retryStart(err.message);return}track(room.people.some(p=>p.mine)?'open':'invite_open')}else{draw();leisure();recent();track('open')}
 document.addEventListener('input',()=>track('input'),{once:true})
 let reading=false
 async function refreshShared(){
 if(reading||!id||document.hidden||editing)return
 reading=true
 try{const v=await api('read');$('syncState').textContent='';if(v.id===id&&v.revision===room.revision){room.alerts=v.alerts;window.voltAlerts?.(room)}if(v.id===id&&v.revision>room.revision){const sameDay=room.day===v.day;sync(v);if(sameDay&&!v.pin&&document.body.dataset.section==='crew')notice('Ответы обновлены')}}catch(err){$('syncState').textContent=err.message.includes('устарела')?'Ссылка больше не действует. Запроси новую у организатора.':'Не удалось обновить ответы. Повторим через 5 секунд.'}finally{reading=false}
 }
 setInterval(refreshShared,5000)
 setInterval(together.check,60000)
 document.addEventListener('visibilitychange',together.check)
 together.check()
 document.addEventListener('visibilitychange',refreshShared)
 window.addEventListener('pageshow',refreshShared)
})()

const bar=document.querySelector('main>nav')
const navGroup={assistant:'assistant',conversation:'assistant',dest:'crew',crew:'crew',result:'result',friends:'fun',fun:'fun'}
const subTabs=document.createElement('div')
subTabs.className='tripSwitch'
subTabs.setAttribute('role','group')
subTabs.setAttribute('aria-label','Подразделы')
document.querySelector('.layout').before(subTabs)
function showPage(page){
 const root=navGroup[page]||'assistant'
 document.body.dataset.section=page==='conversation'?'assistant':page
 for(const tab of bar.querySelectorAll('[data-jump]')){
 if(tab.dataset.jump===root)tab.setAttribute('aria-current','page')
 else tab.removeAttribute('aria-current')
 }
 const options=root==='crew'?[['crew','Участники'],['dest','Голосование']]:root==='fun'?[['fun','Гид по городу'],['friends','Идеи друзей']]:[]
 const lead=$(page)?.querySelector('.sectionLead')
 if(lead&&options.length)lead.append(subTabs)
 subTabs.hidden=!options.length
 subTabs.replaceChildren()
 for(const [key,label] of options){
 const b=document.createElement('button')
 b.textContent=label;b.type='button';b.dataset.tab=key;b.setAttribute('aria-pressed',String(page===key));b.onclick=()=>jump(key)
 subTabs.append(b)
 }
}
function jump(page){
 showPage(page)
 const top=page==='conversation'?scrollY+$('conversation').getBoundingClientRect().top-bar.offsetHeight-12:0
 window.scrollTo({top,behavior:'instant'})
}
bar.addEventListener('click',e=>{
 const b=e.target.closest('[data-jump]')
 if(b)jump(b.dataset.jump)
})
document.querySelector('.skip').addEventListener('click',()=>showPage('assistant'))
$('townGuide').onclick=$('fromGuide').onclick=()=>jump('fun')
showPage('assistant')
const timePanel=$('timePanel')
function refreshWindow(){
 const range=$('from').value+' – '+$('to').value
 const extra=$('day').value===$('returnDay').value?'':' · обратно '+$('returnDay').value.split('-').reverse().slice(0,2).join('.')
 $('timeRange').textContent=range+extra
}
$('assistant').addEventListener('input',refreshWindow)
$('assistant').addEventListener('change',refreshWindow)
document.addEventListener('click',()=>requestAnimationFrame(refreshWindow))
new MutationObserver(()=>{
 refreshWindow()
 if(!timePanel.open && !$('tripError').hidden)timePanel.open=true
}).observe($('assistant'),{attributes:true,attributeFilter:['hidden','open'],subtree:true})
document.addEventListener('invalid',e=>{
 if($('assistant').contains(e.target)){
 showPage('assistant')
 if(timePanel.contains(e.target))if(!timePanel.open)timePanel.open=true
 if($('bounds').contains(e.target))$('bounds').open=true
 }else if($('crew').contains(e.target))showPage('crew')
},true)
refreshWindow()
// One in-flight request. Progress and final result share the same HTTP response.
let lastPreview=null,changeFrom=null,activeChoice=null
async function streamedAsk(payload,line){
 const stages=[]
 const liveEpoch=epoch
 const data=await api('ask',payload,step=>{
  if(typeof step==='object'){
   if(!line.isConnected||epoch!==liveEpoch)return
   line.className='bubble bot previewRoute'
   line.innerHTML='<h3>'+esc(step.name)+' · '+date(step.day)+'</h3><p>Выезд '+time(step.out[0])+' · обратно в Москве '+time(step.back[1])+'</p>'+
    step.items.map(x=>'<div class="step"><time>'+time(x.at)+'</time><div><b>'+esc(x.note)+'</b><small>До '+time(x.at+x.duration)+'</small></div></div>').join('')+
    '<small>Предварительный план · уточняю порядок и погоду. Билеты не забронированы.</small>'
   $('conversation').scrollTop=line.offsetTop
   return
  }
  stages.push(step)
  if(!line.isConnected)return
  line.textContent=step
  $('conversation').scrollTop=$('conversation').scrollHeight
 })
 return {...data,stages}
}
const costFields={cap:'vCap',train:'vTrain',meal:'vMeal',museum:'vMuseum',event:'vEvent',other:'vOther'}
const rub=n=>n.toLocaleString('ru-RU')+' ₽'
function readExpenses(){
 const values={}
 for(const [k,key] of Object.entries(costFields)){
  const el=$(key)
  if(el.value!=='')values[k]=Math.max(0,Math.min(1000000,Math.round(+el.value)))
 }
 return values
}
function setExpenses(values){
 for(const [k,key] of Object.entries(costFields))$(key).value=values?.[k]??$(key).defaultValue
}
function estimate(r,ideas,n,b){
 const {out,main}=r.route
 const costs=[],unknown=[]
 function add(name,price,source){
  if(price==null)unknown.push(name)
  else costs.push([name,price,source])
 }
 const fares=[out[3],main[3]]
 if(fares.every(Number.isFinite)&&b.train==null)add('Поезда',fares[0]+fares[1],'Туту · '+fares.join(' + '))
 else add('Поезда',b.train,b.train==null?'':'ваша сумма')
 for(const x of [...r.program,...ideas.filter(i=>i.city===r.city)]){
  const show=x.link&&r.sessions?.find(e=>e.url===x.link&&e.at===x.at)
  const price=String(show?.price||'').replace(/\s/g,'').match(/^(?:от)?(\d+)(?:[-–—]\d+)?(?:₽|руб)/i)
  if(price)add('Сеанс',Number(price[1]),'афиша · от')
  else if(x.link||['Театр','События'].includes(x.tag))add('Сеанс',b.event,'оценка')
  else if(x.tag==='Еда'||/кафе|обед|ресторан/i.test(x.note))add('Еда',b.meal,'оценка')
  else if(x.tag==='Музеи'||/музе[яйе]/i.test(x.note))add('Музей',b.museum,'оценка')
  else if(!['Фото','История','Природа'].includes(x.tag))unknown.push(x.note)
 }
 if(b.other)add('Остальное',b.other,'ваша сумма')
 const cost=costs.reduce((sum,x)=>sum+x[1],0)
 const over=b.cap==null?0:Math.max(0,cost-b.cap)
 return {cost,total:cost*n,n,over,costs,unknown,cap:b.cap}
}
function costMarkup(x){
 const {cost,total,n,over,costs,unknown,cap}=x
 const note=over?'Сверх лимита на '+rub(over):cap!=null?'Лимит '+rub(cap)+' на человека':''
 return '<details class="receipt"><summary>'+(unknown.length?'Учтено ':'≈ ')+rub(cost)+' / чел.'+(n>1?' · '+rub(total)+' за всех':'')+'</summary>'+
 costs.map(([k,v,src])=>'<div><span>'+esc(k)+' <small>'+esc(src)+'</small></span><b>'+rub(v)+'</b></div>').join('')+
 (note?'<p>'+note+'</p>':'')+(unknown.length?'<p>Нет цены · '+esc(unknown.join(', '))+'</p>':'')+
 '<small>Оценка на человека. Ночлег и местный транспорт можно внести в «Остальное».</small></details>'
}
function changesMarkup(r){
 const a=r.adjustment
 if(!a)return ''
 const ret=r.route.main[1]
 return '<div class="changeRecap"><b>Продолжим с '+time(a.resume)+'</b> · в Москве '+(ret===a.was?'по плану в '+time(ret):time(a.was)+' → '+time(ret))+
 (a.changed.length?'<p>Новый план · '+esc(a.changed.join(' · '))+'</p>':'')+
 (a.dropped.length?'<p>Убираю · '+esc(a.dropped.join(', '))+'</p>':'')+
 (a.manual?.length?'<p>Изменятся идеи друзей · '+esc(a.manual.join(', '))+'</p>':'')+
 (a.rain?'<small>Прогулки сокращены. Переходы и встречи друзей остаются.</small>':'')+'</div>'
}
function adjustTools(r,key,host){
 const block=document.createElement('details')
 block.className='changeTools'
 const start=r.route.out[1]+30
 const now=new Date(Date.now()+10800000)
 const point=Math.max(start,r.adjustment?.resume||0,now.toISOString().slice(0,10)===r.day?now.getUTCHours()*60+now.getUTCMinutes():0)
 block.innerHTML='<summary>Изменить остаток дня</summary><label>По плану сейчас<input type="time" value="'+time(Math.min(point,1439))+'"></label><div></div><small>Покажем изменения до сохранения. Купленные билеты сервис не меняет.</small>'
 if(r.weatherChange?.caution?.length&&!r.adjustment?.rain)block.querySelector('summary').textContent='Возможны осадки · изменить день'
 const options=[['+30 мин','Задержались на 30 минут'],['Дождь','Начался дождь, перестрой день'],['Хотим поесть','Мы устали, хотим поесть']]
 if([...r.program,...(r.snapshot||room.ideas)].some(x=>x.city===r.city&&x.link))options.push(['Билетов нет','Билетов нет, замени ближайший сеанс'])
 for(const [label,message] of options){
  const button=document.createElement('button')
  button.type='button';button.textContent=label
  button.onclick=()=>{
   if($('sendQ').disabled)return
   const field=block.querySelector('input')
   if(!field.value)return field.focus()
   if(!key){setExpenses(r.budget);lastPreview=null}
   else lastPreview=key
   changeFrom=field.valueAsNumber/60000
   $('question').value=message
   if(view!==r.city||!chosen())pick(r.city)
   jump('assistant');$('chat').requestSubmit()
  }
  block.querySelector('div').append(button)
 }
 host.append(block)
}
function savedTools(el,r,ideas){
 const box=document.createElement('div')
 box.className='savedTools'
 const n=partySize()
 const defaults={meal:700,event:1500,museum:450}
 box.innerHTML=costMarkup(estimate(r,ideas,n,r.budget||defaults))
 if(!r.demo&&room.people.some(p=>p.mine)&&room.pin===r&&r.savedRevision===room.revision){
  const edit=document.createElement('button')
  edit.textContent='Изменить общую смету'
  edit.onclick=()=>{
   setExpenses(r.budget)
   document.querySelector('.voltBudget').open=true
   $('saveBudget').hidden=false
   $('saveBudget').onclick=run(async()=>{
    if(room.pin!==r)throw Error('План изменился. Открой смету ещё раз.')
    const v=await api('budget',{budget:readExpenses()})
    $('saveBudget').hidden=true
    document.querySelector('.voltBudget').open=false;sync(v);jump('result');notice('Смета обновлена для всех','yes')
   })
   jump('assistant');$('vCap').focus({preventScroll:true})
  }
  box.querySelector('details').append(edit)
  adjustTools(r,null,box)
 }
 el.append(box)
}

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
 lastPreview=null;changeFrom=null;activeChoice=null;document.querySelector('.voltBudget').oninput=null
 $('conversation').querySelectorAll('.tripMap').forEach(el=>el.dispose?.())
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
 const fromAt=changeFrom;changeFrom=null
 $('saveBudget').hidden=true
 const seq=conversationId
 $('question').value=''
 $('sendQ').disabled=true;$('clearChat').hidden=false
 const oldPanel=$('conversation').querySelector('.voltCompare')
 if(oldPanel)oldPanel.hidden=true
 const oldTrip=$('conversation').querySelector('.itinerary')
 if(oldTrip)oldTrip.hidden=true
 $('conversation').querySelectorAll('.thinking').forEach(el=>el.remove())

 const questionBubble=bubble(question,'user')
 const line=bubble('Подключаюсь…','thinking')
 line.setAttribute('role','status')
 line.setAttribute('aria-live','polite')
 const auto=$('destination').value===''
 const context={auto,budget:readExpenses(),votes:selected,city:auto?view:+$('destination').value,day:$('day').value,interests,from:$('from').value,to:$('to').value,offset:Math.floor(deadline()/1440),minimum:span('walk'),maximum:span('limit')}
 $('sendQ').textContent='Собираю маршрут…'
 if(line.getBoundingClientRect().bottom>innerHeight||line.getBoundingClientRect().top<bar.offsetHeight)line.scrollIntoView({block:'center',behavior:'instant'})
 try{
 const baseline=lastPreview===activeChoice?.draftId?activeChoice:null
 const data=await streamedAsk({question,context,previous:lastPreview,fromAt,history:chatHistory.slice(-2).map(x=>x.slice(0,220))},line)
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
 chatHistory.push(question,name+' '+date(r.day)+' · '+r.program.map(x=>x.note).join(', '))
 oldPanel?.remove()
 $('conversation').querySelectorAll('.itinerary').forEach(el=>{el.querySelector('.tripMap')?.dispose?.();el.remove()})
 line.removeAttribute('role');line.removeAttribute('aria-live')
 voltChoices(line,data,auto,question,data.draft.adjustment?baseline:null)
 }catch(err){
 if(oldPanel)oldPanel.hidden=false
 if(oldTrip)oldTrip.hidden=false
 if(seq!==conversationId)return
 line.className='bubble bot'
 line.dataset.failed='true'
 line.textContent=err.message||'Не удалось получить ответ.'
 if(!$('question').value)$('question').value=question
 if(err.railLinks&&epoch===snapshot){
  const links=document.createElement('p')
  links.textContent='Яндекс Расписания · '+err.railLinks.city+' · '
  for(const [k,label] of [['out','Туда'],['back','Обратно']]){
   const url=err.railLinks[k]
   if(!url?.startsWith('https://rasp.yandex.ru/search/suburban/?'))continue
   const a=document.createElement('a')
   a.href=url;a.target='_blank';a.rel='noopener';a.textContent=label+' ↗'
   links.append(a,' ')
  }
  const again=document.createElement('button')
  again.type='button';again.textContent='Повторить поиск'
  again.onclick=()=>{if(!$('sendQ').disabled&&epoch===snapshot){$('question').value=question;$('chat').requestSubmit()}}
  links.append(...extraRail(err.railLinks.city))
  line.append(links,again)
 }
 if(Array.isArray(err.near)&&epoch===snapshot){
  for(const x of err.near){
   const card=document.createElement('div')
   card.style.cssText='padding:12px;margin:10px 0;border-radius:14px;background:white'
   const change=[x.earlier?'выехать на '+x.earlier+' мин раньше':'',x.later?'вернуться на '+x.later+' мин позже':''].filter(Boolean).join(' и ')
   card.innerHTML='<b>'+esc(cities[x.city])+' · '+time(x.from)+' → '+time(x.to)+'</b><p>Нужно '+change+'.</p>'
   const btn=document.createElement('button')
   btn.type='button'
   if(err.allowShift){
    btn.textContent='Применить время и пересчитать'
    btn.onclick=()=>{
     if($('sendQ').disabled||epoch!==snapshot)return
     pick(x.city)
     $('day').value=err.day
     $('day').dispatchEvent(new Event('change'))
     $('from').value=time(x.from)
     $('returnDay').value=new Date(Date.parse(err.day)+Math.floor(x.to/1440)*86400000).toISOString().slice(0,10)
     $('to').value=time(x.to%1440)
     $('to').dispatchEvent(new Event('change'))
     $('question').value=cities[x.city]+', '+interests.map(i=>tags[i]).join(', ')
     $('chat').requestSubmit()
    }
   }else{
    card.insertAdjacentHTML('beforeend','<small>Потребуется согласовать время · '+x.affected+' чел. Ответы друзей не изменены.</small>')
    btn.textContent='Посмотреть время друзей'
    btn.onclick=()=>jump('crew')
   }
   card.append(btn);line.append(card)
  }
 }
 if(id&&/Друзья изменили план|Условия изменились во время поиска/.test(err.message)){
  line.textContent='Ответы компании изменились. Обнови данные, чтобы Вольт учёл всех.'
  const retry=document.createElement('button')
  retry.textContent='Обновить и собрать маршрут'
  retry.onclick=run(async()=>{
   if($('sendQ').disabled)return
   retry.disabled=true
   try{
    const latest=await api('read')
    if(latest.id!==id||seq!==conversationId)return
    const changed=latest.day!==context.day||latest.destination!==room.destination
    sync(latest)
    if(changed||seq!==conversationId){notice('Проверь новую дату и город перед подбором.');jump('assistant');return}
    lastPreview=null;activeChoice=null
    if(!$('question').value)$('question').value=question
    questionBubble.remove();line.remove()
    $('chat').requestSubmit()
   }finally{retry.disabled=false}
  })
  line.append(retry)
  return
 }
 const fix=document.createElement('button')
 fix.textContent='Изменить город или время'
 fix.onclick=()=>{jump('assistant');$('chooseCity').focus({preventScroll:true})}
 line.append(fix)
 }
 finally{
 if(!line.classList.contains('itinerary'))line.className='bubble bot'
 $('sendQ').disabled=false;$('sendQ').textContent='Собрать маршрут →';$('loadingState').textContent=''
 if(seq===conversationId&&line.isConnected){if(!route&&!room.pin)show();if(document.body.dataset.section==='assistant')jump('conversation')}
 if(line.previousElementSibling?.classList.contains('voltCompare'))$('conversation').scrollTop+=line.previousElementSibling.getBoundingClientRect().top-$('conversation').getBoundingClientRect().top
 else $('conversation').scrollTop=line.offsetTop
 }
}
$('calendar').onclick=()=>downloadDay(route||room.pin,room.ideas)
function downloadDay(r,ideas){
 if(!r?.route.main||r.demo)return
 const {out,main,name}=r.route
 const timestamp=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const when=n=>timestamp(Date.parse(r.day)+(n-180)*60000)
 const cleanICS=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
 const events=[{at:out[0],duration:out[1]-out[0],note:stationLabel(r.route)+' → '+name+' № '+out[2]},...ideas.filter(x=>x.city===r.city),...(r.program||[]),{at:main[0],duration:main[1]-main[0],note:name+' → '+(r.route.kind==='outside'?'Савёловский вокзал':stationLabel(r.route))+' № '+main[2]}]
 const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Staya//Trips//RU']
 events.forEach((x,i)=>content.push('BEGIN:VEVENT','UID:'+id+'-'+r.city+'-'+r.day+'-'+i+'@staya','DTSTAMP:'+timestamp(Date.now()),'DTSTART:'+when(x.at),'DTEND:'+when(x.at+x.duration),'SUMMARY:'+cleanICS(x.note),'END:VEVENT'))
 content.push('END:VCALENDAR','')
 const url=URL.createObjectURL(new Blob([content.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
 const link=document.createElement('a');link.href=url;link.download='Стая-'+name+'-'+r.day+'.ics';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}

function placeLinks(p){
 const id=p.poi||p.id,file=p.photoFile||p.file
 const map=/^(node|way|relation)\/\d+$/.test(id)?'<a href="https://www.openstreetmap.org/'+id+'" target="_blank" rel="noopener">OpenStreetMap ↗</a>':''
 if(!file?.startsWith('File:'))return map
 const href='https://commons.wikimedia.org/wiki/'+encodeURIComponent(file).replace('%3A',':')
 const credit=p.photo
 const link='<a href="'+href+'" target="_blank" rel="noopener">Фото и автор ↗</a>'
 const leader=map?map+' · ':''
 if(!credit||!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(credit.thumb))return leader+link
 const license=/^https?:\/\/creativecommons\.org\//.test(credit.url)?'<a target="_blank" rel="noopener" href="'+esc(credit.url).replaceAll('"','&quot;')+'">'+esc(credit.license)+'</a>':esc(credit.license)
 return '<a href="'+href+'" target="_blank" rel="noopener"><img class="poiShot" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+esc(credit.thumb).replaceAll('"','&quot;')+'" alt="'+esc(p.note||p.name||'Фото места').replaceAll('"','&quot;')+'"></a>'+leader+link+'<small>'+esc(credit.author)+' · '+license+'</small>'
}
function addDirectory(el,city,day){
 const box=document.createElement('details')
 box.className='venueInfo'
 box.innerHTML='<summary>Каталог мест · '+esc(cities[city])+'</summary><form><input aria-label="Место или категория" maxlength="70" placeholder="Кафе, музей или название"><button type="submit">Найти</button></form><div></div><small>Обычный график может меняться в праздники. <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></small>'
 const list=box.querySelector('div'),field=box.querySelector('input')
 let seq=0
 const search=async()=>{
  const n=++seq
  list.textContent='Ищу в каталоге…'
  try{
   const data=await api('catalog',{city,day,query:field.value.trim()})
   if(n!==seq)return
   list.innerHTML=data.places.map(p=>'<p><b>'+esc(p.name)+'</b><small>'+esc([p.address,p.hours||'Часы неизвестны'].filter(Boolean).join(' · '))+'</small>'+placeLinks(p)+'</p>').join('')||'Совпадений нет. Попробуйте другое название.'
  }catch{if(n===seq)list.textContent='Каталог временно недоступен.'}
 }
 box.querySelector('form').onsubmit=e=>{e.preventDefault();search()}
 box.ontoggle=()=>{if(box.open&&!seq)search()}
 el.append(box)
}
function travelInfo(el,r,items){
 if(!r.demo)addDirectory(el,r.city,r.day)
 if(items.some(x=>x.localWalk)){
  const info=document.createElement('small')
  info.innerHTML='Резервный расчёт по улицам и тропам · 4,3 км/ч. Перекрытия и состояние троп не проверены. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a>'
  el.append(info)
 }
 if(items.length>1){
  const legs=items.slice(1).filter(x=>!x.samePlace)
  const known=legs.filter(x=>Number.isFinite(x.walkMinutes))
  const total=known.reduce((sum,x)=>sum+x.walkMinutes,0)
  const panel=document.createElement('details')
  const title=document.createElement('summary')
  title.textContent=known.length===legs.length?'Между остановками пешком · '+total+' мин':'Переходы · рассчитано '+known.length+' из '+legs.length
  panel.append(title)
  legs.forEach((x,i)=>{
   const leg=document.createElement('p')
   leg.textContent=items[items.indexOf(x)-1].note+' → '+x.note+' · '+(Number.isFinite(x.walkMinutes)?x.walkMinutes+' мин пешком'+(x.localWalk?' · оценка по сети OSM':''):x.estimated?'15 мин по оценке':'проверьте время в пути')
   panel.append(leg)
  })
  el.append(panel)
 }
 if(items.some(x=>Number.isFinite(x.walkMinutes))){
 const note=document.createElement('small')
 note.textContent='Источники пеших маршрутов · 2ГИС, © openrouteservice.org, OpenStreetMap contributors. Заложено ещё 5 минут на переход. Если маршрут от вокзала не найден, заложено 30 минут.'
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
reactAt('crew','wave')
reactAt('friends','food')
reactAt('fun','look')
reactAt('result','pass')
reactAt('dest','think')
function timingInfo(x){
 if(x.samePlace)return 'На том же месте · '+esc(x.task)+'<br>'
 let s=Number.isFinite(x.walkMinutes)?(x.localWalk?'По сети OSM ≈ ':'Пешком ')+x.walkMinutes+' мин + 5 мин запаса':x.estimated?'На переход заложено 15 мин · оценка':''
 if(x.backWalk!=null)s+=(s?'<br>':'')+'До вокзала пешком '+x.backWalk+' мин'
 if(x.poi||x.photoFile)s+=(s?'<br>':'')+placeLinks(x)
 if(x.slot)s+=(s?'<br>':'')+(x.osmHours?'OSM · обычный график':x.info?'График площадки':x.holiday?'<a href="https://ok.ru/tverskayakartinnayagalereya/topic/157860585924833" target="_blank" rel="noopener">График дворца</a>':'2ГИС · обычный график')+' '+time(x.slot[0])+'–'+time(x.slot[1])
 else if(['Музеи','Еда'].includes(x.tag))s+=(s?'<br>':'')+'Часы работы не подтверждены'
 return s?'<small>'+s+'</small>':''
}

function returnBuffer(r){return Math.max(30,(r.program?.at(-1)?.backWalk??0)+10)}

function renderTrip(line,data,auto,undo){
 const {draft:r,draftId,ideas,participants,votes,guest}=data
 lastPreview=draftId;activeChoice=data
 const compare=line.previousElementSibling
 if(compare?.classList.contains('voltCompare'))compare.updateDraft?.(data)
 const {out,main,alt,name,station}=r.route
 const link=(url,label)=>typeof url==='string'&&/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url).replaceAll('"','&quot;')+'">'+esc(label)+' ↗</a>':''
 const item=(t,title,info)=>'<div class="step"><time>'+time(t)+'</time><div><b>'+esc(title)+'</b><small>'+info+'</small></div></div>'
 const status=e=>esc(saleStatus(e))
 let html='<div class="tripCover poster sheet'+Math.floor(r.city/3)+' band'+r.city%3+' pic0">'+postcard(r.city,0)+'</div><h3>'+esc(name)+' · '+date(r.day)+'</h3><p>Участников · '+participants+' · В городе '+hours(main[0]-out[1]-60)+'</p>'
 if(r.weather)html+=together.sky(r)
 html+='<details class="tripInfo"><summary>Условия подбора</summary>'
 if(auto)html+='<p>Автоподбор · '+esc(r.waterPlace||name)+' · выезд с '+time(r.from)+', в Москве до '+time(r.to)+'</p>'
 if(r.ai&&!r.ai.error)html+='<p class="tag">Вольт · '+(r.ai.sources?.length?'с источниками Яндекса':'по данным маршрута')+'</p>'
 html+='</details>'
 if(r.ai?.error)html+='<p>'+esc(r.ai.error)+'</p>'
 if(main[1]>=1440)html+='<p>Программа на первый день. Ночлег не включён.</p>'
 if(r.route.asOf)html+='<p>Сверить вручную '+extraRail(name).map(a=>a.outerHTML).join('')+'</p>'
 if(r.route.asOf)html+='<p>Расписание Туту от '+new Date(r.route.asOf).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК. Перед выходом проверь рейс.</p>'
 html+=trainWarning(r.route)+item(out[0],stationLabel(r.route)+' → '+name,'Поезд № '+esc(out[2])+' · прибытие '+time(out[1])+' '+link(r.outUrl,railLabel(r.outUrl)))
 const items=[...ideas,...r.program].sort((a,b)=>a.at-b.at)
 for(const x of items){
 const e=r.sessions?.find(a=>a.url===x.link)
 html+=item(x.at,x.note,timingInfo(x)+'До '+time(x.at+x.duration)+' · '+esc(x.tag||'Идея друзей')+' · '+link(x.link||x.info||(x.note.startsWith('Клинский краеведческий музей')?'https://klin-museum.ru/контакты/':mapLink(r.city,x.note)),x.link?'К продавцу':x.info?'График и условия входа':'Карта')+(e?'<br>'+status(e):x.link?' · наличие не подтверждено':''))
 }
 if(!items.length)html+='<p>Для занятия слишком мало времени. Можно увеличить длительность прогулки.</p>'
 html+=item(main[0]-returnBuffer(r),'Выход к станции',returnBuffer(r)+' мин с запасом')+item(main[0],'Обратно в Москву','№ '+esc(main[2])+' · прибытие '+time(main[1])+' '+link(r.route.url,railLabel(r.route.url)))
 html+=railCredit(r)
 html+=alt?item(alt[0],'Запасной поезд','№ '+esc(alt[2])+' · в Москве '+time(alt[1])):'<p>Запасного рейса в этом окне нет.</p>'
 if(r.gaps?.length||r.withdrawn?.length||r.program?.some(x=>x.replaced||x.info))html+=wishPanel(r)
 else if(r.missing?.length)html+='<p>Не вошло в автоподбор · '+esc(r.missing.join(', '))+'. Можно попросить другой вариант.</p>'
 if(r.missingFeeds)html+='<small>Часть источников афиши не ответила.</small>'
 if(!r.sessions?.length)html+='<small>Касса не подтвердила доступные сеансы на эту дату. Места и часы работы проверь у площадки.</small>'
 if(r.sessions?.length){
 html+='<details><summary>Афиша и билеты · '+r.sessions.length+'</summary>'+r.sessions.map(x=>'<p>'+sessionTime(x)+' · '+link(x.url,x.title)+' · '+esc(x.venue||x.source||'')+'<br>'+status(x)+(x.checked?' · '+new Date(x.checked).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow'}):'')+'</p>').join('')+'</details>'
 }
 if(r.ai?.sources?.length)html+='<details><summary>Источники Яндекса</summary>'+r.ai.sources.map(x=>'<p>'+link(x.url,x.title)+'<small>'+esc(x.text)+'</small></p>').join('')+'</details>'
 html+='<small>Время московское. Проверь часы работы и билеты перед поездкой. Бронирований нет.</small>'
 line.innerHTML=html
 line.querySelectorAll('[data-wish]').forEach(el=>compare?.offerWish?.(el,r.gaps[+el.dataset.wish].tag))
 adjustTools(r,draftId,line)
 railInventory(line,r,participants,draftId)
 routeTickets(line,r,participants,ideas)
 travelInfo(line,r,items)
 mountTripMap(line,draftId,next=>renderTrip(line,{...data,...next},auto,()=>renderTrip(line,data,auto,undo)),undo)
 line.className='bubble itinerary'
 reactAt('result','cheer')
 const pin=document.createElement('button')
 pin.textContent=guest?'Добавить себя в группу':id?'Сохранить план для всех':'Сохранить и пригласить друзей'
 if(r.adjustment&&!guest)pin.textContent=id?'Принять изменения для всех':'Сохранить новый план'
 pin.onclick=run(async()=>{
 if(guest){jump('assistant');$('quickName').focus();return}
 pin.disabled=true
 try{
 const fresh=!id
 const v=await api('accept',{draftId,budget:readExpenses(),test:new URLSearchParams(location.search).get('test')==='1'})
 if(fresh)history.replaceState(null,'','#'+v.id)
 $('destination').value=String(r.city)
 lastPreview=null;activeChoice=null;route=null;sync(v,true);pin.textContent='Сохранено ✓';line.querySelector('.changeTools')?.remove()
 if(compare?.classList.contains('voltCompare')){compare.updateDraft=null;compare.querySelectorAll('button').forEach(b=>b.remove())}
 document.querySelector('.voltBudget').oninput=null
 if(fresh)invite();else jump('result')
 }catch(err){pin.disabled=false;throw err}
 })
 const tools=line.querySelector('.changeTools')
 const times=document.createElement('p')
 times.textContent='Из Москвы в '+time(out[0])+' · обратно в Москве в '+time(main[1])
 line.querySelector('.tripInfo').before(times,pin)
 line.append(tools)
 const redo=document.createElement('button')
 redo.textContent='Уточнить пожелания'
 redo.onclick=()=>{$('question').focus()}
 const cal=document.createElement('button')
 cal.textContent='Скачать в календарь'
 cal.onclick=()=>downloadDay(r,ideas)
 line.append(cal,redo)
}

// Volt compares server-validated previews. Changing a reserve never writes to a room.
function voltChoices(line,answer,auto,question,baseline){
 const {variants=[],...first}=answer,choices=[first,...variants]
 const panel=document.createElement('section')
 panel.className='voltCompare'
 line.before(panel)
 let active
 if(first.draft.budget?.cap!=null)$('vCap').value=first.draft.budget.cap
 if(/дешев|бюджетн|эконом/i.test(question))$('vGoal').value='cost'
 else if(/побыстр|меньше в дороге/i.test(question))$('vGoal').value='time'
 function summarize(c){
 const {draft:r,ideas,participants,selected}=c,{out,main}=r.route
 const stops=[...ideas,...r.program],types=new Set(stops.map(x=>x.tag))
 const hits=selected.filter(a=>a.some(t=>types.has(t))).length
 const wanted=selected.filter(a=>a.length).length
 const match=[...new Set(selected.flat())].filter(t=>types.has(t))
 const prefs=room.people.filter(x=>!x.mine).map(x=>x.name).concat(['Ты'])
 const fit=selected.map((list,i)=>({who:prefs[i]||'Участник',hits:list.filter(t=>types.has(t)),miss:list.filter(t=>!types.has(t))}))
 return {c,out,main,...estimate(r,ideas,participants,readExpenses()),travel:out[1]-out[0]+main[1]-main[0],stay:main[0]-out[1]-60,match,hits,wanted,fit}
 }
 function paint(){
 const goal=$('vGoal').value
 const opened=[...panel.querySelectorAll('details[open]')].map(d=>d.className)
 const rows=choices.map(summarize)
 const better=(a,b)=>a.over-b.over||(goal==='cost'?Number(!!a.unknown.length)-Number(!!b.unknown.length)||a.cost-b.cost:goal==='time'?a.travel-b.travel:goal==='stay'?b.stay-a.stay:0)||(b.hits+b.c.votes)-(a.hits+a.c.votes)||b.hits-a.hits||b.match.length-a.match.length||(a.c.draft.weatherChange?.caution?.length||0)-(b.c.draft.weatherChange?.caution?.length||0)||Number(!!a.unknown.length)-Number(!!b.unknown.length)||a.cost-b.cost||a.travel-b.travel
 const [best,second]=rows.slice().sort(better)
 const key=x=>x.c.draft.route.name+' · '+time(x.out[0])+'–'+time(x.main[1])
 const reasons=[]
 if(best.wanted)reasons.push('учтены интересы '+best.hits+' из '+best.wanted+' участников с пожеланиями')
 if(best.c.votes)reasons.push('голосов за город — '+best.c.votes)
 if(second){
 const diff=best.travel-second.travel,price=best.cost-second.cost
 if(diff)reasons.push('в дороге на '+Math.abs(diff)+' мин '+(diff<0?'меньше':'больше'))
 if(price&&!best.unknown.length&&!second.unknown.length)reasons.push('смета на '+rub(Math.abs(price))+' '+(price<0?'ниже':'выше'))
 if(best.stay!==second.stay)reasons.push('в городе на '+Math.abs(best.stay-second.stay)+' мин '+(best.stay>second.stay?'дольше':'меньше'))
 }
 const current=rows.find(x=>x.c===active)
 const title=active.draft.adjustment?'Предлагаю новый план':(active===best.c?'Выбор Вольта':'Другой вариант')+' · '+time(current.out[0])+'–'+time(current.main[1])
 const gain=rows.filter(x=>x.hits>current.hits&&x.over<=current.over).sort((a,b)=>b.hits-a.hits)[0]
 const detail='<details class="compromise"><summary>Пожелания · '+(current.wanted?current.hits+' из '+current.wanted+' чел.':current.c.participants+' чел.')+'</summary>'+
 '<p>Общее окно '+time(active.draft.from)+'–'+time(active.draft.to)+' · голосов за город '+active.votes+'</p>'+
 current.fit.map(x=>'<p><b>'+esc(x.who)+'</b> · '+esc(x.hits.join(', ')||(x.miss.length?'нет совпадений':'без пожеланий'))+(x.miss.length?'<small>Не вошло · '+esc(x.miss.join(', '))+'</small>':'')+'</p>').join('')+
 (second?'<small>Рекомендация · '+esc(key(best))+'. В сравнении с '+esc(key(second))+' '+esc(reasons.join(', ')||'разницы по приоритетам нет')+'.</small>':'')+'</details>'
 panel.innerHTML='<strong>'+esc(title)+'</strong>'+changesMarkup(active.draft)+(current.over?'<p class="priceOver">Выше лимита на '+rub(current.over)+' с человека</p>':'')+costMarkup(current)+detail
 if(gain){
  const offer=document.createElement('button')
  offer.textContent='Учесть ещё '+(gain.hits-current.hits)+' чел. · '+key(gain)
  offer.onclick=()=>select(gain.c)
  panel.querySelector('.compromise').append(offer)
 }
 if(active.draft.adjustment&&(baseline||room.pin)){
  const revert=document.createElement('button')
  revert.textContent=baseline?'Вернуть прошлый вариант':'Оставить общий план'
  revert.onclick=()=>{
   if(!baseline)line.querySelector('.tripMap')?.dispose?.()
   panel.remove()
   if(baseline)voltChoices(line,baseline,false,'')
   else{line.remove();lastPreview=null;activeChoice=null;show();jump('result')}
  }
  panel.querySelector('.changeRecap').append(revert)
 }
 const compare=document.createElement('details')
 compare.className='allOptions'
 compare.addEventListener('toggle',()=>{if(compare.open&&compare.isConnected&&!opened.includes('allOptions'))track('compare_open')})
 compare.innerHTML='<summary>Сравнить варианты · '+rows.length+'</summary>'
 const grid=document.createElement('div')
 grid.className='voltRows'
 for(const x of rows){
 const {c}=x,button=document.createElement('button')
 button.type='button'
 button.setAttribute('aria-pressed',String(c===active))
 const missed=x.fit.filter(f=>f.miss.length).map(f=>f.who+' — '+f.miss.join(', '))
 const extra=x.main[1]-current.main[1]
 const summary=(c===active?'Текущий план':extra?'Возврат на '+Math.abs(extra)+' мин '+(extra>0?'позже':'раньше'):'То же время возврата')+' · '+(missed.length?'Не вошло у '+missed.join(' / '):'Все интересы учтены')
 button.innerHTML='<span><small>'+esc(summary)+'</small><b>'+esc(key(x))+'</b><small>В пути '+hours(x.travel)+' · в городе '+hours(x.stay)+'</small><small>'+esc(x.match.join(' · ')||'Нет совпадений по отмеченным темам')+'</small></span><span><b>'+(x.unknown.length?'Учтено ':'≈ ')+rub(x.cost)+'</b><small>'+rub(x.total)+' за всех</small><small>'+(x.over?'Сверх лимита '+rub(x.over):c===active?'Открыт ✓':'Открыть →')+'</small></span>'
 button.onclick=()=>{if(c!==active)track('variant_pick');compare.open=false;select(c)}
 grid.append(button)
 }
 compare.append(grid)
 if(rows.length>1)panel.append(compare)
 if(answer.stages?.length){
  const trace=document.createElement('details')
  trace.className='trace'
  trace.innerHTML='<summary>Ход подбора</summary>'+answer.stages.map(s=>'<small>'+esc(s)+'</small>').join('')
  panel.querySelector('.compromise').append(trace)
 }
 for(const el of panel.querySelectorAll('details'))el.open=opened.includes(el.className)
 const edit=document.createElement('button')
 edit.type='button';edit.textContent='Изменить смету и приоритет'
 edit.onclick=()=>{document.querySelector('.voltBudget').open=true;$('vCap').focus()}
 panel.querySelector('.receipt').append(edit)
 if(active!==best.c){
 const pick=document.createElement('button')
 pick.textContent='Открыть рекомендацию →'
 pick.type='button';pick.onclick=()=>select(best.c);panel.append(pick)
 }
 return best.c
 }
 function select(c){
 if($('sendQ').disabled&&active&&line.classList.contains('itinerary'))return
 active=c
 line.querySelector('.tripMap')?.dispose?.()
 view=c.draft.city
 $('destination').value=String(view)
 draw();leisure()
 const history=c.draft.route.name+' '+date(c.draft.day)+' · '+c.draft.program.map(x=>x.note).join(', ')
 chatHistory[chatHistory.length-1]=history
 renderTrip(line,c,auto)
 paint()
 $('conversation').scrollTop+=panel.getBoundingClientRect().top-$('conversation').getBoundingClientRect().top
 }
 panel.offerWish=(host,tag)=>{
 const other=choices.find(c=>c!==active&&c.draft.program.some(x=>x.tag===tag))
 if(!other)return
 const b=document.createElement('button')
 b.type='button'
 b.textContent='Есть вариант · '+other.draft.route.name+' · '+time(other.draft.route.out[0])+'–'+time(other.draft.route.main[1])+' →'
 b.onclick=()=>select(other)
 host.append(b)
 }
 panel.updateDraft=next=>{
  if(!active||next.draftId===active.draftId)return
  const idx=choices.indexOf(active)
  choices[idx]=active=next
  paint()
 }
 active=first
 select(paint())
 document.querySelector('.voltBudget').oninput=()=>{if(panel.isConnected)paint()}
}

document.addEventListener('error',e=>{if(e.target?.classList?.contains('poiShot'))e.target.hidden=true},true)
