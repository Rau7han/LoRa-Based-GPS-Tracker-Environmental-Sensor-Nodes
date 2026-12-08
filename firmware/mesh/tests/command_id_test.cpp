#include <ArduinoJson.h>
#include <stdint.h>
#include <assert.h>
int main(){JsonDocument d;assert(!deserializeJson(d,"{\"q\":4294967295}"));assert(d["q"].is<uint32_t>());uint32_t q=d["q"]|uint32_t(0);assert(q==0xffffffff);JsonDocument ack;ack["q"]=d["q"];assert((ack["q"]|uint32_t(0))==q);return 0;}
