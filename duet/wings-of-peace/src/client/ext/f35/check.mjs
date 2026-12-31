import * as T from 'three';
import { islands,createIsland,createIslandLOD,disposeIsland } from './index.mjs';

function assert(pass,msg) {
  if(!pass) throw new Error(msg);
}
function inspect(group) {
  let meshes=0,triangles=0,dry=0,degenerate=0;
  const a=new T.Vector3(),b=a.clone(),c=a.clone();
  const bare=new T.Box3();
  group.traverse(obj=>{
    if(!obj.isMesh) return;
    meshes++;
    const geo=obj.geometry, pos=geo.attributes.position, index=geo.index;
    const count=index ? index.count : pos.count;
    assert(count>0 && count%3===0,obj.name+' invalid triangles');
    for(const attr of Object.values(geo.attributes)) {
      assert(attr.count===pos.count && attr.array.every(Number.isFinite),obj.name+' bad attributes');
    }
    if(index) assert(index.array.every(i=>i<pos.count),obj.name+' invalid index');
    triangles+=count/3;
    if(!obj.name.startsWith('Sea')) {
      dry+=count/3;
      geo.computeBoundingBox();
      bare.union(geo.boundingBox);
    }
    for(let j=0;j<count;j+=3) {
      a.fromBufferAttribute(pos,index ? index.getX(j) : j);
      b.fromBufferAttribute(pos,index ? index.getX(j+1) : j+1);
      c.fromBufferAttribute(pos,index ? index.getX(j+2) : j+2);
      if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-18) degenerate++;
    }
  });
  assert(degenerate===0,'degenerate triangles in '+group.name);
  assert(bare.min.x<-55 && bare.max.x>55 && bare.max.y>7,'missing silhouette');
  return {meshes,triangles,dry,degenerate,trees:group.userData.treeCount};
}
export function verify() {
  const report=[];
  const cam=new T.PerspectiveCamera(), host=new T.Group();
  assert(new Set(islands.map(item=>item.id)).size===3,'catalog');
  for(const {id} of islands) {
    const pair=createIslandLOD(id);
    host.add(pair);
    const [near,far]=pair.levels.map(level=>inspect(level.object));
    assert(near.triangles>far.triangles && near.dry>far.dry,id+' simplification');
    assert(near.trees===far.trees && near.trees>0,id+' tree layout');
    for(const [distance,expected] of [[60,0],[350,1],[239,1],[150,0]]) {
      cam.position.z=distance;
      cam.updateMatrixWorld();
      pair.update(cam);
      assert(pair.getCurrentLevel()===expected,id+' LOD change');
    }
    let disposed=0;
    pair.traverse(obj=>{
      if(!obj.isMesh) return;
      obj.material.addEventListener('dispose',()=>disposed++);
      obj.geometry.addEventListener('dispose',()=>disposed++);
    });
    disposeIsland(pair);
    assert(host.children.length===0 && disposed===(near.meshes+far.meshes)*2,id+' disposal');
    const bare=createIsland(id,{sea:false,lod:'far'});
    assert(inspect(bare).triangles===far.dry,id+' host sea');
    disposeIsland(bare);
    report.push({id,near,far,disposed});
  }
  return report;
}
