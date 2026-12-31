import A from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runwayTexture} from '../src/client/render/textures';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const W=256,H=2048,dry=runwayTexture(),worn=runwayTexture(false,true),snow=runwayTexture(true);
A.notEqual(worn,dry);A.equal(runwayTexture(false,true),worn);A.equal(runwayTexture(true,true),snow);
A.equal(worn.anisotropy,dry.anisotropy);A.equal(worn.wrapS,dry.wrapS);A.equal(worn.wrapT,dry.wrapT);
A.deepEqual([worn.image.width,worn.image.height],[W,H]);
const [d,s]=[dry,worn].map(t=>t.image.getContext('2d').getImageData(0,0,W,H).data);
let changed=0,markings=0,edge=0;
const band=Array.from({length:2},()=>Array.from({length:2},()=>({dark:0,n:0})));
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const k=(y*W+x)*4;
 A.equal(d[k+3],255);A.equal(s[k+3],255);
 const same=d[k]===s[k]&&d[k+1]===s[k+1]&&d[k+2]===s[k+2];
 if(d[k]>215){A(same,'striping differs');markings++;}
 if(x<15||x>=W-15){A(same,'outer surface differs');edge++;}
 if(!same)changed++;
 const end=Math.min(y,H-1-y)/H;
 if(end>.12&&end<.19&&((x>=95&&x<=109)||(x>=146&&x<=159))){
   const r=band[y<H/2?0:1][x<W/2?0:1];
   if(s[k]<62)r.dark++;r.n++;
 }
}
A(changed>78000&&changed<100000);
A(markings>12000&&edge===61440);
for(const end of band)for(const lane of end)A(lane.dark/lane.n>.26,'missing bilateral rubber mark');
if(process.argv[2]){
 const shot=createCanvas(1400,1016),c=shot.getContext('2d');
 c.fillStyle='#17232e';c.fillRect(0,0,1400,1016);
 c.fillStyle='#f6f1e3';c.font='bold 30px sans-serif';c.fillText('Steel Horizon  ·  Warm runway surface',32,51);
 for(const [i,t] of [dry,worn].entries()){
  const x=32+i*684;
  c.fillStyle='#f6f1e3';c.font='bold 19px sans-serif';c.fillText(i?'V120  ·  layered rubber and asphalt':'V119  ·  original asphalt',x,95);
  // Same fixed crop top-down near the arrival end, texture pixels unretouched.
  c.drawImage(t.image,0,120,W,380,x+53,115,540,433);
  c.fillText('Near view  ·  unchanged markings',x+53,575);
  // Fixed CPU perspective of the same pixels down the entire expanse.
  c.fillStyle='#59614b';c.fillRect(x,611,648,349);
  for(let row=0;row<349;row++){
   const q=row/349,width=52+q*580,sy=Math.min(H-1,Math.floor(H*.92*(1-q)**1.2+H*.04));
   c.drawImage(t.image,0,sy,W,1,x+(648-width)/2,611+row,width,1);
  }
 }
 c.fillStyle='#a9bfce';c.font='15px sans-serif';c.fillText('Fixed CPU texture comparisons. Same runway mask, no extra assets or geometry; not gameplay screenshots.',32,993);
 writeFileSync(process.argv[2],shot.toBuffer('image/jpeg',94));
}
console.log({changed,markings,outerUnchanged:edge,band,bytes:W*H*4,sharedTexture:true});
