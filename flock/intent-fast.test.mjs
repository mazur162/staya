import assert from 'node:assert/strict'
import {simpleIntent,failureKind} from './intent-fast.mjs'
const parse=q=>simpleIntent(q,{city:0,today:'2026-12-31',from:'08:00',to:'21:00'},[])
assert.equal(parse('Тверь, музеи и обед').patch.city,2)
assert.deepEqual(parse('Сергиев Посад, прогулка и кафе').ids,[1,3])
assert.equal(parse('Подбери город у воды').explicit,false)
assert.equal(parse('Тверь, выезд в 18:00, вернуться до 19:00').patch.from,'18:00')
assert.equal(parse('Тверь, завтра без музеев'),null)
assert.equal(simpleIntent('Тверь',{},['завтра']),null)
assert.equal(failureKind('Не хватает общего времени.'),'constraints')
assert.equal(failureKind('Туту не вернул расписание.'),'timetable')
