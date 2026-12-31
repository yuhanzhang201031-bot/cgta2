/** Visual-only trim kit, attached to the existing body and rotating group.
 * No gameplay values, mount positions, interaction volumes or motion controls. */
import * as T from 'three';
import type {TankGeo} from '../../shared/tankgeo';
import { Part, MAT, M, box, tr, prism, cylX, cylZ } from './kit';
import { dot, Brushwork, type Brush } from './studioBrush';

type Kit={id:string;colour:number;cloth:number;stripe:number;shape:'box'|'rake'|'slat'|'soft'|'low'|'wrap';load:number};
const kit=(id:string,shape:Kit['shape'],colour:number,cloth:number,stripe:number,load=1):Kit=>({id,shape,colour,cloth,stripe,load});
const study:Record<string,Kit>={
  m1a2:kit('12','box',0xb8a57a,0x938260,0xe7d6aa,3),
  leo2a7:kit('27','rake',0x535b46,0x737451,0xd9dace,2),
  strv122:kit('22','rake',0x515e4a,0x414637,0xd2ab51,1),
  chally2:kit('02','box',0x726d52,0x888267,0xd5c3a9,2),
  leclerc:kit('48','slat',0x686f4d,0x806a4d,0xbacebe,1),
  ariete:kit('41','rake',0x5d634f,0x606344,0xeacf7c,2),
  t90m:kit('90','soft',0x596047,0x53523e,0xe3e2ce,3),
  t80bvm:kit('80','soft',0x5f6747,0x68674f,0xe5dfb7,1),
  t72b3:kit('72','soft',0x595b43,0x6b684f,0xc1c0b1,2),
  type99a:kit('99','slat',0x686e4e,0x59583e,0xddd7bd,2),
  type96b:kit('96','soft',0x5f684b,0x71684a,0xd9c195,2),
  type10:kit('10','low',0x605c45,0x655b42,0xd6c6a2,1),
  type90:kit('07','low',0x5f6348,0x656550,0xe0d0b7,2),
  k2:kit('32','low',0x575847,0x807658,0xe4d7aa,2),
  merkava4:kit('04','wrap',0x96815d,0x817354,0xe4d6a8,2)
};

const coal=0x292c2c,soft=0x45423b,edge=0x7a7b72,metal=0x9b9a8a,buckle=0x35382d;
export const hubMetal=()=>M('painted-wheel-hardware',()=>{
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.48});
  mat.userData.shipWear=true; // same wear pass as other neutral hardware
  return mat;
});

/** Uneven dry highlights on each of the existing track links. No extra instances. */
export function wornEdges(geo:T.BufferGeometry){
  const {position:p,normal:n,color:c}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const side=Math.abs(p.getX(i)),face=Math.abs(n.getX(i));
    const shine=face>.8&&side>.20 ? (p.getY(i)<0?1:.51):side>.26?.26:0;
    const dust=p.getY(i)<0?.013:.003;
    c.setXYZ(i,c.getX(i)+shine*.091+dust,c.getY(i)+shine*.079+dust*.81,c.getZ(i)+shine*.065+dust*.53);
  }
}

/** Small moving wheel accents folded into the same material as the rim. */
export function hubPaint(part:Part,o:number,r:number,pattern:string) {
  const p=new Brushwork(),n=pattern==='ribbed'?8:pattern==='rubber'?10:6;
  const pt=(t:number,d:number,x:number)=>dot(x,Math.cos(t)*d*r,Math.sin(t)*d*r);
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;
    for(let j=0;j<3;j++){
      const t=a+(b-a)*j/3,u=a+(b-a)*(j+1)/3;
      p.quad(pt(t,.81,o+.004),pt(u,.81,o+.004),pt(u,.866,o+.004),pt(t,.866,o+.004),i%3===0?0x796f60:0x565247,0x948a77);
    }
    if(pattern==='holes'||pattern==='spoked'||pattern==='rubber'){
      const t=a+(pattern==='holes'?.5:0),d=pattern==='rubber'?.069:.13;
      const centre=pt(t,.557,o-.019);
      for(let j=0;j<8;j++){
        const off=(k:number)=>dot(0,Math.cos(k*Math.PI/4)*d*r,Math.sin(k*Math.PI/4)*d*r).add(centre);
        p.tri(centre,off(j),off(j+1),0x222420,0x363a33,0x2c2f2c);
      }
    }
  }
  // Additive accents ride the original wheel's animation; one mesh per material.
  part.add(hubMetal(),p.geometry());
}

