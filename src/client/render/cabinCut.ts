/** What the airframe itself looks like from the pilot's seat. Display only, own aircraft only, undone when the view closes:
 *  - skin that passes through the cockpit opening is cut away exactly at the edge of the tub (some exteriors close the
 *    fuselage top under the canopy, which put a slab of painted skin across the instrument panel);
 *  - the tinted outside glazing becomes clear glass, as it is from the inside;
 *  - the round tubes that stand in for the canopy frames outside become flat riveted frames following the same glazing. */
import {HERITAGE_BASE} from './heritageCabins';
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {CabinFit} from './cockpitInterior';

type Box={min:T.Vector3;max:T.Vector3};
type V=Record<string,number[]>;

/** The part of a mesh's triangles outside `box` (given in seat space), or undefined when nothing reaches into it. */
function outside(mesh:T.Mesh,toSeat:T.Matrix4,box:Box):T.BufferGeometry|undefined{
 const g=mesh.geometry as T.BufferGeometry,P=g.attributes.position as T.BufferAttribute|undefined;if(!P)return;
 const m=new T.Matrix4().multiplyMatrices(toSeat,mesh.matrixWorld);
 const S=new Float32Array(P.count*3),p=new T.Vector3();
 for(let i=0;i<P.count;i++){p.fromBufferAttribute(P,i).applyMatrix4(m);S[i*3]=p.x;S[i*3+1]=p.y;S[i*3+2]=p.z;}
 const ix=g.index?Array.from(g.index.array):Array.from({length:P.count},(_,i)=>i),keep:number[]=[],cut:number[][]=[];
 const lo=box.min.toArray(),hi=box.max.toArray();
 for(let t=0;t+2<ix.length;t+=3){
  let apart=false;
  for(let a=0;a<3&&!apart;a++){const u=S[ix[t]!*3+a]!,v=S[ix[t+1]!*3+a]!,w=S[ix[t+2]!*3+a]!;if(Math.max(u,v,w)<=lo[a]!||Math.min(u,v,w)>=hi[a]!)apart=true;}
  if(apart)keep.push(ix[t]!,ix[t+1]!,ix[t+2]!);else cut.push([ix[t]!,ix[t+1]!,ix[t+2]!]);
 }
 if(!cut.length)return;
 const names=Object.keys(g.attributes),extra:Record<string,number[]>={};for(const n of names)extra[n]=[];
 const vert=(i:number):V=>{const o:V={s:[S[i*3]!,S[i*3+1]!,S[i*3+2]!]};for(const n of names){const A=g.attributes[n] as T.BufferAttribute,v:number[]=[];for(let k=0;k<A.itemSize;k++)v.push(A.getComponent(i,k));o[n]=v;}return o;};
 const mix=(a:V,b:V,t:number):V=>{const o:V={};for(const n in a)o[n]=a[n]!.map((x,k)=>x+(b[n]![k]!-x)*t);return o;};
 let count=P.count;
 const emit=(poly:V[])=>{for(let i=1;i+1<poly.length;i++)for(const v of [poly[0]!,poly[i]!,poly[i+1]!]){for(const n of names)extra[n]!.push(...v[n]!);keep.push(count++);}};
 for(const tri of cut){
  let poly=tri.map(vert);
  for(let a=0;a<3&&poly.length>2;a++)for(const side of [-1,1]){
   if(poly.length<3)break;
   const at=side<0?lo[a]!:hi[a]!,d=(v:V)=>side*(v.s![a]!-at); // >0: outside this face
   const out:V[]=[],inn:V[]=[];
   for(let i=0;i<poly.length;i++){const u=poly[i]!,w=poly[(i+1)%poly.length]!,du=d(u),dw=d(w);
    (du>0?out:inn).push(u);if((du>0)!==(dw>0)){const q=mix(u,w,du/(du-dw));out.push(q);inn.push(q);}}
   if(out.length>2)emit(out);
   poly=inn;
  }
 }
 const r=new T.BufferGeometry();
 for(const n of names){const A=g.attributes[n] as T.BufferAttribute,arr=new Float32Array(count*A.itemSize);
  for(let i=0;i<A.count;i++)for(let k=0;k<A.itemSize;k++)arr[i*A.itemSize+k]=A.getComponent(i,k);
  arr.set(extra[n]!,A.count*A.itemSize);r.setAttribute(n,new T.BufferAttribute(arr,A.itemSize));}
 r.setIndex(keep);r.boundingSphere=g.boundingSphere?.clone()??null;return r;
}

