import assert from 'node:assert/strict'
import {weekly,lookup,quality,suggestions,searchCatalog} from './catalog.mjs'
const day='2027-01-09'
assert.deepEqual(weekly('Mo-Fr 09:00-18:00; Sa-Su 10:00-17:00',day),[[600,1020]])
assert.deepEqual(weekly('Mo-Fr 09:00-18:00',day),[])
assert.equal(weekly('by appointment',day),null)
assert.deepEqual(weekly('24/7',day),[[0,1440]])
for(let i=0;i<18;i++){
 for(const d of [day,'2027-01-27']){
 const meal=suggestions(i,'Еда',d,690,930,45)[0]
 assert.ok(meal?.point?.length===2)
 assert.ok(searchCatalog(i,meal.name,d).length)
 }
}
assert.equal(lookup(0,'несуществующая улица'),null)
assert.equal(quality({requested:['Еда','Фото'],missing:['Фото'],program:[{}, {walkMinutes:8,localWalk:true}]}).covered,1)
