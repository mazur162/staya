import json,sys
out=[]
for i in range(18):
 paths={}
 for x in json.load(open(sys.argv[1]+'/'+str(i)+'.json'))['elements']:
  t=x.get('tags',{})
  if t.get('highway') and t.get('name') and 'geometry'in x:
   paths.setdefault(t['name'],[]).extend([[p['lon'],p['lat']] for p in x['geometry']])
 streets={}
 for name,ps in paths.items():
  if name not in ('Улица Жолио-Кюри','улица Жолио-Кюри','Трёхсвятская улица','набережная Степана Разина','набережная Менделеева','Кропоткинская улица','улица Кирова','набережная Волги','Казанская набережная','Москворецкая набережная'):continue
  mid=[sum(v)/len(ps) for v in zip(*ps)]
  streets[name]=min(ps,key=lambda x:(x[0]-mid[0])**2+(x[1]-mid[1])**2)
 out.append(streets)
json.dump(out,open('poi/streets.json','w'),ensure_ascii=False)
