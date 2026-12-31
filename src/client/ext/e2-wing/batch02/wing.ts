import * as T from 'three';
import {skin,styles,type Cut,type ModelId} from './paint';

export type Detail = 'near'|'mid'|'far';
export type Sheet = {
  group:T.Group; side:1|-1; low:boolean;
  point:(u:number,v:number)=>T.Vector3;
};
export type Fixture = {
  id:ModelId;root:T.Group;near:T.Group;far:T.Group;sheets:Sheet[];
};
type Patch={kind:string;mesh:T.Mesh;uv:T.BufferAttribute;cut:Cut;toSheet:T.Matrix4};
type Pose=(fade:number)=>void;
const clamp=(a:number)=>Math.max(0,Math.min(1,a));

function coordinates(sheet:Sheet){
  const {group,point,side}=sheet;
  const start=point(0,0).x,width=point(1,0).x-start;
  const inv=group.matrixWorld.clone().invert(), v=new T.Vector3();
  const parts:Patch[]=[];
  group.traverse(node=>{
    const ink=node.parent?.name==='slat-ink';
    if(node.parent?.name==='factory'||!(node instanceof T.Mesh)||!node.material.vertexColors||
      (!ink&&!['paint','metal'].includes(node.name)))return;
    const toSheet=new T.Matrix4().multiplyMatrices(inv,node.matrixWorld);
    const a=node.geometry.attributes.position;
    const uv=new T.BufferAttribute(new Float32Array(a.count*2),2);
    let kind=ink?'ink':node.name==='metal'?'slat':'field';
    for(let ancestor=node.parent;ancestor&&ancestor!==group;ancestor=ancestor.parent){
      const role=ancestor.userData.role;
      if(role?.startsWith('cs:'))kind=role.split(':')[1];
    }
    const cut:Cut={kind,start:1,end:0,front:1,back:0};
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(toSheet);
      const u=clamp((side*v.x-start)/width),front=point(u,0).z,back=point(u,1).z;
      const t=clamp((front-v.z)/(front-back));
      uv.setXY(i,u,t);
      cut.start=Math.min(cut.start,u);cut.end=Math.max(cut.end,u);
      cut.front=Math.min(cut.front,t);cut.back=Math.max(cut.back,t);
    }
    parts.push({mesh:node,uv,kind,cut,toSheet});
  });
  return parts;
}

// This is a display morph, keyed by one scrubber. No runtime state or hinge values.
// The forward row of a coloured patch stays welded to its original paint boundary.
function fold(p:Patch,width:number,id:ModelId):Pose {
  const {mesh,cut,kind,uv,toSheet}=p;
  const pos=mesh.geometry.attributes.position;
  const raw=Float32Array.from(pos.array);
  const local=new T.Matrix3().setFromMatrix4(toSheet.clone().invert());
  const nudge=new T.Vector3(0,1,0).applyMatrix3(local);
  const offsets=new Float32Array(pos.count);
  const depth=kind==='slat'?-.011:kind==='flap'?-.021:kind==='elevon'?(cut.start>.42?.019:-.019):.016;
  for(let i=0;i<pos.count;i++){
    const t=clamp((uv.getY(i)-cut.front)/Math.max(.001,cut.back-cut.front));
    const v=kind==='slat'?1-t:t;
    offsets[i]=width*depth*v*(id==='f104c'?1.2:1);
  }
  mesh.frustumCulled=false;
  return amount=>{
    for(let i=0;i<pos.count;i++){
      const d=amount*offsets[i];
      pos.setXYZ(i,raw[3*i]+d*nudge.x,raw[3*i+1]+d*nudge.y,raw[3*i+2]+d*nudge.z);
    }
    pos.needsUpdate=true;
    // Keep the authored vertex normals. Several v0 panels are non-indexed.
    // Recomputing per triangle here would break the smooth painted surface.
  };
}

// Relief is stamped onto the unmarked field of each wing. Every sample has
// a bottom vertex and all walls close back into the original painted surface.
function relief(sheet:Sheet,field:Patch,id:ModelId){
  const {group,side,point}=sheet, art=styles[id],width=point(1,0).x-point(0,0).x;
  const source=new T.Mesh(field.mesh.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  source.matrixAutoUpdate=false;source.matrixWorld.copy(field.toSheet);
  const ray=new T.Raycaster();ray.ray.direction.set(0,-1,0);
  const vtx:number[]=[],idx:number[]=[],rgb:number[]=[];
  const colors=source.geometry.attributes.color;
  function triangle(a:number,b:number,c:number){if(side===1)idx.push(a,b,c);else idx.push(a,c,b);}
  function stamp(u:number,v:number,rise:number,mul:number,inlay=false){
    const q=point(u,v);q.x*=side;
    ray.ray.origin.set(q.x,q.y+width,q.z);
    const hit=ray.intersectObject(source,false)[0];
    if(!hit?.face)throw Error('E2B2: no exterior at '+id+' '+u+' '+v);
    const color=new T.Color().fromBufferAttribute(colors,hit.face.a);
    if(inlay)color.lerp(new T.Color(art.accent),.69);
    color.multiplyScalar(mul);
    const h=hit.point,n=vtx.length/3;
    vtx.push(h.x,h.y+width*rise,h.z,h.x,h.y-width*.00085,h.z);
    rgb.push(color.r,color.g,color.b,.05,.067,.079);
    return n;
  }
  for(const [u,v,w,h,shape] of art.plates){
    const round=shape==='seal', steps=round?20:16;
    const lift=art.technique==='heritage'?.00245:.00325;
    const centre=stamp(u,v,lift,.78,shape==='badge');
    const rings=round?[.18,.3,.66,.76,.84,1]:[.19,.69,.8,1];
    const tones=round?[.58,1.54,.93,.42,1.59,.38]:[.91,.91,1.33,.36];
    for(const [k,r] of rings.entries()){
      const base=vtx.length/3;
      for(let j=0;j<steps;j++){
        const a=j*2*Math.PI/steps;
        const f=(n:number)=>Math.sign(n)*Math.pow(Math.abs(n),round?1:.45);
        const dot=k===rings.length-3&&j%4===0;
        stamp(u+w*.5*r*f(Math.cos(a)),v+h*.5*r*f(Math.sin(a)),
          lift*(r===1?.31:r>.86?.83:1)+(dot?.00053:0),dot?.24:tones[k],shape==='badge'&&r<.45);
      }
      for(let j=0;j<steps;j++){
        const a=base+2*j,b=base+2*((j+1)%steps);
        if(k===0){triangle(centre,a,b);triangle(centre+1,b+1,a+1);}
        else {
          const x=a-2*steps,y=b-2*steps;
          triangle(x,a,b);triangle(x,b,y);
          triangle(x+1,b+1,a+1);triangle(x+1,y+1,b+1);
        }
        if(k===rings.length-1){
          triangle(a,a+1,b);triangle(a+1,b+1,b);
        }
      }
    }
  }
  source.material.dispose();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vtx,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:art.technique==='silver'?.36:.2,
    roughness:.59,flatShading:true});
  const cover=new T.Mesh(g,material);
  cover.name='E2B2/'+id+'/'+(side>0?'L':'R')+'/trim';
  cover.userData.samples=vtx.length/6;cover.userData.shellFaces=idx.length/3;
  group.add(cover);return cover;
}

