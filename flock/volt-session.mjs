import {createHmac,createHash,randomBytes,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {summary} from './volt-changes.mjs'

const mac=(key,data)=>createHmac('sha256',key).update(data).digest()
export function telegramUser(raw,token,now){
 if(!raw||!token||typeof raw!=='string'||raw.length>8000)return
 const params=new URLSearchParams(raw),hash=params.get('hash')
 if(!/^[a-f0-9]{64}$/.test(hash)||new Set(params.keys()).size!==params.size)return
 params.delete('hash')
 const text=[...params].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n')
 const age=now/1000-Number(params.get('auth_date'))
 if(!Number.isFinite(age)||age>600||age< -30||!timingSafeEqual(mac(mac('WebAppData',token),text),Buffer.from(hash,'hex')))return
 try{
  const id=JSON.parse(params.get('user')).id
  if(Number.isSafeInteger(id)&&id>0)return String(id)
 }catch{}
}
export function profiles(db,now){
 db.exec(`CREATE TABLE IF NOT EXISTS volt_person(room TEXT,user TEXT,member TEXT,PRIMARY KEY(room,user));
 CREATE TABLE IF NOT EXISTS volt_private_seed(k INTEGER PRIMARY KEY,seed BLOB)`)
 db.prepare('INSERT OR IGNORE INTO volt_private_seed VALUES(1,?)').run(randomBytes(32))
 const secret=db.prepare('SELECT seed FROM volt_private_seed WHERE k=1').get().seed
 const credential=user=>mac(secret,'trip-user:'+user).toString('hex').slice(0,32).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/,'$1-$2-$3-$4-$5')
 const member=user=>createHash('sha256').update(credential(user)).digest('hex')
 function session(raw){
  const dir=process.env.CREDENTIALS_DIRECTORY
  const token=dir&&JSON.parse(readFileSync(dir+'/travel','utf8')).voltTelegram
  const user=telegramUser(raw,token,now())
  if(!user)return null
  const rooms=[]
  for(const row of db.prepare('SELECT r.id,r.body FROM rooms r JOIN volt_person t ON r.id=t.room WHERE t.user=? AND r.expires>? ORDER BY r.expires DESC LIMIT 20').all(user,now())){
   const r=JSON.parse(row.body)
   if(r.pin&&r.people.some(p=>p.key===member(user)))rooms.push({id:row.id,label:summary(r.pin)})
  }
  return {token:credential(user),rooms}
 }
 return {session,member}
}
