/** Inspect the real paved triangles at the three fictional bridge caps.
 * Unitless game metres, no physical bridge design or vehicle performance. */
import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { roadJoins, renderRoadJoins, roadRibbon } from '../src/shared/roadmesh';
import type { RoadRibbon } from '../src/shared/roadmesh';

type Pt=[number,number];type Tri=[Pt,Pt,Pt];
const cross=(a:Pt,b:Pt,p:Pt)=>(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]);
const covered=(ts:Tri[],p:Pt)=>ts.some(([a,b,c])=>{
  const s=cross(a,b,p),t=cross(b,c,p),u=cross(c,a,p);
  return Math.min(s,t,u)>-1e-8||Math.max(s,t,u)<1e-8;
});
const captures:{name:string;states:Tri[][][]}[]=[];
for(const def of MAPS){
  const w=buildWorld(def,true),before=roadJoins(w),after=renderRoadJoins(w);
  let count=0;
  for(const b of w.bridges)for(const first of [true,false]){
    const x=first?b.x1:b.x2,z=first?b.z1:b.z2;
    const matched=w.roads.filter(r=>[r.pts[0],r.pts.at(-1)!].some(p=>p[0]===x&&p[1]===z));
    const road=matched.find(r=>!r.deck),deck=matched.find(r=>r.deck);
    if(!road||!deck)continue;
    const key=road.pts[0][0]===x&&road.pts[0][1]===z?'first':'last';
    if(JSON.stringify(before.get(road)?.[key])===JSON.stringify(after.get(road)?.[key]))continue;
    A.equal(matched.length,2,'no change at junctions');count++;
    const L=Math.hypot(b.x2-b.x1,b.z2-b.z1),dx=(b.x2-b.x1)/L,dz=(b.z2-b.z1)/L;
    function nearby(r:RoadRibbon){
      const tris:Tri[]=[];
      for(let i=0;i<r.idx.length;i+=3){
        const pts=r.idx.slice(i,i+3).map(k=>{
          const a=r.pos[k*3]-x,c=r.pos[k*3+2]-z;
          return [a*dx+c*dz,a*dz-c*dx] as Pt;
        }) as Tri;
        if(pts.some(p=>Math.abs(p[0])<14))tris.push(pts);
      }
      return tris;
    }
    const rd0=roadRibbon(w,road,before.get(road)),rd1=roadRibbon(w,road,after.get(road));
    const bridge=nearby(roadRibbon(w,deck)),states=[[bridge,nearby(rd0)],[bridge,nearby(rd1)]];
    let n=0;
    const counts=states.map(([a,b])=>{
      let miss=0,duplicate=0;
      for(let i=0;i<141;i++)for(let j=0;j<97;j++){
        const q:Pt=[(i-70+.27)*.01,(j-48+.17)*.1];
        const c=Number(covered(a,q))+Number(covered(b,q));miss+=Number(c===0);duplicate+=Number(c===2);
      }
      return {miss,duplicate};
    });
    // Away from the cap not a single submitted terrain-facing triangle can change.
    const far=(r:RoadRibbon)=>{
      const arr=[];
      for(let i=0;i<r.idx.length;i+=3){
        const pts=r.idx.slice(i,i+3).map(k=>r.pos.slice(k*3,k*3+3));
        if(pts.every(p=>Math.hypot(p[0]-x,p[2]-z)>25))arr.push(pts);
      }
      return arr;
    };
    const unmodified=far(rd0);A.deepEqual(far(rd1),unmodified);n+=unmodified.length;
    A(counts[0].miss>0&&counts[0].duplicate>0);A.deepEqual(counts[1],{miss:0,duplicate:0});
    const name=def.id+' '+(first?'west':'east');captures.push({name,states});
    console.log(name,'13677 probes',JSON.stringify(counts),'unchanged outer triangles',n);
  }
  A.equal(count,def.id==='desert'?2:def.id==='alpine'?1:0);
}
const dst=process.argv[2];
if(dst){
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 const c=createCanvas(1040,760),c2=c.getContext('2d');
 c2.fillStyle='#151e26';c2.fillRect(0,0,c.width,c.height);
 c2.font='bold 27px sans-serif';c2.fillStyle='#f1eee0';c2.fillText('STEEL HORIZON   /   BRIDGEHEAD SURFACE',27,40);
 c2.font='17px sans-serif';c2.fillStyle='#c7d9db';c2.fillText('Same overhead camera and scale in each column  ·  game triangles, not a GPU capture',27,70);
 for(const [idx,row] of captures.entries()){
  const y=108+idx*215;
  for(const [col,[deck,road]] of row.states.entries()){
   const x=27+col*505,h=170,w=475;
   c2.save();c2.beginPath();c2.rect(x,y,w,h);c2.clip();
   c2.fillStyle='#b1906f';c2.fillRect(x,y,w,h);
   // Orthographic close-up of the outboard approach: same 10.7 by 3.8 game metres in both views.
   for(const [tint,arr] of [['#545b60',deck],['#3a4549',road]] as const){
    c2.beginPath();for(const t of arr){
     for(const [j,p] of t.entries()){
      const xx=x+w*.5+p[0]*44, yy=y+h*.5+(p[1]-(row.name.endsWith('west')?-3.45:3.45))*44;
      if(j===0)c2.moveTo(xx,yy);else c2.lineTo(xx,yy);
     }c2.closePath();
    }c2.fillStyle=tint;c2.fill();
   }
   c2.restore();c2.font='bold 17px sans-serif';c2.fillStyle='#e0e4d7';
   c2.fillText(row.name.toUpperCase()+'    '+(col?'AFTER':'BEFORE'),x,y+h+24);
  }
 }
 writeFileSync(dst,c.toBuffer('image/png'));
}
