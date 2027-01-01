import {rpc,stations} from '../engine.mjs'
const hubs={'2001025':'Восточный','2000001':'Курский','2000002':'Ярославский'}
export const modes={'Дубна':['Лобня','Дубна','search_etrain'],'Владимир':['Москва','Владимир','search_rail'],'Тула':['Москва','Тула','search_rail']}
export function parseAlternative(city,day,back,body){
 const [start,end,method]=modes[city]
 const [from,to]=back?[end,start]:[start,end]
 if(body.meta?.from?.name!==from||body.meta?.to?.name!==to)return []
 const result=[]
 for(const o of body.offers||[]){
  const s=o.legs?.[0]?.segments?.[0]
  if(!s||o.segments_count!==1||!/^https:\/\/(www\.)?tutu\.ru\//.test(o.search_results_url))continue
  const id=t=>t?.match(/\b(\d{7})\b/)?.[1]
  const remote=id(back?s.from:s.to),origin=id(back?s.to:s.from)
  if(remote!==stations[city][2]||!(method==='search_rail'?Object.hasOwn(hubs,origin):origin==='2000115'))continue
  function min(t){
   if(!t?.startsWith(day+'T')||!/^.{11}([01]\d|2[0-3]):[0-5]\d:00\+03:00$/.test(t))return -1
   return Number(t.slice(11,13))*60+Number(t.slice(14,16))
  }
  const a=min(o.departure_at),b=min(o.arrival_at)
  if(a<0||b<=a||!/^[-А-Яа-яЁёA-Za-z0-9/ ]{1,30}$/.test(s.voyage_no||''))continue
  result.push({ref:o.details_ref,station:hubs[origin]||'Лобня',train:[a,b,s.voyage_no,o.price?.currency==='RUB'&&o.price.amount>0?o.price.amount:null],url:o.search_results_url})
 }
 return result.sort((a,b)=>a.train[0]-b.train[0])
}
export function combine(city,out,back){
 const options=[]
 for(const station of new Set(out.map(x=>x.station))){
  const a=out.filter(x=>x.station===station),b=back.filter(x=>x.station===station)
  if(a.length&&b.length)options.push({station,out:a.map(x=>x.train),back:b.map(x=>x.train),outUrl:a[0].url,backUrl:b[0].url,kind:'rail',refs:[...a,...b].map(x=>x.ref).filter(Boolean)})
 }
 return options
}
export async function fetchAlternatives(city,day){
 const [from,to,name]=modes[city]
 async function load(origin,destination,back){
  const res=await rpc('tools/call',{name,arguments:{origin,destination,departure_date:day,page_size:30,page:1}})
  return parseAlternative(city,day,back,JSON.parse(res.content[0].text))
 }
 const out=await load(from,to,false)
 if(!out.length)return []
 if(city==='Дубна')return [{station:'Лобня',out:out.map(x=>x.train),outUrl:out[0].url,kind:'outside'}]
 return combine(city,out,await load(to,from,true))
}
