#!/usr/bin/env python3
import json,secrets,os,urllib.request,urllib.parse,http.cookiejar
from pathlib import Path
P=Path(__file__).resolve().parents[1]
base=os.environ.get('TRACCAR_URL','http://127.0.0.1:8083')
jar=http.cookiejar.CookieJar();http=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
def req(path,data=None,method=None):
 body=json.dumps(data).encode() if data is not None else None
 
 try:r=http.open(urllib.request.Request(base+path,data=body,method=method,headers={'Content-Type':'application/json'}),timeout=15)
 except urllib.error.HTTPError as e:
  message=e.read().decode()
  if 'creds' in globals():message=message.replace(creds['password'],'[redacted]')
  raise RuntimeError(message[:800]) from None
 b=r.read();return json.loads(b) if b else None
secret=P/'runtime/admin.json'
if secret.exists():creds=json.loads(secret.read_text())
else:
 creds={'email':'admin@lora.local','password':secrets.token_urlsafe(20)}
 secret.write_text(json.dumps(creds));secret.chmod(0o600)
server=req('/api/server')
if server['newServer']:req('/api/users',{'name':'LoRa Administrator',**creds,'attributes':{'darkMode':True,'activeMapStyles':'local','map':'local'}})
body=urllib.parse.urlencode(creds).encode()
http.open(urllib.request.Request(base+'/api/session',data=body,headers={'Content-Type':'application/x-www-form-urlencoded'}),timeout=10).read()
existing={x['uniqueId'] for x in req('/api/devices')}
for i in range(1,4):
 uid=f'NODE_{i:03d}'
 if uid not in existing:req('/api/devices',{'name':f'Tracking Node {i:02d}','uniqueId':uid,'category':'person','attributes':{'radioId':i if i<3 else 4,'loraManaged':True}})
server=req('/api/server');server['attributes'].update({'title':'FIELDLINK','description':'Local LoRa observatory','colorPrimary':'#24b6a1','activeMapStyles':'local','map':'local','mapGeocoder':'none','disableShare':True,'disableSupport':True});server['registration']=False
req('/api/server',server,'PUT')
print('Local administrator and three node records ready. Credentials: runtime/admin.json (owner-readable only).')
