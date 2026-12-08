#!/usr/bin/env python3
"""Bench validation using actual RF reception; direct-path suppression is software-only."""
import serial,time,json,argparse,re
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
port='/dev/serial/by-id/usb-Espressif_USB_JTAG_serial_debug_unit_B8:1F:3F:D7:D9:A0-if00'
events=[];states=[];phase='direct';received=[];pingTarget=0;pingVia=0;nextPing=0
with serial.Serial(port,115200,timeout=.2) as s:
 def send(c):s.write((c+'\n').encode());print('COMMAND',c,flush=True)
 def capture(seconds):
  global nextPing
  end=time.monotonic()+seconds;nextState=0
  while time.monotonic()<end:
   if pingTarget and time.monotonic()>=nextPing and not any(ph==phase and f'ACK node={pingTarget} via={pingVia} status=pong receivedHop=1' in l for ph,l in received):
    send(f'ping {pingTarget} via{pingVia}');nextPing=time.monotonic()+9
   if time.monotonic()>nextState:send('state');nextState=time.monotonic()+5
   line=s.readline().decode(errors='replace').strip()
   if not line:continue
   if line.startswith('STATE '):
    d=json.loads(line[6:]);states.append({'phase':phase,'at':time.time(),'state':d})
    print('STATE',phase,'packets',d['packets'],'duplicates',d.get('meshDuplicates'),'routes',[(i+1,n.get('hop'),n.get('via'),n.get('commandStatus'),n.get('ackHop')) for i,n in enumerate(d['nodes'])],flush=True)
   else:
    events.append({'phase':phase,'at':time.time(),'line':line})
    if line.startswith(('RX origin=','ACK node=')):print(phase,line,flush=True);received.append((phase,line))
 try:
  send('meshdrop 0');capture(28)
  for target,via in [(1,2),(2,1)]:
   phase=f'forced-relay-{target}-via-{via}';send(f'meshdrop {target}');pingTarget=target;pingVia=via;nextPing=0;capture(36)
  pingTarget=0;phase='restored-direct';send('meshdrop 0');send('ping 1');send('ping 2');capture(15)
 finally:send('meshdrop 0')
# Store location only locally, omit precise coordinates from shareable report.
for st in states:
 for n in st['state'].get('nodes',[]):
  gps=n.get('gps',{}).get('data',{})
  for k in ('lat','lon'):gps.pop(k,None)
checks={}
for target,via in [(1,2),(2,1)]:
 name=f'forced-relay-{target}-via-{via}'
 checks[f'uplink_{target}_via_{via}']=any(ph==name and f'RX origin={target} via={via} hop=1' in l for ph,l in received)
 checks[f'downlink_{target}_via_{via}']=any(ph==name and f'ACK node={target} via={via} status=pong receivedHop=1' in l for ph,l in received)
checks['direct_both']=all(any(ph in ['direct','restored-direct'] and f'RX origin={i} via=0 hop=0' in l for ph,l in received) for i in [1,2])
checks['duplicates_seen']=bool(states and states[-1]['state'].get('meshDuplicates',0)>states[0]['state'].get('meshDuplicates',0))
checks['test_filter_cleared']=bool(states and states[-1]['state'].get('meshTestDropDirect')==0)
result={'passed':all(checks.values()),'checks':checks,'scope':'Bench RF packets; direct path deliberately ignored in gateway software. Not a physical range/obstruction test.'}
(a.output/'events.json').write_text(json.dumps(events,indent=2));(a.output/'states.json').write_text(json.dumps(states,indent=2));(a.output/'result.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2),flush=True)
raise SystemExit(0 if result['passed'] else 1)
