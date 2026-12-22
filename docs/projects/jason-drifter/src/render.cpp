#include <cmath>
#include <algorithm>
using namespace std;
extern "C" void draw(int w,int h,unsigned char*im,float*depth,unsigned char*tex,float*verts,int*f,int n){
for(int k=0;k<n;k++,f+=3){
float *a=verts+8*f[0], *b=verts+8*f[1], *c=verts+8*f[2];
float bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
if(det>=-0.001)continue;
for(int y=max(0,int(min({a[1],b[1],c[1]})));y<=min(h-1,int(max({a[1],b[1],c[1]})));y++)
for(int x=max(0,int(min({a[0],b[0],c[0]})));x<=min(w-1,int(max({a[0],b[0],c[0]})));x++){
float u=((x-a[0])*cy-(y-a[1])*cx)/det,v=(bx*(y-a[1])-by*(x-a[0]))/det,r=1-u-v;
if(u<0||v<0||r<0)continue;
auto get=[&](int i){return a[i]*r+b[i]*u+c[i]*v;};
int j=y*w+x;float z=get(2);if(z<depth[j])continue;depth[j]=z;
float X=get(3),Y=get(4),Z=get(5);float l=1/sqrt(X*X+Y*Y+Z*Z+0.00001);
X*=l;Y*=l;Z*=l;
float key=max(0.f,-X*.55f+Y*.62f+Z*.56f),rim=pow(max(0.f,X*.77f+Y*.39f-Z*.51f),2.f),edge=pow(max(0.f,-X*.54f+Y*.5f-Z*.66f),2.f);
int tx=int(get(6)*2047),ty=int(get(7)*2047);
for(int i=0;i<3;i++){
float val=tex[(ty*2048+tx)*3+i]*(.52+.035*i+key*(.89-.095*i)+.12*Y)+rim*(91+i*54)+edge*(162-i*28);
im[3*j+i]=clamp(val,0.f,255.f);
}
}
}
}
// Soft occlusion for offline viewing, sampled only in the current frame.
extern "C" void occlusion(int w,int h,unsigned char*im,float*z,float scale,unsigned char*alpha) {
 const float c[12]={1,.866f,.5f,0,-.5f,-.866f,-1,-.866f,-.5f,0,.5f,.866f};
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){
 int j=y*w+x;if(z[j]<-900)continue;
 alpha[j]=255;
 float occ=0;
 for(int t=0;t<3;t++){
 float r=0.64f*(1<<t);
 for(int k=0;k<6;k++){
 int dx=round(scale*r*c[k]),dy=round(scale*r*c[k+3]);
 if(x-abs(dx)<0||x+abs(dx)>=w||y-abs(dy)<0||y+abs(dy)>=h)continue;
 float a=z[j+dy*w+dx]-z[j], b=z[j-dy*w-dx]-z[j];
 if(a<-900||b<-900)continue;
 float d=a/sqrt(r*r+a*a)+b/sqrt(r*r+b*b);
 occ+=max(0.f,d-.07f)*max(0.f,1-(abs(a)+abs(b))*.060f);
 }}
 for(int k=0;k<3;k++)im[j*3+k]*=max(.48f,1-occ*.045f);
 }}
