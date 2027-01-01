/** Solid front panel for the gallery seat. The flat canvas page (one quad with the
 * whole 864×288 face painted on it) read as a poster: no depth, no glass, no
 * light. This builds the same face as real hardware instead:
 *  - the panel sheet is cut around every dial and screen and lit by the sun,
 *  - each round dial sits in its own well with a dark wall, the painted face at
 *    the bottom and a cover glass on top that reflects the sky,
 *  - screens are recessed behind their bezels with an anti-glare glass,
 *  - the outer wings fold toward the pilot and the whole panel leans back a
 *    little, as on the real aircraft, and the glare shield is a rounded coaming.
 * The live canvas still carries every needle and page (one texture, one upload
 * per tick), so the readouts stay driven by the game's own flight data.
 * Geometry is built once per seat: about 3–6k triangles, two textures. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {W,H,box,type Inst} from './galleryCabinFaces';

const ROUND=new Set(['asi','alt','adi','hsi','vsi','turn','mach','mini','clock','rwr','eng','aoa','gm','uap','kus','fuelq','gau','comp']);
const SCREEN=new Set(['mfd','wide','edp','lcd','text','tape']);

/** Fold lines (artwork px, group-local x = x-432), fold angle and lean (rad). */
export type Fold={left:number;right:number;a:number;lean:number};

/** Pick fold lines between instruments: from the sub-panel edges when the layout
 * has a centre plate, otherwise the clear vertical gap nearest ±210 px. */
export function chooseFold(inst:Inst[],plates:[number,number,number,number][]):Fold{
 const spans=inst.map(i=>{const [x0,,x1]=box(i);return [x0-432,x1-432] as const;});
 const clear=(x:number)=>spans.every(([a,b])=>x<=a-3||x>=b+3);
 const pick=(side:-1|1)=>{
  // centre-plate edges first
  for(const [px,,pw] of plates){
   const l=px-432,r=px+pw-432;
   if(l<-120&&r>120){const e=side<0?l-6:r+6;if(Math.abs(e)<360&&clear(e))return e;}
  }
  let best=NaN;
  for(let d=0;d<=140;d+=2)for(const s of [1,-1]){const x=side*(210+s*d);if(clear(x)){best=x;break;}}
  return best;
 };
 const left=pick(-1),right=pick(1);
 return {left:isNaN(left)?-999:left,right:isNaN(right)?999:right,a:.38,lean:.14};
}

/** Bend a point (and normal) built flat in group-local px onto the folded panel. */
function bender(f:Fold){
 const ca=Math.cos(f.a),sa=Math.sin(f.a),cl=Math.cos(f.lean),sl=Math.sin(f.lean);
 return (p:T.Vector3,n?:T.Vector3)=>{
  for(const [hinge,s] of [[f.left,-1],[f.right,1]] as const){
   const u=s*(p.x-hinge);
   if(u>0){
    const w=p.z;p.x=hinge+s*(u*ca-w*sa);p.z=u*sa+w*ca;
    if(n){const nu=s*n.x,nw=n.z;n.x=s*(nu*ca-nw*sa);n.z=nu*sa+nw*ca;}
   }
  }
  // lean: the top edge (y=0) stays, the lower panel comes toward the pilot
  const v=-p.y,z=p.z;p.y=-v*cl+z*sl;p.z=v*sl+z*cl;
  if(n){const nv=-n.y,nz=n.z;n.y=-nv*cl+nz*sl;n.z=nv*sl+nz*cl;}
 };
}

/** Split every triangle that crosses the plane x=h (mesh-local) so a fold there
 * bends it instead of leaving a straight chord (a wide box would otherwise swing
 * its whole face in front of the panel). Works on non-indexed geometry. */
