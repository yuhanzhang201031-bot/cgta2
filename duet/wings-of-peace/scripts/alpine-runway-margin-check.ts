import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {runwayTexture} from '../src/client/render/textures';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const tex=(snow:boolean,worn:boolean,coast:boolean)=>(runwayTexture as any)(snow,worn,coast);
const pix=(t:any)=>t.image.getContext('2d').getImageData(0,0,t.image.width,t.image.height).data;
const dry=tex(false,true,false), tide=tex(false,true,true), d=pix(dry),s=pix(tide), w=dry.image.width;
const changed={left:0,right:0,center:0,paint:0,alpha:0};for(let k=0;k<d.length;k+=4){const x=(k/4)%w;if(d[k+3]!==s[k+3])changed.alpha++; if(d[k]!==s[k]||d[k+1]!==s[k+1]||d[k+2]!==s[k+2]){if(x<36)changed.left++;else if(x>=w-36)changed.right++;else changed.center++;if(d[k]>215&&d[k+1]>215&&d[k+2]>215)changed.paint++;}}
const lowSame=tex(false,false,true)===tex(false,false,false),snowSame=tex(true,true,true)===tex(true,true,false),cached=tide===tex(false,true,true);
assert(lowSame&&snowSame&&cached);assert.equal(changed.center+changed.paint+changed.alpha,0);
if(process.argv.includes('--baseline'))assert.equal(changed.left+changed.right,0);else assert(changed.left>4000&&changed.right>4000);
const hash=(b:any)=>createHash('sha256').update(b).digest('hex');console.log(JSON.stringify({size:[w,dry.image.height],lowSame,snowSame,cached,changed,base:hash(d),coast:hash(s)}));
