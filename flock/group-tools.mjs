import './tickets.js'
const minute={type:'integer',minimum:0,maximum:43200}
const schema=(properties,required=Object.keys(properties))=>({type:'object',properties,required})
const list=items=>({type:'array',items})
export const groupTools=[
 {name:'group_window',description:'Пересечение времени друзей в минутах от полуночи дня выезда. walk и limit задают границы длительности прогулки.',inputSchema:schema({people:{...list(schema({from:minute,to:minute,walk:minute,limit:minute})),minItems:1}})},
 {name:'session_alternatives',description:'До трёх замен из афиши одного города. Время и длительности в минутах. Продажа не гарантирует места на группу.',inputSchema:schema({
 day:{type:'string',format:'date'},start:minute,end:minute,n:{type:'integer',minimum:1},excludedUrl:{type:'string'},
 events:list(schema({
 title:{type:'string'},url:{type:'string'},day:{type:'string'},at:{type:['integer','null']},length:minute,remaining:minute,available:{type:'boolean'},offer:{type:'boolean'}
 },['title','url','day','at'])),busy:list(schema({at:minute,duration:minute}))})}
]
export function groupWindow({people}){
 if(!people.length||people.some(p=>!['from','to','walk','limit'].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=43200)))throw Error('Нужны интервалы в минутах')
 const start=Math.max(...people.map(p=>p.from)),end=Math.min(...people.map(p=>p.to))
 const low=Math.max(...people.map(p=>p.walk)),high=Math.min(...people.map(p=>p.limit))
 return {start,end,low,high,possible:start<end&&low<=high&&end-start>=low+60}
}
export function alternatives({events,excludedUrl,n,start,end,day,busy}){
 if(!Number.isInteger(n)||n<1||!Number.isInteger(start)||!Number.isInteger(end)||start>=end||!excludedUrl)throw Error('Проверьте размер группы и время')
 const t=globalThis.StayaTickets
 const rows=events.filter(e=>e.url!==excludedUrl&&t.offer(e)&&Number.isInteger(e.at))
 return t.options(rows,events.filter(e=>e.url===excludedUrl),{n,start,end,day,busy})
 .slice(0,3).map(e=>({title:e.title,at:e.at,url:e.url,length:e.length??null,status:t.status(e,n)}))
}
