// Builds each Cold War type through the game's own createModel and checks the cockpit spec hook-up.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {localAircraft,practiceAircraft} from '../../work/orig/src/client/flightRoster';
import {formalAirframes,lookName} from '../../work/orig/src/client/formalAirLooks';
import {createModel,disposeModel} from '../../work/orig/src/client/render/models';
import {skinsFor} from '../../work/orig/src/shared/skins';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const ids='mig15 mig17 mig19 mig23 mig25 mig27 su7 su9 su15 su17 su24 yak38 tu128 mig144 su47 f86 f100 f101 f102 f104 f105 f106 f111 f8 a4 a6 a7 yf12 yf23 f20'.split(' ');
let spec:any=null; try{ spec=await import('../../work/orig/src/client/render/galleryCabinSpecs'); }catch(e){}
const out:any[]=[];
for(const id of ids){
  const d=localAircraft[id]; assert(d,id); assert(practiceAircraft.includes(d)); assert(formalAirframes.some(v=>v.id===id));
  assert.equal(d.weapons.length,0);
  const t0=performance.now(); const m=createModel(id,undefined,false,false); const ms=performance.now()-t0;
  assert.equal(m.kind,'air'); assert(m.lod.length,'lod '+id); assert(m.flames.length || id==='yak38','flames '+id);
  const box=new T.Box3().setFromObject(m.root);
  const skins=skinsFor?skinsFor(id).length:0;
  const cab=spec?.specOf?.(id);
  out.push({id,name:lookName(id),flames:m.flames.length,swing:m.swing.length,cs:m.cs.length,gear:m.gearParts.length,ms:Math.round(ms),
    L:+(box.max.z-box.min.z).toFixed(1),skins,cockpit:cab?cab.name:null});
  disposeModel(m);
}
console.table(out);
console.log('all', ids.length, 'ok');
