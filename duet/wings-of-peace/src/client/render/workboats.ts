/** Distinct fictional work vessels. No combat systems or weapon geometry. */
import * as T from 'three';
import { addCivilFinish, hasCivilFinish } from '../ext/e12-other-vessels/workboats';
import { hullForm } from '../../shared/hull';
import type { VehicleDef } from '../../shared/vehicles';
import { hullGeometry, type ShipModel } from './models_naval';
import { block } from './models_bb';
import { MAT, M, Part, box, cylY, tr } from './kit';
import { rod } from './airkit';
import { skinMaterial } from './skins';
import { Brushwork } from './studioBrush';
export function buildWorkboat(def:VehicleDef):ShipModel {
  const hf=hullForm(def), {L,B}=hf;
  const {hull,deck,deckHeight:dy,halfBreadth:hb}=hullGeometry(hf,60,12);
  const {id}=def;
  const survey=id==='sh_lanternreef', polar=id==='sh_borealis';
  const root=new T.Group(), detail=new T.Group(), p=new Part(.07), dp=new Part(.1);
  const steel=MAT.steel(), white=MAT.white(), dark=MAT.dark(), coated=skinMaterial(def,'factory');
  const amber=M('civil-workboat-orange',()=>new T.MeshStandardMaterial({color:0xf39234,roughness:.64,metalness:.19}));
  const shaded=M('civil-workboat-windows',()=>new T.MeshStandardMaterial({color:0x213744,roughness:.23,metalness:.68}));
  const trim=M('civil-workboat-trim',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.2}));
  const at=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  const rect=(g:Part,m:T.Material,x:number,y:number,z:number,w:number,h:number,l:number)=>g.add(m,tr(box(w,h,l),x,y+h/2,z));
  const tube=(g:Part,m:T.Material,a:T.Vector3,b:T.Vector3,r:number)=>g.add(m,rod(a,b,r,6));
  const shape=(m:T.Material,x:number,y:number,z:number,w:number,h:number,l:number,s=.05)=>
    p.add(m,tr(block(w,l,h,.18*Math.min(w,l),.104*Math.min(w,l),s),x,y,z));
  p.add(coated,hull);p.add(MAT.deck(false),deck);
  const bz=polar?.051*L:survey?.128*L:.176*L, by=dy(bz)-.18;
  const bw=B*(polar?.73:.68), bl=L*(polar?.26:survey?.23:.19);
  shape(white,0,by,bz,bw,3.7,bl);
  shape(polar?coated:white,0,by+3.7,bz+2,bw*.83,2.57,bl*.75);
  shape(shaded,0,by+6.25,bz+3.2,bw*.88,1.36,bl*.54,.1);
  shape(white,0,by+7.6,bz+3.2,bw*.96,.43,bl*.56);
  if(polar)shape(white,0,by+8.03,bz+1.2,bw*.6,2,bl*.28);
  for(const side of [-1,1]){
    if(!hasCivilFinish(id))for(let i=0;i<(polar?11:8);i++){
      const zz=bz+(i-3.8)*bl*.105;
      // window panes stand 3 cm proud of the leaning wall at their foot (on the broad Borealis house they sat inside it and flickered)
      rect(dp,shaded,side*(bw*.5-.118),by+1.56,zz,.14,.95,bl*.068);
      rect(dp,steel,side*bw*.497,by+1.43,zz,.17,.11,bl*.078);
    }
    if(!polar)for(let i=0;i<6;i++)rect(dp,white,side*(bw*.423-.12),by+6.36,bz+3.2+(i-2.5)*bl*.079,.23,1.12,.17);
    // Continuous hull boot stripe and upper relief strake conform to actual stations.
    const br=new Brushwork();
    for(let i=0;i<47;i++){
      const z0=(i/47*.968-.485)*L,z1=((i+1)/47*.968-.485)*L;
      for(const [c,h,offset] of [[0x26313c,.44,.52],[0xe0d4a8,.19,-.91]]){
        const lo=(z:number)=>offset>0?offset:dy(z)+offset;
        const point=(z:number,raise:number)=>[side*(hb(z,lo(z)+raise)+.075),lo(z)+raise,z] as const;
        const a=at(...point(z0,0)),b=at(...point(z1,0)),c0=at(...point(z1,h)),d=at(...point(z0,h));
        side>0?br.quad(a,b,c0,d,c):br.quad(b,a,d,c0,c);
      }
    }
    dp.add(trim,br.geometry());
    for(let i=0;i<21;i++){
      const z=(-.46+i*.043)*L, x=side*(hb(z,dy(z))-.27);
      if(Math.abs(x)<1.5)continue;
      tube(dp,steel,at(x,dy(z),z),at(x,dy(z)+1.05,z),.065);
      if(i===20)continue;
      const z2=z+.043*L,x2=side*(hb(z2,dy(z2))-.27);
      if(Math.abs(x2)<1.5)continue;
      for(const h of [.6,1.05])tube(dp,steel,at(x,dy(z)+h,z),at(x2,dy(z2)+h,z2),.044);
    }
  }
  if(polar){
    // Fit separate glazed bays to the same tapered octagon as the bridge.
    // The distant silhouette already contains the plain, dark glazing band.
    const br=new Brushwork(), w=bw*.88, l=bl*.54, h=1.36, base=by+6.25, mid=bz+3.2;
    const front=.18*Math.min(w,l), back=.104*Math.min(w,l);
    const ring=(y:number)=>{
      const x=w/2-.1*y, z=l/2-.1*y;
      return [[-x+front,z],[x-front,z],[x,z-front],[x,-z+back],
        [x-back,-z],[-x+back,-z],[-x,-z+back],[-x,z-front]];
    };
    const foot=ring(0), top=ring(h), counts=[7,1,5,1,5,1,5,1];
    for(const [i,n] of counts.entries()){
      const j=(i+1)%8,dx=foot[j][0]-foot[i][0],dz=foot[j][1]-foot[i][1];
      const span=Math.hypot(dx,dz),nx=-dz/span,nz=dx/span;
      const offset=(depth:number)=>(u:number,y:number)=>{
        const lerp=T.MathUtils.lerp;
        const coord=(k:number)=>lerp(lerp(foot[i][k],foot[j][k],u),lerp(top[i][k],top[j][k],u),y/h);
        return at(coord(0)+nx*depth,base+y,mid+coord(1)+nz*depth);
      };
      const rim=offset(.036), liner=offset(.052), panes=offset(.055), fittings=offset(.071);
      // Pale upper sill and warmer lower trim are continuous around each face.
      br.patch(rim,.007,.13,.993,.248,0x7a8f8d,1,1,0xafbab4);
      br.patch(rim,.007,1.108,.993,1.230,0xd1dad3,1,1,0xa7b4af);
      const margin=.21/span,bay=(1-2*margin)/n,gap=.072/span;
      for(let k=0;k<n;k++){
        const a=margin+k*bay+gap,b=margin+(k+1)*bay-gap;
        const inset=.05/span, left=a+inset,right=b-inset;
        br.patch(rim,a,.231,b,1.116,0xb7c4bf,1,1,0xe0e5dd);
        br.patch(liner,left,.278,right,1.067,0x121e26);
        const glass=[0x3a5666,0x456477,0x365568,0x496779];
        br.patch(panes,left+inset,.319,right-inset,1.026,0x162b35,1,1,glass[(i+k)%4]);
        // Seven individual blade silhouettes; all art is fixed and non-operational.
        if(i===0){
          const u=a+(b-a)*.55, v=u-(b-a)*.28, slope=k===0||k===6?.40:.49;
          br.rule(fittings,u,.344,v,.344+slope,.032,0x182528);
          br.rule(fittings,v,.344+slope-.153,v,.344+slope+.111,.053,0x263136);
          br.badge(fittings,u,.344,.019/span,.027,0x94a3a0,4,1);
        }
      }
    }
    dp.add(trim,br.geometry());
  }
  // Fit each stern silhouette to the vessel's own task.
  const az=-L*(polar?.30:survey?.28:.30), ay=dy(az);
  if(survey){
    // Separate the painted frame, suspended cage and deck workshop in profile.
    const crestZ=az+2, footZ=az-3.2, crestX=.33*B, footX=.38*B;
    for(const side of [-1,1]){
      const sx=side*footX, tx=side*crestX;
      rect(dp,dark,sx,ay-.03,footZ,2.45,.28,2.25);
      rect(dp,amber,sx,ay+.23,footZ,1.66,.34,1.71);
      for(const x of [-.98,.98])for(const z of [-.82,.82]){
        dp.add(steel,tr(cylY(.10,.10,.12,6),sx+x,ay+.29,footZ+z));
      }
      tube(p,amber,at(sx,ay+.53,footZ),at(tx,ay+10.45,crestZ),.54);
      tube(dp,steel,at(sx,ay+.58,footZ+2.1),at(tx,ay+7.4,crestZ-1.47),.20);
      tube(dp,amber,at(side*(crestX-2.04),ay+10.06,crestZ),at(tx,ay+7.91,crestZ-1.26),.22);
      rect(dp,dark,tx,ay+10.43,crestZ,1.25,.21,1.14);
    }
    rect(p,amber,0,ay+10.02,crestZ,B*.75,.76,1.30);
    rect(dp,steel,0,ay+10.76,crestZ,B*.70,.10,.92);
    rect(dp,dark,0,ay+9.12,crestZ,2.56,.93,1.62);
    rect(dp,steel,0,ay+8.91,crestZ,2.00,.21,1.21);
    for(const x of [-.21,.21])tube(dp,steel,at(x,ay+8.91,crestZ),at(x,ay+3.26,crestZ),.066);
    const cageZ=crestZ, cageX=1.15, cageDepth=.85, cageY=ay+1.24, cageTop=ay+2.99;
    rect(dp,dark,0,ay+.70,cageZ,2.63,.52,2.06);
    rect(dp,amber,0,cageY-.09,cageZ,2.49,.22,1.87);
    for(const x of [-cageX,cageX]){
      for(const z of [cageZ-cageDepth,cageZ+cageDepth])
        tube(dp,amber,at(x,cageY,z),at(x,cageTop,z),.106);
      tube(dp,amber,at(x,cageTop,cageZ-cageDepth),at(x,cageTop,cageZ+cageDepth),.106);
      tube(dp,steel,at(x,cageY+.16,cageZ-cageDepth),at(x,cageTop-.18,cageZ+cageDepth),.075);
    }
    for(const z of [cageZ-cageDepth,cageZ+cageDepth]){
      tube(dp,amber,at(-cageX,cageTop,z),at(cageX,cageTop,z),.106);
      tube(dp,steel,at(-cageX,cageY+.40,z),at(cageX,cageY+.40,z),.075);
    }
    rect(dp,white,.12,cageY+.20,cageZ,.87,1.02,.73);
    tube(dp,amber,at(-.42,cageTop,cageZ),at(0,cageTop+.32,cageZ),.103);
    tube(dp,amber,at(.42,cageTop,cageZ),at(0,cageTop+.32,cageZ),.103);
    const reelX=B*.28, reelZ=az+9;
    for(const side of [-1,1]){
      const x=reelX+side*1.15, y=dy(reelZ);
      rect(dp,steel,x,y-.04,reelZ,.44,.26,2.66);
      for(const z of [reelZ-1.02,reelZ+1.02])
        tube(dp,amber,at(x,y+.15,z),at(x,y+1.50,reelZ),.13);
      dp.add(amber,tr(cylY(1.04,1.04,.20,16).rotateZ(Math.PI/2),x,y+1.52,reelZ));
      dp.add(steel,tr(cylY(.33,.33,.29,12).rotateZ(Math.PI/2),x+side*.07,y+1.52,reelZ));
    }
    dp.add(dark,tr(cylY(.84,.84,2.04,16).rotateZ(Math.PI/2),reelX,dy(reelZ)+1.52,reelZ));
    for(let i=0;i<9;i++){
      dp.add(steel,tr(cylY(.848,.848,.054,16).rotateZ(Math.PI/2),reelX+(i-4)*.22,dy(reelZ)+1.52,reelZ));
    }
    const benchZ=az+11, benchX=-B*.27;
    rect(dp,steel,benchX,dy(benchZ)-.08,benchZ,3.25,.24,5.44);
    for(let i=0;i<3;i++){
      const z=benchZ+(i-1)*1.60, y=dy(z);
      rect(dp,i===1?amber:white,benchX,y+.10,z,2.96,.68,1.43);
      rect(dp,dark,benchX,y+.76,z,3.04,.13,1.50);
      for(const x of [-.84,.84])rect(dp,steel,benchX+x,y+.89,z,.21,.055,1.44);
    }
    // Trim follows the actual curved deck, with gaps between walkway marks.
    const marks=new Brushwork();
    const line=(x0:number,x1:number,z0:number,z1:number,color:number)=>{
      marks.quad(at(x0,dy(z0)+.025,z0),at(x0,dy(z1)+.025,z1),at(x1,dy(z1)+.025,z1),at(x1,dy(z0)+.025,z0),color);
    };
    for(const side of [-1,1])for(let i=0;i<9;i++){
      const x=side*B*.21,z=az-10+i*2.2;
      line(x-.086,x+.086,z,z+1.24,0xe5b941);
    }
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.43,z=az-8.55;
      line(x-.19,x+.19,z,z+.29,i%2===0?0xf3c344:0x353e42);
    }
    dp.add(trim,marks.geometry());
  }else if(polar){
    const cargo=new Brushwork();
    for(const side of [-1,1]){
      const x=side*.26*B,z=bz-bl*.53;
      shape(coated,x,by,z,3.85,7.3,5.6);
      shape(dark,x,by+7.26,z,3.96,.62,5.8);
      for(let i=0;i<3;i++){
        const zz=az+(i-1)*6.3;
        rect(p,i===1?amber:coated,x,ay-.17,zz,4.1,2.85,5.5);
        for(let j=0;j<6;j++)rect(dp,dark,x+(j-2.5)*.63,ay+2.67,zz,.13,.055,5.42);
        // Baked close-view freight cladding: folded sides, corner posts and door hardware.
        // The base boxes and the deck arrangement remain identical at distance.
        const warm=i===1, pale=warm?0xcf823c:0x87979e, rail=warm?0xd59d66:0xa8b7bb;
        const shadow=warm?0x85512e:0x415661, recess=warm?0xab6133:0x597078;
        const base=ay-.17;
        for(const face of [-1,1]){
          const wall=(d:number)=>(u:number,v:number)=>at(x+face*(2.05+d+.03),base+v,zz-face*u);
          cargo.patch(wall(.012),-2.59,.16,2.59,2.69,recess,1,1,pale);
          for(let n=0;n<11;n++){
            const u=(n-5)*.444;
            const f0=wall(.019),f1=wall(.066);
            const a=f0(u-.145,.24),b=f1(u-.093,.24),c=f1(u+.086,.24),d=f0(u+.153,.24);
            const e=f0(u-.145,2.61),f=f1(u-.093,2.61),g=f1(u+.086,2.61),h=f0(u+.153,2.61);
            cargo.quad(a,b,f,e,shadow,rail);cargo.quad(b,c,g,f,pale,rail);cargo.quad(c,d,h,g,shadow,pale);
          }
          for(const y of [.19,2.665])cargo.patch(wall(.081),-2.65,y-.045,2.65,y+.045,shadow,1,1,rail);
          for(const u of [-2.61,2.61])cargo.patch(wall(.082),u-.055,.13,u+.055,2.72,pale,1,1,rail);
        }
        const door=(d:number)=>(u:number,v:number)=>at(x-u,base+v,zz-2.75-d-.03);
        cargo.patch(door(.016),-1.99,.13,1.99,2.72,shadow,1,1,rail);
        for(const handed of [-1,1]){
          const u=handed*.98,a=u-.91,b=u+.91;
          cargo.patch(door(.026),a,.28,b,2.58,recess,1,1,pale);
          for(const y of [.44,2.45]){
            cargo.patch(door(.049),a+.09,y-.038,b-.09,y+.038,rail);
            const hinge=handed*1.8;
            cargo.patch(door(.064),hinge-.14,y-.08,hinge+.14,y+.08,shadow,1,1,rail);
          }
          const handle=handed*.46;
          cargo.rule(door(.068),handle,.34,handle,2.54,.075,0x899699);
          cargo.rule(door(.079),handle,.90,handle+handed*.29,.95,.085,0xb5b6a3);
          cargo.patch(door(.043),handed*1.37-.26,1.73,handed*1.37+.26,1.91,0xcec3a0);
          for(let k=0;k<3;k++)cargo.rule(door(.052),handed*1.37-.19,1.77+.048*k,handed*1.37+.15-.045*k,1.77+.048*k,.018,0x54574b);
        }
      }
    }
    dp.add(trim,cargo.geometry());
  }else{
    const width=B*.69;
    // Near-only bow fittings on the existing rescue hull. The collar follows its
    // actual section curves rather than floating as straight rods at the stem.
    const bow=new Brushwork(), mix=T.MathUtils.lerp;
    for(const side of [-1,1]){
      const face=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,col:number,top=col)=>
        side>0?bow.quad(a,b,c,d,col,top):bow.quad(d,c,b,a,top,col);
      const band=[[0,.015],[.13,.24],[.31,.40],[.71,.40],[.88,.26],[1,.015]];
      const shades=[0x263239,0x435158,0x323e46,0x566261,0x717871];
      for(let pad=0;pad<5;pad++){
        const from=(.298+.0335*pad)*L+.10,to=from+.0335*L-.20;
        const point=(u:number,v:number,d:number)=>{
          const z=mix(from,to,u), height=(1-.24*pad/4);
          const y=dy(z)-.35-(1-v)*1.18*height;
          const swell=.56+.44*Math.sin(Math.PI*u);
          return at(side*(hb(z,y)+d*swell*height),y,z);
        };
        for(let rib=0;rib<band.length-1;rib++){
          const [v0,d0]=band[rib],[v1,d1]=band[rib+1];
          for(let j=0;j<4;j++){
            const u=j/4,w=(j+1)/4;
            face(point(u,v0,d0),point(u,v1,d1),point(w,v1,d1),point(w,v0,d0),shades[rib]);
          }
          for(const u of [0,1]){
            const a=point(u,v0,.005),b=point(u,v1,.005),c=point(u,v1,d1),d=point(u,v0,d0);
            if(u===0)face(a,b,c,d,0x283238);else face(d,c,b,a,0x283238);
          }
        }
      }
    }
    // Low six-light deckhouse, with a solid coaming and a shallow pitched cap.
    // Gasket, glazing and highlights are baked into the existing trim batch.
    const zmid=.345*L, sw=1.84, end=2.91;
    const pt=(x:number,z:number,up=0)=>at(x,dy(zmid+z)+.78-.30*Math.abs(x)/sw+up,zmid+z);
    const surface=(x0:number,z0:number,x1:number,z1:number,up:number,c:number,cc=c)=>
      bow.quad(pt(x0,z0,up),pt(x0,z1,up),pt(x1,z1,up),pt(x1,z0,up),c,cc);
    for(const sign of [-1,1]){
      const x=sign*sw;
      const a=pt(x,-end,-.51),b=pt(x,-end),c=pt(x,end),d=pt(x,end,-.51);
      if(sign>0)bow.quad(a,b,c,d,0xb3afa3,0xa59d8f);else bow.quad(d,c,b,a,0xa59d8f,0xb3afa3);
      for(const z of [-end,end]){
        const xa=Math.min(x,0),xb=Math.max(x,0),floor=(xx:number)=>at(xx,dy(zmid+z)-.025,zmid+z);
        const a=floor(xa),b=floor(xb),c=pt(xb,z),d=pt(xa,z);
        if(z>0)bow.quad(a,b,c,d,0xaca79b,0xd7c9a9);else bow.quad(d,c,b,a,0xd7c9a9,0xaca79b);
      }
      surface(Math.min(0,x),-end,Math.max(0,x),end,.005,0xcdc5ad,0xebdbb7);
      const min=sign<0?-sw+.13:.12,max=sign<0?-.12:sw-.13;
      for(let n=0;n<3;n++){
        const f=-end+.14+n*1.87,t=f+1.78;
        surface(min,f,max,t,.021,0x364349);
        surface(min+.092,f+.09,max-.092,t-.09,.038,0x324f5b,0x709399);
        surface(min+.105,t-.20,max-.11,t-.11,.043,0x90acaa,0xb3c9bd);
      }
    }
    dp.add(trim,bow.geometry());
    // The rescue deck was an empty marked rectangle. Nest a small enclosed
    // boarding tender between the davits; this is fixed, decorative geometry.
    const tenderZ=az+1.2, tenderY=ay+.37, half=width*.19;
    const stations=[[-3.55,.86],[-2.74,1], [.35,1],[2.06,.88],[3.32,.35],[3.68,.11]];
    const tubeRadius=.26, floorY=tenderY+.24;
    for(let i=1;i<stations.length;i++){
      const [a,wa]=stations[i-1],[b,wb]=stations[i];
      for(const side of [-1,1]){
        const outerA=side*wa*half, outerB=side*wb*half;
        tube(dp,dark,at(outerA,floorY,tenderZ+a),at(outerB,floorY,tenderZ+b),tubeRadius);
        tube(dp,amber,at(outerA,floorY+.19,tenderZ+a),at(outerB,floorY+.19,tenderZ+b),.115);
      }
    }
    rect(dp,dark,0,floorY-.11,tenderZ-.36,half*1.58,.12,6.05);
    for(const [z,f] of [stations[0],stations.at(-1)!]){
      tube(dp,dark,at(-f*half-.02,floorY,tenderZ+z),at(f*half+.02,floorY,tenderZ+z),tubeRadius);
    }
    for(const z of [-1.90,.68]){
      rect(dp,steel,0,ay+.095,tenderZ+z,half*2.52,.20,.50);
      rect(dp,white,0,floorY,tenderZ+z,half*1.48,.22,.47);
    }
    // Small console and screen break up the open cockpit.
    rect(dp,white,.30,floorY,tenderZ+1.57,.66,.56,.74);
    rect(dp,shaded,.30,floorY+.53,tenderZ+1.75,.61,.33,.095);
    rect(p,dark,0,ay-.18,az,width,.28,L*.22);
    for(let i=0;i<6;i++)rect(dp,amber,0,ay+.105,az-5+i*1.8,width*.58,.029,.16);
    for(const s of [-1,1]){
      tube(p,amber,at(s*width*.47,ay,az-4),at(s*width*.48,ay+5.4,az+1.6),.27);
      tube(p,amber,at(s*width*.48,ay+5.4,az+1.6),at(s*width*.32,ay+5.4,az+3.9),.24);
      tube(dp,steel,at(s*width*.32,ay+5.4,az+3.9),at(s*width*.32,ay+1.1,az+3.9),.038);
    }
  }
  const mast=by+(polar?9.8:8.1);
  tube(p,white,at(0,mast,bz+3),at(0,mast+5.2,bz+2),.21);
  tube(dp,steel,at(-2.4,mast+3.1,bz+2.5),at(2.4,mast+3.1,bz+2.5),.088);
  p.add(MAT.glow(),tr(cylY(.14,.14,.22,10),0,mast+5.27,bz+2));
  addCivilFinish({id,L,B,dy,hb,p,dp,trim,by,bz,bw,bl});
  p.build(root);detail.userData.role='lod';dp.build(detail);root.add(detail);
  const bridge=new T.Object3D();bridge.position.set(0,by+7.19,bz+3.5+bl*.22);root.add(bridge);
  return {root,bridge,mounts:[],radars:[]};
}
