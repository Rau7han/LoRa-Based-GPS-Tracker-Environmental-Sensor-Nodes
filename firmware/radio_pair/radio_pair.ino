// RYLR993_Lite two-board bench console. No automatic RF transmission.
#include <Arduino.h>
#include <Adafruit_TinyUSB.h>
#ifndef PAIR_NODE
#define PAIR_NODE 1
#endif
#if PAIR_NODE != 1 && PAIR_NODE != 2
#error PAIR_NODE must be 1 (TX) or 2 (RX)
#endif
#if !defined(TARGET_SEEED_XIAO_NRF52840_SENSE_PLUS)
#error Use the exact Seeed XIAO nRF52840 Sense Plus board target.
#endif
constexpr unsigned peer = PAIR_NODE==1 ? 2 : 1;
char line[192];size_t used=0;bool overflow=false, armed=false;
uint32_t batteryNext=0;
uint8_t batteryRemaining=0;
uint32_t batteryRun=0;
void banner(){
 Serial.print("PAIR node=");Serial.print(PAIR_NODE);
 Serial.print(" role=");Serial.print(PAIR_NODE==1?"TX":"RX");
 Serial.println(" UART=9600 D6=TX D7=RX RESET=D0");
 Serial.println("Commands: info | at AT... | reset | arm | disarm | send PAYLOAD | batterytest");
 Serial.println("Set/read back band, power and address before arm. No automatic send.");
}
void command(){
 if(!strcmp(line,"info"))banner();
 else if(!strcmp(line,"arm")){armed=true;Serial.println("ARMED: explicit send enabled");}
 else if(!strcmp(line,"disarm")){batteryRemaining=0;armed=false;Serial.println("DISARMED");}
 else if(!strcmp(line,"reset")){
  batteryRemaining=0;armed=false;digitalWrite(D0,LOW);pinMode(D0,OUTPUT);delay(20);pinMode(D0,INPUT_PULLUP);Serial.println("RESET released; DISARMED");
 }
 else if(!strcmp(line,"batterytest")){
  if(!armed){Serial.println("ERROR batterytest needs arm");return;}
  batteryRun=millis();batteryRemaining=12;batteryNext=millis()+15000;
  Serial.println("BATTERY TEST: 12 packets, 5 seconds apart, starts in 15 seconds; disconnect USB only, retain battery power");
 }
 else if(!strncmp(line,"at AT",5)){Serial1.print(line+3);Serial1.print('\r');}
 else if(!strncmp(line,"send ",5)){
  size_t len=strlen(line+5);
  if(!armed||len<1||len>48||strchr(line+5,',')){Serial.println("ERROR send needs arm and 1..48 comma-free ASCII bytes");return;}
  Serial1.print("AT+SEND=");Serial1.print(peer);Serial1.print(',');Serial1.print(len);Serial1.print(',');Serial1.print(line+5);Serial1.print('\r');
  Serial.print("REQUEST peer=");Serial.print(peer);Serial.print(" payload=");Serial.println(line+5);
 }
 else Serial.println("ERROR unknown command");
}
void setup(){
 Serial.begin(115200);
 pinMode(PIN_CHARGING_CURRENT,INPUT);
 pinMode(D0,INPUT_PULLUP);
 Serial1.begin(9600);
 uint32_t t=millis();while(!Serial && millis()-t<3000)delay(10);
 banner();
}
void loop(){
 if(armed&&batteryRemaining&&int32_t(millis()-batteryNext)>=0){
  char payload[48];snprintf(payload,sizeof(payload),"BAT-N%d-%lu-%u",PAIR_NODE,(unsigned long)batteryRun,13-batteryRemaining);
  Serial1.print("AT+SEND=");Serial1.print(peer);Serial1.print(',');Serial1.print(strlen(payload));Serial1.print(',');Serial1.print(payload);Serial1.print('\r');
  if(Serial){Serial.print("BATTERY TX ");Serial.println(payload);}
  batteryRemaining--;batteryNext=millis()+5000;
  if(!batteryRemaining){armed=false;if(Serial)Serial.println("BATTERY TEST COMPLETE; DISARMED");}
 }
 for(unsigned i=0;i<256&&Serial1.available();i++){
  int c=Serial1.read();if(Serial&&Serial.availableForWrite())Serial.write(c);
 }
 for(unsigned i=0;i<192&&Serial.available();i++){
  char c=Serial.read();if(c=='\r')continue;
  if(c=='\n'){
   if(overflow)Serial.println("ERROR oversized command discarded");
   else if(used){line[used]=0;command();}
   used=0;overflow=false;
  } else if(c>=32&&c<=126&&!overflow){if(used<sizeof(line)-1)line[used++]=c;else overflow=true;}
 }
 delay(1);
}
