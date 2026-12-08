import json, math, collections, sys
from pathlib import Path
p=Path(__file__).parent
r=json.load(open(sys.argv[1]));r=r.get('result',r)
b=json.load(open(p/'User_arrangement.json'));b=b.get('result',b)
a={c['ref']:c for c in r['components']};b={c['ref']:c for c in b['components']}
mismatches=[]
for ref,c in b.items():
 old={str(z['number']):z.get('net') or '' for z in c['pads']}
 new={str(z['number']):z.get('net') or '' for z in a[ref]['pads']}
 if old!=new:mismatches.append(ref)
pad_ids={z['id'] for c in a.values() for z in c['pads']}
holes=[z for z in r['standalonePads'] if z['id'] not in pad_ids]
dists={}
for ic,pin,ref in [('U7',5,'C5'),('U7',1,'C6'),('U7',1,'C7'),('U7',8,'C10'),('U5',6,'C1'),('U5',8,'C2'),('U6',1,'C3'),('U6',10,'C4'),('CN1',8,'C8'),('U8',6,'C11'),('U1',1,'C9')]:
 z=next(z for z in a[ic]['pads'] if str(z['number'])==str(pin))
 dists[f'{ic}.{pin}-{ref}']={str(q['number']):round(math.hypot(z['x']-q['x'],z['y']-q['y'])*.0254,3) for q in a[ref]['pads']}
x=next(z for z in a['CN1']['pads'] if str(z['number'])=='11');y=next(z for z in a['J1']['pads'] if str(z['number'])=='2')
report={'components':len(a),'missing':sorted(set(b)-set(a)),'extra':sorted(set(a)-set(b)),'pad_net_mismatches':mismatches,'footprint_uuid_changes':[ref for ref in b if a[ref]['footprint']['uuid']!=b[ref]['footprint']['uuid']],'component_layers':dict(collections.Counter(c['layer'] for c in a.values())),'top_designators':[ref for ref,c in a.items() if c['layer']==1],'holes':[{'id':z['id'],'x_mm':round(z['x']*.0254,3),'y_mm':round(z['y']*.0254,3),'diameter_mm':round(z['hole'][1]*.0254,3),'metallization':z.get('metal')} for z in holes],'GPS_RF_pad_gap_mm':round(math.hypot(x['x']-y['x'],x['y']-y['y'])*.0254,3),'capacitor_pad_center_distances_mm':dists,'status':'placement only, unrouted; distances do not prove impedance or finished return paths'}
(p/'Final_connection_and_placement_checks.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
