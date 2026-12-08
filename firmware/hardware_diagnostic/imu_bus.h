#pragma once
static uint8_t diagSDA=PIN_WIRE1_SDA, diagSCL=PIN_WIRE1_SCL;
// Bounded open-drain internal IMU bus. Avoid unbounded core TWIM waits.
static void imuLow(uint8_t p){digitalWrite(p,LOW);pinMode(p,OUTPUT);delayMicroseconds(5);}
static void imuRelease(uint8_t p){pinMode(p,INPUT_PULLUP);delayMicroseconds(5);}
static bool imuClock(){imuRelease(diagSCL);uint32_t t=micros();while(!digitalRead(diagSCL)){if(micros()-t>1000)return false;}return true;}
static void imuStop(){imuLow(diagSDA);imuClock();imuRelease(diagSDA);}
static bool imuStart(){imuRelease(diagSDA);if(!imuClock()||!digitalRead(diagSDA))return false;imuLow(diagSDA);imuLow(diagSCL);return true;}
static bool imuByte(uint8_t b){for(int i=7;i>=0;i--){if(b&(1<<i))imuRelease(diagSDA);else imuLow(diagSDA);if(!imuClock())return false;imuLow(diagSCL);}imuRelease(diagSDA);if(!imuClock())return false;bool ack=!digitalRead(diagSDA);imuLow(diagSCL);return ack;}
static bool imuReadByte(uint8_t &b,bool ack){b=0;imuRelease(diagSDA);for(int i=0;i<8;i++){if(!imuClock())return false;b=(b<<1)|digitalRead(diagSDA);imuLow(diagSCL);}if(ack)imuLow(diagSDA);else imuRelease(diagSDA);bool ok=imuClock();imuLow(diagSCL);imuRelease(diagSDA);return ok;}
static bool imuRead(uint8_t addr,uint8_t reg,uint8_t* v,uint8_t n){bool ok=imuStart()&&imuByte(addr<<1)&&imuByte(reg);imuStop();if(ok)ok=imuStart()&&imuByte((addr<<1)|1);for(uint8_t i=0;i<n&&ok;i++)ok=imuReadByte(v[i],i+1<n);imuStop();return ok;}
static bool imuWrite(uint8_t addr,uint8_t reg,uint8_t v){bool ok=imuStart()&&imuByte(addr<<1)&&imuByte(reg)&&imuByte(v);imuStop();return ok;}
