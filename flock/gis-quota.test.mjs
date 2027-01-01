import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
test('2ГИС · поиск повторно используется, разные города изолированы, при сбое ORS нет платной матрицы',async()=>{
 const old=global.fetch
 process.env.GIS_KEY='fixture'
 process.env.ORS_KEY='fixture'
 const db=new DatabaseSync(':memory:')
 const g=await import('./travel.mjs?test-economy')
 g.measureGis(db)
 const calls=[]
 global.fetch=async(url,req)=>{
  if(!url.includes('2gis'))throw Error('ORS offline')
  const {name,arguments:q}=JSON.parse(req.body).params
  calls.push(name)
  if(q.query==='лимит')return new Response('',{status:429})
  return Response.json({result:{structuredContent:{items:[{name:'Музей',coordinates:{lat:q.latitude,lon:q.longitude},extra_fields:{schedule:{}}}]}}})
 }
 try{
  const c=[55,37]
  await Promise.all([g.findPlaces(' МУЗЕЙ ',c),g.businesses('музей',c),g.findPlaces('музей',c)])
  assert.equal(calls.length,1)
  await g.findPlaces('музей',[56,37])
  await g.matrix([[37,55],[38,56],[39,56]])
  assert.deepEqual(calls,['search_places','search_places'])
  await assert.rejects(g.findPlaces('лимит',c))
  await assert.rejects(g.findPlaces('другое',c))
  assert.equal(calls.length,3)
  assert.equal(db.prepare("SELECT units FROM gis_usage WHERE kind='search_reused'").get().units,2)
 }finally{global.fetch=old;db.close()}
})
