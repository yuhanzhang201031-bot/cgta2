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
    if(node.parent?.name==='factory'||!(node instanceof T.Mesh)||!node.material.vertexColors||node.name&&node.name!=='paint')return;
    const toSheet=new T.Matrix4().multiplyMatrices(inv,node.matrixWorld);
    const a=node.geometry.attributes.position;
    const uv=new T.BufferAttribute(new Float32Array(a.count*2),2);
    let kind='field';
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
  const depth=kind==='spoiler'?.027:kind==='flap'?-.033:kind==='elevon'?(cut.start>.42?.017:-.021):.021;
  for(let i=0;i<pos.count;i++){
    const t=clamp((uv.getY(i)-cut.front)/Math.max(.001,cut.back-cut.front));
    offsets[i]=width*depth*t*(id==='f117'?.79:1);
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

// Each relief is a solid bevelled ribbon. Its bottom lip sits inside the v0 mesh.
// The walls share their rim vertices so the reveal stays closed at any pose.
function relief(sheet:Sheet,field:Patch,id:ModelId,poses:Pose[]){
  const {group,side,point}=sheet, art=styles[id];
  const source=new T.Mesh(field.mesh.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  source.matrixAutoUpdate=false;source.matrixWorld.copy(field.toSheet);
  const ray=new T.Raycaster();ray.ray.direction.set(0,-1,0);
  const width=point(1,0).x-point(0,0).x;
  let samples=0;
  const paintAt=(u:number,v:number)=>{
    const q=point(u,v);q.x*=side;
    ray.ray.origin.set(q.x,q.y+width,q.z);
    const hit=ray.intersectObject(source,false)[0];
    if(!hit)throw Error('Missing wing skin '+id+' at '+u+', '+v);
    samples++;
    return hit.point;
  };
  const positions:number[]=[],colors:number[]=[],offsets:number[]=[],indices:number[]=[];
  const dark=id==='f117';
  function vertex(q:T.Vector3,tone:string,lift:number,travel:number){
    positions.push(q.x,q.y+width*lift,q.z);
    const color=new T.Color(tone);if(!dark)color.multiplyScalar(id==='av8b'?.51:id==='su35'?.73:.81);
    colors.push(color.r,color.g,color.b);offsets.push(travel*width);
    return offsets.length-1;
  }
  // Split at each span station and across the curve. End caps are straight cuts.
  function tile(a:number,b:number,c:number,d:number,style:'edge'|'cover'|'brake',variant:number){
    const n=Math.max(5,Math.ceil((b-a)*37));
    const steps=[0,.045,.19,.39,.6,.82,.95,1];
    const row=steps.length, base=offsets.length;
    const face=style==='edge'?art.edge:art.panel;
    const lip=dark?'#171c24':'#35424c', rim=dark?'#596472':'#dde4e5';
    const addQuad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d);
    for(let i=0;i<=n;i++){
      const t=i/n,u=a+(b-a)*t;
      for(let j=0;j<row;j++){
        const k=steps[j], bevel=i===0||i===n||j===0||j===row-1;
        const q=paintAt(u,c+(d-c)*k);
        const lift=style==='edge'?.009*(1-k):style==='brake'?.023*k:0;
        const tone=bevel?lip:j===1?rim:j===row-2?art.panel:variant%2===1?face:art.edge;
        const top=vertex(q,tone,bevel?.00145:.0031,lift);
        vertex(q,lip,-.002,0);
        if(j>0&&i>0){
          const left=top-2*row;
          addQuad(left-2,top-2,top,left);
          addQuad(left+1,top+1,top-1,left-1);
        }
        if(i>0&&(j===0||j===row-1))addQuad(top-2*row,top,top+1,top-2*row+1);
        if(j>0&&(i===0||i===n))addQuad(top-2,top-1,top+1,top);
      }
    }
    if(offsets.length-base!==2*row*(n+1))throw Error('E2 rim');
  }
  const stops:Record<ModelId,number[]>={
    f14d:[.09,.27,.43,.56,.74,.90,.964],su35:[.13,.38,.53,.71,.896,.957],
    av8b:[.09,.29,.52,.64,.81,.943],mig21:[.096,.26,.4,.58,.7,.87,.941],f117:[]
  };
  const marks=stops[id];
  for(let j=1;j<marks.length;j++){
    tile(marks[j-1]+.002,marks[j]-.002,.046,id==='mig21'?.097:.132,'edge',j);
  }
  if(id==='su35'||id==='av8b'||id==='mig21'){
    const u=id==='av8b'?.309:id==='su35'?.274:.135;
    tile(u,u+.119,.425,.55,'brake',1);
    tile(u+.126,u+.197,.425,.55,'brake',1);
  }
  if(dark){
    tile(.52,.581,.186,.225,'cover',1);
    tile(.588,.623,.186,.225,'cover',0);
    tile(.814,.892,.49,.557,'cover',1);
  }
  const shellFaces=indices.length/3;
  if(id==='f14d'){
    // A painted ring, radial studs and a centre medallion over the plain v0 disk.
    const disk=group.children.find(o=>o instanceof T.Mesh&&!o.material.vertexColors) as T.Mesh|undefined;
    if(disk){
      const box=new T.Box3().setFromBufferAttribute(disk.geometry.attributes.position as T.BufferAttribute);
      const r=box.max.x, top=box.max.y;
      const bands:[number,number,string][]=[
        [.004,.004,'#6b7d89'],[.42,.004,'#8495a3'],[.47,.003,'#41515e'],
        [.51,.004,'#bccbd2'],[.86,.004,'#9daab5'],[.89,.003,'#4b5662'],[.95,.002,'#d4dfe1']
      ];
      for(let j=0;j<48;j++){
        const a=j*Math.PI/24;
        for(const [k,h,color] of bands){
          vertex(new T.Vector3(r*k*Math.cos(a),top,r*k*Math.sin(a)),color,h,0);
        }
      }
      const n=bands.length,origin=offsets.length-48*n;
      for(let i=0;i<48;i++){
        const a=origin+i*n,b=origin+(i+1)%48*n;
        for(let j=1;j<n;j++)indices.push(a+j-1,a+j,b+j,b+j,b+j-1,a+j-1);
        if(i%4===0){
          const angle=i*Math.PI/24;
          const center=new T.Vector3(.703*r*Math.cos(angle),top,.703*r*Math.sin(angle));
          const f=vertex(center,'#ffffff',.0054,0);
          for(let j=0;j<6;j++){
            const p=center.clone().add(new T.Vector3(.06*r*Math.cos(j*Math.PI/3),0,.06*r*Math.sin(j*Math.PI/3)));
            vertex(p,'#34434d',.0046,0);
            indices.push(f,f+j+1,f+(j+1)%6+1);
          }
        }
      }
    }
  }
  source.material.dispose();
  const geo=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(positions,3);
  geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:dark?.18:.23,roughness:.64,
    flatShading:true,vertexColors:true});
  const mesh=new T.Mesh(geo,mat);
  mesh.name='E2/'+id+'/'+(side===1?'left':'right')+'/relief';
  mesh.userData.samples=samples;mesh.userData.shellFaces=shellFaces;
  mesh.frustumCulled=false;group.add(mesh);
  if(!dark)poses.push(f=>{
    for(let i=0;i<offsets.length;i++)pos.setY(i,positions[3*i+1]+offsets[i]*f);
    pos.needsUpdate=true;geo.computeVertexNormals();
  });
  return mesh;
}

