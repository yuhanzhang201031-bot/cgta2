// Fictional harbor causeway, mainland ramp only. Visual rails never feed
// the world, highway ribbon, cameras, traffic, navigation or collision.
import * as T from 'three';
import {type Bridge,type World} from '../../shared/world';

export const METRO_RAMP_RAIL='Metro · mainland ramp rail';
type P=readonly [number,number,number];

export function metroRampRail(w:World,b:Bridge):T.BufferGeometry|undefined {
  if(w.def.id!=='metro'||b.x1!==2650||b.z1!==-1500)return;
  const ramp=w.roads.find(r=>!r.deck&&r.kind==='highway'&&r.width===b.width&&
    r.pts.at(-1)?.[0]===b.x1&&r.pts.at(-1)?.[1]===b.z1);
  if(!ramp||ramp.pts.length<2)return;
  const bx=b.x1,bz=b.z1,L=Math.hypot(b.x2-bx,b.z2-bz);
  const dx=(b.x2-bx)/L,dz=(b.z2-bz)/L;
  // Bail out if a future road edit turns the approach at this location.
  const lastRamp=55;
  const start=ramp.pts[0];
  if((bx-start[0])*dx+(bz-start[1])*dz<lastRamp+8||
    ramp.pts.some(([x,z])=>Math.abs((x-bx)*dz-(z-bz)*dx)>.25))return;

  const pos:number[]=[],col:number[]=[];const color=new T.Color();
  const smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp;
  const steps=(a:number,b:number,m:number)=>Array.from({length:m+1},(_,i)=>mix(a,b,i/m));
  const quad=(a:P,b:P,c:P,d:P,tone:number)=>{
    color.setHex(tone);
    // Normal orientation follows the section sweep. Explicit caps.
    for(const p of [a,b,c,a,c,d]){pos.push(...p);col.push(color.r,color.g,color.b);}
  };
  for(const side of [-1,1]){
    const ox=(a:number)=>side*(b.width/2+.6+.85*smooth(a,27,lastRamp));
    const base=(a:number)=>{
      const d=ox(a), x=bx-dx*a+dz*d,z=bz-dz*a-dx*d;
      return mix(b.y1,w.heightAt(x,z)+.018,smooth(a,0,5));
    };
    const terminal=(a:number)=>1-.89*smooth(a,38,lastRamp);
    const world=(a:number,x:number,h:number):P=>{
      const d=ox(a)+side*x;
      return [bx-dx*a+dz*d,base(a)+h,bz-dz*a-dx*d];
    };
    // Corners in the cross section are ordered from the road side to the
    // sea side underneath. Reverse face order for the opposite railing.
    type Cut=(a:number)=>readonly [number,number,number,number]; // bottom/upper widths and elevations
    // These are stops in metres measured from the existing deck joint, not
    // decals. Interpolate on the old quad so no road or rail can move.
    const stops=side<0?[5.25,12.30,20.10]:[4.35,13.60,22.75];
    const streaks=side<0?[3,14,19.8]:[3,8.4,19.8];
    const extra=(set:number[],offsets:number[])=>set.flatMap(s=>offsets.map(d=>s+d));
    const marks=[...extra(stops,[-.09,0,.09]),...extra(streaks,[-.52,0,.43])];
    const lerpPoint=(p:P,q:P,t:number):P=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
    const beam=(ss:number[],cut:Cut,pal:number[],shift=0,cast=false)=>{
      const rows=ss.map(a=>{
        const [lowerW,upperW,y0,y1]=cut(a);
        return [
          world(a,-lowerW/2+shift,y0),world(a,lowerW/2+shift,y0),
          world(a,upperW/2+shift,y1),world(a,-upperW/2+shift,y1),
        ];
      });
      const paint=(a:P,b:P,c:P,d:P,t:number)=>side>0?quad(a,d,c,b,t):quad(a,b,c,d,t);
      for(let i=1;i<rows.length;i++)for(let j=0;j<4;j++){
        const k=(j+1)%4;
        const A=rows[i-1][j],B=rows[i-1][k],C=rows[i][k],D=rows[i][j];
        if(!cast||j===0){paint(A,B,C,D,pal[j]);continue;}
        // Three original pours, hand-spaced per side. Cap milk, a rain-dark
        // toe and oxide runoff below selected uprights read without a texture.
        // The buried underside, hardware and existing light normals stay plain.
        const lo=ss[i-1],hi=ss[i];
        const cuts=[lo,...marks.filter(a=>a>lo&&a<hi).sort((a,b)=>a-b),hi];
        const levels=j===2?[0,1]:[0,.42,1];
        const sample=(a:number,v:number)=>{
          const u=(a-lo)/(hi-lo),p=lerpPoint(lerpPoint(A,D,u),lerpPoint(B,C,u),v);
          const h=j===2?1:j===1?v:1-v;
          let seam=0,run=0;
          for(const t of stops)seam=Math.max(seam,1-smooth(Math.abs(a-t),0,.09));
          for(const t of streaks){
            const offset=(1-h)*.085*side, d=a-t-offset;
            const width=(.28+.27*h)*(d<0?1:.72);
            run=Math.max(run,1-smooth(Math.abs(d),.015,width));
          }
          const repair=smooth(a,stops[0]-.09,stops[0]+.09)*(1-smooth(a,stops[1]-.09,stops[1]+.09));
          const ash=.95+.10*repair,foot=(1-smooth(h,.06,.75))*(j===2?0:1);
          const value=ash*(1-.28*foot)*(1-.40*seam);
          color.setHex(pal[j]);
          const stain=run*(.33+.60*h)*(j===2?.38:1);
          pos.push(...p);
          col.push(color.r*value*(1-.27*stain),color.g*value*(1-.39*stain),color.b*value*(1-.48*stain));
        };
        for(let n=1;n<cuts.length;n++)for(let m=1;m<levels.length;m++){
          const a=cuts[n-1],b=cuts[n],v=levels[m-1],t=levels[m];
          const face=[[a,v],[a,t],[b,t],[b,v]];
          for(const idx of side>0?[0,3,2,0,2,1]:[0,1,2,0,2,3])sample(face[idx][0],face[idx][1]);
        }
      }
      paint(rows[0][3],rows[0][2],rows[0][1],rows[0][0],pal[2]);
      const r=rows.at(-1)!;paint(r[0],r[1],r[2],r[3],pal[2]);
    };
    const concrete=[0x827c71,0xa19b8f,0xb2aea4,0xa49c8e], rail=[0x4b5c64,0x65777e,0xa5b1b0,0x75868b];
    // One near-deck plinth plus a lower, receding shoulder at the far end.
    beam(steps(0,27,14),a=>[.53-.08*smooth(a,0,27),.35,.052-.115*smooth(a,0,5),.32-.18*smooth(a,12,27)],concrete,0,true);
    beam(steps(0,lastRamp,28),a=>[.20,.145,1.065*terminal(a),1.165*terminal(a)],rail);
    beam(steps(0,48,24),a=>[.155,.145,.64*terminal(a),.75*terminal(a)],[0x56686e,0x627778,0x879796,0x61767c],-.035);
    for(const a of [3,8.4,14,19.8,26,32,37,42.3,47.1,51.7]){
      const q=terminal(a);
      beam([a-.082,a+.082],()=>[.145,.105,-.12,1.10*q],[0x556367,0x59676c,0x879393,0x657477]);
      if(a<43){
        beam([a-.145,a+.145],()=>[.11,.11,.765*q,.995*q],[0x484f50,0x4e5c60,0x59666a,0x535e62],-.091);
        beam([a-.104,a+.104],()=>[.026,.026,.817*q,.947*q],[0xd3943b,0xecab4d,0xf1c168,0xf2b14f],-.155);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}
