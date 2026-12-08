#include "../protocol.h"
#include <assert.h>
#include <string>
int main(){
 char b[256];Mesh::Packet p;const char* body="{\"id\":1}";
 auto n=Mesh::encode(b,sizeof b,1,123,5,0,body,strlen(body));
 assert(n&&Mesh::parse(b,n,p)&&p.origin==1&&p.boot==123&&p.seq==5);
 assert(Mesh::validLink(p,1)&&!Mesh::validLink(p,2));
 Mesh::Cache c;assert(!c.duplicate(p,10));assert(c.duplicate(p,20));
 p.hop=1;assert(c.duplicate(p,30)&&Mesh::validLink(p,2)&&!Mesh::validLink(p,1)&&!Mesh::validLink(p,3));
 p.boot++;assert(!c.duplicate(p,40));assert(!c.duplicate(p,180041));
 for(const char* bad:{"M1|1|1|1|2|{\"id\":1}","M1|1|0|1|0|{\"id\":1}","M1|4|1|1|0|{\"id\":1}","M1|1|xyz|1|0|{\"id\":1}","M1|1|123456789|1|0|{\"id\":1}","M1|1|1|0|0|{\"id\":1}","M2|1|1|1|0|{\"id\":1}"})assert(!Mesh::parse(bad,strlen(bad),p));
 char big[241];memset(big,'x',240);assert(!Mesh::encode(b,sizeof b,1,1,1,0,big,240));
 n=Mesh::encode(b,sizeof b,3,0xffffffff,0xffffffff,1,body,strlen(body));assert(n&&Mesh::parse(b,n,p)&&Mesh::validLink(p,1)&&Mesh::validLink(p,2));
 assert(!Mesh::encode(b,8,1,1,1,0,body,strlen(body)));
 Mesh::Cache wrap;p.origin=1;p.hop=0;p.boot=12;p.seq=4;p.body=body;p.length=strlen(body);
 assert(!wrap.duplicate(p,0xfffffff0));assert(wrap.duplicate(p,20));
 // Every truncation of a valid header must be rejected; parser never reads beyond n.
 n=Mesh::encode(b,sizeof b,1,123,5,0,body,strlen(body));
 for(size_t len=0;len<size_t(strchr(b,'{')-b)+1;len++)assert(!Mesh::parse(b,len,p));
 return 0;
}