function splitAtX(g:T.BufferGeometry,h:number):T.BufferGeometry{
 const src=g.index?g.toNonIndexed():g,P=src.attributes.position as T.BufferAttribute,names=Object.keys(src.attributes);
 let crosses=false;
 for(let i=0;i<P.count&&!crosses;i+=3){const a=P.getX(i)-h,b=P.getX(i+1)-h,c=P.getX(i+2)-h;if((a<0||b<0||c<0)&&(a>0||b>0||c>0))crosses=true;}
 if(!crosses)return src;
 const out:Record<string,number[]>={};for(const n of names)out[n]=[];
 const get=(n:string,i:number)=>{const A=src.attributes[n] as T.BufferAttribute,v:number[]=[];for(let k=0;k<A.itemSize;k++)v.push(A.array[i*A.itemSize+k] as number);return v;};
 type V=Record<string,number[]>;
 const vert=(i:number):V=>{const v:V={};for(const n of names)v[n]=get(n,i);return v;};
 const mix=(a:V,b:V,t:number):V=>{const v:V={};for(const n of names)v[n]=a[n]!.map((x,k)=>x+(b[n]![k]!-x)*t);return v;};
 const push=(...vs:V[])=>{for(const v of vs)for(const n of names)out[n]!.push(...v[n]!);};
 for(let i=0;i<P.count;i+=3){
  const v=[vert(i),vert(i+1),vert(i+2)],d=v.map(x=>x.position![0]!-h);
  const neg=d.map(x=>x<0),np=neg.filter(Boolean).length;
  if(np===0||np===3){push(...v);continue;}
  // the lone vertex (one side) and the pair (other side), kept in winding order
  const lone=np===1?neg.indexOf(true):neg.indexOf(false);
  const a=v[lone]!,b=v[(lone+1)%3]!,c=v[(lone+2)%3]!,da=d[lone]!,db=d[(lone+1)%3]!,dc=d[(lone+2)%3]!;
  const ab=mix(a,b,da/(da-db)),ac=mix(a,c,da/(da-dc));
  push(a,ab,ac, ab,b,c, ab,c,ac);
 }
 const r=new T.BufferGeometry();
 for(const n of names){const A=src.attributes[n] as T.BufferAttribute;r.setAttribute(n,new T.BufferAttribute(new Float32Array(out[n]!),A.itemSize));}
 return r;
}

/** Apply the fold to every mesh under `root` (geometry is unique per seat). */
export function foldMeshes(root:T.Object3D,f:Fold){
 if(f.a===0&&f.lean===0)return;
 const bend=bender(f),p=new T.Vector3(),n=new T.Vector3();
 root.traverse(o=>{
  const m=o as T.Mesh;if(!m.isMesh||o===root)return;
  // geometry positions in root space: the mesh's transform relative to root
  const mat=new T.Matrix4(),q:T.Object3D[]=[];for(let x:T.Object3D|null=m;x&&x!==root;x=x.parent)q.unshift(x);
  for(const x of q){x.updateMatrix();mat.multiply(x.matrix);}
  const inv=mat.clone().invert();
  let g=m.geometry;
  for(const hinge of [f.left,f.right]){
   if(Math.abs(hinge)>900)continue;
   // hinge in mesh-local x (meshes here are only translated/scaled, never rotated about y)
   const hl=new T.Vector3(hinge,0,0).applyMatrix4(inv).x,ng=splitAtX(g,hl);
   if(ng!==g){if(g!==m.geometry)g.dispose();g=ng;}
  }
  if(g!==m.geometry){m.geometry.dispose();m.geometry=g;}
  const P=g.attributes.position as T.BufferAttribute,N=g.attributes.normal as T.BufferAttribute|undefined;
  const nm=new T.Matrix3().getNormalMatrix(mat),nmi=new T.Matrix3().getNormalMatrix(inv);
  for(let i=0;i<P.count;i++){
   p.fromBufferAttribute(P,i).applyMatrix4(mat);
   if(N)n.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();
   bend(p,N?n:undefined);
   p.applyMatrix4(inv);P.setXYZ(i,p.x,p.y,p.z);
   if(N){n.applyMatrix3(nmi).normalize();N.setXYZ(i,n.x,n.y,n.z);}
  }
  P.needsUpdate=true;if(N)N.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();
 });
}

