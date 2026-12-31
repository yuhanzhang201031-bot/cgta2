import * as T from 'three';

// Independent orthographic point checks on the isolated shell.
export function inspect(study,style){
  const {cover,shell}=study, out={};
  const tri=shell.geometry.index,p=shell.geometry.getAttribute('position');
  const faces=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<tri.count;i+=3){
    a.fromBufferAttribute(p,tri.getX(i));b.fromBufferAttribute(p,tri.getX(i+1));c.fromBufferAttribute(p,tri.getX(i+2));
    if(Math.min(a.y,b.y,c.y)>0)continue;
    const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
    if(z1<cover.focus.z-style.l*.61||z0>cover.focus.z+style.l*.61)continue;
    const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
    if(x1<-1.4*style.w||x0>style.w*2.6)continue;
    faces.push({a:a.clone(),b:b.clone(),c:c.clone(),x0,x1,z0,z1});
  }
  const point=new T.Vector3(),hit=new T.Vector3();
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,1,0));
  for(const level of ['near','mid','far']){
    cover.lod(level);
    let overlap=0,tests=0,miss=0,min=Infinity,triangles=0;
    cover.group.traverseVisible(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;
      for(const key of ['position','uv','normal'])
        if(!g.attributes[key].array.every(Number.isFinite))throw Error('Invalid geometry '+key);
      if(!g.index.array.every(i=>i<g.attributes.position.count))throw Error('Bad index');
      triangles+=g.index.count/3;
    });
    for(let step=0;step<=40;step++){
      cover.pose(step/40);cover.group.updateMatrixWorld(true);
      cover.group.traverseVisible(o=>{
        if(!o.isMesh||(step&&o.name==='painted-shadow'))return;
        const pos=o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
          ray.origin.set(point.x,-4,point.z);
          let y=Infinity;
          for(const f of faces){
            if(point.x<f.x0||point.x>f.x1||point.z<f.z0||point.z>f.z1)continue;
            if(ray.intersectTriangle(f.a,f.b,f.c,false,hit))y=Math.min(y,hit.y);
          }
          if(y===Infinity){miss++;continue;}
          tests++;
          min=Math.min(min,y-point.y);
          if(y<=point.y)overlap++;
        }
      });
    }
    out[level]={triangles,tests,miss,overlap,min};
  }
  cover.pose(0);cover.lod('near');
  return out;
}
