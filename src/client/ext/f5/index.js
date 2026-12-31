// F5 • visual exhibits only. Visit licenses/ before distributing a derivative.
import * as T from 'three';
import eagle from './art/F-15J.js';
import phantom from './art/F-4EJ.js';
import {blueMiniature,finishArt} from './sculpt.js';
import {paint,schemes} from './paint.js';

export const F5 = Object.freeze([
  {id:'f15j',name:'F-15J',subtitle:'银灰双尾',source:'Hitoshi Uchida / GPL-2.0-or-later'},
  {id:'f2a',name:'F-2A',subtitle:'海蓝单尾',source:'F5 / 原创美术'},
  {id:'f4ej',name:'F-4EJ',subtitle:'橙翼双座',source:'Hitoshi Uchida / GPL-2.0-or-later'}
]);

function kind(name) {
  if(/canopy-glass|wind-shield/i.test(name))return 'glass';
  if(/canopy-frame|canopy-door|^frame$/.test(name))return 'rim';
  if(/titanium|^alloy$/.test(name))return 'metal';
  if(/^(shadow|charcoal|slate|brass|noseCeramic)$/.test(name))return name;
  return 'paint'
}
const finishes={
  glass:['#153951',.53,.166], rim:['#415966',.43,.39], metal:['#88898c',.69,.436],
  shadow:['#101923',.12,.63],charcoal:['#242831',.41,.44],slate:['#465361',.57,.47],
  brass:['#ad8763',.67,.43],noseCeramic:['#75858e',.31,.526],paint:['#ffffff',.19,.555]
};
function source(id){
  return id==='f2a'?blueMiniature():[...(id==='f15j'?eagle:phantom),...finishArt(id)];
}
const vec=(p)=>new T.Vector3(...p);
function points(g,id) {
  const dy=id==='f15j'?.596:.328;
  return g.local?g.verts.map(vec):g.verts.map(([z,y,x])=>new T.Vector3(-x/1000,y/1000+dy,z/1000))
}
function simplify(groups,id,far) {
  // Weld neighbouring art patches to the same grid. Keep markings on thin fins legible.
  const map = new Map();
  const sets = groups.map(g=>points(g,id));
  if(!far)return sets;
  const result=sets.map((points,i)=>{
    const g=groups[i];
    if(/vartical|rudder|^v-tail|^fin$/.test(g.name))return points;
    const smoothCap=/glass|wind-shield|^rim$|^noseCeramic/.test(g.name);
    return points.map(p=>{
      const thin=Math.abs(p.x)>.857;
      const fine=smoothCap||(p.z<-1.11&&Math.abs(p.x)<.368&&p.y>.023);
      const x=fine?20:thin?10:7, y=fine?20:thin?34:9, z=fine?15:thin?10:6;
      const key=[x,Math.round(p.x*x),Math.round(p.y*y),Math.round(p.z*z)].join(',');
      let cell=map.get(key);
      if(!cell){cell={p:new T.Vector3(),n:0};map.set(key,cell)}
      cell.p.add(p);cell.n++;
      return cell.p
    })
  });
  for(const c of map.values())c.p.divideScalar(c.n);
  return result
}
function buildSurface(id,groups,atlas,far,plain) {
  const shell=new T.Group(), buckets=new Map();
  const brush=schemes[id];
  const material=k=>{
    if(!buckets.has(k)){
      const [color,metalness,roughness]=finishes[k];
      const opts={color:k==='paint'&&!atlas?brush.base:color,metalness,roughness,side:T.DoubleSide,map:k==='paint'?atlas:null};
      const mat=k==='glass'?new T.MeshPhysicalMaterial({...opts,clearcoat:1,clearcoatRoughness:.105}):new T.MeshStandardMaterial(opts);
      mat.name='F5.'+k;
      buckets.set(k,{mat,p:[],n:[],uv:[],a:[]})
    }
    return buckets.get(k)
  };
  let nTri=0;
  const vertices=simplify(groups,id,far);
  for(const [idx,g] of groups.entries()) {
    const k=kind(g.name), bucket=material(plain&&!['glass','rim','shadow'].includes(k)?'paint':k);
    const thin=/wing|tail|stabilator|flap|aileron|slat|fin|rudder|spoiler/.test(g.name);
    const ps=vertices[idx];
    const tris=[],connected=new Map(),uniq=new Set();
    for(const poly of g.faces)for(let j=1;j<poly.length-1;j++){
      const vs=[ps[poly[0]],ps[poly[j]],ps[poly[j+1]]];
      const [a,b,c]=vs;
      if(a===b||b===c||a===c)continue;
      const n=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a));
      if(n.lengthSq()<1e-15)continue;
      const key=vs.map(v=>v.toArray().join(',')).sort().join('/');
      if(uniq.has(key))continue;uniq.add(key);
      n.normalize();
      for(const p of vs){
        if(!connected.has(p))connected.set(p,[]);
        connected.get(p).push(n)
      }
      tris.push({vs,n})
    }
    for(const {vs,n} of tris) {
      const isFin=/vartical|rudder|^v-tail|^fin$/.test(g.name);
      const side=isFin||(!thin&&Math.abs(n.x)>.646);
      const positive=isFin&&id==='f15j'?n.x>0:vs.reduce((a,p)=>a+p.x,0)>0;
      for(const p of vs) {
        const smooth=new T.Vector3();
        for(const q of connected.get(p))if(n.dot(q)>.61)smooth.add(q);
        smooth.normalize();
        bucket.p.push(p.x,p.y,p.z);bucket.n.push(...smooth.toArray());
        const v=side?(positive?1928:1544)-p.y*120:640+p.x*160;
        bucket.uv.push((1024+p.z*200)/2048,1-v/2048);
        const ao=thin||k==='glass'?1:.94+.06*Math.tanh(p.y*4);
        bucket.a.push(ao,ao,ao)
      }
      nTri++
    }
  }
  for(const {mat,p,n,uv,a} of buckets.values()) {
    if(!p.length){mat.dispose();continue}
    const geo=new T.BufferGeometry();
    for(const [label,arr,sz] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',a,3]])
      geo.setAttribute(label,new T.Float32BufferAttribute(arr,sz));
    mat.vertexColors=true;
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);
    mesh.name=mat.name;mesh.castShadow=true;mesh.receiveShadow=true;shell.add(mesh)
  }
  shell.name='F5 / '+id+(far?' / far':' / near');
  shell.userData.triangles=nTri;
  return shell
}

/** The caller owns only the returned object. No global registrations or scene side effects. */
export function buildF5Exhibit(id,{plain=false,farDistance=32}={}) {
  const entry=F5.find(x=>x.id===id);if(!entry)throw RangeError('F5 exhibit ID');
  if(!Number.isFinite(farDistance)||farDistance<=0)throw RangeError('farDistance');
  let atlas=null;
  if(typeof document!=='undefined'){
    atlas=new T.CanvasTexture(paint(id,plain));
    atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;atlas.name='F5 / '+id+' / paint';
  }
  const groups=source(id),root=new T.LOD();
  const near=buildSurface(id,groups,atlas,false,plain);
  const far=buildSurface(id,groups,atlas,true,plain);
  root.addLevel(near,0);root.addLevel(far,farDistance,.08);
  root.name=entry.name+' / F5';root.userData={...entry};far.visible=false;
  let released=false;
  function dispose(){
    if(released)return;
    root.removeFromParent();
    root.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();obj.material.dispose()}});
    if(atlas){atlas.dispose();atlas.image.width=atlas.image.height=1}
    released=true
  }
  return {root,near,far,dispose}
}

