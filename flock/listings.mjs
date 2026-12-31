import {byDeadline} from './pace.mjs'
import {timepadEnabled,timepad,vshage,extraLink} from './regional.mjs'
import {atlas} from './guide.mjs'
const halls=[
 'sergiev-posad-teatralnyj-kovcheg','kolomna-dk-teplovozostroitel kolomna-veronika-novikova kolomna-dk',
 'tver-teatr-dramy tver-filarmoniya tver-tuz tver-teatr-kukol tver-dk-himvolokno tver-csk-relsy tver-kamernyj-teatr tver-koncertnoe-agentstvo-mkm tver-studiya-tropikana','',
 'aleksandrov-dramteatr','vladimir-dk vladimir-vystavochnyj-kompleks vladimir-teatr-razgulyaj vladimir-dk-molodyozhi vladimir-ansambl-vishenka vladimir-cki-na-sobornoj vladimir-ddyut vladimir-galereya-4-6 vladimir-masterskaya-francuzova vladimir-muzej-staraya-apteka',
 'volokolamsk-ckit-rodniki','dmitrov-cdk-sozvezdie','','',
 'teatrkaluga kaluga-tyuz kaluga-ikc kaluga-teatr-kukol kaluga-dom-muzyki kaluga-dom-masterov kaluga-gdc kaluga-knh','kimry-teatr','klin-cks','mozhajsk-kdc',
 'serpuhov-teatr-chereschur serpuhov-dk-lenina','tula-filarmoniya tula-tyuz tula-teatr-kukol tula-teatralno-koncertnyj-centr tulskiy-kamernyy-dramaticheskiy-teatr tula-dds tula-istoriko-arhitekturnyj-muzej tula-kds tula-kreml tula-ocrk',
 '', 'solnechnogorsk-teatr-galateya solnechnogorsk-lepse'
].map(x=>x.split(' ').filter(Boolean))
const pool=new Map()
function reuse(k,ms,fn){
 const old=pool.get(k)
 if(old&&old.end>Date.now())return old.job
 if(pool.size>450)pool.delete(pool.keys().next().value)
 const entry={end:Date.now()+ms,job:fn().catch(err=>{entry.end=Date.now()+12000;throw err})}
 pool.set(k,entry)
 return entry.job
}
const tidy=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&quot;([^&]*?)&quot;/g,'«$1»').replaceAll('&quot;',String.fromCharCode(34)).replaceAll('&amp;','&').replaceAll('&nbsp;',' ').trim().slice(0,160)
export function allowedLink(url,city){
 if(typeof url!=='string'||url.length>540)return false
 if(extraLink(url,city))return true
 const venue=url.match(/^https:\/\/quicktickets\.ru\/([a-z0-9-]+)\/s\d+$/)?.[1]
 return venue?halls[city]?.includes(venue):/^https:\/\/spontanno\.space\/[a-z0-9_/-]+(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(url)
}
async function rpc(name,args){
 const res=await fetch('https://spontanno.space/mcp',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),signal:AbortSignal.timeout(3800)})
 if(!res.ok)throw Error('catalog')
 const data=(await res.json()).result?.structuredContent
 if(!data)throw Error('catalog response')
 return data
}
export function parseHall(html,slug,checked=Date.now()){
 const venue=tidy(html.match(/<title>(.*?) — /)?.[1])
 if(!venue||!html.includes('Quick Tickets'))throw Error('venue')
 const rows=[]
 for(const part of html.split('data-elem-type="event"').slice(1)){
 const title=tidy(part.match(/data-filter-name="([^"]+)"/)?.[1])
 const times=new Map()
 for(const [,id,h,m] of part.matchAll(/data-event-filter-session-id="(\d+)"[^>]*>[\s\S]{0,750}?class="quick-tickets-session-option__label">[^<]*?(\d{1,2}):(\d\d)/g))times.set(id,60*Number(h)+Number(m))
 for(const [block] of part.matchAll(/<span\s+class="event-filter-session"[^>]*>/g)){
 const id=block.match(/data-session-id="(\d+)"/)?.[1]
 const day=block.match(/data-date="([0-9-]+)"/)?.[1]
 const flag=block.match(/data-has-available-places="([01])"/)?.[1]
 if(!title||!times.has(id)||!day)continue
 const puppet=slug==='kaluga-teatr-kukol'&&/^(?:спектакль )?[«"]?крошка енот[»"]?$/i.test(title)
 rows.push({...(puppet?{length:40,durationSource:'https://puppet40.ru/repertuar/kroska-enot'}:{}),day,title,venue,at:times.get(id),source:'Quick Tickets',url:'https://quicktickets.ru/'+slug+'/s'+id,available:flag===undefined?undefined:flag==='1',checked})
 }
 }
 return rows
}
async function hall(slug){
 const r=await fetch('https://quicktickets.ru/'+slug,{signal:AbortSignal.timeout(4300),redirect:'error'})
 if(!r.ok)throw Error('cashdesk')
 return parseHall(await r.text(),slug)
}
const local=s=>new Date(Date.parse(s)+10800000).toISOString().slice(0,16)
export function listing(x,city,day,details){
 if(x.city!==atlas[city][0]||!allowedLink(x.url,city)||!x.title||!Number.isFinite(Date.parse(x.starts_at)))return []
 if(details&&details.status!=='active')return []
 const starts=new Set([x.starts_at,...(details?.schedule?.upcoming||[]).map(s=>s.starts_at)])
 const result=[]
 for(const start of starts){
 if(!Number.isFinite(Date.parse(start)))continue
 const time=local(start)
 if(time.slice(0,10)!==day)continue
 const at=Number(time.slice(11,13))*60+Number(time.slice(14))
 const duration=(Date.parse(x.ends_at)-Date.parse(start))/60000
 const sellers=details?.tickets?.filter(t=>t.available===true).map(t=>tidy(t.seller)).slice(0,4)||[]
 const category=tidy(x.categories?.[0]?.name)
 result.push({day,at:at&&!x.all_day?at:null,category,source:'Спонтанно',title:tidy(x.title),venue:tidy(x.venue?.name),url:x.url,price:tidy(x.price?.text),teaser:tidy(x.teaser),image:/^https:\/\/spontanno\.space\/img\/[A-Za-z0-9_./-]+$/.test(x.image)?x.image:undefined,
 length:start===x.starts_at&&duration>0&&duration<=480&&Number.isInteger(duration)?duration:undefined,
 sellers,offer:sellers.length>0&&x.sessions===1,checked:details?.checked})
 }
 return result
}
async function catalog(city,day){
 const name=atlas[city][0]
 const data=await rpc('search_events',{city:name,date_from:day,date_to:day,limit:20})
 if(data.city?.name!==name||!Array.isArray(data.events))throw Error('unknown city')
 const entries=data.events.slice(0,20)
 const extra=await Promise.allSettled(entries.slice(0,6).map(x=>reuse('event:'+x.id,120000,async()=>({...((await rpc('get_event',{event:x.id})).event),checked:Date.now()}))))
 return entries.flatMap((x,i)=>listing(x,city,day,extra[i]?.value))
}
export async function listings(city,day,classic,deadline){
 const jobs=[reuse(city+':'+day,120000,()=>catalog(city,day)),...halls[city].map(h=>reuse(h,120000,()=>hall(h)))]
 if(timepadEnabled)jobs.push(reuse('tp:'+city+day,45000,()=>timepad(atlas[city][0],day)))
 if(city===15)jobs.push(reuse('vs:'+day,120000,()=>vshage(day)))
 if(city===2&&classic)jobs.push(classic())
 const results=await Promise.allSettled(jobs.map(async job=>{
 if(!deadline)return job
 const items=await byDeadline(job,deadline,null)
 if(items===null)throw Error('late feed')
 return items
 }))
 const events=new Map()
 for(const v of results)if(v.status==='fulfilled')for(const x of v.value){
 if(x.day!==day||!allowedLink(x.url,city))continue
 const k=x.url+'#'+x.at
 events.set(k,{source:'Quick Tickets',venue:'Тверской театр драмы',...events.get(k),...x})
 }
 const rows=[...events.values()].sort((a,b)=>(a.at??1440)-(b.at??1440))
 return {events:rows.slice(0,60),failed:results.filter(r=>r.status==='rejected').length,sources:jobs.length}
}
