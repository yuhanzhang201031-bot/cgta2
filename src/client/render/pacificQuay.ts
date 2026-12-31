import * as T from 'three';
import { clamp, Noise2D, RNG, smoothstep } from '../../shared/noise';
import type { Pier, World } from '../../shared/world';
import { terrainDetail } from './textures';

// Fictional civilian port artwork, projected onto existing collision-free
// render surfaces. No new prop, road, route or port plan is created here.
const O=768;
type Tile={x:number;y:number;w:number;h:number;u:number;v:number};
const top=(i:number):Tile=>({x:8+185*(i%3),y:8,w:165,h:552,u:28,v:240});
const side:Tile={x:560,y:8,w:200,h:552,u:17.5,v:240};
const end:Tile={x:8,y:583,w:243,h:174,u:28,v:17.5};
type RGB=[number,number,number];
const noise=new Noise2D(79100);
const sharedDeck:Partial<Record<'base'|'restored',T.CanvasTexture>>={};

function raster(name:string,w:number,h:number){
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  const g=c.getContext('2d')!;
  const t=new T.CanvasTexture(c);t.name=name;
  t.colorSpace=T.SRGBColorSpace;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=8;return {g,t};
}
const cl=(v:number,l:number,r:number)=>clamp(v,l,r);
function colors(a:RGB,b:RGB,t:number):RGB{
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}
function pixel(g:CanvasRenderingContext2D,t:Tile,paint:(x:number,z:number)=>RGB, pad=6){
  const w=t.w+pad*2,h=t.h+pad*2,p=g.createImageData(w,h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=cl((i-pad+.5)/t.w,0,1)*t.u-t.u/2,z=cl((j-pad+.5)/t.h,0,1)*t.v-t.v/2;
    const k=(i+j*w)*4;
    const c=paint(x,z); p.data[k]=c[0];p.data[k+1]=c[1];p.data[k+2]=c[2];p.data[k+3]=255;
  }
  g.putImageData(p,t.x-pad,t.y-pad);
}
function work(g:CanvasRenderingContext2D,t:Tile,paint:()=>void){
  g.save();
  g.beginPath();g.rect(t.x,t.y,t.w,t.h);g.clip();
  g.transform(t.w/t.u,0,0,t.h/t.v,t.x+t.w/2,t.y+t.h/2);
  paint();g.restore();
}
function line(g:CanvasRenderingContext2D,c:string,width:number,d:readonly (readonly [number,number])[],dash:number[]=[]){
  g.strokeStyle=c;g.lineWidth=width;g.setLineDash(dash);g.beginPath();
  g.moveTo(...d[0]);for(const p of d.slice(1))g.lineTo(...p);g.stroke();g.setLineDash([]);
}
function stamp(g:CanvasRenderingContext2D,text:string,x:number,z:number,scale:number,turn=0){
  g.save();g.translate(x,z);g.rotate(turn);
  g.fillStyle='rgba(218,219,203,.78)';g.font='bold '+scale+'px monospace';g.textBaseline='middle';g.textAlign='center';
  g.fillText(text,0,0);g.restore();
}
function panel(x:number,z:number,seed:number){
  const m=noise.noise(x*.166+seed,z*.037)+.65*noise.noise(x*.046,z*.018+seed);
  const wear=noise.noise(x*.416,z*.21)*6.2+noise.noise(x*.82,z*.73)*4.4;
  return [131+m*16+wear,132+m*14+wear,121+m*13+wear] as RGB;
}
function nearLine(a:number,s:number){return Math.abs(a-Math.round(a/s)*s)}
function quayWall(y:number,z:number, face=0):RGB{
  const salt=noise.noise(z*.099+face,y*.28);
  const base=panel(y,z,1.72+face);
  const ySea=y+5.25; // side atlas y is measured down from the 17.5 m face center
  const damp=smoothstep(-1.46,.43,ySea+salt*.48);
  const green=smoothstep(-.93,-.13,ySea+salt*.45)*(1-smoothstep(.5,2.1,ySea));
  const scrub=Math.abs(salt)*10+noise.noise(z*.24,y*.79)*5;
  const wash=colors(base,[64+scrub,77+scrub,70+scrub],damp*.82);
  const tidal=colors(wash,[90+scrub,103+scrub,74+scrub],green*.50);
  const seam=(1-smoothstep(.02,.26,nearLine(z+4,10))) * (ySea<-.36?.14:.08);
  const streak=(1-smoothstep(.045,.22,nearLine(z+salt*.3,4.31+face*.61)))*.13*
    smoothstep(-8.5,-7.0,y)*(1-smoothstep(-2,1,y));
  return colors(tidal,[52,62,57],seam+streak);
}
// Concrete repair joints, recessed tie points and mineral leaks are painted
// into the two existing wall charts. The pavement chart stays identical.
function restoredQuayWall(y:number,z:number,face=0):RGB{
  const p=quayWall(y,z,face);
  const grain=noise.noise(z*.32+face*.72,y*.68);
  const cross=noise.noise(z*.12+1.47,y*.46+face);
  const courses=(1-smoothstep(.03,.145,Math.abs(y+7.11+grain*.085)))+
    .54*(1-smoothstep(.035,.175,Math.abs(y+6.02+cross*.09)));
  let color=colors(p,[83,89,79],courses*.48);
  const bay=Math.floor((z+4)/10),u=z+4-bay*10;
  const choice=((bay%7)+7)%7;
  const repair=choice===2||choice===5;
  if(repair){
    const margin=1.28+choice*.251, edge=.18+.12*cross;
    const patch=smoothstep(margin-edge,margin+edge,u)*
      (1-smoothstep(8.64-edge,8.64+edge,u))*
      smoothstep(-8.45,-8.21,y+grain*.13)*(1-smoothstep(-6.27,-6.05,y+grain*.23));
    const shade=noise.noise(z*.25+3.21,y*.72)*12;
    color=colors(color,[158+shade,152+shade,134+shade],patch*.51);
    const lip=patch*(1-smoothstep(.015,.13,Math.abs(y+6.31+grain*.23)));
    color=colors(color,[77,77,67],lip*.28);
  }
  for(const [level,phase] of [[-7.71,0],[-6.56,1.56]] as const){
    const center=nearLine(u+phase-1.59,3.2);
    const d=Math.hypot(center,(y-level)*1.17);
    const rim=(1-smoothstep(.28,.48,d)) * .29;
    const pit=(1-smoothstep(.095,.25,d)) * .62;
    color=colors(colors(color,[157,155,137],rim),[61,66,62],pit);
  }
  // Long narrow calcite drips whiten above the tide; biofilm darkens
  // below it. Broken edges follow the rough concrete, not the wave shader.
  const dripZ=nearLine(z+4+cross*.48,10);
  const drip=smoothstep(-7.10,-6.55,y)*(1-smoothstep(-5.6,-4.65,y))*
    (1-smoothstep(.1,.45+grain*.14,dripZ))*smoothstep(-.51,.42,cross+.22);
  color=colors(color,[182,175,156],.61*drip);
  const tideY=y+5.25;
  const washEdge=Math.abs(tideY-.48-.68*cross-.27*grain);
  const halo=(1-smoothstep(.035,.35,washEdge))*smoothstep(-.49,.52,grain+.14);
  const deep=smoothstep(.09,.79,tideY+cross*.45)*(1-smoothstep(1.31,2.74,tideY))*
    smoothstep(-.62,.55,cross+.46*grain+.14);
  return colors(colors(color,[121,129,98],halo*.6),[47,67,56],deep*.53);
}
// Baked into each berth's existing deck chart on both presets. Broken
// aggregate edges surround inset iron grates; the darker trace drains
// toward the quay edge without repainting lane markings or bay numbers.
function drainRepairs(g:CanvasRenderingContext2D,berth:number){
  const rng=new RNG(8213+berth*359);
  for(const [i,z] of [-58+berth*3,-17-berth*3,27+berth*2,63-berth*2].entries()){
    const edge=(berth+i)%2?1:-1;
    g.save();g.translate(edge*9.48,z);g.scale(edge,1);
    const trace=g.createLinearGradient(.2,0,4.2,0);
    trace.addColorStop(0,'rgba(48,59,54,.46)');trace.addColorStop(.55,'rgba(58,68,62,.23)');
    trace.addColorStop(1,'rgba(66,72,62,0)');
    g.fillStyle=trace;g.beginPath();g.moveTo(.34,-.87);
    g.bezierCurveTo(1.42,-.9,2.6,-.34,4.20,-.56);g.lineTo(4.25,.53);
    g.bezierCurveTo(2.4,.66,2.15,.36,.28,1.14);g.closePath();g.fill();
    // The outer seal and repaired slab are deliberately asymmetrical.
    const box=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    g.beginPath();g.moveTo(-1.38,-1.68);g.lineTo(-.27,-1.95);g.lineTo(1.05,-1.61);
    g.lineTo(1.25,.31);g.lineTo(.96,1.79);g.lineTo(-.91,1.65);g.lineTo(-1.35,1.17);
    g.closePath();g.fillStyle='rgba(162,155,132,.72)';g.fill();
    g.strokeStyle='rgba(68,70,61,.53)';g.lineWidth=.12;g.stroke();
    for(let j=0;j<22;j++){
      const x=rng.range(-1.08,.96),y=rng.range(-1.45,1.41);
      box(x,y,rng.range(.08,.2),rng.range(.07,.22),j%3?'rgba(83,85,72,.32)':'rgba(196,185,157,.53)');
    }
    box(-.84,-1.28,1.68,2.56,'#625f52');box(-.74,-1.15,1.48,2.30,'#343e3e');
    for(let j=0;j<5;j++)box(-.61,-.96+j*.44,1.22,.17,'#92968a');
    box(-.04,-1.04,.12,2.08,'#6a736b');
    for(const end of [-1,1])box(-.62,end*1.2-.06,1.24,.12,'#989381');
    g.restore();
  }
}
export function pacificDeck(restored=false){
  const key=restored?'restored':'base';
  if(sharedDeck[key])return sharedDeck[key]!;
  const {g,t}=raster('Pacific | wharf concrete atlas'+(restored?' · repaired wall':''),O,O);
  g.fillStyle='#777b72';g.fillRect(0,0,O,O);
  for(let i=0;i<3;i++){
    const q=top(i),r=new RNG(340+i);
    pixel(g,q,(x,z)=>{
      const p=panel(x,z,i*.53);
      const dark=.38*smoothstep(10.3,13.8,Math.abs(x))+
        .22*smoothstep(.29,.70,noise.noise(x*.183+1,z*.037+.953));
      const seam=Math.max(1-smoothstep(.023,.24,nearLine(z+4,12)),
        .56*(1-smoothstep(.035,.15,nearLine(x-2.6,8.4))));
      return colors(p,[72,74,66],dark+.26*seam);
    });
    work(g,q,()=>{
      line(g,'rgba(190,178,136,.66)',.34,[[-7.45,-115],[-7.45,117]], [3.5,5.6]);
      line(g,'rgba(190,178,136,.66)',.34,[[7.45,-115],[7.45,117]], [3.5,5.6]);
      for(const skip of [-1,1]){
        line(g,'rgba(125,123,99,.83)',.53,[[skip*10.62,-113],[skip*10.62,118]]);
        for(let z=-105;z<=116;z+=24){
          g.fillStyle='rgba(40,46,47,.6)';g.fillRect(skip*10.62-.46,z-.63,.92,1.26);
          for(let h=0;h<4;h++){
            line(g,'rgba(173,172,151,.50)',.18,[[skip*10.62-.36,z-.46+h*.29],[skip*10.62+.36,z-.46+h*.29]]);
          }
        }
      }
      for(const z of [-86,86]){
        line(g,'rgba(194,186,154,.67)',.41,[[-6.53,z],[6.53,z]],[1.52,.94]);
        stamp(g,'0'+(i+1),0,z+(z>0?-4.8:4.8),4.6,z<0?Math.PI:0);
      }
      drainRepairs(g,i);
      for(let j=0;j<115;j++){
        const x=r.range(-13.4,13.4),z=r.range(-115,119);
        g.fillStyle='rgba(62,68,60,'+r.range(.05,.18)+')';
        g.fillRect(x,z,r.range(.10,.57),r.range(.20,.87));
      }
    });
  }
  const paint=restored?restoredQuayWall:quayWall;
  pixel(g,side,(y,z)=>paint(y,z));
  pixel(g,end,(x,y)=>paint(y,x+.41,1));
  return sharedDeck[key]=t;
}

