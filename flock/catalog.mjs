import {readFileSync} from 'node:fs'
const load=name=>JSON.parse(readFileSync(new URL('./poi/'+name+'.json',import.meta.url)))
const places=load('places'),streets=load('streets')
const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]/g,'')
const days=['Su','Mo','Tu','We','Th','Fr','Sa']
const minutes=t=>+t.slice(0,2)*60+ +t.slice(3)
export function weekly(text,date){
 if(!text)return null
 if(text==='24/7')return [[0,1440]]
 const dow=new Date(date+'T12:00:00Z').getUTCDay(),out=[]
 for(const s of text.split(';')){
  const m=s.trim().match(/^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:[-,] *(?:Mo|Tu|We|Th|Fr|Sa|Su))*) +)?([012]\d:[0-5]\d)-([012]\d:[0-5]\d)$/)
  if(!m)return null
  const a=minutes(m[2]),b=minutes(m[3])
  if(a>=1440||b>1440||a===b)return null
  if(!m[1]||m[1].split(',').some(r=>{
   const [from,to=from]=r.trim().split('-').map(x=>days.indexOf(x.trim()))
   return (dow-from+7)%7<=(to-from+7)%7
  }))out.push([a,b<a?1440:b])
 }
 return out
}
export function lookup(i,note){
 const name=norm(note)
 const street=Object.entries(streets[i]||{}).find(([k])=>norm(k)===name)
 if(street)return {point:street[1],name:note}
 const target=({1:{музейколоменскойпастилы:'музейколоменскаяпастила'},4:{музейсестерцветаевых:'музейцветаевых'},12:{музейзаповедникпичайковского:'государственныймемориальныймузыкальныймузейзаповедникпичайковского'}})[i]?.[name]||name
 const found=(places[i]||[]).filter(x=>norm(x.name)===target)
 return found.length===1?found[0]:null
}
const food=['cafe','restaurant','fast_food']
export function suggestions(city,tag,day,start,end,duration,near,limit=3){
 const types=tag==='Еда'?food:tag==='Музеи'?['museum']:tag==='Театр'?['theatre']:tag==='Природа'?['park']:tag==='История'?['historic','attraction']:tag==='Фото'?['viewpoint','attraction']:[]
 return (places[city]||[]).filter(p=>types.includes(p.kind)&&!(/школ|закрыт|офис|ведомствен/i.test(p.name))).map(p=>{
  const windows=weekly(p.hours,day)
  const distance=near?Math.hypot((p.point[0]-near[0])*.55,p.point[1]-near[1]):p.dist
  return {...p,windows,score:distance+(windows?0:.018)+(p.kind==='fast_food'?.005:0)}
 }).filter(x=>!x.windows||x.windows.some(([a,b])=>Math.max(a,start)+duration<=Math.min(b,end))).sort((a,b)=>a.score-b.score).slice(0,limit)
}
export function localStop(n,i,day,start,end,near){
 const {x}=n
 if(n.fixed||n.manual||x.chosen||x.link||x.info)return n
 const meal=x.tag==='Еда'
 if(meal&&n.point&&!n.windows?.length)return n
 const p=meal&&!n.point?suggestions(i,'Еда',day,Math.max(690,start),end,x.duration,near)[0]:lookup(i,x.note)
 if(!p)return n
 const windows=n.windows??weekly(p.hours,day)
 const note=meal?[(x.flexMeal?'Кафе · ':'Обед · ')+p.name,p.address].filter(Boolean).join(', '):x.note
 return {...n,point:n.point||p.point,windows,x:{...x,note,poi:p.id,photoFile:p.file,osmHours:!n.windows&&!!windows,offlinePlace:!n.point}}
}
export function quality(d){
 const legs=d.program.slice(1),wanted=d.requested||[]
 return {requested:wanted.length,covered:wanted.filter(t=>!d.missing?.includes(t)).length,legs:legs.length,calculated:legs.filter(x=>Number.isFinite(x.walkMinutes)).length,osm:legs.filter(x=>x.localWalk).length,catalog:d.program.filter(x=>x.offlinePlace).length}
}
const categories={cafe:'кафе еда',restaurant:'ресторан еда',fast_food:'быстрое питание еда',park:'парк природа',theatre:'театр',museum:'музей',viewpoint:'смотровая площадка',attraction:'достопримечательность',gallery:'галерея',water:'водоём природа',place_of_worship:'храм',historic:'история',arts_centre:'культура'}
export function searchCatalog(city,query,day,max=20){
 const q=norm(query)
 return (places[city]||[]).filter(x=>[x.name,x.address||'',categories[x.kind]].some(v=>norm(v).includes(q)))
 .map(x=>({...x,windows:weekly(x.hours,day)}))
 .sort((a,b)=>Number(norm(b.name)===q)-Number(norm(a.name)===q)||Number(!!b.windows?.length)-Number(!!a.windows?.length)||a.dist-b.dist).slice(0,max)
}
