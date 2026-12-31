import {rankOffers} from './replace.mjs'
import {atlas,tags} from './guide.mjs'
import {schedule} from './schedule.mjs'

const clock=t=>[Math.floor(t/60)%24,t%60].map(n=>String(n).padStart(2,'0')).join(':')
export function expenses(input={}){
 const result={}
 for(const k of ['train','meal','museum','event','other','cap']){
  const n=input?.[k]
  if(n==null)continue
  if(!Number.isInteger(n)||n<0||n>1000000)throw Error('Укажи сумму от 0 до 1 000 000 ₽.')
  result[k]=n
 }
 return result
}
export function spendingLimit(q){
 const m=q.match(/(?:бюджет(?:ом)?(?: до)?|до|лимит)\s*(\d{1,3}(?:[ \u00a0]\d{3})|\d{1,6})\s*(тыс\.?|[кk])?\s*(?:₽|руб)/i)
 if(!m||/на (?:всех|группу|компанию)/i.test(q))return
 const n=Number(m[1].replace(/\s/g,''))*(m[2]?1000:1)
 if(n>0&&n<=1000000)return n
}
export function conflict({start,end,low,high}){
 if(low>high)return 'Минимум прогулки больше максимума на '+(low-high)+' мин. Уменьшите минимум до '+Math.floor(high/60)+' ч '+high%60+' мин или поднимите максимум.'
 const need=low+60
 return 'Доступно '+Math.max(0,end-start)+' мин. Не хватает хотя бы '+(need-end+start)+' мин ещё до учёта поездов. '+(start+need<1440?'Попробуйте вернуться позже '+clock(start+need)+'. ':'')+'Можно выбрать другую дату в разделе «Друзья».'
}

export function changeRequest(text){
 const delay=text.match(/(\d{1,3})\s*(мин|час|ч(?:\s|$))/i)
 const late=/опозд|опазд|задерж|позже на|отста[ёе]м|сдвинь|сдвинуть/i.test(text)
 const rain=/дожд|ливень|непогод|под крыш|без улиц/i.test(text)&&!/без дожд|дождя нет/i.test(text)
 const sold=/билетов нет|нет билет|билет\S* (?:законч|раскуп|продан)|мест не хват|нет мест|сеанс отмен/i.test(text)
 const food=/поесть|голод|перекус|обед|кафе/i.test(text)
 if(!(late||rain||sold||/устал|перестро|перепланир/i.test(text)))return null
 const minutes=late?(delay?Number(delay[1])*(delay[2]==='мин'?1:60):/полчас/.test(text)?30:null):0
 return {minutes,rain,sold,food,rest:/устал|отдохн/i.test(text)}
}
const available=(e,n)=>(!e.tiers?.length||e.tiers.some(t=>t.min<=n&&n<=t.max))&&e.at!=null&&e.length>0&&(e.offer||e.available===true)&&e.available!==false&&(!Number.isInteger(e.remaining)||e.remaining>=n)
const outdoor=x=>['Фото','Природа','История'].includes(x.tag)
const unavailable=(x,feed,n)=>x.link&&feed.some(e=>e.url===x.link&&(e.available===false||Number.isInteger(e.remaining)&&e.remaining<n))

