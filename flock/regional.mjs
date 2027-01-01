import {readFileSync,existsSync} from 'node:fs'
const path=process.env.CREDENTIALS_DIRECTORY+'/timepad'
const token=existsSync(path)?readFileSync(path,'utf8').trim():''
export const timepadEnabled=!!token
const clean=x=>String(x||'').replace(/<[^>]*>/g,' ').trim().slice(0,155)
const tp=/^https:\/\/[a-z0-9-]+\.timepad\.ru\/event\/\d+\/?$/
const vs=/^https:\/\/afisha\.vshage\.app\/ev_[a-z0-9]+$/
export const extraLink=(u,i)=>tp.test(u)||i===15&&vs.test(u)
const local=x=>new Date(Date.parse(x)+10800000).toISOString()
export function timepadEvent(x,name,day,now=Date.now()){
 if(!tp.test(x.url)||x.location?.city!==name||!x.name||!Number.isFinite(Date.parse(x.starts_at))||local(x.starts_at).slice(0,10)!==day)return
 const start=local(x.starts_at),minutes=(Date.parse(x.ends_at)-Date.parse(x.starts_at))/60000
 const open=x.registration_data?.is_registration_open===true&&Date.parse(x.starts_at)>now
 const types=(x.ticket_types||[]).filter(t=>open&&!/двоих|на дв|студен|льгот|пенсион|детск|семейн|групп|школь|инвалид|парн|абонемент|многодет|ветеран|реб[её]н|для (?:[2-9]|троих)/i.test(t.name||'')&&t.is_active===true&&t.status==='ok'&&!t.is_promocode_locked&&(!t.sale_starts_at||Date.parse(t.sale_starts_at)<=now)&&(!t.sale_ends_at||Date.parse(t.sale_ends_at)>now))
 // Different price tiers may share a quota. Never add them together.
 const tiers=types.filter(t=>Number.isInteger(t.remaining)&&t.remaining>=0).map(t=>({name:clean(t.name),stock:t.remaining,min:t.buy_amount_min||1,max:Math.min(t.remaining,t.buy_amount_max>0?t.buy_amount_max:t.remaining)}))
 const remaining=tiers.length?Math.max(...tiers.map(t=>t.max)):undefined
 return {source:'Timepad',url:x.url,title:clean(x.name),venue:clean(x.location.address)||name,category:(x.categories||[]).map(c=>clean(c.name)).join(', '),day,at:+start.slice(11,13)*60+ +start.slice(14,16),length:Number.isInteger(minutes)&&minutes>=10&&minutes<=420?minutes:undefined,tiers,remaining,available:x.registration_data?.is_registration_open===false?false:remaining==null?undefined:remaining>0,checked:now}
}
export async function timepad(name,day){
 const q=new URLSearchParams({cities:name,fields:'location,ticket_types,ends_at,registration_data',limit:'50',starts_at_min:day+'T00:00:00+03:00',starts_at_max:day+'T23:59:59+03:00'})
 const res=await fetch('https://api.timepad.ru/v1/events.json?'+q,{redirect:'error',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(2300)})
 if(!res.ok)throw Error('Timepad')
 return (await res.json()).values.map(x=>timepadEvent(x,name,day)).filter(Boolean)
}
export async function vshage(day){
 const res=await fetch('https://api.vshage.app/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'find_events',arguments:{city:'tula',date:day}}}),signal:AbortSignal.timeout(2100)})
 const rows=JSON.parse((await res.json()).result.content[0].text).events
 return rows.flatMap(x=>{
 const url=x.url?.split('?')[0]
 if(x.city!=='Тула'||!vs.test(url)||!x.title||x.start.slice(0,10)>day||(x.end||x.start).slice(0,10)<day)return []
 return [{source:'Вшаге',url,day,at:x.date_only||!x.start.startsWith(day)?null:+x.start.slice(11,13)*60+ +x.start.slice(14,16),title:clean(x.title),venue:clean(x.place),teaser:clean(x.about)}]
 })
}
// Published visitor windows. No fixed session or implied ticket inventory.
const exhibitions={
 5:['2026-12-27','2027-04-30','012456','Экспозиция «Исторический музей» · Большая Московская, 64','https://vladimirculture.ru/events/88240/ekspoziciya-istoricheskii-muzei',[40.410783,56.130438]],
 10:['2027-01-11','2027-03-31','02346','Основная экспозиция Калужского музея изобразительных искусств · Ленина, 104','https://kmii.ru/events/the-main-exposition',[36.256526,54.508666]],
 11:['2027-01-09','2027-02-28','03456','Выставка «Сокровища Тверского музея» · Кимрский краеведческий музей','https://tvermuzeum.ru/affiliates/KiKM',[37.355727,56.872804]],
 17:['2027-01-09','2027-03-31','03456','Экспозиция «Мир русской провинции» · Путевой дворец','https://www.putevoi-dvorec.ru/ekspoziciya/',[36.979773,56.186969]]
}
export function exhibition(city,day){
 const row=exhibitions[city],wd=new Date(day).getUTCDay()
 if(city===5&&wd===3&&day>='2026-12-31'&&day<='2027-01-31')return {note:'Выставка «Торжество русского реализма» · Большая Московская, 24',info:'https://vladimirculture.ru/events/92387/vystavka-torzhestvo-russkogo-realizma',point:[40.4017231,56.1276094],chosen:true,windows:[[630,1140]],duration:60,tag:'События',city}
 if(city===10&&wd===6)return
 if(!row||day<row[0]||day>row[1]||!row[2].includes(wd))return
 return {note:row[3],info:row[4],point:row[5],chosen:true,windows:[[600,city===17&&!wd?960:1080]],duration:60,tag:'События',city}
}
