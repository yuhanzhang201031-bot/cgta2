/** Front panels: nothing off the board, no two instruments on top of each other, one owner for every id. Needs no canvas. */
import assert from 'node:assert/strict';
import {TYPE_LAYOUTS} from '../src/client/render/typeLayouts';
import {HERITAGE_SPECS} from '../src/client/render/heritageCabins';
import {specOf} from '../src/client/render/galleryCabinSpecs';
import {box,W,H} from '../src/client/render/galleryCabinFaces';
const SLACK=3;let n=0;const bad:string[]=[];
const ALL:[string,Pick<typeof TYPE_LAYOUTS[string],'inst'|'shape'>][]=[...Object.entries(TYPE_LAYOUTS),...HERITAGE_SPECS.filter(s=>s.inst.length).map(s=>[s.id,s] as [string,typeof s])];
for(const [id,l] of ALL){
 assert.equal(specOf(id)?.inst,l.inst,id+' is not using its own panel');
 assert(l.src.length&&l.basis.length>20,id+' has no stated basis');
 const list=l.inst.filter(i=>i.k!=='stripe'&&i.k!=='sub').map(i=>({i,b:box(i)}));
 for(const {i,b} of list){n++;if(b[0]<-4||b[1]<-4||b[2]>W+4||b[3]>H+4)bad.push(`${id}: ${i.k} at ${i.x},${i.y} leaves the board`);}
 for(let p=0;p<list.length;p++)for(let q=p+1;q<list.length;q++){
  const A=list[p]!,B=list[q]!,a=A.b,b=B.b,w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(w<=SLACK||h<=SLACK)continue;
  if('r' in A.i&&'r' in B.i&&Math.hypot(A.i.x-B.i.x,A.i.y-B.i.y)>(a[2]-a[0]+b[2]-b[0])/2-SLACK)continue;
  bad.push(`${id}: ${A.i.k} ${A.i.x},${A.i.y} over ${B.i.k} ${B.i.x},${B.i.y} (${w.toFixed(0)}×${h.toFixed(0)})`);
 }
}
assert.deepEqual(bad,[]);console.log(`${ALL.length} panels, ${n} instruments: no overlaps`);

// lettering on the radar glass follows the maker's language
import {faceOf} from '../src/client/radarFace';
for(const [lang,ids] of Object.entries({zh:['j10a','j10c','j11b','j15','j16','j20','j35','h6k','h6n'],ru:['su27','su57','mig29','mig21','tu22m','yak38','il28','i350','ye152a','yak15'],en:['f16c','f22','j29f','j35f','superetendard','gripen','typhoon']}))
 for(const id of ids)for(const scan of [0,1,2] as const)assert.equal(faceOf(id,{scan,doppler:true,tracks:8} as any).lang,lang,id);
console.log('radar lettering: own language on every type');
