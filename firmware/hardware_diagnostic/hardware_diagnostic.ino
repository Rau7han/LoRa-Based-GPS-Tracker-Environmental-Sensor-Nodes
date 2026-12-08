// Non-transmitting diagnostic: bounded software I2C, no motor drive.
#include "sensors.h"
String modemReply;
void radioByte(char c){
 if(modemReply.length()<512)modemReply+=c;
 if(Serial)Serial.write(c);
}
void sendTelemetry(){}
void dashboardCommand(const char*){}
void stage(const char *s){Serial.print("\nTEST ");Serial.println(s);Serial.flush();}
bool loraUartStarted=false;
void checkLoRa(){
 stage("LoRa UART AT check only; no RF transmission");
 for(uint32_t baud : {9600UL,115200UL}){
  if(loraUartStarted)Serial1.end();
  Serial1.begin(baud);loraUartStarted=true;delay(50);
  while(Serial1.available())Serial1.read();
  bool ok=false;
  for(int attempt=1;attempt<=3;attempt++){
   modemReply="";uint32_t before=loraBytes;
   Serial.printf("LORA baud=%lu attempt=%d\n",(unsigned long)baud,attempt);
   Serial1.print("AT\r");serviceWait(1000);
   Serial.printf("\nLORA received_bytes=%lu\n",(unsigned long)(loraBytes-before));
   String reply=modemReply;reply.trim();
   if(reply=="OK"||reply.endsWith("\nOK")){ok=true;break;}
  }
  if(ok){Serial.println("PASS LoRa modem AT response; RF link NOT tested");return;}
 }
 Serial.println("FAIL no recognized AT OK at 9600 or 115200; check peripheral supply, UART and reset");
}
void setup(){
 Serial.begin(115200);uint32_t t=millis();while(!Serial&&millis()-t<15000)delay(1);
 stage("START: battery disconnected; motor and RF transmission disabled");
 pinMode(PIN_CHARGING_CURRENT,INPUT);pinMode(VBAT_ENABLE,OUTPUT);digitalWrite(VBAT_ENABLE,HIGH);
 pinMode(D0,INPUT_PULLUP);
 for(auto p:{LED_RED,LED_GREEN,LED_BLUE}){pinMode(p,OUTPUT);digitalWrite(p,HIGH);}
 pinMode(PIN_LSM6DS3TR_C_POWER,OUTPUT);NRF_P1->PIN_CNF[8]=(GPIO_PIN_CNF_DIR_Output<<GPIO_PIN_CNF_DIR_Pos)|(GPIO_PIN_CNF_INPUT_Disconnect<<GPIO_PIN_CNF_INPUT_Pos)|(GPIO_PIN_CNF_DRIVE_H0H1<<GPIO_PIN_CNF_DRIVE_Pos);digitalWrite(PIN_LSM6DS3TR_C_POWER,HIGH);
 pinMode(PIN_PDM_PWR,OUTPUT);digitalWrite(PIN_PDM_PWR,LOW);delay(20);
 stage("External I2C idle levels (both should be 1)");
 imuRelease(PIN_WIRE_SDA);imuRelease(PIN_WIRE_SCL);
 Serial.printf("SDA=%d SCL=%d\n",digitalRead(PIN_WIRE_SDA),digitalRead(PIN_WIRE_SCL));
 stage("DRV2605L identity/fault status; no motor pulse");drvTest();
 stage("BME280 identity");uint8_t id=0;
 bool found=rd(Wire,0x76,0xD0,&id,1);Serial.printf("BME ACK=%d ID=0x%02X expected=0x60\n",found,id);
 Serial.println("Environmental calibration/readings deferred until bus health is established.");
 stage("IMU identity and sample");imuRelease(PIN_WIRE1_SDA);imuRelease(PIN_WIRE1_SCL);imuTest();
 checkLoRa();
 stage("GPS UART, 6 seconds per baud; no coordinates printed");
 gpsEnabled=(NRF_UICR->NFCPINS&1)==0;
 Serial.printf("GPS GPIO enabled=%d\n",gpsEnabled);
 if(gpsEnabled){for(auto baud:{9600,115200}){gps=TinyGPSPlus();gpsBytes=0;gpsBaud=baud;GpsSerial.begin(baud);serviceWait(6000);Serial.printf("GPS baud=%lu bytes=%lu checksum=%lu sat=%lu fix=%d\n",(unsigned long)baud,(unsigned long)gpsBytes,(unsigned long)gps.passedChecksum(),(unsigned long)gps.satellites.value(),gps.location.isValid());GpsSerial.end();}}
 gpsEnabled=false;
 stage("PDM microphone 2 seconds");micTest();serviceWait(2000);PDM.end();micRunning=false;digitalWrite(PIN_PDM_PWR,LOW);Serial.printf("MIC samples=%lu min=%ld max=%ld\n",(unsigned long)micSamples,(long)micMin,(long)micMax);
 stage("Onboard flash read only");flashTest();
 stage("Battery ADC only; USB reading does not prove battery or charger health");batteryTest();
 stage("RGB LED visual sequence");leds();
 stage("DONE; RF link, motor, charger, regulator current and battery operation NOT tested");
}
uint32_t last=0;
void loop(){
 while(Serial.available()){auto state=consoleLine.feed(char(Serial.read()));if(state==LineState::Ready&&!strcmp(consoleLine.text(),"lora"))checkLoRa();}
if(millis()-last>5000){last=millis();Serial.println("DIAGNOSTIC alive; no RF transmission or motor drive");}delay(10);}