// Only pass a freshly built, private display fixture. No global registration.
export function decorate(f:Fixture){
  if(!Object.hasOwn(styles,f.id))throw Error('E2 batch 02 models only');
  const poses:Pose[]=[],extras:T.Mesh[]=[],materials:T.MeshStandardMaterial[]=[];
  const undo:(()=>void)[]=[];
  const stats={sheets:f.sheets.length,frontSamples:0,reliefTriangles:0,parts:[] as string[]};
  let map:T.CanvasTexture|undefined;
  f.root.updateMatrixWorld(true);
  for(const sheet of f.sheets){
    const {group,point,low,side}=sheet;
    const parts=coordinates(sheet);
    const width=point(1,0).x-point(0,0).x;
    if(f.id==='tornado'){
      // Graphic fan transition in the isolated local frame. Both LODs share it.
      const original=group.matrix.clone(),auto=group.matrixAutoUpdate;
      group.matrixAutoUpdate=false;
      poses.push(fade=>{
        group.matrix.copy(original);
        group.matrix.elements[0]*=1-.102*fade;
        group.matrix.elements[2]-=side*.303*fade;
        group.matrixWorldNeedsUpdate=true;
      });
      undo.push(()=>{group.matrix.copy(original);group.matrixAutoUpdate=auto;group.matrixWorldNeedsUpdate=true;});
    }
    if(low) continue;
    map??=skin(f.id,parts.filter(p=>p.kind!=='field'&&p.kind!=='ink').map(p=>p.cut));
    for(const p of parts){
      const {mesh,kind}=p;
      const old=mesh.material as T.MeshStandardMaterial,base=mesh.geometry;
      if(kind==='ink'){
        const cut=parts.find(s=>s.kind==='slat')!.cut;
        const cull=mesh.frustumCulled;
        mesh.geometry=base.clone();
        poses.push(fold({...p,kind:'slat',cut},width,f.id));
        undo.push(()=>{mesh.geometry.dispose();mesh.geometry=base;mesh.frustumCulled=cull;});
        stats.parts.push((side>0?'L':'R')+'/ink');
        continue;
      }
      const mat=old.clone();mat.map=map;mat.bumpMap=map;mat.bumpScale=.012;
      const family=styles[f.id].technique;
      mat.roughness=family==='silver'?.58:family==='heritage'?.68:kind==='field'?.58:.49;
      mat.metalness=family==='silver'?.2:family==='heritage'?.12:.2;
      mat.color.multiplyScalar(family==='silver'?1.13:family==='shadow'?1.28:1.1);
      mesh.material=mat;materials.push(mat);
      mesh.geometry=base.clone();mesh.geometry.setAttribute('uv',p.uv);
      const cull=mesh.frustumCulled;
      undo.push(()=>{mesh.geometry.dispose();mesh.geometry=base;mesh.material=old;mesh.frustumCulled=cull;});
      if(kind!=='field')poses.push(fold(p,width,f.id));
      stats.parts.push((side>0?'L':'R')+'/'+kind);
    }
    const extra=relief(sheet,parts.find(p=>p.kind==='field')!,f.id);
    stats.frontSamples+=extra.userData.samples;
    stats.reliefTriangles+=extra.geometry.index!.count/3;
    extras.push(extra);
  }
  return {
    stats,
    pose(v:number){
      const t=Number.isFinite(v)?clamp(v):0;
      for(const update of poses)update(t*t*(3-2*t));
    },
    detail(level:Detail){
      f.near.visible=level!=='far';f.far.visible=level==='far';
      extras.forEach(o=>o.visible=level==='near');
      materials.forEach(m=>m.bumpScale=level==='near'?.012:0);
    },
    dispose(){
      for(const m of extras){m.removeFromParent();m.geometry.dispose();(m.material as T.Material).dispose();}
      undo.forEach(fn=>fn());materials.forEach(m=>m.dispose());map?.dispose();
    }
  };
}

