/** Additive detail passes for v0's original harbor sedan and rail car.
 * Accept only fresh, unpooled v0 geometry. No animation, wheels or instance
 * attributes in this layer. Keep the stock material and the low artwork. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Shell,Plate,both,ink,steel,satin,cream,gold,ice,rim,sea,red,glass} from './surface';
import {emblem,grille,plate,roofFan} from './trim';

function append(original:T.BufferGeometry,trim:Shell,tag:string){
 const detail=trim.done(false);
 const result=mergeGeometries([original,detail]);
 detail.dispose();
 if(!result)return original;
 original.dispose();result.name=tag;
 result.computeBoundingBox();result.computeBoundingSphere();
 return result;
}
export function detailSedan(original:T.BufferGeometry){
 if(original.name==='e14/harbor')return original;
 const g=new Shell(0);
 // Close the sightline through the underbody without filling the wheel openings.
 g.box(0,.462,0,1.416,.464,4.063,ink);
 const front=g.end(1,2.1,0),tail=g.end(-1,-2.10,0);
 grille(front,0,.551,.629,.192,4);
 front.rect(0,.647,1.34,.016,rim,.015);
 emblem(front,0,.59,.127,ice,steel,.017);
 grille(front,0,.344,1.12,.095,2);
 plate(front,'H225',.44,.32);
 plate(tail,'H225',.482,.328);
 tail.rect(0,.597,1.21,.032,0x83303a,.006);
 tail.rect(0,.622,.659,.012,rim,.007);
 tail.rect(0,.715,1.358,.015,satin,.006);
 tail.rect(0,.294,1.296,.079,ink,.008,.032);
 for(const s of both){
  const f=s*.526;
  front.poly([[s*.328,.567],[s*.71,.576],[s*.706,.68],[s*.345,.662]],ink,.007);
  front.poly([[s*.356,.578],[s*.687,.589],[s*.687,.666],[s*.358,.649]],
   [steel,glass[2],ice,rim],.01);
  front.disk(s*.466,.616,.034,ink,.013,10);
  front.disk(s*.466,.616,.026,ice,.016,10);
  front.line(.37*s,.641,.684*s,.655,.013,ice,.019);
  front.rect(.665*s,.612,.046,.037,gold,.014);
  front.rect(.635*s,.394,.12,.128,ink,.007,.026);
  front.rect(.635*s,.411,.091,.018,satin,.01);
  tail.poly([[s*.32,.593],[s*.694,.618],[s*.694,.719],[s*.32,.688]],0x652332,.009);
  tail.line(s*.347,.66,s*.673,.692,.034,red,.013);
  tail.line(s*.347,.62,s*.673,.647,.012,0xff7659,.013);
  tail.rect(f,.372,.157,.023,red,.009);
  g.bar([s*.901,.281,-.982],[s*.901,.281,.982],.046,ink,.032);
  g.bar([s*.918,.308,-.969],[s*.918,.308,.969],.013,rim);
  for(const [z0,y0,z1,y1] of [[-1.217,.91,-.62,.923],[-.62,.923,.14,.921],[.14,.921,.833,.893]]){
   g.bar([.834*s,y0,z0],[.834*s,y1,z1],.012,rim);
  }
  for(const [z0,y0,z1,y1,x0,x1] of [[-.776,1.415,-.529,1.468,.66,.619],[-.529,1.468,.14,1.473,.619,.619],[.14,1.473,.337,1.427,.619,.659]]){
   g.bar([s*x0,y0,z0],[s*x1,y1,z1],.012,satin);
  }
  for(const [z0,y0,z1,y1,x0,x1] of [[.958,.947,1.46,.868,.626,.598],[1.46,.868,1.91,.793,.598,.566],[1.91,.793,2.093,.726,.566,.49]]){
   g.bar([s*x0,y0,z0],[s*x1,y1,z1],.009,0x395766);
  }
  // Interpolate each pane along the original roof breaks so the glass
  // follows the door skins. The narrow shoulder strip doubles as its gasket.
  const roof=[[-1.31,.807,.904,.955],[-.775,.664,.915,1.411],[-.53,.617,.92,1.465],
   [.14,.618,.918,1.47],[.337,.658,.916,1.423],[.956,.804,.887,.946]];
  const panePoint=(z:number,u:number,off:number):[number,number,number]=>{
   const j=roof.findIndex(r=>r[0]>=z);
   const a=roof[j-1],b=roof[j],k=(z-a[0])/(b[0]-a[0]);
   const f=(n:number)=>a[n]+k*(b[n]-a[n]);
   return [s*(.829+u*(f(1)-.829)+off),f(2)+(f(3)-f(2))*u,z];
  };
  for(const [lo,hi] of [[-1.151,-.938],[-.907,-.173],[-.125,.691],[.724,.817]]){
   const cuts=[lo,...roof.map(r=>r[0]).filter(z=>z>lo&&z<hi),hi];
   for(let i=1;i<cuts.length;i++){
    const z0=cuts[i-1],z1=cuts[i],q=(z:number,u:number)=>panePoint(z,u,.012);
    for(const [a,b,l,h] of [[.11,.39,glass[1],glass[0]],[.39,.845,glass[1],glass[3]],[.845,.913,glass[2],glass[2]]]){
     g.face([q(z0,a),q(z1,a),q(z1,b),q(z0,b)],[s,0,0],[l,l,h,h]);
    }
   }
  }
  for(const z of [-.644,.106]){
   const door=g.side(s,.94,.772,z);
   door.rect(0,0,.169,.038,ink,.001,.012);
   door.rect(0,.006,.146,.023,rim,.006,.006);
  }
  g.bar([s*.889,.993,.644],[s*1.018,1.018,.613],.033,ink);
  g.box(s*.973,1.031,.635,.147,.068,.094,0x547f8e);
  g.end(-1,.588,1.032,s*.973).rect(0,0,.123,.045,satin,.002,.009);
  const shoulder=g.side(s,.943,.775,.92);
  shoulder.rect(0,0,.099,.028,0xe0b86b,.001,.008);
  for(const a of both){
   const z=1.46*a;
   // A shadow return behind each open arch. Keep the original axle area free.
   const dz=[-1,-.8,-.53,0,.53,.8,1];
   for(let i=0;i<6;i++){
    const at=(t:number,r:number):[number,number,number]=>{
     const d=z+.402*t,dist=Math.abs(d);
     const w=dist>1.46?(a<0?.93:.92)-(dist-1.46)*(a<0?.111:.156):
      (a<0?.93:.92)+(1.46-dist)*(a<0?.014:.022);
     return [s*(w-.044+r*.18),.319+Math.sqrt(1-t*t)*.402+r,d];
    };
    g.face([at(dz[i],0),at(dz[i+1],0),at(dz[i+1],.017),at(dz[i],.017)],[s,0,0],ink);
   }
  }
 }
 const wind=new Plate(g,[0,1.193,.6465],[1,0,0],[0,.477,-.619],[0,1,1]);
 wind.poly([[-.739,-.465],[.739,-.465],[.606,.473],[-.606,.473]],
 [glass[0],glass[1],glass[3],glass[2]],.005);
 wind.rect(0,-.426,1.453,.056,ink,.009);
 wind.poly([[-.64,-.397],[-.527,-.397],[.033,.411],[-.08,.411]],
  [glass[1],glass[1],glass[3],glass[3]],.012);
 for(const s of both)wind.line(.025*s,-.412,.601*s,-.337,.018,ink,.016);
 const rear=new Plate(g,[0,1.191,-1.0425],[1,0,0],[0,.456,.535],[0,1,-1]);
 rear.poly([[-.735,-.454],[.735,-.454],[.603,.46],[-.603,.46]],
  [glass[0],glass[1],glass[3],glass[2]],.007);
 for(let i=0;i<6;i++)rear.rect(0,-.299+.11*i,1.19,.007,0x4b656b,.012);
 rear.rect(0,-.344,.331,.044,red,.014);
 return append(original,g,'e14/harbor');
}

export function detailCoach(original:T.BufferGeometry,cab:boolean){
 const tag=cab?'e14/cab':'e14/coach';
 if(original.name===tag)return original;
 const g=new Shell(0);
 for(const s of both){
  // Return air grilles and twin round fan guards sit on the v0 roof boxes.
  for(const a of both)roofFan(g.roof(3.716,3*s,a*.396),0,0,.38);
  for(const a of both)g.box(a*.82,3.704,s*3,.062,.066,2.349,rim);
  for(const a of both)g.box(a*.986,3.481,s*3.06,.036,.037,5.891,satin);
  const p=g.side(s,1.5,0,0);
  for(let n=-3;n<=3;n++){
   const z=n===-3?-6.027:n===3?6.027:n*1.39;
   const w=n===3&&cab?.87:Math.abs(n)===3?1.044:1.114;
   const x=-s*z;
   p.pane(x,2.547,w,.822,.034,n===0||n===-3);
   p.rect(x,2.741,w-.05,.024,ink,.064);
   p.rect(x,2.086,w+.04,.025,rim,.03);
  }
  p.rect(0,1.025,7.177,.032,satin,.014);
  p.rect(0,1.19,1.529,.46,cream,.023,.046);
  emblem(p,-.446,1.192,.577,sea,0xd6792d,.028);
  p.label('M 07',.239,1.202,.184,ink,.027);
  for(const a of both){
   const z=4.45*a;
   for(const j of both){
    const w=-s*(z+j*.382);
    p.pane(w,2.541,.515,.826,.088);
    p.rect(w,1.893,.633,.044,gold,.083);
    p.rect(w+.208,1.741,.077,.189,ink,.082,.021);
    p.rect(w+.208,1.742,.041,.119,rim,.088);
    p.rect(w,1.062,.671,.061,steel,.08);
   }
   p.rect(-s*z,3.159,.711,.145,ink,.034);
   p.label(cab?'C 07':'M 07',-s*z,3.161,.097,cream,.041);
   p.rect(-s*z,.816,1.672,.047,gold,.086);
   grille(p,-s*5.983,1.313,.869,.28,4);
   const bogie=g.side(s,1.157,.534,4.86*a);
   for(const t of both){
    bogie.disk(t,0,.16,steel,.006,12);bogie.disk(t,0,.108,satin,.009,10);
    bogie.disk(t,0,.061,ink,.013,8);
   }
  }
 }
 if(cab){
  const face=g.end(1,7.15,1.442),dest=g.end(1,6.918,3.19);
  dest.rect(0,0,1.012,.23,ink,.004,.027);
  dest.label('07 PIER',0,0,.138,gold,.01);
  emblem(face,0,.265,.49,cream,gold);
  face.rect(0,.005,.532,.141,ink,.075);
  face.label('C 07',0,.006,.091,cream,.08);
  for(const s of both){
   const w=new Plate(g,[.64*s,2.55,7.09],[1,0,0],[0,.959,-.281],[0,.281,.959]);
   w.pane(0,0,1.172,.873,.033);
   w.line(-s*.421,-.28,s*.359,-.153,.027,ink,.056);
   w.line(-s*.329,-.415,s*.189,-.177,.023,ink,.056);
   const f=g.end(1,7.248,1.466,s*.957);
   f.rect(0,0,.473,.149,steel,.002,.042);
   for(const x of [-.124,.004,.134])f.disk(x,0,.058,x===.134?gold:ice,.007,12);
   grille(g.end(1,7.15,1.122,s*.674),0,0,.565,.156,3);
  }
 }
 return append(original,g,tag);
}
