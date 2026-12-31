// V12  ·  Light above the cloud deck
// Original procedural artwork. Camera space only, with no geographic data.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using std::max;
using std::min;
using Byte = unsigned char;

struct Vec {
    float x, y, z;
    Vec operator+(Vec b) const { return {x+b.x,y+b.y,z+b.z}; }
    Vec operator-(Vec b) const { return {x-b.x,y-b.y,z-b.z}; }
    Vec operator*(float s) const { return {x*s,y*s,z*s}; }
    float dot(Vec b) const { return x*b.x+y*b.y+z*b.z; }
};
float sat(float x) { return std::clamp(x,0.f,1.f); }
float smooth(float x) { x=sat(x); return x*x*(3-2*x); }
float lerp(float a,float b,float t) { return a+(b-a)*t; }
Vec mix(Vec a,Vec b,float t) { return a+(b-a)*sat(t); }
float sq(float x) { return x*x; }

unsigned hash32(unsigned n) {
    n ^= n>>16; n *= 0x7feb352d;
    n ^= n>>15; n *= 0x846ca68b;
    return n^(n>>16);
}
float random01(unsigned n) { return (hash32(n)>>8)*(1.f/16777216); }
float samples[1<<18];
float noise(Vec p) {
    int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);
    float a=smooth(p.x-x),b=smooth(p.y-y),c=smooth(p.z-z);
    unsigned id=x+239*y+31019*z;
    auto line=[&](unsigned coord) {
        return lerp(samples[coord&262143],samples[(coord+1)&262143],a);
    };
    return lerp(lerp(line(id),line(id+239),b),
                lerp(line(id+31019),line(id+31258),b),c);
}
float fractal(Vec p,int terms,float decay=.5f) {
    float amplitude=1,sum=0;
    for(int i=0;i<terms;i++){
        sum+=amplitude*noise(p);
        p={1.66f*p.x-1.23f*p.y+7.f,1.23f*p.x+1.66f*p.y+23.f,p.z*2.07f+11.f};
        amplitude*=decay;
    }
    return sum;
}
constexpr Vec sun={.19f,.022f,1.f};
Vec sky(Vec ray) {
    float h=ray.y;
    float r=hypotf(ray.x-sun.x,h-sun.y);
    Vec color=mix({34,83,119},{2,10,26},powf(sat((h-.11f)/.7f),.7f));
    color=mix(color,{147,133,143},smooth((.24f-h)/.21f));
    color=mix(color,{250,137,78},smooth((.109f-h)/.12f));
    color=color+Vec{143,62,15}*expf(-r*4.3f);
    // High strands refract the orange light from below.
    float d=1.f/(.08f+max(.001f,h));
    Vec p={ray.x*d*1.04f,d*3,17.23f};
    p.y+=.86f*fractal(p*.72f,5);
    float silk=fractal(p,8,.6f);
    float w=sat((silk+.07f)*.82f)*smooth(h*13)*(.95f-smooth((h-.11f)*2.1f)*.85f);
    color=mix(color,Vec{249,144,102}+Vec{36,81,74}*silk,w*sat(1-h*1.94f)*.87f);
    float veil=fractal({ray.x*2.5f,h*48.f,57.5f},7,.57f);
    color=color+Vec{23,13,10}*(veil*expf(-max(.0f,h)*4));
    color=color+Vec{168,110,58}*expf(-r*14);
    // A broad band of high-altitude dust, receding into the blue.
    float sweep=h-.607f-ray.x*.292f+.042f*fractal({ray.x*4,h*4,99},6,.58f);
    float flecks=fractal({ray.x*7,h*12,41},8,.66f);
    color=color+Vec{16,25,33}*(expf(-fabsf(sweep)*9)*sat(.38f+flecks));
    return color;
}
// A group of lobes defines each cloud bank. Fine octaves erode their surfaces.
struct Puff { float x,y,z,rx,ry,rz; };
constexpr Puff leftBank[]={
    {-1.45f,-.19f,1.43f,.86f,.50f,.66f},
    {-.94f,-.20f,1.34f,.55f,.36f,.50f},
    {-.67f,-.28f,1.43f,.38f,.35f,.45f},
    {-.42f,-.49f,1.23f,.34f,.26f,.42f},
    {-1.07f,-.33f,.89f,.70f,.37f,.36f},
    {-.83f,-.55f,1.69f,.58f,.34f,.48f}
};
constexpr Puff rightBank[]={
    {1.31f,-.14f,1.26f,.48f,.42f,.42f},
    {.99f,-.22f,1.28f,.34f,.34f,.36f},
    {.95f,-.19f,1.02f,.44f,.32f,.5f},
    {.65f,-.42f,1.26f,.46f,.31f,.44f},
    {.82f,-.29f,1.57f,.25f,.31f,.29f},
    {1.12f,-.43f,.76f,.66f,.45f,.38f}
};
float volume(Vec p,bool near,int detail) {
    if(near) {
        float shape=-1e3f;
        const auto& bank=p.x<0 ? leftBank : rightBank;
        for(auto b:bank) {
            float dist=sq((p.x-b.x)/b.rx)+sq((p.y-b.y)/b.ry)+sq((p.z-b.z)/b.rz);
            shape=max(shape,(1-dist)*b.ry*.49f);
        }
        if(shape<-.16f) return shape;
        Vec q=p*6.2f+Vec{31,0,53};
        return shape+.12f*fractal(q,detail,.565f);
    }
    float height=-.48f-p.y + .23f*smooth((fabsf(p.x)-2)*.4f) - .19f*sat((4-p.z)*.68f);
    Vec q={p.x*.88f,p.y*1.07f,p.z*.88f};
    return height+.55f*fractal(q+Vec{9,101,37},detail,.57f);
}
struct Surface { Vec rgb; float alpha; };
Surface render(Vec ray,bool near,float jitter) {
    float r=hypotf(ray.x-sun.x,ray.y-sun.y);
    float forward=expf(-r*3.24f);
    Vec base=near?Vec{0,0,0}:sky(ray);
    if(ray.y>(near?.37f:.146f)) return {base,near?0.f:1.f};
    float unit=near?.2f:1;
    float z=(near?.40f:1.9f)+jitter*.023f*unit;
    float end=near?2.25f:32;
    float opacity=0;
    Vec color={};
    while(z<end && opacity<.997f) {
        Vec p=ray*z;
        float step=(.016f+.003f*(z/unit))*unit;
        float field=volume(p,near,8)/unit;
        if(field<0) {
            z+=max(step,-field*.245f*unit);
            continue;
        }
        float optical=field*step*145.f/unit;
        float weight=(1-opacity)*(1-expf(-optical));
        // Cone of sample points towards the sun for warm highlights and
        // a diffuse blue sky contribution through the top of each bank.
        float depth=0;
        float distance=.032f;
        for(int k=0;k<8;k++){
            float shadow=volume(p+sun*(distance*unit),near,6-k/3)/unit;
            depth+=max(0.f,shadow)*distance;
            distance=distance*1.63f+.014f;
        }
        float cover=volume(p+Vec{0,.17f*unit,0},near,4)/unit;
        float ambient=sat(.55f-1.4f*cover);
        float high=expf(-14*depth);
        float scatter=expf(-2.35f*depth);
        float fog=near?0.f:sat((z-2)*.041f);
        Vec dark=mix({3,8,20},{38,62,93},ambient);
        Vec lit=dark+Vec{105,42,22}*(scatter*(.36f+forward*1.32f))
                    +Vec{160,114,64}*(high*(.41f+forward*1.97f));
        lit=mix(lit,{250,149,94},sat(.13f+forward*.95f)*fog);
        lit=lit+Vec{96,52,47}*(fog*(1-fog))+Vec{48,21,6}*forward;
        color=color+lit*weight;
        opacity+=weight;
        z+=step;
    }
    if(near) return {color*(1/max(opacity,.0001f)),opacity};
    color=color+base*(1-opacity);
    color=color+Vec{205,129,61}*expf(-r*24)+Vec{100,121,164}*smooth((.017f-r)*400);
    return {color,1};
}
int main(int argc,char** argv) {
    if(argc!=3) return 1;
    int width=atoi(argv[1]),height=width*9/16;
    bool near=atoi(argv[2])!=0;
    for(unsigned k=0;k<262144;k++) samples[k]=random01(k)-.5f;
    std::vector<Byte> data(width*height*4);
    #pragma omp parallel for schedule(dynamic,4)
    for(int j=0;j<height;j++) {
        for(int i=0;i<width;i++){
            int n=width*j+i;
            float x=2*(i+.5f)/width-1,y=(.7f-(j+.5f)/height)*1.125f;
            Vec ray={x,y,1};
            Surface s=render(ray,near,random01(n+75539));
            float grain=(random01(n+567)-.5f)*3.f;
            float light=1-.13f*sq(x)-.065f*sq(y);
            auto channel=[&](float v) { return Byte(std::clamp(v*light+grain+.5f,0.f,255.f)); };
            data[n*4]=channel(s.rgb.x);
            data[n*4+1]=channel(s.rgb.y);
            data[n*4+2]=channel(s.rgb.z);
            data[n*4+3]=Byte(sat(s.alpha)*255+.5f);
        }
    }
    return fwrite(data.data(),1,data.size(),stdout)==data.size()?0:1;
}