/** Update UV only. Box positions, counts and collisions are untouched. */
export function pacificDeckUV(g:T.BufferGeometry,p:Pier,index:number) {
  const a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
  for(let i=0;i<a.count;i++){
    const X=a.getX(i)/p.w+.5,Y=.5-a.getY(i)/(p.y+14),Z=a.getZ(i)/p.d+.5;
    const q = n.getY(i)>.8?top(index):Math.abs(n.getZ(i))>.8?end:side;
    const [u,v] = q===side?[Y,n.getX(i)>0?Z:1-Z]:q===end?[X,Y]:[X,Z];
    uv.setXY(i,(q.x+q.w*u)/O,1-(q.y+q.h*v)/O);
  }
  uv.needsUpdate=true;
}

const yard={x:0,z:-2913,w:652,d:232,px:768,pz:256};
export const yardUV=(x:number,z:number)=>[(x-yard.x)/yard.w+.5,.5-(z-yard.z)/yard.d];
export const isPacificWharf=(w:World)=>w.def.id==='pacific'&&w.piers.length===3&&
  w.piers.every(p=>p.rot===0&&p.w===28&&p.d===240&&p.y===3.5);
export function pacificYard(w:World){
  const {g,t}=raster('Pacific | working yard',yard.px,yard.pz);
  const T:Tile={x:0,y:0,w:yard.px,h:yard.pz,u:yard.w,v:yard.d};
  const mask=g.createImageData(T.w,T.h);
  pixel(g,T,(x,z)=>{
    const p=panel(x,z,7.3),wet=smoothstep(.18,.64,noise.noise(x*.027,z*.042))* .35;
    const joints=(1-smoothstep(.04,.39,nearLine(x+2.4,11.2)))+(1-smoothstep(.11,.38,nearLine(z-1.4,9.4)));
    return colors(p,[52,58,54],wet+.17*joints);
  },0);
  work(g,T,()=>{
    const z=(v:number)=>v-yard.z;
    for(const [i,p] of w.piers.entries()) {
      const x=p.x;
      // The truck lane ends on its own landing. Markings never imply a new
      // route, new deck or collision geometry outside the existing port.
      line(g,'rgba(212,196,141,.73)',1.10,[[x-6.5,z(-3005)],[x-6.5,z(-2987)],[x-11.7,z(-2978)],[x-48,z(-2978)]]);
      line(g,'rgba(212,196,141,.73)',1.10,[[x+6.5,z(-3005)],[x+6.5,z(-2987)],[x+11.7,z(-2978)],[x+48,z(-2978)]]);
      for(const dir of [-1,1]){
       line(g,'rgba(221,221,201,.67)',.86,[[x+dir*8.8,z(-2996)],[x+dir*8.8,z(-3006)]],[3,2]);
       for(let k=0;k<5;k++){
        const a=x+dir*(37+1.69*k);
        line(g,'rgba(134,122,79,.58)',.82,[[a,z(-2974)],[a+2.8,z(-2970)]]);
       }
      }
      stamp(g,'0'+(i+1),x,z(-2961),6.3);
    }
    for(const b of w.buildings){
      if(b.type!=='container'||Math.abs(b.z-yard.z)>T.v/2-6||Math.abs(b.x)>T.u/2-15)continue;
      g.save();g.translate(b.x,z(b.z));g.rotate(-b.rot);
      const x=b.w/2+2.2,y=b.d/2+2.2;
      g.fillStyle='rgba(51,57,56,.23)';g.fillRect(-x,-y,2*x,2*y);
      for(const sx of [-1,1])for(const sz of [-1,1]){
       line(g,'rgba(214,200,157,.62)',.75,[[sx*(x-2.3),sz*y],[sx*x,sz*y],[sx*x,sz*(y-2.6)]]);
      }
      g.restore();
    }
    for(const s of [-1,1]){
      line(g,'rgba(210,205,174,.63)',1.10,[[s*14,z(-2915)],[s*254,z(-2915)]],[5.5,7.7]);
      line(g,'rgba(46,57,53,.45)',.82,[[s*58,z(-2922)],[s*259,z(-2922)]]);
    }
  });
  for(let j=0;j<T.h;j++)for(let i=0;i<T.w;i++){
    const x=(i+.5)/T.w*T.u-T.u*.5,z=yard.z+(j+.5)/T.h*T.v-T.v*.5;
    const bank=-3019+noise.noise(x*.028,7.6)*3.6;
    const edge=(1-smoothstep(278,320,Math.abs(x)))*smoothstep(bank,bank+9,z)*(1-smoothstep(-2880,-2806,z));
    const a=edge*smoothstep(.65,2.8,w.heightAt(x,z));
    mask.data[(i+T.w*j)*4+3]=Math.round(255*a);
  }
  const c=document.createElement('canvas');c.width=T.w;c.height=T.h;
  c.getContext('2d')!.putImageData(mask,0,0);
  g.globalCompositeOperation='destination-in';g.drawImage(c,0,0);g.globalCompositeOperation='source-over';
  return t;
}

