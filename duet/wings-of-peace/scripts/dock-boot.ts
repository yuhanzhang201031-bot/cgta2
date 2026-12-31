/**
 * Client-side boot smoke. No graphics driver or network required. This checks
 * the unmodified LocalTransport, roster and model instantiation only, not a
 * rendered match, game accuracy, performance, or a browser framerate.
 */
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {SHIPS} from '../src/shared/vehicles';
import {roster} from '../src/shared/fleet';
import {createModel,disposeModel,warmModels,modelReady} from '../src/client/render/models';
import {updateShipLod} from '../src/client/render/shipLod';
import {FrameBudget} from '../src/client/render/frameBudget';
import {setLang,td} from '../src/client/i18n';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
setLang('zh-CN',false);
for(const ship of SHIPS)assert(td(ship.name).length>0);
const budget=new FrameBudget();
function run(dt:number,frames:number,active=true) {
  let flips=0;
  for(let i=0;i<frames;i++)if(budget.sample(dt,active))flips++;
  return flips;
}
assert.equal(run(1/60,450),0);
assert.equal(run(1/30,370),0);
assert.equal(run(.35,10),0);
assert.equal(run(.083,200,false),0);
assert.equal(budget.factor,1);
assert.equal(run(.044,240),2);
assert.equal(budget.factor,.8);
assert.equal(budget.scale(.5),.5);
assert.equal(budget.scale(.7),.56);
assert.equal(run(1/60,1050),2);
assert.equal(budget.factor,1);
assert.equal(run(.06,100),2);
budget.reset();assert.equal(budget.factor,1);
console.log('Render budget: stable / 30 Hz limit / background / load / recovery passed.');
const opts=sanitizeOpts({map:'pacific',mode:'naval',teamSize:6,isPublic:false,maxPlayers:1,bots:true});
const fleet=process.argv[2]==='survey'?'survey':'coast';
const ids=roster(fleet,5);const leader=fleet==='coast'?'sh_tico':'sh_auriga';
assert.equal(ids.length,5);
for(const d of SHIPS)if(!modelReady(d.id))warmModels([d.id]);
assert(SHIPS.every(d=>modelReady(d.id)));
const room=new LocalTransport(opts,'Dockyard',ids);
let joined=false,spawned=false;
const roots=new Map<number,ReturnType<typeof createModel>>();
try{
 await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>done(new Error('Room timed out before twelve models were present.')),16000);
   const check=setInterval(()=>{
     try{
       if(!joined||!spawned)return;
       const match=room.room.match;
       for(const p of match.players.values())if(p.ent?.alive&&!roots.has(p.id)){
         const model=createModel(p.vid);
         roots.set(p.id,model);
         for(const distance of [300,2450,7000,1000]) {
           const result=updateShipLod(model,'high',distance,p.id===room.pid);
           if(p.id===room.pid)assert.equal(result,'detail');
           model.root.updateMatrixWorld(true);
           let parts=0;
           model.root.traverseVisible(o=>{if('geometry' in o)parts++;});
           assert(parts>0);
         }
       }
       if(roots.size===12){
         assert.equal(match.players.size,12);
         const players=[...match.players.values()];
         const own=match.players.get(room.pid)!;
         assert.equal(own.vid,leader);
         if(fleet==='survey')assert(players.some(p=>p.bot&&p.vid==='sh_headland'));
         assert.equal(players.filter(p=>p.team===own.team).length,6);
         assert.equal(players.filter(p=>p.bot).length,11);
         assert.deepEqual([...match.localFleet.values()],ids);
         assert(roots.has(room.pid));
         console.log('LocalTransport:',fleet,leader,room.room.info().state,opts.map,opts.mode,'6v6;',roots.size,'models; player + 11 AI; no-WebGL smoke passed.');
         done();
       }
     }catch(error){done(error);}
   },80);
   function done(error?:unknown){clearTimeout(timeout);clearInterval(check);if(error)reject(error);else resolve();}
   room.onMessage=msg=>{
     if(msg.t==='joined'){
       joined=true;
       room.send({t:'spawn',vid:leader,loadout:0,at:'naval'});
     }
     if(msg.t==='spawned'){
       if(!msg.ok){done(new Error('Cannot enter the naval match.'));return;}
       spawned=true;
     }
   };
 });
}finally{
 room.close();
 for(const model of roots.values())disposeModel(model);
}

