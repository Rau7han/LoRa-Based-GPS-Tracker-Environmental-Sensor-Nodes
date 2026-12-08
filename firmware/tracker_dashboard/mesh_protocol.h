#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
namespace Mesh {
constexpr size_t MAX_PACKET=240;
struct Packet {uint8_t origin=0,hop=0;uint32_t boot=0,seq=0;const char* body=nullptr;size_t length=0;};
inline bool hex(const char* p,size_t n,uint32_t& out){if(!n||n>8)return false;out=0;for(size_t i=0;i<n;i++){char c=p[i];unsigned v=c>='0'&&c<='9'?c-'0':c>='a'&&c<='f'?c-'a'+10:99;if(v>15)return false;out=(out<<4)|v;}return true;}
inline bool parse(const char* s,size_t n,Packet& p){
 if(n>MAX_PACKET||n<15||memcmp(s,"M1|",3))return false;
 size_t start=3;uint32_t fields[4]={};
 for(int i=0;i<4;i++){const char* end=(const char*)memchr(s+start,'|',n-start);if(!end||!hex(s+start,end-(s+start),fields[i]))return false;start=end-s+1;}
 if(fields[0]<1||fields[0]>3||!fields[1]||!fields[2]||fields[3]>1||start>=n||s[start]!='{')return false;
 p.origin=fields[0];p.boot=fields[1];p.seq=fields[2];p.hop=fields[3];p.body=s+start;p.length=n-start;return true;
}
inline bool validLink(const Packet& p,uint8_t source){return source>=1&&source<=3&&(p.hop==0?source==p.origin:source!=p.origin&&source<=2);}
inline size_t encode(char* out,size_t cap,uint8_t origin,uint32_t boot,uint32_t seq,uint8_t hop,const char* body,size_t n){
 if(origin<1||origin>3||!boot||!seq||hop>1)return 0;
 int head=snprintf(out,cap,"M1|%x|%lx|%lx|%x|",origin,(unsigned long)boot,(unsigned long)seq,hop);
 if(head<0||size_t(head)+n>MAX_PACKET||size_t(head)+n>=cap)return 0;
 memcpy(out+head,body,n);out[head+n]=0;return head+n;
}
struct Entry{uint32_t boot=0,seq=0,at=0;uint8_t origin=0;};
struct Cache{
 Entry entries[96];unsigned cursor=0;
 bool duplicate(const Packet& p,uint32_t now){for(auto& e:entries)if(e.origin==p.origin&&e.boot==p.boot&&e.seq==p.seq&&uint32_t(now-e.at)<180000)return true;auto& slot=entries[cursor];slot.boot=p.boot;slot.seq=p.seq;slot.at=now;slot.origin=p.origin;cursor=(cursor+1)%96;return false;}
};
}
