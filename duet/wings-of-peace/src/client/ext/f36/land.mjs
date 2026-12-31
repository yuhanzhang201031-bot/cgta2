import * as T from 'three';
import {rng,tau} from './pigment.mjs';
import {patch} from './index.mjs';

const mix=(a,b,t)=>a+(b-a)*t,sat=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
function hash(i,j){
  let x=Math.imul(i,398677)+Math.imul(j,894143);
  x=Math.imul(x^(x>>>13),1301081);
  return ((x^(x>>>15))>>>0)/4294967296;
}
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),a=smooth(x-i),b=smooth(z-j);
  return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);
}
export const lane=z=>1.42*Math.sin(z*.128)+.31*Math.cos(z*.24);
export function ground(x,z){
  const hill=Math.max(0,Math.hypot(x,z)-19);
  return .24*Math.sin(z*.24+x*.11)+.21*Math.cos(x*.41)+.08*Math.cos(x-z*.18)
    +hill*(.13+.22*noise(x/16,z/16))+.26*noise(x*.33,z*.33);
}
const pixels=1360,extent=104,oz=-12;
const palette=[[98,106,52],[173,168,84],[67,86,51],[123,90,56],[191,148,95],[195,167,112]];
function pigment(){
  const data=new Uint8Array(pixels*pixels*4),random=rng(6729);
  for(let j=0;j<pixels;j++)for(let i=0;i<pixels;i++){
    const x=extent*(i/pixels-.5),z=oz+extent*(j/pixels-.5),m=lane(z),l=Math.abs(x-m);
    const clump=noise(.71*x,z*.83),n=noise(x*.115,z*.145);
    const grit=(random()-.5)*25+18*(noise(x*3,z*3)-.5)+19*(clump-.5);
    const path=sat((1.49+.22*clump-l)*7)*sat((33+z)*.4);
    const rim=sat((2.32-l)*3)*sat((35+z)*.4);
    const d=Math.max(Math.abs(x)-22,3.32-Math.abs(x),Math.abs(z+4)-14.9);
    const field=sat((-d+clump*.55)*5);
    const deep=sat((Math.hypot(x,z)-20)/15+n*.6-.22);
    const furrow=.5+.5*Math.cos((Math.abs(x)-12.36)*tau/.85+.36*clump);
    const rut=Math.exp(-Math.pow((l-.88)*5.8,2));
    const meadow=sat(.46*n+.45*clump+.29*noise(x*.28,z*.28));
    const verge=sat((l-1.38)*3.1)*sat((2.85-l)*2)*sat((32+z)*.4);
    const shade=(1-.20*deep)*(1-verge*(.21+.19*n));
    const k=(j*pixels+i)*4;
    for(let c=0;c<3;c++){
      let v=mix(palette[0][c],palette[1][c],meadow);
      v=mix(v,palette[2][c],deep);
      v=mix(v,mix(palette[4][c],palette[2][c],.16+furrow*.59),field);
      v=mix(v,palette[5][c],.28*rim+.67*path);
      data[k+c]=Math.max(0,Math.min(255,(v+grit-rut*23*path+path*12*noise(x*6,z*.7))*shade));
    }
    data[k+3]=255;
  }
  const map=new T.DataTexture(data,pixels,pixels);
  map.name='F36 / pasture, twin ruts and planted ridges';map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=6;map.needsUpdate=true;return map;
}

// Standalone test plot. All geometry is generated here, with no real map layout.
function soilGrain(){
  const n=512,r=rng(36117),d=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=i%n,y=i/n|0;
    const value=Math.max(0,Math.min(255,111+95*(r()-.5)+58*(noise(x*.16,y*.16)-.5)+32*noise(x*.057,y*.08)));
    d.set([value,value,value,255],i*4);
  }
  for(let k=0;k<2600;k++){
    const x=r()*n,y=r()*n,theta=r()*tau;
    const s=r()<.86?2:r()*7+2,c=70+r()*110;
    for(let j=0;j<s;j++){
      const u=Math.round(x+j*Math.sin(theta))%n,v=Math.round(y+j*Math.cos(theta))%n;
      const i=(Math.abs(v)*n+Math.abs(u))*4;
      d.set([c,c*.94,c*.82,255],i);
    }
  }
  const t=new T.DataTexture(d,n,n);
  t.name='F36 / crumb and straw';
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(57,57);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.anisotropy=4;t.needsUpdate=true;return t;
}
export function makeLand(){
  const geo=new T.PlaneGeometry(extent,extent,290,290);
  geo.rotateX(-Math.PI/2);geo.translate(0,0,oz);
  const p=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const stretch=q=>Math.sign(q)*Math.pow(Math.max(0,Math.abs(q)-45),2)*1.43;
    const X=x+stretch(x),Z=z+stretch(z-oz);
    const hill=Math.max(0,Math.max(Math.abs(X),Math.abs(Z-oz))-49);
    const edge=hill*(.09+.19*noise(X*.05,Z*.05));
    p.setXYZ(i,X,ground(X,Z)+edge,Z);uv.setY(i,1-uv.getY(i));
  }
  geo.computeVertexNormals();
  const material=makeFieldMaterial();
  const mesh=new T.Mesh(geo,material);mesh.name='F36 / soil';mesh.receiveShadow=true;
  return {mesh,dispose(){mesh.removeFromParent();geo.dispose();material.dispose()}};
}

