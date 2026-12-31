// V07 / Snow pass. Original fixed-view CPU renderer, C++17, no imported assets.
// World units are dimensionless. Camera (0,0,0), +Z forward, +Y up.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>

using std::abs;
using std::max;
using std::min;
using std::vector;

constexpr float aspect = 9.f / 16.f;
constexpr float horizon = .445f;
constexpr float leftEdge = -.72f;
constexpr float nearEdge = .60f;

struct Color {
    float r, g, b;
    Color operator+(Color v) const { return {r+v.r, g+v.g, b+v.b}; }
    Color operator*(float k) const { return {r*k, g*k, b*k}; }
};

float sat(float a) { return std::clamp(a, 0.f, 1.f); }
float ease(float t) { return t*t*(3-2*t); }
float smooth(float a, float b, float x) { return ease(sat((x-a)/(b-a))); }
template<class T> T mix(T a, T b, float t) { return a*(1-t) + b*t; }

float hash(uint32_t seed) {
    seed ^= seed >> 16;
    seed *= 0x7feb352du;
    seed ^= seed >> 15;
    seed *= 0x846ca68bu;
    seed ^= seed >> 16;
    return float(seed >> 8) / 8388608.f - 1;
}

float noise(float x, float z, float y=0) {
    int ix = int(floorf(x)), iz = int(floorf(z)), iy = int(floorf(y));
    float a = ease(x-ix), b = ease(z-iz), c = ease(y-iy);
    uint32_t s = ix * 48371u + iz * 113213u + iy * 343291u;
    auto plane = [&](uint32_t k) {
        return mix(mix(hash(k),hash(k+48371u),a),
                   mix(hash(k+113213u),hash(k+161584u),a),b);
    };
    if (c == 0) return plane(s);
    return mix(plane(s),plane(s+343291u),c);
}

float detail(float x, float z, int octaves) {
    float f = 0, amp = 1;
    for (int n=0; n<octaves; ++n) {
        f += amp * noise(x,z);
        float nx = 1.7f*x - 1.17f*z + 8;
        z = 1.17f*x + 1.7f*z;
        x = nx;
        amp *= .51f;
    }
    return f;
}

// Screen fractions, local depth, left/right gradients, lean of the leading spur.
struct Peak { float u, v, z, west, east, lean; };
struct Range { float depth, roughness, snowline; vector<Peak> peaks; };

const Range ranges[] = {
    {2.10f, .87f, -.033f, {
        {-.016f,.310f,1.01f,.7f,.65f,.37f}, {.100f,.378f,.91f,.9f,.7f,.1f},
        {.158f,.312f,1.12f,.7f,.43f,-.2f}, {.228f,.310f,.95f,.5f,.83f,.2f},
        {.305f,.419f,.90f,.78f,.9f,-.4f}, {.352f,.373f,1.085f,.8f,.9f,-.3f},
        {.430f,.330f,1.09f,.55f,.78f,-.6f}, {.503f,.406f,.96f,.84f,.72f,-.2f},
        {.585f,.315f,1.11f,.58f,.8f,-.15f}, {.702f,.318f,1,.63f,.6f,.27f},
        {.817f,.378f,1.02f,.78f,.5f,.3f}, {.918f,.269f,1.01f,.5f,.72f,-.3f},
        {1.03f,.336f,.91f,.62f,.8f,.1f}
    }},
    {1.00f, 1.0f, -.004f, {
        {-.032f,.365f,1.02f,.65f,.80f,-.18f}, {.120f,.405f,.91f,.46f,.98f,.1f},
        {.195f,.341f,.97f,1.05f,.85f,.43f}, {.238f,.297f,1.03f,.85f,.73f,.33f},
        {.285f,.357f,1.04f,.96f,1.08f,.28f}, {.304f,.471f,.89f,.87f,1.00f,-.36f},
        {.484f,.412f,1.08f,1.23f,.61f,.32f}, {.546f,.313f,1.09f,.74f,1.07f,.34f},
        {.617f,.202f,1.04f,.91f,.82f,.27f}, {.649f,.176f,1.025f,.96f,1.11f,-.19f},
        {.682f,.245f,1.015f,.89f,.84f,-.35f}, {.727f,.304f,.982f,.96f,.74f,-.5f},
        {.774f,.394f,.863f,.89f,1.17f,-.28f}, {.883f,.411f,.96f,1.04f,.51f,.23f},
        {.996f,.351f,1.1f,.62f,1.1f,.04f}
    }},
    {.475f, .98f, .045f, {
        {-.053f,.372f,1.06f,.8f,.77f,.06f}, {.096f,.567f,1.035f,.52f,.51f,.3f},
        {.164f,.634f,.96f,.58f,.78f,.22f}, {.262f,.789f,.872f,.8f,.45f,.49f},
        {.639f,.892f,1.03f,.65f,.42f,-.05f}, {.738f,.786f,.97f,.67f,.81f,-.29f},
        {.837f,.664f,.938f,.55f,.45f,-.19f}, {.927f,.564f,.965f,.93f,.65f,.31f},
        {1.056f,.441f,1.04f,.81f,.94f,-.2f}
    }}
};