export const quayFloor = `
#ifdef USE_MAP
  vec2 quayUV = vec2(vMapUv.x * (22.0 / ${yard.w}.0) + .5,
                     .5 - (vMapUv.y * 22.0 - (${yard.z}.0)) / ${yard.d}.0);
  vec2 quayDx=dFdx(quayUV),quayDy=dFdy(quayUV);
  if (max(abs(quayUV.x-.5),abs(quayUV.y-.5)) < .5) {
    vec4 apron = textureGrad(uPacificYard,quayUV,quayDx,quayDy);
    float textureDensity=.81 + .37*dMid + .39*(dFine-.57)*nearK;
    diffuseColor.rgb = mix(diffuseColor.rgb,apron.rgb*textureDensity,apron.a);
  }
#endif`;


// Use the terrain's existing repeatable grain. The high-frequency layer
// is limited to close views; the single atlas already carries far details.
const pierGrainCoords = 'varying vec3 vQuayLocal;\n';
export function pierFinish(mat:T.Material){
  let grain:T.Texture|undefined;
  mat.addEventListener('dispose', () => { grain?.dispose(); grain = undefined; });
  mat.customProgramCacheKey = ()=>'pacific-concrete';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uQuayGrain = { value:grain ??= terrainDetail().clone() };
    sh.vertexShader = pierGrainCoords + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvQuayLocal=transformed;');
    sh.fragmentShader = pierGrainCoords + 'uniform sampler2D uQuayGrain;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 grains = vec2(vQuayLocal.x+vQuayLocal.y*.64,vQuayLocal.z+vQuayLocal.y*.79)*.53;
      vec2 grainX=dFdx(grains),grainY=dFdy(grains);
      float grainFade=(1.-smoothstep(16.,74.,length(vViewPosition)))*
        (1.-smoothstep(.021,.18,max(length(grainX),length(grainY))));
      if(grainFade>.001){
        float grit=textureGrad(uQuayGrain,grains,grainX,grainY).r;
        diffuseColor.rgb *= 1. + (grit-.57)*1.08*grainFade;
      }
    `);
  };
}


// On low graphics, the yard sample replaces (rather than adds to) the
// fine terrain sample. Outside the wharf, normal terrain details remain.
// Explicit gradients keep both sides of the conditional correctly mipped.
export const quayFastSample = `
  vec2 fastUV = vec2(vMapUv.x * (22.0 / ${yard.w}.0) + .5,
                     .5 - (vMapUv.y * 22.0 - (${yard.z}.0)) / ${yard.d}.0);
  vec2 fineUV = vMapUv * 7.31 + vec2(.37,.71);
  vec2 fineX=dFdx(fineUV), fineY=dFdy(fineUV);
  vec2 fastX=dFdx(fastUV), fastY=dFdy(fastUV);
  vec4 yardPaint=vec4(0.);
  float dFine=.57;
  if (max(abs(fastUV.x-.5),abs(fastUV.y-.5)) < .5) {
    yardPaint=textureGrad(uPacificYard,fastUV,fastX,fastY);
  } else {
    dFine=textureGrad(map,fineUV,fineX,fineY).r;
  }
`;
export const quayFastPaint = `
#ifdef USE_MAP
  diffuseColor.rgb = mix(diffuseColor.rgb,yardPaint.rgb*(.81 + .37*dMid),yardPaint.a);
#endif
`;
