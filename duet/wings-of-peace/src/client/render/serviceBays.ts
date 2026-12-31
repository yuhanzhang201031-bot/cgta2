import * as T from 'three';

type Vertex=number[];
type Plane=(p:Vertex)=>number;
// Split the existing skin, keeping interpolated normals, colours and UVs on both leaves.
function extract(o:T.Mesh,planes:Plane[],edge?:(p:Vertex,q:Vertex)=>void){
  const g=o.geometry,idx=g.index,attrs=Object.entries(g.attributes);
  const p=g.getAttribute('position');
  const unchanged:number[]=[];
  if(!p||!attrs.length||attrs[0][0]!=='position')return;
  const read=(i:number)=>attrs.flatMap(([,a])=>Array.from({length:a.itemSize},(_,j)=>a.getComponent(i,j)));
  const take:Vertex[]=[],keep:Vertex[]=[];
  const emit=(ring:Vertex[],out:Vertex[])=>{
    for(let j=2;j<ring.length;j++){
      const a=ring[0],b=ring[j-1],c=ring[j];
      if([a,b,c].some((v,k)=>{const w=[b,c,a][k];return Math.hypot(v[0]-w[0],v[1]-w[1],v[2]-w[2])<1e-7;}))continue;
      out.push(a,b,c);
    }
  };
  for(let i=0;i<(idx?.count??p.count);i+=3){
    const ids=[0,1,2].map(j=>idx?idx.getX(i+j):i+j);
    const quick=ids.map(j=>[p.getX(j),p.getY(j),p.getZ(j)]);
    if(planes.some(f=>quick.every(q=>f(q)<0))){unchanged.push(...ids);continue;}
    const tri=ids.map(read);
    let core=tri;
    const off:Vertex[][]=[];
    for(const test of planes){
      const inside:Vertex[]=[],outside:Vertex[]=[];
      for(let j=0;j<core.length;j++){
        const a=core[j],b=core[(j+1)%core.length],f=test(a),h=test(b);
        (f>=0?inside:outside).push(a);
        if((f<0)!==(h<0)){
          const v=a.map((x,k)=>x+(b[k]-x)*f/(f-h));inside.push(v);outside.push(v);
        }
      }
      if(outside.length>=3)off.push(outside);
      core=inside;if(core.length<3)break;
    }
    if(core.length<3){keep.push(...tri);continue;}
    off.forEach(t=>emit(t,keep));emit(core,take);
    if(edge)core.forEach((v,j)=>{
      const q=core[(j+1)%core.length];
      if(planes.some(f=>Math.abs(f(v))+Math.abs(f(q))<1e-6))edge(v,q);
    });
  }
  if(!take.length)return;
  const pack=(list:Vertex[])=>{
    const h=new T.BufferGeometry();let n=0;
    for(const [key,a] of attrs){
      h.setAttribute(key,new T.Float32BufferAttribute(list.flatMap(v=>v.slice(n,n+a.itemSize)),a.itemSize));n+=a.itemSize;
    }
    if(h.attributes.normal)h.normalizeNormals();return h;
  };
  if(keep.length||unchanged.length){
    const h=pack(keep),extra=h.attributes.position.count;
    for(const [key,a] of attrs){
      const arr=new Float32Array((a.count+extra)*a.itemSize);
      if('isInterleavedBufferAttribute' in a||a.normalized){
        for(let j=0;j<a.count;j++)for(let k=0;k<a.itemSize;k++)arr[j*a.itemSize+k]=a.getComponent(j,k);
      }else arr.set(a.array);
      arr.set(h.attributes[key].array,a.count*a.itemSize);
      h.setAttribute(key,new T.Float32BufferAttribute(arr,a.itemSize));
    }
    for(let i=0;i<extra;i++)unchanged.push(p.count+i);
    h.setIndex(unchanged);o.geometry=h;
  }else o.visible=false;
  const cut=new T.Mesh(pack(take),o.material);cut.renderOrder=o.renderOrder;cut.name=o.name;
  cut.castShadow=o.castShadow;cut.receiveShadow=o.receiveShadow;return cut;
}

export function windscreen(hinge:T.Group,base:T.Group,station:number){
  const fixed=new T.Group();fixed.name='windscreen';
  hinge.updateWorldMatrix(true,true);
  const inv=hinge.matrixWorld.clone().invert();
  hinge.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const rel=inv.clone().multiply(o.matrixWorld);
    const front=extract(o,[v=>v[2]+rel.elements[14]-station]);
    if(front){front.applyMatrix4(rel);fixed.add(front);}
  });
  fixed.position.copy(hinge.position);base.add(fixed);
}

