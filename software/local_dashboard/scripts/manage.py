#!/usr/bin/env python3
"""Start/stop/status/backup FIELDLINK using local user services, without sudo."""
import argparse,datetime,json,shutil,subprocess,tarfile,tempfile,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CONFIG=json.loads((ROOT/'config/local.json').read_text()) if (ROOT/'config/local.json').exists() else {}
UNITS=['fieldlink-traccar.service','fieldlink-dashboard.service']
if CONFIG.get('usbGatewayEnabled'):UNITS.insert(1,'fieldlink-usb-gateway.service')
def run(*args,check=True):return subprocess.run(args,check=check)
def install():
 units=Path.home()/'.config/systemd/user';units.mkdir(parents=True,exist_ok=True)
 java=shutil.which('java');node=shutil.which('node')
 if not java or not node:raise SystemExit('Java 21+ and Node.js 24+ must be installed and on PATH')
 def unit(name,command,cwd,after=''):
  text=f'[Unit]\nDescription={name}\n{after}\n[Service]\nType=simple\nWorkingDirectory={cwd}\nExecStart={command}\nRestart=on-failure\nRestartSec=3\nTimeoutStopSec=30\nUMask=0077\n\n[Install]\nWantedBy=default.target\n'
  (units/name).write_text(text)
 unit('fieldlink-traccar.service',f'{java} -Xms128m -Xmx512m -jar tracker-server.jar {ROOT}/config/traccar.xml',ROOT/'runtime/traccar')
 unit('fieldlink-dashboard.service',f'{node} {ROOT}/bridge/server.mjs',ROOT,'After=fieldlink-traccar.service\nWants=fieldlink-traccar.service')
 if CONFIG.get('usbGatewayEnabled'):
  import sys
  port=CONFIG['usbPort']
  if any(c in port for c in ['\n','\r',' ','%']):raise SystemExit('Invalid USB port path')
  unit('fieldlink-usb-gateway.service',f'{sys.executable} {ROOT}/bridge/usb_gateway.py --port {port}',ROOT)
 run('systemctl','--user','daemon-reload')
p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['start','stop','restart','status','backup']);a=p.parse_args()
if a.action in ['start','restart']:
 install();run('systemctl','--user',a.action,*UNITS);print('Open http://localhost:8082 (Traccar may need 20 seconds to start).')
elif a.action=='stop':run('systemctl','--user','stop',*reversed(UNITS))
elif a.action=='status':
 run('systemctl','--user','--no-pager','status',*UNITS,check=False)
 try:print(urllib.request.urlopen('http://127.0.0.1:8082/health',timeout=3).read().decode())
 except Exception as e:print(e)
elif a.action=='backup':
 active=[u for u in UNITS if subprocess.run(['systemctl','--user','is-active','--quiet',u]).returncode==0]
 try:
  run('systemctl','--user','stop',*reversed(UNITS))
  dest=ROOT/'runtime/backups'
  dest.mkdir(parents=True,exist_ok=True)
  archive=dest/('fieldlink-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'.tar.gz')
  with tempfile.TemporaryDirectory(prefix='.fieldlink-',dir=dest) as staging:
   staged=Path(staging)/archive.name
   with tarfile.open(staged,'w:gz') as tar:
    for rel in ['runtime/traccar/data','runtime/telemetry.sqlite','runtime/admin.json','config']:
     source=ROOT/rel
     if source.exists():tar.add(source,arcname=rel)
   staged.chmod(0o600)
   staged.replace(archive)
  print('Private backup:',archive)
 finally:
  if active:run('systemctl','--user','start',*active)