/** Soft crescent glare for cover glasses (sky above the canopy bow). */
function glareTex(make:()=>HTMLCanvasElement,round:boolean){
 const cv=make();cv.width=cv.height=128;const c=cv.getContext('2d')!;
 if(round){
  const g=c.createRadialGradient(46,30,4,64,64,74);
  g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.35,'rgba(225,236,248,.16)');g.addColorStop(.62,'rgba(200,215,230,0)');g.addColorStop(1,'rgba(160,180,200,.10)');
  c.fillStyle=g;c.beginPath();c.arc(64,64,64,0,Math.PI*2);c.fill();
 }else{
  const g=c.createLinearGradient(0,0,128,128);
  g.addColorStop(0,'rgba(230,240,255,.22)');g.addColorStop(.32,'rgba(230,240,255,.05)');g.addColorStop(.55,'rgba(230,240,255,0)');g.addColorStop(1,'rgba(230,240,255,.06)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
 }
 const t=new T.CanvasTexture(cv as any);t.colorSpace=T.SRGBColorSpace;return t;
}

/** UVs from artwork px for flat geometry already placed at group-local (x-432, -y). */
function faceUV(g:T.BufferGeometry){
 const P=g.attributes.position as T.BufferAttribute,uv=new Float32Array(P.count*2);
 for(let i=0;i<P.count;i++){uv[i*2]=(P.getX(i)+W/2)/W;uv[i*2+1]=1+P.getY(i)/H;}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));return g;
}

export type Panel3d={group:T.Group;dispose():void};
export type Poly=[number,number][];

/** Panel polygons in artwork px: explicit, one per sub-plate, or the whole face. */
export function outlineOf(shape:{outline:'plates'|Poly[]}|undefined,plates:[number,number,number,number][]):Poly[]{
 if(!shape)return [[[0,0],[W,0],[W,H],[0,H]]];
 if(shape.outline==='plates')return plates.map(([x,y,w,h])=>[[x-4,y-4],[x+w+4,y-4],[x+w+4,y+h+4],[x-4,y+h+4]]);
 return shape.outline;
}
/** Keep the part of a polygon with x in [x0,x1) (Sutherland–Hodgman on two vertical lines). */
function clipX(poly:Poly,x0:number,x1:number):Poly{
 const cut=(pts:Poly,inside:(p:[number,number])=>boolean,at:number):Poly=>{
  const out:Poly=[];
  for(let i=0;i<pts.length;i++){const a=pts[i]!,b=pts[(i+1)%pts.length]!,ia=inside(a),ib=inside(b);
   if(ia)out.push(a);
   if(ia!==ib){const t=(at-a[0])/(b[0]-a[0]);out.push([at,a[1]+(b[1]-a[1])*t]);}}
  return out;
 };
 return cut(cut(poly,p=>p[0]>=x0,x0),p=>p[0]<=x1,x1);
}
function inside(poly:Poly,x:number,y:number){
 let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i]!,[xj,yj]=poly[j]!;
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;
}

