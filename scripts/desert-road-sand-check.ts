import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {roadTexture} from '../src/client/render/textures';
import {Environment3D} from '../src/client/render/env';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const W=128,H=512;
const proof=createCanvas(1056,618),p=proof.getContext('2d');
p.fillStyle='#161d24';p.fillRect(0,0,1056,618);p.fillStyle='#e6eef0';p.font='bold 22px sans-serif';
p.fillText('DESERT FRONTIER   /   WINDBLOWN ROAD SHOULDERS',16,33);
p.font='15px sans-serif';
for(const [k,kind] of (['road','highway'] as const).entries()){
 const a=roadTexture(kind),b=roadTexture(kind,true);
 A.notEqual(a,b);A.equal(b,roadTexture(kind,true));A.equal(b.generateMipmaps,a.generateMipmaps);
 A.equal(b.wrapT,T.RepeatWrapping);A.equal(b.colorSpace,a.colorSpace);
 A.deepEqual([b.image.width,b.image.height],[W,H]);
 const rgba=(t:T.Texture)=>t.image.getContext('2d').getImageData(0,0,W,H).data as Uint8ClampedArray;
 const [before,after]=[rgba(a),rgba(b)];
 let visible=0,lanes=0;const rows=new Set<number>();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=(y*W+x)*4,edge=Math.min(x+.5,W-x-.5)/W;
  const line=Math.abs((x+.5)/W-.5)<1/64&&y%64<36||edge>=2/64&&edge<4/64;
  A.equal(after[i+3],255);
  const d=Math.max(...[0,1,2].map(k=>Math.abs(after[i+k]-before[i+k])));
  if(line||edge>=.175){A.equal(d,0,'unchanged lane and stripe');lanes++;}
  if(d>=8){visible++;rows.add(y);}
 }
 A(visible>5200&&visible<19500&&rows.size>460);A(lanes>43000);
 for(const [j,t] of [a,b].entries()){
  const X=16+(k*2+j)*260;
  p.fillStyle='#e6eef0';p.fillText(kind.toUpperCase()+' · '+(j?'SAND POCKETS':'BEFORE'),X,66);
  p.drawImage(t.image,X,82,240,512);
 }
 console.log({kind,visible,unchangedLanesAndStripes:lanes,visibleRows:rows.size});
}
for(const k of ['dirt','street'] as const)A.equal(roadTexture(k,true),roadTexture(k));
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/jpeg',{quality:91}));
for(const def of MAPS){
 const w=buildWorld(def,true), original=JSON.stringify([w.roads,w.piers,w.bridges,w.airfields]), heights=w.heights.slice();
 const count:Record<string,number>={};
 for(const preset of ['low','medium'] as const){
  const e=new Environment3D(w,{...PRESETS[preset],preset},false,w);
  const chosen=new Map(w.roads.map(r=>[roadTexture(r.kind,def.id==='desert'&&preset!=='low',def.id==='alpine'&&preset!=='low'),r.kind]));
  let n=0;
  for(const {obj} of e.tiles){
   const m=obj as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
   if(!m.geometry?.hasAttribute('keepStripe'))continue;
   A(m.material?.map&&chosen.has(m.material.map),'only expected road texture selected');
   A(m.geometry.hasAttribute('uv'));n++;
  }
  A(n>0); count[preset]=n;
  A.equal(JSON.stringify([w.roads,w.piers,w.bridges,w.airfields]),original);
  A.deepEqual(w.heights,heights);e.dispose();
 }
 A.equal(count.low,count.medium);console.log(def.id,count);
}