function gusset(b:Brushwork,at:Brush,t:number,shape:Kit['shape']){
  const notch=shape==='rake'?.155:shape==='wrap'?.05:.09,cc=shape==='low'?.16:.09;
  const outline:[number,number][]=[[.073,.785],[.073,.25],[notch,.14],[.875,.14],[.934,.24],[.934,.785]];
  b.edge(at,outline,.013,t);
  b.edge(at,[[.104,.766],[.104,.274],[notch+.031,.174],[.85,.174]],.009,edge);
  b.patch(at,.035,.82,.965,.852,coal);
  b.patch(at,.16,.784,.293,.875,t);
  b.patch(at,.713,.784,.846,.875,t);
  b.patch(at,.183,.797,.267,.815,metal);
  b.patch(at,.736,.797,.82,.815,metal);
  if(shape==='slat'||shape==='wrap'){
    for(let j=0;j<3;j++){
      const x=.216+j*.232;
      b.patch(at,x,.226,x+.019,.709,t);
      b.patch(at,x+.019,.226,x+.033,.709,edge);
    }
  }else if(shape==='box'){
    b.patch(at,.395,.655,.64,.714,t);
    b.patch(at,.423,.66,.616,.68,coal);
  }else if(shape==='low'||shape==='rake'){
    b.edge(at,[[.178,.252],[.178+cc,.66],[.73,.66],[.837,.252]],.014,t);
    b.patch(at,.24,.32,.277,.38,metal);
    b.patch(at,.753,.32,.79,.38,metal);
  }
}

/** Flaked lower paint and a couple of raised hand slots. The mottling is
 * stable for a given panel, different on the other side, and baked once
 * into the existing trim group. No animation, texture or new material. */
function lowerSkirt(b:Brushwork,at:(d:number)=>Brush,side:number,index:number,sandy:boolean,base:number){
  let seed=(index+1)*1337+(sandy?451:12)+(side>0?367:0);
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>12)/1048576;
  const tint=sandy?0x948465:0x575746, stain=sandy?0x6b5c46:0x403f32;
  const ash=sandy?0xb6a886:0x807b67;
  const under=at(.007),top=at(.009);
  let last=.052+next()*.052;
  for(let j=0;j<9;j++){
    const u=.142+j*.0795,v=u+.0795;
    const rise=.047+next()*.05+(j===index%5+2?.05:0);
    const kick=next()*.012;
    b.quad(under(u,base),under(v,base),under(v,base+rise),under(u,base+last),stain,tint);
    b.tri(top(u,base+.008),top(v,base+.008),top(u+kick,base+last*.65),0x483e33,stain,tint);
    b.tri(top(u+.019,base+last),top(u+.046,base+rise),top(u+.016+kick,base+last+.012+.037*next()),tint,tint,ash);
    last=rise;
  }
  const face=at(.01);
  for(let j=0;j<9;j++){
    const u=.163+next()*.654,v=base+.087+.107*next(),r=.004+.009*next();
    b.tri(face(u,v),face(u+r*1.7,v+r),face(u-r*side,v+r*3.4),stain,tint,tint);
  }
  // Surface wear near corners, but leave the painted numbers clear.
  for(const right of [false,true]){
    const f=right?.79:.146;
    const low=.478+next()*.097;
    b.rule(face,f,low,f+.047,low+.035,.009,ash);
    b.rule(face,f+.023,low+.051,f+.06,low+.058,.006,soft);
    const x=right?.73:.22;
    const near=at(.016),cap=at(.036),baseFace=at(.003);
    const y=sandy?.719:.704,dx=.047;
    b.quad(near(x-dx,y-.051),near(x+dx,y-.051),near(x+dx,y+.025),near(x-dx,y+.025),coal,tint);
    b.quad(near(x-dx,y),near(x+dx,y),cap(x+dx,y+.025),cap(x-dx,y+.025),buckle,ash);
    b.quad(cap(x-dx,y+.025),cap(x+dx,y+.025),near(x+dx,y+.039),near(x-dx,y+.039),metal,soft);
    for(const u of [x-dx,x+dx]){
      b.quad(baseFace(u,y-.058),near(u,y-.051),cap(u,y+.025),baseFace(u,y+.039),coal,soft);
    }
    b.quad(baseFace(x-dx,y-.058),baseFace(x+dx,y-.058),near(x+dx,y-.051),near(x-dx,y-.051),buckle,soft);
    b.quad(near(x-dx,y+.039),near(x+dx,y+.039),baseFace(x+dx,y+.036),baseFace(x-dx,y+.036),metal,soft);
    const clasp:Brush=(u,v)=>near(u,y).lerp(cap(u,y+.025),v).add(dot(side*.002,0,0));
    b.patch(clasp,x-.014,.09,x+.014,.91,0x4b483c);
  }
}

