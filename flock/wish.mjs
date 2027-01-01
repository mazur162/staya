import {atlas,tags} from './guide.mjs'
const hm=t=>String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
const klinSite='https://tchaikovsky.house/posetitelyam/rezhim-raboty/'
const museum='https://www.klinvk.ru/'
const next=['Посмотри исторические места','Выбери прогулку ближе к вокзалу','Проверь другие музеи','Проверь кафе поблизости','Поищи точки для фото','Проверь театральную афишу','Проверь афишу']
export function explain(d,requested,ideas=[],raw=d.program,sessions=d.sessions||[],party=1){
 const {city,day,route,program}=d
 const stops=program.concat(ideas.filter(x=>x.city===city))
 const start=route.out[1]+30,end=Math.min(1320,route.main[0]-30)
 const wanted=[...new Set(requested)].filter(t=>tags.includes(t))
 const missing=wanted.filter(t=>!stops.some(x=>x.tag===t))
 const row=atlas[city]
 function reason(tag){
 const i=tags.indexOf(tag),site='https://yandex.ru/maps/?text='+encodeURIComponent(row[0]+' '+tag)
 const item=raw.find(x=>x.tag===tag)
 const diagnosis=raw.checks?.find(x=>x.tag===tag)
 const name=diagnosis?.note||item?.note||row[[1,2,3,0,4][i]]||tag
 const result=(code,why,action=next[i],url=site,source)=>({tag,code,why,action,url,source})
 if(i===2&&row[0]==='Клин'&&new Date(day).getUTCDay()===3){
 const tomorrow=new Date(Date.parse(day)+86400000).toISOString().slice(5,10).split('-').reverse().join('.')
 return result('closed','По средам у музея Чайковского выходной. Если дата гибкая, проверь четверг, '+tomorrow+'. Если остаётесь в среду, уточните сеансы музея ёлочной игрушки.','Проверить «Клинское подворье»',museum,klinSite)
 }
 if(i===2&&city===16)return {...result('catalog','В Яхроме есть школьный музей «Яхрома спортивная» при школе № 2. Не удалось подтвердить приём внешних групп в этот день. Мемориал на Перемиловской высоте не засчитываю как музей.','Описание музея','https://dmkray.ru/ot-pokoleniya-k-pokoleniyu.html'),local:{title:'Уточнить посещение в школе № 2',url:'https://yandex.ru/maps/?text='+encodeURIComponent('Яхрома школа № 2'),note:'До поездки уточните, работает ли музей, нужен ли пропуск и сколько длится экскурсия. Окно между поездами '+hm(start)+'–'+hm(end)+'.'}}
 if(i>=5){
 const shows=sessions.filter(e=>i===6||/театр|спектакл/i.test([e.title,e.category,e.venue].join(' ')))
 const available=shows.filter(e=>e.available!==false&&(!Number.isInteger(e.remaining)||e.remaining>=party))
 const timed=available.filter(e=>e.at!=null&&e.length&&(e.available===true||e.offer))
 const link='https://afisha.yandex.ru/search?text='+encodeURIComponent(row[0]+' '+tag)
 if(i===5&&d.nextShow&&!timed.some(e=>e.at>=start&&e.at+e.length<=end)){
 const s=d.nextShow
 const unavailable=shows.filter(e=>e.available===false&&Number.isInteger(e.at)).map(e=>hm(e.at))
 return result('session_time','Окно между поездами '+hm(start)+'–'+hm(end)+'. '+(unavailable.length?'Касса не показывает мест на '+unavailable.join(', ')+'. ':'')+'Если друзья согласны изменить дату, в афише есть «'+s.title+'» '+s.day.split('-').reverse().join('.')+' в '+hm(s.at)+'. Проверьте количество мест и заново подберите поезда.','Посмотреть сеанс',s.url)
 }
 if(!shows.length)return result('feed',d.missingFeeds?'Часть афиш недоступна. В остальных нет подтверждённого сеанса.':'В подключённых афишах нет подходящего сеанса на эту дату. Это не означает, что событий в городе нет.',next[i],link)
 if(!available.length)return result('seats','Касса не подтвердила места на всю компанию ('+party+' чел.). Выберите другой сеанс.',next[i],link)
 if(!timed.length)return result('unverified','Для сеанса не удалось подтвердить время, длительность или предложение кассы.',next[i],link)
 if(!timed.some(e=>e.at>=start&&e.at+e.length<=end))return result('session_time','Сеансы выходят за пределы окна '+hm(start)+'–'+hm(end)+' между поездами. Попробуйте другую дату.',next[i],link)
 return result('session_fit','Сеанс не попал в итоговый маршрут с учётом других остановок. Сравните варианты или закрепите сеанс в идеях.',next[i],link)
 }
 if(diagnosis?.windows?.length===0)return result('closed',name+' — по графику '+(diagnosis.source||'2ГИС')+' в этот день нет часов приёма. Проверьте другую дату.')
 if(diagnosis?.windows?.length&&!diagnosis.windows.some(([a,b])=>Math.min(b,end)-Math.max(start,a)>=diagnosis.duration))return result('hours',name+' — часы '+diagnosis.windows.map(([a,b])=>hm(a)+'–'+hm(b)).join(', ')+'. В интервале '+hm(start)+'–'+hm(end)+' не помещается визит на '+diagnosis.duration+' мин.')
 if(d.weatherChange?.changes?.length&&item)return result('weather','После пересчёта маршрута с учётом погоды эта остановка не вошла в план. Проверьте вариант в помещении.')
 const minutes=[45,45,75,45,25][i]
 if(end-start<minutes)return result('duration','На занятие нужно '+minutes+' мин, между поездами с учётом запаса есть '+Math.max(0,end-start)+' мин. Попробуйте более поздний обратный поезд.')
 if(diagnosis)return result('fit','Для «'+name+'» не хватило времени в интервале '+hm(start)+'–'+hm(end)+' после расчёта переходов и остановок. Попробуйте заменить одно из мест на карте.')
 if(d.adjustment)return result('edit','После правки эта категория отсутствует в новой программе. Можно вернуться к предыдущему варианту.')
 return result('selection','В выбранной программе на '+hm(start)+'–'+hm(end)+' нет этой категории. Попробуйте заменить одну остановку или увеличить время в городе.')
 }
 d.requested=wanted
 d.missing=missing
 d.gaps=missing.map(reason)
 const theatreGap=city===2&&d.gaps.find(g=>g.tag==='Театр')
 if(theatreGap&&party>=2&&end-start>=90){
 const unavailable=sessions.filter(e=>e.available===false&&Number.isInteger(e.at)&&/театр|спектакл/i.test([e.venue,e.category].join(' '))).map(e=>hm(e.at))
 theatreGap.why='Между поездами '+hm(start)+'–'+hm(end)+'. '+(unavailable.length?'Касса не показывает мест на '+unavailable.join(', ')+'. ':'')+'Не удалось подобрать спектакль с учётом времени в пути и доступных данных о билетах.'
 const shows=sessions.filter(e=>e.available!==false&&Number.isInteger(e.at)&&e.title&&/театр|спектакл/i.test([e.venue,e.category].join(' '))).sort((a,b)=>a.at-b.at)
 const late=shows.find(e=>e.at>=end)
 if(late){
  theatreGap.why+=' «'+late.title+'» начинается в '+hm(late.at)+', поезд обратно в '+hm(route.main[0])+'. '+(late.at>=route.main[0]?'Начало уже после отправления.':'До отправления не остаётся запаса на дорогу.')+' Места на всю компанию не подтверждены.'
 }
 theatreGap.action='Афиша Твери'
 theatreGap.url='https://afisha.yandex.ru/search?text='+encodeURIComponent('Тверь театр '+day)
 theatreGap.local={title:'Аудиоспектакль «Фабричные»',url:'https://therails.cc/morozovu',note:'Индивидуальная прогулка с актёрами в записи · 90 минут · от '+(6000+950*Math.max(0,party-5)).toLocaleString('ru-RU')+' ₽ за группу. Центр «Рельсы» рекомендует запрос за 5 дней. Время, состав группы и стоимость нужно согласовать. После подтверждения проверьте переходы.'}
 }
 if(city===15){
  const gap=d.gaps.find(g=>g.tag==='Театр')
  if(gap){
   const early=sessions.find(e=>Number.isInteger(e.at)&&e.at<start&&/театр|спектакл/i.test([e.venue,e.category].join(' ')))
   if(early)gap.why+=' «'+early.title+'» начинается в '+hm(early.at)+', а после дороги вы свободны с '+hm(start)+'.'
   gap.local={title:'Шёпот города · иммерсивная прогулка',url:'https://shopotgoroda.ru/',note:'Театр в наушниках. До поездки согласуйте старт, длительность и места на '+party+' чел. с организатором. В план не включено.'}
  }
 }
 const museumGap=city===16&&d.gaps.find(g=>g.tag==='Музеи')
 if(museumGap?.local){
  museumGap.extra={title:'Видеоэкскурсия по Яхроме с сотрудником музея «Дмитровский кремль»',url:'https://www.youtube.com/watch?v=_4kykYS8d6M'}
  const slots=[]
  let cursor=start
  for(const x of [...stops].sort((a,b)=>a.at-b.at)){
   if(x.at>cursor)slots.push([cursor,x.at])
   cursor=Math.max(cursor,x.at+x.duration)
  }
  if(cursor<end)slots.push([cursor,end])
  const gap=slots.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0]
  museumGap.local.note='Группа · '+party+' чел. '+(gap&&gap[1]-gap[0]>=45?'Свободный промежуток '+hm(gap[0])+'–'+hm(gap[1])+' до вычета дороги.':'Для экскурсии придётся заменить одну из остановок.')+' Уточните допуск, длительность и время экскурсии. После подтверждения добавьте её как идею с фиксированным временем.'
 }
 return d
}
