import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const loaded=new Map(),catalog=new Map()
// Keep at most three street graphs. Store no room, profile or itinerary.
function remember(cache,key,value,max){
 if(cache.size>=max)cache.delete(cache.keys().next().value)
 cache.set(key,value)
 return value
}
function graph(city){
 if(loaded.has(city))return loaded.get(city)
 if(!Number.isInteger(city)||city<0||city>=18)return
 let data
 try{data=JSON.parse(gunzipSync(readFileSync(new URL('./footpaths/'+city+'.gz',import.meta.url))))}catch{return}
 const [points,ways,places]=data
 const cos=Math.cos(points[0][1]*Math.PI/180)
 const distance=(p,q)=>111195*Math.sqrt(((p[0]-q[0])*cos)**2+(p[1]-q[1])**2)
 const edges=points.map(()=>[])
 for(const [single,path] of ways)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],m=distance(points[a],points[b])
  edges[a].push(b,m)
  if(!single)edges[b].push(a,m)
 }
 catalog.set(city,places)
 const g={points,edges,distance,places,snaps:new Map(),paths:new Map(),
  maxSources:Math.max(1,Math.min(24,Math.floor(3145728/(8*edges.length))))}
 if(loaded.size>=3)loaded.delete(loaded.keys().next().value)
 loaded.set(city,g)
 return g
}
export function offlinePoint(city,name){
 if(city===16){
  if(name==='Троицкий собор')return [37.481169,56.285614]
  if(name==='Мемориал «Перемиловская высота»')return [37.500273,56.297527]
  if(name==='Мост через канал')return [37.4933231,56.2948568]
  if(name==='Берег канала имени Москвы')return [37.4902466,56.2940232]
 }
 const matches=(catalog.get(city)??graph(city)?.places)?.[name]
 return matches?.length===1?matches[0]:null
}
// Non-negative edge lengths. A node returns to the queue only on improvement.
function distances(edges,start){
 const d=new Float64Array(edges.length).fill(Infinity),queued=new Uint8Array(edges.length)
 d[start]=0
 const q=[start]
 for(let i=0;i<q.length;i++){
  const a=q[i],row=edges[a]
  queued[a]=0
  for(let j=0;j<row.length;j+=2){
   const b=row[j],next=d[a]+row[j+1]
   if(next>=d[b])continue
   d[b]=next
   if(!queued[b]){queued[b]=1;q.push(b)}
  }
 }
 return d
}
export function fillWalk(city,points,online){
 if(points.length<2||points.length>24||points.every((_,i)=>points.every((_,j)=>i===j||Number.isFinite(online?.[i]?.[j]))))return online
 const g=graph(city)
 if(!g)return online
 const snap=points.map(p=>{
  const key=p[0]+','+p[1]
  if(g.snaps.has(key))return g.snaps.get(key)
  let id=-1,m=90
  for(let i=0;i<g.points.length;i++){
   const v=g.distance(p,g.points[i])
   if(v<m){id=i;m=v}
  }
  return remember(g.snaps,key,{id,m},512)
 })
 const local=new Set()
 const rows=snap.map((a,i)=>{
  let d
  return snap.map((b,j)=>{
   const t=online?.[i]?.[j]
   if(i===j)return 0
   if(Number.isFinite(t))return t
   if(a.id<0||b.id<0)return null
   d??=g.paths.get(a.id)??remember(g.paths,a.id,distances(g.edges,a.id),g.maxSources)
   if(!Number.isFinite(d[b.id]))return null
   local.add(i+','+j)
   return Math.ceil((a.m+d[b.id]+b.m)/1.2)
  })
 })
 Object.defineProperty(rows,'local',{value:local})
 return rows
}
