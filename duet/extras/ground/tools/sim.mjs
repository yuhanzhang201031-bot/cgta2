// Headless collapse scenario: build a lot, hit it, step the physics, optionally render frames.
import './stubdom.mjs';
import * as THREE from 'three';
import fs from 'node:fs';
const W=process.env.WORK||'/tmp/gw/work/src';
const {BuildingCollapse}=await import(W+'/client/street/collapse/collapse.ts');
export async function scenario({backend='rapier',quality='high',lots,hits,frames=360,dt=1/60,render=null,cam=[60,30,60]}){
  const hidden=[];const col=new BuildingCollapse({hide:b=>hidden.push(b),heightAt:()=>0,footprint:(b,h)=>{b._h=h}},quality,backend);
  const times=[],bodies=[];let t=0;let hi=0;
  for(let f=0;f<frames;f++){
    while(hi<hits.length&&hits[hi].t<=t){const h=hits[hi++];col.hit(lots[h.lot],h.x,h.y,h.z,h.e,h.r);}
    // physics is async-created on first hit
    if(col['loading'])await col['loading'];
    col.update(dt,new THREE.Vector3(...cam));times.push(col.stats.ms);bodies.push(col.stats.bodies+col.stats.particles);
    if(render)await render(col,f,t);
    t+=dt;
  }
  return {col,times,bodies};
}
export function lot(x,z,w,d,h,type,color,rot=0){return {x,z,y:0,w,d,h,rot,type,color,cos:Math.cos(rot),sin:Math.sin(rot)}}
export function summary(times){const a=[...times].sort((x,y)=>x-y);const s=a.reduce((p,c)=>p+c,0);return {avg:+(s/a.length).toFixed(3),p95:+a[Math.floor(a.length*.95)].toFixed(3),max:+a[a.length-1].toFixed(3)}}
if(process.argv[2]==='quick'){
  const L=[lot(0,0,20,14,16,'apartment',0xc9b79c)];
  const r=await scenario({lots:L,hits:[{t:.1,lot:0,x:10,y:2,z:3,e:8,r:4}],frames:240});
  console.log(r.col.lots.size,'stats',r.col.stats,summary(r.times),'peak bodies',Math.max(...r.bodies),'footprint h',L[0]._h);
}
