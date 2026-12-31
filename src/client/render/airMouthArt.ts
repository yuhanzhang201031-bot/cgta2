/**
 * The front of each cheek is an opaque graphic, not an opening into any
 * machinery. The same silhouette goes to the game, the hangar and distant
 * actors. All curves are drawn in an arbitrary flat [-1,1] artist's square.
 * Only the old paint attachment points determine the size of that square.
 */
import type {Ctx} from './models_air';
import type {Station} from './airkit';
import type {Part} from './kit';
import {Brushwork,dot,type Spot} from './studioBrush';

type Outline = [number,number][];
type Portrait = {
  cut:Outline;
  // Offsets, shear and stretch in *brush* units. No physical dimensions.
  x?:number; y?:number; lift?:number; lean?:number; skew?:number;
  w?:number; h?:number; ink?:number; glint?:number;
};
const cuts:Record<string,Portrait>={
  // Historic chapters use their own closed graphic outlines, never the F-16 fallback.
  meteorf8:{cut:Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),-Math.sin(i*Math.PI/12)]),
    glint:0xe5eaef,ink:0x657787},
  mirage3c:{cut:[[-.59,.97],[-.06,1],[.40,.89],[.72,.65],[.936,.362],[1,.029],
    [.94,-.343],[.74,-.631],[.44,-.877],[.079,-.99],[-.531,-.941],[-.238,-.59],[.047,-.208],[.099,.025],[-.063,.379]],
    glint:0xe86853,ink:0x9c3c39,lift:.152,skew:.119},
  f22:{ cut:[[-.505,.88],[1.026,1.025],[1.018,.91],[.32,-.77],[.195,-.903],[-1.03,-.991],[-1.06,-.911]],
    x:.045,y:-.21,lift:1.25,lean:.736,skew:-.15,w:1.22,h:.812,glint:0xbfc8d0 },
  f35:{ cut:[[-.78,1.01],[.99,.59],[.94,.38],[.46,-.77],[.21,-.93],[-.96,-.82],[-.64,-.29],[-.44,.16],[-.51,.58]],
    x:.47,y:-.58,lift:.94,lean:-.23,skew:.71,w:1.02,h:.93,ink:0x494f52,glint:0x8c949e },
  j20:{ cut:[[-.76,.99],[1.03,.68],[.97,.44],[.26,-.89],[.17,-.95],[-.98,-.94],[-.73,-.14],[-.58,.46]],
    x:.07,y:-.12,lift:1.11,lean:-.37,skew:.45,w:1.19,h:.99,glint:0x84969f },
  carrier35:{ cut:[[-.81,.89],[.94,.74],[.95,.29],[.60,-.73],[.34,-.96],[-.93,-.96],[-.66,-.13],[-.53,.43]],
    x:.09,y:-.17,lift:1.28,lean:.04,skew:.75,w:1.06,h:.94,glint:0xbfcad3 },
  su35:{ cut:[[-1,.90],[.83,.99],[1,.87],[.93,-.84],[.76,-.97],[-.72,-.98],[-.94,-.93]],
    y:-.10,lift:.51,lean:.79,skew:.04,w:1.05,h:.97,glint:0x99a6b6,ink:0x4a6273 },
  // Distinct profiles for the other aircraft in the roster.
  f16:{ cut:[[-1,.34],[-.9,.64],[-.54,.84],[0,.89],[.54,.84],[.9,.64],[1,.34],[.97,-.02],[.77,-.52],[.48,-.84],[0,-1],[-.48,-.84],[-.77,-.52],[-.97,-.02]],
    y:-.1,lift:.63,lean:.49,w:1.16,h:1.16 },
  j10c:{ cut:[[-1,.66],[-.84,.95],[-.49,.89],[0,.70],[.49,.89],[.84,.95],[1,.66],[.88,-.50],[.7,-.82],[0,-.99],[-.7,-.82],[-.88,-.5]],
    y:-.17,lift:.74,lean:.5,w:1.06 },
  typhoon:{ cut:[[-1,.68],[-.80,.99],[0,.83],[.80,.99],[1,.68],[.76,-1],[0,-.88],[-.76,-1]],
    y:-.16,lift:.71,lean:-.47,w:1.16,h:1.25 },
  f18:{ cut:[[-1,.7],[.25,.99],[.98,.20],[.57,-.84],[.32,-1],[-.94,-.69]],
    x:.22,y:-.12,lift:.92,lean:.26,skew:.43,w:1.16,h:1.18 },
  f14:{ cut:[[-.95,.86],[.91,1],[1,.8],[.77,-.9],[.58,-1],[-1,-.90]],
    x:.12,y:-.26,lift:.48,lean:.78,skew:.04,w:1.02,h:.89 },
  f15:{ cut:[[-.97,.89],[.96,1],[1,.86],[.95,-.88],[.85,-1],[-1,-.94]],
    x:.09,y:-.09,lift:.71,lean:.76,skew:.22,w:.97,h:.93 },
  gripen:{ cut:[[-.96,.84],[-.77,.97],[.50,.97],[.78,.83],[.94,.61],[.99,-.43],[.90,-.82],[.70,-.91],[-.72,-.95],[-.91,-.75]],
    x:.28,y:-.18,lift:.59,lean:.14,skew:.15,w:.93,h:1.12 },
  rafale:{ cut:[[-.81,.36],[-.47,.70],[.26,.96],[.73,1],[.97,.82],[1,.46],[.86,-.07],[.52,-.54],[.08,-.83],[-.40,-.98],[-.82,-.93],[-.94,-.55],[-.92,-.04]],
    x:.27,y:-.10,lift:.74,lean:-.14,skew:.32,w:1.21,h:1.08 },
  m2000:{ cut:[[-.86,1],[-.21,.99],[.29,.90],[.68,.71],[.93,.42],[1,.09],[.94,-.25],[.79,-.57],[.48,-.80],[.17,-.92],[-.34,-1],[-.85,-1],[-.38,.02]],
    x:.25,lift:.44,skew:.18,w:1.14 },
  f4e:{ cut:[[-.84,.95],[.1,.98],[.51,.85],[.76,.57],[.97,.12],[1,-.38],[.81,-.82],[.57,-.97],[-.81,-.93]],
    x:.14,y:-.06,lift:.53,lean:.03,skew:.31,w:.93,h:1.05 },
  su57:{ cut:[[-.98,.84],[.93,.99],[1,.77],[.69,-.83],[.56,-1],[-.81,-.95],[-.91,-.80]],
    x:.09,y:-.08,lift:.82,lean:.51,skew:.13,w:1.13,h:.94 },
  su34:{ cut:[[-.97,.93],[.84,.97],[.97,.86],[1,-.63],[.86,-.88],[.46,-.98],[-.48,-.92],[-.77,-.78]],
    y:-.18,lift:.55,lean:.65,skew:.05,w:1.11 },
  j16:{ cut:[[-1,.95],[.88,.99],[.99,.88],[.88,-.8],[.72,-.94],[-.86,-.99],[-.96,-.85]],
    y:-.14,lift:.59,lean:.73,skew:.04,w:1.1 },
  mig31:{ cut:[[-.98,.96],[.94,1],[.98,.83],[.90,-.85],[.74,-1],[-.88,-.96]],
    x:.09,lift:.51,lean:.63,skew:.13,w:1.01,h:.91 },
};