export function hullTrim(g:TankGeo,key:string,near:Part,camo:T.Material,gear:{tx:number;trackTop:number}){
  const k=study[key];if(!k)return;
  const {L,W}=g,rubber=g.skirt==='rubber';
  const bot=g.skirtBot,top=rubber?gear.trackTop+.06:g.deck-.03;
  const sl=L-(rubber?1.1:.55),start=-sl/2-(rubber?.1:.12);
  const n=rubber?8:6,len=sl/n,b=new Brushwork();
  for(const side of [-1,1]){
    const x=side*W*.5;
    for(let i=0;i<n;i++){
      const z=start+i*len;
      const drop=(zz:number)=>Math.max(0,zz-(L*.5-g.upper))/g.upper*(g.deck-Math.max(g.nose,g.skirtBot+.25));
      const height=top-bot-(rubber?0:drop(z+len));
      const zdir=(u:number)=>z+len*(side===1?1-u:u);
      const at=(d:number):Brush=>(u,v)=>dot(x+d*side,bot+height*v,zdir(u));
      const face=at(.008);
      if(rubber){
        // A slight outward flick at the hem and separate dusty fabric flaps.
        const flap:Brush=(u,v)=>dot(x+side*((1-v)*.063-.002),bot+v*height*.692-(i%3===1?.031:0),zdir(.025+.95*u));
        const dark=i%3===0?0x323231:i%3===1?0x393731:0x2e302e;
        b.patch(flap,.006,.03,.989,.983,0x5b5140,1,1,dark);
        b.patch(flap,.008,.038,.046,.982,0x655d4e,1,1,coal);
        b.patch(flap,.96,.03,.988,.979,0x201f1a,1,1,coal);
        b.patch(at(.016),.036,.77,.959,.812,k.colour);
        b.patch(at(.019),.16,.765,.268,.949,soft);
        b.patch(at(.019),.72,.765,.828,.949,soft);
      }else if(i<n-1){
        // Step and bevel the outside edge to stop skirts reading as a single wall.
        const sloped=k.shape==='rake'||k.shape==='low';
        const rise=(sloped&&i%2===1?.043:0);
        const wedge=k.shape==='wrap'?.076:sloped?.105:.050;
        const mid=z+len*.5;
        const segment=prism([[-.009,-len*.462],[wedge*.73,-len*.451],[wedge,-len*.37],[wedge,len*.37],[wedge*.72,len*.451],[-.009,len*.462]],height*.69,.07,bot+.063+rise,0);
        if(side<0)segment.rotateY(Math.PI);
        segment.translate(x,0,mid);
        near.add(camo,segment,i%2?0xe3e2dc:0xf6f4ef);
        const outer=at(wedge+.006);
        gusset(b,outer,k.shape==='box'?0x6f694f:0x30352d,k.shape);
        if(i===1||i===n-2){
          const mark=at(wedge+.012);
          if(i===1){
            b.patch(mark,.257,.305,.752,.64,k.colour);
            b.label(at(wedge+.017),k.id,.307,.338,.391,.268,k.stripe);
          }else{
            b.edge(mark,[[.28,.31],[.50,.54],[.72,.31]],.059,k.stripe);
            if(k.shape==='slat'||k.shape==='low'){
              b.edge(mark,[[.28,.45],[.50,.68],[.72,.45]],.039,k.stripe);
            }
          }
        }
        if(key==='m1a2'||key==='type99a'){
          lowerSkirt(b,d=>at(wedge+d),side,i,key==='m1a2',.065/height);
        }
        // Worn hem and rubber break between each panel.
        b.patch(face,.008,-.081,.991,.048,0x4e4538,1,1,0x272925);
        b.patch(face,.012,.031,.981,.052,0x665b49);
      }else{
        const c=at(.014);
        b.edge(c,side>0?[[.09,.794],[.427,.14],[.871,.14]]:[[.91,.794],[.573,.14],[.129,.14]],.023,k.colour);
      }
      // Discrete mud streaks, not a repeating foreground texture.
      for(let j=0;j<5;j++){
        const f=((i*17+j*37+3)%41)/41,dy=.018+.049*f,u=.092+j*.195;
        if(!rubber&&i===n-1)continue;
        // No hanging sawtooth fringe: keep dirt on the outside of the flap.
        const rough:Brush=rubber?(u,v)=>dot(x+side*(.059-.042*v),bot+height*(.11+v*.43),zdir(u)):at(.013);
        b.tri(rough(u,.026*f),rough(u+.063,.047*f),rough(u+f*.07,-dy*.41),0x695c4b,0x423a30,0x675743);
      }
    }
    if(rubber){
      const q:Brush=(u,v)=>dot(x+side*.02,bot+(top-bot)*(.71+.24*v),-1.07-side*(u-.5)*.45);
      b.label(q,k.id,0,0,1,1,k.stripe);
    }
    // Mud guards and the two small coloured reflectors stay on the hull.
    const z=L/2+(rubber?.14:.008),y=gear.trackTop+(rubber?-.026:.033);
    const apron=(u:number,v:number)=>dot(side*gear.tx+(u-.5)*g.trackW*.986,y-v*(.18+(rubber?.094:.03))+.018*Math.pow(2*u-1,2),z+.088*v+.032*Math.sin(Math.PI*u));
    b.patch(apron,0,0,1,.99,0x2a302d,5,1,0x574b39);
    b.patch(apron,0,.006,1,.16,k.colour,5);
    for(let j=0;j<4;j++)b.patch(apron,.082+.254*j,.16,.129+.254*j,.234,metal);
    // Rounded handles across the side silhouette.
    for(const zz of [-.32*L,-.123*L,.11*L]){
      const xx=side*(W*.5-.041);
      near.add(MAT.gunmetal(),tr(cylZ(.018,.018,.284,6),xx,g.deck+.084,zz));
      for(const dir of [-1,1])near.add(MAT.gunmetal(),tr(box(.027,.109,.028),xx,g.deck+.034,zz+dir*.128));
    }
  }
  b.bake(near);
}

