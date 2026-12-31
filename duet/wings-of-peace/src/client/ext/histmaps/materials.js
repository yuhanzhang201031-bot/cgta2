import * as T from 'three';
import { stacks } from './terrain.js';

// The authored palette and noise textures use display RGB. Convert once at
// output so this scene also works with render targets in linear colour space.
const write = `
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
  #include <colorspace_fragment>
`;

const skyVertex = `
varying vec3 dir;
void main(){
  dir=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=clip.xyww;
}`;
const skyFragment = `
uniform sampler2D dome;
uniform vec3 solar,mist;
varying vec3 dir;
void main(){
  vec3 rd=normalize(dir);
  vec2 uv=vec2(.5+atan(rd.x,-rd.z)/6.2831853,
        clamp((degrees(asin(rd.y))+2.)/60.,.002,.998));
  vec3 c=mix(mist,texture2D(dome,uv).rgb,smoothstep(.04,.133,rd.y));
  c+=vec3(.026,.021,.016)*sin(clamp(rd.y*26.,0.,3.141593));
  #ifdef ASH
    float a=distance(rd,solar);
    c+=vec3(1.,.69,.39)*(.3*exp(-a*24.)+.68*exp(-a*63.));
    c=mix(c,vec3(1.,.995,.917),1.-smoothstep(.015,.017,a));
  #endif
  ${write}
}`;

const vertex = `
attribute vec3 detail;
varying vec3 P, N, info, tint;
void main(){
  info=detail;
  #ifdef USE_INSTANCING
    P=(instanceMatrix*vec4(position,1.)).xyz;
    N=normalize(mat3(instanceMatrix)*normal);
    tint=instanceColor;
  #else
    P=position; N=normal; tint=vec3(1.);
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
}`;
const common = `
uniform sampler2D grain,contact,dome;
uniform vec3 solar,sunlight,mist;
uniform vec3 pillars[3];
uniform float seconds, falloff;
varying vec3 P,N,info,tint;
float sat(float x){return clamp(x,0.,1.);}
float soft(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float fb(vec2 p){return texture2D(grain,p).r;}
float grit(vec2 p){return texture2D(grain,p).g;}
float getShade(vec2 p){
  vec2 st=vec2(p.x+512.,95.-p.y)/1024.;
  vec2 f=smoothstep(vec2(.0),vec2(.036),min(st,1.-st));
  return mix(1.,texture2D(contact,st).r,f.x*f.y);
}
vec3 haze(vec3 c,float d) {
  float f=1.-exp(-pow(d/falloff,1.43));
  #ifdef ASH
    vec3 fog=mix(vec3(.56,.506,.52),mist,smoothstep(150.,1600.,d));
  #else
    vec3 fog=mist;
  #endif
  return mix(c,fog,max(f,smoothstep(1110.,1500.,d)));
}
void main(){
  float depth=distance(P,cameraPosition);
  vec2 p=P.xz;
  vec3 n=normalize(N);
  vec3 c=vec3(.5);
  float key=max(0.,dot(n,sunlight));
`;

