// E9 is invoked only at the original body-loft call. Never edits the shared
// spec, builder, other buckets or the global paint material at runtime.
import * as T from 'three';
import { portraits } from './portraits.js';
import { coating } from './surface.js';

const ease = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
const bell = (a,p,b,x) => ease(a,p,x)*(1-ease(p,b,x));
const cap = [0,0,0,0,0,0];
function section(plan, f) {
  const x = f*100, list = plan.sections;
  let r=0;
  while(r<list.length && list[r][0]<x) ++r;
  const a = list[r-1] || cap, b = list[r] || [100,0,0,0,0,0];
  const s = ease(a[0],b[0],x);
  const [start,peak,end,height,power] = plan.ridge;
  const v = k => T.MathUtils.lerp(a[k],b[k],s)*.01;
  return {w:v(1), t:v(2), b:v(3), shoulder:v(4), y:v(5),
    ridge:bell(start,peak,end,x)*height*.01, power};
}

// Keep the original white-space fit, lip boundaries and glazing rim.
// Deform only the disposable surface, including its underside. The same
// analytic profile is sampled in both LODs. No overlaid second hull.
function contour(spec, plan, G, tools, R, N) {
  const pos=G.getAttribute('position'), uv=new Float32Array(pos.count*2);
  const {zN,Lb,station}=tools, canopy=spec.canopy;
  const canopy0=canopy.zf0/spec.L, canopy1=canopy.zf1/spec.L;
  for(let i=0; i<=N; ++i) {
    const start=i*(R+1);
    let f=T.MathUtils.clamp((zN-pos.getZ(start))/Lb,0,1);
    // On the F-100 artwork only, ease the flat mouth into a rounder
    // cheek. Sample its short transition explicitly on the coarse mesh.
    if(spec.id==='f100' && !tools.near && i===1){
      f=.021;
      const rim=station(spec.body,f);
      for(let j=0;j<=R;j++) {
        const p=tools.ring(rim,2*Math.PI*(j/R-.25));
        pos.setXYZ(start+j,p.x,p.y,zN-f*Lb);
      }
    }
    const st=station(spec.body,f);
    const cheek=spec.id==='f100' ? .289*ease(0,.017,f)*(1-ease(.018,.100,f)) : 0;
    const d=section(plan,f);
    const fade=ease(.022,.092,f)*(1-ease(.828,.965,f));
    const guard=ease(canopy0-.036,canopy0-.008,f)*(1-ease(canopy1+.008,canopy1+.052,f));
    for(let j=0; j<=R; ++j) {
      const k=start+j, x=pos.getX(k), y=pos.getY(k)-st.y;
      const a=2*Math.PI*(j/R-.25);
      const up=Math.max(0,Math.sin(a)), side=Math.abs(Math.cos(a));
      const gain=fade*(1-guard*ease(.10,.52,up));
      const facet=4*side*side*up*up;
      const dx=x*(d.w+d.shoulder*facet);
      const dy=y*(y>0?d.t:d.b)+st.t*(d.y+d.ridge*Math.pow(up,d.power));
      pos.setXY(k,x+gain*dx,st.y+y+gain*dy+cheek*y);
      uv[k*2]=f;
      uv[k*2+1]=j/R;
    }
  }
  // Optional centres of the original front/back caps.
  for(let i=(R+1)*(N+1); i<pos.count; ++i) {
    uv[i*2]=(zN-pos.getZ(i))/Lb;
    uv[i*2+1]=.5;
  }
  G.setAttribute('uv',new T.BufferAttribute(uv,2));
  G.computeVertexNormals();
  const normals=G.getAttribute('normal');
  const v=new T.Vector3(), w=new T.Vector3();
  for(let i=0;i<=N;++i) {
    const j=i*(R+1);
    v.fromBufferAttribute(normals,j).add(w.fromBufferAttribute(normals,j+R)).normalize();
    normals.setXYZ(j,v.x,v.y,v.z);
    normals.setXYZ(j+R,v.x,v.y,v.z);
  }
  G.computeBoundingSphere();
}

// A narrow painted reveal on the oval F-100 opening hides the see-through
// edge of the original single-sided surface. The first ring stays fixed.
function foldEdge(g,R,spec,near) {
  const rim=spec.body[0], pos=g.attributes.position, d=spec.L;
  const rows=near ? [[.96,.0005,.62],[.90,.0022,.19],[.85,.015,.019]]
                  : [[.92,.001,.41],[.85,.015,.019]];
  const index=Array.from(g.index.array), q=R+1;
  const attrs={};
  for(const [key,attr] of Object.entries(g.attributes)){
    const array=new Float32Array(attr.array.length+rows.length*q*attr.itemSize);
    array.set(attr.array);
    attrs[key]=new T.BufferAttribute(array,attr.itemSize);
  }
  rows.forEach(([scale,offset,tint],row)=>{
    const start=pos.count+row*q, prev=row?start-q:0;
    for(let j=0;j<=R;++j){
      const i=start+j, a=2*Math.PI*(j/R-.25);
      attrs.position.setXYZ(i,pos.getX(j)*scale,rim.y+(pos.getY(j)-rim.y)*scale,pos.getZ(j)-d*offset);
      const v=new T.Vector3(-Math.cos(a),-Math.sin(a),row ? .08 : 1.52).normalize();
      attrs.normal.setXYZ(i,v.x,v.y,v.z);
      attrs.color.setXYZ(i,tint*.82,tint*.90,tint);
      attrs.uv.setXY(i,offset,j/R);
      if(j<R)index.push(prev+j,prev+j+1,i,prev+j+1,i+1,i);
    }
  });
  // Opaque shade at the end of the bevel, so the sky cannot show through.
  const last=pos.count+(rows.length-1)*q;
  for(let j=1;j<R-1;++j)index.push(last,last+j,last+j+1);
  for(const [key,attr] of Object.entries(attrs))g.setAttribute(key,attr);
  g.setIndex(index);
  g.computeBoundingSphere();
}

export function addColdWarBody(spec,group,tools,paint,colourBody) {
  if (!Object.hasOwn(portraits,spec.id) || spec.facet || !spec.canopy) return false;
  const plan=portraits[spec.id], {near,loft,Lb,zN}=tools;
  const R=near?56:16, N=near?104:20;
  const G=loft(spec.body,Lb,zN,R,N,{
    openNose:!!spec.noseIntake,openTail:!!spec.openTail,angle0:-Math.PI/2
  });
  contour(spec,plan,G,tools,R,N);
  colourBody(G);
  const mat=paint.clone();
  coating(mat,G,plan,near,spec);
  if(spec.id==='f100')foldEdge(G,R,spec,near);
  const mesh=new T.Mesh(G,mat);
  // Preserve the names used by openNewJetCockpit and the factory paint pass.
  mesh.name='paint';
  mesh.userData.e9Body=spec.id;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return true;
}