// Only pass a freshly built, private display fixture. No global registration.
export function decorate(f:Fixture){
  if(!Object.hasOwn(styles,f.id))throw Error('E2 samples only');
  const poses:Pose[]=[],extras:T.Mesh[]=[],materials:T.MeshStandardMaterial[]=[];
  const undo:(()=>void)[]=[];
  const stats={sheets:f.sheets.length,frontSamples:0,reliefTriangles:0,parts:[] as string[]};
  let map:T.CanvasTexture|undefined;
  f.root.updateMatrixWorld(true);
  for(const sheet of f.sheets){
    const {group,point,low,side}=sheet;
    const parts=coordinates(sheet);
    const width=point(1,0).x-point(0,0).x;
    if(f.id==='f14d'){
      // Graphic fan transition in the isolated local frame. Both LODs share it.
      const original=group.matrix.clone(),auto=group.matrixAutoUpdate;
      group.matrixAutoUpdate=false;
      poses.push(fade=>{
        group.matrix.copy(original);
        group.matrix.elements[0]*=1-.134*fade;
        group.matrix.elements[2]-=side*.398*fade;
        group.matrixWorldNeedsUpdate=true;
      });
      undo.push(()=>{group.matrix.copy(original);group.matrixAutoUpdate=auto;group.matrixWorldNeedsUpdate=true;});
    }
    if(low) continue;
    map??=skin(f.id,parts.filter(p=>p.kind!=='field').map(p=>p.cut));
    for(const p of parts){
      const {mesh,kind}=p;
      const old=mesh.material as T.MeshStandardMaterial,base=mesh.geometry;
      const mat=old.clone();mat.map=map;mat.bumpMap=map;mat.bumpScale=.012;
      mat.roughness=f.id==='mig21'?.385:f.id==='f117'?.7:kind==='field'?.56:.46;
      mat.metalness=f.id==='mig21'?.49:f.id==='f117'?.11:.23;
      mat.color.multiplyScalar(f.id==='f117'?1.87:1.13);
      mesh.material=mat;materials.push(mat);
      mesh.geometry=base.clone();mesh.geometry.setAttribute('uv',p.uv);
      const cull=mesh.frustumCulled;
      undo.push(()=>{mesh.geometry.dispose();mesh.geometry=base;mesh.material=old;mesh.frustumCulled=cull;});
      if(kind!=='field')poses.push(fold(p,width,f.id));
      stats.parts.push((side>0?'L':'R')+'/'+kind);
    }
    const extra=relief(sheet,parts.find(p=>p.kind==='field')!,f.id,poses);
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
