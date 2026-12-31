/** A manually driven, closed scenic shoulder: uses the original Desert map, not a combat room. */
import * as T from 'three';
import {MAP_BY_ID} from '../shared/maps';
import {buildWorld} from '../shared/world';
import {envForTime} from '../shared/daytime';
import {settings} from './settings';
import {SkySystem} from './render/sky';
import {Terrain} from './render/terrain';
import {Environment3D} from './render/env';
import {createModel,disposeModel} from './render/models';
import {placeLinks,trackPathOf} from './render/models_tank';
import {finishTrainerTracks} from './render/trainerTrackArt';
import {slateRoofRoll} from './render/slateRoofRoll';
import {observationPod} from './groundRange';
import {RoadcutState,eastPoint,eastYaw,roadcutWords,roadStops} from './desertRoadcutState';
import {ParkingState,parkBays,parkingMark,parkingWords,parkTolerance} from './roadcutParking';
const el=<K extends keyof HTMLElementTagNameMap>(t:K)=>document.createElement(t);
export class DesertRoadcut {
 private geology=new RoadcutState();private parking=new ParkingState();private inParking=false;
 get state():RoadcutState{return this.inParking?this.parking:this.geology;}
 private marks:ReturnType<typeof parkingMark>[]=[];private mode=el('button');private tip=el('p');private parkWords=parkingWords(); readonly world=buildWorld(MAP_BY_ID.desert,true);
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(49,1,.18,90000);private focus=new T.Vector3();
 private sky?:SkySystem;private terrain?:Terrain;private env?:Environment3D;private model?:ReturnType<typeof createModel>;
 private pod?:T.Group;private finish?:T.BufferGeometry;private pins:T.Mesh<T.ConeGeometry,T.MeshBasicMaterial>[]=[];
 private frustum=new T.Frustum();private pv=new T.Matrix4();private time=0;private oldShadow:boolean;private dead=false;
 private root=el('section');private status=el('strong');private focusTitle=el('h2');private journal=el('p');private use=el('button');private lens=el('button');private restart=el('button');
 private keys=new Set<string>();private touch=new Map<number,number>();private words=roadcutWords();
 constructor(private renderer:T.WebGLRenderer,canvas:HTMLCanvasElement,private leave:()=>void){
  this.oldShadow=renderer.shadowMap.enabled;
  try{
   const gfx={...settings.gfx,shadows:0 as const,waterReflections:'sky' as const};
   renderer.shadowMap.enabled=false;
   this.sky=new SkySystem(this.scene,renderer,envForTime(this.world.def.env,'day'),gfx);
   this.scene.environment=this.sky.envRT?.texture??null;
   this.terrain=new Terrain(this.world,gfx);this.env=new Environment3D(this.world,gfx,false);
   this.model=createModel('m1a2','factory',false,false);this.model.turret?.removeFromParent();
   this.finish=finishTrainerTracks(this.model);this.pod=observationPod(this.model.root);
   const wrap=slateRoofRoll();this.pod.add(wrap);this.model.lod.push(wrap);
   for(const p of this.model.lod)p.visible=true;for(const p of this.model.lodFar)p.visible=false;
   this.scene.add(this.terrain.group,this.env.group,this.model.root);
   this.pins=roadStops.map((u,i)=>{
    const pin=new T.Mesh(new T.ConeGeometry(.24,.78,6),new T.MeshBasicMaterial({color:i?0x72d6bb:0xffd776}));
    const p=eastPoint(u,7.1);pin.rotation.z=Math.PI;pin.position.set(p.x,this.world.heightAt(p.x,p.z)+1.7,p.z);this.scene.add(pin);return pin;
   });
   this.marks=parkBays.map(u=>parkingMark(u,(x,z)=>this.world.heightAt(x,z)));this.scene.add(...this.marks);
   this.root.className='roadcut';this.root.id='desert-roadcut';this.root.setAttribute('aria-label',this.words.title);
   const hud=el('header'),k=el('small'),hint=this.tip,controls=el('div');k.textContent=this.words.file;hint.textContent=this.words.hint;
   this.status.setAttribute('aria-live','off');this.journal.setAttribute('aria-live','polite');
   this.mode.type='button';this.mode.dataset.roadcut='mode';this.mode.className='roadcut-mode';this.mode.onclick=()=>this.switchMode();
   hud.append(k,this.focusTitle,this.status,this.journal,this.mode,hint);controls.className='roadcut-controls';
   const bind=(action:string,label:string,callback?:()=>void,b=el('button'))=>{
    b.type='button';b.dataset.roadcut=action;b.textContent=label;if(callback)b.onclick=callback;controls.append(b);return b;
   };
   const pad=(id:string,label:string,d:number)=>{const b=bind(id,label);
    b.onpointerdown=e=>{if(e.button!==undefined&&e.button!==0)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);this.touch.set(e.pointerId,d);};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{this.touch.delete(e.pointerId);};
   };
   pad('reverse',this.words.reverse,-1);pad('forward',this.words.forward,1);
   bind('record',this.words.record,()=>this.record(),this.use);bind('lens',this.words.look,()=>this.toggleLens(),this.lens);
   bind('restart',this.words.again,()=>this.reset(),this.restart);bind('back',this.words.back,leave);
   this.root.append(hud,controls);canvas.parentElement!.append(this.root);document.body.classList.add('roadcut-open');
   window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.clear);
   document.addEventListener('visibilitychange',this.clear);this.resize();this.frame(0);this.lens.focus({preventScroll:true});
  }catch(e){this.dispose();throw e;}
 }
 private clear=()=>{this.keys.clear();this.touch.clear();};
 private down=(e:KeyboardEvent)=>{if(e.altKey||e.metaKey||e.ctrlKey)return;const k=e.key.toLowerCase();
  if(!['w','s','arrowup','arrowdown','e','c','r','escape'].includes(k))return;
  e.preventDefault();if(k==='escape'){if(!e.repeat)this.leave();return;}
  if(['w','s','arrowup','arrowdown'].includes(k)){this.keys.add(k);return;}if(e.repeat)return;
  if(k==='e')this.record();else if(k==='c')this.toggleLens();else if(k==='r')this.reset();
 };
 private up=(e:KeyboardEvent)=>{this.keys.delete(e.key.toLowerCase());};
 private switchMode(){this.clear();this.state.speed=0;this.inParking=!this.inParking;this.frame(0);}
 private toggleLens(){this.state.lens=!this.state.lens;this.hud();}
 private reset(){this.clear();this.state.reset();this.hud();this.frame(0);}
 private record(){if(this.state.record()){this.clear();this.hud();}}
 private hud(){
  const s=this.state,w=this.words,done=s.logged===2;
  const pw=this.parkWords;
  this.mode.textContent=this.inParking?pw.leave:pw.enter;this.tip.textContent=this.inParking?pw.hint:w.hint;
  if(this.inParking){
   this.focusTitle.textContent=done?pw.done:pw.name;
   const instruction=s.logged?pw.home:pw.out;
   const status=done?pw.end:s.distance>parkTolerance?instruction+' · '+(s.target>=s.u?'＋':'−')+s.distance.toFixed(1)+' m':s.ready?pw.ready:pw.brake;
   if(this.status.textContent!==status)this.status.textContent=status;
   const detail=done?pw.offset+' · '+this.parking.errors.map(d=>d.toFixed(2)+' m').join(' / '):s.logged?pw.offset+' ① '+this.parking.errors[0].toFixed(2)+' m · '+pw.zero:pw.zero;
   if(this.journal.textContent!==detail)this.journal.textContent=detail;
   this.use.textContent=pw.save;this.use.disabled=!s.ready;this.lens.textContent=s.lens?w.chase:pw.lens;this.lens.setAttribute('aria-pressed',String(s.lens));
   this.restart.textContent=pw.retry;return;
  }
  this.use.textContent=w.record;this.focusTitle.textContent=done?w.complete:w.title;
  const text=done?w.endNote:s.distance>3?(s.u<s.target?w.next:w.prev)+' · '+Math.round(s.distance)+' m':s.ready?w.ready:w.near;
  if(this.status.textContent!==text)this.status.textContent=text;
  const notes=done?w.firstNote+' ✓  /  '+w.secondNote+' ✓':s.logged?w.firstNote+' ✓  /  B · '+w.last:'A · '+w.lead+'  /  B · '+w.last;
  if(this.journal.textContent!==notes)this.journal.textContent=notes;
  this.use.disabled=!s.ready;this.lens.textContent=s.lens?w.chase:w.look;this.lens.setAttribute('aria-pressed',String(s.lens));
  this.restart.textContent=done?w.redo:w.again;
 }
 resize(){this.camera.aspect=Math.max(.1,innerWidth/Math.max(1,innerHeight));this.camera.fov=this.camera.aspect<1?62:49;this.camera.updateProjectionMatrix();}
 frame(dt:number){
  const s=this.state,step=document.hidden?0:Math.max(0,Math.min(.35,dt)),u0=s.u;
  const forward=this.keys.has('w')||this.keys.has('arrowup')||Array.from(this.touch.values()).includes(1);
  const reverse=this.keys.has('s')||this.keys.has('arrowdown')||Array.from(this.touch.values()).includes(-1);
  s.drive(step,Number(forward)-Number(reverse));this.time+=step;
  const m=this.model!,p=eastPoint(s.u,4),ahead=eastPoint(s.u+2,4),behind=eastPoint(s.u-2,4),height=(q:{x:number,z:number})=>this.world.heightAt(q.x,q.z);
  // The short reversing apron crosses onto the solid bridge deck. Going by
  // terrain alone made the crawler sink towards the ground beneath the deck.
  const support=s.u<2?(q:{x:number,z:number})=>this.world.groundAt(q.x,q.z):height;
  m.root.position.set(p.x,support(p)+.032,p.z);m.root.rotation.set(-Math.atan2(support(ahead)-support(behind),4),eastYaw,0,'YXZ');
  const ds=s.u-u0;
  if(ds){for(const link of m.links){const path=trackPathOf(link.key);if(path){link.off=(link.off+ds)%path.len;placeLinks(link.mesh,path,link.off);}}
   for(const wheel of m.wheels)if(wheel)wheel.rotation.x+=ds/(wheel.userData.r??.45);
   for(const mat of m.belts)if(mat.map)mat.map.offset.x=(mat.map.offset.x+ds/.64)%1;}
  this.pins.forEach((pin,i)=>{pin.visible=!this.inParking&&i>=s.logged;pin.material.color.setHex(i===s.logged?0xffd776:0x8aaca3);});
  this.marks.forEach((mark,i)=>{mark.visible=this.inParking;mark.material.color.setHex(i===s.logged?0xffca58:i<s.logged?0x71c7a9:0x8a948c);});
  const bird=this.inParking&&s.lens;
  const c=bird?eastPoint(s.u-.8,3.6):s.lens?eastPoint(s.u,7.1):eastPoint(s.u-8,-2.5),f=bird?eastPoint(s.u,4):s.lens?eastPoint(s.u+3,16):eastPoint(s.u+2.6,5.1);
  this.camera.position.set(c.x,height(c)+(bird?14:s.lens?2.65:4.45),c.z);this.focus.set(f.x,height(f)+(s.lens?.72:1.55),f.z);
  this.camera.lookAt(this.focus);this.camera.updateMatrixWorld();
  this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
  this.terrain!.update(this.camera.position,this.frustum);this.env!.update(this.time,this.camera.position);this.env!.district.update(step,this.camera,this.frustum,[]);
  this.sky!.update(step,this.camera,this.focus);
  this.hud();const r=this.renderer;r.setRenderTarget(null);r.setScissorTest(false);r.setViewport(0,0,innerWidth,innerHeight);
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=this.sky!.env.exposure;r.render(this.scene,this.camera);
 }
 dispose(){if(this.dead)return;this.dead=true;window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.clear);document.removeEventListener('visibilitychange',this.clear);
  this.clear();this.root.remove();document.body.classList.remove('roadcut-open');this.renderer.shadowMap.enabled=this.oldShadow;
  for(const m of this.marks){m.geometry.dispose();m.material.dispose();}for(const p of this.pins){p.geometry.dispose();p.material.dispose();}
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();this.pod?.removeFromParent();this.pod?.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh){geos.add(o.geometry);for(const mat of Array.isArray(o.material)?o.material:[o.material])mats.add(mat);}});
  for(const g of geos)g.dispose();for(const m of mats)m.dispose();this.finish?.dispose();if(this.model){this.model.root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});disposeModel(this.model);}
  this.env?.dispose();this.terrain?.material.map?.dispose();this.terrain?.dispose();this.sky?.dispose();if(this.sky){this.sky.sky.geometry.dispose();this.sky.sky.material.dispose();}this.scene.clear();
 }
}