/** Canopy frame as the pilot sees it. z = where the windscreen arch stands ahead of the eye, m; lean = how far its feet sit
 * ahead of (+) or behind (-) its top; w = frame width; post = half-spacing at the top and bottom of the two uprights of a
 * flat-pane windscreen (older types), with how far ahead their feet stand. Types with a one-piece bubble have none. */
export type Arch={z:number;lean?:number;w?:number;deep?:number;post?:[top:number,foot:number,ahead:number];col?:number;rivets?:boolean;/** side-by-side cabins: uprights, as fractions of the half width, and how square the frame is */ cols?:number[];square?:number};
const BUBBLE=new Set(['f16a','f16b','f16c','f16d','f22','j20','su57']);
const FLAT:Arch={z:.56,w:.05,post:[.1,.15,.34],rivets:true},CURVED:Arch={z:.62,w:.042};
const ARCHES:Record<string,Arch>={
 // one frame across both seats
 su24:{z:.6,w:.06,deep:.03,cols:[0],square:2.6,col:0x39484a,rivets:true},su34:{z:.62,w:.055,deep:.03,cols:[0],square:2.6},f111:{z:.6,w:.055,deep:.03,cols:[0],square:2.4},a6:{z:.6,w:.05,deep:.03,cols:[-.42,.42],square:2.6},strike88:{z:.6,w:.05,deep:.03,cols:[-.42,.42],square:2.6},
 t4:{z:.6,w:.06,deep:.035,cols:[-.5,0,.5],square:4,col:0x3f5f5c,rivets:true},tu22m:{z:.6,w:.065,deep:.035,cols:[-.62,-.2,.2,.62],square:4,col:0x46545a,rivets:true},h6k:{z:.6,w:.065,deep:.035,cols:[-.6,-.2,.2,.6],square:5,rivets:true},h6n:{z:.6,w:.065,deep:.035,cols:[-.6,-.2,.2,.6],square:5,rivets:true},
 b1b:{z:.62,w:.06,deep:.035,cols:[-.66,0,.66],square:3.4},b2:{z:.66,w:.07,deep:.04,cols:[-.68,0,.68],square:3},b21:{z:.66,w:.075,deep:.04,cols:[0],square:3},
 // flat armoured centre pane between two uprights
 mig15:{z:.5,w:.055,deep:.03,lean:.03,post:[.085,.125,.3],col:0x3a4344,rivets:true},mig17:{z:.5,w:.055,deep:.03,lean:.03,post:[.085,.125,.3],col:0x3a4344,rivets:true},
 mig19:{...FLAT,z:.52,col:0x3a4344},mig21:{...FLAT,col:0x39484a},mig23:{...FLAT,col:0x39484a},mig25:{...FLAT,col:0x39484a},mig27:{...FLAT,col:0x39484a},mig31:{...FLAT,col:0x39484a},
 su7:{...FLAT,col:0x39484a},su9:{...FLAT,col:0x39484a},su15:{...FLAT,col:0x39484a},su17:{...FLAT,col:0x39484a},su25:{...FLAT,w:.065,deep:.03,col:0x39484a},tu128:FLAT,yak38:{...FLAT,col:0x39484a},
 f86:{z:.54,w:.045,post:[.1,.15,.32]},f100:FLAT,f101:FLAT,f102:{...FLAT,post:[.012,.012,.4]},f106:{...FLAT,post:[.012,.012,.4]},f104:FLAT,f105:FLAT,f8:FLAT,a4:FLAT,a7:FLAT,f4e:{...FLAT,post:[.12,.16,.36]},f5e:CURVED,
 f117:{z:.56,w:.085,deep:.03,post:[.115,.17,.42]},yf12:{z:.58,w:.06,deep:.03,post:[.014,.014,.42]},
 f14d:{z:.6,w:.05,post:[.13,.17,.36]},meteorf8:{z:.5,w:.05,post:[.1,.14,.3]},mirage3c:FLAT,tornado:FLAT,
 // single curved windscreen behind one arch
 f15a:{z:.62,w:.05,lean:-.02},f15c:{z:.62,w:.05,lean:-.02},f15e:{z:.62,w:.05,lean:-.02},f15ex:{z:.62,w:.05,lean:-.02},
 su27:{z:.64,w:.05,col:0x33403f},su33:{z:.64,w:.05,col:0x33403f},su30:{z:.64,w:.05,col:0x2c3338},su35:{z:.64,w:.045},mig29:{z:.6,w:.05,col:0x33403f},
 f35a:{z:.5,w:.034,deep:.02},f35b:{z:.5,w:.034,deep:.02},f35c:{z:.5,w:.034,deep:.02},
};
export const archOf=(id:string):Arch|undefined=>BUBBLE.has(id)?undefined:ARCHES[id]??ARCHES[HERITAGE_BASE[id]??'']??CURVED;

