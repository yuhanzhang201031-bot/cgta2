// Optional bench-only assertions. Reads the same WebGL scene used by the viewer.
import * as T from 'three';
import {gearStudy} from './index.js';

function expect(cond,msg){if(!cond)throw new Error(msg)}
function visible(root){
  const list=[];
  root.traverseVisible(o=>{if(o.isMesh)list.push(o)});
  return list;
}
function inspect(root){
  let triangles=0,meshes=0;
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    meshes++;
    const g=obj.geometry;
    for(const a of Object.values(g.attributes))expect(a.array.every(Number.isFinite),'Non-finite buffer');
    expect(g.index.count%3===0&&g.index.array.every(i=>i<g.attributes.position.count),'Index');
    triangles+=g.index.count/3;
    g.computeBoundingBox();
  });
  return {triangles,meshes};
}
function lifecycle(reference,id){
  const stamp=()=>JSON.stringify(reference.children.map(o=>[o.uuid,o.visible,o.position,o.rotation,
    o.children.map(m=>[m.geometry?.uuid,m.material?.uuid,m.geometry?.attributes.position.version])]));
  const before=stamp();
  const temp=gearStudy(id,reference);
  let geos=0,released=0;
  for(const part of [temp.root,temp.closure])part.traverse(o=>{if(o.isMesh){geos++;o.geometry.addEventListener('dispose',()=>released++)}});
  temp.dispose();temp.dispose();
  expect(geos===released&&before===stamp(),'Disposal or reference mutation');
  let rejected=false;
  try{gearStudy('out-of-sample',reference)}catch(e){rejected=e instanceof RangeError}
  expect(rejected,'Unexpected sample accepted');
  return geos;
}

export function audit(current,gl,render,view,camera){
  render();
  const {source,rig}=current,{fit,levels}=rig;
  const id=fit[0].id,reference=source.gear;
  expect(gl.getContext().getError()===0,'WebGL error');
  const target=fit.findIndex(f=>f.key===view);
  const active=levels.find(l=>l.model.visible);
  const visibleRig=visible(rig.root);
  const skin=visible(source.root).filter(o=>!o.material.transparent);
  const ray=new T.Raycaster(),direction=camera.getWorldDirection(new T.Vector3());
  let clear=0;
  if(target!==-1&&rig.root.visible){
    const {rim,f}=active.pieces[target];
    const mid=rim.localToWorld(new T.Vector3(Math.max(...f.wx),0,0));
    for(let i=0;i<9;i++){
      const a=i*Math.PI/4,r=i===8?0:f.r*.32;
      const pos=mid.clone().add(new T.Vector3(0,r*Math.cos(a),r*Math.sin(a)));
      ray.set(pos.addScaledVector(direction,-18),direction);
      const hit=ray.intersectObjects(skin.concat(visibleRig),false)[0]?.object;
      if(hit?.parent===rim)clear++;
    }
  }
  // Inspect sampled skin contact in the current LOD. Old strip and new hatch
  // are not considered a substitute for the post touching the surrounding skin.
  const seams=[],gaps=[];
  for(const {pivot,f} of active.pieces){
    const post=pivot.getObjectByName('e4/painted-post');
    const at=post.getWorldPosition(new T.Vector3());
    ray.set(at.clone().add(new T.Vector3(0,-2,0)),new T.Vector3(0,1,0));
    const h=ray.intersectObjects(skin,false)[0];
    seams.push(h?+(h.point.y-at.y).toFixed(5):null);
    const upperBounds=new T.Box3().setFromObject(post,true);
    gaps.push(h?Math.max(0,h.point.y-upperBounds.max.y):null);
  }
  let sealed=0;
  if(!rig.root.visible&&rig.closure.visible){
    const lids=visible(rig.closure);
    for(const f of fit.filter(o=>!o.nose))for(const x of [.045,.19,.344])for(const z of [-.62,0,.62]){
      ray.set(new T.Vector3(f.x+f.side*x,-3,f.z-.14+z),new T.Vector3(0,1,0));
      const hit=ray.intersectObjects(lids.concat(skin),false)[0];
      if(lids.includes(hit?.object))sealed++;
    }
  }
  const result={id,view,clear,seams,gaps,sealed,visibleMeshes:visibleRig.length,
    active:active===levels[0]?'near':'far',wheels:fit.reduce((n,f)=>n+f.wx.length,0),
    renderer:gl.getContext().getParameter(gl.getContext().VERSION)};
  if(view!=='main'||active!==levels[0]||!rig.root.visible)return result;
  const counts=levels.map(l=>inspect(l.model));
  expect(counts[1].triangles<counts[0].triangles,'LOD');
  let error=0,poses=0;
  const parent=rig.root.parent;
  const originalY=parent.position.y;
  try{
    for(const far of [false,true])for(let i=0;i<=110;i++){
      const open=Math.min(1,i/100),settle=i<100?.72:(i-100)/10;
      const {offsetY,ground}=rig.show({open,settle,far});
      parent.position.y=offsetY;
      expect(open===1||offsetY===0,'Settle leakage');
      expect(levels.filter(l=>l.model.visible).length===1,'LOD overlap');
      expect(rig.root.visible===(i!==0),'Stow endpoint');
      parent.updateWorldMatrix(true,true);
      const level=levels[Number(far)];
      for(const {rim,f,pivot,doors} of level.pieces){
        for(const object of [rim,pivot,...doors.map(e=>e.door)])
          expect(object.matrixWorld.elements.every(Number.isFinite),'Invalid pose');
        if(open===1){
          const box=new T.Box3().setFromObject(rim,true);
          const center=box.getCenter(new T.Vector3());
          const expectedX=f.x+f.wx.reduce((sum,x)=>sum+x,0)/f.wx.length;
          error=Math.max(error,Math.abs(box.min.y-ground),Math.abs(center.x-expectedX),
            Math.abs(center.z-f.z-f.dz),Math.abs(center.y-ground-f.r));
        }
      }
      poses++;
    }
    expect(error<.0001,'Wheel registration '+error);
    Object.assign(result,{error,poses,counts,disposal:lifecycle(reference,id)});
  }finally{
    parent.position.y=originalY;
    render();
  }
  return result;
}
