import {heritageIds} from '../heritageCatalog';
import {heavyIds} from '../heavyCatalog';
/** Same geometry as the WebGL client. A CPU view for software-only browsers,
 * exported separately so generation and every camera are testable without DOM UI. */
import * as T from 'three';
import { AIRCRAFT, TANKS, DRONE } from '../../shared/vehicles';
import { sanitizeSkin } from '../../shared/skins';
import { createModel, disposeModel } from './models';
import { OrthoStudy, type Pose } from './ortho';
import {animateAir} from './airanim';
import {localAircraft} from '../flightRoster';
import {showHook} from './practiceCarrierArt';
import {showDetachedWingFixture,type DetachedWingArt} from './wingArtFixture';

export const studyJets=[...new Set(['f22','f35a','j35','j20','su35',
    'j15','f16a','f16b','f16c','f16d','f15a','f15c','f15e','f15ex','su27','su27ub','su30sm','su33','j11b','j16','su34','swan','horizon','heron','manta',...heavyIds,
  ...AIRCRAFT.map(v=>v.id).filter(id=>!['f22','f35a','j20','su35','f16c','f15ex','j16','su34'].includes(id)), 'kestrel','ternjet',...heritageIds,...Object.keys(localAircraft),DRONE.id])];
export const studyTanks=TANKS.map(v=>v.id);
export const studyBase=(id:string)=>id;
export const studyInfo=(id:string)=>id===DRONE.id?DRONE:localAircraft[id]??[...AIRCRAFT,...TANKS].find(v=>v.id===studyBase(id));
export const studySkin=(id:string,sk?:string)=>sanitizeSkin(studyInfo(id)!,sk);
export type StudyFocus='gallery'|'front'|'top'|'side'|'tail'|'detail'|'nose'|'cheek'|'belly';

