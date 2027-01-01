export function plan([name,d],start,end,walk,buf){
 const out=d.out.filter(x=>x[0]>=start).sort((a,b)=>a[1]-b[1]||b[0]-a[0])[0]
 const ready=out?out[1]+buf*2:Infinity, options=d.back.filter(x=>x[1]<=end&&x[0]>=ready)
 const last=options.at(-1),safe=options.filter(x=>x[0]+15<=last[0]).at(-1)
 const main=options.find(x=>x[0]>=ready+walk),alt=main&&main[0]+15<=last[0]?last:null
 const next=main?options.find(t=>t[0]-main[0]>=15&&t[2]!==main[2]):null
 const choices=options.filter(x=>x[0]>=ready+walk)
 return {choices,next:next||null,name,station:d.station,local:d.local,url:d.backUrl,to:d.outUrl,out,main,alt,maximum:safe?safe[0]-ready:0,limit:last?last[0]-ready:0}
}
export function verify(d,r,[start,end,walk,buf]){
 const [a,b,c]=[r.out,r.main,r.alt]
 return Boolean(a&&b&&c&&d.out.includes(a)&&d.back.includes(b)&&d.back.includes(c)&&a[0]>=start&&a[1]+walk+2*buf<=b[0]&&c[0]-b[0]>=15&&b[1]<=end&&c[1]<=end&&b[2]!==c[2])
}
export function moscow(ms=Date.now()){return new Date(ms+10800000).toISOString().slice(0,10)}
export async function rpc(method,params){
 const res=await fetch('https://mcp.tutu.ru/mcp',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',...(method.startsWith('notifications')?{}:{id:1}),method,params}),signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error('MCP '+res.status)
 if(method.startsWith('notifications'))return
 const json=await res.json()
 if(json.error||json.result?.isError)throw Error('Источник отклонил запрос')
 return json.result
}
// Направление привязано к одной паре станций в обе стороны.
export const stations={
 'Александров':['Ярославский','2000002','2000920','Александров-1'],
 'Владимир':['Курский','2000001','2060340'],
 'Волоколамск':['Курский','2000001','2000030'],
 'Дмитров':['Савёловский','2000009','2000026'],
 'Дубна':['Савёловский','2000009','2001026'],
 'Звенигород':['Белорусский','2000006','2000725'],
 'Истра':['Курский','2000001','2001395'],
 'Калуга':['Киевский','2000007','2000345','Калуга-1'],
 'Кимры':['Савёловский','2000009','2004590','Савёлово'],
 'Клин':['Ленинградский','2079310','2004451'],
 'Коломна':['Казанский','2000003','2000650'],
 'Можайск':['Белорусский','2000006','2000340'],
 'Сергиев Посад':['Ярославский','2000002','2000753'],
 'Серпухов':['Курский','2000001','2000164'],
 'Тверь':['Ленинградский','2079310','2004600'],
 'Тула':['Курский','2000001','2000880','Тула-1-Курская'],
 'Яхрома':['Савёловский','2000009','2001078'],





 'Солнечногорск':['Ленинградский','2079310','2005070','Подсолнечная']
}
export const catalog=Object.entries(stations).map(([city,[station,,,local]])=>({city,station,local}))
async function direction(city,back,date){
 const [station,msk,local]=stations[city], [origin,destination]=back?[city,'Москва']:['Москва',city]
 const list=[],keys=new Set()
 let url
 for(let page=1;page<=6;page++){
  const res=await rpc('tools/call',{name:'search_etrain',arguments:{origin,destination,departure_date:date,page_size:30,page}})
  const {offers,meta}=JSON.parse(res.content[0].text)
  if(meta.from.name!==origin||meta.to.name!==destination||!Array.isArray(offers)||typeof meta.has_more!=='boolean')throw Error('Не совпал маршрут')
  for(const o of offers){
   const s=o.legs[0].segments[0]
   if(!s.from.match(/\b\d{7}\b/g)?.includes(back?local:msk)||!s.to.match(/\b\d{7}\b/g)?.includes(back?msk:local)||o.segments_count!==1)continue
   if(!o.departure_at.startsWith(date)||!o.arrival_at.startsWith(date))continue
   const min=t=>+t.slice(11,13)*60 + +t.slice(14,16)
   const a=min(o.departure_at),b=min(o.arrival_at)
   if(!s.voyage_no||!/^[-А-Яа-яA-Za-z0-9/ ]+$/.test(s.voyage_no)||!(a>=0&&b>a&&b<1440)||!o.departure_at.endsWith('+03:00')||!o.arrival_at.endsWith('+03:00'))throw Error('Неизвестный формат расписания')
   if(!keys.has(s.voyage_no)){keys.add(s.voyage_no);const fare=o.price?.currency==='RUB'&&Number.isFinite(o.price.amount)&&o.price.amount>0?o.price.amount:null
   list.push([a,b,s.voyage_no,fare])}
   if(/^https:\/\/(www\.)?tutu\.ru\//.test(o.search_results_url))url=o.search_results_url
  }
  if(!meta.has_more){
   if(!list.length||!url)throw Error('Нет подтверждённых рейсов')
   return [list.sort((a,b)=>a[0]-b[0]),url]
  }
 }
 throw Error('Неполная выдача')
}
export async function initialize(){
 await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'half-hour-study',version:'1.0'}})
 await rpc('notifications/initialized',{})
}
export async function loadCity(city,date,run=fn=>fn()){
 const [[out,outUrl],[back,backUrl]]=await Promise.all([
  run(()=>direction(city,false,date)),run(()=>direction(city,true,date))
 ])

 const [station,,,local]=stations[city]
 return {out,back,outUrl,backUrl,station,local}
}
export async function load(date,cities=['Дубна','Тверь','Сергиев Посад']){
 await initialize()
 return Object.fromEntries(await Promise.all(cities.map(async city=>[city,await loadCity(city,date)])))
}

export function routes(data,origin){
 if(origin==='Москва')return data
 const d=data[origin]
 return {'Москва':{station:d.station,local:d.local,out:d.back,back:d.out,outUrl:d.backUrl,backUrl:d.outUrl}}
}
