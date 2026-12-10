#include <Arduino.h>
#include <SPI.h>
#include <RadioLib.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include "secrets.h"
#include "mesh_protocol.h"
SX1262 radio=new Module(41,39,42,40);
WebServer server(80);
volatile bool received=false;
bool radioReady=false;
int radioError=0;uint32_t radioRecoveries=0,lastRadioRecovery=0;
String csrf;
struct Node {String data[4];uint32_t seen[4]={};float rssi=0,snr=0;uint32_t command=0,commandAt=0;String status="idle";uint32_t direct=0,relayed=0,duplicates=0;uint8_t via=0,hop=0,ackHop=0;uint32_t boot[4]={},seq[4]={};};
Node nodes[2];uint32_t packets=0,errors=0,lastWifi=0;String console;
Mesh::Cache gatewayCache;uint32_t meshBoot=0,meshSequence=0,meshDuplicates=0;int meshDropDirect=0;uint32_t meshDropUntil=0;
void IRAM_ATTR onReceive(){received=true;}
void listen(){radioError=radio.startReceive();radioReady=radioError==RADIOLIB_ERR_NONE;if(!radioReady)Serial.printf("RADIO receive error=%d\n",radioError);}
void initializeRadio(){
 radioReady=false;received=false;radio.tcxoVoltage=RadioLibTCXOVoltage_t::Voltage1V8;
 ConfigLoRa_t cfg;cfg.frequency=866000000;cfg.bandwidth=125000;cfg.spreadingFactor=7;cfg.codingRate=5;cfg.syncWord=0x12;cfg.preambleLength=12;cfg.power=22;
 radioError=radio.begin(cfg);
 if(!radioError)radioError=radio.setDio2AsRfSwitch(true);
 if(!radioError){radio.setRfSwitchPins(38,RADIOLIB_NC);radio.setIrqAction(onReceive);listen();}
 Serial.printf("RADIO txPowerDbm=22 init=%d ready=%d recoveries=%lu\n",radioError,radioReady,(unsigned long)radioRecoveries);
}
const char page[] PROGMEM=R"HTML(<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tracker bench</title><style>body{font:16px system-ui;margin:24px;max-width:1100px;background:#f5f5f5;color:#222}section{background:white;border:1px solid #ccc;padding:16px;margin:16px 0}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:7px;border-bottom:1px solid #ddd}button{padding:10px}pre{white-space:pre-wrap}.bad{color:#a00}</style></head><body><h1>LoRa tracker bench</h1><p id="net">Connecting…</p><p>Each sensor group updates about every 22 seconds. Stale: over 45 seconds. Microphone values are PCM levels, not dB SPL or audio. Battery is an estimate; USB can affect it.</p><main id="nodes"></main><p>No cloud connection. Motor stops locally after five seconds. Button acknowledgement reports driver commands, not confirmed physical motion.</p><script>
const token='TOKEN_VALUE';
const names={env:'Environment',imu:'IMU',gps:'GPS',health:'Health / microphone'};
function values(k,d){if(!d)return 'No data';if(k==='env')return d.ok?`${d.c} °C · ${d.rh}% RH · ${d.hpa} hPa`:'BME280 missing/error';if(k==='imu')return d.ok?`Acceleration (g): ${d.acc.join(', ')}; gyro (°/s): ${d.gyro.join(', ')}`:'IMU missing/error';if(k==='gps')return `NMEA ${d.nmea}; baud ${d.baud}; satellites ${d.sat}; `+(d.fix?`${d.lat}, ${d.lon}; altitude ${d.alt??'—'} m; speed ${d.kmh??'—'} km/h`:'NO FRESH FIX');return `Battery ${d.bat} V; driver ${d.drv?'OK':'ERROR'}; motor ${d.motor?'ON':'off'}; flash ${d.flash?'OK':'ERROR'}; microphone ${d.mic?'on':'ERROR'}; samples ${d.samples}; RMS ${d.rms??'—'}, peak ${d.peak??'—'}`;}
for(let id=1;id<=2;id++){const s=document.createElement('section');s.innerHTML=`<h2>Tracker ${id}</h2><p id="link${id}"></p><table><tbody id="rows${id}"></tbody></table><p><button id="v${id}">Vibrate 5 seconds</button> <span id="cmd${id}"></span></p>`;document.querySelector('main').append(s);document.getElementById('v'+id).onclick=async()=>{const b=document.getElementById('v'+id);b.disabled=true;try{const r=await fetch('/api/vibrate?id='+id,{method:'POST',headers:{'X-Bench-Token':token}});const j=await r.json();document.getElementById('cmd'+id).textContent=j.status||j.error;}catch(e){document.getElementById('cmd'+id).textContent='Request failed';}};}
async function update(){try{const r=await fetch('/api/state',{cache:'no-store'});const d=await r.json();document.getElementById('net').textContent=`IP ${d.ip} · radio ${d.radio?'ready':'ERROR'} · packets ${d.packets} · RX errors ${d.errors}`;d.nodes.forEach((n,i)=>{const id=i+1;document.getElementById('link'+id).textContent=`${n.hop ? "Via tracker "+n.via : "Direct"} · Last-hop RSSI ${n.rssi} dBm · SNR ${n.snr} dB`;const rows=document.getElementById('rows'+id);rows.replaceChildren();Object.keys(names).forEach(k=>{const tr=document.createElement('tr');const age=n[k]?.age;for(const text of [names[k],values(k,n[k]?.data),age===undefined?'waiting':`${age}s ago${age>45?' — STALE':''}`]){const td=document.createElement('td');td.textContent=text;tr.append(td);}if(age===undefined||age>45)tr.className='bad';rows.append(tr);});document.getElementById('cmd'+id).textContent=n.commandStatus;document.getElementById('v'+id).disabled=!d.radio||!n.online||n.commandBusy;});}catch(e){document.getElementById('net').textContent='Dashboard disconnected';for(let i=1;i<=2;i++)document.getElementById('v'+i).disabled=true;}}
update();setInterval(update,2000);
</script></body></html>)HTML";
void respond(int code,const String& s){server.sendHeader("Cache-Control","no-store");server.send(code,"application/json",s);}
bool online(Node& n){for(int j=0;j<4;j++)if(n.seen[j]&&millis()-n.seen[j]<45000)return true;return false;}
String snapshot(){JsonDocument d;d["ip"]=WiFi.softAPIP().toString();d["radio"]=radioReady;d["radioError"]=radioError;d["txPowerDbm"]=22;d["radioRecoveries"]=radioRecoveries;d["packets"]=packets;d["errors"]=errors;d["meshVersion"]=1;d["meshDuplicates"]=meshDuplicates;d["meshTestDropDirect"]=meshDropDirect;auto list=d["nodes"].to<JsonArray>();const char* keys[]={"env","imu","gps","health"};for(auto& n:nodes){auto o=list.add<JsonObject>();o["rssi"]=n.rssi;o["snr"]=n.snr;o["online"]=online(n);o["hop"]=n.hop;o["via"]=n.via;o["directPackets"]=n.direct;o["relayedPackets"]=n.relayed;o["duplicates"]=n.duplicates;o["ackHop"]=n.ackHop;if(n.command&&millis()-n.commandAt>12000&&(n.status=="sent"||n.status=="started"))n.status="timeout: no stop acknowledgement";o["commandStatus"]=n.status;o["commandBusy"]=n.command&&millis()-n.commandAt<10000;for(int j=0;j<4;j++)if(n.seen[j]){o[keys[j]]["age"]=(millis()-n.seen[j])/1000;JsonDocument x;deserializeJson(x,n.data[j]);o[keys[j]]["data"]=x;}}String s;serializeJson(d,s);return s;}
void state(){respond(200,snapshot());}
bool sendMeshCommand(int id,const char* command,uint32_t q,int via=0){
 if(!radioReady||id<1||id>2||via<0||via>2||via==id)return false;
 JsonDocument d;d["cmd"]=command;d["id"]=id;d["q"]=q;if(!strcmp(command,"vibrate"))d["ms"]=5000;
 String body;serializeJson(d,body);char payload[241];size_t n=Mesh::encode(payload,sizeof payload,3,meshBoot,++meshSequence,0,body.c_str(),body.length());if(!n)return false;
 uint8_t frame[245];frame[0]=via;frame[1]=0;frame[2]=3;frame[3]=0;frame[4]=n;memcpy(frame+5,payload,n);
 radio.standby();received=false;int code=radio.transmit(frame,n+5);listen();
 return code==RADIOLIB_ERR_NONE;
}
void acceptMesh(const uint8_t* bytes,size_t len,float rssi,float snr){
 if(len<5||len>245||bytes[4]+5!=len||(bytes[0]!=0&&bytes[0]!=3)||bytes[1]||bytes[3]||bytes[2]<1||bytes[2]>2){errors++;return;}
 String text;for(size_t i=5;i<len;i++)text+=char(bytes[i]);Mesh::Packet packet;
 if(!Mesh::parse(text.c_str(),text.length(),packet)||packet.origin>2||!Mesh::validLink(packet,bytes[2])){errors++;return;}
 JsonDocument d;if(deserializeJson(d,packet.body,packet.length)||int(d["id"]|0)!=packet.origin){errors++;return;}
 const char* type=d["type"]|"";int slot=!strcmp(type,"env")?0:!strcmp(type,"imu")?1:!strcmp(type,"gps")?2:!strcmp(type,"health")?3:-1;
 if(slot<0&&strcmp(type,"ack")){errors++;return;}
 if(meshDropDirect==packet.origin&&packet.hop==0)return;
 Node &n=nodes[packet.origin-1];
 if(gatewayCache.duplicate(packet,millis())){meshDuplicates++;n.duplicates++;return;}
 if(slot>=0){
  if(n.boot[slot]==packet.boot&&n.seq[slot]>=packet.seq)return;
  n.boot[slot]=packet.boot;n.seq[slot]=packet.seq;
  n.rssi=rssi;n.snr=snr;n.hop=packet.hop;n.via=packet.hop?bytes[2]:0;
  if(packet.hop)n.relayed++;else n.direct++;
  auto m=d["_mesh"].to<JsonObject>();m["boot"]=packet.boot;m["message"]=packet.seq;m["hop"]=packet.hop;m["via"]=n.via;m["rssi"]=rssi;m["snr"]=snr;
  n.data[slot]="";serializeJson(d,n.data[slot]);n.seen[slot]=millis();packets++;
  Serial.printf("RX origin=%u via=%u hop=%u seq=%lu type=%s\n",packet.origin,n.via,packet.hop,(unsigned long)packet.seq,type);
 }else if(uint32_t(d["q"]|uint32_t(0))==n.command){n.status=d["status"]|"unknown";n.ackHop=d["receivedHop"]|packet.hop;Serial.printf("ACK node=%u via=%u status=%s receivedHop=%u\n",packet.origin,packet.hop?bytes[2]:0,n.status.c_str(),n.ackHop);}
}
void vibrate(){
 if(server.header("X-Bench-Token")!=csrf){respond(403,"{\"error\":\"Reload this dashboard\"}");return;}
 int id=server.arg("id").toInt();if(id<1||id>2){respond(400,"{\"error\":\"Invalid tracker\"}");return;}
 Node &n=nodes[id-1];if(!radioReady||!online(n)){respond(409,"{\"error\":\"Radio or tracker offline\"}");return;}
 if(n.command&&millis()-n.commandAt<10000){respond(429,"{\"error\":\"Wait 10 seconds between commands\"}");return;}
 uint32_t seq=esp_random();if(!seq)seq=1;
 if(!sendMeshCommand(id,"vibrate",seq)){respond(500,"{\"error\":\"Radio transmit failed\"}");return;}
 n.command=seq;n.commandAt=millis();n.status="sent";respond(200,"{\"status\":\"Sent; awaiting tracker acknowledgement\"}");
}
void setup(){
 Serial.begin(115200);delay(700);meshBoot=esp_random();if(!meshBoot)meshBoot=1;SPI.begin(7,8,9,41);initializeRadio();
 csrf=String(esp_random(),HEX)+String(esp_random(),HEX);WiFi.mode(WIFI_AP_STA);WiFi.softAP(AP_SSID,AP_PASSWORD);Serial.println("DIRECT DASHBOARD http://192.168.4.1");WiFi.setSleep(false);WiFi.setHostname("lora-tracker-bench");WiFi.begin(WIFI_SSID,WIFI_PASSWORD);
 const char* headers[]={"X-Bench-Token"};server.collectHeaders(headers,1);
 server.on("/",HTTP_GET,[]{String s=FPSTR(page);s.replace("TOKEN_VALUE",csrf);server.sendHeader("Cache-Control","no-store");server.send(200,"text/html",s);});server.on("/api/state",HTTP_GET,state);server.on("/api/vibrate",HTTP_POST,vibrate);server.begin();
}
void loop(){
 if(meshDropDirect&&int32_t(millis()-meshDropUntil)>=0)meshDropDirect=0;
 if(!radioReady&&uint32_t(millis()-lastRadioRecovery)>=2000){lastRadioRecovery=millis();radioRecoveries++;initializeRadio();}
 if(radioReady&&(received||(radio.getIrqFlags()&RADIOLIB_SX126X_IRQ_RX_DONE))){received=false;uint8_t bytes[255]={};size_t len=radio.getPacketLength();int err=radio.readData(bytes,min(len,sizeof(bytes)));float rssi=radio.getRSSI(),snr=radio.getSNR();listen();Serial.printf("RAW len=%u err=%d head=%02X%02X%02X%02X%02X\n",unsigned(len),err,bytes[0],bytes[1],bytes[2],bytes[3],bytes[4]);
  if(!err)acceptMesh(bytes,len,rssi,snr);else errors++;
 }
 server.handleClient();
 static bool announced=false;if(WiFi.status()==WL_CONNECTED&&!announced){Serial.print("DASHBOARD http://");Serial.println(WiFi.localIP());announced=true;}if(WiFi.status()!=WL_CONNECTED&&strlen(WIFI_SSID)>0&&WiFi.softAPgetStationNum()==0&&millis()-lastWifi>60000){lastWifi=millis();announced=false;WiFi.reconnect();Serial.println("WIFI waiting for local network");}
 while(Serial.available()){char c=Serial.read();if(c=='\n'){if(console=="info"){Serial.printf("DASHBOARD radio=%d wifi=%d packets=%lu ip=",radioReady,WiFi.status(),(unsigned long)packets);Serial.println(WiFi.localIP());Serial.printf("WIFI rssi=%d apClients=%d RFswitch=%d irq=%lu\n",WiFi.RSSI(),WiFi.softAPgetStationNum(),digitalRead(38),(unsigned long)radio.getIrqFlags());}else if(console=="rxrestart"){radio.standby();received=false;radioReady=false;}else if(console.startsWith("meshdrop ")){int id=console.substring(9).toInt();if(id>=0&&id<=2){meshDropDirect=id;meshDropUntil=millis()+90000;Serial.printf("TEST drop direct node=%d for at most 90 seconds\n",id);}}else if(console.startsWith("ping ")){int id=0,via=0;int count=sscanf(console.c_str(),"ping %d via%d",&id,&via);if(count>=1&&id>=1&&id<=2&&via>=0&&via<=2&&via!=id){uint32_t q=esp_random();if(!q)q=1;if(sendMeshCommand(id,"ping",q,via)){nodes[id-1].command=q;nodes[id-1].commandAt=millis();nodes[id-1].status="sent";Serial.printf("PING node=%d via=%d q=%lu\n",id,via,(unsigned long)q);}}}else if(console=="state"){Serial.print("STATE ");Serial.println(snapshot());}console="";}else if(c!='\r'&&console.length()<40)console+=c;}
 delay(1);
}
