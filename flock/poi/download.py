import json,subprocess,time,os
for i,(lat,lon) in enumerate(json.load(open('centers'))):
 terms=['amenity~"^(cafe|restaurant|fast_food|theatre|arts_centre|place_of_worship)$"','tourism~"^(museum|attraction|gallery|viewpoint)$"','historic','leisure=park','natural=water','railway=station']
 query='[out:json][timeout:25];('+''.join(f'nwr[name][{t}](around:4700,{lat},{lon});' for t in terms)+');out center;'
 f=str(i)+'.json'
 if os.path.exists(f) and os.path.getsize(f)>1500:continue
 subprocess.run(['curl','--max-time','36','-A','StayaTrip/1.0 (https://github.com/mazur162/staya)','--data-urlencode','data='+query,'https://overpass-api.de/api/interpreter','-so',f,'-w',str(i)+' %{http_code} %{size_download}\\n'])
 time.sleep(2)
