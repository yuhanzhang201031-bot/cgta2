import * as T from 'three';
import {plates} from './plates.mjs';
import {livery} from './finish.mjs';

export const exhibits = Object.freeze(Object.keys(plates).map(id=>{
  const {title,label,note}=plates[id];
  return Object.freeze({id,title,label,note});
}));
const mix=(a,b,t)=>a+(b-a)*t;
const signed=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
function samples(knots,n) {
  const rows=[];
  for(let j=0;j<knots.length-1;j++) for(let i=0;i<n;i++){
    const t=i/n;
    rows.push(knots[j].map((a,k)=>{
      const b=knots[j+1][k],p=knots[Math.max(0,j-1)][k],q=knots[Math.min(knots.length-1,j+2)][k];
      const d=(b-p)*.5,e=(q-a)*.5;
      return Math.max(Math.min(a,b),Math.min(Math.max(a,b),a+d*t+(3*(b-a)-2*d-e)*t*t+(2*(a-b)+d+e)*t*t*t));
    }));
  }
  return rows.concat([knots.at(-1)]);
}
function point(rows,u){
  const pos=u*(rows.length-1),i=Math.min(rows.length-2,Math.floor(pos));
  return rows[i].map((a,k)=>mix(a,rows[i+1][k],pos-i));
}
function split(rows,at) {
  const i=rows.findIndex(a=>a[0]<at);
  const a=rows[i-1],b=rows[i],m=a.map((v,j)=>mix(v,b[j],(at-a[0])/(b[0]-a[0])));
  return [rows.slice(0,i).concat([m]),[m,...rows.slice(i)]];
}
function grid(rows,reverse=false,wrap=false){
  const w=rows[0].length,xyz=[],uv=[],ix=[];
  rows.forEach((r,j)=>r.forEach(([x,y,z,s,t],i)=>{
    xyz.push(x,y,z);uv.push(s,t);
    if(!i||!j)return;
    const a=i+w*j,b=a-w-1;
    if(reverse) ix.push(b,a,b+1,b,a-1,a);
    else ix.push(b,b+1,a,b,a,a-1);
  }));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();
  if(wrap){
    const normals=g.getAttribute('normal');
    const v=new T.Vector3(),q=new T.Vector3();
    rows.forEach((_,j)=>{
      const a=j*w,b=a+w-1;
      v.fromBufferAttribute(normals,a).add(q.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,v.x,v.y,v.z);normals.setXYZ(b,v.x,v.y,v.z);
    });
  }
  return g;
}
function cap(row,front){
  const ring=row.slice(0,-1),n=ring.length;
  const center=ring.reduce((a,p)=>a.map((v,i)=>v+p[i]/n),[0,0,0]);
  const g=new T.BufferGeometry(),pos=[...center],ix=[];
  ring.forEach((p,i)=>{
    pos.push(...p.slice(0,3));
    const a=i+1,b=(i+1)%n+1;
    if(front) ix.push(0,b,a); else ix.push(0,a,b);
  });
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array((n+1)*2).fill(.5),2));
  g.setIndex(ix);g.computeVertexNormals();return g;
}
// Merge only equal finishes, retaining per-surface split normals and UVs.
function combine(list){
  const g=new T.BufferGeometry(),indices=[];
  for(const name of ['position','normal','uv']){
    const dim=name==='uv'?2:3;
    const values=new Float32Array(list.reduce((s,p)=>s+p.getAttribute(name).array.length,0));
    let offset=0;
    for(const p of list){
      const a=p.getAttribute(name).array;
      values.set(a,offset);offset+=a.length;
    }
    g.setAttribute(name,new T.BufferAttribute(values,dim));
  }
  let base=0;
  for(const p of list){
    for(const i of p.index.array)indices.push(i+base);
    base+=p.getAttribute('position').count;p.dispose();
  }
  g.setIndex(indices);g.computeBoundingSphere();g.computeBoundingBox();return g;
}

