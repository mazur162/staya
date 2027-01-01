import ICAL from './ical.min.mjs'
export function freeIntervals(busy,from,to){
 let cursor=from
 const slots=[]
 for(const [start,end] of busy.sort((a,b)=>a[0]-b[0])){
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>end)throw Error()
  if(start>=to)break
  if(start>cursor)slots.push([cursor,Math.floor(start)])
  cursor=Math.max(cursor,Math.ceil(end))
 }
 if(cursor<to)slots.push([cursor,to])
 return slots.filter(([a,b])=>b>a)
}
export function readCalendar(texts,day,from,to){
 const midnight=Date.parse(day+'T00:00:00+03:00')
 const busy=[]
 let count=0
 for(const text of texts){
  const root=new ICAL.Component(ICAL.parse(text.trim()))
  if(root.name!=='vcalendar')throw Error()
  for(const zone of root.getAllSubcomponents('vtimezone'))ICAL.TimezoneService.register(zone)
  const events=root.getAllSubcomponents('vevent').map(component=>{
   for(const name of ['dtstart','dtend','recurrence-id']){
    const zone=component.getFirstProperty(name)?.getParameter('tzid')
    if(zone&&!['UTC','Europe/Moscow'].includes(zone)&&!ICAL.TimezoneService.has(zone))throw Error()
   }
   return new ICAL.Event(component,{exceptions:[]})
  })
  const minute=t=>(t.toUnixTime()*1000-midnight)/60000-(t.isDate||t.zone.tzid==='floating'?180:0)
  const add=(item,start,end)=>{
   const prop=k=>item.component.getFirstPropertyValue(k)
   if(prop('status')==='CANCELLED'||prop('transp')==='TRANSPARENT')return
   busy.push([minute(start),minute(end)])
  }
  const moved=new Map()
  for(const e of events)if(e.isRecurrenceException()){
   if(!moved.has(e.uid))moved.set(e.uid,new Set())
   moved.get(e.uid).add(minute(e.recurrenceId))
   add(e,e.startDate,e.endDate)
  }
  for(const e of events){
   if(e.isRecurrenceException()||e.component.getFirstPropertyValue('status')==='CANCELLED')continue
   if(!e.isRecurring()){add(e,e.startDate,e.endDate);continue}
   const it=e.iterator()
   for(let t;(t=it.next())&&minute(t)<to;){
    if(++count>50000)throw Error()
    if(moved.get(e.uid)?.has(minute(t)))continue
    const occ=e.getOccurrenceDetails(t)
    add(e,occ.startDate,occ.endDate)
   }
  }
 }
 return freeIntervals(busy,from,to)
}
if(typeof WorkerGlobalScope!=='undefined')self.onmessage=async ({data:{files,day,from,to}})=>{
 try{self.postMessage({slots:readCalendar(await Promise.all(files.map(f=>f.text())),day,from,to)})}
 catch{self.postMessage({error:true})}
}
