#!/usr/bin/env python3
"""Download one regional offline map (never the full planet)."""
import argparse,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--name',required=True);p.add_argument('--id',required=True);p.add_argument('--bbox',required=True,help='west,south,east,north');p.add_argument('--zoom',type=int,default=14);p.add_argument('--source',default='https://data.source.coop/protomaps/openstreetmap/v4.pmtiles');a=p.parse_args()
import re
if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,50}',a.id):p.error('Invalid ID')
try:w,s,e,n=map(float,a.bbox.split(','))
except ValueError:p.error('Expected west,south,east,north')
if not(-180<=w<e<=180 and -85<=s<n<=85 and 0<=a.zoom<=15):p.error('Invalid bounds or zoom')
cli=ROOT/'runtime/pmtiles'
if not cli.exists():p.error('Install the official pmtiles CLI at runtime/pmtiles; see docs/maps.md')
output=ROOT/'runtime/maps'/(a.id+'.pmtiles');output.parent.mkdir(parents=True,exist_ok=True)
if output.exists():p.error('Map exists; choose a new ID to preserve it')
partial=output.with_suffix('.partial.pmtiles')
subprocess.run([str(cli),'extract',a.source,str(partial),'--bbox='+a.bbox,'--maxzoom='+str(a.zoom),'--download-threads=4'],check=True)
partial.rename(output)
subprocess.run([sys.executable,str(ROOT/'scripts/maps.py'),str(output),'--id',a.id,'--name',a.name],check=True)
