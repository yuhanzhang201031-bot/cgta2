import {strict as A} from 'node:assert';
import {flightSoundMix} from '../src/client/practiceSound';
for(const k of ['jet','prop','rotor'] as const){
 const idle=flightSoundMix(k,0,0,false,true),open=flightSoundMix(k,.9,130,false,true);
 const inside=flightSoundMix(k,.9,130,true,true),mute=flightSoundMix(k,.9,130,true,false);
 A(open.tone>idle.tone&&open.mass>idle.mass);A(inside.cutoff<open.cutoff);
 A.equal(mute.body+mute.mass,0);A(open.mass+open.body<.25);
 A(Object.values(flightSoundMix(k,NaN,Infinity,true,true)).every(Number.isFinite));
}
A.equal(new Set(['jet','prop','rotor'].map(k=>flightSoundMix(k as any,.7,40,false,true).tone)).size,3);
console.log('Three distinct timbres; throttle, cabin filtering, mute and numeric bounds.');
import {PracticeSound} from '../src/client/practiceSound';
class Param {
 value=0;
 setTargetAtTime(n:number,_t:number,tau:number){A(tau>0&&Number.isFinite(n));this.value=n;}
 setValueAtTime(n:number){this.value=n;}
 cancelScheduledValues(){}
}
class Node {
 gain=new Param();frequency=new Param();Q=new Param();started=false;stopped=false;drops=0;startFrequency=0;
 connect(){return this;}
 start(){this.started=true;this.startFrequency=this.frequency.value;}
 stop(){this.stopped=true;}
 disconnect(){this.drops++;}
}
const nodes:Node[]=[];
const create=()=>{const node=new Node();nodes.push(node);return node;};
const bus={ctx:null as any,eng:new Node(),noise:{} as AudioBuffer};
const sound=new PracticeSound(bus as any);
sound.frame('jet',.8,40,false,true);A.equal(nodes.length,0,'no unguided audio before browser gesture');
bus.ctx={state:'running',currentTime:1,createOscillator:create,createBufferSource:create,createBiquadFilter:create,createGain:create};
sound.frame('jet',.8,40,false,true);A.equal(nodes.length,7);A.equal(nodes.filter(n=>n.started).length,3);
sound.frame('jet',.9,55,true,true);A.equal(nodes.length,7,'no nodes per frame');
sound.frame('prop',.9,55,false,true);A.equal(nodes.length,14);A.equal(nodes.slice(0,3).filter(n=>n.stopped).length,3);
sound.stop();A.equal(nodes.filter(n=>n.stopped).length,6);
await new Promise(r=>setTimeout(r,260));A(nodes.every(n=>n.drops===1));
console.log('Gesture gating, node reuse and disposal on switch/exit.');

// Exercise actual controller lifecycle with a controllable audio clock and
// native EventTarget, not speaker output. No RAF ticks after hiding.
const doc=Object.assign(new EventTarget(),{hidden:false});
const win=new EventTarget();
Object.defineProperty(globalThis,'document',{value:doc,configurable:true});
Object.defineProperty(globalThis,'window',{value:win,configurable:true});
const ctx=Object.assign(new EventTarget(),bus.ctx,{state:'running',currentTime:3});
bus.ctx=ctx;
let prev=nodes.length;
sound.frame('jet',.2,0,false,true);
const first=nodes.slice(prev),tone=flightSoundMix('jet',.2,0,false,true).tone;
A.equal(first[0].startFrequency,tone,'oscillator is seeded before source starts');
A.equal(first[1].startFrequency,tone*2.18);
for(let i=0;i<180;i++){ctx.currentTime+=1/60;sound.frame('jet',i/179,0,false,true);}
A.equal(nodes.length,prev+7,'throttle changes reuse voice');
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
A(first.slice(0,3).every(n=>n.stopped),'tab hide without a frame retires all sources');
sound.frame('jet',1,20,false,true); A.equal(nodes.length,prev+7,'no hidden start');
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
A.equal(nodes.length,prev+7,'foreground alone never starts a voice');
ctx.state='suspended';sound.frame('jet',1,20,false,true);A.equal(nodes.length,prev+7);
ctx.state='running';sound.frame('prop',.65,20,true,true);
A.equal(nodes.length,prev+14);A.equal(nodes[prev+7].startFrequency,flightSoundMix('prop',.65,20,true,true).tone);
const second=nodes.slice(prev+7);ctx.state='suspended';ctx.dispatchEvent(new Event('statechange'));
A(second.slice(0,3).every(n=>n.stopped));A(second.every(n=>n.drops===1),'no stale graph resumes after OS interruption');
ctx.state='running';sound.frame('prop',.65,20,true,true);win.dispatchEvent(new Event('pagehide'));
A(nodes.slice(prev+14,prev+17).every(n=>n.stopped),'pagehide without visibility change also fades');
await new Promise(r=>setTimeout(r,260));A(nodes.slice(prev).every(n=>n.drops===1));
console.log('180 throttle frames reuse one voice; startup pitch, hidden-without-RAF, interruption, return and pagehide pass.');
