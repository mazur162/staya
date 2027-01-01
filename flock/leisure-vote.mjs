import {suggestions} from './catalog.mjs'
import {agreement} from './participation.mjs'
export function choices(p){
 const items=[]
 for(const gap of p.gaps||[]){
  if(gap.extra&&p.city===16)items.push({id:'video',title:gap.extra.title,duration:20,tag:gap.tag,video:true})
  if(gap.local&&[2,15,16].includes(p.city))items.push({id:'local'+p.city,title:gap.local.title,duration:({2:90,15:75,16:45})[p.city],tag:gap.tag,conditional:true})
 }
 const meal=p.program.find(x=>x.tag==='Еда'&&!x.link&&!x.chosen)
 if(meal)for(const place of suggestions(p.city,'Еда',p.day,p.route.out[1]+30,p.route.main[0]-30,meal.duration,meal.point,6)){
  if(!place.windows?.length||p.program.some(x=>x.note.includes(place.name)||x.poi===place.id))continue
  items.push({id:'meal'+place.id,title:'Обед · '+place.name,duration:meal.duration,tag:'Еда',point:place.point,windows:place.windows,replace:meal.note})
  if(items.length>=3)break
 }
 // Do not promise an appointment when even the minimum visit time is unavailable.
 const protectedTime=p.program.filter(x=>x.link||p.requested?.includes(x.tag)).reduce((m,x)=>m+x.duration,0)
 const budget=Math.min(1320,p.route.main[0]-30)-p.route.out[1]-30-protectedTime
 const feasible=items.filter(o=>!o.conditional||o.duration<=budget)
 const scene=p.gaps?.some(g=>g.tag==='Театр')
 const candidates=p.program.map((x,i)=>({x,i})).filter(({x})=>['Природа','История','Фото'].includes(x.tag)&&x.duration>=25&&!x.link&&!x.info&&!x.chosen&&!x.manual&&!x.fixed)
 const anchor=candidates.find(({x})=>x.tag==='Природа')||candidates[0]
 if(anchor&&feasible.length<3){
  const {x,i}=anchor
  const modes=scene?[
   ['scene','Мини-сцена','Выберите двух героев, которые встретились здесь впервые. За минуту разыграйте их встречу. Третий участник придумывает финал, затем поменяйтесь ролями.'],
   ['sound','Звуковая открытка','Послушайте город минуту. Каждый выбирает один звук и придумывает для него реплику. Соберите реплики в короткую сцену.']
  ]:[
   ['photo','Фотоохота','Каждый снимает три детали места — узор, отражение и необычную тень. Соберите три разных кадра в одну историю.'],
   ['quiz','Найди деталь','Выберите по одной детали вокруг. Дайте остальным две подсказки и минуту на поиск. Смените ведущего.']
  ]
  for(const [id,title,task] of modes)feasible.push({id,title:title+' · '+x.note,task,duration:10,anchor:i,location:x.note,tag:x.tag})
 }
 return feasible
}
export function poll(room,me){
 const a=agreement(room)
 if(!a||room.pin.leisureResult)return
 const options=room.pin.leisureOptions
 if(!options?.length)return
 const votes=room.leisure?.version===a.version?room.leisure.votes:{}
 const responses=room.people.map(x=>votes[x.key]).filter(Boolean)
 return {version:a.version,mine:votes[me],total:room.people.length,answered:responses.length,blocked:room.leisure?.version===a.version&&room.leisure.blocked,
 options:[...options,{id:'keep',title:'Оставить текущий план'}].map(({id,title,duration,conditional,video,task})=>({id,title,duration,conditional,video,task,count:responses.filter(v=>v===id).length}))}
}
export async function vote(room,me,{version,choice},rebuild){
 const state=poll(room,me)
 if(!state||state.version!==version||!room.people.some(x=>x.key===me)||!state.options.some(x=>x.id===choice))throw Error('План изменился. Обнови поездку.')
 if(state.mine===choice)return []
 const events=[state.mine?'leisure_changed':'leisure_vote']
 const votes=room.leisure?.version===version?room.leisure.votes:{}
 votes[me]=choice
 room.leisure={votes,version}
 const old=room.pin
 old.version=version
 old.savedRevision=++room.revision
 if(!room.people.every(x=>votes[x.key]===choice))return events
 if(choice==='keep')return [...events,'leisure_keep']
 const option=old.leisureOptions.find(x=>x.id===choice)
 const program=await rebuild(old,option)
 events.push('leisure_consensus')
 if(!program){
  room.leisure.blocked=true
  return [...events,'leisure_blocked']
 }
 room.pin={...old,program,ai:null,weatherChange:null,leisureOptions:[],leisureResult:option,version:room.revision,stamp:Date.now()}
 delete room.answers
 delete room.leisure
 return [...events,'leisure_rebuilt',...(option.conditional?['leisure_conditional']:[]),...(option.task?['leisure_onsite']:[])]
}
export async function rebuildProgram(pin,option,people,plan){
 if(option.task){
  const original=pin.program[option.anchor]
  if(!original||original.note!==option.location||original.duration<option.duration+15||original.link||original.manual)return null
  const base={...original,duration:original.duration-option.duration,backWalk:undefined}
  const activity={at:base.at+base.duration,duration:option.duration,note:option.title,city:pin.city,tag:'Занятие вместе',point:original.point,backWalk:original.backWalk,samePlace:true,task:option.task}
  const result=pin.program.slice()
  result.splice(option.anchor,1,base,activity)
  return result
 }
 const fixed=pin.program.filter(x=>x.link)
 const wanted=new Set(pin.requested||[])
 const remaining=pin.program.filter(x=>x.note!==option.replace)
 const anchor=remaining.find(x=>x.point&&!x.link)
 const title=option.conditional?'Резерв времени · '+option.title:option.title
 const add={note:title,city:pin.city,tag:option.replace?'Еда':'Альтернатива',chosen:true,point:option.point||(option.video?anchor?.point:null),at:pin.route.out[1]+30,duration:option.duration,windows:option.windows,wanted:true}
 const stops=remaining.map(x=>({...x,chosen:true,windows:x.slot?[x.slot]:x.windows,wanted:wanted.has(x.tag)||x.wanted}))
 const program=await plan([add,...stops],title,people)
 if(!program.some(x=>x.note===title)||fixed.some(x=>!program.some(y=>x.link===y.link&&x.at===y.at)))return null
 if(pin.program.some(x=>wanted.has(x.tag)&&!program.some(y=>y.tag===x.tag)))return null
 return program
}
