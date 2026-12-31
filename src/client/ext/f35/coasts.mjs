import * as T from 'three';
import { Batch, clamp, smooth, noise, hash, mix, tint, finish } from './forms.mjs';

const lens = (x,z,a,b) => (1-Math.hypot(x/a,z/b))*Math.min(a,b);
function tablet(x,z,a,b,r) {
  const m=Math.abs(x)-a+r, n=Math.abs(z)-b+r;
  return r-Math.hypot(Math.max(m,0),Math.max(n,0))-Math.min(0,Math.max(m,n));
}
const scallop=(x,z)=> (noise(x*.11,z*.11)-.5)*3.3 + (noise(x*.33,z*.33)-.5)*1.3;
const spur=(x,z,w,d,h)=> h*Math.max(0,lens(x,z,w,d)/Math.min(w,d));

function nacre(x,z) {
  // A hooked sandbar around a lagoon, broken into two islets at its mouth.
  const t = Math.atan2(z-21,x*.7);
  const arc = 7+2.3*Math.sin(t*5)-Math.abs(Math.hypot(x*.57,z-19)-33);
  const d = Math.max(
    tablet(x,z+1,61,11.4,10),
    lens(x+7,z-7,29,12.5),
    Math.min(arc, Math.max(-x-21,32-z)),
    lens(x+26,z-48.4,14.2,7.0),lens(x-53,z-31,8.8,6.7),
    lens(x-43,z-42,12,6.4),lens(x-27,z-50,6,3.2),
    lens(x+60,z+3,10,14),lens(x-70,z-15,6.3,8)
  ) + scallop(x,z)*.77;
  const dune = smooth(3.5,8,d)*smooth(53,59,Math.abs(x))*noise(x*.14,z*.12);
  const y = 1.45*smooth(-.15,4,d)+dune*1.55+Math.min(0,d)*.8;
  const grass = smooth(3.1,5.8,d+scallop(5-x,z)*.63);
  const sand = mix(0xcba675,0xf9dfaa,smooth(0,2.1,d));
  const c = mix(sand,mix(0x77a653,0xc4cd76,noise(x*.12,z*.13)),grass);
  return [d,y,c];
}

function rime(x,z) {
  // A narrow grass shelf beneath a broken ridge of snow.
  const w = noise(x*.14+5,z*.125);
  const d = Math.max(
    tablet(x,z+2,61,12+Math.cos(x*.18)*1.4,7),
    lens(x+29,z+16,31,18),lens(x-13,z+17,39,15),
    lens(x+44,z-9,16,11),lens(x-53,z-3,14,16),
    lens(x-20,z-29,6,4),lens(x+51,z-34,10,6),
    lens(x+68,z+24,8,8)
  )+scallop(x,z)*.78;
  const crag = Math.max(spur(x+36,z+20,20,15,26),spur(x+24,z+24,15,12,20),
    spur(x-1,z+22,17,10,13),spur(x-45,z+17,12,13,16));
  const ridge = smooth(2,6,d)*Math.max(0,crag*(.72+w*.53)+(w-.5)*3*smooth(7,13,-z));
  const town = smooth(-4.5,.6,tablet(x+31,z+9.8,10.3,2.82,1.1));
  const y = Math.min(d,0)*3 + smooth(-.9,3,d)*8.4
    + (1-town)*ridge + town*1.03;
  const snow = smooth(18,22,y+scallop(x+21,z)*3.1+(w-.5)*5.1);
  const moor = mix(0x58704d,0xb3ad61,noise(x*.15,z*.14));
  const stone = mix(0x293446,0x869098,noise(x*.42,z*.2));
  const green = smooth(2.7,5,d)*(1-smooth(9.4,13,y));
  return [d,y,mix(mix(stone,moor,green),0xe6f5fa,snow)];
}

function terra(x,z) {
  // Banded ochre terraces, a pocket beach and a detached stone arch.
  const d = Math.max(
    tablet(x,z+1,61.5,11.2,6),
    lens(x-36,z+17,32,22),lens(x+8,z+17,30,17),
    lens(x+52,z+8,17,16),lens(x-9,z-8,37,15),
    lens(x-45,z-20,19,16),lens(x+41,z-12,19,8),
    lens(x+63,z-31,6,7),lens(x+42,z-31,7,7),
    lens(x-70,z+7,5.6,6),lens(x-59,z-40,5,4)
  )+scallop(x,z)*.86;
  const rise = Math.max(lens(x-37,z+20,22,16),
    lens(x+9,z+20,21,12),lens(x+50,z+13,14,10));
  const grain = scallop(x*1.4,z);
  const y = Math.min(d,0)*2 + 1.5*smooth(-.4,2,d)+3.9*smooth(1.8,4,d)
    + smooth(6,12,-z)*(smooth(1,3,rise+grain*.42)*4.4+smooth(5,7,rise+grain*.73)*3.2)
    + 2.3*smooth(11,15,d)*smooth(15,23,z);
  const meadow = mix(0xbd8b47,0xe6bd77,noise(x*.13,z*.18));
  const tone = .5+.5*Math.sin((y+.18*grain)*6.2+x*.05);
  const rock = mix(0xa64834,0xe69256,.54*smooth(1,4,y)+tone*.42);
  const edge = mix(0xf2cc89,rock,smooth(1.2,2,d));
  const t = mix(meadow,0x999248,smooth(.52,.73,noise(x*.18,z*.2)));
  const band = smooth(1.3,1.65,y-5.4)*smooth(4.35,3.4,y-5.4);
  return [d,y,mix(mix(edge,t,smooth(4,6,d+grain*.33)),rock,band*.76)];
}