/** Build the cut, recessed and glazed panel in group-local artwork px (z toward the pilot). */
export function panel3d(inst:Inst[],live:T.MeshBasicMaterial,make:()=>HTMLCanvasElement,fold:Fold,opt:{gloss?:number;outline?:Poly[]}={}):Panel3d{
 const map=live.map!;
 const group=new T.Group();group.name='gallery-panel3d';
 const own:T.Material[]=[],geos:T.BufferGeometry[]=[],texs:T.Texture[]=[];
 // geometry is gathered per material and merged at the end: a handful of draw calls for the whole panel (phones)
 const bins=new Map<T.Material,{gs:T.BufferGeometry[];name:string;order:number}>();
 const add=(g:T.BufferGeometry,m:T.Material,name='',order=0)=>{let b=bins.get(m);if(!b)bins.set(m,b={gs:[],name,order});b.gs.push(g);};
 // painted sheet metal: lit, with a little self light so the art never goes black in shade
 const sheet=new T.MeshStandardMaterial({map,roughness:.78-(opt.gloss??0),metalness:.08,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16});
 // dial faces: matte, a touch more self light (luminous paint, readable in the well's shade)
 const dialMat=new T.MeshStandardMaterial({map,roughness:.9,metalness:0,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.3});
 const wall=new T.MeshStandardMaterial({color:0x0b0d0e,roughness:.7,metalness:.2,side:T.BackSide,vertexColors:true});
 const gR=glareTex(make,true),gS=glareTex(make,false);texs.push(gR,gS);
 const coverGlass=new T.MeshStandardMaterial({color:0x8fa3b4,roughness:.04,metalness:0,transparent:true,opacity:.1,depthWrite:false,envMapIntensity:1.4});
 const glareR=new T.MeshBasicMaterial({map:gR,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.55});
 const glareS=new T.MeshBasicMaterial({map:gS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.6});
 const rubber=new T.MeshStandardMaterial({color:0x0d0e0e,roughness:.95,metalness:0,side:T.DoubleSide});
 own.push(sheet,dialMat,wall,coverGlass,glareR,glareS,rubber);

 // ---- panel sheet in three pieces (left wing, centre, right wing) cut round each unit ----
 type Hole={x:number;y:number;r?:number;w?:number;h?:number;cx:number};
 const holes:Hole[]=[];
 for(const i of inst){
  if(ROUND.has(i.k)&&'r' in i){holes.push({x:i.x,y:i.y,r:(i as any).r*1.02,cx:i.x-432});}
  else if(SCREEN.has(i.k)&&'w' in i){const a=i as any;holes.push({x:a.x,y:a.y,w:a.w,h:a.h,cx:a.x+a.w/2-432});}
 }
 const L=Math.max(-W/2,fold.left),R=Math.min(W/2,fold.right);
 const polys=(opt.outline??[[[0,0],[W,0],[W,H],[0,H]]]).map(p=>p.map(([x,y])=>[x-432,-y] as [number,number]));
 for(const poly of polys)for(const [x0,x1] of [[-W/2-60,L],[L,R],[R,W/2+60]] as const){
  if(x1-x0<1)continue;
  const piece=clipX(poly,x0,x1);if(piece.length<3)continue;
  const sh=new T.Shape(piece.map(([x,y])=>new T.Vector2(x,y)));
  for(const h of holes){
   const hy=h.r?-h.y:-h.y-h.h!/2;
   if(h.cx<x0||h.cx>=x1||!inside(poly,h.cx,hy))continue;
   const p=new T.Path();
   if(h.r)p.absarc(h.x-432,-h.y,h.r,0,Math.PI*2,true);
   else{const X=h.x-432,Y=-h.y;p.moveTo(X,Y);p.lineTo(X,Y-h.h!);p.lineTo(X+h.w!,Y-h.h!);p.lineTo(X+h.w!,Y);p.lineTo(X,Y);}
   sh.holes.push(p);
  }
  // each piece lies on one side of the folds, so it bends as a rigid plate
  add(faceUV(new T.ShapeGeometry(sh,28)),sheet,'gallery-glass');
 }

 // ---- wells, faces and glasses ----
 const wallShade=(g:T.BufferGeometry,depth:number)=>{
  const P=g.attributes.position as T.BufferAttribute,c=new Float32Array(P.count*3);
  for(let i=0;i<P.count;i++){const k=.35+.65*(1+P.getZ(i)/depth);c.set([k,k,k],i*3);}
  g.setAttribute('color',new T.BufferAttribute(c,3));return g;
 };
 for(const i of inst){
  if(ROUND.has(i.k)&&'r' in i){
   const r=(i as any).r as number,R=r*1.02,d=Math.max(5,Math.min(15,r*.32)),X=i.x-432,Y=-i.y,seg=Math.max(20,Math.min(40,Math.round(r*.8)));
   add(wallShade(new T.CylinderGeometry(R,R,d,seg,1,true).rotateX(Math.PI/2).translate(X,Y,-d/2),d),wall);
   add(faceUV(new T.CircleGeometry(R,seg).translate(X,Y,-d)),dialMat,'gallery-dial');
   add(new T.CircleGeometry(R,seg).translate(X,Y,1.5),coverGlass,'',2);
   add(new T.CircleGeometry(R*.98,seg).translate(X,Y,1.8),glareR,'',3);
  }else if(SCREEN.has(i.k)&&'w' in i){
   const a=i as any,X=a.x-432,Y=-a.y,w=a.w as number,h=a.h as number,d=i.k==='mfd'||i.k==='wide'?6:3;
   const walls=new T.BoxGeometry(w,h,d,1,1,1).translate(X+w/2,Y-h/2,-d/2);
   // drop the box's front (+z) and back (-z) faces: groups 4 and 5 → keep index range of the four sides
   const idx=walls.index!;walls.setIndex(Array.from(idx.array).slice(0,24));walls.clearGroups();
   add(wallShade(walls,d),wall);
   add(faceUV(new T.PlaneGeometry(w,h).translate(X+w/2,Y-h/2,-d)),live,'gallery-screen');
   add(new T.PlaneGeometry(w,h).translate(X+w/2,Y-h/2,1),coverGlass,'',2);
   add(new T.PlaneGeometry(w,h).translate(X+w/2,Y-h/2,1.3),glareS,'',3);
   // radar scopes wear a rubber viewing hood, deeper at the top against the sun
   if(i.k==='mfd'&&(a.page==='scope'))add(hood(X,Y,w,h),rubber);
  }
 }
 for(const [m,b] of bins){
  const list=b.gs.map(g=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();
   for(const k of Object.keys(n.attributes))if(!['position','normal','uv','color'].includes(k))n.deleteAttribute(k);
   if(!n.attributes.normal)n.computeVertexNormals();
   if(!n.attributes.uv)n.setAttribute('uv',new T.BufferAttribute(new Float32Array(n.attributes.position!.count*2),2));
   if(!n.attributes.color)n.setAttribute('color',new T.BufferAttribute(new Float32Array(n.attributes.position!.count*3).fill(1),3));
   return n;});
  const g=list.length===1?list[0]!:mergeGeometries(list,false)!;if(list.length>1)for(const x of list)x.dispose();
  const mesh=new T.Mesh(g,m);mesh.name=b.name;mesh.renderOrder=b.order;geos.push(g);group.add(mesh);
 }
 return {group,dispose(){for(const g of geos)g.dispose();for(const m of own)m.dispose();for(const t of texs)t.dispose();}};
}

