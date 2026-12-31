import {exhibition} from './regional.mjs'
import {groupTools,groupWindow,alternatives} from './group-tools.mjs'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
export const tags=['История','Природа','Музеи','Еда','Фото','Театр','События']
export const atlas=[
['Сергиев Посад','Троице-Сергиева лавра','Келарский пруд','Музей советского детства','Блинная гора'],
['Коломна','Коломенский кремль','Парк Мира','Музей коломенской пастилы','Пятницкие ворота'],
['Тверь','Трёхсвятская улица','Городской сад','Тверской императорский дворец','Набережная Степана Разина'],
['Дубна','Улица Жолио-Кюри','Набережная Менделеева','Музей истории науки и техники ОИЯИ','Памятник Высоцкому'],
['Александров','Александровская слобода','Городской парк','Музей сестёр Цветаевых','Набережная Серой'],
['Владимир','Золотые ворота','Патриарший сад','Музей хрусталя','Смотровая площадка у Успенского собора'],
['Волоколамск','Волоколамский кремль','Городской парк','Волоколамский историко-археологический музей','Воскресенский собор'],
['Дмитров','Земляной вал кремля','Парк «Берёзовая роща»','Музей-заповедник «Дмитровский кремль»','Кропоткинская улица'],
['Звенигород','Городок','Москворецкая набережная','Музей русского десерта','Успенский собор на Городке'],
['Истра','Новоиерусалимский монастырь','Гефсиманский сад','Музей «Новый Иерусалим»','Берег Истры'],
['Калуга','Каменный мост','Парк Циолковского','Музей истории космонавтики','Улица Кирова'],
['Кимры','Улица Кирова','Набережная Волги','Кимрский краеведческий музей','Дом Лужиных'],
['Клин','Торговые ряды','Парк «Сестрорецкий»','Музей-заповедник П. И. Чайковского','Фонтан «Девочка-грибница»'],
['Можайск','Можайский кремль','Парк «Ривьера»','Можайский историко-краеведческий музей','Никольский собор'],
['Серпухов','Соборная гора','Парк Олега Степанова','Серпуховский историко-художественный музей','Высоцкий монастырь'],
['Тула','Тульский кремль','Белоусовский парк','Тульский музей оружия','Казанская набережная'],
['Яхрома','Троицкий собор','Берег канала имени Москвы','Мемориал «Перемиловская высота»','Мост через канал'],
['Солнечногорск','Путевой дворец','Озеро Сенеж','Музейно-выставочный центр «Путевой дворец»','Набережная Сенежа']
]
export function build({city,day,start,end,people,ideas,events=[]}){
 const fixed=ideas.filter(x=>x.city===city).map(x=>({...x,manual:true}))
 const used=new Set(fixed.some(x=>/обед|кафе|ресторан|перекус|поесть/i.test(x.note))?[3]:[]),result=[],covered=new Set()
 const space=(a,d)=>a>=start&&a+d<=end&&fixed.concat(result).every(x=>a+d+15<=x.at||x.at+x.duration+15<=a)
 const score=i=>people.reduce((v,p,k)=>v+(p.interests?.includes(i)?covered.has(k)?1:5:0),0)
 function add(i,at,duration,note,link){
 result.push({city,at,duration,note,link,tag:tags[i]});used.add(i)
 people.forEach((p,k)=>{if(p.interests?.includes(i))covered.add(k)})
 }
 const event=events.find(x=>x.length&&space(x.at,x.length)&&(score(6)||!x.source||/театр|спектакл/i.test([x.venue,x.category].join(' '))))
 if((score(5)||score(6))&&event&&!fixed.some(x=>x.note.includes(event.title)))add(score(6)?6:5,event.at,event.length,event.title,event.url)
 const exhibit=score(6)&&!used.has(6)&&exhibition(city,day)
 if(exhibit&&!fixed.some(x=>x.note===exhibit.note)){
 const [a,b]=exhibit.windows[0]
 for(let at=Math.max(start,a);at+exhibit.duration<=Math.min(end,b);at+=5){
 if(!space(at,exhibit.duration))continue
 result.push({...exhibit,at})
 if(city===11||city===17)used.add(2)

 break
 }
 }
 for(let t=Math.ceil(start/5)*5;t<end&&result.length<6;t+=5){
 const options=[0,1,2,3,4].filter(i=>!used.has(i)&&!(city===16&&i===2)&&(i!==3||t>=690&&t<=900)&&(i!==2||t>=600&&t<=960))
 .map(i=>({i,d:(event&&result.some(x=>x.link)?[35,30,60,45,25]:[45,45,75,45,25])[i],priority:score(i)+(event&&i===2&&score(i)?2:0)+(i===3&&t>=750?3:0)}))
 .filter(x=>space(t,x.d)&&!fixed.some(f=>f.note===atlas[city][[1,2,3,0,4][x.i]]))
 .sort((a,b)=>b.priority-a.priority)
 if(!options.length)continue
 const {i,d}=options[0]
 add(i,t,d,i===3?'Обед в центре':city===17&&i===0&&result.some(x=>x.info)?'История Путевого дворца · осмотр фасада':atlas[city][[1,2,3,0,4][i]])
 t+=d+10
 }
 return result.sort((a,b)=>a.at-b.at)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for await(const line of createInterface({input:process.stdin})){
 const {id,method,params}=JSON.parse(line)
 if(id===undefined)continue
 let result
 if(method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'staya-guide',version:'1.0'}}
 else if(method==='tools/list')result={tools:[...groupTools,{name:'build_day',description:'Заполнить свободные интервалы группы',inputSchema:{type:'object',properties:{city:{type:'integer'},start:{type:'integer'},end:{type:'integer'},people:{type:'array'},ideas:{type:'array'},events:{type:'array'}},required:['city','start','end','people','ideas']}}]}
 else if(method==='tools/call'&&groupTools.some(t=>t.name===params?.name)){
 try{
 const run=params.name==='group_window'?groupWindow:alternatives
 result={content:[{type:'text',text:JSON.stringify(run(params.arguments))}]}
 }catch{result={isError:true,content:[{type:'text',text:'Проверьте параметры группы и афиши'}]}}
 }
 else if(method==='tools/call'&&params.name==='build_day')result={content:[{type:'text',text:JSON.stringify(build(params.arguments))}]}
 else{console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32601,message:'Unknown method'}}));continue}
 console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
 }
}
