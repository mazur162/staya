import {readFileSync} from 'node:fs'
const load=name=>JSON.parse(readFileSync(new URL('./poi/'+name+'.json',import.meta.url)))
const places=load('places'),streets=load('streets')
const {credits,extra}=load('credits')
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
// Alternate OSM names are scoped to one city. Photon results are prechecked,
 // never requested from the public geocoder while a group is planning.
const alternate={
 2:['Тверской императорский дворец','Тверской императорский путевой дворец'],
 3:['Памятник Высоцкому','В. С. Высоцкому'],
 5:['Музей хрусталя','Музей хрусталя и лаковой миниатюры'],
 7:['Музей-заповедник «Дмитровский кремль»','Дмитровский кремль'],
 9:['Музей «Новый Иерусалим»','Музейно-выставочный комплекс «Новый Иерусалим»'],
 11:['Дом Лужиных','Дом врача Николая Лужина «Теремок»'],
 12:['Парк «Сестрорецкий»','Сестрорецкий парк'],
 13:['Парк «Ривьера»','Можайская Ривьера'],
 14:['Парк Олега Степанова','Парк им. О. Степанова'],
 15:['Белоусовский парк','Центральный парк культуры и отдыха им. П. П. Белоусова'],
 17:['Музейно-выставочный центр «Путевой дворец»','Путевой дворец']
}
// For extended sights use walkable access points, not the centre of a lake.
const anchors={
 9:{'Новоиерусалимский монастырь':[36.8455063,55.9217236],'Берег Истры':[36.8427266,55.9178472]},
 17:{'Озеро Сенеж':[36.9867535,56.1923814],'Набережная Сенежа':[36.9821425,56.1916882]},
 0:{'Музей советского детства':[38.1384,56.3122],'Троице-Сергиева лавра':[38.1301761,56.310723]},
 4:{'Набережная Серой':[38.729156,56.3887674],'Городской парк':[38.733221,56.396108]},
 5:{'Смотровая площадка у Успенского собора':[40.402682,56.126477],'Патриарший сад':[40.4011886,56.1248403]},
 6:{'Волоколамский кремль':[35.9576701,56.0374539],'Воскресенский собор':[35.9577949,56.038017]},
 7:{'Земляной вал кремля':[37.5207918,56.3434678],'Парк «Берёзовая роща»':[37.5143415,56.3330448]},
 8:{'Городок':[36.8420893,55.733637],'Москворецкая набережная':[36.8510436,55.728649],'Успенский собор на Городке':[36.8402286,55.7331062]},
 10:{'Каменный мост':[36.2472469,54.5097939]},
 12:{'Торговые ряды':[36.7331688,56.3345882],"Фонтан «Девочка-грибница»":[36.732722,56.3344641]},
 13:{'Никольский собор':[36.01088,55.509111],"Можайский историко-краеведческий музей":[36.0149253,55.5096101]},
 14:{"Соборная гора":[37.4027101,54.9166194]},
 15:{'Тульский музей оружия':[37.6163563,54.2040995],'Тульский кремль':[37.619855,54.195825],"Казанская набережная":[37.6207116,54.1964424]}
}
export function lookup(i,note){
 if(Array.isArray(anchors[i]?.[note]))return {name:note,point:anchors[i][note],file:extra[i+'|'+note]||places[i]?.find(p=>norm(p.name)===norm(note))?.file}
 if(alternate[i]?.[0]===note)note=alternate[i][1]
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
  return {...p,photo:credits[p.file],windows,score:distance+(windows?0:.018)+(p.kind==='fast_food'?.005:0)}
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
 return {...n,point:n.point||p.point,windows,x:{...x,note,poi:p.id,photoFile:p.file,photo:credits[p.file],osmHours:!n.windows&&!!windows,offlinePlace:!n.point}}
}
export function quality(d){
 const legs=d.program.slice(1),wanted=d.requested||[]
 return {requested:wanted.length,covered:wanted.filter(t=>!d.missing?.includes(t)).length,legs:legs.length,calculated:legs.filter(x=>Number.isFinite(x.walkMinutes)).length,osm:legs.filter(x=>x.localWalk).length,catalog:d.program.filter(x=>x.offlinePlace).length}
}
const categories={cafe:'кафе еда',restaurant:'ресторан еда',fast_food:'быстрое питание еда',park:'парк природа',theatre:'театр',museum:'музей',viewpoint:'смотровая площадка',attraction:'достопримечательность',gallery:'галерея',water:'водоём природа',place_of_worship:'храм',historic:'история',arts_centre:'культура'}
export function searchCatalog(city,query,day,max=20){
 const q=norm(query)
 return (places[city]||[]).filter(x=>[x.name,x.address||'',categories[x.kind]].some(v=>norm(v).includes(q)))
 .map(x=>({...x,photo:credits[x.file],windows:weekly(x.hours,day)}))
 .sort((a,b)=>Number(norm(b.name)===q)-Number(norm(a.name)===q)||Number(!!b.windows?.length)-Number(!!a.windows?.length)||a.dist-b.dist).slice(0,max)
}
