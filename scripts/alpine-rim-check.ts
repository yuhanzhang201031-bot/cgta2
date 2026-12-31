import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import type * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld,CELL,GRID,HALF} from '../src/shared/world';
import {terrainRim} from '../src/client/render/terrainRim';

const hex=(a:ArrayBufferView)=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const paletteUnchanged:Record<string,string>={
  desert:'f6fe2d770a62f3db6eb1c91ced8fd09ab1fa7ab0a06b3896b057e78d49810182',
  metro:'f2ba3e30ab0a2f0f5641a088a7c4890e1046bbea71873107dfc3b6704cff615e',
  // Position hashes on the original generator (other maps are out of scope).
  pacific:'d3b815c8e9d3fe22d38456763d03b8f5d94a83df758b96c55e498e89540a6621',
};
for(const def of MAPS){
  const w=buildWorld(def,false);
  const heights=hex(w.heights),surfaces=hex(w.surf);
  const n=(GRID+1)**2,rgb=new Float32Array(n*3),normals=new Float32Array(n*3);
  for(let i=0;i<n;i++)normals[i*3+1]=1;
  const g=terrainRim(w,rgb,normals) as T.BufferGeometry;
  assert.equal(hex(w.heights),heights);
  assert.equal(hex(w.surf),surfaces);
  assert.equal(g.index!.count/3,def.id==='alpine'?10974:8256);
  const p=g.attributes.position;
  if(def.id!=='alpine'){
    assert.equal(hex(p.array),paletteUnchanged[def.id],def.id+': unchanged scenery geometry');
    continue;
  }
  let seam=0, peak=-Infinity, valleySum=0, valleyCount=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    assert(Number.isFinite(y));
    if(Math.max(Math.abs(x),Math.abs(z))===HALF){
      assert.equal(y,w.heights[(z+HALF)/CELL*(GRID+1)+(x+HALF)/CELL]); seam++;
    }
    if(z>HALF+800&&z<HALF+10000){
      peak=Math.max(peak,y);
      if(Math.abs(x-800)<400){valleySum+=y;valleyCount++;}
    }
  }
  // Both summits must read clearly above the saddle, with no geometric seam
  // cracks, and all original vertices beyond this one art patch stay fixed.
  assert.equal(p.count,6543);
  const fixed:number[]=[];let added=0;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const outside=x<HALF+550||x>HALF+1950||z< -1110||z>850;
    if(i<6159&&outside)fixed.push(x,y,z);
    if(i>=6159){assert(!outside,'outside cirque refinement');added++;}
  }
  // Exact V162 coordinates outside the cirque, and fixed old vertices on
  // the newly concave headwall and snow floor. No full second fixture mesh.
  assert.equal(hex(new Float32Array(fixed)),'99e03e5095dc33e2ac834c5482ea4c2487cbf6f83c93e9a2ce1f85d84b4af0f9');
  assert.equal(added,384);
  for(const [i,x,z,oldY,cut] of [[4239,6360,-397.5,994.885925,261.49353],
      [5756,6250,0,722.1745,217.98013],[5887,6505,-207.8125,1059.09936,303.66595]]){
    assert.equal(p.getX(i),x);assert.equal(p.getZ(i),z);
    assert(Math.abs(oldY-p.getY(i)-cut)<.025);
  }
  const exterior:number[]=[],summits=[-Infinity,-Infinity,-Infinity];
  const bands=[[-1170,-880],[-470,-200],[410,840]];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(i<5184&&(x<=HALF+240||x>=HALF+3420||Math.abs(z)>=2310))exterior.push(y);
    if(x>HALF+900&&x<HALF+2210)bands.forEach(([a,b],j)=>{
      if(z>=a&&z<=b)summits[j]=Math.max(summits[j],y);
    });
  }
  assert.equal(exterior.length,5086);
  assert.equal(hex(new Float32Array(exterior)),'e43b8602445da052d70d6ea06d6c3db978d285b03f2af375065df63e816f7069');
  assert(summits[0]>summits[1]+450&&summits[2]>summits[1]+550);
  const edges=new Map<number,number>(),tri=g.index!.array,stride=p.count;
  for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){
    const a=tri[i+j],b=tri[i+(j+1)%3],key=Math.min(a,b)*stride+Math.max(a,b);
    edges.set(key,(edges.get(key)??0)+1);
  }
  let open=0;for(const [key,count] of edges){
    if(count===2)continue;
    assert.equal(count,1);
    const a=Math.floor(key/stride),b=key%stride;
    const limit=(i:number)=>Math.max(Math.abs(p.getX(i)),Math.abs(p.getZ(i)));
    assert(limit(a)===limit(b)&&(limit(a)===HALF||limit(a)===40000));
    open++;
  }
  assert.equal(open,2112); // Only inner/outer perimeter loops are open.
  assert.equal(seam,4*GRID);
  assert(peak>1350&&peak<1600);
  assert(valleyCount>3&&valleySum/valleyCount<280);
  console.log({seam,peak,upperValley:valleySum/valleyCount,triangles:g.index!.count/3});
}
