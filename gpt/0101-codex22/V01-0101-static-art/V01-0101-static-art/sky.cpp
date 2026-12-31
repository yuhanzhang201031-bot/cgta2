// V01 / Windward · CPU cloud painting in a 1600 by 900 composition space.
// Standard C++17. Output is straight-alpha sRGB RGBA on stdout.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

using namespace std;
constexpr float spanX=1600;
constexpr float pi=3.14159265359f;
struct RGB { float r,g,b; };
RGB operator+(RGB a, RGB b){ return {a.r+b.r,a.g+b.g,a.b+b.b}; }
RGB operator*(RGB c, float s){ return {c.r*s,c.g*s,c.b*s}; }
struct Pixel { RGB c{}; float a=0; };
float unit(float t){ return clamp(t,0.f,1.f); }
float curve(float t){ t=unit(t); return t*t*(3-2*t); }
template<class T> T mix(T a,T b,float t){ return a*(1-t)+b*t; }
float sq(float t){ return t*t; }
float wrap(float x){ return x-spanX*floorf(x/spanX); }
float distanceX(float x,float x0){ return wrap(x-x0+800)-800; }
float bell(float x){ return expf(-x*x); }

template<class T> vector<T> shapes(const string &file){
    ifstream input(file);
    vector<T> rows;
    string line;
    while(getline(input,line)){
        istringstream stream(line.substr(0,line.find('#')));
        stream >> ws;
        if(stream.eof()) continue;
        T shape{};
        if(!(stream>>shape) || !(stream>>ws).eof())
            throw runtime_error("Check shape in "+file+": "+line);
        rows.push_back(shape);
    }
    if(rows.empty()) throw runtime_error("Missing shapes in "+file);
    return rows;
}

// Each frequency has an integral number of cells around the horizon.
// Only X wraps. No source textures or noise tiles are sampled.
float lattice(int i,int j,int k){
    uint32_t u=i*0xc13fa9a9u + j*0x91e10da5u + k*0xd192ed03u;
    u=(u^(u>>16))*0x7feb352du;
    u=(u^(u>>15))*0x846ca68bu;
    return (u^(u>>16))*(2.f/4294967296.f)-1;
}
float noise(float x,float y,float z,int cells){
    float scale=cells/spanX;
    x*=scale; y*=scale; z*=scale;
    int ix=floorf(x), iy=floorf(y), iz=floorf(z);
    float tx=curve(x-ix),ty=curve(y-iy),tz=curve(z-iz);
    if(ix<0 || ix>=cells) ix=(ix%cells+cells)%cells;
    int next=ix+1==cells ? 0: ix+1;
    auto plane=[&](int k){
        float a=mix(lattice(ix,iy,k),lattice(next,iy,k),tx);
        float b=mix(lattice(ix,iy+1,k),lattice(next,iy+1,k),tx);
        return mix(a,b,ty);
    };
    return mix(plane(iz),plane(iz+1),tz);
}

struct Ribbon { float x0,x1,y0,y1,bend,width,opacity; };
istream& operator>>(istream& in,Ribbon &r){
    in>>r.x0>>r.x1>>r.y0>>r.y1>>r.bend>>r.width>>r.opacity;
    if(r.x1<=r.x0 || r.x1-r.x0>spanX || r.width<=0) in.setstate(ios::failbit);
    return in;
}
struct Billow { float x,y,z,w,h,d,foot; };
istream& operator>>(istream& in,Billow &b){
    in>>b.x>>b.y>>b.z>>b.w>>b.h>>b.d>>b.foot;
    if(min({b.w,b.h,b.d})<=0) in.setstate(ios::failbit);
    return in;
}

