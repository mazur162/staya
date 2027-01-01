"""Run python3 model.py. All inputs except the population are scenarios."""
import csv, math
from statistics import NormalDist
z=NormalDist().inv_cdf
with open('model.csv','w',encoding='utf8',newline='') as f:
 w=csv.writer(f,lineterminator=chr(10))
 w.writerow(['model','scenario','metric','value','unit'])
 def row(k,v,u): w.writerow([model,s,k,round(v,4),u])
 model='AB'
 for s in (.1,.15,.2):
  a=.4
  b=a+s
  m=(a+b)/2
  n=math.ceil(((z(.975)*(2*m*(1-m))**.5+z(.8)*(a*(1-a)+b*(1-b))**.5)/s)**2)
  row('per_arm',n,'rooms')
  for speed in [20,60]: row('weeks_at_'+str(speed),math.ceil(2*n/speed),'weeks')
 model='launch'
 for s in [.02,.04,.06]:
  row('TAM',13274300*.1,'organizers')
  row('SAM',13274300*.1*.2,'organizers')
  u=2500*s*.5*.75
  row('posts',math.ceil(1000/u),'posts')
  row('groups_27_posts',27*u*.4,'rooms')
  row('agreements_27_posts',27*u*.4*.5,'rooms')
 model='monthly'
 for s,g,agree,buy,fee,api in [('low',50,.3,.05,80,8),('base',100,.5,.1,100,4),('high',200,.65,.15,120,3)]:
  revenue=agree*buy*fee
  margin=revenue-api
  row('agreed',g*agree,'rooms')
  row('revenue',g*revenue,'RUB')
  row('api',g*api,'RUB')
  row('margin_per_group',margin,'RUB')
  row('cash',g*margin-788,'RUB')
  row('including_time',g*margin-788-8*1500,'RUB')
  row('api_capacity',math.floor(970/api),'rooms')
  if margin>0: row('break_even',math.ceil(788/margin),'rooms')