/** Lopsided stitched bags, rolled canvas, stencilled boxes and bungee straps
 * alter silhouettes without changing the underlying vehicle. */
export function roofTrim(g:TankGeo,id:string,near:Part,camo:T.Material,roof:number,rear:number,width:number){
  const k=study[id];if(!k)return;
  const b=new Brushwork(),satin=0x969173;
  const wrap=(x:number,y:number,z:number,w:number,d:number,h:number,col:number,rolled=false)=>{
    const point=(u:number,j:number)=>{
      const a=j*Math.PI/5,sy=Math.sin(a),sz=Math.cos(a);
      const soft=(v:number)=>rolled?v:Math.sign(v)*Math.pow(Math.abs(v),.54);
      const end=u<.06||u>.94?.814:1;
      const r=(1+.049*Math.sin(u*9+j*.65))*(Math.abs(u-.23)<.016||Math.abs(u-.77)<.016?.87:1);
      return dot(x+(u-.5)*w,y+h*soft(sy)*end*r*.5,z+d*soft(sz)*end*r*.5);
    };
    const us=[0,.076,.211,.253,.435,.71,.751,.792,.94,1];
    for(let j=0;j<10;j++){
      for(let m=1;m<us.length;m++){
        const u=us[m-1],v=us[m];
        const strap=m===3||m===7;
        b.quad(point(u,j),point(v,j),point(v,j+1),point(u,j+1),
          strap?buckle:j<4&&m===1?satin:col,strap?0x504f3e:col);
      }
      for(const i of [0,1])b.tri(point(i,j),point(i,j+1),dot(x+(i-.5)*w,y,z),col,soft,buckle);
    }
    for(const u of [.226,.77]){
      near.add(MAT.gunmetal(),tr(box(.057,.031,.023),x+w*(u-.5),y+.03,z-d*.5-.008));
    }
  };
  const slat=k.shape==='slat',softPack=k.shape==='soft',boxy=k.shape==='box',wide=k.shape==='wrap';
  const depth=Math.min(3.12,Math.max(1.6,width));
  const z=rear-.176,y=roof*.78;
  if(g.extras.includes('bustleRack')){
    // Four stowage arrangements, with different roll sizes and profiles.
    wrap(-depth*.211,y+.075,z,depth*(softPack?.42:.398),.414,.325,k.cloth,softPack||wide);
    wrap(depth*.195,y+.059,z+.024,depth*(k.shape==='low'?.337:.34),.374,.277,boxy?0xa6956e:0x5c5b4d,!softPack);
    if(k.load===3)wrap(-depth*.063,y+.278,z+.087,depth*.281,.233,.147,boxy?0x786d54:0x666b4b,true);
    near.add(MAT.dark(),tr(cylX(.022,depth+.11,7),0,y-.02,z-.236));
    for(let n=0;n<=6;n++){
      near.add(MAT.gunmetal(),tr(box(.026,.207,.037),depth*(n-3)/6,y-.119,z-.232));
    }
    for(let n=0;n<=7;n++){
      const xx=depth*(n-3.5)/7;
      for(const side of [-1,1]){
        const u=xx+side*depth*.049;
        b.quad(dot(xx,y-.046,z-.247),dot(xx+.012,y-.046,z-.247),dot(u+.011,y-.21,z-.247),dot(u,y-.21,z-.247),edge);
      }
    }
  }else{
    wrap(.045,roof*.757,rear+.023,1.08,.365,.31,k.cloth,true);
  }
  for(const side of [-1,1]){
    const x=side*(Math.min(1.6,depth*.478)+.018);
    // Scale and silhouette cues for the larger, otherwise plain side bins.
    if(boxy){
      const max=Math.max(...g.rings.flatMap(r=>r.half?.map(([x])=>Math.abs(x))??[1.4]));
      // the bin face, matching models_tank.ts (bins are kept inside the published width over the skirts)
      const w0=Math.max(1.5,max),ex=side*(w0+Math.max(.16,Math.min(.38,g.W/2+.02-w0))+.012);
      const bend:Brush=(u,v)=>dot(ex+side*.022,roof*(.226+.425*v),-1.25+(.50-u)*side*1.394);
      for(let i=0;i<3;i++){
        const t=i/3;
        near.add(camo,tr(box(.153,.303,.414),ex-side*.067,roof*.434,-1.715+i*.467),0xecebe4);
        b.patch(bend,t+.019,.613,t+.302,.692,coal);
        b.patch(bend,t+.118,.48,t+.214,.641,k.colour);
        b.patch(bend,t+.149,.563,t+.192,.662,satin);
        b.edge(bend,[[t+.027,.531],[t+.027,.107],[t+.301,.107],[t+.301,.531]],.017,soft);
      }
    }
    const row=boxy?3:slat?4:softPack?2:3;
    if(rear<-1.88){
      // Fine seams in a slightly raised rear-deck mat.
      const yy=roof+.019;
      const floor:Brush=(u,v)=>dot(side*(.099+.86*u),yy,rear+.095+.684*v);
      b.edge(floor,[[.01,.05],[.96,.05],[.96,.955],[.01,.955],[.01,.05]],.017,soft);
      for(const v of [.25,.493,.734])b.patch(floor,.055,v,.943,v+.016,k.cloth);
      for(const u of [.081,.92])for(const v of [.104,.883])b.patch(floor,u-.02,v-.017,u+.02,v+.018,edge);
    }
    const span=Math.min(Math.abs(rear)*.49,1.095);
    const zz=rear+.11;
    const yy=roof*.79;
    for(let j=0;j<row;j++){
      const zc=zz+span*(j+.5)/row,w=span/row-.021;
      const outer=x+side*(softPack?.123:.091);
      const h=(softPack?.278:slat?.219:.249)+(j%2)*.012;
      // Distinct stepped cases along the upper corners.
      near.add(camo,tr(box(.26,h,w),x-side*.016,yy,zc),j%2===0?0xf6f4e9:0xd6d7c9);
      const latch:Brush=(u,v)=>dot(outer+side*.039,yy+h*(v-.5),zc+w*(u-.5));
      b.patch(latch,.013,.727,.996,.81,coal);
      b.patch(latch,.378,.517,.642,.817,k.cloth);
      b.patch(latch,.431,.644,.599,.811,metal);
      if(slat)for(let m=0;m<3;m++)b.patch(latch,.16,.112+m*.135,.82,.167+m*.135,buckle);
      if(softPack)b.edge(latch,[[.114,.118],[.34,.44],[.75,.67]],.085,satin);
    }
    // A low rail and two stanchions follow this part at every viewing angle.
    near.add(MAT.gunmetal(),tr(cylZ(.02,.02,span+.092,7),x,yy+.197,zz+span*.5));
    for(const t of [.012,.988])near.add(MAT.gunmetal(),tr(box(.031,.189,.031),x,yy+.102,zz+span*t));
    if(k.load>1&&side===1&&rear<-1.83){
      // Night blanket secured across the near corner of the roof.
      wrap(x*.723,roof+.108,rear+.37,Math.max(.466,depth*.216),.343,.235,k.cloth,true);
    }
  }
  b.bake(near);
}

