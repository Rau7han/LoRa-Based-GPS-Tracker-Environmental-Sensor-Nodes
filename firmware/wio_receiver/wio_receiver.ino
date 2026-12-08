// Receive-only Wio-SX1262 B2B / XIAO ESP32S3 diagnostic receiver.
#include <Arduino.h>
#include <SPI.h>
#include <RadioLib.h>
SX1262 radio = new Module(41,39,42,40);
volatile bool received=false;
bool ready=false;
uint8_t syncWord=0x12;
bool iq=false;
uint32_t count=0;
String command;
void IRAM_ATTR onReceive(){received=true;}
void status(){Serial.printf("WIO_RX ready=%d freq=866000000 sf=7 bw=125000 cr=5 preamble=12 sync=%02X iq=%d packets=%lu\n",ready,syncWord,iq,(unsigned long)count);}
bool check(int code,const char* operation){if(code!=RADIOLIB_ERR_NONE){Serial.printf("ERROR %s code=%d\n",operation,code);return false;}return true;}
void listen(){ready=check(radio.startReceive(),"startReceive");}
void setup(){
 Serial.begin(115200);uint32_t start=millis();while(!Serial&&millis()-start<3000)delay(10);
 SPI.begin(7,8,9,41);
 radio.tcxoVoltage=RadioLibTCXOVoltage_t::Voltage1V8;
 ConfigLoRa_t cfg;cfg.frequency=866000000;cfg.bandwidth=125000;cfg.spreadingFactor=7;cfg.codingRate=5;cfg.syncWord=syncWord;cfg.preambleLength=12;cfg.power=0;
 if(!check(radio.begin(cfg),"begin"))return;
 if(!check(radio.setDio2AsRfSwitch(true),"DIO2"))return;
 radio.setRfSwitchPins(38,RADIOLIB_NC);
 radio.setIrqAction(onReceive);listen();status();
}
void loop(){
 if(ready&&received){
  received=false;uint8_t data[255];size_t len=radio.getPacketLength();
  if(len>sizeof(data))len=sizeof(data);
  int code=radio.readData(data,len);float rssi=radio.getRSSI();float snr=radio.getSNR();
  if(code==RADIOLIB_ERR_NONE){
   count++;Serial.printf("PACKET n=%lu len=%u rssi=%.1f snr=%.1f hex=",(unsigned long)count,(unsigned)len,rssi,snr);
   for(size_t i=0;i<len;i++)Serial.printf("%02X",data[i]);
   Serial.print(" ascii=");for(size_t i=0;i<len;i++)Serial.write(data[i]>=32&&data[i]<=126?data[i]:'.');Serial.println();
   // Observed REYAX proprietary v0.4.8 frame: destination LE16,
   // source LE16, length U8, payload. Retain raw dump for other formats.
   if(len>=5 && size_t(data[4])+5==len){
    unsigned dest=data[0]|(unsigned(data[1])<<8),src=data[2]|(unsigned(data[3])<<8);
    Serial.printf("DATA source=%u destination=%u length=%u text=",src,dest,data[4]);
    for(size_t i=5;i<len;i++){if(data[i]>=32&&data[i]<=126)Serial.write(data[i]);else Serial.printf("\\x%02X",data[i]);}
    Serial.println();
   }
  }else Serial.printf("RX_ERROR code=%d len=%u rssi=%.1f snr=%.1f\n",code,(unsigned)len,rssi,snr);
  listen();
 }
 while(Serial.available()){
  char c=Serial.read();if(c=='\r')continue;
  if(c=='\n'){
   if(command=="info")status();
   else if(ready&&(command.startsWith("sync ")||command.startsWith("iq "))){
    radio.standby();received=false;
    if(command.startsWith("sync ")){char* end;unsigned long s=strtoul(command.c_str()+5,&end,16);if(*end==0&&s<=255){if(check(radio.setSyncWord(s),"sync"))syncWord=s;}}
    else if(command=="iq 0"||command=="iq 1"){bool v=command.endsWith("1");if(check(radio.invertIQ(v),"iq"))iq=v;}
    listen();status();
   }else Serial.println("Commands: info | sync HEX | iq 0/1; RX ONLY");
   command="";
  }else if(command.length()<48)command+=c;
 }
 delay(1);
}
