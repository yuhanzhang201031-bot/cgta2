/** Offline Metro viewpoint route. The exact play-map renderer is reused, but
 * this mode never makes a Room, a network transport, combat objects or inputs. */
import * as T from 'three';
import {MAP_BY_ID} from '../shared/maps';
import {buildWorld} from '../shared/world';
import {envForTime} from '../shared/daytime';
import {t} from './i18n';
import {settings} from './settings';
import {metroCraneDemoSite} from './render/harborCraneMotion';
import {SkySystem} from './render/sky';
import {Terrain} from './render/terrain';
import {Water} from './render/water';
import {Environment3D} from './render/env';
import {MetroPortStation,portStationLabel} from './metroPortStation';
import {MetroQuayWalk,quayWalkLabel} from './metroQuayWalk';
import {stationAnchor} from './metroPortStationState';

export const METRO_PORT_HASH='#offline-missions/metro-port';
export const metroPortUrl=(hash:string,search:string)=>hash===METRO_PORT_HASH&&!new URLSearchParams(search).has('room');
export const metroPortWorld=()=>buildWorld(MAP_BY_ID.metro,true);
const viewpoints=[
  {key:'quay',distance:125,height:39,turn:-.39,targetY:21},
  {key:'crossing',distance:171,height:33,turn:.52,targetY:23},
  {key:'wide',distance:525,height:103,turn:.35,targetY:18},
] as const;
const create=<K extends keyof HTMLElementTagNameMap>(k:K,cls?:string)=>{const v=document.createElement(k);if(cls)v.className=cls;return v;};
export class MetroPortExplore{
 private scene=new T.Scene();
 private cam=new T.PerspectiveCamera(44,1,.6,90000);
 private focus=new T.Vector3();
 private frustum=new T.Frustum();
 private pv=new T.Matrix4();
 private sky?:SkySystem;
 private terrain?:Terrain;
 private water?:Water;
 private env?:Environment3D;
 private root=create('section','metro-port');
 private status=create('span','metro-port-status');
 private power=create('button','metro-port-power');
 private readonly stationEntry=create('button','metro-port-station-entry');
 private station?:MetroPortStation;
 private readonly walkwayEntry=create('button','metro-port-walkway-entry');
 private walkway?:MetroQuayWalk;
 private view=0;
 private angle=0;
 private time=0;
 private done=false;
 private shadows:boolean;
 readonly world=metroPortWorld();
 readonly site=metroCraneDemoSite(this.world)!;

