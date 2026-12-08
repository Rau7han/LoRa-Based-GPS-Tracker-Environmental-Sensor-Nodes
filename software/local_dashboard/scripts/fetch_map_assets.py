#!/usr/bin/env python3
"""Install official offline map fonts and sprites; network needed only during setup."""
import concurrent.futures,json,urllib.request,urllib.parse,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
URL='https://api.github.com/repos/protomaps/basemaps-assets/git/trees/main?recursive=1'
revision=json.load(urllib.request.urlopen('https://api.github.com/repos/protomaps/basemaps-assets/commits/main',timeout=30))['sha']
tree=json.load(urllib.request.urlopen(URL.replace('main?',revision+'?'),timeout=30))
files=[x['path'] for x in tree['tree'] if x['type']=='blob' and (x['path'].startswith('fonts/') or x['path'].startswith('sprites/v4/'))]
def get(name):
 target=ROOT/'runtime/maps/assets'/name
 if target.exists():return
 target.parent.mkdir(parents=True,exist_ok=True)
 for attempt in range(3):
  try:
   data=urllib.request.urlopen('https://raw.githubusercontent.com/protomaps/basemaps-assets/'+revision+'/'+urllib.parse.quote(name),timeout=20).read()
   target.write_bytes(data);return
  except Exception:
   if attempt==2:raise
   time.sleep(1)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:list(pool.map(get,files))
(ROOT/'runtime/maps/assets/source.json').write_text(json.dumps({'repository':'https://github.com/protomaps/basemaps-assets','revision':revision,'files':len(files)},indent=2))
print('Installed',len(files),'offline font/sprite files')