/** Height of the cockpit rail under the eye, m: low on bubble canopies, about shoulder height on the older narrow ones. */
export const railOf=(id:string,sill=-.3)=>Math.max(sill+.02,BUBBLE.has(id)?-.235:archOf(id)?.post?-.125:-.165);

/** Flat section swept along a run of points: inner face, chamfers, two edges, rivet heads. `side` = frame width direction. */
function strip(pts:T.Vector3[],side:T.Vector3,inward:(p:T.Vector3)=>T.Vector3,wide:number,deep:number,rivets:boolean,closedEnds=false):T.BufferGeometry[]{
 const pos:number[]=[],ix:number[]=[],ring=[[-.5,0],[-.5,.6],[-.38,1],[.38,1],[.5,.6],[.5,0]] as const,R=ring.length;
 const nor=pts.map(p=>inward(p));
 pts.forEach((p,i)=>{for(const [u,v] of ring){const q=p.clone().addScaledVector(side,u*wide).addScaledVector(nor[i]!,v*deep);pos.push(q.x,q.y,q.z);}});
 for(let i=0;i+1<pts.length;i++)for(let j=0;j<R-1;j++){const a=i*R+j,b=a+1,d=a+R,e=d+1;ix.push(a,b,d,b,e,d);}
 if(closedEnds)for(const i of [0,pts.length-1])for(let j=1;j<R-1;j++)ix.push(i*R,i*R+j,i*R+j+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);const flat=g.toNonIndexed();flat.computeVertexNormals();
 const list=[flat];
 if(rivets){let run=0;for(let i=0;i+1<pts.length;i++){const a=pts[i]!,b=pts[i+1]!,len=a.distanceTo(b);
  for(;run<len;run+=.03){const p=a.clone().lerp(b,run/len),n=nor[i]!;for(const u of [-.27,.27]){
   const t=b.clone().sub(a).normalize(),m=new T.Matrix4().makeBasis(t,new T.Vector3().crossVectors(n,t),n).setPosition(p.clone().addScaledVector(side,u*wide).addScaledVector(n,deep+.0006));
   const c=new T.CircleGeometry(.0026,6).applyMatrix4(m).toNonIndexed();c.deleteAttribute('uv');list.push(c);}}
  run-=len;}}
 return list;
}

