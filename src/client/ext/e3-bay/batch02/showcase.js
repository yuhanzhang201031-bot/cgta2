import * as T from 'three';
import {wingPatch} from '../../../render/airkit.ts';
import {ki,loft,tubeRows,reshape,station,oldFace} from 'v0-art';
import {decorate} from './cover.js';
import {editions} from './surface.js';

// The central shell and v0 static paint sample are directly evaluated visual
// excerpts. Surrounding meshes solely provide context for the position map.
export function study(id){
  const d=E3_SKINS[id],s=editions[id],root=new T.Group();
  const {L,k,sample}=d, z=L/2;
  const [vertical=1,tubes=1,belly=1]=d.depth??[];
  const rows=reshape(ki(d.body).map(a=>({...a,t:a.t*vertical,b:a.b*vertical*belly})),d.sh);
  const ink=new T.MeshStandardMaterial({color:s.base,metalness:.14,roughness:.61});
  const add=(geometry,mat=ink)=>{const mesh=new T.Mesh(geometry,mat);root.add(mesh);return mesh;};
  const shell=add(loft(rows,L*k,z,32,60));shell.name='v0-skin';
  const anchor=station(rows,sample.t);
  const specimen=add(oldFace(sample,anchor.y-anchor.b*.7));
  specimen.add(new T.LineSegments(new T.EdgesGeometry(specimen.geometry,39),
    new T.LineBasicMaterial({color:0x374554,transparent:true,opacity:.72})));
  specimen.visible=false;
  for(const q of [...d.intakes??[],...(d.pods??[]).map(rows=>({rows}))]){
    for(const side of [-1,1]){
      const tube=tubeRows(q.rows).map(r=>({...r,x:r.x*side,t:r.t*tubes,b:r.b*tubes}));
      add(loft(tube,L*k,z,22,18,{rake:q.rake??0}));
    }
  }
  for(const w of [d.lex,d.canard,...d.wings,d.stab].filter(Boolean)){
    const a=w.swing?w.c0*.45*k:z;
    const patch={rootX:w.x0,tipX:w.x1,rootLE:a-w.le0*k,tipLE:a-w.le1*k,
      rootC:w.c0*k,tipC:w.c1*k,rootY:w.y0??0,tipY:w.y1??w.y0??0,tc:w.tc,tcTip:w.tcTip,
      kinks:w.kinks?.map(([p,q,r])=>[p,z-q*k,r*k])};
    for(const side of [-1,1]){
      const m=add(wingPatch(patch,0,1,0,1,side<0,10,14));
      if(w.swing){m.position.set(side*w.swing.px,.10,z-w.swing.pz*k);m.rotation.y=side*w.swing.min;}
    }
  }
  for(const w of d.fins)for(const sign of w.x?[-1,1]:[1]){
    const p={rootX:0,tipX:w.h,rootLE:z-w.le0*k,tipLE:z-w.le1*k,rootC:w.c0*k,tipC:w.c1*k,tc:w.tc};
    const fin=add(wingPatch(p,0,1,0,1,false,6,8));fin.position.set(sign*w.x,w.y,0);
    fin.rotation.z=Math.PI/2-sign*w.cant;
  }
  const glass=add(new T.SphereGeometry(1,18,10),new T.MeshStandardMaterial({color:0x253b4d,roughness:.32}));
  const cs=d.canopy;
  glass.scale.set(cs.w*(d.sh?1.06:1),cs.h*(d.sh&&id!=='mig25'?1.12:1),.5*(cs.zf1-cs.zf0)*k);
  glass.position.set(0,cs.h,z-.5*(cs.zf0+cs.zf1)*k);
  const cover=decorate(id,shell.geometry,sample.z);root.add(cover.group);
  function dispose(){
    cover.dispose();root.removeFromParent();
    root.traverse(o=>{o.geometry?.dispose();if(o.material!==ink)o.material?.dispose();});
    ink.dispose();
  }
  return {root,L,shell,specimen,cover,dispose};
}
