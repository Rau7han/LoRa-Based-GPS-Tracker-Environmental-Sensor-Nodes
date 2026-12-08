#!/usr/bin/env python3
"""Import a Protomaps v4-schema PMTiles region; works for any country."""
import argparse,json,re,shutil,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; MAPS=ROOT/'runtime/maps'
p=argparse.ArgumentParser(description=__doc__);p.add_argument('file',type=Path);p.add_argument('--name',required=True);p.add_argument('--id',required=True);a=p.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,50}',a.id):p.error('--id must use lowercase letters, numbers and hyphens')
cli=str(ROOT/'runtime/pmtiles');subprocess.run([cli,'verify',str(a.file)],check=True)
header=json.loads(subprocess.check_output([cli,'show',str(a.file),'--header-json']))
meta=json.loads(subprocess.check_output([cli,'show',str(a.file),'--metadata']))
layer_ids={x['id'] for x in meta.get('vector_layers',[])}
if header['tile_type']!='mvt' or not {'roads','water','buildings'}.issubset(layer_ids):p.error('Use a Protomaps basemap v4-schema vector archive, not an arbitrary PMTiles schema')
MAPS.mkdir(parents=True,exist_ok=True);target=MAPS/(a.id+'.pmtiles')
if target.resolve()!=a.file.resolve():
 if target.exists():p.error('This map ID already exists. Choose another ID to preserve it.')
 shutil.copyfile(a.file,target)
manifest=MAPS/'manifest.json';d=json.loads(manifest.read_text()) if manifest.exists() else {'regions':[]}
region={'id':a.id,'name':a.name,'file':target.name,'bounds':header['bounds'],'center':header['center'][:2],'maxzoom':header['maxzoom']}
d['regions']=[r for r in d['regions'] if r['id']!=a.id]+[region]
tmp=manifest.with_suffix('.tmp');tmp.write_text(json.dumps(d,indent=2));tmp.replace(manifest)
print('Installed',a.name,'— refresh FIELDLINK and choose it in the map selector.')
