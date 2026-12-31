// Can a player get away from the runway? Full throttle, gentle climb, straight ahead or with one easy turn, from both airfields of
// every map. Usage: npx tsx scripts/duelair/takeoff.ts [ids|all]
import { DUEL_AIR } from '../../src/shared/duelair';
import { Match, TICK_HZ } from '../../src/shared/match'; import { MAPS } from '../../src/shared/maps'; import { VEHICLES } from '../../src/shared/vehicles';
import { airAutopilot, stepAir, newInput } from '../../src/shared/physics'; import { Vector3 } from 'three';
const ids=!process.argv[2]||process.argv[2]==='all'?DUEL_AIR.map(d=>d.id):process.argv[2].split(',');
for (const id of ids) { const out=[] as string[];
 for (const map of MAPS.filter(x=>!x.tiles)) for (const team of [0,1]) { let best='CRASH';
  for (const turn of [0,.6,-.6,1.2,-1.2,2,-2]) { (globalThis as any).__matchSeed=2; const m=new Match({name:'t',map:map.id,mode:'air',objective:'tdm',isPublic:false,maxPlayers:1,teamSize:1,bots:false,difficulty:'normal',timeLimit:900} as any,()=>{}); m.localAirframes=true; m.addPlayer(1,'a'); const p=m.players.get(1)!; p.team=team as any; const e=m.spawnPlayer(p,id,0,'airfield')!; const s=e.s, h0=Math.atan2(2*(s.q.x*s.q.z+s.q.w*s.q.y),1-2*(s.q.x**2+s.q.y**2)); const st=e.def.stall!; let ok=true,t=0,off=0;
   for(;t<70;t+=1/40){ const i=newInput(); i.throttle=1;i.ab=true; if(s.onGround){ i.pitch=s.speed>Math.min(st*1.35,86)?.5:0; i.steer=0; } else { off+=1/40; s.gear=false; const agl=s.y-Math.max(0,m.w.heightAt(s.x,s.z)); const hh=h0+(agl>50||off>6?Math.max(-Math.abs(turn),Math.min(Math.abs(turn),Math.sign(turn)*(off-5)*.12)):0); const c=airAutopilot(s,new Vector3(Math.sin(hh),Math.min(.16,.05+(s.speed/st-1.3)*.2),Math.cos(hh)).normalize()); i.pitch=c.pitch;i.roll=c.roll;i.yaw=c.yaw; }
    stepAir(s,i,e.def,1/40,m.w); const g=Math.max(m.w.heightAt(s.x,s.z),0); if((s as any).crashed||(!s.onGround&&off>1&&s.y<g+1)){ok=false;break;} if(s.y-g>350||!m.w.inBounds(s.x,s.z,0))break; }
   if(ok&&s.y>300){best=(turn===0?'ahead':'turn '+turn)+' '+t.toFixed(0)+'s';break;} }
  out.push(map.id.slice(0,3)+team+':'+best); }
 console.log(id,out.join(' | ')); }
