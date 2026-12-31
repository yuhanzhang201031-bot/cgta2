import * as T from 'three';
import { loftBody, st, wingPatch, latheZ } from '../../render/airkit.ts';
import { extract } from 'v0-clip';
import { loft, tubeRows, ki, station, stamp } from 'v0-contour';
import { art, createPanel } from './panels.js';

// Exactly the uncut v0 shell sample, plus a simplified surrounding silhouette.
// The surrounding shapes never take part in the decorative patch projection.
export function fixture(id) {
  const d=E3_ART[id], s=art[id];
  const root=new T.Group();
  const L=d.L, k=d.k, z=L/2, body=L*k;
  const native=id==='f14d'||id==='su35';
  const paint=new T.MeshStandardMaterial({color:s.color,metalness:.14,roughness:.66,flatShading:!!d.facet});
  const shade=new T.MeshStandardMaterial({color:0x1b2936,metalness:.14,roughness:.83});
  const glass=new T.MeshStandardMaterial({color:0x253f54,metalness:.3,roughness:.23});
  const add=(g,m=paint)=>{
    const obj=new T.Mesh(g,m); root.add(obj);return obj;
  };
  const shell=native ? loftBody(st(d.body),body,z,36,72,{openTail:!!d.stinger}) :
    loft(ki(d.body),body,z,d.facet?8:32,d.facet?0:60,
      {stationsOnly:!!d.facet,linear:!!d.facet,openNose:!!d.noseIntake});
  const skin=add(shell);
  skin.name='v0-shell';
  if(d.stinger)add(loftBody(st(d.stinger),body,z,20,12,{openNose:true}));
  for (const part of [...(d.intakes??[]), ...(d.pods??[]).map(rows=>({rows}))]){
    for(const direction of [-1,1]){
      const data=tubeRows(part.rows).map(p=>({...p,x:p.x*direction}));
      const g=loft(data,body,z,24,26,{rake:part.rake??0});
      add(g);
      if(part.rake!==undefined){
        const {x,y,w,t,b,f}=data[0];
        const opening=add(new T.CircleGeometry(1,26),shade);
        opening.scale.set(w*.91,(t+b)*.445,1);
        opening.position.set(x,y,z-f*body+.014);
        opening.rotation.x=-Math.atan(part.rake);
      }
    }
  }
  if(d.noseIntake){
    const cap=add(new T.CircleGeometry(.44,32),shade);cap.position.z=z-.04;
    const cone=add(latheZ(d.noseIntake.cone.map(([z,r])=>[-z,r]),30),new T.MeshStandardMaterial({color:0x547163}));
    cone.position.z=z+d.noseIntake.ahead;
  }
  for(const w of [d.lex,...d.wings,d.stab].filter(Boolean)){
    for(const side of [-1,1]){
      const a=w.swing?w.c0*.45*k:z;
      const p={rootX:w.x0,tipX:w.x1,rootC:w.c0*k,tipC:w.c1*k,
        rootLE:a-w.le0*k,tipLE:a-w.le1*k,rootY:w.y0??0,tipY:w.y1??0,tc:w.tc,tcTip:w.tcTip,
        kinks:w.kinks?.map(([s,b,c])=>[s,z-b*k,c*k])};
      const plane=add(wingPatch(p,0,1,0,1,side<0,10,d.facet?2:14));
      if(w.swing) {
        plane.position.set(side*w.swing.px,.12,z-w.swing.pz*k);
        plane.rotation.y=side*w.swing.min;
      }
    }
  }
  for(const w of d.fins) for(const side of w.x?[-1,1]:[1]){
    const p={rootX:0,tipX:w.h,rootC:w.c0*k,tipC:w.c1*k,rootLE:z-w.le0*k,tipLE:z-w.le1*k,tc:w.tc};
    const fin=add(wingPatch(p,0,1,0,1,false,6,8));
    fin.rotation.z=Math.PI/2-side*w.cant;fin.position.set(side*w.x,w.y,0);
  }
  const cs=d.canopy;
  const hood=add(new T.SphereGeometry(1,d.facet?6:24,d.facet?4:14),glass);
  hood.scale.set(cs.w,cs.h,(cs.zf1-cs.zf0)*k*.5);
  hood.position.set(0,cs.h*.91,z-(cs.zf0+cs.zf1)*k*.5);
  const panel=createPanel(id,shell,d.z); root.add(panel.group);
  // Stationary comparison specimens, using v0 paint faces alone.
  const specimen=new T.Group(); specimen.name='v0-art-only'; specimen.visible=false;
  root.add(specimen);
  function showFace(geometry) {
    const v=new T.Mesh(geometry,paint);
    v.add(new T.LineSegments(new T.EdgesGeometry(geometry,35),
      new T.LineBasicMaterial({color:0x425367,transparent:true,opacity:.8})));
    specimen.add(v);return v;
  }
  if(id==='f14d') {
    const probe=new T.Raycaster(new T.Vector3(.32,-3,d.z),new T.Vector3(0,1,0));
    const edge=probe.intersectObject(skin,false)[0].point.y+.02;
    for(const side of [-1,1]){
      const v=showFace(new T.BoxGeometry(.03,.32*1.05,1.2));
      v.position.set(side*.32,edge-.16,d.z);
    }
  } else if(id==='su35') {
    // Select two flush paint faces from disposable clones of the v0 loft.
    for(const side of [-1,1]) {
      const duplicate=new T.Mesh(shell.clone(),paint);
      const original=duplicate.geometry;
      const part=extract(duplicate,[
        p=>side*p[0],p=>.36-side*p[0],p=>p[2]-d.z+.68,
        p=>d.z+.68-p[2],p=>-.15-p[1]
      ]);
      showFace(part.geometry).position.y=-.003;
      original.dispose(); if(original!==duplicate.geometry)duplicate.geometry.dispose();
    }
  } else {
    const pt=station(ki(d.body),d.stamp.v);
    showFace(stamp({id},d.stamp.r,pt.y-pt.b*.7,d.stamp.floor+d.stamp.r,d.z));
  }
  function dispose(){
    panel.dispose();
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    root.removeFromParent();
  }
  return {root,L,panel,skin,specimen,dispose};
}