struct Canvas {
    int w,h;
    float pixel, offset;
    bool late;
    vector<Pixel> pixels;
    Canvas(int width, bool dusk): w(width),h(w*9/16),pixel(spanX/w),
        offset(dusk?355.f:0.f), late(dusk), pixels(w*h){}
    float world(int i) const {return wrap((i+.5f)*pixel+offset);}
    float altitude(int j) const {return (j+.5f)*pixel;}
    float sunDistance(float x,float y) const{
        float dx=distanceX(x,late?804:438);
        // Circular projection softens the light at the back of the panorama.
        return hypotf(510*sinf(dx*pi/spanX), y-(late?600:377));
    }
    void sky(){
        const array<RGB,6> day{RGB{24,74,135},{43,123,189},{100,180,222},
                               {174,217,233},{244,232,207},{130,178,208}};
        const array<RGB,6> dusk{RGB{34,48,95},{72,89,148},{152,143,179},
                                {248,169,143},{255,213,149},{145,128,152}};
        auto &colors=late?dusk:day;
        const float heights[]={0,226,455,622,760,900};
        for(int j=0;j<h;j++){
            float y=altitude(j);
            int k=0;
            while(y>heights[k+1]) ++k;
            RGB clear=mix(colors[k],colors[k+1],(y-heights[k])/(heights[k+1]-heights[k]));
            for(int i=0;i<w;i++){
                float x=world(i), r=sunDistance(x,y);
                RGB c=clear;
                if(late){
                    c=mix(c,RGB{255,190,117},.42f*bell(r/231));
                    c=mix(c,RGB{255,232,148},.78f*bell(r/107));
                    c=mix(c,RGB{255,251,207},.8f*bell(r/39));
                    c=mix(c,RGB{255,255,242},curve((20-r)/2.1f));
                } else {
                    c=mix(c,RGB{222,247,252},.52f*bell(r/340));
                    c=mix(c,RGB{255,255,254},.37f*bell(r/130));
                }
                pixels[j*w+i]={c,1};
            }
        }
    }
    void cirrus(){
        auto sweeps=shapes<Ribbon>("high.cloud");
        #pragma omp parallel for
        for(int j=0;j<h;j++) for(int i=0;i<w;i++){
            float x=world(i), y=altitude(j);
            float drift=21*noise(x,y,35,9)+7*noise(x,y,-123,22)+3*noise(x,y,115,44);
            float opacity=0;
            for(auto &s:sweeps){
                float u=wrap(x-s.x0)/(s.x1-s.x0);
                if(u>=1) continue;
                float axis=mix(s.y0,s.y1,u)+4*s.bend*u*(1-u);
                float v=y-axis+drift;
                float width=s.width*(.42f+.58f*sinf(pi*u));
                if(fabsf(v)>width*2.7f) continue;
                float fibre=v+7*noise(x,v*1.6f,34,15)+1.6f*noise(x,v*2,80,40);
                float veil=.55f+.72f*noise(x,2.8f*v,s.x0,10)
                            +.41f*noise(x,5*fibre,144,18)+.4f*noise(x,9*fibre,250,29)
                            +.23f*noise(x,11*fibre,42,59)+.15f*noise(x,6*fibre,22,135);
                float cover=unit(veil)*s.opacity*bell(v/width)*sinf(pi*u);
                opacity+=cover*(1-opacity);
            }
            RGB c=late ? mix(RGB{236,186,195},RGB{255,221,170},curve(y/417)) : RGB{254,254,251};
            pixels[j*w+i]={c,unit(opacity*1.28f)};
        }
    }

    void cloud(bool low);
    void write() const{
        vector<uint8_t> row(4*w);
        for(int j=0;j<h;j++){
            for(int i=0;i<w;i++){
                auto [c,a]=pixels[j*w+i];
                if(a<.5f/255) c={0,0,0};
                // Subtle deterministic quantisation dither on the artwork.
                float d=lattice(i,j,179)*.60f+.5f;
                auto channel=[d](float x){return uint8_t(clamp(x+d,0.f,255.f));};
                row[4*i]=channel(c.r); row[4*i+1]=channel(c.g);
                row[4*i+2]=channel(c.b); row[4*i+3]=uint8_t(unit(a)*255+.5f);
            }
            if(fwrite(row.data(),1,row.size(),stdout)!=row.size())
                throw runtime_error("Could not write render");
        }
    }
};

