#!/usr/bin/env python3
"""End-to-end checks against the local app. Temporary synthetic device is deleted."""
import datetime,http.client,http.cookiejar,json,secrets,subprocess,tempfile,time,urllib.error,urllib.parse,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; BASE='http://127.0.0.1:8082'; jar=http.cookiejar.CookieJar();opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
def request(path,data=None,method=None,client=opener):
 req=urllib.request.Request(BASE+path,data=json.dumps(data).encode() if data is not None else None,method=method,headers={'Content-Type':'application/json'})
 with client.open(req,timeout=10) as r:
  body=r.read();return json.loads(body) if body else None
def login(client,credentials):client.open(urllib.request.Request(BASE+'/api/session',data=urllib.parse.urlencode(credentials).encode()),timeout=10).read()
login(opener,json.loads((ROOT/'runtime/admin.json').read_text()))
device=None;user=None;report={}
try:
 device=request('/api/devices',{'name':'Temporary integration test','uniqueId':'FIELDLINK_VERIFY_'+secrets.token_hex(4)})
 start=datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(minutes=1)
 code="""import {Store} from './bridge/store.mjs';let s=new Store(process.argv[1],{nodes:[]});let id=process.argv[2],t=Date.now();s.ingest(id,{id:1,q:1,up:1,type:'env',ok:true,c:27.4,rh:64,hpa:1012},t-2000);s.ingest(id,{id:1,q:2,up:2,type:'gps',fix:false},t-1000);await s.flush('http://127.0.0.1:5055');if(s.stats().pending!==0)throw Error('No-fix queue');s.ingest(id,{id:1,q:3,up:3,type:'gps',fix:true,lat:12.9716,lon:77.5946,kmh:12.4,alt:918},t,{rssi:-94,snr:8.2});await s.flush('http://127.0.0.1:5055');if(s.stats().pending!==0)throw Error('Forwarding failed');s.close();"""
 with tempfile.TemporaryDirectory() as tmp:subprocess.run(['node','--input-type=module','-e',code,tmp+'/test.db',device['uniqueId']],cwd=ROOT,check=True)
 rows=[]
 for attempt in range(12):
  end=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=1)
  rows=request('/api/positions?'+urllib.parse.urlencode({'deviceId':device['id'],'from':start.isoformat(),'to':end.isoformat()}))
  if rows:break
  time.sleep(1)
 assert len(rows)==1,rows
 r=rows[0];assert r['valid'] and r['latitude']==12.9716 and abs(r['speed']*1.852-12.4)<.01
 assert r['attributes']['temperature']==27.4 and r['attributes']['distance']==0,r
 report['pipeline']={'positions':1,'noSyntheticNoFixPositions':True,'firstDistanceMetres':r['attributes']['distance'],'sensorAttributes':True,'knotsConversion':True}
 try:urllib.request.urlopen(BASE+'/local-api/state');raise AssertionError('Unauthenticated data exposed')
 except urllib.error.HTTPError as e:assert e.code==401
 cookie='; '.join(c.name+'='+c.value for c in jar)
 with opener.open(BASE+'/local-api/events',timeout=5) as r:
  assert r.readline().strip()==b'event: state';assert json.loads(r.readline().decode()[6:])['nodes']
 conn=http.client.HTTPConnection('127.0.0.1',8082,timeout=5);conn.request('GET','/api/socket',headers={'Cookie':cookie,'Connection':'Upgrade','Upgrade':'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ=='})
 response=conn.getresponse();assert response.status==101,response.status;conn.close()
 credentials={'email':'verify-'+secrets.token_hex(4)+'@local.invalid','password':secrets.token_urlsafe(24)}
 user=request('/api/users',{'name':'Temporary verification user',**credentials})
 limited=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));login(limited,credentials)
 assert request('/local-api/state',client=limited)['nodes']==[]
 try:request('/local-api/history?node=NODE_001&from=0&to=1',client=limited);raise AssertionError('Device authorization failed')
 except urllib.error.HTTPError as e:assert e.code==403
 report['access']={'unauthenticatedDenied':True,'deviceIsolation':True,'SSE':True,'websocketUpgrade':True}
 report['testedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();report['hardwareLiveTest']=False
 (ROOT/'reports/integration-verification.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
finally:
 if user:request('/api/users/'+str(user['id']),method='DELETE')
 if device:request('/api/devices/'+str(device['id']),method='DELETE')
