import json,subprocess,time,os
for i in [16,2,0,10]+[i for i in range(18) if i not in (16,2,0,10)]:
 lat,lon=json.load(open('centers'))[i]
 query=f'[out:json][timeout:28];(way[highway~"^(primary|secondary|tertiary|residential|unclassified|living_street|service|pedestrian|track|footway|path|steps|bridleway|cycleway|road|corridor)$"][foot!~"^(no|private|use_sidepath)$"][access!~"^(private|no)$"](around:4200,{lat},{lon});nwr["name"]["tourism"~"museum|viewpoint|attraction"](around:4300,{lat},{lon});nwr["name"]["railway"="station"](around:4300,{lat},{lon}););out body geom;'
 f=str(i)+'.json'
 if os.path.exists(f) and os.path.getsize(f)>5000:continue
 subprocess.run(['curl','--max-time','40','-A','StayaTrip/1.0 (https://github.com/mazur162/staya)','--data-urlencode','data='+query,'https://overpass-api.de/api/interpreter','-so',f,'-w',str(i)+' %{http_code} %{size_download}\\n'])
 time.sleep(2)
