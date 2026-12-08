#include "../bench_test/line_buffer.h"
#include <cassert>
#include <cstring>
int main(){
 LineBuffer<8> b;
 assert(b.feed('\n')==LineState::None);
 for(char c: "motor\r")if(c)assert(b.feed(c)==LineState::None);
 assert(b.feed('\n')==LineState::Ready);assert(!strcmp(b.text(),"motor"));
 // Overflow must not execute a valid-looking command at the end of a rejected line.
 for(char c:"12345678motor")if(c)b.feed(c);
 assert(b.feed('\n')==LineState::Overflow);
 for(char c:"stop")if(c)b.feed(c);
 assert(b.feed('\n')==LineState::Ready);assert(!strcmp(b.text(),"stop"));
 for(char c:"1234567")if(c)b.feed(c);
 assert(b.feed('\n')==LineState::Ready);assert(!strcmp(b.text(),"1234567"));
 b.feed('g');b.feed('p');b.feed('s');assert(b.feed('\r')==LineState::None);
 assert(b.feed('\n')==LineState::Ready);assert(!strcmp(b.text(),"gps"));
}
