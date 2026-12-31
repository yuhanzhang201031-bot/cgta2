import { strict as assert } from 'node:assert';
import { MAPS } from '../src/shared/maps';
import { LocalTransport } from '../src/client/net';

const surprise = () => { throw new Error('Unexpected network call in local mode'); };
Object.assign(globalThis,{window:{setInterval},fetch:surprise,WebSocket:class {constructor(){surprise();}}});
const results: string[]=[];
for(const map of MAPS){
  const t=new LocalTransport({name:'Portable test',map:map.id,mode:'combined',objective:'capture',isPublic:false,maxPlayers:1,teamSize:1,bots:false,difficulty:'normal',timeLimit:900}, 'Portable Tester');
  try{
    const status = await new Promise<string>(res=>{t.onStatus=res;});
    // "joined" is delivered in the next simulation pump, after the synthetic welcome.
    const got=await new Promise<any>((res,rej)=>{
      const timer=setTimeout(()=>rej(new Error('No local join on '+map.id)),4000);
      t.onMessage=m=>{if(m.t==='joined'){clearTimeout(timer);res(m);}};
    });
    assert(t.local&&status==='local');
    assert.equal(got.code,'LOCAL');
    assert.equal(got.opts.map,map.id);
    assert.equal(t.room.info().players,1);
    results.push(map.id);
  } finally {t.close();}
}
console.log({localRooms:results,networkAccess:'disabled in this test'});
