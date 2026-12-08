#pragma once
#include "mesh_protocol.h"
#include <Adafruit_LittleFS.h>
#include <InternalFileSystem.h>
uint8_t nodeId=0;
uint32_t meshBoot=0,meshSequence=0,meshRelays=0,meshDuplicates=0,meshDrops=0,meshTx=0,meshTxErrors=0;
Mesh::Cache meshCache;
struct Outgoing {String data;uint16_t target=0;uint32_t due=0;};
Outgoing meshQueue[8];bool meshBusy=false;uint32_t meshDeadline=0,meshNextTx=0;
bool identityReady=false;
uint32_t bootRandom(){
 uint32_t v=0;NRF_RNG->CONFIG=1;NRF_RNG->TASKS_START=1;
 for(int i=0;i<4;i++){NRF_RNG->EVENTS_VALRDY=0;uint32_t t=millis();while(!NRF_RNG->EVENTS_VALRDY&&millis()-t<100)delay(1);v=(v<<8)^(NRF_RNG->VALUE&255);}
 NRF_RNG->TASKS_STOP=1;return v?v:1;
}
void loadIdentity(){InternalFS.begin();Adafruit_LittleFS_Namespace::File f(InternalFS);if(f.open("/mesh-node",Adafruit_LittleFS_Namespace::FILE_O_READ)){int v=f.read();if(v==1||v==2)nodeId=v;f.close();}}
bool identityCommand(const char* line){
 if(strcmp(line,"node 1")&&strcmp(line,"node 2"))return false;
 Adafruit_LittleFS_Namespace::File f(InternalFS);InternalFS.remove("/mesh-node");
 if(f.open("/mesh-node",Adafruit_LittleFS_Namespace::FILE_O_WRITE)){uint8_t v=line[5]-'0';bool ok=f.write(&v,1)==1;f.close();if(ok){Serial.println("Node ID saved; restarting");delay(100);NVIC_SystemReset();}}
 Serial.println("ERROR saving node identity");return true;
}
bool enqueueMesh(uint16_t target,const String& body,uint32_t delayMs){
 if(body.length()>Mesh::MAX_PACKET){meshDrops++;return false;}
 for(auto& item:meshQueue)if(!item.data.length()){item.data=body;item.target=target;item.due=millis()+delayMs;return true;}
 meshDrops++;return false;
}
String meshEnvelope(const String& body,uint8_t origin,uint32_t boot,uint32_t seq,uint8_t hop){char b[241];size_t n=Mesh::encode(b,sizeof b,origin,boot,seq,hop,body.c_str(),body.length());return n?String(b):String();}
void meshSend(const String& body){
 String frame=meshEnvelope(body,nodeId,meshBoot,++meshSequence,0);
 if(!frame.length()){meshDrops++;Serial.println("MESH oversized payload rejected");return;}
 enqueueMesh(0,frame,random(20,160));
}
void meshPump(){
 if(meshBusy){if(int32_t(millis()-meshDeadline)>=0){meshBusy=false;meshTxErrors++;meshNextTx=millis()+250;}else return;}
 if(!radioReady||int32_t(millis()-meshNextTx)<0)return;
 for(auto& item:meshQueue)if(item.data.length()&&int32_t(millis()-item.due)>=0){
  Serial1.print("AT+SEND=");Serial1.print(item.target);Serial1.print(',');Serial1.print(item.data.length());Serial1.print(',');Serial1.print(item.data);Serial1.print('\r');
  meshTx++;Serial.printf("MESH TX dest=%u bytes=%u\n",item.target,unsigned(item.data.length()));item.data="";meshBusy=true;meshDeadline=millis()+2000;return;
 }
}
void meshStatus(){Serial.printf("MESH node=%u boot=%lu tx=%lu relays=%lu duplicates=%lu drops=%lu txErrors=%lu\n",nodeId,(unsigned long)meshBoot,(unsigned long)meshTx,(unsigned long)meshRelays,(unsigned long)meshDuplicates,(unsigned long)meshDrops,(unsigned long)meshTxErrors);}
