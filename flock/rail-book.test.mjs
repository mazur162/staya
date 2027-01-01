import {book} from './rail-book.mjs'
import assert from 'node:assert/strict'
import {moscow} from '../engine.mjs'
const b=book(':memory:'),city='Клин',day=moscow(),stamp=Date.now()
const d={station:'Ленинградский',out:[[300,400,'1']],back:[[500,600,'2']]}
b.put(city,day,d,stamp)
assert.equal(b.get(city,day,stamp).provider,'offline')
assert(!b.get('Тверь',day))
assert(!b.get(city,'2027-02-02'))
assert(!b.get(city,day,stamp+43200000))
assert.throws(()=>b.put(city,day,{...d,provider:'yandex'}))
assert.throws(()=>b.put(city,day,{...d,back:[]}))
assert.deepEqual(b.get(city,day,stamp).back,d.back)
