/** Places a head-up display combiner in front of the local seat and keeps its
 * symbology conformal: canvas pixels map to angles from the design eye point
 * (0.038 m above the seat node, looking along the nose, as cockpitEye uses).
 *
 * Placement: if the cockpit model provides an Object3D named `sh-hud-mount`
 * (origin = glass centre, +Z towards the pilot, userData.w / userData.h in
 * metres), the combiner uses it. Otherwise it sits just above the panel's glare
 * shield with its lower edge on the shield's sight line.
 *
 * Phone cost: one plane, one canvas (512 px wide, 320 on coarse-pointer devices),
 * redrawn at the panel's 20 Hz. Additive blending, no depth write. */
import * as T from 'three';
import {paintHud,hudOf,type HudCfg,type HudGeo,type HudIn} from './hudSymbology';

export const HUD_MOUNT='sh-hud-mount';
const EYE=new T.Vector3(0,.038,0);

export type HudUnit={update(f:HudIn,time:number):void;dispose():void;cfg:HudCfg;geo:HudGeo};

export function hudCombiner(id:string,seat:T.Object3D,opts:{glareTop:number;panelDepth:number;make:()=>HTMLCanvasElement;small?:boolean}):HudUnit|undefined{
 const cfg=hudOf(id);if(!cfg)return;
 const small=opts.small??(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches);
 const cw=small?320:512;
 // Angles of the field: the lower edge is the glare-shield sight line, the field height is the HUD's vertical FOV.
 const mount=seat.getObjectByName(HUD_MOUNT);
 let d:number,tanTop:number,tanBot:number,tanHalf:number;
 const pos=new T.Vector3();
 if(mount){
  seat.updateMatrixWorld(true);
  mount.getWorldPosition(pos);seat.worldToLocal(pos);
  d=Math.max(.15,pos.z-EYE.z);
  const w=+(mount.userData.w??.2),h=+(mount.userData.h??.16);
  tanHalf=w/2/d;tanTop=(pos.y+h/2-EYE.y)/d;tanBot=-(pos.y-h/2-EYE.y)/d;
 }else{
  d=Math.max(.3,opts.panelDepth-.02);
  const bot=Math.atan2(EYE.y-opts.glareTop,opts.panelDepth)-.6*Math.PI/180;   // just above the shield edge
  tanBot=Math.tan(Math.max(2*Math.PI/180,bot));
  tanTop=Math.tan(cfg.fovV*Math.PI/180-Math.atan(tanBot));
  tanHalf=Math.tan(cfg.fovH*Math.PI/360);
 }
 const F=cw/2/tanHalf,ch=Math.max(64,Math.round(F*(tanTop+tanBot)));
 const geo:HudGeo={w:cw,h:ch,cx:cw/2,by:F*tanTop,F};
 const cv=opts.make();cv.width=cw;cv.height=ch;const pen=cv.getContext('2d')!;
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});
 const glassMat=new T.MeshBasicMaterial({color:0x7aa08c,transparent:true,opacity:.07,depthWrite:false,fog:false});
 const pw=2*d*tanHalf,ph=d*(tanTop+tanBot);
 const group=new T.Group();group.name='gallery-hud:'+id;
 group.position.set(0,EYE.y+d*(tanTop-tanBot)/2,EYE.z+d);group.rotation.y=Math.PI;   // faces the pilot; canvas +x = pilot's right
 const sym=new T.Mesh(new T.PlaneGeometry(pw,ph),mat);sym.name='gallery-hud';sym.renderOrder=6;group.add(sym);
 const glass=new T.Mesh(new T.PlaneGeometry(pw*.98,ph*.98),glassMat);glass.position.z=-.001;glass.name='gallery-hud-glass';glass.renderOrder=5;group.add(glass);
 // a thin combiner frame only when the cockpit model gives no HUD of its own
 let frame:T.Mesh|undefined;
 if(!mount&&cfg.family!=='hmd'){
  const fm=new T.MeshStandardMaterial({color:0x1b1f22,roughness:.6,metalness:.4});
  const g=new T.BoxGeometry(.006,ph*1.02,.006),gl=g.clone().translate(-pw/2-.003,0,0),gr=g.translate(pw/2+.003,0,0);
  const merged=new T.BufferGeometry();
  // two side rails merged by hand (no BufferGeometryUtils import, keeps the bundle small)
  const a=gl.attributes.position.array as Float32Array,b=gr.attributes.position.array as Float32Array;
  const p=new Float32Array(a.length+b.length);p.set(a);p.set(b,a.length);merged.setAttribute('position',new T.BufferAttribute(p,3));
  const ia=gl.index!.array,ib=gr.index!.array,n=gl.attributes.position.count,idx=new Uint16Array(ia.length+ib.length);
  idx.set(ia);for(let i=0;i<ib.length;i++)idx[ia.length+i]=ib[i]!+n;merged.setIndex(new T.BufferAttribute(idx,1));merged.computeVertexNormals();
  gl.dispose();gr.dispose();
  frame=new T.Mesh(merged,fm);frame.name='gallery-hud-frame';group.add(frame);
 }
 seat.add(group);
 if(mount)group.position.set(0,EYE.y+d*(tanTop-tanBot)/2,EYE.z+d);
 return{cfg,geo,
  update(f,time){paintHud(pen,geo,cfg,f,time);tex.needsUpdate=true;},
  dispose(){
   group.removeFromParent();sym.geometry.dispose();glass.geometry.dispose();mat.dispose();glassMat.dispose();tex.dispose();
   if(frame){frame.geometry.dispose();(frame.material as T.Material).dispose();}
  }};
}