export type CutSpec={id:string;low?:boolean;/** only clear the skin out of this box: the cockpit model brings its own sides, glass and frames */ tub?:Box};
/** Apply to the seat's aircraft; returns the undo and the arch the mirrors hang on. */
export function cabinCut(seat:T.Object3D,hinge:T.Object3D|undefined,depth:number,o:CutSpec):{arch?:T.Vector3[];dispose():void}{
 const undo:(()=>void)[]=[],root=seat.parent;if(!root)return {dispose(){}};
 const fit=seat.userData.cabinFit as CabinFit|undefined;
 root.updateWorldMatrix(true,true);
 const toSeat=new T.Matrix4().copy(seat.matrixWorld).invert();
 // ---- skin: a box as wide as the tub, from behind the seat to just past the back of the panel, up to the top of the shield
 const clearOut=(boxes:Box[])=>root.traverse(x=>{
   const mesh=x as T.Mesh;if(!mesh.isMesh||!mesh.visible||mesh.userData.genericCabin||(mesh as unknown as T.SkinnedMesh).isSkinnedMesh)return;
   const mat=mesh.material as T.Material;if(Array.isArray(mesh.material)||mat.transparent)return;
   for(let p:T.Object3D|null=mesh;p&&p!==root;p=p.parent)if(p===seat||p===hinge||p.userData.role==='lodfar'||p.name==='far'||/^(cockpit|coaming)/.test(p.name))return;
   if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
   const s=mesh.geometry.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);if(s.distanceToPoint(seat.getWorldPosition(new T.Vector3()))>1.2)return;
   const old=mesh.geometry;let g:T.BufferGeometry=old;
   for(const b of boxes){mesh.geometry=g;const n=outside(mesh,toSeat,b);if(n){if(g!==old)g.dispose();g=n;}}
   mesh.geometry=g;if(g!==old)undo.push(()=>{mesh.geometry=old;g.dispose();});
  });
 if(o.tub){clearOut([o.tub]);return {dispose(){while(undo.length)undo.pop()!();}};}
 if(fit){
  const wide=Math.min(.62,Math.max(.3,Math.abs(fit.wallR)))+.01,left=Math.min(.62,Math.max(.3,fit.wallL))+.01;
  const boxes:Box[]=[{min:new T.Vector3(fit.other?fit.wallR:-wide,fit.floor-.02,-.5),max:new T.Vector3(left,Math.max(-.02,fit.sill+.01),depth+.1)}];
  // and the wedge the pilot looks through over the glare shield: nothing of the airframe may stand in front of the sight
  boxes.push({min:new T.Vector3(-.24,-.2,-.3),max:new T.Vector3(.24,.2,depth+.06)});
  clearOut(boxes);
 }
 // ---- cockpit sides: padded sill rail and lining from behind the seat to the foot of the windscreen, closing in ahead of
 // the board. The tub built with the exterior stops short, and below elbow height one looked straight out of the aircraft.
 const rail=railOf(o.id,fit?.sill);
 if(fit){
  const pos:number[]=[],ix:number[]=[],col:number[]=[],N=18,deep=rail-fit.sill;
  for(const [wx,sg] of [[fit.wallL,1],[fit.wallR,-1]] as const){
   const b0=pos.length/3,ring:[number,number,number][]=[[.07,-.012,.9],[.045,.008,1.2],[.004,.012,1.3],[-.02,.002,1],[-.026,-.018,.6],[-.014,-.032,.45],[-.008,-.036,.8],[-.004,-deep*.55,.95],[-.004,-deep-.1,.55]];
   for(let i=0;i<=N;i++){const z=-.5+1.55*i/N,t=Math.max(0,(z-.4)/.65),x=Math.abs(wx)*(1-.26*t*t);for(const [u,v,k] of ring){pos.push(sg*(x+u),rail+v-.03*t*t,z);const c=k*.02;col.push(c,c*1.06,c*1.1);}}
   const R=ring.length;for(let i=0;i<N;i++)for(let j=0;j<R-1;j++){const a=b0+i*R+j,b=a+1,d=a+R,e=d+1;ix.push(a,b,d,b,e,d);}
  }
  const g0=new T.BufferGeometry();g0.setAttribute('position',new T.Float32BufferAttribute(pos,3));g0.setAttribute('color',new T.Float32BufferAttribute(col,3));g0.setIndex(ix);g0.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,side:T.DoubleSide}),mesh=new T.Mesh(g0,m);mesh.name='cockpit-interior-sides';seat.add(mesh);
  undo.push(()=>{mesh.removeFromParent();g0.dispose();m.dispose();});
 }
 // ---- glazing and frames
 let archPts:T.Vector3[]|undefined;
 const shell=hinge?hinge.parent??hinge:seat.userData.seatAs||fit?.other?root:undefined,near=!hinge&&seat.getWorldPosition(new T.Vector3());
 if(shell){
  const clear=new T.MeshStandardMaterial({color:0xdfeaf0,roughness:.04,metalness:0,transparent:true,opacity:.035,depthWrite:false,side:T.DoubleSide,envMapIntensity:.9});
  undo.push(()=>clear.dispose());
  const glass:T.Mesh[]=[],opaque:T.Mesh[]=[],both=new T.MeshBasicMaterial({side:T.DoubleSide});
  shell.traverse(x=>{
   const m=x as T.Mesh;if(!m.isMesh||Array.isArray(m.material)||!m.visible||(m as unknown as T.SkinnedMesh).isSkinnedMesh)return;
   if(near){if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();if(m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld).distanceToPoint(near)>(fit?.other?1.4:.8))return;}
   for(let p:T.Object3D|null=x;p;p=p.parent)if(/^cockpit-interior/.test(p.name)||p===seat)return;
   if((m.material as T.Material).transparent){
    const t=new T.Mesh(m.geometry,both);t.matrixWorld.copy(m.matrixWorld);t.matrixAutoUpdate=false;glass.push(t);
    const old=m.material;m.material=clear;undo.push(()=>{m.material=old;});
   }else opaque.push(m);
  });
  const sill=rail;
  // drop the outside tubes, rims and rivet beads ahead of the pilot and above the sill: from here they are fat pipes
  const v=new T.Vector3(),mx=new T.Matrix4();
  for(const m of opaque){
   const g=m.geometry as T.BufferGeometry,Q=g.attributes.position as T.BufferAttribute|undefined;if(!Q)continue;mx.multiplyMatrices(toSeat,m.matrixWorld);
   const out=new Uint8Array(Q.count);for(let i=0;i<Q.count;i++){v.fromBufferAttribute(Q,i).applyMatrix4(mx);out[i]=v.y>Math.min(sill,fit?.sill??0)-.16&&v.z>-.1&&v.z<(near?1.1:o.id==='yf12'?2.6:1.6)&&(!near||(v.x>(fit?.other?fit.wallR-.1:-.7)&&v.x<(fit?.other?fit.wallL+.1:.7)))?1:0;}
   const ix=g.index?Array.from(g.index.array):Array.from({length:Q.count},(_,i)=>i),keep:number[]=[];
   for(let t=0;t+2<ix.length;t+=3){const a=ix[t]!,b=ix[t+1]!,c=ix[t+2]!;if(out[a]!+out[b]!+out[c]!<2)keep.push(a,b,c);}
   if(keep.length===ix.length)continue;
   const n=new T.BufferGeometry();for(const k of Object.keys(g.attributes))n.setAttribute(k,g.attributes[k]!);n.setIndex(keep);m.geometry=n;undo.push(()=>{m.geometry=g;n.dispose();});
  }
  const A=archOf(o.id);
  if(A&&!fit?.other){
   // follow the glass: rays from the middle of the arch's own plane out to the glazing
   const ray=new T.Raycaster(),N=o.low?16:36,half=fit?Math.max(.26,Math.min(fit.wallL,-fit.wallR)):.36,pts:T.Vector3[]=[],wide=A.w??.045,deep=A.deep??.02,lean=A.lean??0;
   const seatQ=new T.Quaternion();seat.getWorldQuaternion(seatQ);
   const hitAt=(z:number,a:number)=>{const c=new T.Vector3(0,sill,z);ray.set(seat.localToWorld(c.clone()),new T.Vector3(Math.cos(a),Math.sin(a),0).applyQuaternion(seatQ).normalize());ray.far=.9;
    const h=ray.intersectObjects(glass,false)[0];return h?h.distance:undefined;};
   let z=A.z;while(z>.36&&(hitAt(z,Math.PI/2)??0)<.2)z-=.03;
   for(let i=0;i<=N;i++){
    const a=Math.PI*(i/N),back=lean*(1-Math.sin(a)),e=hitAt(z+back,Math.min(Math.PI-.04,Math.max(.04,a)));
    const oval=1/Math.hypot(Math.cos(a)/half,Math.sin(a)/.34),r=Math.min(half*1.25,e??oval);
    pts.push(new T.Vector3(Math.cos(a)*(r-.008),sill+Math.sin(a)*(r-.008),z+back));
   }
   // smooth ray noise from faceted panes
   for(let n=0;n<2;n++)for(let i=1;i<N;i++)pts[i]!.lerp(pts[i-1]!.clone().add(pts[i+1]!).multiplyScalar(.5),.5);
   // low canopies: keep the crown clear of the sight line
   const crown=Math.max(...pts.map(p=>p.y))-sill,up=Math.max(1,.335/crown);for(const p of pts)p.y=sill+(p.y-sill)*up;
   pts[0]!.y-=.06;pts[N]!.y-=.06;archPts=pts;
   const mid=new T.Vector3(0,sill+.08,z),inw=(p:T.Vector3)=>mid.clone().setZ(p.z).sub(p).normalize(),geos=strip(pts,new T.Vector3(0,0,1),inw,wide,deep,!!A.rivets&&!o.low);
   if(A.post){
    const [top,foot,ahead]=A.post,topY=Math.max(...pts.map(p=>p.y));
    for(const u of top<.05?[0]:[-1,1]){
     // from the arch down and forward to the deck ahead of the glare shield
     let best=pts[0]!;for(const p of pts)if(p.y>mid.y&&Math.abs(p.x-u*top)<Math.abs(best.x-u*top))best=p;
     const a=new T.Vector3(u*top,Math.min(topY,best.y)-.004,z+.01),b=new T.Vector3(u*foot,sill-.02,z+ahead),run=Array.from({length:7},(_,i)=>a.clone().lerp(b,i/6).add(new T.Vector3(0,.018*Math.sin(Math.PI*i/6),0)));
     const d=b.clone().sub(a).normalize(),side=new T.Vector3(1,0,0),n=new T.Vector3().crossVectors(d,side).normalize();if(n.z>0)n.negate();
     geos.push(...strip(run,side,()=>n.clone(),wide*.62,deep*.9,false,true));
    }
   }
   const mat=new T.MeshStandardMaterial({color:A.col??0x1e2122,roughness:.7,metalness:.15,side:T.DoubleSide}),g=mergeGeometries(geos,false)!;for(const q of geos)q.dispose();
   const mesh=new T.Mesh(g,mat);mesh.name='cockpit-interior-frames';seat.add(mesh);undo.push(()=>{mesh.removeFromParent();g.dispose();mat.dispose();});
  }
  both.dispose();
 }
 const B=archOf(o.id);
 if(B?.cols&&fit?.other){
  // flight deck: a squared frame from sill to sill across both seats, uprights running forward to the deck
  const cx=(fit.wallL+fit.wallR)/2,half=(fit.wallL-fit.wallR)/2*.985,rise=.44,n=B.square??3,N=o.low?24:48,z=B.z,wide=B.w??.055,deep=B.deep??.03;
  const at=(a:number)=>{const c=Math.cos(a),s=Math.sin(a);return new T.Vector3(cx+Math.sign(c)*Math.abs(c)**(2/n)*half,rail+Math.abs(s)**(2/n)*rise,z);};
  const pts=Array.from({length:N+1},(_,i)=>at(Math.PI*i/N));pts[0]!.y-=.08;pts[N]!.y-=.08;archPts=pts;
  const mid=new T.Vector3(cx,rail+.1,z),geos=strip(pts,new T.Vector3(0,0,1),p=>mid.clone().sub(p).normalize(),wide,deep,!!B.rivets&&!o.low);
  for(const u of B.cols){
   const x=cx+u*half,y=rail+rise*(1-Math.abs(u)**n)**(1/n),a=new T.Vector3(x,y-.005,z+.01),b=new T.Vector3(cx+(x-cx)*1.03,rail-.03,z+.42),run=Array.from({length:7},(_,i)=>a.clone().lerp(b,i/6).add(new T.Vector3(0,.02*Math.sin(Math.PI*i/6),0)));
   const d=b.clone().sub(a).normalize(),side=new T.Vector3(1,0,0),nn=new T.Vector3().crossVectors(d,side).normalize();if(nn.z>0)nn.negate();
   geos.push(...strip(run,side,()=>nn.clone(),wide*.72,deep*.9,false,true));
  }
  const mat=new T.MeshStandardMaterial({color:B.col??0x1e2122,roughness:.7,metalness:.15,side:T.DoubleSide}),g=mergeGeometries(geos,false)!;for(const q of geos)q.dispose();
  const mesh=new T.Mesh(g,mat);mesh.name='cockpit-interior-frames';seat.add(mesh);undo.push(()=>{mesh.removeFromParent();g.dispose();mat.dispose();});
 }
 return {arch:archPts,dispose(){while(undo.length)undo.pop()!();}};
}
