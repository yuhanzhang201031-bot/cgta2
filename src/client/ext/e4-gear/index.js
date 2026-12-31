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
  const cap=new Batch(mats,far),boot=new Batch(mats,far),wheels=new Batch(mats,far);
  upper(cap,f,s);lower(boot,f,s);wheelSet(wheels,f,s);
  const post=group(pivot,'painted-post'),shin=group(foot,'trim');
  const shift=f.wx.length===1&&f.wx[0]===0?-f.side*f.r*.615:0;
  post.position.x=shin.position.x=shift;
  cap.bake(post,'upper');boot.bake(shin,'cuff');wheels.bake(rim,'tyre');
  const doors=covers(anchor,mats,far,f,s);
  const dir=f.tip?-1:f.nose?1:-1;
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
  root.name='e4-gear/'+id;
  const levels=[false,true].map(far=>{
    const model=group(root,far?'far':'near');
    const pieces=fit.map(f=>decorate(model,mats,far,f,style));
    return {model,pieces};
  });
  // The v0 near Su-35 well has no outer half leaf. A separate skin
  // patch remains present even while the wheel ornament is fully hidden.
  const closure=new T.Group();
  closure.name='e4/skin';
  if(id==='su35')for(const f of fit.filter(q=>!q.nose)){
    const part=group(closure,'lip'), panel=new Batch(mats);
    part.position.set(f.x+f.side*.415,-.126,f.z-.14);
    panel.box([.567,.039,1.638],[-f.side*.2835,0,0],style.shell);
    panel.box([.01,.003,1.579],[-f.side*.548,-.020,0],0x5d7080);
    panel.bake(part,'closing-panel');
  }
  let retired=false;
  function show({open=1,settle=0,far=false}={}){
    if(retired)throw Error('E4 display has been disposed');
    const t=unit(open);
    // A cosmetic downward offset for the local stage. Contact is an explicit
    // slider at the open endpoint, not an inferred ground or flight condition.
    const drop=t===1?style.sink*unit(settle):0;
    root.visible=t>0;
    closure.visible=id==='su35'&&!far&&t<1;
    for(const panel of closure.children)panel.scale.x=1-t;
    for(const [i,level] of levels.entries()){
      level.model.visible=i===Number(!!far);
      for(const part of level.pieces)part.pose(t,drop);
    }
    return {offsetY:-drop,ground:fit[0].ground};
  }
  function dispose(){
    if(retired)return;
    retired=true;
    closure.removeFromParent();
    closure.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
    root.removeFromParent();
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
    Object.values(mats).forEach(m=>m.dispose());
  }
  show();
  return {root,closure,fit,levels,show,dispose};
}
