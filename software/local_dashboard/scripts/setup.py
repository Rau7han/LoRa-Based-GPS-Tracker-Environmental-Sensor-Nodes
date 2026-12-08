#!/usr/bin/env python3
"""Reproduce this local Linux installation. Never replaces an existing frontend."""
import json,shutil,subprocess,time,urllib.request,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];PIN='b168d6e40a5336f28dccfaa360d07309f4b8f85f';VERSION='6.18.0'
def run(*args,cwd=ROOT):subprocess.run(args,cwd=cwd,check=True)
for binary in ['java','node','npm','git']:
 if not shutil.which(binary):raise SystemExit(f'Install {binary} first (Java 21+, Node.js 24+, Git).')
root=ROOT/'runtime';root.mkdir(exist_ok=True)
if not (root/'traccar/tracker-server.jar').exists():
 archive=root/f'traccar-{VERSION}.zip'
 if not archive.exists():
  url=f'https://github.com/traccar/traccar/releases/download/v{VERSION}/traccar-other-{VERSION}.zip'
  print('Downloading official Traccar',VERSION,flush=True)
  with urllib.request.urlopen(url,timeout=60) as src,open(archive.with_suffix('.part'),'wb') as out:shutil.copyfileobj(src,out)
  archive.with_suffix('.part').rename(archive)
 with zipfile.ZipFile(archive) as z:z.extractall(root/'traccar')
frontend=ROOT/'frontend'
if not frontend.exists():
 run('git','clone','--depth','1','--branch','v'+VERSION,'https://github.com/traccar/traccar-web.git',str(frontend))
 actual=subprocess.check_output(['git','rev-parse','HEAD'],cwd=frontend,text=True).strip()
 if actual!=PIN:raise SystemExit('Upstream tag changed. Review it before applying the local patch.')
 run('git','checkout','-b','lora-desktop',cwd=frontend)
 run('git','apply',str(ROOT/'src/traccar-web.patch'),cwd=frontend)
run('npm','ci',cwd=frontend);run('npm','run','build',cwd=frontend)
run('python3','scripts/manage.py','start')
for attempt in range(40):
 try:urllib.request.urlopen('http://127.0.0.1:8083/api/server',timeout=2).read();break
 except Exception:time.sleep(1)
else:raise SystemExit('Traccar did not start; run scripts/manage.py status')
run('python3','scripts/bootstrap.py')
print('Ready: http://localhost:8082. Initial credentials are in runtime/admin.json.')
