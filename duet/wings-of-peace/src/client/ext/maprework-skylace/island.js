'use strict';
const T=THREE, V=T.Vector3, C=BayOriginal, PI=Math.PI, tau=PI*2, U=(value)=>({value});
const scene=new T.Scene(), original=new T.Scene(), backdrop=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
const orig=C.art(T,original,backdrop), OX=-232300,OZ=-17100, H=(x,z)=>C.relief(x+OX,z+OZ);
orig.sea.material.uniforms.phase.value=new Float32Array(C.waterPhase(OX,OZ));
const report={level:1,originalPatches:0,scanCopies:{},checks:{}};
let seed=7959323;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const mix=(a,b)=>a+(b-a)*rand(), pick=a=>a[Math.floor(rand()*a.length)];
function shore(x){
 let z=350;while(z>-1800&&H(x,z)<1)z-=12;
 for(let dz=6;dz>.001;dz/=2)if(H(x,z+dz)>1)z+=dz;
 return z;
}
const textures={},loader=new T.TextureLoader(),scans={};
async function assets(){
 await Promise.all(Object.entries(CoastMedia.maps).map(async ([key,data])=>{
  let t=textures[key]=await loader.loadAsync('data:image/jpeg;base64,'+data);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 }));
 let off=0,b=Uint8Array.from(atob(CoastMedia.bytes),c=>c.charCodeAt(0)).buffer;
 for(const [name,list] of Object.entries(CoastMedia.scans)){
  scans[name]=list.map(p=>{
   let mat=new T.MeshLambertMaterial({map:textures[p.mat],side:T.DoubleSide});
   if(name.startsWith('coastal_cliff')){
    mat.color.setRGB(2.68,2.51,2.52);
    mat.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 cliff;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncliff=(instanceMatrix*vec4(position,1.)).xyz;');
     s.fragmentShader='varying vec3 cliff;\n'+noiseGL+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float v=cliff.y+.048*cliff.x+.08*cliff.z;
      float f=fb(.097*cliff.xz+vec2(cliff.y*.12,0.));
      float stratum=smoothstep(.19,.94,sin(v*1.21+1.9*f)+.19*sin(4.3*v+2.3*f));
      float salt=clamp(stratum*.35+smoothstep(.45,.79,f)*.58,0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.76,2.23,2.69)+vec3(.062,.057,.047),salt);
     `);
    };
   }
   return p.lods.map(({n,k})=>{
    const inter=new T.InterleavedBuffer(new Float32Array(b,off,n*8),8);off+=32*n;
    let g=new T.BufferGeometry();
    for(let [attr,size,i]of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(attr,new T.InterleavedBufferAttribute(inter,size,i));
    // Press exposed edges of the original cropped scan down into the sea or back into the bluff.
    if(name.startsWith('coast')){
     const p=g.attributes.position;
     for(let i=0;i<n;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(name==='coast_rocks_03'){
       let margin=Math.hypot((x-.65)/9.54,(z+.56)/13.79)+.043*Math.sin(1.06*x+.52*z);
       p.setY(i,y-1.86*C.smoothstep(.695,.986,margin));
      }else{
       const edge=C.smoothstep(.725,.993,Math.abs(x)/(name.endsWith('01')?45:20.1));
       let lip=C.smoothstep(.1,3.8,-z)*C.smoothstep(5,8,y);
       p.setY(i,y-edge*(2.2+.39*y)-2.55*lip-(1-C.smoothstep(.05,2.7,y))*3.65);
       p.setZ(i,z-edge*5.3-lip*5.1);
      }
     }
    }
    g.setIndex(new T.BufferAttribute(new Uint16Array(b,off,k),1));off=(off+2*k+3)&~3;
    return {g,mat};
   });
  });
 }
 if(off!==b.byteLength)throw Error('mesh pack offsets');
}
const tiers=[],instances=new Map(),dummy=new T.Object3D();
const add=(obj,near=0,far=3,shadows=true)=>{scene.add(obj);obj.castShadow=shadows;obj.receiveShadow=true;tiers.push({obj,near,far});return obj;};
function batch(g,mat,x,y,z,w,h,d,col,ry=0,rx=0,rz=0,far=3,near=0,shadows=true){
 const key=[g.id,mat.id,near,far,shadows,Math.floor(x/210),Math.floor(z/340)].join('.');
 if(!instances.has(key))instances.set(key,{g,mat,near,far,shadows,list:[]});
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
 instances.get(key).list.push([dummy.matrix.clone(),new T.Color(col)]);
}
function commit(){
 for(const {g,mat,list,near,far,shadows} of instances.values()){
  let o=new T.InstancedMesh(g,mat,list.length);
  list.forEach(([m,c],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,c)});
  add(o,near,far,shadows);o.computeBoundingSphere();
 }
 instances.clear();
}
function scan(key,x,y,z,angle=0,w=1,h=w,d=w,tint=0xffffff,far=3){
 report.scanCopies[key]=(report.scanCopies[key]||0)+1;
 for(const parts of scans[key]){
  parts.forEach(({g,mat},i)=>batch(g,mat,x,y,z,w,h,d,tint,angle,0,0,i?far:1,i,(!key.startsWith('coast'))));
 }
}
function oldLand(){
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 for(let a=-59;a<=-56;a++)for(let b=-6;b<=-4;b++){
  if(!C.mayContainLand(a,b))continue;
  let d=C.tileData(a,b),g=new T.BufferGeometry();
  for(const [n,k]of [['position','pos'],['normal','normal'],['color','color']])g.setAttribute(n,new T.BufferAttribute(d[k],3));
  g.setIndex(new T.BufferAttribute(C.PATCH_INDICES,1));
  let m=new T.Mesh(g,mat);m.position.set(a*4096-OX,0,b*4096-OZ);original.add(m);report.originalPatches++;
 }
}
// Retain every source lattice knot. Insert intermediate samples of the same continuous relief only.
function axis(min,max,lo,hi,offset){
 let a=[];
 for(let v=min;v<max;v+=v<lo-400||v>hi+400?32:v<lo||v>hi?12:4)a.push(v);
 for(let v=Math.ceil((offset+min)/128)*128-offset;v<max;v+=128)a.push(v);
 return Array.from(new Set([...a,max])).sort((a,b)=>a-b);
}
const noiseGL=`
float rh(vec2 v){vec3 a=fract(v.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float val(vec2 p){
 vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rh(q),rh(q+vec2(1,0)),f.x),mix(rh(q+vec2(0,1)),rh(q+1.),f.x),f.y);
}
float fb(vec2 p){
 mat2 M=mat2(1.78,-1.12,1.12,1.78);float a=val(p)*.52;
 p=M*p;a+=val(p)*.27;p=M*p;a+=val(p)*.14;p=M*p;return a+val(p)*.07;
}`;
let bed,renderHeight;
const canopy=document.createElement('canvas');
canopy.width=canopy.height=3072;
const brush=canopy.getContext('2d');brush.fillStyle='white';brush.fillRect(0,0,3072,3072);
const shade=new T.CanvasTexture(canopy);shade.flipY=false;
function groundCover(x,z,h,w){
 let dx=(x+3260)*.5,dz=(z+4650)*.5,r=h*.38+w*.26;
 let t=brush.createRadialGradient(dx,dz,.09*r,dx,dz,r);t.addColorStop(0,'rgba(9,20,14,.66)');t.addColorStop(.49,'rgba(17,29,23,.49)');t.addColorStop(1,'rgba(33,44,27,0)');
 brush.fillStyle=t;brush.fillRect(dx-r,dz-r,2*r,2*r);
}
function isle(){
 let X=axis(-4480,4096,-1536,1216,OX),Z=axis(-5376,1536,-568,240,OZ),W=X.length,D=Z.length;
 const xyz=new Float32Array(W*D*3),indices=new Uint32Array(6*(W-1)*(D-1));
 let j=0,knots=0,worst=0,peak=-1000;
 for(let r=0;r<D;r++)for(let c=0;c<W;c++){
  let k=r*W+c,x=X[c],z=Z[r],y=H(x,z);xyz[3*k]=x;xyz[3*k+1]=y;xyz[3*k+2]=z;peak=Math.max(y,peak);
  if((x+OX)%128===0&&(z+OZ)%128===0){knots++;worst=Math.max(worst,Math.abs(y-xyz[3*k+1]));}
  if(c<W-1&&r<D-1){indices.set([k,k+W,k+1,k+1,k+W,k+W+1],j);j+=6;}
 }
 function floorIndex(values,v){
  let i=0,j=values.length-1;
  while(j-i>1){let m=(i+j)>>1;if(values[m]>v)j=m;else i=m}
  return i;
 }
 renderHeight=(x,z)=>{
  let c=floorIndex(X,x),r=floorIndex(Z,z),k=(r*W+c)*3+1;
  let u=(x-X[c])/(X[c+1]-X[c]),v=(z-Z[r])/(Z[r+1]-Z[r]);
  return u+v<=1?xyz[k]*(1-u-v)+xyz[k+3]*u+xyz[k+3*W]*v:xyz[k+3*W+3]*(u+v-1)+xyz[k+3]*(1-v)+xyz[k+3*W]*(1-u);
 };
 report.island={X:[X[0],X[W-1]],Z:[Z[0],Z[D-1]],vertices:W*D,triangles:j/3,knots,worst,peak};
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setIndex(new T.BufferAttribute(indices,1));g.computeVertexNormals();
 // Interpolate the actual two triangles of each cell to drive the shallow-water shader.
 const nx=2144,nz=1728,depth=new Uint8Array(nx*nz);
 for(let i=0,r=0;i<nz;i++){
  let z=-5376+4*i+2;while(Z[r+1]<z)r++;
  let v=(z-Z[r])/(Z[r+1]-Z[r]);
  for(let l=0,c=0;l<nx;l++){
   let x=-4480+4*l+2;while(X[c+1]<x)c++;
   let u=(x-X[c])/(X[c+1]-X[c]),k=(r*W+c)*3+1;
   let y=u+v<=1?xyz[k]*(1-u-v)+xyz[k+3]*u+xyz[k+3*W]*v:
    xyz[k+3*W+3]*(u+v-1)+xyz[k+3]*(1-v)+xyz[k+3*W]*(1-u);
   depth[i*nx+l]=Math.round(255*Math.sqrt(C.clamp((8-y)/108,0,1)));
  }
 }
 bed=new T.DataTexture(depth,nx,nz,T.RedFormat);bed.minFilter=bed.magFilter=T.LinearFilter;bed.needsUpdate=true;
 const mat=new T.MeshLambertMaterial();
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{pulse:waterTime,shade:U(shade),stone:U(textures.old_sandstone_02),grass:U(textures.aerial_grass_rock),sand:U(textures.coast_sand_02)});
  s.vertexShader='varying vec3 wp,wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;wn=normal;');
  s.fragmentShader='varying vec3 wp,wn;uniform sampler2D shade,stone,grass,sand;uniform float pulse;\n'+noiseGL+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 q=wp.xz;
   float rough=fb(.027*q), broad=fb(.0049*q), y=wp.y, slope=1.-normalize(wn).y;
   float bank=y+.92*(rough-.5)+.25*val(q);
   float fleck=fb(q*.19+vec2(y*.04,0.));
   float stripe=sin(.38*y+q.x*.049+10.*broad+5.*rough+1.1*fleck)+.33*cos(y*2.6+q.x*.13);
   float cover=texture2D(shade,(q+vec2(3260.,4650.))/6144.).r;
   vec2 uv=vec2(q.x*.8+q.y*.55,y-.7*q.y);
   vec3 rock=texture2D(stone,uv*.061).rgb*(.7+.48*rough);
   rock*=mix(vec3(.85,.95,1.02),vec3(1.56,1.78,2.34),smoothstep(.36,.88,rough+.14*fleck+.11*stripe));
   rock*=mix(1.,mix(.77,1.3,smoothstep(-.4,.77,stripe)),1.-smoothstep(17.,52.,y));
   rock*=.65+.56*fleck;
   vec3 meadow=texture2D(grass,q*.036).rgb*mix(vec3(.22,.54,.86),vec3(.79,1.04,1.42),broad);
   meadow*=mix(.64,1.26,smoothstep(.17,.8,rough));
   vec3 soils=mix(meadow,rock,smoothstep(.018,.133,slope+.27*rough-.22*broad-.045+.00003*y+.107*(fleck-.5)));
   vec3 sandbed=texture2D(sand,.068*q).rgb*vec3(1.23,1.24,1.18);
   float dune=4.8+4.*broad-1.6*rough;
   vec3 base=mix(sandbed,soils,smoothstep(dune-1.7,dune+2.8,bank));
   base*=mix(vec3(.30,.38,.42),vec3(1.),smoothstep(1.65,3.1,bank));
   base*=mix(vec3(.23,.38,.38),vec3(1.),smoothstep(.14,1.,cover));
   diffuseColor.rgb=base*mix(.74,1.11,fb(q*.0025+vec2(34.1,6.9)));
   if(y<2.9){
    float grain=fb(q*1.23+vec2(pulse*.21,-pulse*.39));
    float lip=1.32+.38*sin(1.76*pulse+rough*14.)+.55*(grain-.5);
    float froth=1.-smoothstep(lip-.35,lip+.17,y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.8,.78),froth*smoothstep(.18,.61,grain));
   }
  `);
 };
 add(new T.Mesh(g,mat),0,3,false);
}
function outcrops(){
 let arc=0,z=shore(-1460);
 for(let x=-1458;x<=1120;x+=2){let n=shore(x);arc+=Math.hypot(2,n-z);z=n;}
 report.shore={fromX:-1460,toX:1120,arc,step:2};
 for(const [lo,hi]of [[-1450,-690],[-575,-482],[264,618],[856,1100]]){
  for(let x=lo;x<hi;){
   let size=mix(.88,1.45),key=rand()<.54?'coastal_cliff_01':'coastal_cliff_02',len=(key.endsWith('01')?86:37)*size;
   let rise=mix(1.39,2.63),angle=-Math.atan2(shore(x+22)-shore(x-22),44);
   scan(key,x,H(x,shore(x)-12)-7.4,shore(x)-12,angle,size,rise,rise*1.47,pick([0xfff6f0,0xe9dbcb,0xffebd2]));
   x+=len*.681*Math.max(.75,Math.cos(angle));
  }
 }
 seed=399684;for(let i=0;i<115;i++){
  let x=mix(-1460,1120);
  if(x>-410&&x<235||x>650&&x<780)continue;
  let s=mix(.29,1.52),z=shore(x)+mix(-3,24);
  scan('coast_rocks_03',x,.78,z,mix(0,tau),s,s*mix(1,2.2),s,pick([0xf9e9d9,0xd7ccba,0xffffff]));
 }
}
function beachDetail(){
 const geometry=new T.IcosahedronGeometry(1,0),m=new T.MeshLambertMaterial();
 for(let j=0;j<105;j++){
  let u=mix(-436,-205),z=shore(u)-mix(.1,13);
  let n=Math.floor(mix(2,9));
  for(let i=0;i<n;i++){
   let x=u+mix(-2.55,2.55),v=z+mix(-.65,.65),r=mix(.085,.33);
   batch(geometry,m,x,renderHeight(x,v)-r*.30,v,r*1.71,r*.77,r,pick([0x776650,0x665642,0xb39774,0x9c8562]),mix(0,6),0,.14,1);
  }
 }
}
function light(){
 scene.background=new T.Color(0xc1d8df);
 scene.fog=new T.FogExp2(0xc1d8df,.000116);
 scene.add(new T.HemisphereLight(0xfff9f5,0x9b9185,1.74));
 let sun=new T.DirectionalLight(0xffedd3,2.46);
 sun.position.set(-300,450,264);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-238,right:238,top:212,bottom:-212,near:100,far:1030});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.102;sun.shadow.bias=-.00006;
 sun.shadow.radius=2;scene.add(sun);
}
