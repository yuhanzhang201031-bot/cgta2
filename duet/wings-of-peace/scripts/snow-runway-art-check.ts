import A from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runwayTexture} from '../src/client/render/textures';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const [dry,winter]=[runwayTexture(),runwayTexture(true)];
A.notEqual(winter,dry);A.equal(runwayTexture(),dry);A.equal(runwayTexture(true),winter);
A.equal(winter.anisotropy,dry.anisotropy);A.equal(winter.wrapS,dry.wrapS);A.equal(winter.wrapT,dry.wrapT);
const w=256,h=2048,data=[dry,winter].map(t=>t.image.getContext('2d').getImageData(0,0,w,h).data);
const [d,s]=data;
let pixels=0,left=0,right=0;const stops=new Set<number>();
for(let y=0;y<h;y++){
 let bound=0;
 for(let x=0;x<w;x++){
  const k=(y*w+x)*4;A.equal(d[k+3],s[k+3]);
  if(d[k]===s[k]&&d[k+1]===s[k+1]&&d[k+2]===s[k+2])continue;
  A(x<33||x>=w-33,'active surface unchanged');
  A(!(x>=6&&x<10||x>=w-10&&x<w-6),'white edge stripes unchanged');
  pixels++;if(x<33){left++;bound=x;}else right++;
 }
 stops.add(bound);
}
A(pixels>40000&&pixels<130000&&left>18000&&right>18000);
A(stops.size>=16);
if(process.argv[2]){
 const shot=createCanvas(1280,660),c=shot.getContext('2d');
 c.fillStyle='#17232e';c.fillRect(0,0,1280,660);
 c.fillStyle='#f6f1e3';c.font='bold 29px sans-serif';c.fillText('Snow Ridge · runway surface preview',36,51);
 for(let i=0;i<2;i++){
  const x=36+622*i;
  c.fillStyle='#c5ced1';c.fillRect(x,110,585,472);
  c.drawImage([dry,winter][i].image,0,160,256,295,x+38,110,508,472);
  c.fillStyle='#f6f1e3';c.font='bold 18px sans-serif';
  c.fillText(i?'AFTER  ·  Snow Ridge edge frost':'BEFORE  ·  same dry surface as warm maps',x,622);
 }
 c.font='14px sans-serif';c.fillStyle='#a9bfce';c.fillText('Actual procedural runway texture in a software preview; not a live screenshot.',36,646);
 writeFileSync(process.argv[2],shot.toBuffer('image/jpeg',93));
}
console.log({pixels,left,right,edgeProfiles:stops.size,dimensions:[w,h],activeSurfaceAndPaint:'unchanged'});
