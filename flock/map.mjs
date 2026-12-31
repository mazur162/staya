import {searchCatalog} from './catalog.mjs'
import {explain} from './wish.mjs'
import {atlas} from './guide.mjs'
import {railway,pathFor,findPlaces,locate} from './travel.mjs'
import {schedule,hours} from './schedule.mjs'
import {randomUUID} from 'node:crypto'

export async function mapAction({op,input,source,center,ideas,previews,me,canEdit}){
 const d=source.draft,{city,day,route}=d,row=atlas[city]
 const stops=[...ideas.filter(x=>x.city===city),...d.program].sort((a,b)=>a.at-b.at)
 const {index,q,choice}=input
 if(op==='map'){
 const [station,places]=await Promise.all([railway(row[0],center),Promise.all(stops.map(async x=>({
 note:x.note,at:x.at,manual:!!x.id,point:x.point||(row.slice(1).includes(x.note)?await locate(row[0]+', '+x.note,center):null)
 })))])
 const points=places.map(x=>x.point)
 if(station)points.push(station),points.unshift(station)
 return {station,places,path:await pathFor(points),canEdit}
 }
 if(!canEdit||!Number.isInteger(index)||!stops[index])throw Error('Войди в группу и обнови программу.')
 const old=stops[index]
 if(op==='places'){
 if(typeof q!=='string'||q.trim().length<2||q.length>70)throw Error('Введи название или категорию места.')
 const live=await findPlaces(q.trim(),center).catch(()=>[])
 const local=searchCatalog(city,q,day,8).filter(x=>!live.some(y=>y.note===x.name)).map(p=>({note:p.name,address:p.address||'',point:p.point,osmHours:true,slots:p.windows,poi:p.id,photoFile:p.file}))
 const list=[...live,...local]
 if(!list)throw Error('2ГИС не ответил. Попробуй ещё раз.')
 return {list:list.filter(v=>!stops.some(x=>x.point?.join()===v.point.join())).map(({note,address,point,schedule,osmHours,slots,poi,photoFile})=>{
 const windows=osmHours?slots:hours(schedule,day),key=randomUUID()
 previews.set(key,{stamp:Date.now(),owner:me,city,day,place:{note,address,point,windows,osmHours,poi,photoFile}})
 return {note,address,windows,key,osmHours}
 })}
 }
 const candidate=previews.get(choice)
 if(!candidate?.place||candidate.owner!==me||candidate.city!==city||candidate.day!==day||Date.now()-candidate.stamp>900000)throw Error('Обнови поиск места.')
 const place=candidate.place
 if(stops.some(x=>x.point?.join()===place.point.join()))throw Error('Место уже в плане.')
 const replacement={...place,chosen:true,note:[place.note,place.address].filter(Boolean).join(', '),city,at:old.at,duration:old.duration,tag:'Ваш выбор'}
 if(old.id)replacement.id=old.id
 const nextIdeas=ideas.map(x=>x===old?replacement:x)
 const program=d.program.map(x=>x===old?replacement:x)
 const next=await schedule(program,nextIdeas,route,city,day,center,replacement.note)
 if(next.length!==program.length||!old.id&&!next.some(x=>x.note===replacement.note))throw Error('Не получается успеть во все места до закрытия и обратного поезда. Выбери другой вариант.')
 const draftId=randomUUID(),stamp=Date.now()
 const draft={...d,program:next,stamp,ai:null,missing:[],waterPlace:null}
 explain(draft,d.requested||d.missing||[],nextIdeas)
 delete draft.snapshot
 delete draft.savedRevision
 previews.set(draftId,{...source,draft,stamp,owner:me,ideas:nextIdeas})
 return {draftId,draft,ideas:nextIdeas.filter(x=>x.city===city)}
}