export type SurfaceStudy='neutral'|'up'|'down'|'bank'|'sweep'|'hook'|'droop';
export function airStudyModel(id:string,skin?:string,pose:SurfaceStudy='neutral',wings:DetachedWingArt='none'){
  const def=studyInfo(id);
  if(!def)throw new Error('Unknown air/ground gallery entry');
  const m=createModel(id==='t4'&&pose==='droop'?'t4_museum':def.id,studySkin(id,skin),false,false);
  try{
    if(def.cls==='jet'&&pose!=='neutral'&&pose!=='droop'){
      const speed=pose==='sweep'?300:115,cp=pose==='up'?1:pose==='down'?-1:0,cr=pose==='bank'?.85:0;
      for(let i=0;i<25;i++)animateAir(m,{cp,cr,cy:0,thr:.48,ab:false,gear:false,ground:false,speed,stall:55,t:i/60,haze:false},1/60);
    }
    showHook(m.root,pose==='hook'?1:0);
    m.flames.forEach(f=>f.visible=false);
    if(id==='b1a'&&m.pilotHead)m.pilotHead.visible=false;
    if(m.gear)m.gear.visible=false;
    if(m.stores)m.stores.visible=false;
    // A static snapshot, not a second game model. Project each belt link at
    // its actual instance transform; the ship path does not need this.
    for(const {mesh} of m.links){
      const parent=mesh.parent;
      if(!parent)continue;
      mesh.updateMatrix();
      for(let i=0;i<mesh.count;i++){
        const n=new T.Mesh(mesh.geometry,mesh.material);
        mesh.getMatrixAt(i,n.matrix);
        n.matrix.premultiply(mesh.matrix);
        n.matrixAutoUpdate=false; parent.add(n);
      }
      mesh.visible=false;
    }
    const air=def.cls==='jet';
    const length=Number(air?m.root.userData.air?.L??def.size:def.size);
    const cheek=m.root.userData.cheekFocus as {z:number;y:number}|undefined;
    // Only the fictional Kestrel preview needs a stable frame across its
    // four appearance choices. Bounds use the intact mesh before hiding art.
    const comparison = id==='kestrel' ? intactFrame(m.root) : undefined;
    if(comparison) showDetachedWingFixture(m.root,wings);
    return {model:new OrthoStudy(m.root,length,true),id,air,length,cheek,comparison};
  } finally {disposeModel(m);}
}
function intactFrame(root:T.Group) {
  const box=new T.Box3(), local=new T.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{
    const mesh=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
    if(!mesh.isMesh||!mesh.material?.visible||!mesh.material.color||mesh.material.opacity<.22||!mesh.geometry) return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    if(mesh.geometry.boundingBox)box.union(local.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  return box;
}
export const studyWingTop = {az:-Math.PI/2,elev:Math.PI/2} as const;
export type StudioModel=ReturnType<typeof airStudyModel>;
export const studioPose=(f:StudyFocus,air:boolean)=>{
  switch(f){
    case 'front':return {az:Math.PI/2,elev:.055};
    case 'top':return {az:0,elev:Math.PI/2};
    case 'side':return {az:0,elev:.026};
    case 'tail':return {az:-1.075,elev:air?.39:.32};
    case 'detail':return {az:air?-1.286:.10,elev:air?.135:.052};
    case 'belly':return {az:-1.28,elev:-.49};
    case 'cheek':return {az:1.165,elev:-.185};
    case 'nose':return {az:air?.39:-.817,elev:air?.26:.512};
    case 'gallery':return {az:air?.698:.761,elev:air?.532:.30};
  }
};
export type StudioCamera={az:number;elev:number;zoom:number;dx:number;dy:number;focus:StudyFocus};
export function studioProjection(view:StudioModel,camera:StudioCamera,w:number,h:number,fast=false):Pose{
  const {az,elev,dx,dy,focus}=camera;
  const wideWing=view.id==='b2'||view.id==='b21';
  const zoom=camera.zoom*(wideWing&&(focus==='gallery'||focus==='top'||focus==='front')?.74:1);
  if(focus!=='nose'&&focus!=='detail'&&focus!=='cheek'&&focus!=='belly'){
    const box=view.comparison;
    if(!box||box.isEmpty())return {az,elev,zoom,dx,dy,fast};
    // Project the intact box into the selected view; wings can vanish without
    // jumping the crop, including while orbiting or zooming the model.
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(elev),se=Math.sin(elev);
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const xp=sa*x-ca*z,yp=se*(ca*x+sa*z)-ce*y;
      x0=Math.min(x0,xp);x1=Math.max(x1,xp);y0=Math.min(y0,yp);y1=Math.max(y1,yp);
    }
    const scale=zoom*Math.min(.934*w/Math.max(.01,x1-x0),.87*h/Math.max(.01,y1-y0));
    const cx=.5+dx-scale*(x1+x0)/(2*w),cy=.5+dy-scale*(y1+y0)/(2*h),half=scale*view.length/(2*w);
    return {az,elev,fast,frame:[cx-half,cx+half,cy]};
  }
  const {air,id,length:L}=view,tail=focus==='detail'||focus==='belly';
  if(id==='b1a'){
    const [z,y,fw,fh]=focus==='nose'?[L*.357,.42,11.5,4.65]:
      focus==='detail'?[-L*.384,1.60,11.8,6.5]:focus==='cheek'?[L*.355,.22,11.2,5.1]:[-L*.155,-.59,13.3,5.3];
    const sc=zoom*Math.min(w/fw,h/fh),cx=.5+dx+sc*Math.cos(az)*z/w;
    const cy=.5+dy-sc*(Math.sin(elev)*Math.sin(az)*z-Math.cos(elev)*y)/h;
    return {az,elev,fast,frame:[cx-sc*L/(2*w),cx+sc*L/(2*w),cy]};
  }
  // Keep a close inspection centred when the viewer turns, including in portrait.
  const cheek=focus==='cheek'&&air?view.cheek:undefined;
  const z=cheek?cheek.z:id==='swan'?L*(tail?-.28:.295):air?L*(tail?(focus==='belly'?-.365:id==='su35'?-.426:-.463):(id==='t4'?.255:.23)):tail?0:-.83;
  const y=cheek?cheek.y+.105:id==='swan'?(tail?0:1.65):air?(tail?(focus==='belly'?-.43:id==='su35'?-.42:id==='t4'?-1.05:0):(id==='t4'?.96:.41)):tail?.776:1.98;
  const x=air?0:tail?1.33:.17;
  const ca=Math.cos(az),sa=Math.sin(az);
  // Meteor's pods sit well outboard. Frame the complete pair in both
  // close-ups, rather than an empty centreline between the two housings.
  if(id==='meteorf8'&&(focus==='detail'||focus==='cheek'||focus==='belly')){
    const a=focus==='cheek'?.26:.64;
    const sc=zoom*Math.min(w/7.77,h/3.11);
    const cz=L*(.5-a),cy=-.125;
    return {az,elev,fast,frame:[.5+dx+sc*(ca*cz-L/2)/w,.5+dx+sc*(ca*cz+L/2)/w,
      .5+dy-sc*(Math.sin(elev)*sa*cz-Math.cos(elev)*cy)/h]};
  }
  const scale=zoom*(id==='swan'?.55:1)*Math.min(w/(cheek?5.64:air?(tail?(focus==='belly'?6.35:4.88):6.55):(tail?5.5:4.95)),h/(cheek?2.94:air?(tail?2.59:2.98):(tail?2.43:2.9)));
  const cx=(.5+dx)-scale*(sa*x-ca*z)/w;
  const cy=(.5+dy)-scale*(Math.sin(elev)*(ca*x+sa*z)-Math.cos(elev)*y)/h;
  return {az,elev,fast,frame:[cx-scale*L/(2*w),cx+scale*L/(2*w),cy]};
}
