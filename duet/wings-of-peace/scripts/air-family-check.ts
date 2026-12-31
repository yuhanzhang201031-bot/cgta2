import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {VEHICLES} from '../src/shared/vehicles';
import {localAircraft,deckReady} from '../src/client/flightRoster';
import {airSpec} from '../src/client/render/models_air';
import {airStudyModel,studioProjection,studioPose} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const rows=[
  ['f16a','f16b','f16c','f16d'],
  ['f15a','f15c','f15e','f15ex'],
  ['su27','su27ub','su30sm','su33'],
  ['j11b','j15','j16','su35'],
] as const;
const names:Record<string,string>={f16a:'F-16A',f16b:'F-16B',f16c:'F-16C',f16d:'F-16D',f15a:'F-15A',f15c:'F-15C',f15e:'F-15E',f15ex:'F-15EX',su27:'Su-27S',su27ub:'Su-27UB',su30sm:'Su-30SM',su33:'Su-33',j11b:'J-11B',j15:'J-15',j16:'J-16',su35:'Su-35S'};
const seats:Record<string,number>={f16a:1,f16b:2,f16c:1,f16d:2,f15a:1,f15c:1,f15e:2,f15ex:2,su27:1,su27ub:2,su30sm:2,su33:1,j11b:1,j15:1,j16:2,su35:1};
const W=1504,H=1090,frameW=355,frameH=200;
const out=createCanvas(W,H);
const p=out.getContext('2d');p.fillStyle='#0b1722';p.fillRect(0,0,W,H);
p.fillStyle='#8bdacf';p.font='bold 22px sans-serif';p.fillText('STEEL HORIZON · SOLO GALLERY',26,42);
p.fillStyle='#eff6fe';p.font='bold 39px sans-serif';p.fillText('Classic aircraft families',26,93);
const signatures=new Set<string>();
for(const [r,row] of rows.entries())for(const [col,id] of row.entries()){
  const d=localAircraft[id]??VEHICLES[id];A(d);
  if(localAircraft[id])A(!VEHICLES[id]&&d.weapons.length===0&&d.loadouts?.length===0);
  const s=airSpec(d.shape.kind);A.equal(s.canopy.seats,seats[id]);if(localAircraft[id])A.equal(s.hp.length,0);
  if(['j15','su33','su30sm'].includes(id))A(s.canard);
  const m=createModel(id,'factory',false,false);
  A.equal(!!m.root.getObjectByName('practice-arrest-hook'),deckReady(id));
  A(m.cockpit&&m.cs.length);
  disposeModel(m);
  const f=createCanvas(frameW,frameH), model=airStudyModel(id);
  model.model.draw(f,studioProjection(model,{...studioPose('gallery',true),az:.65,elev:.44,focus:'gallery',zoom:.99,dx:0,dy:0},frameW,frameH));
  const img=f.getContext('2d').getImageData(0,0,frameW,frameH).data;
  A(img.some((n:number)=>n!==0));
  const hash=createHash('sha256').update(img).digest('hex');
  A(!signatures.has(hash),id+' must not duplicate another frame');signatures.add(hash);
  const x=26+col*367,y=122+r*230,grad=p.createLinearGradient(x,y,x+frameW,y+198);
  grad.addColorStop(0,'#35536a');grad.addColorStop(1,'#162c43');p.fillStyle=grad;
  p.fillRect(x,y,frameW,frameH);
  p.drawImage(f,x,y);
  p.fillStyle='#f2f9ff';p.font='bold 17px sans-serif';p.fillText(names[id],x+8,y+221);
  p.fillStyle='#8bdacf';p.font='bold 13px sans-serif';p.fillText((seats[id]===2?'TANDEM':'SINGLE')+(deckReady(id)?'  /  DECK':''),x+193,y+220);
}
if(process.argv[2])writeFileSync(process.argv[2],out.toBuffer('image/jpeg',90));
console.log({museumAirframeComparisons:signatures.size,soloAdditions:rows.flat().filter(id=>localAircraft[id]).length});