// The UV square is a complete unlit-albedo parcel with separate repeating microrelief.
// The two textures are private to the returned material and follow its disposal.
export function makeFieldMaterial(){
  const map=pigment(),grain=soilGrain();
  const material=new T.MeshStandardMaterial({map,bumpMap:grain,bumpScale:.04,roughness:1});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= .49 + 1.0*texture2D(bumpMap,vBumpMapUv).rgb;');
  };
  material.addEventListener('dispose',()=>{map.dispose();grain.dispose()});
  return material;
}

export function plantLandscape(group,kit){
  const r=rng(932),buckets=new Map();
  function place(id,p,grid=6){
    const key=[id,Math.floor(p.x/grid),Math.floor(p.z/grid)].join('/');
    if(!buckets.has(key))buckets.set(key,{id,pts:[]});
    buckets.get(key).pts.push(p);
  }
  for(let s of [-1,1]){
    const id=s<0?'sunflower':'sorghum';
    const rows=patch(id,{x:12.36*s,z:-4,columns:21,rows:62,spacing:[.85,.46],ground,seed:s+4});
    for(const p of rows){
      if(r()<.026||Math.abs(p.x-lane(p.z))<2.37)continue;
      p.size*=.91+.19*noise(p.x*.35,p.z*.47);
      if(s<0)p.yaw+=.37;
      place(id,p);
    }
  }
  for(let i=0;i<6900;i++){
    const x=r()*68-34,z=r()*54-35,d=Math.abs(x-lane(z));
    if(d<1.29+noise(z*.8,x*.8)*.36||Math.abs(x)>3.34&&Math.abs(x)<22.05&&Math.abs(z+4)<15.1)continue;
    if(r()>.18+noise(x*.58,z*.67)*.88)continue;
    place('foxtail',{x,z,y:ground(x,z),yaw:tau*r(),size:.54+r()*.76,
      tint:new T.Color(.69+.39*r(),.83+.18*r(),.78+.18*r())},8);
  }
  for(const s of [-1,1])for(let i=0;i<820;i++){
    const z=r()*44-30,x=lane(z)+s*(1.24+.46*noise(z*.8,5)+1.14*r());
    if(Math.abs(x)>3.45&&Math.abs(z+4)<15)continue;
    place('foxtail',{x,z,y:ground(x,z),yaw:r()*tau,size:(.31+.71*r())*sat((Math.abs(x-lane(z))-1.14)*2.63+.14)},8);
  }
  const trunks=[];
  function add(id,x,z,size){
    if(trunks.some(([a,b])=>Math.hypot(a-x,b-z)<2.2))return;
    trunks.push([x,z]);
    place(id,{x,z,y:ground(x,z)-.075,yaw:tau*r(),size,width:.83+.29*r(),
      tint:new T.Color(.77+.32*r(),.79+.25*r(),.73+.31*r())},17);
  }
  for(let i=0;i<720;i++){
    const x=r()*91-45.5,z=r()*73-57;
    if(z>-21&&Math.abs(x)<23.7||Math.abs(x-lane(z))<2.75&&z>-35)continue;
    const pine=r()<.29;
    add(pine?'araucaria':'cecropia',x,z,pine?.55+.6*r():.45+.62*r());
  }
  for(const [x,z,s] of [[-2.71,-15,.61],[3.28,-18.8,.77],[-3.05,-5,.46],[2.94,-10.2,.45],[-3.28,-10,.58],[1.87,-14.7,.46]])
    add(s>.7?'araucaria':'cecropia',x,z,s);
  for(let i=0;i<500;i++){
    const x=r()*77-38.5,z=r()*53-38;
    if(z>-20&&Math.abs(x)<22.74||Math.abs(x-lane(z))<2.5)continue;
    add('cecropia',x,z,.14+r()*.24);
  }
  const counts={};
  for(const {id,pts} of buckets.values()){
    const b=kit.plant(id,pts,{variant:id==='cecropia'||id==='araucaria'?0:Math.floor(r()*3)});
    group.add(b.mesh);
    counts[id]=(counts[id]??0)+pts.length;
  }
  return counts;
}