 constructor(private renderer:T.WebGLRenderer,canvas:HTMLCanvasElement,onExit:()=>void){
  this.shadows=renderer.shadowMap.enabled;
  try{
   const gfx={...settings.gfx, shadows:0 as const, waterReflections:'sky' as const};
   renderer.shadowMap.enabled=false;
   this.sky=new SkySystem(this.scene,renderer,envForTime(this.world.def.env,'day'),gfx);
   this.scene.environment=this.sky.envRT?.texture??null;
   this.terrain=new Terrain(this.world,gfx);
   this.water=new Water(this.world,this.sky,false,0,gfx.effects);
   this.env=new Environment3D(this.world,gfx,false,undefined,true);
   this.scene.add(this.terrain.group,this.water.mesh,this.env.group);
   this.root.id='metro-port-explore';this.root.setAttribute('aria-label',t('mp.title'));
   const header=create('header','metro-port-header'),h=create('h2'),sub=create('p');
   h.textContent=t('mp.title');sub.textContent=t('mp.brief');header.append(h,sub);
   const ctrl=create('div','metro-port-controls'),buttons:HTMLButtonElement[]=[];
   for(const [i,v] of viewpoints.entries()){
    const b=create('button');b.type='button';b.dataset.metroView=v.key;b.textContent=t('mp.view.'+v.key);
    b.setAttribute('aria-pressed',String(i===0));
    b.onclick=()=>{this.view=i;this.angle=0;angle.value='0';buttons.forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)));};
    ctrl.append(b);buttons.push(b);
   }
   this.power.type='button';this.power.id='metro-port-power';this.power.onclick=()=>this.env!.dockCrane?.togglePower();
   const exit=create('button','metro-port-exit');exit.type='button';exit.textContent=t('ui.back');exit.onclick=onExit;
   const label=create('label','metro-port-angle');label.textContent=t('mp.orbit');
   const angle=create('input');angle.type='range';angle.min='-55';angle.max='55';angle.value='0';angle.oninput=()=>{this.angle=+angle.value*Math.PI/180;};label.append(angle);
   this.stationEntry.id='metro-port-station-entry';this.stationEntry.type='button';
   this.stationEntry.textContent=portStationLabel();this.stationEntry.onclick=()=>{
    try{
     if(!this.station){
      this.station=new MetroPortStation(this.root,this.world.heightAt(stationAnchor.x,stationAnchor.z)+.035,()=>{
       this.station?.leave();if(this.station)this.stationEntry.textContent=this.station.entryLabel;this.frame(0);this.stationEntry.focus({preventScroll:true});
      });
      this.scene.add(this.station.art.group);
     }
     this.station.enter();this.frame(0);
    }catch(error){
     console.error('Port visitor centre',error);this.station?.leave();this.stationEntry.focus({preventScroll:true});
    }
   };
   this.walkwayEntry.id='metro-port-walkway-entry';this.walkwayEntry.type='button';this.walkwayEntry.textContent=quayWalkLabel();
   this.walkwayEntry.onclick=()=>{
    try{
     if(!this.walkway){this.walkway=new MetroQuayWalk(this.root,this.world.piers[0],()=>{this.walkway?.leave();this.frame(0);this.walkwayEntry.focus({preventScroll:true});});this.scene.add(this.walkway.art.group);}
     this.walkway.enter();this.frame(0);
    }catch(error){console.error('Port boardwalk',error);this.walkway?.leave();this.walkwayEntry.focus({preventScroll:true});}
   };
   this.root.append(header,ctrl,label,this.status,this.power,this.stationEntry,this.walkwayEntry,exit);
   this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();onExit();}});
   canvas.parentElement!.append(this.root);document.body.classList.add('metro-port-open');
   this.resize();this.frame(0);buttons[0].focus({preventScroll:true});
  }catch(e){this.dispose();throw e;}
 }
 resize(){this.cam.aspect=Math.max(.1,innerWidth/Math.max(1,innerHeight));this.cam.updateProjectionMatrix();}
 frame(dt:number){
  const step=document.hidden?0:Math.min(.12,Math.max(0,dt)),b=this.site,v=viewpoints[this.view];
  this.time+=step;
  if(this.walkway?.active)this.walkway.frame(step,this.cam,this.focus);
  else if(this.station?.active)this.station.frame(step,this.cam,this.focus);
  else{
   const a=v.turn+this.angle;
   this.cam.position.set(b.x+Math.sin(a)*v.distance,b.y+v.height,b.z-Math.cos(a)*v.distance);
   this.focus.set(b.x,b.y+v.targetY,b.z-b.d*.33);
   this.cam.fov=this.cam.aspect<1.1?54:44;
   this.cam.lookAt(this.focus);
  }
  this.cam.updateProjectionMatrix();this.cam.updateMatrixWorld();
  this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse));
  this.terrain!.update(this.cam.position,this.frustum);
  this.env!.update(this.time,this.cam.position);
  this.env!.district.update(step,this.cam,this.frustum,[]);
  const d=this.env!.dockCrane;d?.update(step,this.cam.position);
  this.power.disabled=!d?.movingView;
  const p=t(d?.powered===false?'mp.restore':'mp.cut');
  if(this.power.textContent!==p)this.power.textContent=p;
  const s=t(!d?'mp.low':!d.movingView?'mp.far':!d.powered?'mp.paused':'mp.phase.'+d.phase);
  if(this.status.textContent!==s)this.status.textContent=s;
  this.sky!.update(step,this.cam,this.focus);this.water!.update(this.time,this.cam.position);
  const r=this.renderer;r.setRenderTarget(null);r.setScissorTest(false);r.setViewport(0,0,innerWidth,innerHeight);
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=this.sky!.env.exposure;
  r.render(this.scene,this.cam);
 }
 dispose(){
  if(this.done)return;this.done=true;
  this.walkway?.dispose();this.station?.dispose();this.root.remove();document.body.classList.remove('metro-port-open');
  this.renderer.shadowMap.enabled=this.shadows;
  this.water?.dispose();this.env?.dispose();
  this.terrain?.material.map?.dispose();this.terrain?.dispose();this.sky?.dispose();
  if(this.sky){this.sky.sky.geometry.dispose();this.sky.sky.material.dispose();}
  this.scene.clear();
 }
}
