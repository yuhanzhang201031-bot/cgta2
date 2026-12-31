// Fixed-camera software triangle/depth comparison of the *actual* boardwalk
// mesh before and after the addition. An art check, not a GPU or FPS benchmark.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {settings} from '../src/client/settings';
import {buildMetroQuayWalk} from '../src/client/render/metroQuayWalk';
import {buildMetroSaltGarden} from '../src/client/render/metroSaltGarden';
import {onQuay,walkQuay} from '../src/client/metroSunprint';
const require=createRequire(import.meta.url);
const {createCanvas}=(()=>{try{return require('@napi-rs/canvas');}catch{return require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');}})();
const sw=480,sh=270,board=createCanvas(sw*2,sh*3),bc=board.getContext('2d');
const id=(a:ArrayLike<number>)=>createHash('sha256').update(Buffer.from((a as Float32Array).buffer,(a as Float32Array).byteOffset,(a as Float32Array).byteLength)).digest('hex');
const out:string[]=[],pier=buildWorld(MAP_BY_ID.metro,true).piers[0];assert.equal(pier.rot,0);
for(const low of [true,false]){
 settings.gfx.effects=low?'low':'high';
 const group=buildMetroQuayWalk(),shell=group.group.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,g=shell.geometry,dd=buildMetroSaltGarden(low),dp=dd.getAttribute('position');
 const a=g.getAttribute('position'),c=g.getAttribute('color'),u=g.getAttribute('uv'),before=a.count-dp.count;
 const drawMeshes=group.group.children.filter(o=>o instanceof T.Mesh).length;
 assert.equal(id((a.array as Float32Array).subarray(before*3)),id(dp.array),'garden appended once to existing shared draw');
 assert.equal(id(dp.array),id(buildMetroSaltGarden(low).getAttribute('position').array),'deterministic positions');
 assert.equal(a.count,c.count);assert.equal(before,13068);assert.equal(id((a.array as Float32Array).subarray(0,before*3)),'3375fbc0141c06d79f2e9f450a49b87bf08b5ad75aebe91b07352877a9bdf66f','V161 original boardwalk prefix untouched');assert.equal(g.groups.length,0);
 assert.equal(shell.material.map?.name,'Quay timber · cut grain, salt rims and fixings');assert.equal(g.index,null);
 assert(dp.count/3<(low?1800:4100),'triangle budget');
 const data=new T.Vector3(),tri=new T.Triangle(),pa=new T.Vector3(),pb=new T.Vector3(),pc=new T.Vector3();
 let minGap=Infinity,smallest=Infinity,maxH=0,samples=0;
 for(let i=0;i<dp.count;i++){
  data.fromBufferAttribute(dp,i);assert(Number.isFinite(data.x+data.y+data.z));
  const gap=Math.abs(data.x)-2.03;assert(gap>.90,'no encroachment into existing playable path');minGap=Math.min(minGap,gap);
  assert(Math.abs(data.x-6.8)<pier.w/2-.90);assert(Math.abs(data.z-32)<pier.d/2-1);assert(data.y>=-.111);
  assert(u.getX(before+i)===.5&&u.getY(before+i)===.9375,'neutral atlas texel');maxH=Math.max(maxH,data.y);
  if(i%3===2){pa.fromBufferAttribute(dp,i-2);pb.fromBufferAttribute(dp,i-1);pc.fromBufferAttribute(dp,i);smallest=Math.min(smallest,tri.set(pa,pb,pc).getArea());}
 }
 const groundContact=Array.from({length:dp.count},(_,i)=>dp.getY(i)+.09).filter(y=>y<=0);assert(groundContact.length>=90,'stone edging is seated into the actual pier rather than floating');
 assert(smallest>1e-7);assert(maxH<1.55);assert(maxH>.98);
 for(let z=-16;z<=16;z+=.125)for(let x=-2;x<=2;x+=.25){assert(onQuay(x,z));samples++;}
 let p={x:0,z:14.4};for(let i=0;i<348;i++)p=walkQuay(p.x,p.z,0,-.1);
 assert(Math.abs(p.z+20.4)<1e-7);assert(onQuay(p.x,p.z),'little studio bridge still reachable');
 // Same real route-tracking camera offsets as MetroQuayWalk.frame; visible
 // occlusion tested against old geometry depth and post-addition geometry.
 for(const [i,position] of [[0,[0,13.5]],[1,[.4,4.4]],[2,[-.6,-3.9]]] as const){
  const [x,z]=position,cam=new T.PerspectiveCamera(58,sw/sh,.6,90000);
  const focus=new T.Vector3(.74*x,1.12,z-1.45);cam.position.copy(focus).add(new T.Vector3(0,3.25,5.9));cam.lookAt(focus);cam.updateMatrixWorld();
  const m=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const k=a.count,screen=new Float32Array(k*3),v=new T.Vector3();for(let j=0;j<k;j++){
   v.fromBufferAttribute(a,j).applyMatrix4(m);screen[j*3]=(v.x*.5+.5)*sw;screen[j*3+1]=(.5-v.y*.5)*sh;screen[j*3+2]=v.z;
  }
  let first:Uint8ClampedArray|undefined,changed=0;
  for(const n of [before,k]){
   const image=bc.createImageData(sw,sh),buf=image.data,depth=new Float32Array(sw*sh).fill(1);
   for(let pix=0;pix<depth.length;pix++){const j=4*pix;buf[j]=158;buf[j+1]=168;buf[j+2]=164;buf[j+3]=255;}
   for(let j=0;j<n;j+=3){
    const b=3*j,ax=screen[b],ay=screen[b+1],az=screen[b+2],bx=screen[b+3],by=screen[b+4],bz=screen[b+5],cx=screen[b+6],cy=screen[b+7],cz=screen[b+8];
    if(Math.min(az,bz,cz)<-1||Math.max(az,bz,cz)>1)continue;
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(det>=-1e-6)continue;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(sw-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(sh-1,Math.ceil(Math.max(ay,by,cy)));
    const nr=g.getAttribute('normal'),light=.68+.38*Math.max(0,nr.getX(j)*-.35+nr.getY(j)*.84+nr.getZ(j)*.41);
    const tone=new T.Color(c.getX(j)*light,c.getY(j)*light,c.getZ(j)*light).convertLinearToSRGB();
    for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){
     const u=((by-cy)*(xx+.5-cx)+(cx-bx)*(yy+.5-cy))/det,v=((cy-ay)*(xx+.5-cx)+(ax-cx)*(yy+.5-cy))/det,w=1-u-v;
     if(u<0||v<0||w<0)continue;const pix=yy*sw+xx,d=u*az+v*bz+w*cz;if(d>=depth[pix])continue;depth[pix]=d;const j=4*pix;buf[j]=tone.r*255;buf[j+1]=tone.g*255;buf[j+2]=tone.b*255;
    }
   }
   if(!low)bc.putImageData(image,(n===before?0:sw),i*sh);if(first){for(let n=0;n<buf.length;n+=4)if(buf[n]!==first[n]||buf[n+1]!==first[n+1]||buf[n+2]!==first[n+2])changed++;}
   else first=buf.slice();
  }
  assert(changed>850,'fixed route camera sees the new silhouette');out.push((low?'low':'high')+' view '+i+': '+changed+' revised pixels / '+sw*sh);
 }
 console.log({quality:low?'low':'high',geometry:dp.count/3,addedGPUBytes:dp.count*(3+3+3+2)*4,minimumSideClearance:minGap,highestPoint:maxH,minTriangleArea:smallest,keptPlayableSamples:samples,decorDrawDelta:0,boardwalkDirectMeshes:drawMeshes,baselineVertices:before,baselineGeometryHash:id((a.array as Float32Array).subarray(0,before*3))});
 group.dispose();dd.dispose();
}
if(process.argv[2])writeFileSync(process.argv[2],board.toBuffer('image/png'));console.log(out.join('\n'));
