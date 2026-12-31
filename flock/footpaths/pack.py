import json,gzip,sys,os
for i in range(18):
 f=sys.argv[1]+'/'+str(i)+'.json'
 if not os.path.exists(f):continue
 try:data=json.load(open(f))
 except ValueError:continue
 if data.get('remark'):continue
 points=[];ids={};ways=[];pois={}
 for x in data['elements']:
  t=x.get('tags',{})
  if x['type']=='node' and 'name' in t and 'tourism' in t:
   pois.setdefault(t['name'],[]).append([x['lon'],x['lat']])
  if x['type']!='way' or not t.get('highway') or t.get('area')=='yes' or t.get('highway') in ('cycleway','bridleway') and t.get('foot') not in ('yes','designated','permissive'):continue
  if t.get('sidewalk')=='no' and t['highway'] in ('primary','secondary'):continue
  path=[]
  for key,p in zip(x['nodes'],x['geometry']):
   if key not in ids:
    ids[key]=len(points);points.append([p['lon'],p['lat']])
   path.append(ids[key])
  if t.get('oneway:foot')=='-1':path.reverse()
  ways.append([t.get('oneway:foot') in ('yes','1','-1'),path])
 if len(points)<100:continue
 with gzip.open('footpaths/'+str(i)+'.gz','wt') as out:json.dump([points,ways,pois,data['osm3s']['timestamp_osm_base']],out,separators=(',',':'))