const well=new T.MeshStandardMaterial({color:0x354454,roughness:.74,side:T.DoubleSide});
const rib=new T.MeshStandardMaterial({color:0x98a4a8,roughness:.55,metalness:.36});
const rail=new T.MeshStandardMaterial({color:0x202931,roughness:.45,metalness:.57});
const line=new T.MeshStandardMaterial({color:0xc89449,roughness:.52,metalness:.52});
function block(parent:T.Object3D,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
// [lateral station, longitudinal station, half width, length, ceiling, racks]
const plans:Record<string,number[][]>={
  f22:[[0,.94, .90,4.14,-.09,6]],
  j20:[[0,.20,1.03,4.48,-.055,4]],
  su57:[[0,1.55,.65,3.66,-.025,2],[0,-2.49,.65,3.78,-.025,2]],
  f35a:[[-.56,.37,.33,3.42,-.03,2],[.56,.37,.33,3.42,-.03,2]]
};
export function serviceBays(parent:T.Group,id:string,legs:number[][]){
  if(!plans[id] && id!=='su35')return;
  const wells:number[]=[];
  parent.userData.wells=wells;
  const shells=parent.children.filter((o):o is T.Mesh=>o instanceof T.Mesh);
  for(const [xc,zc,w,length,top,count] of [...(plans[id]??[]),...legs]){
    const interior=new T.Group();interior.name=count?'weapons-bay':'wheel-well';interior.position.set(xc,top,zc);
    const walls:number[]=[];
    for(const side of [-1,1]){
      const pivot=new T.Group(),x=xc+side*w;
      pivot.userData={role:count?'payloadDoor':'wellLeaf',side};
      const seam:number[]=[];
      const planes:Plane[]=[p=>top-p[1],p=>side*(p[0]-xc),p=>side*(x-p[0]),p=>zc+length/2-p[2],p=>p[2]-zc+length/2];
      for(const o of shells){
        const panel=extract(o,planes,(a,b)=>{
          if(Math.abs(a[0]-xc)+Math.abs(b[0]-xc)<1e-5)return;
          if(Math.abs(a[0]-x)<1e-5)seam.push(a[1]);
          const u=[a[0]-xc,a[1]-top,a[2]-zc],v=[b[0]-xc,b[1]-top,b[2]-zc];
          const U=[u[0],0,u[2]],V=[v[0],0,v[2]];
          walls.push(...u,...v,...U,...U,...v,...V);
        });
        if(panel)pivot.add(panel);
      }
      if(!pivot.children.length)continue;
      const py=seam.length?Math.min(...seam):top-.45;
      pivot.position.set(x,py,zc);
      for(const panel of pivot.children)(panel as T.Mesh).geometry.translate(-x,-py,-zc);
      const frame=new T.Group();frame.name='inner-frame';frame.visible=false;pivot.add(frame);
      // Riveted inner leaf and stiffeners rotate on the outer longitudinal sill.
      block(frame,well,w*.91,.024,length-.08,-side*w*.50,.023,0);
      for(let j=-3;j<=3;j++)block(frame,rib,w*.85,.033,.044,-side*w*.50,.05,j*length/7.6);
      for(const s of [-1,1])block(frame,rib,.04,.035,length-.19,-side*w*(.5+s*.32),.05,0);
      parent.add(pivot);
    }
    if(!walls.length)continue;
    if(!count)wells.push(xc);
    else interior.userData.rack={w,length,count};
    const skin=new T.BufferGeometry();skin.setAttribute('position',new T.Float32BufferAttribute(walls,3));skin.computeVertexNormals();
    interior.add(new T.Mesh(skin,well));parent.add(interior);
    block(interior,well,w*2,.034,length,0,.012,0);
    for(let j=-3;j<=3;j++)block(interior,rib,w*1.97,.065,.048,0,-.036,j*length/7.4);
    for(const side of [-1,1]){
      block(interior,line,.024,.025,length-.14,side*(w-.046),-.09,0);
      for(let j=-2;j<=2;j++)block(interior,rail,.065,.11,.07,side*(w-.05),-.061,j*length/5);
    }
    for(let i=0;i<count;i++){
      const x=w*((i+.5)*2/count-1);
      block(interior,rail,.112,.076,length*.72,x,-.086,0);
      block(interior,rib,.046,.028,length*.69,x,-.136,0);
      for(const s of [-1,1]){
        block(interior,rib,.144,.094,.26,x,-.143,s*length*.205);
        block(interior,rail,.091,.036,.19,x,-.196,s*length*.205);
      }
    }
  }
}