export function makeExhibit(id,level=0) {
  if(!Object.hasOwn(plates,id)||![0,1,2].includes(level))throw new RangeError('Unknown F4 exhibit or detail');
  const art=plates[id], p=art.palette, steel=art.number==='31';
  const group=new T.Group();group.name='f4/'+id+'/'+level;
  const sections=new Map();
  const surface=(tag,geometry)=>{
    if(!sections.has(tag))sections.set(tag,[]);
    sections.get(tag).push(geometry);
  };
  const near=level===0, far=level===2, count=[36,20,10][level], slope=[4,2,1][level];
  function contour(row,n,side,curve,u,inflate=0,slant=0) {
    const [z,w,h,y,x=0]=row;
    return Array.from({length:n+1},(_,i)=>{
      const a=(i/n-.5)*Math.PI*2, vx=signed(Math.sin(a),curve),vy=signed(Math.cos(a),curve);
      return [side*x+(w+inflate)*vx,y+(h+inflate)*vy,z+slant*vy,u,i/n];
    });
  }
  function band(row,side,curve,color,width,h=.009,slant=0){
    const arc=[-.5,.5].map(t=>contour([row[0]+t*width,...row.slice(1)],count,side,curve,t+.5,h,slant));
    surface(color,grid(arc,true,true));
  }
  function loft(rows,tag,curve,side=0,front='accent',back='accent',slant=0,n=count) {
    const strips=rows.map((r,i)=>contour(r,n,side,curve,i/(rows.length-1),0,slant*Math.max(0,1-(rows[0][0]-r[0])/.44)));
    surface(tag,grid(strips,false,true));
    if(front)surface(front,cap(strips[0],true));
    if(back)surface(back,cap(strips.at(-1),false));
  }
  const body=samples(art.body,slope);
  const [nose,fuselage]=split(body,art.seal);
  loft(nose,'nose',art.curve,0,'nose',null);
  loft(fuselage,'hull',art.curve,0,null,'trim');
  if(!far)band(fuselage[0],0,art.curve,'trim',.035);
  loft(samples(art.bridge,slope),'ridge',.88,0,'ridge','ridge',0,far?8:count);
  art.glass.forEach((shell,index)=>{
    const rows=samples(shell,slope);
    loft(rows,'glass',steel?.81:.94,0,'frame','frame',0,far?8:count);
    if(far)return;
    for(const u of art.frames[index]){
      const ring=point(rows,u);
      band(ring,0,steel?.81:.94,'frame',steel?.056:.047,.011);
      if(near)band(ring,0,steel?.81:.94,'bright',.012,.015);
    }
    if(near){
      for(const side of [-1,1]) {
        const glint=rows.slice(2,-2).map(([z,w,h,y],i,arr)=>[0,1].map(k=>{
          const a=.53+.034*k*Math.sin(Math.PI*(i+1)/(arr.length+1));
          const e=steel?.81:.94;
          return [side*(w+.004)*signed(Math.sin(a),e),y+(h+.004)*signed(Math.cos(a),e),z,k,i/arr.length];
        }));
        surface('glint',grid(glint,side<0));
      }
    }
  });
  function blade(stations,upper,side,vertical=false){
    const steps=[12,6,3][level];
    const top=[],bottom=[],span=[0];
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      span.push(span.at(-1)+Math.hypot(a[0]-b[0],a[1]-b[1]));
    }
    for(let i=0;i<stations.length;i++){
      const [x,y,front,back,d]=stations[i];
      const s=span[i]/span.at(-1), a=[],b=[];
      for(let k=0;k<=steps;k++){
        const u=.5-.5*Math.cos(Math.PI*k/steps),z=mix(front,back,u);
        const depth=d*(.103+.96*Math.sqrt(4*u*(1-u))*(1.19-.58*u));
        for(const sign of [1,-1]){
          const dx=vertical?sign*depth:0,dy=vertical?0:depth*sign;
          (sign===1?a:b).push([side*(x+dx),y+dy,z,u,s]);
        }
      }
      top.push(a);bottom.push(b);
    }
    const rev=vertical?side<0:side>0;
    const skin=vertical&&side<0?'finReverse':upper;
    surface(skin,grid(top,rev));
    surface(vertical?(side<0?'fin':'finReverse'):(upper==='wing'&&art.number==='29'?'wing':'belly'),grid(bottom,!rev));
    const edge=(edgeIndex,flip)=>surface('trim',grid(top.map((row,i)=>[row.at(edgeIndex),bottom[i].at(edgeIndex)]),flip));
    edge(0,!rev);edge(-1,rev);
    surface(vertical?'accent':'trim',grid([top.at(-1),bottom.at(-1)],!rev));
    surface('belly',grid([top[0],bottom[0]],rev));
  }
  for(const side of [-1,1]){
    const form=samples(art.cheeks,slope);
    const [front,back]=split(form,art.rim);
    const power=steel?.48:.79;
    const rake=steel?.145:-.067;
    loft(front,'shell',power,side,'shadow',null,rake);
    loft(back,'metal',power,side,null,'shadow');
    if(!far){
      band(front[0],side,power,'trim',.07,.012,rake);
      band(back[0],side,power,'frame',.079,.011);
      band(back.at(-1),side,power,'bright',.052,.009);
      if(near){
        for(const u of [.21,.53,.78])band(point(back,u),side,power,'frame',.018,.01);
        const lip=front[0];
        for(const k of [.83,.9]){
          const inset=[lip[0]+.009,lip[1]*k,lip[2]*k,lip[3],lip[4]];
          band(inset,side,power,'metal',.025,.002,rake*k);
        }
        const end=back.at(-1);
        const ring=[end[0]-.009,end[1]*.84,end[2]*.84,end[3],end[4]];
        band(ring,side,power,'frame',.023);
      }
    }
    blade(art.brow,'brow',side);
    blade(art.wing,'wing',side);
    blade(art.tail,'tail',side);
    blade(art.crest,'fin',side,true);
  }
  const spec={
    hull:[p[0],.54,.24],shell:[p[0],.54,.27],ridge:[p[1],.53,.25],
    wing:[p[0],.49,.23],brow:[p[0],.52,.25],tail:[p[1],.49,.27],
    fin:[p[2],.53,.25],finReverse:[p[2],.53,.25],nose:[p[7],.58,.32],
    belly:[p[3],.54,.23],shadow:['#111c26',.67,.1],metal:['#687380',.38,.71],
    frame:[p[4],.35,.59],trim:[p[3],.38,.47],accent:[p[5],.44,.31],
    bright:[p[6],.31,.54],glass:[p[8],.142,.62],glint:['#cdeffa',.22,.19]
  };
  const painted=new Set(['wing','brow','tail','fin','finReverse','hull','shell']);
  for(const [tag,list] of sections){
    const [color,roughness,metalness]=spec[tag];
    const map=painted.has(tag)?livery(art,tag==='finReverse'?'fin':tag,level,tag==='finReverse'):null;
    const mat=new T.MeshStandardMaterial({map,color:map?'#ffffff':color,roughness,metalness,side:T.DoubleSide});
    if(tag==='glass'){mat.envMapIntensity=1.65;mat.emissive.set(p[8]).multiplyScalar(.29)}
    if(tag==='glint'){mat.emissive.set('#86c4dc').multiplyScalar(.32)}
    mat.name=tag;
    const mesh=new T.Mesh(combine(list),mat);
    mesh.name=group.name+'/'+tag;mesh.castShadow=true;mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}

export function makeGalleryLOD(id) {
  const root=new T.LOD();root.name='f4/'+id;
  [0,18,36].forEach((distance,i)=>root.addLevel(makeExhibit(id,i),distance,i?.065:0));
  return root;
}
export function disposeExhibit(root) {
  root.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
  });
  root.removeFromParent();
}
