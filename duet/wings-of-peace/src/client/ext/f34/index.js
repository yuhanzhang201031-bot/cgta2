import * as T from 'three';
import { hangar, houseX, houseZ } from './hangar.js';
import { orchard } from './orchard.js';
import { valley, meadow, palettes } from './valley.js';

export const fieldArt = Object.freeze({
  id:'f34.swallow-vale', name:'燕草坡', alias:'Swallow Vale', category:'rural-scenery'
});

function release(root) {
  const geometries=new Set(), materials=new Set();
  root.traverse(o=>{
    if(o.geometry) geometries.add(o.geometry);
    if(o.material) materials.add(o.material);
  });
  for(const g of geometries) g.dispose();
  for(const m of materials) m.dispose();
  root.clear();
}

// No global scene changes. The caller owns the camera, renderer and timing.
// The scenery can also be placed under a host's lighting with rig:false.
export function createFieldArt({detail='auto',light='day',rig=true}={}) {
  if(!['day','dusk'].includes(light)) throw new RangeError('light');
  const root=new T.Group(), landscape=new T.Group(), display=new T.Group();
  const p=palettes[light];
  root.name=fieldArt.id;
  landscape.name='f34 / landscape';
  display.name='f34 / seasonal detail';
  root.add(landscape,display);
  valley(landscape,light);
  const shade=meadow(landscape);
  let key;
  if(rig) {
    const ambient=new T.HemisphereLight(light==='day'?0xfffbf4:0xc9d1ff,0xdfb896,p.ambient);
    key=new T.DirectionalLight(p.sun,p.lamp);
    key.position.fromArray(p.sunV).multiplyScalar(48);
    key.castShadow=true;
    key.shadow.mapSize.set(1536,1536);
    Object.assign(key.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:.5,far:96});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias=-.00032;
    key.shadow.normalBias=.036;
    key.shadow.radius=2.1;
    root.add(ambient,key,key.target);
  }
  let current,mode,dead=false,lastDistance=0;
  const anchor=new T.Vector3(houseX,2,houseZ);
  const world=new T.Vector3(), eye=new T.Vector3();
  function select(i) {
    if(current===i||dead) return;
    release(display);
    hangar(display,i,light);
    orchard(display,i);
    current=i;
  }
  function byDistance(d){
    if(current===0 && d<48) return 0;
    if(current===2 && d>81) return 2;
    return d<43?0:d<88?1:2;
  }
  function setDetail(value){
    if(!['auto',0,1,2].includes(value)) throw new RangeError('detail');
    mode=value;
    select(mode==='auto'?byDistance(lastDistance):mode);
  }
  function update(camera){
    if(dead) return;
    shade.value=display.visible?1:0;
    world.copy(anchor);
    root.localToWorld(world);
    camera.getWorldPosition(eye);
    const distance=world.distanceTo(eye);
    lastDistance=distance/Math.max(.0001,Math.abs(root.getWorldScale(world).x));
    if(mode==='auto') select(byDistance(lastDistance));
  }
  setDetail(detail);
  return {
    root, landscape, display, setDetail, update,
    get level(){return current;},
    dispose(){
      if(dead) return;
      root.removeFromParent();
      key?.shadow.dispose();
      release(root);
      dead=true;
    }
  };
}
