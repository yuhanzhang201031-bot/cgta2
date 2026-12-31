import * as T from 'three';
import { Builder } from './mesh.js';
import { finishes } from './finishes.js';
import { architecture } from './architecture.js';
import { streets } from './street.js';

export const F33_ID='f33/yaowan';
export const F33_STYLES=['tide-gate','amber-lantern','three-petals','cove','bookends','loop-court'];
export const F33_DISTANCES=[0,490,1000];

/** Decorative mesh only. Y-up, origin at crossing grade. No scene, camera,
 * renderer, timer, network or global lighting mutations. Set scale on a parent
 * group if necessary and adjust the scene-unit LOD distances accordingly. */
export function createF33District({night=false,lod='auto',comparison=false}={}){
  const kit=finishes(), root=new T.LOD();
  root.name=F33_ID;
  const levels=comparison?1:3;
  for(let i=0;i<levels;i++){
    const b=new Builder(i);
    streets(b);
    architecture(b,comparison);
    root.addLevel(b.finish(kit.materials,'Yao Wan / '+i),F33_DISTANCES[i],i?.08:0);
  }
  function setLOD(key) {
    if(key!=='auto'&&(!Number.isInteger(key)||key<0||key>=levels)) throw new RangeError('Unknown F33 LOD');
    root.autoUpdate=key==='auto';
    root.levels.forEach(({object},i)=>{object.visible=i===(key==='auto'?0:key);});
  }
  setLOD(lod);
  kit.setNight(night);
  let released=false;
  function dispose(){
    if(released)return;
    root.removeFromParent();
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    kit.dispose();
    released=true;
  }
  return {root,setNight:kit.setNight,setLOD,dispose};
}