export function paintCheek(c:Ctx,kind:string,s:Station[],side:number,hi:Part,lo:Part){
  const art=cuts[kind]??cuts.f16;
  const a=s[0], sign=side||1;
  const at=(u:number,v:number,t=0)=>{
    const x=(a.x??0)+sign*a.w*((art.x??0)+u*(art.w??1));
    const y=(a.y??0)+a.w*(art.y??0)+(v>0?a.t:a.b)*v*(art.h??1);
    const z=c.zN-c.Lb*a.f+a.w*((art.lift??0)+v*(art.lean??0)-u*(art.skew??0)+t);
    return dot(x,y,z);
  };
  // Artwork centre for the gallery only. It stays fixed as you rotate.
  if(side>=0){
    const f=at(0,0);
    c.root.userData.cheekFocus={z:f.z,y:f.y};
  }
  // A small chamfer around each turn in the existing graphic. Keep all
  // endpoints on the same skin so that neither cheek detaches on a roll.
  const bevel:Outline=[];
  for (let i=0;i<art.cut.length;i++){
    const [x,y]=art.cut[i];
    for(const o of [-1,1]){
      const [u,v]=art.cut[(i+o+art.cut.length)%art.cut.length];
      const d=kind==='su35'||kind==='f22'?.063:kind==='f35'?.114:.089;
      const t=Math.min(.29,d/Math.max(.001,Math.hypot(x-u,y-v)));
      bevel.push([x+(u-x)*t,y+(v-y)*t]);
    }
  }
  const paint=(p:Part,close:boolean)=>{
    const skin=new Brushwork(),face=new Brushwork();
    const cut=close?bevel:art.cut;
    const ring=(r:number,t:number)=>cut.map(([u,v])=>at(u*r,v*r,t));
    const ink=art.ink??0x525f6a,glint=art.glint??0xadb8c3;
    const rim=ring(1,0),outline=ring(.95,.025);
    const raptor=kind==='f22';
    const shadow=(raptor?.68:kind==='f35'?.87:.85);
    const shade=ring(shadow,raptor?-.465:-.09),soft=ring(raptor?.395:.55,raptor?-.55:-.12);
    const centre=at(.015,.06,raptor?-.56:-.12);
    const bevelLip=ring(.977,.023);
    const edgeTint=ring(.925,.009);
    const fade=ring(shadow*.89,raptor?-.506:-.105);
    const artPath=(r:Station,f:number)=>cut.map(([u,v])=>{
      // Ease the angular highlights back into the existing fuselage paint.
      const q=Math.hypot(u,v), k=1-f+f/Math.max(q,.5);
      return dot((r.x??0)+sign*u*r.w*k,(r.y??0)+v*(v>0?r.t:r.b)*k,c.zN-c.Lb*r.f);
    });
    // Pin the rim to a broad, bevelled cheek. The upper fold joins the
    // shoulder instead of reading as the top of a detached black sticker.
    const edge=artPath(s[1],raptor?.13:.55);
    const end=artPath(s[s.length-1],1);
    const patches:Spot[][]=close?[rim,rim.map((q,i)=>q.clone().lerp(edge[i],.054)),
        rim.map((q,i)=>q.clone().lerp(edge[i],.079)),edge,...s.slice(2).map(r=>artPath(r,.88))]
      :[rim,edge,end];
    if(raptor){
      // In the near mesh every outline corner is split into a pair
      // of bevel points. In the far mesh it is a single point.
      const a=rim[close?1:0],b=rim[close?2:1];
      const c0=at(-1.81,.922,2.1),c1=at(-1.01,1.36,.25);
      const c2=at(-.51,1.474,-.94),c3=at(.655,1.145,-2.093);
      const c4=at(.943,1.01,-2.665);
      const inner=at(-1.7,.57,.939);
      const tri=(q:Spot,r:Spot,t:Spot,one:number,two:number,three:number)=>{
        const normal=r.clone().sub(q).cross(t.clone().sub(q));
        if(normal.y<0)skin.tri(r,q,t,two,one,three);
        else skin.tri(q,r,t,one,two,three);
      };
      tri(c0,a,c1,0xffffff,0xf3f4f6,0xffffff);
      tri(c1,a,c2,0xffffff,0xf3f4f6,0xe7ebef);
      tri(c2,a,b,0xe7ebef,0xf8f9fa,0xe6eaef);
      tri(c2,b,c3,0xe7ebef,0xe6eaef,0xdfe6ea);
      tri(c3,b,c4,0xdfe6ea,0xe6eaef,0xd7dde3);
      tri(c2,c3,edge[0],0xe7ebef,0xe4eaf1,0xe2e7ec);
      tri(c4,c3,edge[0],0xd7dde3,0xe4eaf1,0xe2e7ec);
      const outside=edge[close?2:1];
      tri(c4,outside,edge[0],0xd7dde3,0xe4eaf1,0xe2e7ec);
      tri(c4,b,outside,0xdbdee4,0xe6eaef,0xe7ebef);
      if(close){
        // Folded fascia, continuous with the brow and wing-root paint.
        face.quad(c0,inner,a.clone().lerp(rim[0],.9),a,0x727f8c,0x617182);
        const fold=(u:number,v:number)=>c0.clone().lerp(a,u).lerp(c1,v).add(dot(0,.003,0));
        face.patch(fold,.26,.054,.985,.142,0xadb9c4,1,1,0xb6c1cb);
        const line=(u:number,v:number)=>a.clone().lerp(b,u).lerp(c2,v).add(dot(0,.003,0));
        face.patch(line,.025,.012,.987,.086,0xc2ccd6,1,1,0x8b9aae);
        face.patch(line,.083,.095,.91,.109,0x677786);
        face.patch(line,.29,.13,.53,.158,0x8c9bab);
        face.edge(line,[[.08,.194],[.19,.42],[.85,.42],[.875,.194]],.012,0x617384,2);
        face.patch(line,.14,.27,.158,.311,0x697984);
        face.patch(line,.839,.27,.857,.311,0x697984);
        // One broken metallic outline on the lower cheek reads at grazing
        // angles. Conform the artwork to the two triangles in this panel
        // (not a planar quad); the stock fuselage paint is not flat.
        const panel=(u:number,v:number)=>{
          const high=patches[2][5],low=patches[2][6],aft=edge[5],rear=edge[6];
          const v0 = side>0?high:low,v1=side>0?low:high;
          const v2 = side>0?rear:aft,v3=side>0?aft:rear;
          const f = side>0?v:1-v;
          const q = f>u?v0.clone().multiplyScalar(1-f).addScaledVector(v1,f-u).addScaledVector(v2,u)
            :v0.clone().multiplyScalar(1-u).addScaledVector(v2,f).addScaledVector(v3,u-f);
          q.x+=sign*.004; return q;
        };
        face.edge(panel,[[.07,.105],[.42,.105],[.45,.29],[.745,.29],[.81,.744],[.75,.813],[.45,.813],[.4,.665],[.07,.665],[.07,.105]],.008,0x323e4a,3);
        face.edge(panel,[[.079,.692],[.398,.692],[.451,.84],[.725,.84]],.006,0x85909a,2);
        face.patch(panel,.144,.316,.285,.362,0xa3a899,3,1);
        face.patch(panel,.323,.316,.341,.362,0xa3a899);
        for(let j=0;j<4;j++)face.patch(panel,.142,.385+.033*j,.182+.021*j,.399+.033*j,0x384758);
        face.patch(panel,.55,.344,.61,.368,0x999d9f);
        face.patch(panel,.515,.398,.641,.414,0x3c4654);
        for(let i=0;i<5;i++)face.patch(panel,.475+.059*i,.752,.481+.059*i,.77,0x6e747c);
      }
    }
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      const v=(cut[i][1]+cut[j][1])*.5;
      const u=(cut[i][0]+cut[j][0])*.5;
      const lit=v>.32?glint:v<-.62?0x66727c:0x8795a2;
      const reverse=sign<0;
      const link=(brush:Brushwork,A:Spot[],B:Spot[],c1:number,c2:number)=>{
        if(reverse)brush.quad(A[j],A[i],B[i],B[j],c1,c2);
        else brush.quad(A[i],A[j],B[j],B[i],c1,c2);
      };
      for(let k=1;k<patches.length;k++){
        const tone=k===2&&close?0x757b82:k===1?0xf5f6f9:k===3?0xdfe3e8:0xf7f9fb;
        link(skin,patches[k-1],patches[k],tone,k===2&&close?0x818992:0xffffff);
      }
      if(side&&u<-.36&&v<.93&&v>-.91&&c.art&&kind!=='su35'){
        // Continue the main paint into the inner rim rather than leaving
        // the shadow looking like a freestanding square on the side.
        const seam=(k:number)=>{
          const [,v]=cut[k];
          return at(-1.95+.2*v,v*.78,.21+.38*(1-v*v));
        };
        const p=seam(i),q=seam(j),a=rim[i],b=rim[j];
        const t=v>.26?0xfffeff:0xd0d6df;
        if(reverse)skin.quad(a,b,q,p,t,0xf6f9ff);else skin.quad(b,a,p,q,t,0xf6f9ff);
      }
      // Double lip: a cold highlight on the bevel, an occluded inner return
      // and a soft painted recess. No internal model or texture.
      if(close){
        if(raptor){
          // Closed relief, not a physical opening. The reflected sky lies
          // mostly along the bottom and the inboard edge, not all four
          // sides. Keep this opaque at every angle including underneath.
          const sill=v<-.70,inside=u<-.55;
          const highlight=sill?0xa9b3bd:inside?0x8b96a3:0x9ba9b5;
          const edgeLit=sill?0x758496:inside?0x6c8192:0x313c47;
          link(face,bevelLip,rim,lit,highlight);
          link(face,outline,bevelLip,edgeLit,lit);
          link(face,edgeTint,outline,edgeLit,highlight);
          link(face,shade,edgeTint,sill?0x303846:inside?0x2b313d:0x10161c,edgeLit);
          link(face,fade,shade,v>.1?0x0d1014:0x10161d,v>.1?0x0a111a:0x1a232d);
          link(face,soft,fade,0x0b0e12,v>.1?0x080b0e:0x141c22);
          face.tri(soft[reverse?i:j],soft[reverse?j:i],centre,0x0a0f15,0x0a0f15,0x050708);
          continue;
        }
        link(face,bevelLip,rim,glint,lit);
        link(face,outline,bevelLip,v<-.3?0x99a8b4:0x303b47,i%2?0xb9c2ce:glint);
        link(face,edgeTint,outline,ink,0x556170);
        link(face,shade,edgeTint,v>.19?0x10161e:0x34414b,v>.19?0x1c2530:ink);
        link(face,fade,shade,0x0e151e,v>.16?0x171e26:0x303b46);
        link(face,soft,fade,0x0a1016,v>.16?0x0d141b:0x17232c);
        face.tri(soft[reverse?i:j],soft[reverse?j:i],centre,0x0c1217,0x0c1217,0x05080a);
      }else{
        link(skin,shade,rim,0x52606e,0xf6f8fb);
        skin.tri(shade[reverse?i:j],shade[reverse?j:i],centre,0x303742,0x303742,0x181b1f);
      }
    }
    if(kind==='typhoon'){
      (close?face:skin).quad(at(-.047,.81,.032),at(-.047,-.87,.032),at(.047,-.87,.032),at(.047,.81,.032),ink,glint);
    }
    p.add(c.paint,skin.geometry());
    if(close)face.bake(p);
  };
  paint(hi,true);paint(lo,false);
}
