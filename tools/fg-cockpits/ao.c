// Sky visibility per vertex. in: header i32 nt,nv,nr f32 maxd,bias; nt*9 f32 triangles; nv*6 f32 (pos,normal). out: nv*5 f32:
// cosine-weighted openness within maxd (contact shading), then a least-squares fit a+b.w of "sees the sky" over the vertex's hemisphere.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
typedef struct{float lo[3],hi[3];int a,b;}Node; // leaf: a>=0 first,b count ; inner: a=-1,b=right child (left=self+1)
static float*T,*V,*O,maxd,bias;static int nt,nv,nr,*ix,nn;static Node*N;static float*C;static float (*D)[3];
static int ax;static int cmp(const void*p,const void*q){float a=C[*(int*)p*3+ax],b=C[*(int*)q*3+ax];return a<b?-1:a>b;}
static int build(int a,int n){int s=nn++;Node*k=&N[s];for(int j=0;j<3;j++){k->lo[j]=1e9;k->hi[j]=-1e9;}
 float cl[3]={1e9,1e9,1e9},ch[3]={-1e9,-1e9,-1e9};
 for(int i=a;i<a+n;i++)for(int j=0;j<3;j++){for(int v=0;v<3;v++){float x=T[ix[i]*9+v*3+j];if(x<k->lo[j])k->lo[j]=x;if(x>k->hi[j])k->hi[j]=x;}float c=C[ix[i]*3+j];if(c<cl[j])cl[j]=c;if(c>ch[j])ch[j]=c;}
 if(n<=4){k->a=a;k->b=n;return s;}
 ax=0;for(int j=1;j<3;j++)if(ch[j]-cl[j]>ch[ax]-cl[ax])ax=j;qsort(ix+a,n,sizeof(int),cmp);int h=n/2;build(a,h);int r=build(a+h,n-h);N[s].a=-1;N[s].b=r;return s;}
static float hit(const float*o,const float*d,float tm){float inv[3]={1/d[0],1/d[1],1/d[2]};int st[64],sp=0;st[sp++]=0;float best=tm;
 while(sp){Node*k=&N[st[--sp]];float t0=0,t1=best;int ok=1;for(int j=0;j<3;j++){float a=(k->lo[j]-o[j])*inv[j],b=(k->hi[j]-o[j])*inv[j];if(a>b){float t=a;a=b;b=t;}if(a>t0)t0=a;if(b<t1)t1=b;if(t0>t1){ok=0;break;}}
  if(!ok)continue;
  if(k->a<0){st[sp++]=k->b;st[sp++]=(int)(k-N)+1;continue;}
  for(int i=k->a;i<k->a+k->b;i++){float*p=T+ix[i]*9,e1[3],e2[3],q[3],s[3],r[3];for(int j=0;j<3;j++){e1[j]=p[3+j]-p[j];e2[j]=p[6+j]-p[j];s[j]=o[j]-p[j];}
   q[0]=d[1]*e2[2]-d[2]*e2[1];q[1]=d[2]*e2[0]-d[0]*e2[2];q[2]=d[0]*e2[1]-d[1]*e2[0];float det=e1[0]*q[0]+e1[1]*q[1]+e1[2]*q[2];if(fabsf(det)<1e-14f)continue;float f=1/det,u=f*(s[0]*q[0]+s[1]*q[1]+s[2]*q[2]);if(u<0||u>1)continue;
   r[0]=s[1]*e1[2]-s[2]*e1[1];r[1]=s[2]*e1[0]-s[0]*e1[2];r[2]=s[0]*e1[1]-s[1]*e1[0];float v=f*(d[0]*r[0]+d[1]*r[1]+d[2]*r[2]);if(v<0||u+v>1)continue;float t=f*(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2]);if(t>1e-5f&&t<best)best=t;}}
 return best;}
static int solve(double A[4][5]){for(int i=0;i<4;i++){int p=i;for(int r=i+1;r<4;r++)if(fabs(A[r][i])>fabs(A[p][i]))p=r;if(fabs(A[p][i])<1e-9)return 0;for(int c=0;c<5;c++){double t=A[i][c];A[i][c]=A[p][c];A[p][c]=t;}for(int r=0;r<4;r++)if(r!=i){double f=A[r][i]/A[i][i];for(int c=i;c<5;c++)A[r][c]-=f*A[i][c];}}return 1;}
static void*work(void*q){int k=(int)(long)q;for(int i=k;i<nv;i+=4){float*p=V+i*6,*n=p+3,o[3];for(int j=0;j<3;j++)o[j]=p[j]+n[j]*bias;double A[4][5];memset(A,0,sizeof A);double w=0,a=0;
  for(int r=0;r<nr;r++){float*d=D[r],c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<=.02f)continue;float t=hit(o,d,8.f);int sky=t>=8.f;w+=c;a+=c*(t>=maxd?1.:t/maxd*.9);double b[4]={1,d[0],d[1],d[2]};for(int x=0;x<4;x++){for(int y=0;y<4;y++)A[x][y]+=b[x]*b[y];A[x][4]+=b[x]*sky;}}
  for(int x=0;x<4;x++)A[x][x]+=.5;float*z=O+i*5;z[0]=w>0?a/w:1;if(solve(A))for(int x=0;x<4;x++)z[1+x]=A[x][4]/A[x][x];}return 0;}
int main(int c,char**v){FILE*f=fopen(v[1],"rb");int h[3];float g[2];fread(h,4,3,f);fread(g,4,2,f);nt=h[0];nv=h[1];nr=h[2];maxd=g[0];bias=g[1];T=malloc(nt*36L);V=malloc(nv*24L);O=calloc(nv,20);fread(T,36,nt,f);fread(V,24,nv,f);fclose(f);
 C=malloc(nt*12L);ix=malloc(nt*4L);N=malloc(sizeof(Node)*2L*(nt+1));D=malloc(nr*12L);for(int i=0;i<nt;i++){ix[i]=i;for(int j=0;j<3;j++)C[i*3+j]=(T[i*9+j]+T[i*9+3+j]+T[i*9+6+j])/3;}build(0,nt);
 for(int i=0;i<nr;i++){float z=1-(2*i+1.f)/nr,r=sqrtf(1-z*z),p=i*2.3999632f;D[i][0]=r*cosf(p);D[i][1]=r*sinf(p);D[i][2]=z;}
 pthread_t th[4];for(long k=0;k<4;k++)pthread_create(&th[k],0,work,(void*)k);for(int k=0;k<4;k++)pthread_join(th[k],0);f=fopen(v[2],"wb");fwrite(O,20,nv,f);fclose(f);return 0;}
