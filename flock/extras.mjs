import {businesses,daylight} from './travel.mjs'
import {hours} from './schedule.mjs'
import {suggestions} from './catalog.mjs'
import {atlas} from './guide.mjs'

const wiki='https://wikipedia.caseyjhand.com/mcp', stays='https://marshrut.me/api/agent/mcp'
export function unpack(text){
 const lines=text.split('\n').filter(s=>s.startsWith('data:'))
 const response=lines.length?lines.map(s=>JSON.parse(s.slice(5))).find(v=>v.id===1):JSON.parse(text)
 const result=response?.result
 if(!result||result.isError)throw Error('MCP')
 return result.structuredContent??JSON.parse(result.content[0].text)
}
async function call(url,name,args){
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
 body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),signal:AbortSignal.timeout(7000),redirect:'error'})
 if(!r.ok)throw Error('MCP')
 return unpack(await r.text())
}
export function lodging(items,city){
 return items.filter(x=>x.city===city&&typeof x.name==='string'&&/^https:\/\/marshrut\.me\/objects\/[a-zA-Z0-9_-]+$/.test(x.url)).slice(0,4)
 .map(x=>({name:x.name.slice(0,100),meta:[x.street,Number.isFinite(x.centreKm)?x.centreKm+' км от центра':''].filter(Boolean).join(' · '),url:x.url}))
}
export function sights(results){
 return results.filter(x=>Number.isSafeInteger(x.pageid)&&x.pageid>0&&typeof x.title==='string'&&x.distance_meters>=0&&x.distance_meters<=3000&&
 /храм|музе|памятник|кремл|усадьб|монастыр|собор|башн|церковь|площадь|набережная|парк |лавра|часовня|мост |дворец|сквер/i.test(x.title))
 .slice(0,6).map(x=>({name:x.title.slice(0,100),meta:Math.round(x.distance_meters)+' м от центра',url:'https://ru.wikipedia.org/?curid='+x.pageid,minutes:30}))
}
async function load({kind,city,center,day,until,weather}){
 if(kind==='conditions'){
  const [forecast,sun]=await Promise.all([weather(),daylight(center,day)])
  return {forecast,sun}
 }
 if(kind==='cafe'){
  const cafes=await businesses('кафе',center)
  if(!cafes?.length){
   const id=atlas.findIndex(row=>row[0]===city)
   const options=suggestions(id,'Еда',day,480,1320,60,null,5)
   return {source:'osm',items:options.map(p=>({name:p.name,meta:p.address||'',hours:p.windows,minutes:60,url:'https://yandex.ru/maps/?pt='+p.point.join(',')+'&z=18'}))}
  }
  return {items:cafes.map(x=>({name:x.name,meta:x.address_name||'',hours:hours(x.schedule,day),minutes:60,url:'https://yandex.ru/maps/?pt='+x.point.lon+','+x.point.lat+'&z=18'}))}
 }
 if(kind==='sights'){
  const data=await call(wiki,'wikipedia_search_nearby',{latitude:center[0],longitude:center[1],radius_meters:3000,language:'ru',limit:30})
  return {items:sights(data.results)}
 }
 if(kind==='stay'){
  const data=await call(stays,'search_stays',{city,limit:4,checkin:day,checkout:until})
  return {items:lodging(data.items,city)}
 }
 throw Error('kind')
}
const cache=new Map()
export function explore(input){
 const {city,kind,day,until}=input
 const key=JSON.stringify([kind,city,kind==='sights'?'':day,kind==='stay'?until:''])
 const hit=cache.get(key)
 if(hit?.expires>Date.now())return hit.data
 if(cache.size>=256)cache.delete(cache.keys().next().value)
 const row={expires:Date.now()+1800000}
 row.data=load(input).catch(()=>{row.expires=Date.now()+60000;return {unavailable:true}})
 cache.set(key,row)
 return row.data
}
