// In a disposable Game copy with @napi-rs/canvas@1.2.1 installed:
// node --import tsx scripts/map14-preview.mjs <output.png>
import '../simenv.mjs';
import {writeFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';
import {OrthoStudy} from '../check-render.ts';
import {Mesh,MeshStandardMaterial,Group} from 'three';
import {Environment3D} from '../src/client/render/env.ts';
import {facadeTexture,roofTexture} from '../src/client/render/textures.ts';
import {pacificFreightSites,freightWarehouseFront} from '../src/client/render/pacificFreight.ts';
import {buildWorld} from '../src/shared/world.ts';
import {MAPS} from '../src/shared/maps.ts';
import {RNG} from '../src/shared/noise.ts';
const w=buildWorld(MAPS[0],true), b=pacificFreightSites(w)[1],group=new Group();
Environment3D.prototype.building.call({w},b,(_,key,g,color)=>{
  const m=new Mesh(g,new MeshStandardMaterial({
    color,map:key==='industrial'?facadeTexture('industrial'):key==='roof'?roofTexture():null
  }));
  group.add(m);
},new RNG(17));
const detail=freightWarehouseFront(w,b,1).translate(-b.x,-b.y,-b.z);
group.add(new Mesh(detail,new MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.09})));
group.rotation.y=Math.PI;
group.userData.studio='ground';
const render=new OrthoStudy(group,1);
const sheet=createCanvas(1600,1380),ctx=sheet.getContext('2d');
const bg=ctx.createLinearGradient(0,0,0,sheet.height);
bg.addColorStop(0,'#405668');bg.addColorStop(1,'#192738');
ctx.fillStyle=bg;ctx.fillRect(0,0,1600,1380);
for(const [az,elev,y,h] of [[1.12,.51,0,860],[1.57,.045,860,520]]){
  const c=createCanvas(3200,h*2);
  render.draw(c,{az,elev});
  ctx.drawImage(c,0,y,1600,h);
}
writeFileSync(process.argv[2],sheet.toBuffer('image/png'));