float elevation(const Range &range, float x, float z) {
    float s = range.depth*27;
    float dx = x + .019f * detail(11*x+s,9*z,5);
    float dz = z + .016f * detail(13*x,10*z+s,5);
    float height = -.48f;
    for (const Peak &p:range.peaks) {
        float v = dz - p.z;
        float u = dx - (p.u-.5f)*p.z - p.lean*v;
        float slope = max(-p.west*u,p.east*u);
        float face = .64f*max(slope,abs(v)*.92f) + .36f*(slope+abs(v)*.9f);
        height = max(height, (horizon-p.v)*aspect*p.z-face);
    }
    // Creased strata, with diminishing amplitude at successive frequencies.
    float u = 10*dx+s, v = 7*dz;
    float strength=.029f * range.roughness;
    float ridges=0, weight=1;
    for (int i=0; i<9; ++i) {
        float ridge = 1-abs(noise(u,v));
        ridges += strength * (ridge*ridge-.50f)*weight;
        weight = .43f+.57f*ridge;
        float next = 1.8f*u + .96f*v;
        v = -.96f*u + 1.8f*v + 19;
        u = next;
        strength *= .528f;
    }
    return height+ridges;
}

struct Grid {
    int width, depth;
    float step;
    vector<float> heights;
    const Range &range;
    Grid(int resolution, const Range &r):
        width(int(resolution*1.44f)), depth(int(.75f*resolution)),
        step(1.f/resolution), heights(width*depth), range(r) {
        #pragma omp parallel for schedule(static)
        for (int j=0; j<depth; ++j)
            for (int i=0; i<width; ++i)
                heights[j*width+i]=elevation(range,leftEdge+i*step,nearEdge+j*step);
    }

