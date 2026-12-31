import json,subprocess,urllib.parse,math,time,re
p=json.load(open('poi/places.json'))
items=[x for row in p for x in row if re.fullmatch('Q[0-9]+',x.get('wiki','')) and not x.get('file')]
for i in range(0,len(items),25):
 group=items[i:i+25]
 url='https://www.wikidata.org/w/api.php?'+urllib.parse.urlencode(dict(action='wbgetentities',ids='|'.join(x['wiki'] for x in group),props='claims',format='json'))
 raw=subprocess.run(['curl','--compressed','--max-time','16','-A','StayaTrip/1.0 (https://github.com/mazur162/staya)','-sSL',url],capture_output=True).stdout
 try:data=json.loads(raw)['entities']
 except:print(raw[:60],flush=True);break
 for x in group:
  try:
   c=data[x['wiki']]['claims']
   def val(prop):return next(a['mainsnak']['datavalue']['value'] for a in c[prop] if a['rank']!='deprecated' and 'datavalue' in a['mainsnak'])
   l=val('P625');name=val('P18')
   if math.hypot((x['point'][0]-l['longitude'])*.55,x['point'][1]-l['latitude'])<.003 and name.lower().endswith(('.jpg','.png','.jpeg','.webp')):
    print(x['name'],name,flush=True)
    x['file']='File:'+name
  except:pass
 time.sleep(1)
json.dump(p,open('poi/places.json','w'),ensure_ascii=False,separators=(',',':'))