const ground = `
  vec2 stoneUV=vec2(P.z-.175*P.x,P.y+.21*P.x);
  float alt=P.y, d=info.x;
  float a=fb(p/137.), b=fb(p/42.), s=grit(p/12.);
  float shade=getShade(p);
  #ifdef ASH
    float shore=smoothstep(.4,6.,d+2.*b);
    float lava=fb(stoneUV/31.);
    float dust=grit(p/3.7);
    float bare=soft(30.,67.,d+24.*a+8.*b);
    vec3 basalt=mix(vec3(.105,.102,.126),vec3(.363,.29,.242),
               sat(.29*a+.42*b+.26*lava+.51*s-.3));
    vec3 moss=mix(vec3(.195,.197,.104),vec3(.46,.37,.201),sat(.65*b+.44*a+.37*s-.28));
    float cover=smoothstep(.44,.71,b*.52+a*.44+.25*s)*smoothstep(.69,.93,n.y)*soft(52.,142.,alt);
    c=mix(basalt,moss,cover*(1.-bare));
    vec3 sand=vec3(.133,.127,.151)+.045*(b-.5)+.087*(s-.5)+.14*(dust-.5);
    float line=sin(d*1.6+5.*b+1.3*s)*.012;
    sand+=line+.09*smoothstep(.76,.98,dust);
    sand=mix(sand*.58+vec3(.05,.025,.018),sand,shore);
    c=mix(c,sand,bare);
    vec3 light=vec3(.62,.69,.85)+vec3(1.21,.86,.51)*key;
    c=c*light*shade*mix(.78,1.25,grit(stoneUV/6.));
    c+=vec3(.126,.063,.022)*pow(max(0.,dot(normalize(P-cameraPosition),solar)),9.)*bare;
    c*=mix(.75,1.12,fb(p/335.));
  #endif
  #ifdef CHALK
    float strata=fb(stoneUV*vec2(.007,.136));
    float veins=grit(stoneUV*vec2(.017,.089));
    float streak=fb(stoneUV*vec2(.092,.009));
    float rock=grit(stoneUV/9.);
    float chalk=smoothstep(8.,13.,d)*(1.-smoothstep(24.9,27.3,d+2.*b-.82));
    if(info.y>.5) chalk=1.;
    vec3 wall=mix(vec3(.697,.673,.616),vec3(.997,.986,.958),sat(.12+strata*.34+streak*.52+rock*.39));
    float band=alt+.51*fb(stoneUV/15.)+1.15*sin(.04*P.z);
    wall*=1.-.082*soft(.04,.26,abs(mod(band,4.4)-1.25))-.07*soft(.05,.26,abs(mod(band,2.6)-1.2));
    wall*=.84+.17*veins+.135*rock+.29*(streak-.5);
    wall=mix(vec3(.295,.32,.323),wall,smoothstep(1.,12.,alt+streak*7.-4.5));
    vec3 turf=mix(vec3(.184,.316,.117),vec3(.677,.675,.259),sat(.9*a+.59*b+.34*s-.49));
    turf*=.74+.41*s+.16*grit(p/3.);
    vec3 pebbles=vec3(.52,.498,.423)+.25*(s-.5)+.17*(grit(p/2.4)-.5);
    c=mix(mix(pebbles,turf,smoothstep(15.,23.,d)),wall,chalk);
    c=mix(c,vec3(.485,.512,.256)*(.64+.53*s),smoothstep(.02,.56,info.z));
    c*=mix(vec3(.54,.633,.739),vec3(1.089,1.073,1.065),sqrt(key))*shade;
    c*=.86+.184*fb(p/364.)+.137*(b-.43);
    c*=mix(.56,1.,smoothstep(.5,3.8,d));
  #endif
  #ifdef STEPPE
    vec2 f=mat2(.938,.346,-.346,.938)*p;
    f+=vec2(5.*sin(p.y*.026)+2.3*a,3.*sin(p.x*.031)+2.9*b);
    vec2 q=vec2(f.x/92.,(f.y-10.)/86.);
    vec2 cell=floor(q);
    float type=fract(sin(dot(cell,vec2(59.3,71.71)))*1134.416);
    vec2 edge=abs(fract(q)-.5);
    float bound=min((.5-edge.x)*92.,(.5-edge.y)*86.);
    float furrow=mix(f.y,f.x,step(.51,type));
    float row=sin(furrow*4.4+.26*b)*soft(68.,244.,depth);
    float pale=sin(furrow*.84+.58*b)*soft(180.,720.,depth);
    float gust=fb(vec2(p.x*.014,p.y*.062));
    vec3 wheat=mix(vec3(.665,.413,.167),vec3(1.,.825,.371),sat(.52*a+.48*b+.48*gust-.12));
    vec3 field=mix(vec3(.194,.324,.119),vec3(.63,.639,.219),sat(.54*a+.45*gust+.39*b-.22));
    vec3 soil=mix(vec3(.362,.228,.133),vec3(.654,.43,.238),s);
    c=mix(field,wheat,smoothstep(.31,.52,type));
    if(type<.124)c=soil;
    c=mix(c,wheat,soft(80.,167.,length(p)));
    c*=.98+row*.074+.047*pale+.31*(s-.5)+.21*(grit(p/3.88)-.5);
    c=mix(c,mix(soil,field,.46),soft(.1,1.4,bound+b-.55)*.7);
    c*=shade*(.738+.45*key);
    c*=mix(vec3(.65,.733,.772),vec3(1.09,1.065,1.),smoothstep(.28,.69,fb(p/591.)+.19*b));
  #endif
`;

