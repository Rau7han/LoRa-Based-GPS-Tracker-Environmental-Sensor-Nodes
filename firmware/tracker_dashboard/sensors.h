// LoRa Tracker bench firmware. See ../README.md before powering hardware.
// Target: Seeed nRF52 (Adafruit-based) 1.1.13, XIAO nRF52840 Sense Plus.
#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_TinyUSB.h>
#include <Adafruit_BME280.h>
#include <TinyGPSPlus.h>
#include <bluefruit.h>
#include "src/PDM/PDM.h"
#include <Adafruit_SPIFlash.h>
#include "line_buffer.h"
#include "imu_bus.h"
#include <ArduinoJson.h>
#ifndef TRACKER_ID
#define TRACKER_ID 1
#endif
void radioByte(char c);
void sendTelemetry();
void dashboardCommand(const char* s);
bool radioReady=false;
uint32_t radioOK=0;
volatile uint64_t micSquare=0;

#if !defined(TARGET_SEEED_XIAO_NRF52840_SENSE_PLUS)
#error Select Seeed XIAO nRF52840 Sense Plus in Seeed nRF52 Boards (not mbed).
#endif

// Plus physical D14/D15 are NOT Arduino indices 14/15 in this core.
HardwareSerial &GpsSerial = Serial2;
Adafruit_FlashTransport_QSPI flashTransport;
Adafruit_SPIFlash flash(&flashTransport);
Adafruit_BME280 bme;
TinyGPSPlus gps;
LineBuffer<192> consoleLine;
bool bmeOK=false, gpsEnabled=false, rawGPS=false, bleStarted=false, micRunning=false;
bool motorRunning=false;
uint32_t motorUntil=0, micUntil=0, gpsBytes=0, loraBytes=0, gpsLastByte=0;
volatile uint32_t micSamples=0;
volatile int32_t micMin=32767, micMax=-32768;
uint32_t gpsBaud=9600, loraBaud=9600;
constexpr uint8_t DRV=0x5A, IMU=0x6A;

