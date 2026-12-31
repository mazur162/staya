import {searchCatalog} from './catalog.mjs'
import {createInterface} from 'node:readline'
import {fillWalk} from './offline-walk.mjs'
import {atlas} from './guide.mjs'
const cities=atlas.map(row=>row[0])
const tool={name:'walking_matrix',description:'Оценка пеших переходов внутри города по локальной сети OSM. Точки [долгота, широта]. Результат в минутах, null для неизвестного пути.',inputSchema:{type:'object',additionalProperties:false,required:['city','points'],properties:{city:{type:'string',enum:cities},points:{type:'array',minItems:2,maxItems:12,items:{type:'array',minItems:2,maxItems:2,items:{type:'number'}}}}}}
function run({method,params}){
 if(method==='initialize')return {protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'staya-walk',version:'1.0.0'}}
 if(method==='ping')return {}
 if(method==='tools/list')return {tools:[tool,{name:'find_places',description:'Места из автономного каталога OSM. Обычные часы работы требуют проверки.',inputSchema:{type:'object',required:['city','query','day'],properties:{city:{type:'string',enum:cities},query:{type:'string',maxLength:70},day:{type:'string',format:'date'}}}}]}
 if(method==='tools/call'&&params?.name==='find_places'){
  const {city,query,day}=params.arguments||{},i=cities.indexOf(city)
  if(i<0||typeof query!=='string'||query.length>70||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day)))return {isError:true,content:[{type:'text',text:'Проверьте город, запрос и дату'}]}
  return {content:[{type:'text',text:JSON.stringify({places:searchCatalog(i,query,day),source:'© OpenStreetMap contributors https://www.openstreetmap.org/copyright'})}]}
 }
 if(method!=='tools/call'||params?.name!==tool.name)return
 const {city,points}=params.arguments||{}
 const i=cities.indexOf(city)
 if(i<0||!Array.isArray(points)||points.length<2||points.length>12||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))return {isError:true,content:[{type:'text',text:'Проверьте город и координаты'}]}
 const minutes=fillWalk(i,points,null)?.map(row=>row.map(v=>v===null?null:Math.ceil(v/60)))
 return {content:[{type:'text',text:JSON.stringify({minutes:minutes??null,source:'© OpenStreetMap contributors https://www.openstreetmap.org/copyright',estimated:true,speedKmh:4.32})}]}
}
for await(const line of createInterface({input:process.stdin})){
 let id=null
 try{
  const req=JSON.parse(line)
  if(req.id===undefined)continue
  id=req.id
  const result=run(req)
  console.log(JSON.stringify({jsonrpc:'2.0',id,...(result?{result}:{error:{code:-32601,message:'Unknown method'}})}))
 }catch{console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32700,message:'Invalid request'}}))}
}