const sea = `
  float d=info.x;
  float tm=seconds;
  vec2 w=p*vec2(.84,1.);
  vec2 wind=vec2(.008,-.025)*tm;
  vec2 rip=texture2D(grain,w/133.+wind*.28).ba-.5;
  rip+=.67*(texture2D(grain,(w+vec2(-.22,.27)*w.yx)/51.+wind*.47).ba-.5);
  rip+=.36*(texture2D(grain,w.yx/17.+wind*.62).ab-.5);
  float f=fb(w/94.+wind*.17), l=grit(p/33.+wind*.2);
  vec3 rd=normalize(P-cameraPosition);
  vec3 normalSea=normalize(vec3(rip.x*.26,1.,rip.y*.32));
  vec3 bounce=reflect(rd,normalSea);
  float shine=1.-sat(dot(-rd,normalSea));
  #ifdef CHALK
    for(int i=0;i<3;i++){
      vec2 local=p-pillars[i].xy;
      d=min(d,length(local*vec2(1.,1.18))-pillars[i].z);
    }
    vec3 deep=mix(vec3(.036,.209,.344),vec3(.057,.426,.517),sat(f+.43*(l-.5)));
    vec3 nearSea=mix(vec3(.352,.742,.685),vec3(.062,.495,.523),f);
    vec3 reflection=vec3(.613,.84,1.);
    float flash=smoothstep(.22,.52,rip.y+.28*rip.x)*.42;
    float coast=soft(6.,85.,d+f*20.-7.);
  #else
    vec3 deep=mix(vec3(.083,.151,.223),vec3(.133,.306,.36),f);
    vec3 nearSea=mix(vec3(.297,.464,.473),vec3(.11,.237,.295),f);
    vec3 reflection=vec3(.85,.612,.502);
    float glare=max(0.,dot(bounce,solar));
    float flash=1.33*pow(glare,840.)+.33*pow(glare,66.);
    float coast=soft(3.,36.,d+f*11.-5.);
  #endif
  c=mix(deep,nearSea,coast);
  c=mix(c,reflection,.77*pow(shine,3.8));
  c+=.092*rip.y+.133*(l-.5);
  #ifdef ASH
    c+=vec3(1.,.664,.317)*flash;
  #else
    c+=vec3(.82,.956,1.)*flash;
  #endif
  float flake=grit(p/12.+wind*.26);
  float lace=fb(p/27.-wind*.23);
  float line=d+2.4*lace+2.6*f+.32*flake+tm*1.6;
  float surf=soft(0.,22.,d);
  float rim=soft(.04,.213,abs(fract(line/7.8)-.41));
  float foam=smoothstep(.5,.738,lace*.41+flake*.38+l*.22+.35*rim+.18*surf)*surf;
  foam=max(foam,soft(.12,2.3,d+lace*2.-1.4));
  foam=max(foam,smoothstep(.71,.92,l*.45+f*.3+rip.y*.44)*.75);
  vec3 white=vec3(.93,.985,.988);
  #ifdef ASH
    white=vec3(1.,.91,.831);
  #endif
  c=mix(c,white,foam*(.68+.32*flake));
  #ifdef CHALK
    for(int i=0;i<3;i++){
      vec2 delta=(p-pillars[i].xy)/pillars[i].z;
      c*=1.-.23*soft(.18,1.,length((delta+vec2(.92,.24))*vec2(.62,1.09)));
    }
  #endif
`;

