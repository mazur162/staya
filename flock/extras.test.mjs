import assert from 'node:assert/strict'
import {unpack,lodging,sights} from './extras.mjs'
const data={items:[{city:'Тула',name:'Центр',url:'https://marshrut.me/objects/id-1'}]}
const sse='data: {"method":"notifications/message"}\n\ndata: '+JSON.stringify({id:1,result:{structuredContent:data}})
assert.deepEqual(unpack(sse),data)
assert.deepEqual(unpack(JSON.stringify({id:1,result:{content:[{text:JSON.stringify(data)}]}})),data)
assert.throws(()=>unpack('{"id":1,"result":{"isError":true}}'))
assert.equal(lodging(data.items,'Тверь').length,0)
assert.equal(lodging([...data.items,{...data.items[0],url:'javascript:alert(1)'}],'Тула').length,1)
const sight={pageid:213,title:'Музей',distance_meters:47}
assert.equal(sights([sight,{...sight,title:'Неизвестная улица'},{...sight,distance_meters:4000}]).length,1)
