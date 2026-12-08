import urllib.request,urllib.parse,http.cookiejar,json,time,datetime
from pathlib import Path
p=Path(__file__).resolve().parents[1];creds=json.loads((p/'runtime/admin.json').read_text());base='http://127.0.0.1:8082';opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(path,data=None,method=None):
 r=opener.open(urllib.request.Request(base+path,data=None if data is None else json.dumps(data).encode(),method=method,headers={'Content-Type':'application/json'}),timeout=10);b=r.read();return json.loads(b) if b else None
opener.open(urllib.request.Request(base+'/api/session',data=urllib.parse.urlencode(creds).encode()),timeout=10).read()
d=req('/api/devices',{'name':'Integration verification (temporary)','uniqueId':'FIELDLINK_PROTOCOL_TEST'})
try:
 start=datetime.datetime(1979,1,1,tzinfo=datetime.timezone.utc)
 for payload in [dict(id=d['uniqueId'],valid='false',packetType='env',temperature=27.4,humidity=64,pressure=1012,gpsValid='false'),dict(id=d['uniqueId'],lat=12.9716,lon=77.5946,valid='true',speed=12.4/1.852,altitude=918,gpsValid='true',packetType='gps',sequence=2,rssi=-94,snr=8.2)]:
  response=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5055/',data=urllib.parse.urlencode(payload).encode()),timeout=10);assert response.status==200;time.sleep(1)
 time.sleep(5)
 end=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=1)
 rows=req('/api/positions?'+urllib.parse.urlencode({'deviceId':d['id'],'from':start.isoformat(),'to':end.isoformat()}))
 assert len(rows)>=2,rows
 env=next(x for x in rows if x['attributes'].get('packetType')=='env');gps=next(x for x in rows if x['attributes'].get('packetType')=='gps')
 assert env['attributes']['temperature']==27.4 and not env['valid']
 assert abs(gps['speed']*1.852-12.4)<.01 and gps['valid']
 report={'backend':'6.18.0','sensorWithoutGps':{'stored':True,'valid':env['valid'],'coordinates':[env['latitude'],env['longitude']],'note':'Server default coordinates are invalid; UI excludes them.'},'gps':{'stored':True,'knotsConversionPassed':True,'attributes':gps['attributes']}}
 (p/'reports/protocol-verification.json').write_text(json.dumps(report,indent=2));print('PASS: no-fix sensor storage, custom attributes, valid GPS, knots conversion, historical API')
finally:req('/api/devices/'+str(d['id']),method='DELETE')