    float sample(int i,int j) const {
        return heights[std::clamp(j,0,depth-1)*width+std::clamp(i,0,width-1)];
    }
    float slice(float i, int j) const {
        return mix(sample(int(i),j),sample(int(i)+1,j),i-int(i));
    }
    Color shade(int i,int j,float h,float z) const {
        float x=leftEdge+i*step;
        float gx=(sample(i+1,j)-sample(i-1,j))/(2*step);
        float gz=(sample(i,j+1)-sample(i,j-1))/(2*step);
        float ny=1/std::sqrt(1+gx*gx+gz*gz);
        float light=sat((.884f*gx+.430f+.181f*gz)*ny);
        float direct=1, occlusion=0;
        for (float distance=2;distance*step<.26f;distance*=1.32f) {
            int d=int(distance);
            float angle=(sample(i-d,j-int(d*.205f))-h)/(d*step);
            direct=min(direct,1-smooth(.426f,.553f,angle));
        }
        for (int d=5;d*step<.1f;d*=4) {
            float bowl=sample(i-d,j)+sample(i+d,j)+sample(i,j+d)+sample(i,j-d)-4*h;
            occlusion+=std::clamp(bowl/(4*d*step),-.42f,.65f);
        }
        float openness=sat(.72f-.42f*occlusion);
        float sun=light*direct;
        float seams=detail(250*x+96*h,290*h-45*z,4);
        float snowline=range.snowline+.021f*detail(14*x,23*z+16,4);
        float snow=smooth(.47f,.665f,ny+.185f*sat((h-snowline)*14)+.057f*seams)
                  * smooth(-.076f,.042f,h-snowline+.013f*seams);
        float strata=std::clamp(1+.18f*seams,.65f,1.38f);
        Color rock=(Color{21,33,54}+Color{20,22,26}*openness+Color{130,102,74}*sun)*strata;
        Color ice=Color{86,114,151}+Color{59,64,70}*openness;
        Color snowColor=mix(ice,Color{255,239,216},sat(std::sqrt(sun)*1.18f))*(1+.021f*seams);
        Color surface=mix(rock,snowColor,snow);
        float dist=range.depth*z;
        float valley=smooth(.04f,-.21f,h);
        float air=sat(.29f*(dist-.44f)+.145f*valley);
        Color haze=mix(Color{138,163,196},Color{233,204,181},sat(.21f-x));
        // Nearby ridges are in the valley shadow.
        if (range.depth < .5f) surface=mix(Color{10,18,33},surface,.39f);
        return mix(surface,haze,air);
    }
};
// Two exposure plates share the same high cloud structure.
Color sky(float x,float v,bool graded) {
    float t=sat((.555f-v)*1.76f);
    float hot=std::exp(-10.8f*(x+.60f)*(x+.60f));
    float wisp=detail(6*x+15,17*v+2.3f*x+.32f*noise(x*9,v*6),6);
    float cirrus=smooth(.22f,1.25f,wisp)*(.22f+.28f*hot);
    if (!graded)
        return mix(Color{247,245,236},Color{224,233,239},t*(1-cirrus));
    Color warm=mix(Color{209,177,149},Color{65,105,131},t);
    Color cold=mix(Color{80,120,153},Color{18,50,80},t);
    Color clear=mix(cold,warm,.65f*hot);
    return mix(clear,Color{239,232,217},cirrus);
}

struct Pixel { uint8_t r,g,b,a; };
uint8_t channel(float v) { return uint8_t(std::clamp(v+.5f,0.f,255.f)); }
Pixel pack(Color color,float alpha=1) {
    return {channel(color.r),channel(color.g),channel(color.b),channel(alpha*255)};
}

struct View {
    int width,height;
    vector<float> depth;
    vector<Color> rock;
    explicit View(int w): width(w),height(w*9/16),
        depth(width*height,3.35f),rock(width*height) {}

    // Project near to far along vertical camera slices. Each new skyline
    // interval fills visible pixels, including the true range for the cloud pass.
    void draw(const Grid &grid) {
        #pragma omp parallel for schedule(dynamic,16)
        for (int i=0;i<width;++i) {
            float x=(i+.5f)/width-.5f;
            float previous=height+1.f;
            int next=height-1;
            for (int j=0;j<grid.depth;++j) {
                float z=nearEdge+j*grid.step;
                float u=(x*z-leftEdge)/grid.step;
                float h=grid.slice(u,j);
                float y=height*horizon-h*width/z;
                if (y<=next+.5f) {
                    Color color=grid.shade(int(u+.5f),j,h,z);
                    while (next>=0 && next+.5f>=y) {
                        int index=next*width+i;
                        float sub=sat((next+.5f-y)/max(.00001f,previous-y));
                        depth[index]=(z-grid.step*sub)*grid.range.depth;
                        rock[index]=color;
                        --next;
                    }
                }
                previous=y;
            }
        }
    }
};

