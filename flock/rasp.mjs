import {stations} from '../engine.mjs'
import {readFileSync} from 'node:fs'
const key=process.env.CREDENTIALS_DIRECTORY?readFileSyncSafe(process.env.CREDENTIALS_DIRECTORY+'/rasp'):''
export const raspEnabled=!!key
function readFileSyncSafe(file){
 try{return readFileSync(file,'utf8').trim()}catch{return ''}
}
// Yandex stations_list, matched to the same origin and destination as Туту.
export const codes={'Александров':9601547,'Владимир':2060340,'Волоколамск':9600696,'Дмитров':9600692,'Дубна':9601639,'Звенигород':9601368,'Истра':9601923,'Калуга':2000345,'Кимры':9603083,'Клин':9602944,'Коломна':9601311,'Можайск':9601006,'Сергиев Посад':9601389,'Серпухов':9600830,'Тверь':9603093,'Тула':9623131,'Яхрома':9737523,'Солнечногорск':9603468}
export function parse(body,from,to,date){
 if(body?.search?.from?.code!==from||body.search.to?.code!==to||!Array.isArray(body.segments)||body.pagination?.total!==body.segments.length)throw Error('Incomplete schedule')
 const minute=s=>typeof s==='string'&&s.startsWith(date+'T')&&/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:00\+03:00$/.test(s)?Number(s.slice(11,13))*60+Number(s.slice(14,16)):-1
 const result=new Map()
 for(const s of body.segments){
  if(s.has_transfers!==false||s.from?.code!==from||s.to?.code!==to||s.thread?.transport_type!=='suburban')continue
  const a=minute(s.departure),b=minute(s.arrival),n=s.thread.number
  if(a>=0&&b>a&&typeof n==='string'&&/^[-А-Яа-яЁёA-Za-z0-9/ ]{1,30}$/.test(n)&&n.trim())result.set(n,[a,b,n])
 }
 if(!result.size)throw Error('No direct suburban services')
 return [...result.values()].sort((a,b)=>a[0]-b[0])
}
export async function yandex(city,date,signal,auth=key){
 const [station,msk,,local]=stations[city]
 const a='s'+(msk==='2079310'?2006004:msk),b='s'+codes[city]
 if(!auth||!codes[city])throw Error('No Rasp configuration')
 async function direction(from,to){
  const q=new URLSearchParams({from,to,date,transport_types:'suburban',limit:200,transfers:'false',format:'json'})
  const r=await fetch('https://api.rasp.yandex-net.ru/v3.0/search/?'+q,{headers:{Authorization:auth},signal,redirect:'error'})
  if(!r.ok)throw Error('Rasp '+r.status)
  return parse(await r.json(),from,to,date)
 }
 const [out,back]=await Promise.all([direction(a,b),direction(b,a)])
 const url=(x,y)=>'https://rasp.yandex.ru/search/suburban/?fromId='+x+'&toId='+y+'&when='+date
 return {out,back,station,local,outUrl:url(a,b),backUrl:url(b,a),provider:'yandex'}
}
export function hedge(primary,reserve,delay=650){
 if(!reserve)return primary()
 const controller=new AbortController()
 let start
 const ready=new Promise(resolve=>{start=resolve})
 const timer=setTimeout(start,delay)
 const main=Promise.resolve().then(primary).catch(e=>{start();throw e})
 const backup=ready.then(()=>reserve(controller.signal))
 return Promise.any([main,backup]).finally(()=>{clearTimeout(timer);controller.abort()})
}
// Reserve the last 80 calls for real searches. One trip needs two requests.
export function reservePair(db,day,qa){
 db.exec('CREATE TABLE IF NOT EXISTS rasp_calls(day TEXT PRIMARY KEY,n INTEGER)')
 return !!db.prepare('INSERT INTO rasp_calls VALUES(?,2) ON CONFLICT(day) DO UPDATE SET n=n+2 WHERE n+2<=?').run(day,qa?400:480).changes
}
export async function retryDirection(fn){
 try{return await fn()}catch(e){
  if(!/MCP 5\d\d|fetch failed|timeout|aborted|отклонил запрос/i.test(e.message)||/429|лимит/i.test(e.message))throw e
  await new Promise(resolve=>setTimeout(resolve,250+Math.random()*150))
  return fn()
 }
}
export function withRasp(main,city,date,db,qa=false){
 if(!key)return main()
 return hedge(main,signal=>{
  const day=new Date(Date.now()+10800000).toISOString().slice(0,10)
  if(!reservePair(db,day,qa))throw Error('Rasp daily guard')
  return yandex(city,date,AbortSignal.any([signal,AbortSignal.timeout(2800)]))
 },1350)
}

export function scheduleLinks(city,day,returnDay=day){
 const station=stations[city],code=codes[city]
 if(!station||!code)return null
 const a='s'+(station[1]==='2079310'?2006004:station[1]),b='s'+code
 const url=(fromId,toId,when)=>'https://rasp.yandex.ru/search/suburban/?'+new URLSearchParams({fromId,toId,when})
 return {city,out:url(a,b,day),back:url(b,a,returnDay)}
}