export async function rebuild({previous,change,now,fromAt,data,feed,people,ideas,center,low,high,end,arrange=schedule}){
 const {city,day,route,program}=previous
 if(change.minutes==null||change.minutes>360)throw Error('На сколько минут задержались? Напиши, например, «Опаздываем на 20 минут».')
 const start=route.out[1]+30
 const pivot=Math.max(start,now,fromAt??0,previous.adjustment?.resume??0)
 const done=program.filter(x=>x.at<pivot)
 const fixed=ideas.filter(x=>x.city===city)
 const future=fixed.filter(x=>x.at>=pivot)
 const resume=Math.max(pivot,...done.concat(fixed.filter(x=>x.at<pivot)).map(x=>x.at+x.duration))+change.minutes
 if(resume>=1320)throw Error('На первый день уже не осталось времени. Проверь обратный поезд.')
 const upcoming=program.filter(x=>x.at>=pivot)
 const ticket=future.concat(upcoming).filter(x=>x.link).sort((a,b)=>a.at-b.at)[0]
 if(change.sold&&!ticket)throw Error('В оставшейся программе нет сеанса со ссылкой. Выбери другой в афише.')
 const blocked=x=>unavailable(x,feed,people.length)||change.sold&&ticket===x
 const removed=future.filter(blocked)
 const locked=future.filter(x=>!blocked(x))
 if(locked.some(x=>x.at<resume))throw Error('Задержка затрагивает встречу «'+locked.find(x=>x.at<resume).note+'». Измени время в «Идеях» или сократи задержку.')
 const keep=upcoming.filter(x=>!blocked(x)&&(!x.link||x.at>=resume)&&(!change.rain||!outdoor(x)))
 for(let i=0;i<keep.length;i++)if(keep[i].tag==='Еда')keep[i]={...keep[i],flexMeal:true}
 const used=done.concat(keep,fixed)
 const row=atlas[city]
 const add=(note,tag,duration)=>{if(!used.some(x=>x.note===note||x.tag===tag))keep.push({city,note,tag,duration,at:resume})}
 if(change.food||change.rest){
  if(!keep.some(x=>x.tag==='Еда')&&!locked.some(x=>/обед|кафе/i.test(x.note)))keep.unshift({city,note:'Кафе в центре',flexMeal:true,tag:'Еда',at:resume,duration:45})
 }
 if(change.rain&&city!==16)add(row[3],'Музеи',60)
 const replace=removed.length||upcoming.some(blocked)
 const choices=feed.filter(e=>!(change.sold&&ticket?.link===e.url)&&available(e,people.length)&&e.at>=resume&&!used.some(x=>x.link===e.url)&&!locked.some(x=>x.at<e.at+e.length+15&&e.at<x.at+x.duration+15))
 rankOffers(choices,removed.concat(upcoming.filter(blocked)),people)
 if(replace||change.rain){
  const alt=choices.find(e=>e.at+e.length<=route.main[0]-30&&(!change.rain||/театр|музей|кинозал/i.test(e.venue||'')))
  if(alt)keep.push({city,tag:'События',note:alt.title,at:alt.at,duration:alt.length,link:alt.url})
  else if(!change.rain)add(row[1],'История',40)
 }
 const feasible=data.back.filter(b=>b[1]<=end&&b[0]>=resume+30&&b[0]-start-30>=low&&b[0]-start-30<=high&&locked.every(x=>x.at+x.duration<=b[0]-30))
 if(!feasible.length)throw Error('После задержки не нашли обратный поезд в общее время. Проверь время возврата и расписание.')
 const preference=change.food||change.rest?'Еда':change.rain?'Музеи':null
 const priority=keep.find(x=>x.tag===preference)?.note
 const original=feasible.find(b=>b[0]===route.main[0]&&b[2]===route.main[2])
 const candidates=[...new Set([original,feasible.find(b=>b[0]>route.main[0]),feasible.at(-1)])].filter(Boolean)
 const coverage=stops=>people.filter(p=>p.interests?.some(t=>stops.some(x=>x.tag===tags[t]))).length
 const goal=coverage(done.concat(keep))
 let best
 for(const main of candidates){
  const slots=keep.filter(x=>!x.link||x.at+x.duration<=main[0]-30)
  const shifted={...route,out:[route.out[0],resume-30,route.out[2]],main}
  let next
  for(const trial of [slots,slots.filter(x=>!x.link)]){
   try{next=await arrange(trial,locked,shifted,city,day,center,priority);break}
   catch(e){if(!e.message.includes('фиксированными'))throw e}
  }
  if(!next||!next.length&&!locked.length&&(!done.length||change.food||change.rain||change.sold))continue
  const hit=!preference||next.some(x=>x.tag===preference)
  const satisfied=coverage(done.concat(next))
  const score=Number(hit)*1000+Number(next.length>0)*500+satisfied*30+Number(main===original)*10+next.length
  if(!best||score>best.score)best={next,main,score}
  if(hit&&next.length&&satisfied>=goal)break
 }
 if(!best)throw Error('Не нашла подходящей замены до обратной электрички. Сохранила прежний план.')
 const {next,main}=best
 if(change.food&&!next.some(x=>x.tag==='Еда')&&!locked.some(x=>/кафе|обед/i.test(x.note)))throw Error('Не удалось добавить кафе до обратного поезда. Попробуйте расширить время возврата.')
 if(!replace&&!change.rain&&!change.minutes&&!change.rest&&!changedTimes(upcoming,next,main,route.main))throw Error('Подходящей замены пока нет. Уточни, что меняется.')
 const alt=feasible.find(x=>x[0]>=main[0]+15&&x[2]!==main[2])||null
 const sameStop=(a,b)=>a.note===b.note||a.tag==='Еда'&&b.tag==='Еда'&&a.note.replace(/^(Обед|Кафе) · /,'')===b.note.replace(/^(Обед|Кафе) · /,'')
 const dropped=removed.concat(upcoming.filter(x=>!next.some(y=>sameStop(x,y)))).map(x=>x.note)
 const changed=next.filter(y=>!upcoming.some(x=>sameStop(x,y)&&x.at===y.at)).map(x=>clock(x.at)+' '+x.note)
 const adjustment={resume,dropped,changed,was:route.main[1],minutes:change.minutes,rain:change.rain,replace:!!replace,
 foodMissing:change.food&&!next.some(x=>x.tag==='Еда'),manual:removed.map(x=>x.note)}
 return {route:{...route,main,alt,url:data.backUrl,stay:main[0]-start-30},program:done.concat(next),adjustment,
 ideas:ideas.filter(x=>!removed.includes(x))}
}

function changedTimes(a,b,x,y){return x[0]!==y[0]||a.length!==b.length||a.some((v,i)=>v.at!==b[i].at||v.note!==b[i].note)}
