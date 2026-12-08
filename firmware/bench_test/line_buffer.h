#pragma once
#include <stddef.h>
enum class LineState { None, Ready, Overflow };
template<size_t N> class LineBuffer {
  static_assert(N>1,"line buffer too small");
  char buf[N]{};size_t used=0;bool dropping=false;
public:
  const char *text()const{return buf;}
  LineState feed(char c){
    if(c=='\r')return LineState::None;
    if(c=='\n'){
      if(dropping){dropping=false;used=0;buf[0]=0;return LineState::Overflow;}
      if(!used)return LineState::None;
      buf[used]=0;used=0;return LineState::Ready;
    }
    if(dropping)return LineState::None;
    if(static_cast<unsigned char>(c)<32 || static_cast<unsigned char>(c)>126)return LineState::None;
    if(used==N-1){dropping=true;return LineState::None;}
    buf[used++]=c;return LineState::None;
  }
};
