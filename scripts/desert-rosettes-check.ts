import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {dressRoadRosettes,ROSETTE_LIMIT} from '../src/client/render/desertRoadRosettes';
import {dressEastBedding} from '../src/client/render/desertEastBedding';
const m=buildWorld(MAP_BY_ID.desert,true);
const len=Math.hypot(82,-20);
const xyz=(u:number,v:number,h=0)=>{const X=-905+(82*u+20*v)/len,Z=-1102+(-20*u+82*v)/len;return new T.Vector3(X,m.heightAt(X,Z)+h,Z);};
const contacts=()=>Array.from({length:1803},(_,i)=>{const p=xyz(i/24,i%3*3-3);return m.vehicleGroundAt(p.x,p.z);});
const before=contacts();
const hash=(a:Uint8Array)=>createHash('sha256').update(a).digest('hex').slice(0,16);
const beds=dressEastBedding(m)!;
const sand:number[]=[];
for(let u=-20;u<80;u+=2)for(let v=-5;v<30;v+=2){
  const a=xyz(u,v),b=xyz(u+2,v),c=xyz(u+2,v+2),d=xyz(u,v+2);sand.push(...a,...c,...b,...a,...d,...c);
}
const floor=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(sand,3));floor.computeVertexNormals();
type Layer={geo:T.BufferGeometry; ground?:boolean; near?:boolean};
const width=480,height=270;
const render=(camera:T.PerspectiveCamera,layers:Layer[])=>{
  const px=new Uint8Array(width*height*3).fill(197),depth=new Float32Array(width*height).fill(Infinity),color=new T.Color();
  for(const {geo,ground} of layers){
    const pt=geo.attributes.position,clr=geo.attributes.color,nrm=geo.attributes.normal;
    const project=(j:number)=>{const p=new T.Vector3().fromBufferAttribute(pt,j).applyMatrix4(camera.matrixWorldInverse),z=-p.z;p.applyMatrix4(camera.projectionMatrix);return [(1+p.x)*width*.5,(1-p.y)*height*.5,z];};
    for(let j=0;j<pt.count;j+=3){
      const [a,b,c]=[project(j),project(j+1),project(j+2)];if(Math.min(a[2],b[2],c[2])<.18)continue;
      const d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(d)<.0001)continue;
      if(ground)color.setHex(0xc4a582);else color.fromBufferAttribute(clr,j);
      color.multiplyScalar(.74+.26*Math.abs(nrm.getY(j)*.93+nrm.getX(j)*.35)).convertLinearToSRGB();
      const R=Math.round(color.r*255),G=Math.round(color.g*255),B=Math.round(color.b*255);
      for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])));y++){
        for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
          const X=x+.5-a[0],Y=y+.5-a[1],beta=(X*(c[1]-a[1])-Y*(c[0]-a[0]))/d,gamma=((b[0]-a[0])*Y-(b[1]-a[1])*X)/d,alpha=1-beta-gamma;
          if(Math.min(alpha,beta,gamma)<0)continue;const i=x+y*width,dist=1/(alpha/a[2]+beta/b[2]+gamma/c[2]);if(dist>=depth[i])continue;
          depth[i]=dist;px[i*3]=R;px[i*3+1]=G;px[i*3+2]=B;
        }
      }
    }
  }return px;
};
for(const low of [false,true]){
  const herb=dressRoadRosettes(m,low)!;assert(herb);const g=herb.geometry,attr=g.attributes.position;
  const count=attr.count/3;assert(count>500&&count<1800);assert.equal(g.groups.length,0);assert.equal(herb.material.map,null);assert.equal(herb.castShadow,false);
  let clear=Infinity,minY=Infinity,maxY=-Infinity;
  for(let j=0;j<attr.count;j++){
    const p=new T.Vector3().fromBufferAttribute(attr,j),h=p.y-m.heightAt(p.x,p.z);minY=Math.min(minY,h);maxY=Math.max(maxY,h);
    assert(Number.isFinite(h));
    for(const r of m.roads)for(let i=1;i<r.pts.length;i++){const [ax,az]=r.pts[i-1],[bx,bz]=r.pts[i],ex=bx-ax,ez=bz-az;
      const t=T.MathUtils.clamp(((p.x-ax)*ex+(p.z-az)*ez)/(ex*ex+ez*ez||1),0,1);
      clear=Math.min(clear,Math.hypot(p.x-ax-t*ex,p.z-az-t*ez)-r.width/2);}
  }assert(clear>2&&minY>-.35&&maxY>1.2&&maxY<2.0);
  const rows=[];
  const shots=[['A-chase',7,-2.5,4.45,17.6,5.1,1.55],['A-look',15,7.1,2.65,18,16,.72],['B-look',48,7.1,2.65,51,16,.72],['far',10,-180,30,15,10,1]] as const;
  for(const [name,u,v,h,t,V,H] of shots){
    const cam=new T.PerspectiveCamera(49,16/9,.18,90000);cam.position.copy(xyz(u,v,h));cam.lookAt(xyz(t,V,H));cam.updateMatrixWorld(true);
    const sphere=g.boundingSphere!,vis=cam.position.distanceTo(sphere.center)<ROSETTE_LIMIT+sphere.radius;
    const old=[{geo:floor,ground:true},{geo:beds.geometry}],pre=render(cam,old),post=render(cam,vis?[...old,{geo:g}]:old);
    let changed=0;for(let i=0;i<pre.length;i+=3){if(pre[i]!==post[i]||pre[i+1]!==post[i+1]||pre[i+2]!==post[i+2])changed++;}
    assert(name==='far'?changed===0:changed>35,name+' changed '+changed);
    if(process.env.ART_PROOF_PREFIX)for(const [label,data] of [['before',pre],['after',post]] as const){
      writeFileSync(process.env.ART_PROOF_PREFIX+'-'+Number(low)+'-'+name+'-'+label+'.ppm',Buffer.concat([Buffer.from('P6\n'+width+' '+height+'\n255\n'),data]));
    }
    rows.push({name,pixels:changed,baseline:hash(pre),candidate:hash(post),batch:+vis});
  }
  assert.deepEqual(contacts(),before);
  console.log(JSON.stringify({low,triangles:count,clearance:+clear.toFixed(2),height:[+minY.toFixed(2),+maxY.toFixed(2)],probes:before.length,rows}));
  herb.geometry.dispose();herb.material.dispose();
}
// map200 added streamed maps (strait200) whose tiles load at run time; they have no desert roads
for(const def of Object.values(MAP_BY_ID))if(def.id!=='desert'&&!def.tiles)assert.equal(dressRoadRosettes(buildWorld(def,true)),undefined);
