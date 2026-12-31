import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld, type World} from '../src/shared/world';
import {dressEastBedding,EAST_BEDDING_LIMIT} from '../src/client/render/desertEastBedding';

const digest=(bytes:ArrayBufferView)=>createHash('sha256').update(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)).digest('hex');
const state=(w:World)=>[digest(w.heights),digest(w.surf),JSON.stringify([w.roads,w.bridges,w.buildings,w.airfields,w.tunnels])];
const angle=Math.atan2(-20,82), fx=Math.cos(angle),fz=Math.sin(angle);
const X=(u:number,v:number)=>[-905+fx*u-fz*v,-1102+fz*u+fx*v] as const;
const cameras=[[27,3,2.6,32,16,.4],[4,2,2.2,28,15,.35],[41,-265,48,41,16,.35]];
const w=buildWorld(MAPS.find(m=>m.id==='desert')!,true), baseline=state(w);
const contact=()=>Array.from({length:1803},(_,i)=>w.vehicleGroundAt(...X(i/24,i%3*3-3)));
const oldContact=contact();
for(const low of [false,true]){
  const m=dressEastBedding(w,low);assert(m);
  const g=m.geometry,p=g.attributes.position,n=g.attributes.normal;
  const tri=p.count/3,s=g.boundingSphere!;
  assert.equal(tri,low?605:1045);assert(m.receiveShadow&&!m.castShadow&&m.frustumCulled);
  assert.equal(m.material.map,null);assert.equal(m.geometry.groups.length,0);assert(!m.matrixAutoUpdate);
  let clearance=Infinity,max=-Infinity,min=Infinity,top=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=y-w.heightAt(x,z);
    assert(Number.isFinite(h));max=Math.max(max,h);min=Math.min(min,h);
    if(n.getY(i)>.5)top++;
    assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.00015);
    for(const r of w.roads)for(let j=1;j<r.pts.length;j++){
      const [ax,az]=r.pts[j-1],[bx,bz]=r.pts[j],a=bx-ax,b=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*a+(z-az)*b)/(a*a+b*b||1)));
      clearance=Math.min(clearance,Math.hypot(x-ax-a*t,z-az-b*t)-r.width/2);
    }
  }
  assert(clearance>2.0&&max>=.85&&max<1.4&&min>=-.45&&top>30);
  assert.deepEqual(contact(),oldContact);assert.deepEqual(state(w),baseline);
  const repeat=dressEastBedding(w,low)!;assert.equal(digest(repeat.geometry.attributes.position.array),digest(p.array));
  const rows=cameras.map(([u,v,h,U,V,H],i)=>{
    const [x,z]=X(u,v),[xx,zz]=X(U,V);
    const camera=new T.PerspectiveCamera(60,16/9,.1,1500);
    camera.position.set(x,w.heightAt(x,z)+h,z);
    camera.lookAt(xx,w.heightAt(xx,zz)+H,zz);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
    const sphereVisible=Math.hypot(camera.position.x-s.center.x,camera.position.y-2-s.center.y,camera.position.z-s.center.z)-s.radius<EAST_BEDDING_LIMIT;
    const width=320,height=180,colors=g.attributes.color,buf=new Uint8Array(width*height*3),zbuf=new Float32Array(width*height).fill(Infinity);
    const light=new T.Vector3(.28,.82,-.49).normalize(),vertex=(j:number)=>{
      const raw=new T.Vector3().fromBufferAttribute(p,j),view=raw.clone().applyMatrix4(camera.matrixWorldInverse);
      const proj=raw.project(camera);return [(proj.x+1)*width/2,(1-proj.y)*height/2,-view.z];
    };
    // Deterministic fixed-camera CPU geometry coverage (not a WebGL screenshot).
    // A uniform background isolates exactly what this cosmetic batch adds.
    if(sphereVisible)for(let j=0;j<p.count;j+=3){
      const [a,b,c]=[vertex(j),vertex(j+1),vertex(j+2)];if(Math.min(a[2],b[2],c[2])<=.1)continue;
      const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(det>=-.001)continue;
      const illumination=.6+.4*Math.max(0,new T.Vector3().fromBufferAttribute(n,j).dot(light));
      const ink=new T.Color(colors.getX(j),colors.getY(j),colors.getZ(j)).multiplyScalar(illumination).convertLinearToSRGB();
      for(let iy=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));iy<Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])));iy++)
        for(let ix=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));ix<Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])));ix++){
          const x=ix+.5-a[0],y=iy+.5-a[1],beta=(x*(c[1]-a[1])-y*(c[0]-a[0]))/det,gamma=((b[0]-a[0])*y-(b[1]-a[1])*x)/det,alpha=1-beta-gamma;
          if(Math.min(alpha,beta,gamma)<0)continue;
          const d=1/(alpha/a[2]+beta/b[2]+gamma/c[2]),idx=iy*width+ix;if(d>=zbuf[idx])continue;
          zbuf[idx]=d;buf[idx*3]=Math.round(ink.r*255);buf[idx*3+1]=Math.round(ink.g*255);buf[idx*3+2]=Math.round(ink.b*255);
        }
    }
    const pixels=zbuf.reduce((s,x)=>s+(Number.isFinite(x)?1:0),0);
    assert(i===2?pixels===0:pixels>100,'visible near, budget zero far');
    const path=process.env.ART_PROOF_PREFIX;if(path)writeFileSync(path+'-'+(low?'low':'high')+'-'+i+'.ppm',Buffer.concat([Buffer.from('P6\n'+width+' '+height+'\n255\n'),buf]));
    return {view:['roadsider','bridge','far'][i],baselineDecorationPixels:0,addedPixels:pixels,draws:sphereVisible?1:0};
  });
  console.log(JSON.stringify({tier:low?'low':'normal',triangles:tri,minClearance:+clearance.toFixed(2),height:[+min.toFixed(2),+max.toFixed(2)],contact:oldContact.length,rows}));
  repeat.geometry.dispose();repeat.material.dispose();g.dispose();m.material.dispose();
}
const lost=buildWorld(MAPS[1],false),bad=[...X(42,15)] as [number,number];
lost.roads.push({pts:[[-905,-1102],bad],kind:'road',width:19});
assert.equal(dressEastBedding(lost),undefined,'opt out if a future route crosses the verge');
for(const map of MAPS.filter(m=>m.id!=='desert'))assert.equal(dressEastBedding(buildWorld(map,false)),undefined);
