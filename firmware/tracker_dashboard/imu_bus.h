#pragma once
// Bounded open-drain internal IMU bus. Avoid unbounded core TWIM waits.
static void imuLow(uint8_t p){digitalWrite(p,LOW);pinMode(p,OUTPUT);delayMicroseconds(5);}
static void imuRelease(uint8_t p){pinMode(p,INPUT_PULLUP);delayMicroseconds(5);}
static bool imuClock(){imuRelease(PIN_WIRE1_SCL);uint32_t t=micros();while(!digitalRead(PIN_WIRE1_SCL)){if(micros()-t>1000)return false;}return true;}
static void imuStop(){imuLow(PIN_WIRE1_SDA);imuClock();imuRelease(PIN_WIRE1_SDA);}
static bool imuStart(){imuRelease(PIN_WIRE1_SDA);if(!imuClock()||!digitalRead(PIN_WIRE1_SDA))return false;imuLow(PIN_WIRE1_SDA);imuLow(PIN_WIRE1_SCL);return true;}
static bool imuByte(uint8_t b){for(int i=7;i>=0;i--){if(b&(1<<i))imuRelease(PIN_WIRE1_SDA);else imuLow(PIN_WIRE1_SDA);if(!imuClock())return false;imuLow(PIN_WIRE1_SCL);}imuRelease(PIN_WIRE1_SDA);if(!imuClock())return false;bool ack=!digitalRead(PIN_WIRE1_SDA);imuLow(PIN_WIRE1_SCL);return ack;}
static bool imuReadByte(uint8_t &b,bool ack){b=0;imuRelease(PIN_WIRE1_SDA);for(int i=0;i<8;i++){if(!imuClock())return false;b=(b<<1)|digitalRead(PIN_WIRE1_SDA);imuLow(PIN_WIRE1_SCL);}if(ack)imuLow(PIN_WIRE1_SDA);else imuRelease(PIN_WIRE1_SDA);bool ok=imuClock();imuLow(PIN_WIRE1_SCL);imuRelease(PIN_WIRE1_SDA);return ok;}
static bool imuRead(uint8_t addr,uint8_t reg,uint8_t* v,uint8_t n){bool ok=imuStart()&&imuByte(addr<<1)&&imuByte(reg);imuStop();if(ok)ok=imuStart()&&imuByte((addr<<1)|1);for(uint8_t i=0;i<n&&ok;i++)ok=imuReadByte(v[i],i+1<n);imuStop();return ok;}
static bool imuWrite(uint8_t addr,uint8_t reg,uint8_t v){bool ok=imuStart()&&imuByte(addr<<1)&&imuByte(reg)&&imuByte(v);imuStop();return ok;}
