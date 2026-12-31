import * as T from 'three';

// Optional local diagnostic. Reproject transformed vertices against the
// unmodified shell; this tests the illustration, never any game system.
export function inspect(f,style) {
  const {group,pose,lod,focus}=f.panel;
  const shell=f.skin.geometry, p=shell.getAttribute('position'), ix=shell.index;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const faces=[];
  for(let i=0;i<ix.count;i+=3){
    a.fromBufferAttribute(p,ix.getX(i));
    b.fromBufferAttribute(p,ix.getX(i+1));
    c.fromBufferAttribute(p,ix.getX(i+2));
    const x0=Math.min(a.x,b.x,c.x), x1=Math.max(a.x,b.x,c.x);
    const z0=Math.min(a.z,b.z,c.z), z1=Math.max(a.z,b.z,c.z);
    if(z1<focus.z-style.l*.62||z0>focus.z+style.l*.62||
       x0>2*style.w||x1<-2*style.w||Math.min(a.y,b.y,c.y)>0)continue;
    const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)>1e-9)faces.push({x0,x1,z0,z1,x:a.x,y:a.y,z:a.z,
      u:vz/det,v:-vx/det,w:-uz/det,r:ux/det,dy:b.y-a.y,dv:c.y-a.y});
  }
  function gap(q){
    let nearest=Infinity;
    for(const s of faces){
      if(q.x<s.x0-1e-6||q.x>s.x1+1e-6||q.z<s.z0-1e-6||q.z>s.z1+1e-6)continue;
      const u=(q.x-s.x)*s.u+(q.z-s.z)*s.v;
      const v=(q.x-s.x)*s.w+(q.z-s.z)*s.r;
      if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)
        nearest=Math.min(nearest,s.y+u*s.dy+v*s.dv-q.y);
    }
    return nearest;
  }
  const report={};
  for(const level of ['near','mid','far']){
    lod(level);
    let triangles=0,vertices=0,overlap=0,minGap=Infinity,endGap=Infinity,seam=Infinity;
    const q=new T.Vector3();
    group.traverseVisible(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,pos=g.getAttribute('position');
      for(const key of ['position','normal','uv'])
        if(!g.getAttribute(key).array.every(Number.isFinite))throw Error('Non-finite '+key);
      if(!g.index.array.every(i=>i>=0&&i<pos.count))throw Error('Invalid index');
      triangles+=g.index.count/3;
    });
    for(let step=0;step<=40;step++){
      pose(step/40);group.updateMatrixWorld(true);
      const layer=group.children.find(o=>o.visible);
      if(!layer)continue;
      const leaves=layer.children.slice(1);
      const widths=[];
      for(const o of layer.children){
        if(o.name==='ink'&&step>0)continue;
        const pos=o.geometry.getAttribute('position');
        for(let j=0;j<pos.count;j++){
          q.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);
          const delta=gap(q);
          vertices++;
          if(delta<=0)overlap++;
          minGap=Math.min(minGap,delta);
          if(step===40)endGap=Math.min(endGap,delta);
        }
        if(o.name!=='ink')widths.push(pos.count);
      }
      // Corresponding rows are ordered left-to-right within each paired strip.
      if(widths[0]!==widths[1])throw Error('Mismatched paired strips');
      const stride=level==='near'?15:7;
      const count=leaves[0].geometry.groups[0].count/6/(stride-1)+1;
      for(let j=0;j<count;j++){
        let left=-Infinity,right=Infinity;
        for(const [side,o] of leaves.entries())for(let back=0;back<2;back++){
          q.fromBufferAttribute(o.geometry.getAttribute('position'),
            (j+back*count)*stride+(side?0:stride-1)).applyMatrix4(o.matrixWorld);
          if(side)right=Math.min(right,q.x);else left=Math.max(left,q.x);
        }
        seam=Math.min(seam,right-left);
      }
    }
    report[level]={triangles,vertices,overlap,minGap,endGap,seam};
  }
  pose(0);lod('near');
  return report;
}
