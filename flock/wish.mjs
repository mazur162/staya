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
 if(i===2&&city===16)return result('catalog','В Яхроме в каталоге есть мемориал, но для него нет музейной программы. Если готовы сменить город, сравните с музеем «Дмитровский кремль». Дата и время друзей сохранятся.','Музеи Дмитрова','https://yandex.ru/maps/?text='+encodeURIComponent('Дмитров музеи'))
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
 return d
}
