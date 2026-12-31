// node --import tsx scripts/pacific-quay-check.ts
import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { pacificDeck, pacificDeckUV, isPacificWharf, yardUV } from '../src/client/render/pacificQuay';
import { Environment3D } from '../src/client/render/env';
import { Terrain } from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const gfx={...PRESETS.low,preset:'low'} as const;
for(const def of MAPS){
 const w=buildWorld(def,true), before=w.heights.slice(), surf=w.surf.slice();
 const content=JSON.stringify([w.piers,w.buildings,w.roads]);
 const here=def.id==='pacific';
 A.equal(isPacificWharf(w),here);
 const t=new Terrain(w,gfx);
 const s={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:T.CanvasTexture}>};
 t.material.onBeforeCompile(s as never,null as never);
 A.equal(!!s.uniforms.uPacificYard,here);
 const e=Object.assign(Object.create(Environment3D.prototype),{w,gfx,group:new T.Group(),materials:[],tiles:[],district:{}});
 e.buildPiers();e.group.updateMatrixWorld(true);
 const solid=e.group.children.filter((m:T.Mesh)=>!(m as T.InstancedMesh).isInstancedMesh&&m.geometry?.attributes.position.count===24) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[];
 A.equal(solid.length,w.piers.length);
 const atlas=here?pacificDeck():undefined;
 let faces=0,numeric=0;
 for(let i=0;i<solid.length;i++){
  const m=solid[i],p=w.piers[i],d=p.y+14;
  A.deepEqual(m.position.toArray(),[p.x,p.y-d/2,p.z]); A.equal(m.rotation.y,p.rot);
  A.equal(m.material.map,atlas??null);
  const ref=new T.BoxGeometry(p.w,d,p.d);
  A.deepEqual(m.geometry.attributes.position.array,ref.attributes.position.array);
  A.deepEqual(m.geometry.index!.array,ref.index!.array);
  A.deepEqual(m.geometry.attributes.normal.array,ref.attributes.normal.array);
  A(m.castShadow && m.receiveShadow);ref.dispose();
  A.equal(w.groundAt(p.x,p.z),p.y);
  if(!here)continue;
  const uv=m.geometry.attributes.uv,P=m.geometry.attributes.position,N=m.geometry.attributes.normal;
  for(let j=0;j<P.count;j++){
   const u=uv.getX(j),v=1-uv.getY(j);
   A(u>.001&&v>.001&&u<.999&&v<.999);faces++;
   if(N.getY(j)>.8)A(u>=(8+185*i-.001)/768 && u<=(173+185*i+.001)/768);
  }
  const gr={...T.ShaderLib.standard,uniforms:{}};
  m.material.onBeforeCompile(gr as never,null as never);
  A(!gr.fragmentShader.includes('textureGrad(uQuayGrain'),'extra close texture on low');
  const sample=atlas!.image.getContext('2d');
  const text=sample.getImageData(8+i*185+60,455,45,24).data;
  let white=0;
  for(let j=0;j<text.length;j+=4)white+=+(text[j]>169&&text[j+1]>172);
  A(white>20,'no visible berth number');numeric++;
 }
 if(here){
  const qty=e.group.children.length;
  A.equal(qty,8); // original three static decks, three bollard pools, two existing tile groups
  A(s.fragmentShader.includes('dFine=textureGrad(map') && s.fragmentShader.includes('yardPaint=textureGrad(uPacificYard'));
  const rich=Object.assign(Object.create(Environment3D.prototype),{w,gfx:{...PRESETS.high,preset:'high'},group:new T.Group(),materials:[],tiles:[],district:{}});
  rich.buildPiers();
  const richMat=rich.materials[0] as T.MeshStandardMaterial, gs={...T.ShaderLib.standard,uniforms:{}};
  const restored=pacificDeck(true);
  A.equal(richMat.map,restored); A.notEqual(restored,atlas);
  A.equal(restored.image.width,atlas!.image.width);
  A.equal(restored.image.height,atlas!.image.height);
  A(restored.generateMipmaps && restored.minFilter===atlas!.minFilter);
  const richSolid=rich.group.children.filter((m:T.Mesh)=>!(m as T.InstancedMesh).isInstancedMesh&&m.geometry?.attributes.position.count===24) as T.Mesh<T.BufferGeometry>[];
  A.equal(richSolid.length,solid.length);
  for(let j=0;j<solid.length;j++){
    const a=solid[j],b=richSolid[j];
    for(const key of ['position','normal','uv'])A.deepEqual(a.geometry.attributes[key].array,b.geometry.attributes[key].array);
    A.deepEqual(a.geometry.index!.array,b.geometry.index!.array);
    A.deepEqual(a.position.toArray(),b.position.toArray());
  }
  const pack=restored.image.getContext('2d'), plain=atlas!.image.getContext('2d');
  const compare=(x:number,y:number,w:number,h:number)=>{
    const a=plain.getImageData(x,y,w,h).data,b=pack.getImageData(x,y,w,h).data;
    let visible=0,mean=0;
    for(let i=0;i<a.length;i+=4){
      A.equal(a[i+3],b[i+3]);
      const delta=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])));
      mean+=delta; if(delta>=8)visible++;
    }
    return {visible,mean:mean/(w*h)};
  };
  for(let q=0;q<3;q++)A.deepEqual(compare(2+185*q,2,177,564),{visible:0,mean:0});
  const long=compare(560,8,200,552),tip=compare(8,583,243,174);
  A(long.visible>5500&&tip.visible>1700,'weathering too subtle across walls');
  A(long.mean<15&&tip.mean<15,'concrete art changed the base colour excessively');
  console.log({restoredQuayVisiblePixels:{long,tip},geometryAndDeck:'identical'});

  richMat.onBeforeCompile(gs,null);
  A(gs.fragmentShader.includes('textureGrad(uQuayGrain'),'missing higher quality grain');
  const tex=s.uniforms.uPacificYard.value;
  A.equal(tex.image.width,768); A.equal(tex.image.height,256);
  A(tex.generateMipmaps && tex.minFilter===T.LinearMipmapLinearFilter);
  const y=tex.image.getContext('2d'), data=y.getImageData(0,0,768,256).data;
  let drawn=0, covered=0;
  for(let j=0;j<256;j++)for(let i=0;i<768;i++){
   const alpha=data[(i+768*j)*4+3];
   if(alpha){
    const x=((i+.5)/768-.5)*652, z=-2913+((j+.5)/256-.5)*232;
    A(w.heightAt(x,z)>.65,'paint underwater');
    drawn++; if(alpha===255)covered++;
   }
   if(!i||!j||i===767||j===255)A.equal(alpha,0,'texture bleeds over local boundary');
  }
  A(drawn>100000&&covered>54000);
  const hatch=(x:number,z:number)=>{
   const [u,v]=yardUV(x,z),k=(Math.floor(u*768)+(Math.floor((1-v)*256)*768))*4;
   return data[k]+data[k+1];
  };
  A(hatch(6.5,-2991)>hatch(4.5,-2991)+25,'missing lane paint on ramp approach');
  const a=atlas!.image.getContext('2d').getImageData(558,8,203,552).data;
  let upper=0, tide=0;
  for(let z=0;z<552;z++){
   upper+=a[(z*203+28)*4];tide+=a[(z*203+47)*4];
  }
  A(tide<upper*.91,'tidal wall not darker than dry surface');
  let disposes=0;tex.addEventListener('dispose',()=>disposes++);t.dispose();A.equal(disposes,1);
  console.log({map:def.id,berths:solid.length,faceVertices:faces,numeric,drawn,covered,objects:qty,tideRatio:tide/upper});
 }else t.dispose();
 A.deepEqual(w.heights,before);A.deepEqual(w.surf,surf);A.equal(JSON.stringify([w.piers,w.buildings,w.roads]),content);
}
