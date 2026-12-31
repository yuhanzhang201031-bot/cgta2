import type {World} from '../../shared/world';

// Both the existing painted paths and the new render-only planting use the
// same generated city lots. Never derive a real-world street plan here.
export type ParkLot = { x:number; z:number; a:number; b:number; style:number };
const cx = 450, cz = 100;

export function pocketParks(w:World):ParkLot[]{
 if(w.def.id!=='metro')return [];
 const lots=new Set(w.buildings.filter(b=>(b.type==='apartment'||b.type==='skyscraper')&&b.w>=50)
   .map(b=>Math.floor((b.x-cx)/150)+':'+Math.floor((b.z-cz)/150)));
 const streets=w.roads.filter(r=>r.kind==='street'&&r.width===18&&r.pts.length>=2&&!r.deck);
 const connected=(x:number,z:number)=>streets.some(r=>{
   const [a,b]=r.pts[0],[u,v]=r.pts[r.pts.length-1];
   return Math.abs(x-(u+a)*.5)<=Math.abs(u-a)*.5+1 &&
          Math.abs(z-(v+b)*.5)<=Math.abs(v-b)*.5+1;
 });
 const out:ParkLot[]=[];
 for(let a=-7;a<7;a++)for(let b=-7;b<7;b++){
   const x=cx+(a+.5)*150,z=cz+(b+.5)*150;
   if(lots.has(a+':'+b)||!connected(x-75,z)||!connected(x+75,z)||
      !connected(x,z-75)||!connected(x,z+75))continue;
   out.push({x,z,a,b,style:Math.abs(a*13-b*7)%3});
 }
 return out;
}

/** Local signed distance in metres to the park's actual painted paths. */
export function parkPath(u:number,v:number,style:number){
 const p=Math.abs(u),q=Math.abs(v),edge=Math.max(p,q);
 const loop=Math.abs(Math.sqrt(u*u+v*v)-39)-4;
 const square=Math.abs(edge-42)-4;
 const arms=Math.max(Math.min(p,q)-4,edge-64);
 return style===0?Math.min(loop,Math.max(arms,37-edge)):
        style===1?Math.min(square,arms):Math.min(arms,(p+q-29)*.7071);
}
