import {commonTime} from './availability.mjs'
import {fits,compareDates} from './weekend.mjs'
import {atlas} from './guide.mjs'

const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+(m>=1440?' (+'+Math.floor(m/1440)+' дн.)':'')
const date=d=>d.slice(5).split('-').reverse().join('.')
export const title=pin=>atlas[pin.city][0]+' · '+date(pin.day)
export const midnight=day=>Date.parse(day+'T00:00:00+03:00')
export const active=room=>room.pin?.day===room.day&&!!room.pin?.route?.main
export const finished=(room,now)=>now>=midnight(room.day)+(active(room)?room.pin.route.main[1]:1440)*60000
export const conflict=room=>!fits(commonTime(room.people),room.pin.route)
const overlaps=(s,x)=>s.from<x.at+x.duration&&s.to>x.at
// Never interpret a partial forecast as a return to dry weather.
export function exposure(pin,weather,now){
 const minutes=(now-midnight(pin.day))/60000
 const walks=pin.program.filter(x=>['Природа','Фото','История'].includes(x.tag)&&x.at+x.duration>minutes)
 const slots=weather?.slots||[]
 const wet=walks.filter(x=>slots.some(s=>s.wet&&s.to>minutes&&overlaps(s,x)))
 if(!wet.length)for(const x of walks){
  let start=Math.max(minutes,x.at)
  for(const s of slots)if(s.from<=start)start=Math.max(start,s.to)
  if(start<x.at+x.duration)return null
 }
 return wet.map(x=>x.at)
}
export function initial(room,now){
 const p=room.pin
 return {plan:[p.city,p.day,p.route.out[0],p.route.main[1],p.program.map(x=>x.at)].join('/'),
  busy:conflict(room),wet:exposure(p,p.weather,now)??[]}
}
export async function advice(room,prior,forecast,rail,today,now,stale){
 const p=room.pin,base=initial(room,now)
 if(prior?.plan!==base.plan)prior=base
 const next={...prior},lines=[]
 const departed=now>=midnight(p.day)+p.route.out[0]*60000
 const ticket=room.people.some(x=>x.tickets)||[...room.ideas,...p.program].some(x=>x.link)
 if(!stale&&!departed){
  next.busy=base.busy
  if(prior.busy!==next.busy){
   if(!next.busy)lines.push('По сохранённым ответам время снова подходит всем. Проверьте план перед подтверждением.')
   else{
    lines.push('Электрички больше не вписываются в общее свободное время.')
    const {rows}=await compareDates(room,today,p.city,rail,forecast)
    const options=rows.filter(r=>r.out!=null&&midnight(r.day)+r.out*60000>now)
    const alt=options.find(r=>r.day===room.day)||options.sort((a,b)=>(a.rain??101)-(b.rain??101))[0]
    if(alt)lines.push('По последним ответам подойдёт '+date(alt.day)+'. Выезд из Москвы в '+clock(alt.out)+', возвращение в '+clock(alt.back)+'. '+(alt.day===p.day?'Пересоберите маршрут на это время.':'Предложите эту дату на голосование.'))
    else lines.push('Подходящую пару поездов подтвердить не удалось. В «Компании» нажми «Сравнить выходные» и предложи новую дату.')
   }
  }
 }
 const weather=await forecast(p.city,p.day).catch(()=>null)
 const wet=exposure(p,weather,now)
 if(wet!==null){
  next.wet=wet
  const changed=wet.find(t=>!prior.wet.includes(t))
  if(changed!=null){
   const stop=p.program.find(x=>x.at===changed)
   // Only send public catalogue names, never free text or a calendar interval.
   const museum=atlas[p.city][3]
   const place=museum&&p.city!==16&&!p.program.some(x=>x.note===museum)?'музей «'+museum+'»':'кафе рядом'
   lines.push('По прогнозу '+weather.provider+' во время прогулки в '+clock(changed)+' возможны осадки. '+(stop.link||stop.chosen?'Оставьте бронь и заложите время на такси.':'Предлагаю вместо прогулки рассмотреть '+place+'. Проверьте часы работы и места.'))
  }else if(!wet.length&&prior.wet.some(t=>midnight(p.day)+t*60000>now))
   lines.push('Риск осадков на прогулке снизился. Можно оставить уличную часть маршрута.')
 }
 if(lines.length&&ticket)lines.push('Сначала проверьте билеты и условия переноса.')
 return {next,weatherMissing:wet===null,text:lines.length?[title(p),...lines].join('\n\n'):''}
}
