import {test} from 'node:test'
import assert from 'node:assert/strict'
process.env.STAYA_GIS_PLACES='off'
process.env.GIS_KEY='test'
process.env.ORS_KEY='test'
const {atlas}=await import('./guide.mjs')
const {explore}=await import('./extras.mjs')
const {findPlaces,railway}=await import('./travel.mjs')
const {schedule}=await import('./schedule.mjs')
const {routeChoices,finishRoute}=await import('./volt-routes.mjs')
const day='2027-01-09'
test('При отключённом Places API есть кафе во всех городах и план после голосования без сети',async t=>{
 const calls=[]
 t.mock.method(global,'fetch',async url=>{calls.push(url);throw Error('offline')})
 const center=[55.1,38.76]
 for(const [city] of atlas){
  const result=await explore({kind:'cafe',city,center,day})
  assert.equal(result.source,'osm')
  assert.ok(result.items.length>=1,city)
  assert.ok(result.items.every(p=>p.name&&p.url.startsWith('https://yandex.ru/maps/?pt=')&&(!p.hours||p.hours.length)))
 }
 assert.equal(await railway('Коломна',center),null)
 await assert.rejects(findPlaces('музеи',center))
 assert.equal(calls.length,0)
 const people=[{from:510,to:1200,cities:[1],interests:[2]},{from:540,to:1180,cities:[2],interests:[3]}]
 const deps={rail:async()=>({out:[[580,670,'1',260]],back:[[1050,1140,'2',300]]}),forecast:async()=>null,now:()=>Date.parse('2027-01-08T05:00:00Z'),
 arrange:async({program,route,city})=>({program:await schedule(program,[],route,city,day,center)})}
 const options=await routeChoices({people,day},deps)
 assert.equal(options.length,3)
 for(const choice of options){
  const saved=await finishRoute(choice,deps)
  assert.ok(saved.program.length>0)
  assert.ok(saved.program.every(p=>p.at>=700&&p.at+p.duration<=1020))
 }
 assert.ok(!calls.some(url=>url.includes('2gis')))
})
test('Если есть время на музей и обед, не отправляем друзей домой сразу после музея',async()=>{
 const people=[{from:480,to:1260,interests:[2],cities:[1]},{from:480,to:1260,interests:[3],cities:[]}]
 const options=await routeChoices({people,day},{rail:async()=>({out:[[520,630,'1']],back:[[790,900,'2'],[1010,1120,'3']]}),forecast:async()=>null,now:()=>Date.parse('2027-01-08')})
 const first=options[0]
 assert.equal(first.route.main[0],1010)
 assert.ok(['Музеи','Еда'].every(label=>first.program.some(x=>x.tag===label&&x.wanted)))
})