/** Panel body behind the sheet: each outline polygon extruded back (px, z from -85 to -19). */
export function panelBody(outline:Poly[]){
 return outline.map(poly=>new T.ExtrudeGeometry(new T.Shape(poly.map(([x,y])=>new T.Vector2(x-432,-y))),{depth:66,bevelEnabled:false,steps:1}).translate(0,0,-85));
}

/** Flared rubber hood round a screen (top-left corner X,Y; px, z toward the pilot). */
function hood(X:number,Y:number,w:number,h:number){
 const i0=[[X-5,Y+5],[X+w+5,Y+5],[X+w+5,Y-h-5],[X-5,Y-h-5]];
 const o=[[X-18,Y+22,46],[X+w+18,Y+22,46],[X+w+14,Y-h-10,18],[X-14,Y-h-10,18]];
 const pos:number[]=[];
 for(let k=0;k<4;k++){const a=i0[k]!,b=i0[(k+1)%4]!,A=o[k]!,B=o[(k+1)%4]!;
  pos.push(a[0]!,a[1]!,3,b[0]!,b[1]!,3,B[0]!,B[1]!,B[2]!, a[0]!,a[1]!,3,B[0]!,B[1]!,B[2]!,A[0]!,A[1]!,A[2]!);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));g.computeVertexNormals();return g;
}

/** Rounded glare-shield coaming along the panel top (group-local px: x across,
 * y up from the panel's top edge, z toward the pilot), subdivided along x so it
 * follows the folded wings. */
