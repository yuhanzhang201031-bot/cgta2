import {strict as A} from 'node:assert';
import {PracticeSwap} from '../src/client/practiceSwap';
const gate=()=>{let open!:()=>void; const wait=new Promise<void>(r=>open=r);return {open,wait};};
const ctl=new PracticeSwap<string>(),shown:string[]=[],discarded:string[]=[],failed:string[]=[];
const show=(s:string)=>shown.push(s), drop=(s:string)=>discarded.push(s), fail=(e:unknown)=>failed.push(String(e));
const go=(id:string,stage=Promise.resolve(),warm=Promise.resolve())=>ctl.select(()=>stage,()=>id,()=>warm,show,drop,fail);
const frame=gate(),old=gate();
const first=go('F-22',frame.wait), second=go('Heron T-4',Promise.resolve(),old.wait);
await Promise.resolve();
A.deepEqual(shown,[],'current plane stays visible while pending');
await go('Manta R-2');
old.open();frame.open();await Promise.all([first,second]);
A.deepEqual(shown,['Manta R-2']);
A.deepEqual(discarded,['Heron T-4']);
const pending=gate(), closing=go('Horizon H-3',Promise.resolve(),pending.wait);
await Promise.resolve();ctl.cancel();pending.open();await closing;
A.deepEqual(discarded,['Heron T-4','Horizon H-3']);
await ctl.select(()=>Promise.resolve(),()=> 'Failed',()=>Promise.reject('shader unavailable'),show,drop,fail);
A.deepEqual(failed,['shader unavailable']);
A.deepEqual(discarded,['Heron T-4','Horizon H-3','Failed']);
for(let i=0;i<80;i++) {
 const s=gate(), w=go('discard '+i,s.wait);
 await go('keep '+i);s.open();await w;
}
A.equal(shown.length,81);
A(!shown.some(v=>v.startsWith('discard')));
console.log({rapidSwitchCycles:80,closedWhilePreparing:true,recoversFromWarmFailure:true});