const objects = `
  float h=info.x;
  vec2 uv=vec2(P.x+P.z*.7,P.y+P.z*.24-P.x*.14);
  float a=grit(uv*.517);
  float b=fb(uv*.34);
  #ifdef ROCK
    #ifdef ASH
      c=vec3(.161,.132,.13);
    #else
      c=mix(vec3(.225,.288,.315),vec3(.866,.805,.721),smoothstep(.33,3.4,P.y+a));
    #endif
    c*=(.61+.67*key)*(.66+.36*b+.34*a);
    c*=.69+.38*smoothstep(-.1,.48,h);
  #endif
  #ifdef STRAW
    float straw=grit(uv*vec2(1.81,.27));
    c=mix(vec3(.514,.292,.113),vec3(.979,.753,.363),straw);
    c*=(.73+.467*key)*(.62+.48*smoothstep(.02,.43,h));
    c*=.861+.27*a;
  #endif
  #if defined(TREE) || defined(SHRUB) || defined(LEAVES)
    float leaf=a*.63+b*.37;
    #ifdef ASH
      leaf=leaf*.54;
    #endif
    float light=.74+.67*key;
    #if defined(TREE) || defined(LEAVES)
      c=mix(vec3(.105,.194,.138),vec3(.506,.562,.174),leaf);
      #ifdef LEAVES
        float boundary=length(info.xy);
        if(leaf*.63-.41+grit(uv*1.43)*.44<boundary*.78-.357) discard;
        h=info.z;
        c*=.88+.48*leaf;
      #else
        c=mix(c,vec3(.264,.184,.126),info.y);
      #endif
      c*=light*(.542+.598*smoothstep(2.9,8.5,h));
    #else
      c=mix(vec3(.179,.237,.094),vec3(.498,.506,.176),leaf);
      c*=light*(.614+.462*smoothstep(.03,.83,h));
    #endif
    c*=.83+.26*fb(p/216.);
    #ifdef ASH
      c*=vec3(.83,.675,.66);
    #endif
  #endif
  #ifdef GRASS
    #ifdef STEPPE
      c=mix(vec3(.548,.322,.095),vec3(.993,.831,.429),sat(h+.15));
      c*=.85+.24*fb(p/51.);
    #else
      c=mix(vec3(.264,.322,.136),vec3(.794,.736,.367),sat(h*.93));
    #endif
    c*=.96+.14*key;
  #endif
  c*=tint;
`;

export function makeMaterials(id,dome,grain) {
  const ash=id==='ash', meadow=id==='steppe';
  const u={
    grain:{value:grain}, dome:{value:dome}, contact:{value:null},
    seconds:{value:0}, falloff:{value:ash?1190:meadow?954:916},
    solar:{value:new T.Vector3(-.428,.176,-.8864).normalize()},
    sunlight:{value:new T.Vector3(...(ash?[-.84,.49,-.26]:[.822,.516,.237])).normalize()},
    mist:{value:new T.Vector3(...(ash?[.988,.749,.581]:meadow?[.965,.868,.698]:[.788,.91,.961]))},
    pillars:{value:stacks.map(([x,t,r])=>new T.Vector3(x,-t,r))}
  };
  const make=kind=>{
    const sky = kind==='sky';
    const body = kind==='ground'?ground:kind==='sea'?sea:objects;
    return new T.ShaderMaterial({
      uniforms:u, defines:{[id.toUpperCase()]:1,[kind.toUpperCase()]:1},
      side:sky?T.BackSide:T.DoubleSide, depthWrite:!sky,
      toneMapped:false, vertexShader: sky?skyVertex:vertex,
      fragmentShader:sky?skyFragment:common+body+'\n c=haze(c,depth);\n'+write+'\n}'
    });
  };
  return { make, uniforms:u };
}
