import {searchCatalog} from './catalog.mjs'
import {atlas,build,tags} from './guide.mjs'
import {interpret} from './agent.mjs'
import {commonTime} from './availability.mjs'
import {fit,shiftDay} from './window.mjs'
import {slotsFor,weekends} from './weekend.mjs'
import {active,midnight,title} from './volt-advice.mjs'

export const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+(m>=1440?' +'+Math.floor(m/1440):'')
export const fail=msg=>{throw Object.assign(Error(msg),{public:true})}
export const summary=p=>title(p)+(p.route.kind==='outside'?' · из Лобни, дорога до станции отдельно':p.route.kind==='rail'?' · '+p.route.station+' вокзал, проверьте билеты на поезд':'')+' · '+clock(p.route.out[0])+' → '+clock(p.route.main[1])
const numeric=t=>+t.split(':')[0]*60+Number(t.split(':')[1])
// Telegram only sees public catalogue entries and categories, never free-form stops.
export function publicStop(p,x){
 if(atlas[p.city].slice(1).includes(x.note))return x.note
 if(x.tag==='Еда'&&x.poi){
  const item=searchCatalog(p.city,'еда',p.day,1000).find(v=>v.id===x.poi)
  if(item)return 'Обед · '+item.name
 }
 return x.tag==='Еда'?'Обед':tags.includes(x.tag)?x.tag:'Остановка'
}
export function stops(p){
 return p.program.slice(0,7).map(x=>clock(x.at)+'  '+publicStop(p,x))
}
const outdoor=x=>['Фото','История','Природа'].includes(x.tag)
export function requested(q,room,today,previous={},ai={}){
 const p=room.pin
 const ctx={city:p.city,today,day:p.day,interests:[]}
 const patch=interpret(q,ctx).patch
 const spec={...previous}
 if(patch.city!=null&&patch.city!==p.city)fail('Для другого города начни новый подбор на сайте.')
 const d=q.match(/(?:^|\s)(\d{1,2})[./](\d\d)(?:[./](\d{4}))?(?!\d)/)
 if(d){
  const md=d[2]+'-'+d[1].padStart(2,'0')
  spec.day=(d[3]||(+today.slice(0,4)+(md<today.slice(5)?1:0)))+'-'+md
  delete patch.to
 }else if(patch.day||ai.day)spec.day=patch.day||ai.day
 if(/выходн|другую дату|другой день/i.test(q))spec.day='weekend'
 if(patch.from||ai.from)spec.from=numeric(patch.from||ai.from)
 if(patch.to||ai.to)spec.to=numeric(patch.to||ai.to)
 if(/позже|попозже|позднее/i.test(q)&&!patch.to&&!patch.from&&!/не позже|не позднее/i.test(q)){
  const delta=q.match(/на (\d{1,3})\s*(мин|ч)/i)
  spec.from=(previous.from??p.route.out[0])+(delta?Number(delta[1])*(delta[2]==='ч'?60:1):/на час/i.test(q)?60:30)
 }
 if(/пораньше|раньше домой|верн[еуё].*раньше/i.test(q)&&!patch.from&&!patch.to)spec.to=(previous.to??p.route.main[1])-30
 if(/дожд|осадк|под крышей|в помещении|без прогул/i.test(q)||ai.indoor)spec.indoor=true
 if(/музе/i.test(q))spec.tag=2
 else if(/кафе|обед|поесть/i.test(q))spec.tag=3
 else if(/парк|природ/i.test(q)){spec.tag=1;spec.indoor=false}
 else if(ai.interests?.length)spec.tag=ai.interests.find(i=>i>=0&&i<=4)
 if(spec.day&&spec.day!=='weekend'&&(!/^\d{4}-\d\d-\d\d$/.test(spec.day)||!(Date.parse(spec.day)>0)||shiftDay(spec.day,0)!==spec.day||spec.day<today||spec.day>shiftDay(today,29)))fail('Нужна существующая дата в ближайшие 30 дней.')
 return spec
}
export function editable(r,now){
 if(!active(r)||midnight(r.day)+r.pin.route.out[0]*60000<=now)fail('Маршрут уже начался или изменился. Открой актуальный план на сайте.')
 if(r.people.some(p=>p.tickets)||r.ideas.some(i=>i.link)||r.pin.program.some(x=>x.link))fail('В плане есть билет или сеанс. Перед переносом проверь условия и обнови его на сайте.')
}
function windows(r,day){
 const team=r.people.map(p=>({...p,windows:slotsFor(p,day,r.day)}))
 if(team.some(p=>!p.windows))return []
 return commonTime(team)
}
export function matches(r,d,now){
 return midnight(d.day)+d.route.out[0]*60000>now&&windows(r,d.day).some(([a,b])=>a<=d.route.out[0]&&d.route.main[1]<=b)
}
export async function propose(r,spec,{rail,forecast,arrange,now,moscow}){
 editable(r,now())
 const today=moscow(now()),base=r.pin,city=base.city
 const days=spec.day==='weekend'?weekends(today).filter(d=>d!==r.day):[spec.day||r.day]
 const min=Math.max(...r.people.map(p=>p.walk??r.walk)),max=Math.min(...r.people.map(p=>p.limit??43200))
 const ideas=r.ideas.filter(i=>i.city===city)
 let attempted=false
 for(const day of days){
  if(day!==r.day&&r.people.some(p=>shiftDay(day,Math.floor(p.to/1440))>shiftDay(today,29)))continue
  for(const [a,b] of windows(r,day)){
   const from=Math.max(a,spec.from??0,Math.floor((now()-midnight(day))/60000)+1)
   const to=Math.min(b,spec.to??b)
   if(to-from<min+60||from>=1440)continue
   attempted=true
   const data=await rail(city,day,to)
   const route={...fit(data,from,to,min,max,ideas),name:atlas[city][0]}
   if(!route.main)continue
   const people=r.people.map(p=>({interests:spec.tag==null?p.interests:[spec.tag,...(p.interests||[])]}))
   let program=build({city,day,start:route.out[1]+30,end:Math.min(1320,route.main[0]-30),people,ideas})
   if(spec.indoor)program=program.filter(x=>!outdoor(x))
   const weather=await forecast(city,day).catch(()=>null)
   const priority=program.find(x=>x.tag===tags[spec.tag])?.note
   const result=await arrange({program,ideas,route,city,day,weather,priority})
   if(!result.program?.length||spec.tag!=null&&!result.program.some(x=>x.tag===tags[spec.tag]))continue
   const pin={city,day,from,to,route,program:result.program,weather,weatherChange:result.weatherChange,
    snapshot:r.ideas,sessions:[],outUrl:data.outUrl,budget:base.budget,stamp:now()}
   const shape=p=>JSON.stringify([summary(p),p.program.map(x=>[x.note,x.at,x.duration])])
   if(shape(pin)!==shape(base))return pin
  }
 }
 fail(attempted?'Другой подходящий маршрут не нашёлся. Попробуйте другое время или дату.':'Нет общего окна. Для новой даты нужны ответы всех в разделе «Компания» или данные их календарей.')
}
export async function verify(r,d,{rail,now}){
 editable(r,now())
 if(!matches(r,d,now()))fail('Время уже не подходит. Соберите новый вариант.')
 const data=await rail(d.city,d.day,d.to)
 const has=(rows,v)=>rows?.some(x=>x[0]===v[0]&&x[1]===v[1]&&x[2]===v[2])
 if(!has(data.out,d.route.out)||!has(data.back,d.route.main))fail('Расписание изменилось. Нужен новый вариант.')
}
