/** Road lighting follows coincident points independently of the ribbon cuts. */
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {roadJoins,roadRibbon} from '../src/shared/roadmesh';
import {RoadBedLight} from '../src/client/render/roadBedLight';

const p=new T.Vector3(), q=new T.Vector3(), r=new T.Vector3();
let duplicates=0,beforeBig=0,afterBig=0,untouched=0,triangles=0,max=0;
for(const d of MAPS){
  const w=buildWorld(d,true),joins=roadJoins(w),light=new RoadBedLight(w.heights);
  const shared=new Map<string,[T.Vector3,T.Vector3]>();
  for(const rd of w.roads){
    if(rd.deck||rd.pts.length<2||rd.kind!=='road'&&rd.kind!=='highway')continue;
    const b=roadRibbon(w,rd,joins.get(rd)),g=new T.BufferGeometry();
    const raw=new T.Float32BufferAttribute(b.pos,3);
    g.setAttribute('position',raw);g.setIndex(b.idx);g.computeVertexNormals();
    const after=g.getAttribute('normal') as T.BufferAttribute,before=after.clone();
    light.paint(raw,after,b.drape);
    assert.equal(g.index!.count,b.idx.length);triangles+=b.idx.length/3;
    for(let i=0;i<raw.count;i++){
      q.fromBufferAttribute(after,i);r.fromBufferAttribute(before,i);
      if(!b.drape[i]){assert(q.equals(r),'mixed ribbon tunnel floor changed');untouched++;continue;}
      assert(q.y>0&&Math.abs(q.lengthSq()-1)<.00001,'invalid lighting direction');
      if(r.lengthSq()<.9)continue;
      p.fromBufferAttribute(raw,i);
      const k=[p.x,p.y,p.z].map(x=>Math.round(x*2048)).join(':');
      const prior=shared.get(k);
      if(!prior){shared.set(k,[q.clone(),r.clone()]);continue;}
      const beforeAngle=r.angleTo(prior[1])*180/Math.PI;
      const delta=q.distanceTo(prior[0]);
      duplicates++;beforeBig+=+(beforeAngle>8);afterBig+=+(delta>1e-4);max=Math.max(max,delta);
    }
    g.dispose();
  }
}
assert(duplicates>7000&&beforeBig>100,'mesh fold seam not reproduced');
assert.equal(afterBig,0,'new lighting diverges at coincident ribbon vertices');
assert(untouched>0,'tunnel floor coverage missing');
console.log({duplicates,oldNormalMismatchOver8Degrees:beforeBig,newCoincidentDelta:max,unchangedTunnelVertices:untouched,triangles});
