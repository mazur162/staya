import {shiftDay,fit} from './window.mjs'
import {commonTime} from './availability.mjs'
export const weekends=today=>Array.from({length:14},(_,i)=>shiftDay(today,i+1)).filter(day=>[0,6].includes(new Date(day).getUTCDay()))
export function freeDays(busy,dates,from,to){
 if(!Array.isArray(busy))throw Error('Нет данных о занятости.')
 const intervals=busy.map(x=>[Date.parse(x.start),Date.parse(x.end)]).sort(([a],[b])=>a-b)
 if(!intervals.every(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a<b))throw Error('Некорректные часы календаря.')
 return Object.fromEntries(dates.map(day=>{
  const midnight=Date.parse(day+'T00:00:00+03:00')
  const slots=[]
  let cursor=from
  for(const [start,end] of intervals){
   const a=Math.floor((start-midnight)/60000),b=Math.ceil((end-midnight)/60000)
   if(a>=to)break
   if(cursor<a)slots.push([cursor,a])
   cursor=Math.max(cursor,b)
  }
  if(cursor<to)slots.push([cursor,to])
  if(slots.length>100)throw Error('Слишком много интервалов.')
  return [day,slots]
 }))
}
export const fits=(slots,r)=>!!r?.main&&slots.some(([a,b])=>r.out[0]>=a&&r.main[1]<=b)
export function slotsFor(p,day,active){
 if(day===active)return p.windows??[[p.from,p.to]]
 if(p.agenda?.[day])return p.agenda[day]
 if(!p.calendarRef&&p.days?.includes(day))return [[p.from,p.to]]
 return null
}
export async function compareDates(room,today,city,rail,weather){
 const dates=[...new Set([room.day,...weekends(today)])].filter(d=>d>=today)
 const low=Math.max(...room.people.map(p=>p.walk??room.walk)),high=Math.min(...room.people.map(p=>p.limit??43200))
 const rows=await Promise.all(dates.map(async day=>{
  const team=room.people.map(p=>({...p,windows:slotsFor(p,day,room.day)}))
  const missing=team.filter(p=>!p.windows).length
  const votes=team.filter(p=>p.days?.includes(day)).length
  const slots=missing?[]:commonTime(team).filter(([a,b])=>b-a>=low+60&&high>=low)
  const result={day,votes,missing,slot:slots[0]}
  if(city==null||!slots.length&&!missing)return result
  const end=slots[0]?.[1]??Math.min(...team.map(p=>p.to))
  const [data,w]=await Promise.all([rail(city,day,end).catch(()=>null),weather(city,day).catch(()=>null)])
  if(w)Object.assign(result,{low:w.low,high:w.high,rain:w.rain,source:w.provider})
  if(!data)return {...result,error:true}
  if(missing)return result
  for(const [a,b] of slots){
   const r=fit(data,a,b,low,high,room.ideas.filter(x=>x.city===city))
   if(!r.main)continue
   const fare=[r.out[3],r.main[3]].every(Number.isFinite)?r.out[3]+r.main[3]:null
   const periods=w?.slots?.filter(s=>s.to>r.out[1]&&s.from<r.main[0])
   if(periods?.length)result.rain=Math.max(...periods.map(s=>s.risk))
   return {...result,slot:[a,b],out:r.out[0],back:r.main[1],fare}
  }
  return result
 }))
 const best=rows.filter(r=>r.out!=null).sort((a,b)=>(a.rain??101)-(b.rain??101)||(a.fare??Infinity)-(b.fare??Infinity)||b.votes-a.votes)[0]
 return {city,rows,best:best?.day}
}
