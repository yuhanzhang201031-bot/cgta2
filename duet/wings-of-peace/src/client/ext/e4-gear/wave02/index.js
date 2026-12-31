// Standalone visual rig. Build once against an unposed reference and attach
// ONLY to a disposable display scene. It never writes to the reference.
import * as T from 'three';
import {Batch,paints} from './batch.js';
import {skins,samples} from './palette.js';
import {upper,lower,covers} from './trim.js';
import {wheelSet} from './wheels.js';

export {skins,samples};
const unit=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
const group=(parent,name)=>{
  const g=new T.Group();g.name='e4/'+name;parent.add(g);return g;
};
function decorate(parent,mats,far,f,s){
  const anchor=group(parent,f.key);
  anchor.position.set(f.x,f.ceiling,f.z);
  const pivot=group(anchor,'swing'),foot=group(pivot,'foot');
  const rim=group(foot,'wheel');
  rim.position.z=f.dz;
  const cap=new Batch(mats,far),boot=new Batch(mats,far);
  upper(cap,f,s);lower(boot,f,s);
  for(const distance of f.rows){
    const wheels=new Batch(mats,far);
    wheelSet(wheels,f,s);
    for(const geos of wheels.groups.values())for(const g of geos)g.translate(0,0,distance);
    wheels.bake(rim,'tyre');
  }
  const post=group(pivot,'painted-post'),shin=group(foot,'trim');
  const shift=f.shift;
  post.position.x=shin.position.x=shift;
  cap.bake(post,'upper');boot.bake(shin,'cuff');
  const doors=covers(anchor,mats,far,f,s);
  const dir=f.nose?1:-1;
  return {f,rim,pivot,foot,doors,anchor,pose(t,drop){
    // One simultaneous visual blend. No timers, vehicle state or event hooks.
    pivot.rotation.x=dir*(1-t)*1.31;
    pivot.scale.setScalar(t*(2-t));
    foot.position.y=-f.gap+drop;
    for(const {door,sign} of doors){
      door.rotation.z=sign*(-Math.PI/2+t*1.75);
      door.scale.setScalar(t*(2-t));
    }
  }};
}

export function gearStudy(id,v0Gear){
  const fit=samples(id,v0Gear),style=skins[id];
  const root=new T.Group(),mats=paints();
  root.name='e4-gear/02/'+id;
  const levels=[false,true].map(far=>{
    const model=group(root,far?'far':'near');
    const pieces=fit.map(f=>decorate(model,mats,far,f,style));
    return {model,pieces};
  });
  let retired=false;
  function show({open=1,settle=0,far=false}={}){
    if(retired)throw Error('E4 display has been disposed');
    const t=unit(open);
    // A cosmetic downward offset for the local stage. Contact is an explicit
    // slider at the open endpoint, not an inferred ground or flight condition.
    const drop=t===1?style.sink*unit(settle):0;
    root.visible=t>0;
    for(const [i,level] of levels.entries()){
      level.model.visible=i===Number(!!far);
      for(const part of level.pieces)part.pose(t,drop);
    }
    return {offsetY:-drop,ground:fit[0].ground};
  }
  function dispose(){
    if(retired)return;
    retired=true;
    root.removeFromParent();
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
    Object.values(mats).forEach(m=>m.dispose());
  }
  show();
  return {root,fit,levels,show,dispose};
}