bool rd(TwoWire &w,uint8_t addr,uint8_t reg,uint8_t *v,uint8_t n) {
  if(&w==&Wire1)return imuRead(addr,reg,v,n);
  w.beginTransmission(addr); w.write(reg);
  if(w.endTransmission(true)!=0) return false;
  if(w.requestFrom(addr,n)!=n) { while(w.available())w.read(); return false; }
  for(uint8_t i=0;i<n;i++)v[i]=w.read(); return true;
}
bool wr(TwoWire &w,uint8_t addr,uint8_t reg,uint8_t v) {
  if(&w==&Wire1)return imuWrite(addr,reg,v);
  w.beginTransmission(addr);w.write(reg);w.write(v);return w.endTransmission()==0;
}
void motorStop() {
  if(motorRunning) { bool a=wr(Wire,DRV,0x02,0),b=wr(Wire,DRV,0x01,0x40);if(!a||!b)Serial.println("FAIL motor stop I2C: switch peripheral power OFF now"); }
  motorRunning=false;
}
void pollIO() {
  if(gpsEnabled) for(unsigned i=0;i<256 && GpsSerial.available();i++) {
    char c=GpsSerial.read();gps.encode(c);gpsBytes++;gpsLastByte=millis();
    if(rawGPS && Serial && Serial.availableForWrite()>0)Serial.write(c);
  }
  for(unsigned i=0;i<256 && Serial1.available();i++) {
    char c=Serial1.read();loraBytes++;
    radioByte(c);
  }
  if(motorRunning && int32_t(millis()-motorUntil)>=0) {
    motorStop(); Serial.println("MOTOR stopped (timed pulse). Confirm motion by observation.");
  }
  if(micRunning && int32_t(millis()-micUntil)>=0) {
    PDM.end();micRunning=false;digitalWrite(PIN_PDM_PWR,LOW);
    Serial.print("MIC samples=");Serial.print(micSamples);
    Serial.print(" min=");Serial.print(micMin);Serial.print(" max=");Serial.println(micMax);
    Serial.println("Clap during test; varying samples show capture, not acoustic calibration.");
  }
}
void serviceWait(uint32_t ms) { uint32_t t=millis();while(millis()-t<ms){pollIO();delay(1);} }
void scan(TwoWire &w,const char *label) {
  Serial.println(label);int count=0;
  for(uint8_t a=8;a<120;a++){w.beginTransmission(a);if(w.endTransmission()==0){Serial.print("  0x");Serial.println(a,HEX);count++;}pollIO();}
  Serial.print("I2C ACK count=");Serial.println(count);
}
void bmeTest() {
  uint8_t id=0;
  if(!rd(Wire,0x76,0xD0,&id,1)||id!=0x60){bmeOK=false;Serial.println("FAIL BME280 expected ID 0x60 at 0x76");return;}
  if(!bmeOK) bmeOK=bme.begin(0x76,&Wire);
  if(!bmeOK){Serial.println("FAIL BME280 initialization");return;}
  float t=bme.readTemperature(),h=bme.readHumidity(),p=bme.readPressure()/100.0f;
  Serial.print("BME C=");Serial.print(t);Serial.print(" RH%=");Serial.print(h);Serial.print(" hPa=");Serial.println(p);
  Serial.println(isfinite(t)&&isfinite(h)&&isfinite(p)&&t>=-40&&t<=85&&h>=0&&h<=100&&p>=300&&p<=1100 ? "PASS BME communication/range; compare against reference instrument" : "FAIL BME sample range");
}
void drvTest() {
  uint8_t s=0;
  if(!rd(Wire,DRV,0,&s,1)){Serial.println("FAIL DRV2605L missing at 0x5A");return;}
  Serial.print("DRV status=0x");Serial.println(s,HEX);
  Serial.println((s>>5)==7 && !(s&3) ? "PASS DRV2605L ID/no latched OC or thermal fault; motor untested" : "FAIL DRV ID/fault; inspect hardware");
}
void motorTest() {
  uint8_t s=0;
  if(!rd(Wire,DRV,0,&s,1)||(s>>5)!=7||(s&3)){Serial.println("FAIL motor inhibited: driver missing/fault");return;}
  // TI SLOS854D: ERM open-loop average full-scale = 0.02159 * OD_CLAMP.
  // 138 => 2.979 V average, below motor 3.0 V rating. No library/autocal overdrive.
  bool ok=wr(Wire,DRV,0x01,0x00);
  serviceWait(2);
  ok=wr(Wire,DRV,0x02,0)&&ok;
  ok=wr(Wire,DRV,0x1A,0x36)&&ok; // ERM (N_ERM_LRA=0)
  ok=wr(Wire,DRV,0x1D,0xA8)&&ok; // unsigned RTP, ERM_OPEN_LOOP=1
  ok=wr(Wire,DRV,0x17,138)&&ok;
  ok=wr(Wire,DRV,0x01,0x05)&&ok; // real-time playback
  motorRunning=true;motorUntil=millis()+5000;
  if(!ok||!wr(Wire,DRV,0x02,255)){motorStop();Serial.println("FAIL motor register write");return;}
  Serial.println("MOTOR 5000 ms ERM pulse; stop cancels. Verify motion/current manually.");
}
void gpsTest() {
  Serial.print("GPS enabled=");Serial.print(gpsEnabled);Serial.print(" baud=");Serial.println(gpsBaud);
  Serial.print("bytes=");Serial.print(gpsBytes);Serial.print(" checksum passed=");Serial.print(gps.passedChecksum());Serial.print(" failed=");Serial.println(gps.failedChecksum());
  if(!gpsEnabled){Serial.println("BLOCKED: NFC GPIO mux not enabled; see README");return;}
  if(!gpsBytes || millis()-gpsLastByte>3000){Serial.println("WAIT/FAIL no recent GPS bytes: check rail, baud and RX connection");return;}
  if(!gps.passedChecksum()){Serial.println("WAIT/FAIL no checksum-valid NMEA yet");return;}
  Serial.print("satellites=");Serial.println(gps.satellites.value());
  if(gps.location.isValid() && gps.location.age()<3000) {
    Serial.print("PASS fresh fix lat=");Serial.print(gps.location.lat(),6);Serial.print(" lon=");Serial.println(gps.location.lng(),6);
  } else Serial.println("PASS UART/NMEA; WAIT for outdoor satellite fix (antenna not yet proven)");
}
void imuTest() {
  uint8_t id=0,v[12];
  if(!rd(Wire1,IMU,0x0F,&id,1)||id!=0x6A){Serial.println("FAIL IMU WHO_AM_I; expected LSM6DS3TR-C 0x6A on internal Wire1/0x6A");return;}
  if(!wr(Wire1,IMU,0x12,0x44)||!wr(Wire1,IMU,0x10,0x40)||!wr(Wire1,IMU,0x11,0x40)){Serial.println("FAIL IMU setup");return;}
  serviceWait(30);
  if(!rd(Wire1,IMU,0x22,v,12)){Serial.println("FAIL IMU data read");return;}
  Serial.print("IMU gyro dps / acceleration g: ");
  for(int i=0;i<6;i++){int16_t raw=int16_t(uint16_t(v[2*i])|(uint16_t(v[2*i+1])<<8));Serial.print(raw*(i<3?0.00875f:0.000061f),4);Serial.print(' ');}Serial.println();
  Serial.println("PASS IMU identity/read; rotate board and repeat to verify response");
}
void flashTest() {
  if(!flash.begin()){Serial.println("FAIL onboard flash identification (chip may need library support)");return;}
  uint8_t b[16];uint32_t count=flash.readBuffer(0,b,sizeof(b));
  Serial.print("FLASH JEDEC=0x");Serial.print(flash.getJEDECID(),HEX);Serial.print(" bytes read=");Serial.println(count);
  Serial.println(count==sizeof(b)?"PASS flash ID/read; no erase/write test performed":"FAIL flash read");
}
void batteryTest() {
  digitalWrite(VBAT_ENABLE,LOW);analogReadResolution(12);analogReference(AR_INTERNAL_3_0);serviceWait(10);
  uint32_t sum=0;for(int i=0;i<16;i++)sum+=analogRead(PIN_VBAT);
  digitalWrite(VBAT_ENABLE,HIGH);
  // Plus schematic R16=1M, R17=499k. ADC nominal 3.0 V full scale.
  float v=(sum/16.0f)*3.0f/4095.0f*(1499.0f/499.0f);
  Serial.print("BAT estimate V=");Serial.println(v,3);
  Serial.println("Compare with DMM; USB/no battery can give misleading readings. Not a charging/protection test.");
}
void micReceive() {
 int16_t b[128];
 while(PDM.available()>0){int n=PDM.available();if(n>int(sizeof(b)))n=sizeof(b);n=PDM.read(b,n);if(n<=0)break;
  for(int i=0;i<n/2;i++){if(b[i]<micMin)micMin=b[i];if(b[i]>micMax)micMax=b[i];micSquare+=int32_t(b[i])*int32_t(b[i]);}micSamples+=n/2;
 }
}
void micTest() {
  if(micRunning)return;
  micSamples=0;micMin=32767;micMax=-32768;digitalWrite(PIN_PDM_PWR,HIGH);serviceWait(10);
  PDM.onReceive(micReceive);
  if(!PDM.begin(1,16000)){digitalWrite(PIN_PDM_PWR,LOW);Serial.println("FAIL PDM start");return;}
  micRunning=true;micUntil=millis()+3600000;Serial.println("MIC continuous PCM level capture");
}
void leds() {
  const uint8_t pins[]={LED_RED,LED_GREEN,LED_BLUE};
  for(auto p:pins){digitalWrite(p,LOW);serviceWait(350);digitalWrite(p,HIGH);}
  Serial.println("LED sequence complete: visually confirm red/green/blue (active-low)");
}
void status() {
  Serial.println("LoRa Tracker BENCH / no hardware PASS inferred from compilation");
  Serial.print("uptime ms=");Serial.println(millis());
  Serial.print("UICR NFCPINS=0x");Serial.println(NRF_UICR->NFCPINS,HEX);
  Serial.print("PSELRESET[0/1]=0x");Serial.print(NRF_UICR->PSELRESET[0],HEX);Serial.print(" / 0x");Serial.println(NRF_UICR->PSELRESET[1],HEX);
  if(NRF_UICR->PSELRESET[0]!=18||NRF_UICR->PSELRESET[1]!=18)Serial.println("BLOCKED switch/standby claim: external P0.18 reset not configured");
  Serial.print("LoRa baud=");Serial.print(loraBaud);Serial.print(" RX bytes=");Serial.println(loraBytes);
  gpsTest();
}
void help() {
 Serial.println("Commands (newline): help status all i2c bme drv gps gpsraw on|off imu flash battery led mic ble motor stop");
 Serial.println("lorareset: pulses module RESET_N. lora: sends AT and AT+VER=? only. lorabaud 9600|115200; gpsbaud 9600|115200");
 Serial.println("radio AT...: explicit AT passthrough; can transmit/change settings. Fit antenna and choose legal band first.");
 Serial.println("all excludes motor, BLE advertising and RF TX. Switch/charger/3V3 need manual measurements.");
}
void command(const char *s) {
 if(motorRunning)motorStop(); // Do not defer stop behind another diagnostic.
 if(!strcmp(s,"help"))help();
 else if(!strcmp(s,"status"))status();
 else if(!strcmp(s,"i2c")){scan(Wire,"Carrier: expect 0x76 BME280, 0x5A DRV2605L");scan(Wire1,"Internal sensor bus");}
 else if(!strcmp(s,"bme"))bmeTest();
 else if(!strcmp(s,"drv"))drvTest();
 else if(!strcmp(s,"motor"))motorTest();
 else if(!strcmp(s,"gps"))gpsTest();
 else if(!strcmp(s,"gpsraw on"))rawGPS=true;
 else if(!strcmp(s,"gpsraw off"))rawGPS=false;
 else if(!strcmp(s,"imu"))imuTest();
 else if(!strcmp(s,"flash"))flashTest();
 else if(!strcmp(s,"battery"))batteryTest();
 else if(!strcmp(s,"led"))leds();
 else if(!strcmp(s,"mic"))micTest();
 else if(!strcmp(s,"lorareset")){digitalWrite(D0,LOW);pinMode(D0,OUTPUT);serviceWait(20);pinMode(D0,INPUT_PULLUP);Serial.println("LoRa reset released; wait for READY, then lora");}
 else if(!strcmp(s,"lora")){Serial.println("LoRa query response follows (OK/version expected)");Serial1.print("AT\r\n");serviceWait(300);Serial1.print("AT+VER=?\r\n");}
 else if(!strcmp(s,"lorabaud 9600")||!strcmp(s,"lorabaud 115200")){Serial1.end();loraBaud=atoi(s+9);Serial1.begin(loraBaud);Serial.println("LoRa HOST baud changed; module settings unchanged");}
 else if(!strcmp(s,"gpsbaud 9600")||!strcmp(s,"gpsbaud 115200")){if(gpsEnabled){GpsSerial.end();gpsBaud=atoi(s+8);gps=TinyGPSPlus();gpsBytes=0;GpsSerial.begin(gpsBaud);}}
 else if(!strncmp(s,"radio AT",8)){Serial1.print(s+6);Serial1.print("\r\n");Serial.println("AT command sent; inspect response, not assumed successful");}
 else if(!strcmp(s,"ble")) {
   if(!bleStarted){Bluefruit.begin();Bluefruit.setName("LoRa-Tracker-Bench");Bluefruit.Advertising.addFlags(BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE);Bluefruit.Advertising.addName();bleStarted=true;}
   Bluefruit.Advertising.start(60);Serial.println("BLE advertising 60 s: verify LoRa-Tracker-Bench with phone scanner");
 }
 else if(!strcmp(s,"stop")){motorStop();if(micRunning){PDM.end();micRunning=false;digitalWrite(PIN_PDM_PWR,LOW);}if(bleStarted)Bluefruit.Advertising.stop();rawGPS=false;Serial.println("Stopped motor/mic/BLE/raw GPS; radio's own operations require its AT stop command");}
 else if(!strcmp(s,"all")){status();scan(Wire,"Carrier I2C");bmeTest();drvTest();imuTest();flashTest();batteryTest();leds();command("lora");micTest();}
 else Serial.println("Unknown command; type help");
}
void sensorSetup() {
 Serial.begin(115200);uint32_t t=millis();while(!Serial && millis()-t<3000)delay(10);
 // Fail early if a different variant mapped these pins; never drive Arduino 14/15 as GPS.
 if(g_ADigitalPinMap[PIN_NFC1]!=9 || g_ADigitalPinMap[PIN_NFC2]!=10){Serial.println("FATAL variant GPS mapping mismatch");while(true)delay(100);}
 pinMode(D0,INPUT_PULLUP); // release LoRa RESET_N; reset only with physical reset/power cycle
 pinMode(PIN_CHARGING_CURRENT,INPUT); // Seeed default low-current mode; do not select high charge current
 pinMode(VBAT_ENABLE,OUTPUT);digitalWrite(VBAT_ENABLE,HIGH);
 const uint8_t ledPins[]={LED_RED,LED_GREEN,LED_BLUE};
 for(auto p:ledPins){pinMode(p,OUTPUT);digitalWrite(p,HIGH);}
 pinMode(PIN_LSM6DS3TR_C_POWER,OUTPUT);NRF_P1->PIN_CNF[8]=(GPIO_PIN_CNF_DIR_Output<<GPIO_PIN_CNF_DIR_Pos)|(GPIO_PIN_CNF_INPUT_Disconnect<<GPIO_PIN_CNF_INPUT_Pos)|(GPIO_PIN_CNF_DRIVE_H0H1<<GPIO_PIN_CNF_DRIVE_Pos);digitalWrite(PIN_LSM6DS3TR_C_POWER,HIGH);
 pinMode(PIN_PDM_PWR,OUTPUT);digitalWrite(PIN_PDM_PWR,LOW);delay(20);
 Wire.begin();Wire.setClock(100000);Wire1.end();imuRelease(PIN_WIRE1_SDA);imuRelease(PIN_WIRE1_SCL);
 wr(Wire,DRV,0x02,0);wr(Wire,DRV,0x01,0x40);
 Serial1.begin(loraBaud);
 gpsEnabled=(NRF_UICR->NFCPINS&1)==0;
 if(gpsEnabled)GpsSerial.begin(gpsBaud);
 help();status();
}
void benchLoop() {
 pollIO();
 while(Serial.available()) {
   auto state=consoleLine.feed(char(Serial.read()));
   if(state==LineState::Ready)command(consoleLine.text());
   else if(state==LineState::Overflow)Serial.println("ERROR command too long: discarded entire line");
 }
 delay(1);
}
