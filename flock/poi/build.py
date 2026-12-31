import json,sys,re,os,math,time,subprocess
root=sys.argv[1]
centers=json.load(open('footpaths/centers'))
allplaces=[]
for i,(lat,lon) in enumerate(centers):
 f=f'{root}/{i}.json'
 while not os.path.exists(f) or os.path.getsize(f)<1500:time.sleep(2)
 while True:
  try:data=json.load(open(f));break
  except ValueError:time.sleep(2)
 places=[]
 for x in data['elements']:
  t=x['tags'];p=x.get('center',x)
  if 'lat' not in p or t.get('access') in ('private','no') or t.get('disused')=='yes' or t.get('construction'):continue
  name=t['name'].strip()
  if len(name)>130 or len(name)<2:continue
  kind=t.get('amenity') or t.get('tourism') or ('park' if t.get('leisure') else 'water' if t.get('natural') else 'historic')
  if kind not in ('cafe','restaurant','fast_food','museum','gallery','theatre','attraction','viewpoint','park','water','historic','place_of_worship','arts_centre'):continue
  point=[p['lon'],p['lat']]
  dist=math.hypot((p['lon']-lon)*.55,p['lat']-lat)
  if dist>.043:continue
  row=dict(name=name,kind=kind,point=point,id=x['type']+'/'+str(x['id']),dist=round(dist,6))
  for key,val in [('hours',t.get('opening_hours')),('address',', '.join(filter(None,[t.get('addr:street'),t.get('addr:housenumber')]))),('wiki',t.get('wikidata')),('file',t.get('wikimedia_commons'))]:
   if val and len(val)<170:row[key]=val
  if not row.get('file','').startswith('File:'):row.pop('file',None)
  places.append(row)
 places.sort(key=lambda x:x['dist'])
 candidates=[x for x in places if x['kind'] in ('museum','attraction','place_of_worship','historic','park') and re.fullmatch('Q[0-9]+',x.get('wiki','')) and 'file' not in x]
 for item in candidates[:3]:
  q=item['wiki'];url='https://www.wikidata.org/wiki/Special:EntityData/'+q+'.json'
  raw=subprocess.run(['curl','-fsSL','-A','StayaTrip/1.0 (https://github.com/mazur162/staya)','--max-time','6',url],capture_output=True).stdout
  try:
   claims=json.loads(raw)['entities'][q]['claims']
   image=claims['P18'][0]['mainsnak']['datavalue']['value']
   item['file']='File:'+image
  except (KeyError,IndexError,ValueError):pass
  time.sleep(.4)
 allplaces.append(places)
 print(i,len(places),sum('hours' in x for x in places),sum('file' in x for x in places),flush=True)
 json.dump(allplaces,open('poi/places.json','w'),ensure_ascii=False,separators=(',',':'))
