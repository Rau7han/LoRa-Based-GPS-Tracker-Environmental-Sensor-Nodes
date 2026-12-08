import serial,time,json,pathlib,argparse,re
p=argparse.ArgumentParser();p.add_argument("--output",type=pathlib.Path,required=True);p.add_argument("--run-866mhz-test",action="store_true",required=True);p.add_argument("--power-dbm",type=int,choices=[0,6],default=0);p.add_argument("--source",choices=["1","2","both"],required=True,help="Transmit only from tracker(s) with attached antennas");a=p.parse_args();sources=[0,1] if a.source=="both" else [int(a.source)-1];expected=5*len(sources)
root=a.output;root.mkdir(parents=True,exist_ok=False)
ids=['usb-Seeed_XIAO_nRF52840_Sense_Plus_68080C95F79C2040-if00','usb-Seeed_XIAO_nRF52840_Sense_Plus_C7ACE6BCC95A303B-if00']
import glob
from serial.tools import list_ports
wio=[p.device for p in list_ports.comports() if (p.serial_number or '').replace(':','').upper()=='B81F3FD7D9A0']
if len(wio)!=1:raise RuntimeError('Wio USB identity missing')
ports=[serial.Serial('/dev/serial/by-id/'+i,115200,timeout=0) for i in ids]+[serial.Serial(wio[0],115200,timeout=0)]
buffers=['','',''];lines=[[],[],[]];events=[]
def pump(t):
 end=time.monotonic()+t
 while time.monotonic()<end:
  for i,s in enumerate(ports):
   if s.in_waiting:
    buffers[i]+=s.read(s.in_waiting).decode(errors='replace')
    while '\n' in buffers[i]:
     line,buffers[i]=buffers[i].split('\n',1);line=line.strip()
     if line:lines[i].append(line);events.append(dict(time=time.time(),node=i+1,line=line));print(i+1,line,flush=True)
  time.sleep(.01)
def cmd(i,s,t=.5):
 start=len(lines[i]);events.append(dict(time=time.time(),node=i+1,command=s));ports[i].write((s+'\n').encode());pump(t);return lines[i][start:]
sent=[];received=[]
try:
 pump(1)
 for port in ports:port.write(b'\n')
 pump(.3)
 assert any('ready=1' in x for x in cmd(2,'info')),'Receiver failed initialization'
 for i in range(2):cmd(i,'disarm')
 for i in sources:
  assert any(f'PAIR node={i+1}' in x for x in cmd(i,'info'))
  for key,value in [('OPMODE','1'),('BAND','866000000'),('PARAMETER','7,7,1,12'),('CRFOP','0')]:
   r=cmd(i,'at AT+'+key+'=?');assert value in r or '+'+key+'='+value in r,r
  if a.power_dbm:
   assert 'OK' in cmd(i,f'at AT+CRFOP={a.power_dbm}')
   assert f'+CRFOP={a.power_dbm}' in cmd(i,'at AT+CRFOP=?')
  cmd(i,'arm')
 cmd(2,'sync 12')
 for i in sources:
  for n in range(5):
   payload=f'WIO-N{i+1}-{n+1}'
   start=len(lines[2]);sent.append(dict(source=i+1,payload=payload));cmd(i,'send '+payload,3)
   matches=[]
   for line in lines[2][start:]:
    m=re.search(r'PACKET .* rssi=([-0-9.]+) snr=([-0-9.]+) hex=([A-F0-9]+)',line)
    if m:
     raw=bytes.fromhex(m[3])
     if len(raw)>=5 and len(raw)==raw[4]+5 and int.from_bytes(raw[2:4],'little')==i+1 and raw[5:]==payload.encode():matches.append(dict(rssi_dbm=float(m[1]),snr_db=float(m[2]),hex=m[3]))
   received.append(dict(source=i+1,payload=payload,received=bool(matches),frames=matches))
finally:
 for i in range(2):
  try:
   cmd(i,'disarm')
   if a.power_dbm and i in sources:
    cmd(i,'at AT+CRFOP=0')
    cmd(i,'at AT+CRFOP=?')
  except Exception:pass
 for s in ports:s.close()
 (root/'serial-log.json').write_text(json.dumps(events,indent=2)+'\n')
 (root/'result.json').write_text(json.dumps(dict(sources=[i+1 for i in sources],power_dbm=a.power_dbm,passed=len(received)==expected and all(x['received'] for x in received),packets=received),indent=2)+'\n')
print(json.dumps(received,indent=2))
raise SystemExit(0 if len(received)==expected and all(x['received'] for x in received) else 1)
