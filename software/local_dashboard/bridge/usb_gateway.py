#!/usr/bin/env python3
"""Read-only USB transport for the same gateway snapshots used over Wi-Fi."""
import argparse,copy,json,threading,time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import serial
p=argparse.ArgumentParser();p.add_argument('--port',required=True);p.add_argument('--http-port',type=int,default=8765);a=p.parse_args()
lock=threading.Lock();snapshot=None;updated=0
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path!='/api/state':self.send_error(404);return
  with lock:
   data=copy.deepcopy(snapshot);age=time.monotonic()-updated
  if data is None or age>8:self.send_error(503,'USB gateway unavailable');return
  for n in data.get('nodes',[]):
   for k in ['env','imu','gps','health']:
    if k in n:n[k]['age']+=age
  data['transport']='usb';body=json.dumps(data).encode()
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',a.http_port),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
print('USB gateway snapshot service on localhost:'+str(a.http_port),flush=True)
last_error=None
while True:
 try:
  connection=serial.Serial(port=None,baudrate=115200,timeout=.2);connection.dtr=False;connection.rts=False;connection.port=a.port;connection.open();buffer=b'';next_poll=0
  print('USB connected',flush=True);last_error=None
  with connection:
   while True:
    now=time.monotonic()
    if now>=next_poll:connection.write(b'state\n');next_poll=now+2
    buffer+=connection.read(4096)
    if len(buffer)>32768:buffer=b''
    while b'\n' in buffer:
     line,buffer=buffer.split(b'\n',1)
     if not line.startswith(b'STATE '):continue
     try:
      state=json.loads(line[6:])
      if not isinstance(state.get('nodes'),list):continue
      with lock:snapshot=state;updated=time.monotonic()
     except (ValueError,TypeError):pass
 except (serial.SerialException,OSError) as e:
  err=type(e).__name__
  if err!=last_error:print('USB unavailable:',err,flush=True);last_error=err
  time.sleep(2)
