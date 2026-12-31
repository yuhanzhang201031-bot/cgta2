import {localAircraft} from '../src/client/flightRoster';
// Node-only smoke check. Uses the identical game model factory and image projection
// as #hangar. Optional QA dependency: @napi-rs/canvas (not bundled into the game).
import {createRequire} from 'node:module';
import {strict as assert} from 'node:assert';
import {AIRCRAFT,TANKS,VEHICLES} from '../src/shared/vehicles';
import {skinFromIndex,skinIndex,skinsFor,sanitizeSkin} from '../src/shared/skins';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {airStudyModel,studyJets,studyTanks,studioPose,studioProjection,type StudyFocus} from '../src/client/render/airStudyMesh';
import {setLang,t} from '../src/client/i18n';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const ids=[...studyJets,...studyTanks];
assert.equal(ids.length,AIRCRAFT.length+TANKS.length+Object.keys(localAircraft).length);assert.equal(new Set(ids).size,ids.length);
const main=VEHICLES.j20;
assert.equal(skinIndex(main,'carrier35'),0);
assert.equal(skinFromIndex(main,skinsFor(main).length),'factory'); // first index past the J-20's schemes (more were added in V165)
for(const [i,sk] of ['factory','aggressor','digital','nightgrey'].entries())assert.equal(skinFromIndex(main,i),sk);
assert.equal(skinFromIndex(main,99),'factory');
assert.equal(skinFromIndex(main,0),'factory');
assert(!VEHICLES.j35);
for(const def of [...AIRCRAFT,...TANKS])if(def.id!=='j20')assert.equal(sanitizeSkin(def,'carrier35'),'factory');
for(const lang of ['zh-CN','en','ja'] as const){
  setLang(lang,false);
  assert(t('skin.carrier35').includes('35'));
  assert(t('skind.carrier35').includes('20'));
}
const proof=new Set(['j35','f22','j20','f35a','su35','meteorf8','mirage3c',...studyTanks]);
let projections=0,artModels=0,poses=0,surfaceTotal=0;
for(const id of ids){
  const sk='factory',base=id;
  const m=createModel(base,sk);assert.equal(m.skin,sk);
  if(m.kind==='air'){
    if(id==='j35'||id==='j20')assert.equal(m.root.userData.air.appearance,id==='j35'?'carrier35':'j20');
    // no generic flame: propeller trainers, the bombers, and the swivel-nozzle jump jets (AV-8B, Yak-38)
    assert(m.gear&&m.canopy&&(m.flames.length||id==='horizon'||id==='heron'||['b1a','b1b','b2','b21','av8b','yak38'].includes(id)));assert(m.cs.length);
    for(const f of [0,.25,.66,1]){
      animateAir(m,{cp:0,cr:0,cy:0,thr:f,ab:false,gear:f===0,ground:f===0,speed:0,stall:1,t:f},.1);
      poses++;
    }
  }else{
    assert.equal(m.links.length,2);assert(m.wheels.length>=8);assert(m.turret);
    assert(m.belts.length>=2&&m.belts.length%2===0); // a left and right belt per level of detail (near and far since V165)
    m.turret!.rotation.y=.147;
  }
  m.root.updateMatrixWorld(true);
  const done=new Set();
  m.root.traverse((o:any)=>{
    assert(o.matrixWorld.elements.every(Number.isFinite),id+' transform');
    if(!o.isMesh||done.has(o.geometry))return;
    done.add(o.geometry);
    const g=o.geometry;assert(g.attributes.position.count>0);
    if(proof.has(id))for(const attr of Object.values(g.attributes)as any[]){
      for(const v of attr.array)if(!Number.isFinite(v))throw Error(id+' non-finite geometry');
    }
    surfaceTotal++;
  });
  assert(m.lod.length&&m.lodFar.length);disposeModel(m);
  const v=airStudyModel(id),canvas=createCanvas(216,128);
  const stops:StudyFocus[]=proof.has(id)?['gallery','front','top','side','tail','nose','detail']:['gallery','nose','detail'];
  for(const focus of stops){
    const q={focus,...studioPose(focus,v.air),dx:0,dy:0,zoom:1};
    v.model.draw(canvas,studioProjection(v,q,canvas.width,canvas.height,true));
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let painted=0;for(let i=3;i<data.length;i+=4)painted+=data[i]>0?1:0;
    assert(painted>110,id+' '+focus+' insufficient pixels '+painted);
    projections++;
  }
  artModels++;
}
for(const sk of ['carrier35','factory','carrier35','nightgrey','factory'] as const){
  const view=createModel('j20',sk);
  assert.equal(view.root.userData.air.appearance,'j20');
  disposeModel(view);
}
console.log(JSON.stringify({models:artModels,air:studyJets.length,tanks:studyTanks.length,poses,projections,surfaceTotal,langs:3,variantAlternations:5}));
