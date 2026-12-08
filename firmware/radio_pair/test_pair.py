#!/usr/bin/env python3
"""Brief, explicit two-node RF test; requires attached antennas and local band check."""
import argparse, datetime, json, pathlib, re, time
import serial
p=argparse.ArgumentParser()
p.add_argument('--run-866mhz-test',action='store_true',required=True)
p.add_argument('--output',type=pathlib.Path,required=True)
p.add_argument('--node1-usb-serial',default='68080C95F79C2040')
p.add_argument('--node2-usb-serial',default='C7ACE6BCC95A303B')
a=p.parse_args(); a.output.mkdir(parents=True,exist_ok=True)
ids=[a.node1_usb_serial,a.node2_usb_serial]
if ids[0]==ids[1]:p.error('Node USB serials must differ')
ports=[]; events=[]; packets=[]; buffers=['','']; seen=[[],[]]
def log(node,direction,value):
 e=dict(time=datetime.datetime.now(datetime.timezone.utc).isoformat(),node=node+1,direction=direction,text=value)
 events.append(e); print(f'{node+1} {direction} {value}',flush=True)
def pump(seconds):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  for i,s in enumerate(ports):
   if s.in_waiting:
    buffers[i]+=s.read(s.in_waiting).decode(errors='replace')
    while '\n' in buffers[i]:
     line,buffers[i]=buffers[i].split('\n',1); line=line.strip()
     if line: seen[i].append(line);log(i,'RX',line)
  time.sleep(.01)
def cmd(i,text,wait=.5):
 start=len(seen[i]);log(i,'TX',text);ports[i].write((text+'\n').encode());pump(wait);return seen[i][start:]
def at(i,text):
 r=cmd(i,'at '+text)
 if 'OK' not in r or any('ERROR' in x for x in r):raise RuntimeError(f'Node{i+1}: {text}: {r}')
 return r
success=False
try:
 for ident in ids:
  ports.append(serial.Serial(f'/dev/serial/by-id/usb-Seeed_XIAO_nRF52840_Sense_Plus_{ident}-if00',115200,timeout=0))
 pump(1)
 for i in range(2):
  assert any(f'PAIR node={i+1} ' in x for x in cmd(i,'info')),'Wrong firmware/board'
  at(i,'AT')
  mode=at(i,'AT+OPMODE=?')
  if '1' not in mode:
   at(i,'AT+OPMODE=1');cmd(i,'reset',2)
  assert '1' in at(i,'AT+OPMODE=?')
  for key in ['MODE','BAND','PARAMETER','ADDRESS','CRFOP']:at(i,f'AT+{key}=?')
  for key,value in [('MODE','0'),('BAND','866000000'),('PARAMETER','7,7,1,12'),('ADDRESS',str(i+1)),('CRFOP','0')]:
   at(i,f'AT+{key}={value}')
   r=at(i,f'AT+{key}=?')
   assert f'+{key}={value}' in [x.replace(' ','').replace('<','').replace('>','') for x in r],r
 for i in range(2):assert 'ARMED: explicit send enabled' in cmd(i,'arm')
 stamp=int(time.time())
 for source in [0,1]:
  dest=1-source
  for sequence in range(1,6):
   payload=f'PAIR{stamp}-N{source+1}-{sequence}'
   start=len(seen[dest]);cmd(source,'send '+payload,3)
   pattern=rf'^\+RCV={source+1},{len(payload)},{re.escape(payload)},(-?\d+),(-?\d+)$'
   matches=[re.match(pattern,x) for x in seen[dest][start:]]; matches=[m for m in matches if m]
   packets.append(dict(source=source+1,destination=dest+1,payload=payload,received=bool(matches),rssi_dbm=int(matches[0][1]) if matches else None,snr_db=int(matches[0][2]) if matches else None))
 success=all(x['received'] for x in packets) and len(packets)==10
finally:
 for i,s in enumerate(ports):
  try:cmd(i,'disarm',.2)
  except Exception:pass
 for s in ports:s.close()
 (a.output/'serial-log.json').write_text(json.dumps(events,indent=2)+'\n')
 (a.output/'result.json').write_text(json.dumps(dict(passed=success,board_usb_serials=ids,frequency_hz=866000000,power_dbm=0,parameters='7,7,1,12',packets=packets),indent=2)+'\n')
print('PASS' if success else 'FAIL',flush=True)
raise SystemExit(0 if success else 1)
