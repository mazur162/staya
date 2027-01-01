import {rpc,stations} from '../engine.mjs'
import {fetchAlternatives} from './alternate-rail.mjs'
const hubs={'Восточный':'2001025','Ярославский':'2000002','Курский':'2000001'}
const stamp=(day,t)=>day+'T'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+':00+03:00'
function matches(r,p,back){
 const t=back?p.route.main:p.route.out,city=stations[p.route.name]?.[2],hub=hubs[p.route.station]
 return !!(r&&city&&hub&&r.train_number===t[2]&&r.departure_at===stamp(p.day,t[0])&&r.arrival_at===stamp(p.day,t[1])&&r.departure_station_code===(back?city:hub)&&r.arrival_station_code===(back?hub:city))
}
export function inventory(x,p,back){
 const s=x?.summary
 if(!s||!matches({...s,departure_station_code:s.from?.station_code,arrival_station_code:s.to?.station_code},p,back)||!Array.isArray(x.cars)||!x.cars.length)return null
 const ids=new Set()
 let total=0
 for(const car of x.cars){
  const id=car.car_number==null?'':String(car.car_number)+'/'+String(car.car_type||'')
  if(!id||car.car_number===''||ids.has(id)||!Number.isSafeInteger(car.seats_count)||car.seats_count<0)return null
  ids.add(id);total+=car.seats_count
 }
 const n=x.presentation?.highlights?.map(h=>/^(\d+) свободн/.exec(h)?.[1]).find(Boolean)
 return n!=null&&Number(n)===total?total:null
}
export function verdict(counts,party){
 if(counts.some(n=>Number.isInteger(n)&&n<party))return 'short'
 return counts.length===2&&counts.every(n=>Number.isInteger(n)&&n>=party)?'enough':'unknown'
}
const inflight=new Map()
export async function checkRail(pin,party,options,connect){
 if(pin.route?.kind!=='rail')return {status:'suburban',party}
 const key=JSON.stringify([pin.day,pin.route.station,pin.route.name,pin.route.out,pin.route.main])
 if(!inflight.has(key)){
  const work=async()=>{
   await connect()
   let refs=options.flatMap(o=>o.refs||[])
   if(![false,true].every(b=>refs.some(r=>matches(r,pin,b)))){
    refs=(await fetchAlternatives(pin.route.name,pin.day)).flatMap(o=>o.refs||[])
   }
   return Promise.all([false,true].map(async b=>{
    const details_ref=refs.find(r=>matches(r,pin,b))
    if(!details_ref)return null
    try{
     const answer=await rpc('tools/call',{name:'get_offer_details',arguments:{product_type:'rail',details_ref}})
     return inventory(JSON.parse(answer.content[0].text),pin,b)
    }catch{return null}
   }))
  }
  inflight.set(key,work().catch(()=>[null,null]).finally(()=>inflight.delete(key)))
 }
 const counts=await inflight.get(key)
 return {party,counts,checked:Date.now(),status:verdict(counts,party)}
}
