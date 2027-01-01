import {localStop} from './catalog.mjs'
import {fillWalk,offlinePoint} from './offline-walk.mjs'
import {matrix,locate,businesses,railway} from './travel.mjs'
import {atlas,tags} from './guide.mjs'
const mins=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):t==='24:00'?1440:NaN
export function hours(schedule,day){
 if(!schedule)return null
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
 if(!days.some(d=>schedule[d]?.working_hours))return null
 const list=schedule[days[new Date(day).getUTCDay()]]?.working_hours||[]
 return list.map(h=>[mins(h.from),mins(h.to)]).filter(a=>a.every(Number.isFinite)).map(([a,b])=>[a,b<=a?1440:b])
}
async function stop(x,row,center,day){
 if(x.note==='История Путевого дворца · осмотр фасада'&&row[0]==='Солнечногорск')return {x,point:[36.979773,56.186969]}
 if(x.link?.startsWith('https://quicktickets.ru/kaluga-teatr-kukol/')&&/крошка енот/i.test(x.note))return {x,point:[36.25837,54.513925]}
 if(x.chosen)return {x,point:x.point,windows:x.windows}
 const food=x.tag==='Еда',theatre=x.link?.startsWith('https://quicktickets.ru/tver-teatr-dramy/')
 const title=theatre?'Тверской академический театр драмы':x.note
 if(row[0]==='Клин'&&title===row[3]&&new Date(day).getUTCDay()===3){
 // https://klin-museum.ru/контакты/ — бронь по телефону обязательна.
 const windows=[[540,1020]],point=[36.725981,56.3296953]
 return {x:{...x,note:'Клинский краеведческий музей · нужна предварительная запись',chosen:true,replaced:title,windows,point},point,windows,source:'музея'}
 }
 if(!row.includes(title)&&!theatre&&!food)return {x}
 // https://ok.ru/tverskayakartinnayagalereya/topic/157860585924833
 if(row[0]==='Тверь'&&title===row[3]&&day.startsWith('2027-01-')){
 const d=Number(day.slice(-2))
 if([11,12,13,14,15,16,17,18,19,20,21].includes(d))return {x,windows:[]}
 if([2,3,4,5,7,8,9,10].includes(d))return {x:{...x,holiday:true},windows:[[660,1080]],point:await locate(row[0]+', '+title,center)}
 }
 if(food||x.tag==='Музеи'||theatre||/монастырь|лавра|собор/i.test(title)){
 const list=await businesses(food?'кафе':title,center)||[]
 const norm=s=>s.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/g)||[]
 const choices=list.filter(v=>food||norm(title==='Музей коломенской пастилы'?'Коломенская пастила музей':title).every(w=>norm(v.name).includes(w)))
 const v=choices.find(v=>hours(v.schedule,day)?.some(([a,b])=>Math.max(a,food?690:0)+x.duration<=b))||choices[0]
 if(v){
 const windows=hours(v.schedule,day)
 return {x:food?{...x,note:(x.flexMeal?'Кафе · ':'Обед · ')+v.name+(v.address_name?', '+v.address_name:'')}:x,windows:theatre?null:windows,point:[v.point.lon,v.point.lat]}
 }
 }
 return {x,point:food?null:await locate(row[0]+', '+title,center)}
}
export function arrange(nodes,dist,start,end,priority,station,climate,people=[]){
 let best=-Infinity,answer=[]
 const fixed=nodes.filter(n=>n.fixed).sort((a,b)=>a.x.at-b.x.at)
 const free=nodes.filter(n=>!n.fixed).slice(0,6)
 function visit(left,j,prev,t,score,path){
 const back=dist?.[prev?.index]?.[station]
 const backWalk=Number.isFinite(back)?Math.ceil(back/60):null
 // Prefer covering each friend once before adding another stop for the same person.
 let reach=0
 if(people.length>1&&j===fixed.length){
  for(const p of people)if(path.some(n=>p.interests?.includes(tags.indexOf(n.value.tag))))reach++
 }
 const total=score-(backWalk??0)+reach*50000
 if(j===fixed.length&&total>best&&(!path.length||t<=end+30-Math.max(30,(backWalk??0)+10))){
 best=total;answer=path.slice()
 if(path.length&&backWalk!==null){
 const last=answer.at(-1)
 answer[answer.length-1]={...last,value:{...last.value,backWalk}}
 }
 }
 for(const n of [...left,...(fixed[j]?[fixed[j]]:[])]){
 const x=n.x,seconds=prev?dist?.[prev.index]?.[n.index]:null
 const walk=Number.isFinite(seconds)?Math.ceil(seconds/60):null
 const earliest=!path.length?start+Math.max(0,(walk??0)+5-30):t+(walk===null?15:walk+5)
 let at=n.fixed?x.at:Math.max(earliest,x.tag==='Еда'?690:x.tag==='Музеи'&&!n.windows?600:0)
 if(at<earliest||!n.manual&&at+x.duration>end)continue
 let slot
 if(climate&&!n.fixed&&climate.outside(x)){
  for(const s of climate.wet)if(at<s.to&&at+x.duration>s.from)at=s.to
 }
 if(n.windows){
 slot=n.windows.find(([a,b])=>Math.max(a,at)+x.duration<=b&&(at>=a||!n.fixed))
 if(!slot)continue
 at=Math.max(at,slot[0])
 }
 if(!n.fixed&&(at+x.duration>end||x.tag==='Еда'&&!x.flexMeal&&at>900||x.tag==='Музеи'&&!n.windows&&at>960))continue
 if(!n.fixed&&fixed[j]&&at+x.duration>fixed[j].x.at)continue
 if(climate&&!n.fixed&&climate.outside(x)&&climate.wet.some(s=>at<s.to&&at+x.duration>s.from))continue
 if(climate&&!n.manual&&path.filter(m=>!m.manual).length>=climate.initial)continue
 const value={...x,localWalk:!!dist?.local?.has(prev?.index+","+n.index),point:n.point,backWalk:undefined,at,slot,walkMinutes:walk,estimated:path.length>0&&walk===null}
 visit(left.filter(m=>m!==n),j+Number(!!n.fixed),n,at+x.duration,score+(n.manual?0:n.extra?650:1000)+(x.note===priority?50000*(people.length+1):0)+(x.wanted&&!n.manual?6000:0)+(slot?40:0)-(walk??(prev?20:0))-Math.abs(at-x.at)/100,[...path,{value,manual:n.manual}])
 }
 }
 visit(free,0,station==null?null:{index:station},start,0,[])
 if(best===-Infinity){
 const manual=fixed.filter(n=>n.manual)
 const msg=manual.length?'Не удаётся совместить переходы между фиксированными планами и поездами. Проверьте время: '+manual.map(n=>n.x.note).join(', ')+'.':'Сеанс не укладывается между поездами с учётом дороги.'
 throw Object.assign(Error(msg),{code:'FIXED_CONFLICT'})
 }
 return answer.filter(n=>!n.manual).map(n=>n.value)
}
export function substitute(n,places,day,start,end,used){
 const {x}=n
 const museum=x.tag==='Музеи'
 const options=[]
 for(const v of places){
 if(!v.point||used.has(v.name)||museum&&!/музе|галере|выставоч/i.test(v.name))continue
 if(/чайковск/i.test(x.note)&&/чайковск/i.test(v.name))continue
 const windows=hours(v.schedule,day)
 if(!windows?.some(([a,b])=>Math.max(a,start,museum?0:690)+x.duration<=Math.min(b,end)))continue
 const note=[v.name,v.address_name].filter(Boolean).join(', ')
 options.push({x:{...x,note,replaced:x.note,chosen:true,windows,point:[v.point.lon,v.point.lat]},windows,point:[v.point.lon,v.point.lat],source:'2ГИС',fixed:false})
 }
 return options[0]
}
export async function schedule(program,ideas,route,city,day,center,priority,climate,people=[]){
 const row=atlas[city]
 const rail=railway(row[0],center)
 const nodes=await Promise.all(program.map(async (x,i)=>({extra:climate&&i>=climate.initial,...await stop(x,row,center,day),fixed:!!x.link})))
 const fixedNodes=await Promise.all(ideas.filter(x=>x.city===city).map(async x=>{
 const point=x.chosen?x.point:row.slice(1).includes(x.note)?await locate(row[0]+', '+x.note,center):null
 return {x,point,windows:x.windows,manual:true,fixed:true}
 }))
 nodes.push(...fixedNodes)
 const centroid=nodes.filter(n=>n.point&&n.x.tag!=='Еда').map(n=>n.point)
 const near=centroid.length?[0,1].map(k=>centroid.reduce((a,p)=>a+p[k],0)/centroid.length):null
 for(let i=0;i<nodes.length;i++)nodes[i]=localStop(nodes[i],city,day,route.out[1]+30,route.main[0]-30,near)
 const used=new Set(nodes.map(n=>n.x.note))
 const start=route.out[1]+30,end=Math.min(1320,route.main[0]-30)
 for(const [i,n] of nodes.entries()){
 const {x,windows}=n
 if(n.fixed||!windows||!['Музеи','Еда'].includes(x.tag)||windows.some(([a,b])=>Math.max(a,start)+x.duration<=Math.min(b,end)))continue
 const places=await businesses(x.tag==='Музеи'?'музей':'кафе',center).catch(()=>[])
 const alt=substitute(n,places||[],day,start,end,used)
 if(!alt&&x.tag==='Еда'&&!x.chosen){
  const option=localStop({...n,x:{...x,note:'Обед в центре'},windows:null,point:null},city,day,start,end,near)
  if(option.point&&option.windows?.length)nodes[i]={...option,x:{...option.x,replaced:x.note}}
 }
 if(alt){nodes[i]={...n,...alt};used.add(alt.x.note)}
 }
 const points=[]
 for(const n of nodes){
 if(!n.point&&!n.manual&&!n.x.chosen)n.point=offlinePoint(city,n.x.note)
 if(n.point)n.index=points.push(n.point)-1
 }
 const base=await rail,station=base?points.push(base)-1:null
 const dist=fillWalk(city,points,await matrix(points))
 const ordered=arrange(nodes,dist,route.out[1]+30,Math.min(1320,route.main[0]-30),priority,station,climate,people)
 Object.defineProperty(ordered,'checks',{value:nodes.filter(n=>!n.manual).map(({x,windows,source})=>({tag:x.tag,note:x.note,duration:x.duration,windows,source:source||(city===2&&x.note===row[3]&&day.startsWith('2027-01-')?'музея':undefined)}))})
 return ordered
}
