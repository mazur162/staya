import {lookup} from './catalog.mjs'
import {offlinePoint} from './offline-walk.mjs'
import {atlas} from './guide.mjs'
import {byDeadline} from './pace.mjs'
import {readFileSync} from 'node:fs'
const keys=process.env.CREDENTIALS_DIRECTORY?JSON.parse(readFileSync(process.env.CREDENTIALS_DIRECTORY+'/travel','utf8')):{ors:process.env.ORS_KEY,gis:process.env.GIS_KEY}
const gis='https://mcp-2gis.api.2gis.com/mcp',sun='https://api.sunrise-sunset.org/mcp'
const usePlaces=Boolean(keys.gis)&&process.env.STAYA_GIS_PLACES!=='off'
let retryGis=0
let ledger
export function measureGis(db){
 db.exec('CREATE TABLE IF NOT EXISTS gis_usage(day TEXT,kind TEXT,units INTEGER,PRIMARY KEY(day,kind))')
 ledger=db.prepare('INSERT INTO gis_usage VALUES(?,?,?) ON CONFLICT(day,kind) DO UPDATE SET units=units+excluded.units')
}
function count(kind,n=1){
 ledger?.run(new Date(Date.now()+10800000).toISOString().slice(0,10),kind,n)
}
function places(query,latitude,longitude,radius=5000){
 const q=query.trim().replace(/\s+/g,' ').toLowerCase().replaceAll('ё','е')
 const k=JSON.stringify(['gis',latitude,longitude,radius,q])
 if(cache.get(k)?.until>Date.now())count('search_reused')
 return once(k,async()=>{
  if(!usePlaces||Date.now()<retryGis)return null
  const r=await call(gis,'search_places',{query:q,longitude,latitude,radius,page_size:5,extra_fields:['items.schedule']})
  return Array.isArray(r?.items)?r.items:null
 })
}
async function rpc(url,method,params){
 if(url===gis&&Date.now()<retryGis)throw Error('MCP cooldown')
 const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
 if(url===gis&&keys.gis)headers['X-2GIS-API-Key']=keys.gis
 if(url===gis&&method==='tools/call')count(params.name,params.name==='calculate_distance_matrix'?params.arguments.origins.length*params.arguments.destinations.length:1)
 const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(3500),redirect:'error'})
 if(url===gis&&[402,403,429].includes(r.status)){
  count('rate_limited')
  retryGis=Date.now()+Math.max(900000,(Number(r.headers.get('retry-after'))||0)*1000)
 }
 if(!r.ok)throw Error('MCP')
 const raw=await r.text(),v=JSON.parse(raw.split('\n').find(x=>x.startsWith('data:'))?.slice(5)||raw).result
 if(url===gis&&v?.isError&&/429|too many requests|quota|лимит|limit exceeded/i.test(v.content?.[0]?.text||'')){
  count('rate_limited')
  retryGis=Date.now()+900000
 }
 if(!v||v.isError)throw Error('tool')
 return v
}
async function call(url,name,args){
 const v=await rpc(url,'tools/call',{name,arguments:args})
 return v.structuredContent||JSON.parse(v.content[0].text)
}
let orsRetry=0
const cache=new Map()
function once(k,fn){
 const hit=cache.get(k)
 if(hit?.until>Date.now())return hit.p
 const p=fn().catch(()=>null).then(value=>{
  if((value==null||Array.isArray(value)&&!value.length||k.startsWith('matrix:')&&value.some(row=>row.includes(null)))&&cache.get(k)?.p===p)cache.get(k).until=Date.now()+60000
  return value
 })
 if(cache.size>=1500)cache.delete(cache.keys().next().value)
 cache.set(k,{until:Date.now()+3600000,p})
 return p
}
export function daylight([lat,lng],date){
 return once(lat+','+lng+date,async()=>{
 const v=await call(sun,'get_sun_times',{lat,lng,date})
 const minute=s=>{const d=new Date(Date.parse(s)+10800000);if(d.toISOString().slice(0,10)!==date)throw Error();return d.getUTCHours()*60+d.getUTCMinutes()}
 return {rise:minute(v.sunrise),set:minute(v.sunset)}
 })
}
export const discovery=()=>once('gis',async()=>(await rpc(gis,'tools/list',{})).tools)
async function ors(path,body){
 if(Date.now()<orsRetry)throw Error('ORS cooldown')
 const r=await fetch('https://api.heigit.org/'+path,{headers:{Authorization:keys.ors,'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(path.startsWith('pelias/')?900:3500),redirect:'error'})
 if(r.status===429)orsRetry=Date.now()+Math.max(60000,(Number(r.headers?.get?.('retry-after'))||0)*1000)
 if(!r.ok)throw Error('ORS')
 return r.json()
}
export function matchPoint(place,items){
 const words=s=>s.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/g)||[]
 const tokens=words(place)
 if(!tokens.length)return null
 const exact=items.filter(x=>words(x.note).join(' ')===tokens.join(' '))
 const options=exact.length?exact:items.filter(x=>tokens.length>1&&tokens.every(w=>words(x.note).includes(w)))
 return options.length===1?options[0].point:null
}
function locate(text,[lat,lon]){
 return once('locate:'+lat+','+lon+text,async()=>{
 const placeId=atlas.findIndex(row=>text.startsWith(row[0]+', '))
 const title=text.slice(text.indexOf(', ')+2)
 const local=placeId<0?null:lookup(placeId,title)?.point||offlinePoint(placeId,title)
 if(local)return local
 const near=([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot((x-lon)*.55,y-lat)<.09
 const place=text==='Яхрома, Троицкий собор'?'Собор Троицы Живоначальной':
 text==='Яхрома, Мемориал «Перемиловская высота»'?'Перемиловская высота':text.slice(text.indexOf(', ')+2)
 const words=s=>s.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/g)||[]
 const v=keys.ors?await ors('pelias/v1/search?size=5&boundary.circle.lat='+lat+'&boundary.circle.lon='+lon+'&boundary.circle.radius=9&text='+encodeURIComponent(place)).catch(()=>null):null
 const point=v?.features?.find(f=>near(f.geometry.coordinates)&&words(place).every(w=>words(f.properties.name||'').includes(w )))?.geometry.coordinates
 if(point||!usePlaces)return point
 const items=await findPlaces(place,[lat,lon])
 return matchPoint(place,items)
 })
}
export async function walkBetween(row,center,a,b){
 if(!keys.ors&&!keys.gis)return {status:'inactive'}
 return once('walk:'+row[0]+a+':'+b,async()=>{
 const points=await Promise.all([a,b].map(i=>locate(row[0]+', '+row[i],center)))
 if(!points.every(Boolean))return {status:'unknown'}
 const result={points}
 if(keys.ors){
 const v=await ors('openrouteservice/v2/directions/foot-walking',{coordinates:points,instructions:false})
 const s=v.routes[0].summary
 if(s.duration>0&&s.distance>0)Object.assign(result,{minutes:Math.ceil(s.duration/60),meters:Math.round(s.distance)})
 }
 return result
 })
}
export const footEnabled=Boolean(keys.ors||keys.gis)

export function mergeWalking(points,primary,backup){
 return points.map((p,i)=>points.map((q,j)=>{
  const t=primary?.[i]?.[j],cell=backup?.[i]?.[j]
  if(i===j)return 0
  if(Number.isFinite(t)&&t>=0)return t
  return cell?.status==='OK'&&Number.isFinite(cell.duration_seconds)&&cell.duration_seconds>=0?cell.duration_seconds:null
 }))
}
export async function matrix(input){
 const points=[...input].sort(([a,b],[c,d])=>a-c||b-d)
 const ids=input.map(p=>points.indexOf(p))
 const result=await sortedMatrix(points)
 return result?ids.map(i=>ids.map(j=>result[i]?.[j]??null)):null
}
function sortedMatrix(points){
 if(points.length<2||(!keys.ors&&!keys.gis))return Promise.resolve(null)
 return once('matrix:'+JSON.stringify(points),async()=>{
  const until=Date.now()+1450
  const task=keys.ors?ors('openrouteservice/v2/matrix/foot-walking',{locations:points}).then(v=>v.durations).catch(()=>null):Promise.resolve(null)
  if(keys.ors||!keys.gis||points.length>25||Date.now()<retryGis)return byDeadline(task,until,null)
  const first=await byDeadline(task,until-1050,null)
  if(first&&mergeWalking(points,first).every(row=>row.every(Number.isFinite)))return first
  const origins=points.map(([lon,lat])=>({lon,lat}))
  const extra=await byDeadline(call(gis,'calculate_distance_matrix',{origins,destinations:origins,route_type:'pedestrian'}).catch(()=>null),until,null)
  const primary=first||await byDeadline(task,extra?Date.now():until,null)
  return mergeWalking(points,primary,extra?.route_type==='pedestrian'?extra.matrix:null)
 })
}
export {locate}
export function businesses(query,[lat,lon]){
 if(!usePlaces)return Promise.resolve([])
 return once('business:'+lat+','+lon+query,async()=>{
 const v={items:await places(query,lat,lon,query.trim().toLowerCase()==='кафе'?1800:5000)}
 return (v.items||[]).map(x=>({name:x.name,point:x.coordinates,address_name:x.extra_fields?.address_name,schedule:x.extra_fields?.schedule})).filter(x=>x.point&&Math.hypot(x.point.lat-lat,(x.point.lon-lon)*.55)<.07&&x.schedule)
 })
}
export function railway(city,[latitude,longitude]){
 if(!usePlaces)return null
 return once('station:'+city,async()=>{
 const v=await call(gis,'search_places',{query:'Железнодорожный вокзал '+city,longitude,latitude,radius:6000,page_size:5})
 const p=v.items.find(x=>x.type==='branch'&&/^(железнодорожный|ж\/д) вокзал/i.test(x.name)&&x.full_address_name?.startsWith(city+',')&&x.coordinates)?.coordinates
 return p?[p.lon,p.lat]:null
 })
}
export async function pathFor(points){
 if(!keys.ors||points.length<2||points.length>45||!points.every(Boolean))return null
 return once('path:'+JSON.stringify(points),async()=>{
 const v=await ors('openrouteservice/v2/directions/foot-walking/geojson',{coordinates:points,instructions:false})
 return v.features[0].geometry.coordinates.map(([x,y])=>[y,x])
 })
}
export async function findPlaces(query,[latitude,longitude]){
 const v={items:await places(query,latitude,longitude)}
 if(!v.items)throw Error('Справочник временно недоступен.')
 return v.items.filter(x=>x.coordinates&&Math.hypot(x.coordinates.lat-latitude,(x.coordinates.lon-longitude)*.55)<.07).map(x=>({note:x.name,address:x.extra_fields?.address_name||'',point:[x.coordinates.lon,x.coordinates.lat],schedule:x.extra_fields?.schedule}))
}
