import {readFileSync} from 'node:fs'
import {atlas} from './guide.mjs'
import {schedule} from './schedule.mjs'
const secret=process.env.CREDENTIALS_DIRECTORY?JSON.parse(readFileSync(process.env.CREDENTIALS_DIRECTORY+'/travel','utf8')):{}
const key=secret.openweather||process.env.OPENWEATHER_API_KEY
export const googleClientId=secret.googleClientId||process.env.GOOGLE_CALENDAR_CLIENT_ID||''
const cache=new Map()
let retry=0
async function load(url,ow){
 const hit=cache.get(url)
 if(hit&&hit.until>Date.now())return hit.task
 if(ow&&retry>Date.now())return null
 const row={until:Date.now()+1800000}
 row.task=fetch(url+(ow?'&appid='+encodeURIComponent(key):''),{signal:AbortSignal.timeout(3000),redirect:'error'})
 .then(r=>{
  if(ow&&[401,429].includes(r.status))retry=Date.now()+300000
  if(!r.ok)throw Error()
  return r.json()
 }).catch(()=>{row.until=Date.now()+120000;return null})
 cache.set(url,row)
 return row.task
}
export function periods(data,day,ow){
 const slots=[]
 function add(iso,temp,pop,mm){
  if(!iso?.startsWith(day)||!Number.isFinite(temp)||!Number.isFinite(pop))return
  const from=+iso.slice(11,13)*60
  if(!Number.isFinite(from))return
  slots.push({from,to:from+(ow?180:60),temp:Math.round(temp),risk:Math.round(pop),wet:pop>=65||mm>=0.5})
 }
 if(ow){
  for(const x of data?.list||[])if(Number.isFinite(x.dt))add(new Date(x.dt*1000+10800000).toISOString(),x.main?.temp,x.pop==null?null:x.pop*100,(x.rain?.['3h']||0)+(x.snow?.['3h']||0))
 }else{
  const h=data?.hourly
  h?.time?.forEach((iso,i)=>add(iso,h.temperature_2m?.[i],h.precipitation_probability?.[i],h.precipitation?.[i]))
 }
 if(!slots.length)return null
 const temps=slots.map(x=>x.temp)
 return {slots,provider:ow?'OpenWeather':'Open-Meteo',low:Math.min(...temps),high:Math.max(...temps),rain:Math.max(...slots.map(x=>x.risk))}
}
export async function forecastAt([lat,lon],day){
 const horizon=Date.parse(day+'T00:00:00+03:00')-Date.now()
 if(key&&horizon<5*86400000){
  const f=periods(await load('https://api.openweathermap.org/data/2.5/forecast?units=metric&lat='+lat+'&lon='+lon,true),day,true)
  if(f&&f.slots.at(-1).to>=1320)return f
 }
 return periods(await load('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&hourly=temperature_2m,precipitation_probability,precipitation&timezone=Europe%2FMoscow&forecast_days=16',false),day,false)
}
const outside=x=>['Фото','Природа','История'].includes(x.tag)
export async function adapt(program,ideas,route,city,day,center,weather,priority){
 const wet=weather?.slots?.filter(s=>s.wet)||[]
 const exposed=x=>outside(x)&&wet.some(s=>x.at<s.to&&x.at+x.duration>s.from)
 const risk=list=>list.filter(exposed)
 const movable=program.filter(x=>exposed(x)&&!x.link&&!x.chosen)
 let result=program
 const changes=[]
 if(movable.length){
  const row=atlas[city]
  const pool=program.map(x=>({...x,slot:undefined}))
  if(city!==16&&row[3]&&pool.length<6&&![...program,...ideas].some(x=>x.tag==='Музеи'||x.note===row[3]))
   pool.push({tag:'Музеи',city,note:row[3],duration:60,at:movable[0].at})
  if(pool.length<6&&![...program,...ideas].some(x=>x.tag==='Еда'))pool.push({tag:'Еда',city,note:'Кафе',duration:45,flexMeal:true,at:movable[0].at})
  const trial=await schedule(pool,ideas,route,city,day,center,priority,{wet,outside,initial:program.length}).catch(()=>[])
  const kept=x=>trial.some(y=>y.note===x.note||x.tag==='Еда'&&y.tag==='Еда')
  if(trial.length>=program.length&&risk(trial).length<risk(program).length&&program.every(x=>movable.includes(x)&&x.note!==priority||kept(x))){
   result=trial
   const replacements=trial.filter(x=>!program.some(y=>x.note===y.note||x.tag==='Еда'&&y.tag==='Еда'))
   for(const x of movable){
    const y=trial.find(y=>y.note===x.note)||replacements.shift()
    if(y&&(!exposed(y)))changes.push({before:x.note,after:y.note,from:x.at,to:y.at})
   }
  }
 }
 const caution=risk(result.concat(ideas.filter(x=>x.city===city))).map(x=>x.note)
 return {program:result,weather,weatherChange:{changes,caution}}
}
