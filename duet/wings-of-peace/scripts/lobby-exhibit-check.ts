import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {lobbyExhibitIds,bindLobbyExhibit} from '../src/client/lobbyExhibit';
import {localAircraft} from '../src/client/flightRoster';
import {ALL_VEHICLES,AIRCRAFT} from '../src/shared/vehicles';
import {createModel,disposeModel} from '../src/client/render/models';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
assert.equal(AIRCRAFT.length,18);
for(const id of lobbyExhibitIds){
 const d=localAircraft[id];
 assert(!ALL_VEHICLES.some(v=>v.id===id),'exhibit must not alter online roster');
 assert.equal(d.weapons.length,0);assert.equal(d.loadouts?.length??0,0);
 const m=createModel(id,undefined,false,false);
 assert.equal(m.kind,'air');assert(m.lod.length);disposeModel(m);
}
for(const reduced of [false,true]){
 const rect={},details=Object.assign(new EventTarget(),{open:false,querySelector:()=>rect});
 const select=Object.assign(new EventTarget(),{value:'kestrel'});
 let visible:object|null=null, resets=0;const shown:string[]=[];
 const preview={auto:true,resetView(){resets++},show(id:string){shown.push(id)}};
 bindLobbyExhibit(details as unknown as HTMLDetailsElement,select as unknown as HTMLSelectElement,preview,r=>{visible=r;},()=>reduced);
 select.dispatchEvent(new Event('change'));assert.deepEqual(shown,[]);
 details.open=true;details.dispatchEvent(new Event('toggle'));
 assert.equal(visible,rect);assert.equal(preview.auto,!reduced);assert.equal(resets,1);
 select.value='heron';select.dispatchEvent(new Event('change'));
 select.value='f14d';select.dispatchEvent(new Event('change'));assert.deepEqual(shown,['kestrel','heron']);
 details.open=false;details.dispatchEvent(new Event('toggle'));
 assert.equal(visible,null);
 select.value='swan';select.dispatchEvent(new Event('change'));assert.deepEqual(shown,['kestrel','heron']);
}
console.log('Six unarmed model previews, no online roster changes, closed preview idle, reduced motion checked.');