struct Tone { RGB shade,body,edge; };
struct Light { float beam=1, sky=1; };
struct Primitive {
    float x,y,z,wx,hy,dz,foot,radius,variation;
    Primitive(Billow b): x(b.x),y(b.y),z(b.z),wx(1/sq(b.w)),hy(1/sq(b.h)),
        dz(1/sq(b.d)),foot(b.foot),radius(min(b.w,b.h)*.60f),
        variation(clamp(36.f/(radius+5),.6f,1.2f)){}
};

float density(const vector<Primitive> &nearby,float x,float y,float z,bool low){
    float best=-2.f, radius=0, amp=1;
    for(auto &p:nearby){
        float shape=1-sq(z-p.z)*p.dz-sq(y-p.y)*p.hy-sq(distanceX(x,p.x))*p.wx;
        if(shape<=-1.8f) continue;
        float score=min(shape/p.variation,(p.foot-y)/(p.radius*p.variation));
        if(score>best){
            best=score; radius=p.radius; amp=p.variation;
        }
    }
    if(best<=-1.75f) return 0;
    y+=low?850:0;
    x+=.31f*y-.41f*z;
    y+=.37f*z;
    z-=.25f*y;
    float broad=noise(x,y*1.17f,z,23);
    float medium=noise(x,y,z,47);
    float def=best+ .93f*broad+.61f*medium;
    if(def<-.92f) return 0;
    float fine=.38f*noise(x,y,z,94)+.26f*noise(x,y,z,201)
                  +.16f*noise(x,y,z,413)+.1f*noise(x,y,z,805);
    float edge=(def+fine)*amp*radius;
    return curve((edge+2.6f)/14.f);
}

