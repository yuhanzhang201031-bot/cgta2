/**
 * Run with: node --import tsx scripts/dive-check.ts [report.json]
 * Deterministic, no WebGL or network required. Uses @napi-rs/canvas.
 */
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {EXPLORERS,ROUTES} from '../src/client/dive/fleet';
import {Expedition,clamp} from '../src/client/dive/mission';
import {researchCraft,exploreStudy} from '../src/client/dive/craft';
import {studio} from '../src/client/dive/water';
import {DeepSea} from '../src/client/dive/scene';
import {studySheet} from '../src/client/render/studySheet';
import {VID_LIST} from '../src/shared/match';
import {SHIPS} from '../src/shared/vehicles';
import {roster,offlineHull} from '../src/shared/fleet';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const c=createCanvas(640,416),ctx=c.getContext('2d');
const models:any[]=[],runs:any[]=[];
function approx(a:number,b:number){assert(Math.abs(a-b)<1e-5,'drift '+a+' / '+b)}
for(const v of EXPLORERS){
 assert(!VID_LIST.includes(v.id)&&!SHIPS.some(x=>x.id===v.id));
 const model=researchCraft(v);let meshes=0,storage=0;
 model.root.traverse((o:any)=>{
  if(!o.isMesh)return;meshes++;const g=o.geometry;
  for(const a of Object.values(g.attributes) as any[]){
   assert.equal(a.count,g.attributes.position.count);
   assert(a.array.every(Number.isFinite));storage+=a.array.byteLength;
  }
  assert(!g.index||g.index.array.every((i:number)=>i<g.attributes.position.count));
  storage+=g.index?.array.byteLength??0;
 });
 assert(meshes<=4&&meshes>0);assert(model.polys<54000&&model.polys>1000);
 const study=exploreStudy(v);
 for(const [az,elev] of [[0,0],[Math.PI,.22],[Math.PI/2,.1],[Math.PI-.54,.24],[0,Math.PI/2]]){
  study.draw(c,{az,elev});
  const a=ctx.getImageData(0,0,c.width,c.height).data;
  let lit=0;for(let i=3;i<a.length;i+=4)lit+=Number(a[i]>0);
  assert(lit>13000);
 }
 const sheet=createCanvas(1240,700);
 const dim=studySheet(sheet,study,{name:v.names[0],order:28,beam:model.beam,unit:'u',source:'Steel Horizon',legend:'Study'});
 assert(dim.planTop>dim.profileBottom&&dim.planBottom<.63);
 models.push({id:v.id,meshes,storage,triangles:model.polys,length:model.length,beam:model.beam});
 for(const r of ROUTES){
  const sim=new Expedition(v,r);
  const scene=new DeepSea(sim);
  studio(ctx,c.width,c.height,r.tone,1.2);
  const ctl=new Expedition(v,r);
  ctl.command('pick');assert.equal(ctl.cue?.kind,'far');assert.equal(ctl.next,0);
  ctl.step(.81,1,1);assert(ctl.x>43&&ctl.y>21);
  let a=ctl.x,b=ctl.y;
  ctl.step(.44,-1,-1);assert(ctl.x<a&&ctl.y<b);
  ctl.plot(130,85);ctl.step(.5);assert(ctl.phase==='point');
  ctl.command('guide');assert.equal(ctl.phase,'guide');
  ctl.step(.16,-1,1);assert.equal(ctl.phase,'hold');
  ctl.command('observe');ctl.step(3.2);assert.equal(ctl.scope,true);
  ctl.command('observe');assert(!ctl.scope);
  ctl.command('surface');ctl.step(1.3);assert.equal(ctl.y,0);assert.equal(ctl.battery,100);
  ctl.step(.9,0,1);ctl.battery=.01;ctl.step(.1);assert.equal(ctl.phase,'flat');
  ctl.command('guide');assert.equal(ctl.phase,'flat');ctl.step(7);assert.equal(ctl.phase,'hold');
  assert(ctl.battery>50&&ctl.emergencies===1);
  const bonus=new Expedition(v,r);bonus.battery=14;bonus.x=r.rings[0].x;bonus.y=r.rings[0].y;
  bonus.step(.1);assert.equal(bonus.rings.size,1);assert(bonus.battery>35);bonus.step(.1);assert.equal(bonus.rings.size,1);
  for(const [w,h]of [[640,416],[390,590],[844,379]]){
    const canvas=createCanvas(w,h),p=canvas.getContext('2d');
    sim.step(1.9,1,1);scene.paint(p,w,h);
    const q=scene.world(150,115),x=scene.screen(q);approx(x.x,150);approx(x.y,115);
    sim.command('observe');sim.step(4);assert(sim.scope);scene.paint(p,w,h);
    sim.command('surface');sim.step(1);assert(!sim.scope);
    scene.chart(p,254,77);
  }
  for(const useGuide of [true,false]){
   const m=new Expedition(v,r);
   const dt=useGuide?.05:1/32;
   let last=0;
   for(let k=0;!m.done&&m.t<275;k++){
    if(m.phase==='flat'||m.phase==='lift'){m.step(dt);continue;}
    const q=m.goal,dx=q.x-m.x,dy=q.y-m.y;
    if(m.ready){
     m.command('pick');m.command('surface');assert.equal(m.phase,'lift');
     m.step(dt);
    }else if(useGuide){
     if(m.phase!=='guide')m.command('guide');m.step(dt);
    }else{
     // Steer using only the same signed two axes as the on-screen stick.
     m.step(dt,clamp(dx/12,-1,1),clamp(dy/11,-1,1));
    }
    assert(m.next>=last&&m.next<=r.pods.length);
    last=m.next;assert(m.battery>=0&&m.battery<=100);
    assert(m.y>=0&&m.y<m.floor(m.x));
    assert(Number.isFinite(m.helper.x)&&Number.isFinite(m.helper.y));
   }
   assert(m.done,'Cannot finish: '+r.id+' / '+v.id+' / '+m.next+' / '+JSON.stringify(m.goal));
   assert.equal(m.next,r.pods.length);assert.equal(m.usedGuide,useGuide);
   assert(m.stars>=1&&m.stars<=3&&m.score>900);assert.equal(m.cue?.kind,'done');
   const mark=m.t;m.step(2);m.command('guide');assert.equal(m.t,mark);
   runs.push({id:v.id,route:r.id,useGuide,t:+m.t.toFixed(2),stars:m.stars,rings:m.rings.size,emergencies:m.emergencies,score:m.score});
  }
 }
}
assert.deepEqual(roster('survey',2),['sh_auriga','sh_headland']);
for(const key of roster('survey',5))assert(offlineHull(key));
console.table(models);console.table(runs);
console.log('All vessel views, 3 scene sizes, periscope, waypoint, manual axes, guide cancellation, recharge, forced ascent, score, and 18 route completions passed.');
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({models,runs},null,2)+'\n');

