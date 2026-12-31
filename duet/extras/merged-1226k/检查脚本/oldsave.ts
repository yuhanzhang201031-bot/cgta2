// A save written by the old "Steel Horizon" build must still load after the rename.
import assert from 'node:assert/strict';
const store:Record<string,string>={'steelhorizon.settings.v1':JSON.stringify({name:'OLDPILOT',fov:77})};
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store[k]??null,setItem:(k:string,v:string)=>{store[k]=v},removeItem:(k:string)=>{delete store[k]}},
 document:{documentElement:{dataset:{}},createElement:()=>({getContext:()=>null})},window:globalThis});
const {settings}=await import('../src/client/settings');
assert.equal(settings.name,'OLDPILOT');assert.equal(settings.fov,77);
console.log('old save read:',settings.name,settings.fov);
