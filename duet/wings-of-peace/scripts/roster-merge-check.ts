// Merge check: every practice aircraft builds, has finite geometry and an exhaust profile that matches its nozzles.
import {createCanvas} from '@napi-rs/canvas';
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const {createModel,disposeModel}=await import('../src/client/render/models');const {practiceAircraft}=await import('../src/client/flightRoster');const {exhaustFor}=await import('../src/client/render/exhaustProfiles');
const fs=await import('node:fs');const {GLTFLoader}=await import('three/examples/jsm/loaders/GLTFLoader.js');const {setGlbReader,glbJetsReady,isGlbJet}=await import('../src/client/render/glbJets');
Object.assign(globalThis,{self:globalThis,createImageBitmap:async()=>({width:1,height:1,close(){}})});
setGlbReader(async u=>{const b=fs.readFileSync(new URL(u));return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length) as ArrayBuffer,'')).scene});
let bad=0;const ids=new Set<string>();
for(const d of practiceAircraft){if(ids.has(d.id)){bad++;console.log('duplicate id',d.id)}ids.add(d.id);
 try{const m=createModel(d.id,'factory',true,false);if(isGlbJet(d.id))await glbJetsReady();if(m.flames.length&&exhaustFor(d.id).reach===0){bad++;console.log(d.id,'flames',m.flames.length)}
 let nan=0,tri=0;m.root.traverse((o:any)=>{const p=o.geometry?.attributes?.position;if(p){tri+=(o.geometry.index?.count??p.count)/3;for(let i=0;i<p.array.length;i++)if(!isFinite(p.array[i])){nan++;break}}});if(nan||tri<500){bad++;console.log(d.id,'nan',nan,'tri',tri)}disposeModel(m)}catch(e){bad++;console.log(d.id,'THROW',(e as Error).message)}}
console.log('planes',practiceAircraft.length,'bad',bad);process.exit(bad?1:0);