export const areas = [
  { shape:nacre, level:1.45, center:16, colors:['0a5477','0bb7b4','83e5cd'] },
  { shape:rime, level:8.4, center:0, colors:['123751','22617a','66a9aa'] },
  { shape:terra, level:5.4, center:0, colors:['0b4767','0a8c9d','78cbb7'] },
];

const grainGLSL = `
float h2(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float grain(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),
             mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);
}`;

// Vary the grain scale in model space so rotating the model keeps its surface intact.
export function sanded() {
  const m=finish(.94);
  m.customProgramCacheKey=()=> 'f35/sanded/2';
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localPt;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n localPt=position;');
    s.fragmentShader='varying vec3 localPt;\n'+grainGLSL+'\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 uv0=localPt.xz+localPt.y*vec2(.65,1.9);
        float micro=grain(uv0*9.)-.5;
        diffuseColor.rgb*=.87+.20*grain(uv0*1.25)+.08*grain(uv0*.25)
            +.30*micro*(1.-smoothstep(.015,.16,length(fwidth(uv0))));`);
  };
  return m;
}

function seaFinish(colors,far) {
  const m=new T.MeshLambertMaterial({side:T.DoubleSide});
  m.customProgramCacheKey=()=> 'f35/surf/2/'+colors[0]+'/'+far;
  m.onBeforeCompile=s=>{
    const varying='varying vec3 tide;\n';
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n tide=vec3(position.xz,uv.x);');
    const [deep,blue,reef]=colors.map(hex=>'vec3('+new T.Color('#'+hex).toArray().join(',')+')');
    s.fragmentShader=varying+grainGLSL+'\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=tide.xy;
      float w=grain(p*.165), l=grain(p*.047);
      float dd=-tide.z+(w-.5)*1.8;
      float depth=dd+7.*(l-.5);
      vec3 water=mix(${reef},${blue},smoothstep(0.,11.,depth));
      water=mix(water,${deep},smoothstep(7.,36.,depth));
      float ripple=grain(p*vec2(1.36,6.)+w*3.);
      float streak=grain(p*vec2(.6,3.)+l*2.);
      float glint=1.-smoothstep(.15,.48,length(fwidth(p)));
      float glitter=glint*smoothstep(.75,.965,ripple)*smoothstep(.62,.89,streak)*smoothstep(.32,.77,l);
      float surf=abs(fract((dd+ripple*.64)/3.)-.5);
      float spray=(1.-smoothstep(.01,.095,surf))*(1.-smoothstep(.7,6.,dd))*smoothstep(.28,.68,w);
      float line=1.-smoothstep(.05,.91,dd+ripple*.7);
      water*=.762+.255*l+.112*w+.14*streak;
      water+=glitter*vec3(.36,.42,.5);
      diffuseColor.rgb=mix(water,vec3(.78,.95,.98),min(.98,.96*line+spray*.86));`);
  };
  return m;
}

export function landscape(ctx,sea) {
  const { shape, colors }=ctx.area, {far,root}=ctx;
  const land=new Batch();
  const verts=[], uv=[], indices=[];
  const step=far ? 3 : 1;
  const xs=[-1600,-111,-96],zs=[-1600,-81,-63];
  for(let x=-84;x<=84;x+=step) xs.push(x);
  for(let z=-48;z<=66;z+=step) zs.push(z);
  xs.push(96,111,1600); zs.push(78,93,1600);
  let last;
  for(let j=0;j<zs.length;j++) {
    const row=[];
    for(let i=0;i<xs.length;i++) {
      const x=xs[i], z=zs[j];
      const [d,y,c]=shape(x,z);
      row.push({p:[x,y,z],d,c:tint(c,.94+.115*hash(x,z))});
      if(sea) {
        verts.push(x,0,z);
        uv.push(Math.max(-50,d),0);
      }
      if(!j||!i) continue;
      const a=last[i-1], b=row[i-1], k=row[i], e=last[i];
      if(Math.max(a.d,b.d,k.d,e.d)>-.5) {
        if(hash(i,j)<.5) land.quad(a.p,b.p,k.p,e.p,a.c,b.c,k.c,e.c);
        else land.quad(b.p,k.p,e.p,a.p,b.c,k.c,e.c,a.c);
      }
      if(sea) {
        const h=j*xs.length+i, t=h-xs.length;
        if(Math.min(a.d,b.d,k.d,e.d)<1) indices.push(t-1,h-1,h,t-1,h,t);
      }
    }
    last=row;
  }
  root.add(land.mesh('Shore • relief',sanded()));
  if(!sea) return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const obj=new T.Mesh(g,seaFinish(colors,far));
  obj.name='Sea • shallows and foam';
  obj.receiveShadow=true;
  root.add(obj);
}

export function blankSea(k) {
  const plane=new T.PlaneGeometry(3200,3200);
  plane.rotateX(-Math.PI/2);
  const uv=plane.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setX(i,-50);
  return new T.Mesh(plane,seaFinish(areas[k].colors,true));
}

