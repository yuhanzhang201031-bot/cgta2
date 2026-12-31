/** Bow-to-stern trim sheets for the real game meshes. Every profile has its
 * own selection of deck edge, boarding stations, craft and finish. These are
 * deliberately illustrative boatyard details, not a historical outfit list. */
import * as T from 'three';
import {louvre} from './louvre';
import type {Ctx} from './models_bb';
type Finish=[number,number,number,number,number,number,number,string];
// station, crew boat length, house style, accent, gallery centre, hatch style,
// rubbing strip position and an in-game Chinese inspection note.
export const REFIT:Record<string,Finish>={
 iowa:[-.077,9.7,0,0xa37246,-.308,2,.321,'舷梯上的浅色扶手、深木色小艇和船尾双层小平台。'],
 yamato:[-.121,10.6,1,0xc09b65,-.258,0,.282,'米色罩布、系带、折叠梯和前甲板深色包边。'],
 bismarck:[-.049,9.2,2,0x87553b,-.24,1,.363,'双排木座、黑色舷边和包铜的登船口。'],
 richelieu:[-.137,8.7,1,0xbb8d4d,-.306,2,.33,'罩布小艇和带扶手的铜色折叠梯，艉部有窄平台。'],
 kgv:[-.063,9.1,0,0xa98060,-.247,0,.29,'小艇侧面双道木条，折叠梯收在靠后的两片舷门间。'],
 sodak:[-.024,8.1,2,0x876348,-.288,1,.308,'深色舷梯和短身小艇，艇内有横向木座。'],
 vanguard:[-.098,10.1,0,0xbf8052,-.292,0,.359,'长身小艇、白色吊艇架与艉侧窄梯。'],
 littorio:[-.152,8.8,2,0xa8613d,-.313,2,.247,'橡木色小艇、浅舷边和带小平台的双折舷梯。'],
 montana:[-.062,11.4,1,0xba8f5a,-.274,2,.372,'大号罩布艇和斜置登船梯，均为游戏原创造型。'],
 h39:[-.114,10.95,2,0x825437,-.342,1,.245,'深色双台阶和加长小艇，均为游戏原创造型。'],
 burke:[-.029,7.05,3,0xcb5e35,-.262,1,.295,'灰色橡胶护舷、橙色救生圈和内收式登船口。'],
 type055:[-.11,7.7,4,0xb9cbcf,-.254,1,.227,'低矮的灰色艇罩、百叶舷门和冷色窄边。'],
 type45:[-.072,6.87,3,0xd1773b,-.292,2,.26,'橙色艇边、黑色侧窗和艉部外展梯。'],
 kirov:[.015,10.1,4,0xc66a42,-.257,0,.346,'加长带篷工作艇、浅色梯架和艉部带栏杆的平台。'],
 atago:[-.091,7.32,3,0xa4babc,-.323,2,.32,'青灰色快艇、细双轨扶手和窄平台。'],
 fremm:[-.132,6.24,4,0x9daeb3,-.315,1,.21,'压低艇架，舷侧加窄条阴影和内收式登船口。'],
 sh_tico:[-.051,7.47,3,0xc97646,-.26,2,.309,'两片楼体之间加一艘浅灰工作艇，艉侧有橙色救生圈。'],
 sh_sejong:[-.064,7.62,4,0xb6cacd,-.245,1,.271,'双层艇罩、百叶舷门和靠近艉部的栏杆平台。'],
 sh_sachsen:[-.137,6.48,3,0xea763d,-.301,0,.254,'橙色橡胶护舷、浅色双支架和艉侧登船梯。'],
 sh_sundog:[-.092,6.87,4,0xf7ac42,-.291,1,.311,'橙色小艇呼应吊架，舷门带分格百叶。'],
 sh_petrel:[.025,7.41,3,0x50b0bb,-.234,2,.274,'蓝绿色快艇和双平台之间的银色伸缩梯。'],
 sh_solace:[-.081,8.31,4,0xe69140,-.329,0,.242,'浅色艇篷和橙色防撞胶边，艉部有明亮小梯。'],
 sh_vesper:[-.113,9.34,3,0xc69363,-.349,2,.324,'铜色快艇、两阶舷梯和拱形小平台。'],
 sh_auriga:[-.048,7.15,3,0xffac36,-.241,2,.302,'两座舷桥围着橙色的圆环式观景吊舱。'],
 sh_headland:[-.116,8.24,4,0x65cfc9,-.238,1,.274,'艉部有两片蓝色折翼和阶梯式的弧窗观景楼。']
};
export const dockTrimMetal=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.63,side:T.DoubleSide});
type V=[number,number,number];
const cache=new Map<number,T.Color>();
function rgb(hex:number){let c=cache.get(hex);if(!c){c=new T.Color(hex);cache.set(hex,c);}return c;}
// Keep unrelated stamped details out of the landing, ring and skiff.
export function clearTrim(id:string,L:number,z:number,half:number) {
 const profile=REFIT[id];if(!profile)return true;
 const [anchor,long,,,gate,kind]=profile,span=Math.min(8.5,long*.884);
 const left=gate*L-span*.6-.68,right=gate*L+span*.55+(kind===2?1.24:.19);
 return (z+half<left||z-half>right)&&Math.abs(z-anchor*L)>long*.52+half;
}
export function fitBoatyard(c:Ctx){
 const profile=REFIT[c.def.id];if(!profile)return;
 const [anchor,long,style,accent,hatch,kind,fg]=profile;
 const {L,dy,hb}=c;
 const historic=style<3,canvas=style===1||style===4;
 const x0=anchor*L,z0=hatch*L;
 const iron=0x374653,rim=historic?0xd1d4ce:0xdfe6e7,white=0xe9ece5,step=0x73818b,hull=historic?0x8e9999:0x9aabb7;
 const deck=historic?0x775d44:0x465966;
 const a:number[]=[],b:number[]=[],ix:number[]=[];
 function quad(color:number,p:V,q:V,r:V,s:V){
  const k=a.length/3,v=rgb(color);
  a.push(...p,...q,...r,...s);
  for(let i=0;i<4;i++)b.push(v.r,v.g,v.b);
  ix.push(k,k+1,k+2,k,k+2,k+3);
 }
 const strip=(color:number,p:V,q:V,h:number)=>quad(color,p,q,[q[0],q[1]-h,q[2]],[p[0],p[1]-h,p[2]]);
 for(const sign of [-1,1]){
   // All small items share the same indexed and colour-packed drawing.
   const point=(x:number,y:number,z:number):V=>[(hb(z,y)+x)*sign,y,z];
   const vert=(x:number,y:number,z:number):V=>[x*sign,y,z];
   function line(col:number,P:V,Q:V,r:number){
    const u=new T.Vector3(...P),v=new T.Vector3(...Q),w=v.clone().sub(u).normalize();
    const n=new T.Vector3(Math.abs(w.z)>.7?1:0,0,Math.abs(w.z)>.7?0:1).cross(w).normalize();
    const m=w.clone().cross(n).normalize();
    const p=(k:number,o:T.Vector3)=>o.clone().addScaledVector(n,r*Math.cos(k*Math.PI*.5)).addScaledVector(m,r*Math.sin(k*Math.PI*.5)).toArray() as V;
    for(let i=0;i<4;i++)quad(col,p(i,u),p(i+1,u),p(i+1,v),p(i,v));
   }
   function plate(col:number,x:number,y:number,z:number,depth:number,w:number,h:number){
    const A=(dx:number,dy:number,dz:number)=>vert(x+dx,y+dy,z+dz);
    const z1=-w*.5,z2=w*.5;
    const p=A(depth,0,z1),q=A(depth,0,z2),r=A(depth,h,z2),s=A(depth,h,z1);
    quad(col,p,q,r,s);
    quad(col,A(0,h,z1),s,r,A(0,h,z2));
    quad(col,A(0,0,z1),p,s,A(0,h,z1));
    quad(col,A(0,0,z2),q,r,A(0,h,z2));
   }
   // Slender workboat on paired davits. Hand-shaped frame sections, a real
   // hollow interior, a laminated gunwale and either a cloth hood or benches.
   const y0=dy(x0)-.34+(historic?.19:0),x=Math.max(...[-.5,0,.5].map(u=>hb(x0+long*u,dy(x0+long*u))))+.08;
   const height=long*.132,wide=Math.min(1.02,long*.118);
   const length=[-.5,-.42,-.25,.05,.236,.39,.47,.5], widths=[.38,.86,.99,1,.94,.66,.32,.037];
   const boat=(i:number,off:number,lift:number)=>vert(x+widths[i]*wide*off,y0+height*(lift+(i===7?.263:i===6?.17:i===0?.12:0)),x0+length[i]*long);
   for(let i=0;i<length.length-1;i++){
    for(const s of [-1,1]){
     quad(historic?0x43474a:iron,boat(i,0,-.5),boat(i+1,0,-.5),boat(i+1,s*.86,-.02),boat(i,s*.86,-.02));
     quad(historic?0xe1dac7:hull,boat(i,s*.86,-.02),boat(i+1,s*.86,-.02),boat(i+1,s,.49),boat(i,s,.49));
     quad(accent,boat(i,s,.475),boat(i+1,s,.475),boat(i+1,s,.742),boat(i,s,.742));
     quad(rim,boat(i,s,.742),boat(i+1,s,.742),boat(i+1,s*.78,.742),boat(i,s*.78,.742));
     quad(historic?deck:iron,boat(i,s*.78,.742),boat(i+1,s*.78,.742),boat(i+1,s*.56,.195),boat(i,s*.56,.195));
    }
    quad(deck,boat(i,-.56,.195),boat(i+1,-.56,.195),boat(i+1,.56,.195),boat(i,.56,.195));
    if(canvas){
      for(const s of [-1,1])quad(historic?0xc5b79a:0x728592,boat(i,s*.75,.742),boat(i+1,s*.75,.742),boat(i+1,0,1.03),boat(i,0,1.03));
    }
   }
   for(const i of [0,7]){
    quad(hull,boat(i,-1,.73),boat(i,1,.73),boat(i,.86,-.018),boat(i,-.86,-.018));
   }
   for(const t of [-.31,-.11,.09,.284]){
    const z=x0+t*long;
    if(canvas){
      const w=t>.25?.51:.69;
      for(const u of [-1,1])line(iron,vert(x+u*w*wide,y0+.749*height,z),vert(x,y0+1.06*height,z),.039);
    }else{
      const w=(t>.25?.57:.7)*wide;
      quad(historic?accent:rim,vert(x-w,y0+.58*height,z-.15),vert(x+w,y0+.58*height,z-.15),vert(x+w,y0+.58*height,z+.15),vert(x-w,y0+.58*height,z+.15));
    }
   }
   if(style===3){
    plate(iron,x-.38,y0+height*.59,x0+.11*long,.76,long*.192,height*.49);
    plate(0x375a6d,x-.32,y0+height*1.07,x0+.11*long,.64,long*.157,height*.412);
    plate(rim,x-.46,y0+height*1.479,x0+.102*long,.92,long*.225,.09);
   }
   for(const f of [-1,1]){
     const z=x0+f*long*.317,deckY=dy(z);
     line(iron,point(-.34,deckY+.026,z),vert(x+wide*.69,y0-.44*height,z),.122);
     line(hull,point(-.39,deckY-.19,z),vert(x-.24,deckY+height*1.88,z),.11);
     line(rim,vert(x-.24,deckY+height*1.88,z),vert(x+.46,deckY+height*1.64,z),.081);
     line(iron,vert(x+.46,deckY+height*1.64,z),vert(x+.58,deckY+.11,z),.042);
   }
   // Folding stair and rescue hoop. Follow the actual freeboard at both
   // ends rather than adding rectangles parallel to the model's centre line.
   const span=Math.min(8.5,long*.884),hill=dy(z0),depth=historic?2.56:2.29;
   const base=(s:number,h:number=0,d=.43)=>point(d,hill-.36-depth*s+h,z0+(s-.5)*span);
   if(kind!==1){
     // A run of individual treads between two stringers. Previously
     // there was only a ramp and eight isolated white marks on its edge.
     for(const d of [.105,.68])line(iron,base(0,-.036,d),base(1,-.036,d),.069);
     for(const y of [.425,.87])line(y>.5?rim:step,base(0,y,.68),base(1,y,.68),.031);
     const steps=Math.max(12,Math.round(span/.38));
     for(let i=0;i<steps;i++){
       const t=i/steps,u=(i+1)/steps;
       const stair=(f:number,d:number,dy=0)=>base(f,(f-t)*depth+dy,d);
       const p=stair(t,.09),q=stair(t,.694),r=stair(u,.694),s=stair(u,.09);
       const top=historic?0xae9275:0x95a6b1;
       if(sign>0)quad(top,p,s,r,q);else quad(top,p,q,r,s);
       quad(i%4===0?rim:step,q,r,stair(u,.694,-.064),stair(t,.694,-.064));
       quad(iron,s,r,stair(u,.694,-.078),stair(u,.09,-.078));
     }
     for(let i=0;i<=5;i++)line(rim,base(i/5,0,.68),base(i/5,.87,.68),.031);
     // End brackets tie the ramp to the hull even when no lower platform
     // is present. The upper return folds inward onto the deck edge.
     for(const t of [0,1])line(step,base(t,-.09,-.03),base(t,-.09,.68),.084);
     line(step,base(0,.36,-.018),base(0,-.036,.67),.074);
   }else{
     const top=dy(z0)-.83;
     const face=(u:number,v:number,r:number)=>point(.155+r,top-.91+v,z0-sign*u);
     c.dp.add(dockTrimMetal,louvre(face,span*.876,1.82,historic?5:7));
     // The upper visor and its two angled braces follow the painted hull.
     const edge=span*.44;
     quad(hull,face(-edge,.86,.31),face(edge,.86,.31),face(edge,.91,-.17),face(-edge,.91,-.17));
     for(const f of [-1,1])line(step,face(edge*f,.64,-.17),face(edge*f,.86,.31),.038);
   }
   const zEnd=z0+span*.54;
   const pl=hill-depth-.373;
   if(kind===2){
    const near=hb(zEnd,pl)-.047;
    plate(hull,near,pl-.062,zEnd,.82,2.21,.16);
    line(rim,vert(near+.81,pl+.83,zEnd-.88),vert(near+.81,pl+.83,zEnd+.88),.045);
    for(const r of [-1,1])line(iron,vert(near+.81,pl,zEnd+r*.88),vert(near+.81,pl+.83,zEnd+r*.88),.043);
   }
   const zRing=z0-span*.599,ry=dy(zRing)-1.24;
   // Rounded rescue hoop with wrapped reflective tape and a dark hanger.
   const ring=(i:number,r:number,d:number)=>point(d,ry+Math.cos(i*Math.PI/12)*r,zRing-sign*Math.sin(i*Math.PI/12)*r);
   const sections=[[.297,.12],[.314,.249],[.408,.291],[.492,.233],[.511,.12]];
   for(let i=0;i<24;i++)for(let k=0;k<sections.length-1;k++){
     const [r,d]=sections[k],[u,v]=sections[k+1];
     const color=i%6===0?white:historic?0xc2854c:0xf37933;
     quad(color,ring(i,r,d),ring(i+1,r,d),ring(i+1,u,v),ring(i,u,v));
   }
   for(const t of [-1,1])line(iron,point(.077,ry-.12,zRing+t*.453),point(.08,ry+.52,zRing+t*.36),.044);
   // Three flared hawse recesses, two levels of trim and a shaded deck lip.
   const zF=fg*L;
   for(let i=0;i<3;i++){
     const z=zF+i*.89,y=dy(z)-.79;
     strip(step,point(.14,y,z-.39),point(.14,y,z+.39),.449);
     strip(iron,point(.17,y-.08,z-.29),point(.17,y-.08,z+.29),.295);
   }
   // Continuous inlaid margins, flush to each changing section of the deck.
   for(let j=0;j<35;j++){
     const u=(k:number)=>(-.43+.845*k/35)*L;
     const rail=(i:number,d:number,dy0=.053)=>point(-d,dy(u(i))+dy0,u(i));
     quad(historic?0x7b6850:0x555f69,rail(j,.39),rail(j+1,.39),rail(j+1,.74),rail(j,.74));
     quad(historic?0xcaac76:0xa7b8ba,rail(j,.79),rail(j+1,.79),rail(j+1,.87),rail(j,.87));
     if(!historic&&j%3===0)quad(accent,rail(j,.94),rail(j+.22,.94),rail(j+.22,1.41),rail(j,1.41));
   }
   // Narrow tonal daubs on the paint, individually curved to the loft.
   for(let i=0;i<10;i++){
     const z=(.23-.062*i)*L;
     const h=dy(z)-1.03;
     if(!clearTrim(c.def.id,L,z,.23))continue;
     const r=i%3?.093:.146;
     strip(i%2?0x6c7779:0x848688,point(.095,h,z-r),point(.095,h,z+r),.68+(i%4)*.275);
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(b,3));
 g.setIndex(ix);g.computeVertexNormals();c.dp.add(dockTrimMetal,g);
 c.root.userData.boatyard={id:c.def.id,choice:style,colour:accent,tender:long,gangway:kind,triangles:ix.length/3};
}

