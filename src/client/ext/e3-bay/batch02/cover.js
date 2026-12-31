import * as T from 'three';
import {editions,finish} from './surface.js';

// In local v0 X/Z space. Retain the original shell, project only onto its lower skin.
function surface(shell,z,s){
  const pos=shell.getAttribute('position'),index=shell.index;
  const triangles=[];
  function at(i){
    const p=index?index.getX(i):i;
    return [pos.getX(p),pos.getY(p),pos.getZ(p)-z];
  }
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const [a,b,c]=[at(i),at(i+1),at(i+2)];
    const l=Math.min(a[0],b[0],c[0]),r=Math.max(a[0],b[0],c[0]);
    const top=Math.max(a[2],b[2],c[2]),bottom=Math.min(a[2],b[2],c[2]);
    if(Math.min(a[1],b[1],c[1])>=0||r<-s.w*1.4||l>s.w*2.65||
      top<-.61*s.l||bottom>.61*s.l)continue;
    const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2];
    const det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-10)continue;
    triangles.push({l,r,top,bottom,a,b,c,dx,dz,ex,ez,det});
  }
  return function height(x,h){
    let y=Infinity;
    for(const t of triangles){
      if(x<t.l-1e-6||x>t.r+1e-6||h<t.bottom-1e-6||h>t.top+1e-6)continue;
      const {a,b,c,dx,dz,ex,ez,det}=t;
      const u=((x-a[0])*ez-(h-a[2])*ex)/det,v=((h-a[2])*dx-(x-a[0])*dz)/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)
        y=Math.min(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
    }
    return y;
  };
}
function ribbon(s,mid,painted,height){
  const rows=painted?s.edge:[[0,-1,1],[1,-1,1]], n=mid?8:19, segments=mid?13:38;
  const w=s.w*(painted?1:1.32),l=s.l*(painted?1:1.18);
  const strips=[rows[0]];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],slots=Math.ceil((b[0]-a[0])*segments);
    for(let j=1;j<=slots;j++)strips.push(a.map((v,k)=>v+(b[k]-v)*j/slots));
  }
  const xyz=[],uv=[],tri=[],groups=[],stride=n+1,total=stride*strips.length;
  function plane(reverse){
    const start=tri.length;
    strips.forEach(([t,left,right],row)=>{
      for(let j=0;j<=n;j++){
        const u=left+(right-left)*j/n,x=u*w,h=l*(.5-t),y=height(x,h);
        if(!Number.isFinite(y)||y>=0)throw Error('Contour exceeds v0 shell');
        const i=xyz.length/3;
        xyz.push(x,y-(painted?(reverse?.018:.033):.007),h);
        uv.push(.5+u*.5,1-t);
        if(j<n&&row<strips.length-1){
          const q=i+stride;
          if(reverse)tri.push(i,i+1,q,i+1,q+1,q);else tri.push(i,q,i+1,i+1,q,q+1);
        }
      }
    });
    groups.push([start,tri.length-start,reverse?1:0]);
  }
  plane(false);
  if(painted){
    plane(true);
    const start=tri.length;
    function edge(a,b){
      const i=xyz.length/3;
      for(const p of [a,b,a+total,b+total]){
        xyz.push(...xyz.slice(3*p,3*p+3));uv.push(0,0);
      }
      tri.push(i,i+1,i+2,i+2,i+1,i+3);
    }
    for(let j=0;j<n;j++){edge(j,j+1);edge(total-j-1,total-j-2);}
    for(let i=0;i<total-stride;i+=stride){edge(i+stride,i);edge(i+n,i+n+stride);}
    groups.push([start,tri.length-start,2]);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setIndex(tri);
  groups.forEach(r=>mesh.addGroup(...r));mesh.computeVertexNormals();
  return mesh;
}
export function decorate(id,shell,z){
  if(!Object.hasOwn(editions,id)||!Number.isFinite(z))throw Error('Unsupported second batch');
  const s=editions[id], height=surface(shell,z,s),origin=height(0,0);
  const group=new T.Group();group.name='e3-bay/02/'+id;group.position.z=z;
  const paint=finish(id,'skin'),back=finish(id,'reverse'),shadow=finish(id,'shade');
  const rim=new T.MeshStandardMaterial({color:0x8796a3,side:T.DoubleSide,metalness:.3,roughness:.46});
  const levels=['near','mid'].map(level=>{
    const set=new T.Group();set.name=level;group.add(set);
    const tile=new T.Mesh(ribbon(s,level==='mid',false,height),shadow);tile.name='painted-shadow';
    const shell=ribbon(s,level==='mid',true,height).translate(0,-origin,0);
    const cap=new T.Mesh(shell,[paint,back,rim]);cap.name='enamel';set.add(tile,cap);
    return {set,cap};
  });
  function pose(value){
    if(!Number.isFinite(value))throw RangeError('Bad display fraction');
    const t=T.MathUtils.clamp(value,0,1),a=T.MathUtils.degToRad(s.angle)*t;
    for(const {cap} of levels){
      // Floating display motion. No assembly, mechanical coupling or event inputs.
      cap.position.set(s.w*(1-Math.cos(a)),origin-s.w*(Math.sin(a)+.10*t+.12*Math.sin(t*Math.PI)+(id==='mig29'?.085*t:0)),0);
      cap.rotation.z=a;
    }
  }
  function lod(name){
    if(!['near','mid','far'].includes(name))throw RangeError('Unknown level');
    for(const {set} of levels)set.visible=set.name===name;
  }
  function dispose(){
    group.removeFromParent();group.traverse(o=>o.geometry?.dispose());
    for(const m of [paint,back,shadow,rim]){
      if(m.map){m.map.dispose();m.map.image.width=1;m.map.image.height=1;}
      m.dispose();
    }
  }
  lod('near');pose(0);
  return {group,pose,lod,dispose,focus:new T.Vector3(0,origin,z)};
}
