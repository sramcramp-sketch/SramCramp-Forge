#include <cstdio>
#include <algorithm>
#include <vector>
#include <cmath>
extern "C"{
void* oidnNewDevice(int);
void oidnSetDevice1i(void*,const char*,int);
void oidnCommitDevice(void*);
int oidnGetDeviceError(void*,const char**);
void* oidnNewFilter(void*,const char*);
void oidnSetFilter1b(void*,const char*,bool);
void oidnSetSharedFilterImage(void*,const char*,void*,int,size_t,size_t,size_t,size_t,size_t);
void oidnCommitFilter(void*);
void oidnExecuteFilter(void*);
void oidnReleaseFilter(void*);
void oidnReleaseDevice(void*);
}
int main(){
 const int w=1920,h=1080,n=w*h*3;
 std::vector<unsigned char> data(n);
 std::vector<float> in(n),out(n);
 auto dev=oidnNewDevice(1);oidnSetDevice1i(dev,"numThreads",6);oidnCommitDevice(dev);
 auto f=oidnNewFilter(dev,"RT");
 oidnSetSharedFilterImage(f,"color",in.data(),3,w,h,0,0,0);oidnSetSharedFilterImage(f,"output",out.data(),3,w,h,0,0,0);
 oidnSetFilter1b(f,"srgb",true);oidnCommitFilter(f);
 const char* msg;
 while(fread(data.data(),1,n,stdin)==n){
 for(int i=0;i<n;i++)in[i]=data[i]/255.f;
 oidnExecuteFilter(f);
 if(oidnGetDeviceError(dev,&msg)){fprintf(stderr,"%s",msg);return 1;}
 for(int i=0;i<n;i++)data[i]=std::clamp(int(0.5f+255*(out[i]*.976f+in[i]*.024f)),0,255);
 if(fwrite(data.data(),1,n,stdout)!=n)return 2;
 }
 oidnReleaseFilter(f);oidnReleaseDevice(dev);
}
