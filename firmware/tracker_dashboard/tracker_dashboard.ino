// Sensor telemetry and bounded motor control for the existing LoRa Tracker.
#include "sensors.h"
#include "mesh_runtime.h"
#undef TRACKER_ID
#define TRACKER_ID nodeId
String radioLine;
String pendingAck;
uint32_t lastCommand=0, lastMotor=0, nextPacket=0, sequence=0;
uint8_t page=0;
bool imuOK=false, drvOK=false, flashOK=false;
bool gpsLocked=false;
uint32_t gpsScanAt=0;
void sendText(const String &s){if(radioReady)meshSend(s);}
void radioByte(char c){
 if(c=='\r')return;
 if(c!='\n'){if(radioLine.length()<512)radioLine+=c;else radioLine="";return;}
 String line=radioLine;radioLine="";
 if(line.length()){Serial.print("MODEM ");Serial.println(line);}
 if(line=="OK"){radioOK++;if(meshBusy){meshBusy=false;meshNextTx=millis()+150;}}
 if(line.indexOf("ERROR")>=0){Serial.print("RADIO ");Serial.println(line);if(meshBusy){meshBusy=false;meshTxErrors++;meshNextTx=millis()+300;}}
 if(!line.startsWith("+RCV="))return;
 int first=line.indexOf(','),second=line.indexOf(',',first+1);
 if(second<0)return;
 int source=line.substring(5,first).toInt();int len=line.substring(first+1,second).toInt();
 if(source<1||source>3||len<1||len>240||line.length()<unsigned(second+1+len))return;
 String payload=line.substring(second+1,second+1+len);Mesh::Packet packet;
 if(!Mesh::parse(payload.c_str(),payload.length(),packet)||!Mesh::validLink(packet,source)||packet.origin==nodeId)return;
 JsonDocument d;if(deserializeJson(d,packet.body,packet.length))return;
 bool command=packet.origin==3;const char* kind=d["type"]|"";
 if(!command&&(int(d["id"]|0)!=packet.origin||(!strcmp(kind,"env")&&!d["q"].is<uint32_t>())||
    (strcmp(kind,"env")&&strcmp(kind,"imu")&&strcmp(kind,"gps")&&strcmp(kind,"health")&&strcmp(kind,"ack"))))return;
 if(command&&(int(d["id"]|0)<1||int(d["id"]|0)>2||!d["q"].is<uint32_t>()||
    (strcmp(d["cmd"]|"","ping")&&strcmp(d["cmd"]|"","vibrate"))))return;
 if(meshCache.duplicate(packet,millis())){meshDuplicates++;return;}
 if(!command||int(d["id"]|0)!=nodeId){
  if(packet.hop==0){String body=String(packet.body);String forwarded=meshEnvelope(body,packet.origin,packet.boot,packet.seq,1);
   if(forwarded.length()&&enqueueMesh(command?int(d["id"]):3,forwarded,random(450,1100))){meshRelays++;Serial.printf("MESH relay origin=%u seq=%lu\n",packet.origin,(unsigned long)packet.seq);}}
  return;
 }
 if(!strcmp(d["cmd"]|"","ping")){JsonDocument ack;ack["id"]=nodeId;ack["type"]="ack";ack["q"]=d["q"];ack["status"]="pong";ack["receivedHop"]=packet.hop;pendingAck="";serializeJson(ack,pendingAck);return;}
 uint32_t id=d["q"]|uint32_t(0);int target=d["id"]|0;
 if(target!=TRACKER_ID||!id||strcmp(d["cmd"]|"","vibrate")||int(d["ms"]|0)!=5000)return;
 JsonDocument ack;ack["id"]=TRACKER_ID;ack["type"]="ack";ack["q"]=id;
 if(id==lastCommand)ack["status"]="duplicate";
 else if(motorRunning||(lastMotor&&millis()-lastMotor<10000))ack["status"]="busy";
 else{
  lastCommand=id;motorTest();
  if(motorRunning){lastMotor=millis();ack["status"]="started";}else ack["status"]="driver_error";
 }
 pendingAck="";serializeJson(ack,pendingAck);
}
void sendTelemetry(){
 JsonDocument d;d["id"]=TRACKER_ID;d["q"]=++sequence;d["up"]=millis()/1000;
 if(page==0){
  d["type"]="env";d["ok"]=bmeOK;
  if(bmeOK){d["c"]=roundf(bme.readTemperature()*100)/100;d["rh"]=roundf(bme.readHumidity()*100)/100;d["hpa"]=roundf(bme.readPressure())/100;}
 }else if(page==1){
  d["type"]="imu";uint8_t v[12];bool ok=imuOK&&rd(Wire1,IMU,0x22,v,12);d["ok"]=ok;
  if(ok){auto a=d["gyro"].to<JsonArray>();auto b=d["acc"].to<JsonArray>();for(int i=0;i<6;i++){int16_t r=int16_t(uint16_t(v[2*i])|(uint16_t(v[2*i+1])<<8));float val=roundf(r*(i<3?.00875f:.000061f)*1000)/1000;(i<3?a:b).add(val);}}
 }else if(page==2){
  d["type"]="gps";d["nmea"]=gps.passedChecksum();d["baud"]=gpsBaud;d["sat"]=gps.satellites.value();bool fix=gps.location.isValid()&&gps.location.age()<10000;d["fix"]=fix;
  if(fix){d["lat"]=gps.location.lat();d["lon"]=gps.location.lng();if(gps.altitude.isValid())d["alt"]=gps.altitude.meters();if(gps.speed.isValid())d["kmh"]=gps.speed.kmph();}
 }else{
  d["type"]="health";d["drv"]=drvOK;d["motor"]=motorRunning;d["flash"]=flashOK;
  digitalWrite(VBAT_ENABLE,LOW);delay(2);analogReadResolution(12);analogReference(AR_INTERNAL_3_0);uint32_t sum=0;for(int i=0;i<8;i++)sum+=analogRead(PIN_VBAT);digitalWrite(VBAT_ENABLE,HIGH);d["bat"]=roundf(sum/8.f*3/4095*(1499.f/499)*1000)/1000;
  noInterrupts();uint32_t n=micSamples;uint64_t sq=micSquare;int lo=micMin,hi=micMax;micSamples=0;micSquare=0;micMin=32767;micMax=-32768;interrupts();
  d["mic"]=micRunning&&n>0;d["samples"]=n;if(n){d["rms"]=int(sqrt(double(sq)/n));d["peak"]=max(abs(lo),abs(hi));}
 }
 String text;serializeJson(d,text);sendText(text);page=(page+1)%4;
}
bool at(const String& s){uint32_t before=radioOK;Serial1.print(s);Serial1.print('\r');serviceWait(350);return radioOK>before;}
bool configureRadio(){
 bool awake=false;
 for(int i=0;i<3&&!awake;i++){awake=at("AT");if(!awake)serviceWait(200);}
 if(!awake)return false;
 return at("AT+MODE=0")&&at("AT+BAND=866000000")&&at("AT+PARAMETER=7,7,1,12")&&at(String("AT+ADDRESS=")+nodeId)&&at("AT+CRFOP=22");
}
void setup(){
 Serial.begin(115200);uint32_t waitStart=millis();while(!Serial&&millis()-waitStart<15000)delay(10);
 loadIdentity();meshBoot=bootRandom();randomSeed(meshBoot);identityReady=nodeId==1||nodeId==2;
 if(!identityReady){Serial.println("CONFIG REQUIRED: node 1 or node 2; radio disabled");return;}
 Serial.println("BOOT sensorSetup");sensorSetup();Serial.println("BOOT sensors configured");
 delay(120);uint8_t id=0;imuOK=rd(Wire1,IMU,0x0F,&id,1)&&id==0x6A;
 Serial.printf("IMU id=%02X sda=%d scl=%d\n",id,digitalRead(PIN_WIRE1_SDA),digitalRead(PIN_WIRE1_SCL));
 if(imuOK)imuOK=wr(Wire1,IMU,0x12,0x44)&&wr(Wire1,IMU,0x10,0x40)&&wr(Wire1,IMU,0x11,0x40);
 Serial.println("BOOT BME");bmeOK=bme.begin(0x76,&Wire);Serial.println("BOOT DRV");drvOK=rd(Wire,DRV,0,&id,1)&&(id>>5)==7&&!(id&3);Serial.println("BOOT flash");flashOK=flash.begin();Serial.println("BOOT mic");micTest();Serial.println("BOOT radio");
 radioReady=configureRadio();
 if(radioReady)at("AT+CRFOP=?");
 Serial.printf("DASHBOARD txPowerDbm=22 tracker=%d radio=%d bme=%d imu=%d drv=%d mic=%d\n",TRACKER_ID,radioReady,bmeOK,imuOK,drvOK,micRunning);
 nextPacket=millis()+TRACKER_ID*2000;gpsScanAt=millis();
}
void loop(){
 if(!identityReady){while(Serial.available()){auto st=consoleLine.feed(char(Serial.read()));if(st==LineState::Ready)identityCommand(consoleLine.text());}delay(1);return;}
 bool was=motorRunning;pollIO();meshPump();
 static uint32_t radioRetry=0;
 if(!radioReady&&millis()-radioRetry>10000){radioRetry=millis();radioReady=configureRadio();Serial.printf("RADIO retry ready=%d\n",radioReady);}
 if(was&&!motorRunning){JsonDocument d;d["id"]=TRACKER_ID;d["type"]="ack";d["q"]=lastCommand;d["status"]="stopped";pendingAck="";serializeJson(d,pendingAck);}
 if(pendingAck.length()){sendText(pendingAck);pendingAck="";nextPacket=millis()+4000;}
 if(gpsEnabled&&!gpsLocked){if(gps.passedChecksum())gpsLocked=true;else if(millis()-gpsScanAt>6000){GpsSerial.end();gpsBaud=gpsBaud==9600?115200:9600;gps=TinyGPSPlus();GpsSerial.begin(gpsBaud);gpsScanAt=millis();}}
 if(int32_t(millis()-nextPacket)>=0){sendTelemetry();nextPacket=millis()+5000+random(0,800);}
 static uint32_t retry=0;
 if(!imuOK&&millis()-retry>10000){retry=millis();uint8_t id=0;imuOK=rd(Wire1,IMU,0x0F,&id,1)&&id==0x6A;if(imuOK)imuOK=wr(Wire1,IMU,0x12,0x44)&&wr(Wire1,IMU,0x10,0x40)&&wr(Wire1,IMU,0x11,0x40);Serial.printf("IMU retry id=%02X ok=%d\n",id,imuOK);}
 if(!micRunning)micTest();
 while(Serial.available()){auto st=consoleLine.feed(char(Serial.read()));if(st==LineState::Ready){if(identityCommand(consoleLine.text())){}else if(!strcmp(consoleLine.text(),"mesh"))meshStatus();else if(!strcmp(consoleLine.text(),"info"))Serial.printf("DASHBOARD txPowerDbm=22 tracker=%d radio=%d motor=%d\n",TRACKER_ID,radioReady,motorRunning);else if(!strcmp(consoleLine.text(),"stop"))motorStop();else if(!strcmp(consoleLine.text(),"pins")){Serial.printf("GPIO power=%d cnf=%08lX out=%08lX sclcnf=%08lX sdacnf=%08lX twi=%lu\n",digitalRead(PIN_LSM6DS3TR_C_POWER),(unsigned long)NRF_P1->PIN_CNF[8],(unsigned long)NRF_P1->OUT,(unsigned long)NRF_P0->PIN_CNF[27],(unsigned long)NRF_P0->PIN_CNF[7],(unsigned long)NRF_TWIM1->ENABLE);}}}
 delay(1);
}