// First illuminate every slice from behind. Integrate the same volume
// from the front with a soft overhead light to reveal the shadow-side forms.
void Canvas::cloud(bool low){
    auto billows=shapes<Billow>(low?"low.cloud":"middle.cloud");
    const Tone noon=low ? Tone{{99,139,181},{175,201,222},{255,249,232}}
                        : Tone{{85,122,169},{182,209,232},{255,255,246}};
    const Tone warm=low ? Tone{{69,75,120},{159,123,149},{255,194,119}}
                        : Tone{{78,77,127},{182,131,149},{255,211,150}};
    auto tone=late?warm:noon;
    const int cell=24, nx=(w+cell-1)/cell;
    vector<vector<Primitive>> bins(nx*((h+cell-1)/cell));
    float zMax=0, yMin=900, yMax=0;
    for(auto &b:billows){
        zMax=max(zMax,fabsf(b.z)+1.7f*b.d);
        yMin=min(yMin,b.y-1.7f*b.h);
        yMax=max(yMax,b.y+1.7f*b.h);
        for(int j=0;j<h;j+=cell) for(int i=0;i<w;i+=cell){
            float margin=cell*pixel*.5f;
            if(abs(distanceX(world(i+cell/2),b.x))<=1.7f*b.w+margin &&
               abs(altitude(j+cell/2)-b.y)<=1.7f*b.h+margin)
                bins[j/cell*nx+i/cell].emplace_back(b);
        }
    }
    const int top=max(0,int(yMin/pixel)), bottom=min(h,int(yMax/pixel)+1);
    const float step=1.85f*max(1.f,pixel);
    int count=int(2*zMax/step)+1, area=w*(bottom-top);
    struct Sample { uint8_t opacity, rear; };
    vector<Sample> field(size_t(area)*count);
    vector<Light> incoming(area), outgoing(area);
    // Precompute a wrapped light direction. Near the setting sun the rays diverge.
    vector<int> sunX(w);
    for(int i=0;i<w;i++){
        float dx=late ? 2.25f*sinf((804-world(i))*2*pi/spanX) : -1.35f;
        sunX[i]=(i+int(roundf(dx*step/pixel))+w)%w;
    }
    auto shift=[&](float z,float slope){
        return int(roundf((z+step)*slope/pixel)-roundf(z*slope/pixel));
    };
    auto filtered=[&](int i,int j){
        if(j<0) return Light{};
        const Light *line=incoming.data()+j*w;
        Light mid=line[i], left=line[i?i-1:w-1], right=line[i+1<w?i+1:0];
        return Light{.6f*mid.beam+.2f*(left.beam+right.beam),
                     .5f*mid.sky+.25f*(left.sky+right.sky)};
    };
    for(int k=0;k<count;k++){
        float z=zMax-k*step;
        int dy=shift(z,late?-.18f:-1.24f), up=shift(z,-3);
        #pragma omp parallel for schedule(dynamic,8)
        for(int j=top;j<bottom;j++){
            float y=altitude(j);
            for(int i=0;i<w;i++){
                int id=(j-top)*w+i;
                auto &local=bins[j/cell*nx+i/cell];
                float rho=local.empty()?0:density(local,world(i),y,z,low);
                if(low && y<745) rho*=.78f;
                if(!low) rho*=1-.69f*curve((y-472)/102);
                float beam=filtered(sunX[i],j-top+dy).beam;
                float vault=filtered(i,j-top+up).sky;
                if(rho>0){
                    float absorb=rho*step*(low?.116f:.083f);
                    float alpha=1-expf(-absorb);
                    float direct=.84f*sqrtf(beam)+.16f*vault;
                    auto &sample=field[size_t(k)*area+id];
                    sample.opacity=uint8_t(alpha*255+.5f);
                    sample.rear=uint8_t(unit(direct)*255+.5f);
                    beam*=expf(-absorb*1.6f);
                    vault*=expf(-absorb*.4f);
                }
                outgoing[id]={beam,vault};
            }
        }
        swap(incoming,outgoing);
    }

    fill(incoming.begin(),incoming.end(),Light{});
    for(int k=count-1;k>=0;k--){
        float z=zMax-k*step;
        int up=shift(z,-2.55f), dx=shift(z,-1.47f);
        #pragma omp parallel for
        for(int j=top;j<bottom;j++) for(int i=0;i<w;i++){
            int id=(j-top)*w+i;
            float sky=filtered((i+dx+w)%w,j-top+up).sky;
            auto sample=field[size_t(k)*area+id];
            if(sample.opacity){
                float alpha=sample.opacity/255.f, sun=sample.rear/255.f;
                RGB c=mix(tone.shade,tone.body,.87f*sky+.13f*sun);
                c=mix(c,tone.edge,sun);
                auto &p=pixels[j*w+i];
                float contribution=alpha*(1-p.a);
                p.c=p.c+c*contribution;
                p.a+=contribution;
                sky*=sq(1-alpha);
            }
            outgoing[id].sky=sky;
        }
        swap(incoming,outgoing);
    }
    #pragma omp parallel for
    for(int j=top;j<bottom;j++) for(int i=0;i<w;i++){
        auto &p=pixels[j*w+i];
        if(p.a<=0) continue;
        p.c=p.c*(1/p.a);
        float y=altitude(j), r=sunDistance(world(i),y);
        float haze=low?.11f+.31f*bell((y-733)/103):.04f+.18f*curve((y-352)/220);
        RGB mist=late?RGB{243,157,132}:RGB{196,222,239};
        p.c=mix(p.c,mist,haze);
        p.c=mix(p.c,late?RGB{255,178,97}:RGB{255,250,232},(late?.6f:.24f)*bell(r/185));
        if(late) p.c=mix(p.c,RGB{255,220,147},.75f*bell(r/53));
    }
}

int main(int argc, char **argv){
    try{
        if(argc!=4) throw runtime_error("Expected: sky day|dusk sky|high|middle|low width");
        string light=argv[1], layer=argv[2];
        int w=stoi(argv[3]);
        if((light!="day" && light!="dusk") || w<320 || w>4096 || w%16)
            throw runtime_error("Check light and 16:9 image width");
        Canvas canvas(w,light=="dusk");
        if(layer=="sky") canvas.sky();
        else if(layer=="high") canvas.cirrus();
        else if(layer=="middle" || layer=="low") canvas.cloud(layer=="low");
        else throw runtime_error("Unknown layer");
        canvas.write();
    }catch(const exception &e){cerr << e.what()<<endl; return 1;}
}
