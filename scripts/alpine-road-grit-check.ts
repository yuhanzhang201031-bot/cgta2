import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {roadTexture} from '../src/client/render/textures';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const W=128,H=512;
const old=roadTexture('road'),next=roadTexture('road',false,true);
A.notEqual(old,next);A.equal(next,roadTexture('road',false,true));
A.equal(old.wrapT,next.wrapT);A.equal(old.generateMipmaps,next.generateMipmaps);A.equal(old.colorSpace,next.colorSpace);
for(const k of ['dirt','highway','street'] as const)A.equal(roadTexture(k),roadTexture(k,false,true));
A.equal(roadTexture('road',true,true),roadTexture('road',true));
const sample=(t:typeof old)=>t.image.getContext('2d').getImageData(0,0,W,H).data as Uint8ClampedArray;
const [a,b]=[sample(old),sample(next)];
let visible=0,protectedPixels=0,changed=0;
const rowCounts=[new Set<number>(),new Set<number>()];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const i=4*(y*W+x),u=(x+.5)/W,edge=Math.min(u,1-u);
 const paint=Math.abs(u-.5)<1/64&&y%64<36 || edge>=2/64&&edge<4/64;
 const delta=Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])));
 if(delta)changed++;
 if(edge>=.181||paint){A.equal(delta,0);protectedPixels++;}
 if(delta>8){visible++;rowCounts[x<W/2?0:1].add(y);}
 A.equal(a[i+3],255);A.equal(b[i+3],255);
}
A(visible>3000&&rowCounts.every(set=>set.size>450),JSON.stringify({visible,changed,rows:rowCounts.map(s=>s.size)}));
console.log({changed,visible,protectedPixels,rows:rowCounts.map(s=>s.size)});
if(process.argv[2]){
 const proof=createCanvas(1210,700),p=proof.getContext('2d');
 p.fillStyle='#16212b';p.fillRect(0,0,1210,700);
 p.fillStyle='#e9eced';p.font='bold 25px sans-serif';p.fillText('ALPINE COAST  /  ROAD EDGES AFTER THAW',28,43);
 for(const [i,t] of [old,next].entries()){
   const X=28+i*590; p.fillStyle='#dbe5e7';p.font='bold 16px sans-serif';
   p.fillText(i?'V122  /  GRAVEL FANS AND MELTWATER RIM':'V121  /  PRIOR ROAD SHOULDER',X,78);
   p.drawImage(t.image,0,27,W,165,X,98,562,161);
   p.fillStyle='#425448';p.fillRect(X,277,562,350);
   for(let yy=0;yy<350;yy++){
     const z=yy/349,half=10+271*z;
     const ty=((Math.floor(660/(1+z*6.3)))%H+H)%H;
     p.drawImage(t.image,0,ty,W,1,X+281-half,277+yy,half*2,1);
   }
 }
 p.fillStyle='#b7c9ce';p.font='15px sans-serif';
 p.fillText('CPU material comparison at fixed scale and angle; not a game screenshot.',28,668);
 writeFileSync(process.argv[2],proof.toBuffer('image/jpeg',{quality:95}));
}