// Density varies in 3D. Each deck forms in a separate interval along the view.
struct Deck {
    float start,end,level,scale,thickness,extinction;
    float density(float x,float y,float z, int steps) const {
        float height=(y-level)/thickness;
        if (height>1.45f || height< -1.7f) return 0;
        float u=(x+3.7f)*scale, v=(z-2.6f)*scale, w=y*scale*1.45f;
        float cloud=.36f-.51f*height*height + .51f*noise(.65f*u, .73f*v, w);
        float bank=noise(4*x+15,6*z-4);
        cloud+=.20f*bank;
        float weight=.65f;
        for (int i=0;i<steps;++i) {
            float n=noise(u,v,w);
            cloud+=weight*(.37f*n + 1.15f*(abs(n)-.32f));
            float next=u*1.72f-v*1.15f;
            v=u*1.15f+v*1.72f;
            u=next;
            w=w*2.05f+4;
            weight*=.606f;
        }
        return smooth(.18f,.45f,cloud)*smooth(start,start+.085f,z)*smooth(end,end-.09f,z);
    }
    Pixel integrate(float x,float y,float surface,float jitter) const {
        float first=start, last=min(surface,end);
        if (y>=0 && level+thickness*1.45f<first*y) return {};
        if (y<0) {
            first=max(first,(level+thickness*1.45f)/y);
            last=min(last,(level-1.7f*thickness)/y);
        }
        if (last<=first) return {};
        float transmission=1;
        Color accum{};
        float step=.050f/scale;
        for (float z=first+step*jitter;z<last && transmission>.007f;z+=step) {
            float px=x*z, py=y*z;
            float d=density(px,py,z,6);
            if (d<.001f) continue;
            float shadow=0;
            for (float s:{.044f,.11f,.22f,.41f,.72f,1.25f}) {
                float reach=s/scale;
                shadow+=density(px-reach,py+.49f*reach,z-.205f*reach,3)*s;
            }
            float up=sat(.5f+.46f*(py-level)/thickness);
            float energy=std::exp(-shadow*5.1f)*(.46f+.54f*up);
            Color shade=mix(Color{60,82,115},Color{154,180,204},up);
            Color light=mix(Color{255,228,187},Color{232,236,237},sat(x+.36f));
            Color scatter=mix(shade,light,energy);
            float alpha=1-std::exp(-d*step*extinction);
            accum=accum+scatter*(transmission*alpha);
            transmission*=1-alpha;
        }
        if (transmission>.998f) return {};
        return pack(accum*(1/(1-transmission)),1-transmission);
    }
};

int main(int argc,char **argv) {
    if (argc!=2) return 2;
    int w=std::atoi(argv[1]), h=w*9/16;
    if (w<320 || w>1920 || w%16) return 2;
    View scene(w*2);
    for (const Range &range:ranges) {
        Grid grid(int(w*(range.depth==1?1.83f:1.37f)),range);
        scene.draw(grid);
    }
    const Deck decks[]={{.795f,2.48f,-.032f,10.7f,.049f,15.5f},
                        {.354f,.86f,-.104f,20.7f,.066f,47.0f}};
    std::array<vector<Pixel>,5> plates;
    for (auto &plate:plates) plate.resize(w*h);
    #pragma omp parallel for schedule(dynamic,4)
    for (int j=0;j<h;++j) {
        for (int i=0;i<w;++i) {
            int index=j*w+i;
            float u=(i+.5f)/w-.5f, v=(j+.5f)/h;
            float y=(horizon-v)*aspect;
            float grain=hash(index*73u);
            for (int n=0;n<2;++n)
                plates[n][index]=pack(sky(u,v,n)+Color{1,1,1}*grain);
            Color mountain{};
            int count=0;
            float surface=3.35f;
            for (int yy=0;yy<2;++yy) {
                for (int xx=0;xx<2;++xx) {
                    int sample=(j*2+yy)*scene.width+i*2+xx;
                    if (scene.depth[sample]<3.35f) {
                        ++count;
                        mountain=mountain+scene.rock[sample];
                        surface=min(surface,scene.depth[sample]);
                    }
                }
            }
            if (count) plates[2][index]=pack(mountain*(1.f/count),count*.25f);
            float jitter=.5f+.49f*hash(index*197u);
            for (int n=0;n<2;++n) plates[n+3][index]=decks[n].integrate(u,y,surface,jitter);
        }
    }
    for (const auto &plate:plates)
        if (fwrite(plate.data(),sizeof(Pixel),plate.size(),stdout)!=plate.size()) return 1;
    return 0;
}
