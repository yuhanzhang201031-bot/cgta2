import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Y=new T.Vector3(0,1,0);
export const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const steps=(n,fn)=>{for(let i=0;i<n;i++)fn(2*Math.PI*i/n,i)};
export const sides=[1,-1];

export function paints(){
  const paint=(roughness,metalness)=>new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness
  });
  return {enamel:paint(.52,.29),alloy:paint(.28,.41),rubber:paint(.93,.015)};
}

// Flat per-rigid-piece vertex colour batching. Merge only at construction time.
export class Batch {
  constructor(materials,far=false){
    this.materials=materials;
    this.far=far;
    this.groups=new Map();
  }
  add(g,hex,paint='enamel'){
    const key=this.far?'enamel':paint;
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    g.deleteAttribute('uv');
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.color){
      const c=new T.Color(hex),data=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<data.length;i+=3){
        // A pair of painted glints also reads in galleries without an environment.
        const nx=g.attributes.normal.getX(i/3),nz=g.attributes.normal.getZ(i/3);
        const bright=key==='alloy'?1.07+.55*Math.pow(Math.abs(nx*.924+nz*.382),10):1;
        data[i]=c.r*bright;data[i+1]=c.g*bright;data[i+2]=c.b*bright;
      }
      g.setAttribute('color',new T.BufferAttribute(data,3));
    }
    if(!this.groups.has(key))this.groups.set(key,[]);
    this.groups.get(key).push(g);
    return g;
  }
  box(dim,loc,c,angle=0,axis='X',paint){
    const g=new T.BoxGeometry(...dim);
    g['rotate'+axis](angle);
    this.add(g.translate(...loc),c,paint);
  }
  line(a,b,r,c,paint='enamel',r2=r,n=this.far?6:12){
    const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const g=new T.CylinderGeometry(r2,r,dir.length(),n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,dir.normalize()));
    this.add(g.translate(...mid.toArray()),c,paint);
  }
  disk(loc,r,w,c,n=16,paint='alloy',squash=1,theta=0){
    const g=new T.CylinderGeometry(r,r,w,n).rotateZ(Math.PI/2);
    this.add(g.scale(1,squash,1).rotateX(theta).translate(...loc),c,paint);
  }
  bead(loc,r,t,c,paint='alloy',segments=36){
    this.add(new T.TorusGeometry(r,t,5,segments).rotateY(Math.PI/2).translate(...loc),c,paint);
  }
  bake(parent,name){
    for(const [key,geos] of this.groups){
      const merged=mergeGeometries(geos,false);
      if(!merged)throw Error('E4 batch failed: '+key);
      const m=new T.Mesh(merged,this.materials[key]);
      m.name='e4/'+name+'/'+key;
      m.castShadow=m.receiveShadow=true;
      parent.add(m);
      for(const geo of geos)geo.dispose();
    }
    this.groups.clear();
  }
}
