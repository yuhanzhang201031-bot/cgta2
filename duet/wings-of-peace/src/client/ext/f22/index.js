import {LOD} from 'three';
import {Paint} from './surfaces.js';
import {zumwalt,america,independence} from './forms.js';

const painters={zumwalt,america,independence};
export const vessels=Object.freeze([
  Object.freeze({id:'zumwalt',name:'朱姆沃尔特',en:'Zumwalt',motif:'折面船楼 · 逆斜舰艏'}),
  Object.freeze({id:'america',name:'美国级',en:'America',motif:'通长甲板 · 偏置舰岛'}),
  Object.freeze({id:'independence',name:'独立级',en:'Independence',motif:'三体轮廓 · 宽肩艉部'})
]);
export const levels=Object.freeze(['near','mid','far']);

/** Construct one static model. +Z bow, +Y up, y=0 waterline. No scene side effects. */
export function makeF22(id,level='near'){
  if(!vessels.some(v=>v.id===id)||!levels.includes(level))throw new RangeError('Invalid F22 id or level');
  const p=new Paint(level);
  painters[id](p);
  const root=p.finish('f22/'+id+'/'+level);
  root.userData={family:'f22',id,level};
  return root;
}

/** Optional automatic LOD. Distances use stage units and can be set by the host. */
export function makeF22LOD(id,midDistance=32,farDistance=76) {
  if(!Number.isFinite(midDistance)||!Number.isFinite(farDistance)||
    !(midDistance>0&&farDistance>midDistance))throw new RangeError('Invalid F22 distances');
  const result=new LOD();
  result.name='f22/'+id;
  result.userData={family:'f22',id,level:'auto'};
  result.addLevel(makeF22(id,'near'),0);
  result.addLevel(makeF22(id,'mid'),midDistance,.075);
  result.addLevel(makeF22(id,'far'),farDistance,.075);
  return result;
}

/** Release resources owned by this model. Detach any external children first. */
export function disposeF22(root) {
  if(root.userData.family!=='f22')throw new TypeError('Expected an F22 model');
  root.removeFromParent();
  if(root.isLOD){
    for(const {object} of root.levels)disposeF22(object);
    root.levels.length=0;
  } else {
    for(const m of root.children){
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  root.clear();
}
