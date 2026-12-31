import assert from 'node:assert/strict'
import {changeRequest,expenses,spendingLimit,rebuild,conflict} from './copilot.mjs'
import {withReturn} from './window.mjs'
assert.equal(spendingLimit('до 2 400 ₽ на человека'),2400)
assert.equal(spendingLimit('до 2 400 ₽ на всех'),undefined)
assert.equal(changeRequest('Задержались на 40 минут и хотим поесть').minutes,40)
assert.equal(changeRequest('Задержались на 40 минут и хотим поесть').food,true)
assert.equal(changeRequest('Идёт дождь').rain,true)
assert.equal(changeRequest('Музей в Твери'),null)
assert.throws(()=>expenses({train:-3}))
assert.deepEqual(expenses({meal:0,extra:'x'}),{meal:0})
assert.equal(withReturn({}, {back:[[700,800,'t',319]]},1).back[0][3],319)
assert.match(conflict({start:600,end:650,low:60,high:200}),/70 мин/)
const route={out:[480,560,'1',400],main:[1000,1090,'2',300]}
const place=(note,at,tag,link)=>({note,tag,at,link,duration:45,city:0})
const previous={city:0,day:'2027-01-02',route,program:[place('Сквер',600,'Природа'),place('Лавра',700,'История'),place('Кино',860,'События','old')]}
const base={previous,now:0,fromAt:680,data:{back:[route.main,[1050,1135,'3',250]]},feed:[],people:[{},{}],ideas:[],low:150,high:540,end:1150,
 arrange:async (slots,fixed,r)=>slots.map((x,i)=>({...x,at:x.link?x.at:r.out[1]+30+i*60}))}
const delay=await rebuild({...base,change:changeRequest('Опаздываем на 40 минут')})
assert.equal(delay.program[0].at,600)
assert.equal(delay.program[1].at,720)
assert.equal(delay.route.main[1],1090)
assert.equal(previous.program[1].at,700)
const rainy=await rebuild({...base,change:changeRequest('Дождь')})
assert(!rainy.program.some(x=>x.note==='Лавра'))
assert(rainy.program.some(x=>x.tag==='Музеи'))
const sold=await rebuild({...base,change:changeRequest('Билетов нет'),feed:[
 {url:'few',title:'Мало',remaining:1,length:40,at:800,available:true},
 {url:'new',title:'Спектакль',remaining:3,length:50,at:840,available:true}]})
assert(!sold.program.some(x=>['old','few'].includes(x.link)))
assert(sold.program.some(x=>x.link==='new'))
await assert.rejects(rebuild({...base,ideas:[place('Встреча',700)],change:changeRequest('Опаздываем на 40 минут')}),/Встреча/)
await assert.rejects(rebuild({...base,end:1000,change:changeRequest('Опаздываем на 40 минут')}),/обратный поезд/)
console.log('OK · prices, group compromise, changed plans, fixed meetings, seats, deadline')
