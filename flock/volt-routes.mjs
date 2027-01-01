import {fit} from './window.mjs'
import {midnight} from './volt-advice.mjs'
import {build,atlas,tags} from './guide.mjs'
import {fail} from './volt-changes.mjs'
const favorites=[1,0,2,3,8,7,5,9,4,10,6,12,11,13,15,17,16,14]
export async function routeChoices({day,people},{rail,forecast,arrange,now}){
 const from=Math.max(...people.map(p=>p.from),Math.floor((now()-midnight(day))/60000)+1)
 const to=Math.min(...people.map(p=>p.to))
 if(to-from<180)fail('Не хватает общего времени. Измените часы или выберите другую дату.')
 const rank=i=>people.reduce((n,p)=>n+(p.cities.includes(i)?10:0)+(p.interests.includes(1)&&[3,8,2,9].includes(i)?2:0)+(p.interests.includes(2)&&[1,2,0,5].includes(i)?2:0),0)
 const cities=[...favorites].sort((a,b)=>rank(b)-rank(a))
 const options=[]
 async function one(city){
  const data=await rail(city,day,to)
  // Try a full day first. Keep shorter excursions available for narrow windows.
  let route
  for(const minutes of [300,210,150,90]){
   const pair=fit(data,from,to,minutes,720,[])
   if(pair.main){route={...pair,name:atlas[city][0]};break}
  }
  if(!route)return
  const weather=await forecast(city,day).catch(()=>null)
  const program=build({city,day,start:route.out[1]+30,end:Math.min(1320,route.main[0]-30),people,ideas:[]})
  for(const x of program)if(people.some(p=>p.interests.includes(tags.indexOf(x.tag))))x.wanted=true
  const pin={city,day,from,to,route,weather,program,snapshot:[],sessions:[],outUrl:data.outUrl}
  if(!program.length)return
  return pin
 }
 // Train selection and the first ballot run without spending a single 2GIS unit.
 for(let start=0;start<6&&options.length<3;start+=3){
  const batch=await Promise.all(cities.slice(start,start+3).map(i=>one(i).catch(()=>null)))
  options.push(...batch.filter(Boolean))
 }
 if(!options.length&&people.length===1)fail('Нет подходящей пары поездов. Выбери другой день или расширь время.')
 if(options.length<2&&people.length>1)fail('Для общего окна не нашёл две разные поездки с обратным поездом. Расширьте часы или смените дату.')
 return options.slice(0,3)
}
export async function finishRoute(d,{rail,forecast,arrange,now}){
 const {city,day,route,from,to}=d
 if(midnight(day)+route.out[0]*60000<=now())fail('Этот поезд уже ушёл. Соберите варианты заново.')
 const data=await rail(city,day,to)
 const same=(list,x)=>list.find(a=>a[0]===x[0]&&a[1]===x[1]&&a[2]===x[2])
 const out=same(data.out,route.out),main=same(data.back,route.main)
 if(!out||!main||out[0]<from||main[1]>to)fail('Расписание изменилось. Соберите варианты заново.')
 const weather=await forecast(city,day).catch(()=>d.weather)
 const current={...route,out,main,alt:route.alt?same(data.back,route.alt)||null:null}
 const result=await arrange({city,day,route:current,ideas:[],weather,program:d.program})
 if(!result.program?.length)fail('Не получилось согласовать остановки. Выберите другой маршрут.')
 return {...d,route:current,program:result.program,weather,weatherChange:result.weatherChange,
  outUrl:data.outUrl,stamp:now(),savedRevision:1,version:1}
}
