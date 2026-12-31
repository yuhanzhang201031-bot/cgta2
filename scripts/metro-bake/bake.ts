import * as T from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
const b64=(b:ArrayBuffer)=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
(window as any).bake=async(id:string,near:string,far:string,ppm:number,cell:number)=>{
 const load=async(u:string)=>{const g=await new GLTFLoader().loadAsync(u);g.scene.updateMatrixWorld(true);return g.scene};
 const N=await load(near),F=await load(far),box=new T.Box3().setFromObject(N),size=box.getSize(new T.Vector3());
 const shift=new T.Matrix4().makeTranslation(-(box.min.x+box.max.x)/2,-Math.max(box.min.y,-.05),-(box.min.z+box.max.z)/2);
 // ---- near: one mesh per kind of surface, colour in the vertices
 const groups:Record<string,T.BufferGeometry[]>={plain:[],glass:[],lit:[]};const avg=new Map<any,T.Color>();
 const mean=(t:T.Texture)=>{let c=avg.get(t);if(!c){const k=document.createElement('canvas');k.width=k.height=1;const x=k.getContext('2d')!;x.drawImage(t.image as any,0,0,1,1);const d=x.getImageData(0,0,1,1).data;c=new T.Color().setRGB(d[0]/255,d[1]/255,d[2]/255,T.SRGBColorSpace);avg.set(t,c)}return c};
 const flat=(root:T.Object3D,put:(kind:string,g:T.BufferGeometry,m:T.MeshStandardMaterial)=>void)=>root.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;const mat=m.material as T.MeshStandardMaterial;let g=m.geometry.clone();g.applyMatrix4(m.matrixWorld).applyMatrix4(shift);if(m.matrixWorld.determinant()<0&&g.index){const a=g.index.array as any;for(let i=0;i<a.length;i+=3){const t=a[i];a[i]=a[i+1];a[i+1]=t}}
  const em=mat.emissive.getHex()!==0&&mat.emissiveIntensity>0;put(em?'lit':(mat.transparent||mat.roughness<.33||mat.metalness>.5)?'glass':'plain',g,mat)});
 flat(N,(k,g,mat)=>{const n=g.attributes.position.count,c=new Float32Array(n*3),base=mat.color.clone();if(mat.map)base.multiply(mean(mat.map));if(k==='lit')base.lerp(mat.emissive,.5);const vc=g.attributes.color as any;for(let i=0;i<n;i++){c[i*3]=base.r*(vc?vc.getX(i):1);c[i*3+1]=base.g*(vc?vc.getY(i):1);c[i*3+2]=base.b*(vc?vc.getZ(i):1)}
  for(const a of Object.keys(g.attributes))if(!['position','normal'].includes(a))g.deleteAttribute(a);if(!g.attributes.normal)g.computeVertexNormals();g.setAttribute('color',new T.BufferAttribute(c,3));if(!g.index)g=mergeVertices(g);groups[k].push(g)});
 const scene=new T.Scene(),tris:any={};for(const k in groups){if(!groups[k].length)continue;const m0=mergeGeometries(groups[k].map(g=>{g.morphAttributes={};return g}))!,m=mergeVertices(m0,1e-3);tris[k]=m.index!.count/3;
  const n=m.attributes.normal,q=new Int8Array(n.count*4),c=m.attributes.color,cc=new Uint8Array(n.count*4);for(let i=0;i<n.count;i++){q[i*4]=n.getX(i)*127;q[i*4+1]=n.getY(i)*127;q[i*4+2]=n.getZ(i)*127;cc[i*4]=Math.min(255,c.getX(i)*255);cc[i*4+1]=Math.min(255,c.getY(i)*255);cc[i*4+2]=Math.min(255,c.getZ(i)*255);cc[i*4+3]=255}
  const p=m.attributes.position,S=32767/Math.max(size.x,size.y,size.z),pp=new Int16Array(n.count*4);for(let i=0;i<n.count;i++){pp[i*4]=Math.round(p.getX(i)*S);pp[i*4+1]=Math.round(p.getY(i)*S);pp[i*4+2]=Math.round(p.getZ(i)*S)}
  groups[k]=[{pp,q,cc,idx:n.count>65535?new Uint32Array(m.index!.array):new Uint16Array(m.index!.array),n:n.count} as any]}
 // one binary: header json + aligned blocks
 const parts:ArrayBufferView[]=[],head:any={scale:Math.max(size.x,size.y,size.z)/32767,size:size.toArray(),meshes:[]};let off=0;const add=(a:ArrayBufferView)=>{const at=off;parts.push(a);off+=Math.ceil(a.byteLength/4)*4;return at};
 for(const k in groups){const g=groups[k][0] as any;if(!g?.pp)continue;head.meshes.push({k,n:g.n,i:g.idx.length,w:g.idx.BYTES_PER_ELEMENT,p:add(g.pp),q:add(g.q),c:add(g.cc),x:add(g.idx)})}
 const out=new Uint8Array(off);let o=0;for(const p of parts){out.set(new Uint8Array(p.buffer,p.byteOffset,p.byteLength),o);o+=Math.ceil(p.byteLength/4)*4}
 // ---- far: heights seen from above -> stepped massing; five flat views -> one picture
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:false});r.setPixelRatio(1);r.outputColorSpace=T.SRGBColorSpace;
 const S=new T.Scene();const holder=new T.Group();holder.add(N);holder.applyMatrix4(shift);S.add(holder);
 const orig=new Map<T.Mesh,any>();N.traverse(o=>{const m=o as T.Mesh;if(m.isMesh)orig.set(m,m.material)});
 const W=size.x,D=size.z,H=size.y;const hw=Math.ceil(W/cell),hd=Math.ceil(D/cell);
 // heights by ray casting on the light model
 const FH=new T.Group();FH.add(F);FH.applyMatrix4(shift);FH.updateMatrixWorld(true);const meshes:T.Mesh[]=[];F.traverse(o=>{const m=o as T.Mesh;if(m.isMesh){(m.material as any).side=2;meshes.push(m)}});
 // depth render from the top is far quicker than rays
 const depth=new T.ShaderMaterial({side:2,vertexShader:'varying float h;void main(){vec4 w=modelMatrix*vec4(position,1.);h=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:`varying float h;void main(){float v=clamp(h/${(H+1).toFixed(3)},0.,1.)*65535.;gl_FragColor=vec4(floor(v/256.)/255.,mod(v,256.)/255.,1.,1.);}`,toneMapped:false});
 const sup=4,rt=new T.WebGLRenderTarget(hw*sup,hd*sup),top=new T.OrthographicCamera(-W/2,W/2,D/2,-D/2,.1,H+20);top.position.set(0,H+10,0);top.up.set(0,0,-1);top.lookAt(0,0,0);
 const S2=new T.Scene();S2.add(FH);S2.overrideMaterial=depth;r.setRenderTarget(rt);r.setClearColor(0,1);r.clear();r.render(S2,top);const px=new Uint8Array(hw*sup*hd*sup*4);r.readRenderTargetPixels(rt,0,0,hw*sup,hd*sup,px);r.setRenderTarget(null);
 let g:number[][]=[];for(let z=0;z<hd;z++){g[z]=[];for(let x=0;x<hw;x++){const v:number[]=[];for(let a=0;a<sup;a++)for(let b=0;b<sup;b++){const i=(((hd*sup-1-(z*sup+a))*hw*sup)+x*sup+b)*4;v.push((px[i]*256+px[i+1])/65535*(H+1))}v.sort((a,b)=>a-b);g[z][x]=v[v.length>>1]}}
 // drop thin things (rails, lamps), then snap to a few levels
 for(let k=0;k<2;k++){const c=g.map(r=>r.slice());for(let z=0;z<hd;z++)for(let x=0;x<hw;x++){const v:number[]=[];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)v.push(c[z+a]?.[x+b]??0);v.sort((p,q)=>p-q);g[z][x]=v[4]}}
 const all=g.flat().sort((a,b)=>a-b),lv:number[]=[];for(const h of all){if(h<1)continue;if(!lv.length||h-lv[lv.length-1]>1.1)lv.push(h)}
 const mean2=lv.map(l=>{const s=all.filter(h=>h>=l&&h-l<=1.1);return s.reduce((a,b)=>a+b,0)/s.length});const keep=mean2.filter((l,i)=>all.filter(h=>h>=lv[i]&&h-lv[i]<=1.1).length>hw*hd*.012||i===mean2.length-1);
 const snap=(h:number)=>h<1?0:keep.reduce((a,b)=>Math.abs(b-h)<Math.abs(a-h)?b:a);g=g.map(r=>r.map(snap));
 const P:number[]=[],U:number[]=[],Nn:number[]=[],I:number[]=[];
 // atlas (metres): four sides in a row, roof under them
 const Aw=2*(W+D),Ah=H+D+.5;const uv=(x:number,y:number,z:number,f:number):[number,number]=>{const u=f===0?x+W/2:f===1?W+(D/2-z):f===2?W+D+(W/2-x):2*W+D+(z+D/2);return f===4?[(x+W/2)/Aw,1-(H+.5+z+D/2)/Ah]:[u/Aw,1-(H-y)/Ah]};
 const NN=[[0,0,1],[1,0,0],[0,0,-1],[-1,0,0],[0,1,0]];
 const quad=(f:number,a:number[],b:number[],c:number[],d:number[])=>{const i=P.length/3;for(const p of [a,b,c,d]){P.push(...p);U.push(...uv(p[0],p[1],p[2],f));Nn.push(...NN[f])}I.push(i,i+1,i+2,i,i+2,i+3)};
 const X=(i:number)=>-W/2+Math.min(W,i*W/hw),Z=(i:number)=>-D/2+i*D/hd,at=(x:number,z:number)=>g[z]?.[x]??0;
 for(let z=0;z<=hd;z++)for(const f of [0,2]){let s=-1,k='';for(let x=0;x<=hw;x++){const a=f===0?at(x,z-1):at(x,z),b=f===0?at(x,z):at(x,z-1),q=x<hw&&a>b+.01?a+'|'+b:'';if(q!==k){if(k){const [hi,lo]=k.split('|').map(Number);f===0?quad(0,[X(s),lo,Z(z)],[X(x),lo,Z(z)],[X(x),hi,Z(z)],[X(s),hi,Z(z)]):quad(2,[X(x),lo,Z(z)],[X(s),lo,Z(z)],[X(s),hi,Z(z)],[X(x),hi,Z(z)])}s=x;k=q}}}
 for(let x=0;x<=hw;x++)for(const f of [1,3]){let s=-1,k='';for(let z=0;z<=hd;z++){const a=f===1?at(x-1,z):at(x,z),b=f===1?at(x,z):at(x-1,z),q=z<hd&&a>b+.01?a+'|'+b:'';if(q!==k){if(k){const [hi,lo]=k.split('|').map(Number);f===1?quad(1,[X(x),lo,Z(z)],[X(x),lo,Z(s)],[X(x),hi,Z(s)],[X(x),hi,Z(z)]):quad(3,[X(x),lo,Z(s)],[X(x),lo,Z(z)],[X(x),hi,Z(z)],[X(x),hi,Z(s)])}s=z;k=q}}}
 const done=g.map(r=>r.map(h=>h===0));for(let z=0;z<hd;z++)for(let x=0;x<hw;x++){if(done[z][x])continue;const h=g[z][x];let x1=x;while(x1<hw&&!done[z][x1]&&g[z][x1]===h)x1++;let z1=z+1;l:while(z1<hd){for(let q=x;q<x1;q++)if(done[z1][q]||g[z1][q]!==h)break l;z1++}for(let a=z;a<z1;a++)for(let b=x;b<x1;b++)done[a][b]=true;quad(4,[X(x),h,Z(z1)],[X(x1),h,Z(z1)],[X(x1),h,Z(z)],[X(x),h,Z(z)])}
 // pictures: colour lit softly from all round, and what glows at night
 const pw=Math.round(Aw*ppm/4)*4,ph=Math.round(Ah*ppm/4)*4;
 const shootAll=(mode:string)=>{const cv=document.createElement('canvas');cv.width=pw;cv.height=ph;const c=cv.getContext('2d')!;
  for(const [m,mat] of orig){const M=mat as T.MeshStandardMaterial,em=M.emissive.getHex()!==0&&M.emissiveIntensity>0;m.material=mode==='glow'?new T.MeshBasicMaterial({color:em?M.emissive.clone().lerp(new T.Color(0xffd9a0),.3):new T.Color(0),side:2}):new T.MeshLambertMaterial({color:em?M.color.clone().lerp(M.emissive,.35):M.color,map:M.map,vertexColors:M.vertexColors,side:2})}
  const amb=new T.AmbientLight(0xffffff,2.35),key=new T.DirectionalLight(0xffffff,1.1);S.add(amb,key);S.background=new T.Color(mode==='glow'?0:0x8d8f8e);
  const cam=new T.OrthographicCamera();const view=(f:number,w:number,h:number,dx:number,dy:number)=>{const iw=Math.round(w*pw/Aw),ih=Math.round(h*ph/Ah);r.setSize(iw,ih,false);cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.near=.1;cam.far=400;const n=NN[f];if(f===4){cam.up.set(0,0,-1);cam.position.set(0,H+50,0);cam.lookAt(0,0,0);key.position.set(20,60,20)}else{cam.up.set(0,1,0);cam.position.set(n[0]*150,H/2,n[2]*150);cam.lookAt(0,H/2,0);key.position.set(n[0]*60+20*n[2],70,n[2]*60+20*n[0])}cam.updateProjectionMatrix();r.render(S,cam);c.drawImage(r.domElement,dx*pw/Aw,dy*ph/Ah,iw,ih)};
  view(0,W,H,0,0);view(1,D,H,W,0);view(2,W,H,W+D,0);view(3,D,H,2*W+D,0);view(4,W,D,0,H+.5);S.remove(amb,key);return cv.toDataURL('image/webp',mode==='glow'?.6:.82)};
 return {id,bin:b64(out.buffer),head,tris,far:{p:P.map(v=>+v.toFixed(2)),u:U.map(v=>+v.toFixed(4)),n:Nn,i:I},levels:keep.map(v=>+v.toFixed(1)),color:shootAll('c'),glow:shootAll('glow'),pw,ph,lit:!!groups.lit.length}};
