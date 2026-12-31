import {randomUUID} from 'node:crypto'
import {atlas,tags} from './guide.mjs'
const base=process.env.PILOT_URL||'http://127.0.0.1:4265/go/'
const ten=Array.from({length:10},()=>randomUUID())
async function run(token,i,op,extra={}){
 const start=performance.now(),elapsed=()=>Math.round(performance.now()-start)
 try{
 const res=await fetch(base+'api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...extra,token,op,test:true}),signal:AbortSignal.timeout(45000)})
 const rows=[]
 let buffer='',first=null
 const decoder=new TextDecoder()
 for await(const chunk of res.body){
 buffer+=decoder.decode(chunk,{stream:true})
 const lines=buffer.split('\n');buffer=lines.pop()
 for(const line of lines.filter(Boolean)){
 const item=JSON.parse(line);if(item.preview&&!first)first=elapsed()
 rows.push(item)
 }
 }
 if(buffer.trim())rows.push(JSON.parse(buffer))
 const data=rows.at(-1)?.result??rows.at(-1)
 if(!data)return {i,status:res.status,ms:elapsed(),error:'Empty response'}
 if(op==='options')return {i,status:res.status,ms:elapsed(),day:data.day,error:data.error}
 const d=data.draft,plan=d?.program||[],r=d?.route
 return {i,status:res.status,ms:elapsed(),first,city:d?.city,stops:plan.length,match:[...new Set(plan.map(x=>x.tag))].filter(t=>extra.context.interests.includes(tags.indexOf(t))).length,valid:!!(plan.length&&d.city===extra.context.city&&r.out[0]>=480&&r.main[1]<=1260&&plan.every(x=>x.at>=r.out[1]&&x.at+x.duration<=r.main[0])),ai:!!d?.ai&&!d.ai.error,alternatives:data.variants?.length,times:data.times,error:data.error?.slice(0,100)}
 }catch(e){return {i,ms:elapsed(),error:e.message}}
}
const start=await Promise.all(ten.map((t,i)=>run(t,i,'options')))
console.log(JSON.stringify(start))
if(start.some(x=>!x.day))process.exit(1)
const day=process.env.DAY||start[0].day
const rows=await Promise.all(ten.map((t,i)=>{
 const city=process.env.CITY===undefined?i%5:Number(process.env.CITY),interests=i<5?[2,3]:[1,4]
 return run(t,i,'ask',{stream:true,history:[],question:atlas[city][0]+(i<5?', музей и обед без театра':', природа и фото без театра'),context:{city,day,from:'08:00',to:'21:00',minimum:180,maximum:720,auto:false,interests}})
}))
for(const row of rows)console.log(JSON.stringify(row))
