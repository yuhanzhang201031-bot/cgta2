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

// radio altimeters show height above the ground in the type's own unit, and fuel gauges reach full tanks
import {read} from '../src/client/render/typeDials';
import {SPECS} from '../src/client/render/galleryCabinSpecs';
import {Avionics} from '../src/client/render/avionics';
import {HERITAGE_BASE as EARLY} from '../src/client/render/heritageCabins';
import {props} from '../src/client/render/fgCockpit';
{
 const low={speed:200,y:1500,pitch:0,roll:0,av:{...new Avionics().out,agl:100}};
 assert.equal(read(low,'ralt'),100);assert(Math.abs(read(low,'raltFt')-328.084)<1e-6);assert.equal(read(low,'alt'),1500);
 // the converted MiG-21 cockpit: radio altimeter above ground, main altimeter above sea level
 const fg=props(low,{t0:0,sx:0,sy:0});assert(Math.abs(fg['position/altitude-agl-ft']!-328.084)<1e-6);assert(Math.abs(fg['instrumentation/altimeter/indicated-altitude-ft']!-4921.26)<1e-6);
 const av=new Avionics(),wrong:string[]=[];let radio=0,fuel=0;
 for(const s of SPECS){
  av.select(s.id);const imp=s.theme.units==='imp';
  for(const i of s.inst??[])if(i.k==='gau'){
   if(/^(RAD(AR)? ALT|ПРВ|РВ|RHM)/.test(i.label)&&i.v!==(imp?'raltFt':'ralt'))wrong.push(`${s.id}: ${i.label} reads ${i.v}`);
   if(i.v==='ralt'||i.v==='raltFt'){radio++;if((i.v==='raltFt')!==imp)wrong.push(`${s.id}: ${i.label} is in the wrong unit`);}
   // the early jets (heritageRows.ts) take their fuel range from their own engine rows
   if((i.v==='fuel'||i.v==='fuelLb')&&!(s.id in EARLY)){fuel++;const full=av.out.fuelCap*(i.v==='fuelLb'?2.20462:1)*(i.share??1);if(i.max<full)wrong.push(`${s.id}: ${i.label} ends at ${i.max}, full tanks are ${Math.round(full)}`);}
  }
 }
 assert.deepEqual(wrong,[]);console.log(`${radio} radio altimeters read above ground in their own unit, ${fuel} fuel gauges reach full tanks`);
}

// lettering on the radar glass follows the maker's language
import {faceOf} from '../src/client/radarFace';
for(const [lang,ids] of Object.entries({zh:['j10a','j10c','j11b','j15','j16','j20','j35','h6k','h6n'],ru:['su27','su57','mig29','mig21','tu22m','yak38','il28','i350','ye152a','yak15'],en:['f16c','f22','j29f','j35f','superetendard','gripen','typhoon']}))
 for(const id of ids)for(const scan of [0,1,2] as const)assert.equal(faceOf(id,{scan,doppler:true,tracks:8} as any).lang,lang,id);
console.log('radar lettering: own language on every type');

// fuel gauges reach full tanks, turn counters carry whole numbers, every heritage cockpit has engine figures and an interior
import {HERITAGE_BASE,HERITAGE_ENGINES} from '../src/client/render/heritageCabins';
import {interiorOf} from '../src/client/render/cockpitInteriorSpecs';
import {archOf} from '../src/client/render/cabinCut';
for(const id of Object.keys(HERITAGE_BASE)){
 assert(HERITAGE_ENGINES[id],id+' has no engine figures');assert(interiorOf(id),id+' has no cockpit interior');
 for(const i of specOf(id)?.inst??[])if(i.k==='gau'){
  if(i.v==='fuel'||i.v==='fuelLb'){const full=HERITAGE_ENGINES[id]!.fuel*(i.v==='fuelLb'?2.20462:1)*(i.share??1);assert(i.max>=full,`${id}: ${i.label} ends at ${i.max}, full tanks are ${Math.round(full)}`);}
  if(i.v==='rpm')for(let v=i.min;v<=i.max+1e-6;v+=i.step){const q=v/(i.div??1);assert(Math.abs(q-Math.round(q))<1e-6,`${id}: ${i.label} is numbered ${q}`);}
 }
}
for(const id of ['f3d2','tu16','tu22b','strike88'])assert(archOf(id)?.cols?.length,id+' has no windscreen frame across both seats');
console.log('fuel ranges, turn counters, engine figures, side-by-side frames: in order');