export function coaming(width:number,overhang:number,thick:number,col:number){
 const o=overhang,t=thick,rad=Math.min(10,t*.45),s=new T.Shape();
 // profile drawn in (z, y)
 s.moveTo(-46,-3);s.lineTo(o-rad,-3);s.quadraticCurveTo(o+3,-3,o+3,rad-3);s.lineTo(o+1,t-rad);
 s.quadraticCurveTo(o-1,t+2,o-rad-8,t+2);s.lineTo(-46,t+8);s.lineTo(-46,-3);
 const e=new T.ExtrudeGeometry(s,{depth:width,steps:56,bevelEnabled:false,curveSegments:4});
 const g=e.index?e.toNonIndexed():e;
 const P=g.attributes.position as T.BufferAttribute,n=P.count,pos=new Float32Array(n*3);
 for(let i=0;i<n;i++){
  // (z,y,d) -> (x=d-width/2, y, z); the swap mirrors, so reverse each triangle's winding
  const j=i-i%3+(i%3===0?0:3-i%3);
  pos.set([P.getZ(j)-width/2,P.getY(j),P.getX(j)],i*3);
 }
 const out=new T.BufferGeometry();out.setAttribute('position',new T.BufferAttribute(pos,3));out.computeVertexNormals();
 const c=new Float32Array(n*3),{r,g:gg,b}=new T.Color().setHex(col); // linear, like every other vertex colour here
 for(let i=0;i<n;i++){const y=pos[i*3+1]!,k=y<0?.55:1;c.set([r*k,gg*k,b*k],i*3);}
 out.setAttribute('color',new T.BufferAttribute(c,3));
 e.dispose();if(g!==e)g.dispose();
 return out;
}

/** Top line of a glare shield across the panel, [x, y] in artwork px (y down, 0 = panel top). */
export type Crest=[number,number][];
/** Padded glare shield with its own top line, thickness and overhang, as a closed soft-edged body in group-local px.
 * The crest may rise over a sight or a radar scope and drop towards the sills; `over` may differ along the span. */
export function glareShield(crest:Crest,o:{over:number|((x:number)=>number);thick:number;col:number;back?:number;taper?:number;rise?:number;seam?:number}){
 const x0=crest[0]![0],x1=crest[crest.length-1]![0],N=72,back=o.back??70,taper=o.taper??1;
 const yAt=(x:number)=>{for(let i=1;i<crest.length;i++){const [a,b]=crest[i-1]!,[c,d]=crest[i]!;if(x<=c){const t=(x-a)/Math.max(1e-6,c-a),s=t*t*(3-2*t);return b+(d-b)*s;}}return crest[crest.length-1]![1];};
 const over=(x:number)=>typeof o.over==='number'?o.over:o.over(x),t=o.thick,r=t*.5;
 // section, from the underside at the panel round the padded nose to the top and away forward: [z, y] with y up from the crest
 // (the far end climbs a little to the foot of the windscreen, which also hides the nose skin from the seat)
 const rise=o.rise??0,section=(ov:number):[number,number][]=>[[-14,-t*.9],[ov-4,-t],[ov-1,-t*.94],[ov,-t*.8],[ov-t*.16,-t*.22],[ov-t*.3,-t*.06],[ov-t*.55,0],[10,t*.06],[-back*.5,t*.04+rise*.6],[-back,rise]];
 const M=section(0).length,pos:number[]=[],ix:number[]=[],col:number[]=[];
 const c=new T.Color().setHex(o.col),seam=new T.Color().setHex(o.seam??o.col);
 for(let i=0;i<=N;i++){const x=x0+(x1-x0)*i/N,y=yAt(x);section(over(x)).forEach(([z,v],j)=>{pos.push((x-432)*(z<-20?1+(taper-1)*Math.min(1,-z/back):1),-y*(z<-20?1-.5*-z/back:1)+v,z);
  // underside in its own shadow, a slightly worn lip, a stitched seam line behind the padded roll
  const k=j<2?.45:j<5?1:1.1;const q=j===5&&o.seam!==undefined?seam:c;col.push(q.r*k,q.g*k,q.b*k);});}
 for(let i=0;i<N;i++)for(let j=0;j<M-1;j++){const a=i*M+j,b=a+1,d=a+M,e=d+1;ix.push(a,d,b,b,d,e);}
 // end caps
 for(const i of [0,N]){const b=i*M;for(let j=1;j<M-1;j++)i?ix.push(b,b+j,b+j+1):ix.push(b,b+j+1,b+j);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);const f=g.toNonIndexed();f.computeVertexNormals();
 return f;
}