/** Large, readable paint breaks persist behind the fine skirt trim. The
 * coarser roadwheels, externally strapped packs and the vehicle's painted
 * number are still visible when both tracks swap out at a distance. */
export function fieldSkirts(g:TankGeo,id:string,near:Part,far:Part,gear:{tx:number;trackTop:number}){
  const k=study[id]; if(!k)return;
  const {L,W}=g,blacked=g.skirt==='rubber',bottom=g.skirtBot;
  const top=blacked?gear.trackTop+.06:g.deck-.03,n=blacked?8:6;
  const sl=L-(blacked?1.1:.55),start=-sl/2-(blacked?.1:.12),len=sl/n;
  const b=new Brushwork(),detail=new Brushwork();
  for(const side of [-1,1]){
    for(let i=0;i<n-1;i++){
      const startZ=start+i*len,drop=blacked?0:Math.max(0,startZ+len-L*.5+g.upper)/g.upper*(g.deck-Math.max(g.nose,g.skirtBot+.25));
      const at=(d:number):Brush=>(u,v)=>dot(side*(W*.5+d),bottom+v*(top-bottom-drop),startZ+len*(side>0?1-u:u));
      b.patch(at(.02),.006,-.071,.993,.091,0x3a352d,1,1,0x514838);
      b.patch(at(.024),.004,.779,.993,.843,blacked?0x545144:0x595546);
      if(blacked) b.patch(at(.025),.041,.121,.978,.714,0x35302c,1,1,0x373633);
      else b.patch(at(.025),.002,.076,.056,.829,k.colour);
      if(i===1){
        b.patch(at(.033),.193,.259,.814,.717,k.colour);
        b.label(at(.052),k.id,.279,.311,.458,.337,k.stripe);
      } else if(i===n-2)b.edge(at(.039),[[.216,.286],[.493,.581],[.778,.286]],.081,k.stripe);
    }
    // Rear mudguards in the chase view. Keep the lens colours, extent and
    // dark border identical across LODs. Previously the close red strip was
    // coplanar with the whole flap: it broke up into stripes when moving.
    const rear=(d:number):Brush=>(u,v)=>dot(side*(gear.tx+(u-.5)*g.trackW),
      gear.trackTop+.013-.368*v,-L*.5-.005-d-.045*v);
    for(const brush of [detail,b]){
      brush.patch(rear(0),0,0,1,1,0x212528,1,1,0x71624e);
      brush.patch(rear(.012),.089,.131,.911,.481,0x181b1c);
      brush.patch(rear(.022),.144,.193,.618,.415,0xe64a31,1,1,0x821d16);
      brush.patch(rear(.022),.653,.193,.859,.415,0xffb249,1,1,0xa44e18);
    }
    // Curled lip at the top with brushed clips; the lower edge catches
    // uneven road dust. All triangles share the original trim material.
    const fold=rear(.013),rubber=rear(0);
    detail.quad(rubber(0,0),rubber(1,0),fold(1,.056),fold(0,.056),edge,metal);
    detail.patch(fold,0,.056,1,.122,k.colour);
    for(const u of [.058,.454,.862])detail.patch(rear(.023),u,.049,u+.077,.113,metal);
    const rim=rear(.012);
    detail.quad(rubber(.067,.125),rubber(.933,.125),rim(.911,.131),rim(.089,.131),edge,buckle);
    detail.quad(rim(.089,.481),rim(.911,.481),rubber(.933,.51),rubber(.067,.51),coal,0x191919);
    for(const u of [.089,.911]){
      const v=u<.5?.067:.933;
      detail.quad(rubber(v,.125),rim(u,.131),rim(u,.481),rubber(v,.51),soft,coal);
    }
    detail.patch(rear(.029),.157,.215,.589,.266,0xff9270);
    detail.patch(rear(.029),.678,.215,.834,.266,0xffdc96);
    const glaze=rear(.028);
    for(let j=0;j<5;j++)detail.patch(glaze,.188+.088*j,.277,.203+.088*j,.397,0x902b23);
    const mud=rear(.006);
    const hem=(j:number)=>mud(j/14,.565+.27*((j*7+j*j+side*3+k.load+8)%17)/17);
    for(let j=0;j<14;j++){
      detail.quad(hem(j),hem(j+1),mud((j+1)/14,.986),mud(j/14,.986),
        0x50493d,j%3?0x8e765d:0x796752);
    }
    // The back deck has a visible, dark walkway on both tiers, rather than
    // a broad patch of highly reflective paint behind the rear luggage.
    const deck:Brush=(u,v)=>dot(side*(.121+(W*.313-.121)*u),g.deck+.064,-L*.5+.111+v*.686);
    if(!g.frontEngine){
      for(const brush of [detail,b]){
        brush.patch(deck,.015,.031,.981,.938,0x393a34,1,1,0x47473c);
        const step=brush===b?3:7;
        for(let q=0;q<step;q++)brush.patch((u,v)=>deck(u,v).add(dot(0,.009,0)),.036,.071+q*.864/step,.941,.071+(q+.42)*.864/step,k.cloth);
      }
    }
    const clip:Brush=(u,v)=>dot(side*gear.tx+(u-.5)*g.trackW,gear.trackTop+.056,-L*.5+v*.342);
    detail.patch(clip,.122,.021,.721,.919,coal);
    detail.patch((u,v)=>clip(u,v).add(dot(0,.007,0)),.167,.102,.69,.559,0x9f4228);
  }
  detail.bake(near);b.bake(far);
}

export function fieldPacks(g:TankGeo,id:string,far:Part,roof:number,rear:number,width:number) {
  const k=study[id];if(!k)return;
  const w=Math.min(3.12,Math.max(1.6,width)),h=roof*.78,z=rear-.176;
  const pack=(x:number,y:number,z:number,span:number,cloth:number)=>{
    const m=hubMetal();
    far.add(m,tr(cylX(.202,span,7),x,y,z),cloth);
    for(const side of [-1,1])far.add(m,tr(box(.056,.347,.334),x+side*span*.274,y,z-.012),0x524e3c);
  };
  if(g.extras.includes('bustleRack')){
    pack(-w*.211,h+.075,z,w*.398,k.cloth);
    pack(w*.195,h+.059,z+.024,w*.34,k.shape==='box'?0xa6956e:0x5c5b4d);
    far.add(hubMetal(),tr(box(w+.106,.084,.075),0,h-.044,z-.232),0x414340);
    far.add(hubMetal(),tr(box(w,.153,.37),0,h-.182,z),0x4f5045);
  }else pack(.045,h,rear+.023,1.08,k.cloth);
}
