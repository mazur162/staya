import {readFileSync} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {weekends,freeDays} from './weekend.mjs'
export const scope='https://www.googleapis.com/auth/calendar.freebusy'
const tool='GOOGLECALENDAR_FREE_BUSY_QUERY'
const host='https://backend.composio.dev'
const settings=process.env.CREDENTIALS_DIRECTORY?JSON.parse(readFileSync(process.env.CREDENTIALS_DIRECTORY+'/travel')).stayaMcp:null
const fail=message=>{throw Error(message||'Календарь недоступен. Повтори проверку позже.')}
const trusted=(url,origin)=>{if(new URL(url).origin!==origin)fail();return url}
export function connector(config,request=fetch){
 const {key,ac,server,origin}=config
 const call=async(path,body,method)=>{
  const r=await request(host+'/api/v3.1/'+path,{method:method||(body?'POST':'GET'),headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(18000)})
  if(method==='DELETE'&&(r.ok||r.status===404))return
  if(!r.ok)fail()
  return r.json()
 }
 async function start(user,state){
  const c=await call('auth_configs/'+ac)
  if(c.credentials?.scopes?.join()!==scope||c.credentials.user_scopes?.length||c.restrict_to_following_tools?.join()!==tool)fail('Подключение отключено из-за лишних разрешений.')
  const link=await call('connected_accounts/link',{user_id:user,auth_config_id:ac,callback_url:origin+'/go/?calendarReturn='+state})
  if(!/^ca_[\w-]+$/.test(link.connected_account_id))fail()
  return {url:trusted(link.redirect_url,'https://connect.composio.dev'),account:link.connected_account_id}
 }
 async function read({user,account},dates,from,to){
  const a=await call('connected_accounts/'+encodeURIComponent(account))
  if(a.status!=='ACTIVE'||a.is_disabled||a.user_id!==user||a.auth_config?.id!==ac||a.state?.val?.scope!==scope)fail('Доступ не подтверждён. Подключи календарь заново.')
  const link=await call('mcp/servers/generate',{mcp_server_id:server,user_ids:[user],managed_auth_by_composio:false})
  const url=trusted(link.user_ids_url[0],host)
  if(new URL(url).searchParams.get('user_id')!==user)fail()
  const iso=(d,m)=>new Date(Date.parse(d+'T00:00:00+03:00')+m*60000).toISOString()
  const args={timeMin:iso(dates[0],from),timeMax:iso(dates.at(-1),to),timeZone:'Europe/Moscow',items:[{id:'primary'}]}
  const options={method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json',Accept:'application/json, text/event-stream'},redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:tool,arguments:args}})}
  let r=await request(url,{...options,redirect:'manual'})
  if(r.status===307||r.status===308){
   const next=new URL(r.headers.get('location'),url)
   if(next.origin!==host||next.searchParams.get('user_id')!==user||next.pathname!==new URL(url).pathname+'/mcp')fail()
   r=await request(next.href,options)
  }
  if(!r.ok)fail()
  const raw=await r.text(),response=JSON.parse(raw.split('\n').find(x=>x.startsWith('data:'))?.slice(5)||raw).result
  if(!response||response.isError)fail()
  const result=response.structuredContent||JSON.parse(response.content[0].text)
  const primary=result.data?.calendars?.primary
  if(result.successful!==true||result.error||!primary||primary.errors?.length)fail()
  return freeDays(primary.busy,dates,from,to)
 }
 return {start,read,remove:id=>call('connected_accounts/'+encodeURIComponent(id),undefined,'DELETE')}
}
const hash=v=>createHash('sha256').update(v).digest('hex')
const cookie=req=>req.headers.cookie?.match(/(?:^|; )__Host-stayacal=([a-f0-9-]{36})(?:;|$)/)?.[1]
export function calendarStore(db,config=settings,provider=config&&connector(config)){
 const drafts=new Map(),limits=new Map(),running=new Map()
 db.exec('CREATE TABLE IF NOT EXISTS staya_calendar(owner TEXT PRIMARY KEY,user TEXT,account TEXT,state TEXT,secret TEXT,expires INTEGER)')
 const find=me=>db.prepare('SELECT * FROM staya_calendar WHERE owner=?').get(me)
 const drop=async row=>{
  await provider.remove(row.account)
  db.prepare('DELETE FROM staya_calendar WHERE owner=? AND account=?').run(row.owner,row.account)
  drafts.delete(row.owner)
  for(const record of db.prepare('SELECT id,body FROM rooms WHERE instr(body,?)>0').all(row.user)){
   const room=JSON.parse(record.body)
   const p=room.people.find(p=>p.key===row.owner&&p.calendarRef===row.user)
   if(!p)continue
   for(const k of ['agenda','checked','calendarRef','windows'])delete p[k]
   room.revision++
   db.prepare('UPDATE rooms SET body=? WHERE id=?').run(JSON.stringify(room),record.id)
  }
 }
 if(provider)setInterval(()=>{
  for(const [k,d] of drafts)if(d.until<Date.now())drafts.delete(k)
  for(const [k,d] of limits)if(d<Date.now())limits.delete(k)
  for(const row of db.prepare('SELECT * FROM staya_calendar WHERE expires<? LIMIT 10').all(Date.now()))void drop(row).catch(()=>{})
 },60000).unref()
 function callback(req,res,nonce){
  const c=cookie(req)
  const ok=c&&nonce&&db.prepare("UPDATE staya_calendar SET state='ready' WHERE secret=? AND state=? AND expires>?").run(hash(c),hash(nonce),Date.now()).changes
  res.writeHead(ok?200:400,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer'})
  res.end('<!doctype html><html lang="ru"><meta name=viewport content="width=device-width,initial-scale=1"><meta charset=utf-8><title>Стая · Календарь</title><link rel="stylesheet" href="together.css"><body class="calDone"><h1>'+(ok?'Вернись в «Стаю»':'Открой календарь в исходном браузере')+'</h1><p>Эту вкладку можно закрыть.</p>'+(ok?'<script src="calendar-done.js"></script>':'')+'</body></html>')
 }
 const same=(row,req)=>!!row&&!!cookie(req)&&hash(cookie(req))===row.secret&&row.expires>Date.now()
 async function handle(req,res,input,me,today,ip){
  if(!provider)fail()
  const {op,from,to,day}=input,row=find(me)
  const limitKey=op+ip
  if(op==='calendarConnect'){
   if(row&&row.state==='active')fail('Сначала отключи предыдущий календарь.')
   if(limits.get(limitKey)>Date.now())fail('Повтори подключение через несколько секунд.')
   limits.set(limitKey,Date.now()+6000)
   if(row)await drop(row)
   const state=randomUUID(),c=randomUUID(),user='staya-'+randomUUID()
   const link=await provider.start(user,state)
   db.prepare('INSERT INTO staya_calendar VALUES(?,?,?,?,?,?)').run(me,user,link.account,hash(state),hash(c),Date.now()+600000)
   res.setHeader('Set-Cookie','__Host-stayacal='+c+'; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000')
   return {url:link.url}
  }
  if(op==='calendarDisconnect'){
   if(row){if(!same(row,req))fail('Открой исходный браузер.');await drop(row)}
   return {ok:true}
  }
  if(!same(row,req))fail('Подключи Google Календарь в этом браузере.')
  if(!['ready','active'].includes(row.state))return {pending:true}
  if(!Number.isInteger(from)||from<0||from>=1440||!Number.isInteger(to)||to<=from||to>43199)fail()
  if(limits.get(me)>Date.now())fail('Дождись завершения проверки.')
  limits.set(me,Date.now()+8000)
  const dates=[...new Set([day,...weekends(today)])].sort()
  const agenda=await provider.read(row,dates,from,to)
  if(find(me)?.user!==row.user)fail()
  db.prepare("UPDATE staya_calendar SET state='active',expires=? WHERE owner=?").run(Date.now()+2592000000,me)
  const ref=randomUUID()
  drafts.set(me,{day,from,to,agenda,user:row.user,ref,until:Date.now()+600000})
  return {ref,slots:agenda[day],free:dates.filter(d=>d!==day&&agenda[d].length)}
 }
 function commit(me,ref,day,from,to,req){
  const d=drafts.get(me),row=find(me)
  if(!same(row,req)||!d||d.user!==row.user||d.ref!==ref||d.day!==day||d.from!==from||d.to!==to||d.until<Date.now())fail('Сверь календарь ещё раз.')
  return {agenda:d.agenda,calendarRef:d.user,windows:d.agenda[day],checked:Date.now()}
 }
 async function refresh(p,day,today){
  const row=find(p.key)
  if(!row||row.state!=='active'||row.user!==p.calendarRef||row.expires<Date.now())fail('Попроси друзей обновить календарь.')
  const dates=[...new Set([day,...weekends(today)])].sort()
  const key=JSON.stringify([row.user,dates,p.from,p.to])
  if(!running.has(key)){
   const task=provider.read(row,dates,p.from,p.to)
   running.set(key,task)
   setTimeout(()=>running.delete(key),60000).unref()
  }
  const agenda=await running.get(key)
  if(find(p.key)?.user!==row.user)fail()
  return {agenda,windows:agenda[day],checked:Date.now()}
 }
 return {enabled:!!provider,callback,handle,commit,refresh,active:(me,req)=>{const r=find(me);return same(r,req)&&r.state==='active'}}
}
