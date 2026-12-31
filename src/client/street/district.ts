import * as T from 'three';
import type {World} from '../../shared/world';
import type {Graphics} from '../settings';
import {streetReserve,Reserve} from './grid';
import {planStreets} from './routes';
import {Traffic} from './traffic';
import {Blocks} from './blocks';
import {BuildingCollapse} from './collapse/collapse';
import {RailCrossing} from './rail';
import {MetroGarden} from './metroGarden';
import {MetroGatePlanting} from './metroGatePlanting';
import {pocketParks} from './pocketParks';
import {MetroShelters} from './metroShelters';
/** Physics destruction on (true) or the old two-step art swap (false). */
const PHYSICS_COLLAPSE=true;
/** 'cannon' (plain JS, 36 KB gzipped, default) or 'rapier' (WebAssembly, 1.6 MB gzipped, 2-3x faster per step; also set
 * RAPIER_BUILT_IN in collapse/physics.ts, it is left out of the build by default). Both load on the first hit. */
const COLLAPSE_ENGINE:'rapier'|'cannon'='cannon';
export class District {
 readonly reserve:Reserve;
 readonly traffic:Traffic;
 readonly blocks:Blocks;
 /** real-time physics destruction of town buildings (online too: there it only changes the picture) */
 readonly collapse?:BuildingCollapse;
 readonly garden?:MetroGarden;
 private readonly gatePlanting?:MetroGatePlanting;
 readonly shelters?:MetroShelters;
 readonly group=new T.Group();
 private emptySpace:{x:number;z:number;r:number}[]=[];
 constructor(w:World,gfx:Graphics,localRoom?:World){
  this.group.name='district';
  const parks=pocketParks(w);
  // A real LocalTransport has both the rendered map and a distinct in-memory
  // Room. Never touch static map collisions in an external or replay room.
  const host=localRoom&&localRoom!==w&&localRoom.def.id===w.def.id?localRoom:undefined;
  this.reserve=streetReserve(w,!!host);
  const layout=planStreets(this.reserve,!!host,gfx.treeDensity);
  this.traffic=new Traffic(w,layout,gfx,this.group);
  if(parks.length){
   this.garden=new MetroGarden(w,this.reserve,parks,gfx);this.group.add(this.garden.group);
   this.gatePlanting=MetroGatePlanting.create(w,this.reserve,parks,this.garden.islands,gfx.effects==='low');
   if(this.gatePlanting)this.group.add(this.gatePlanting.mesh);
  }
  if(w.def.id==='metro'&&gfx.effects!=='low'){
   this.shelters=new MetroShelters(this.reserve,gfx);this.group.add(this.shelters.group);
  }
  if(host){
   this.traffic.rail=RailCrossing.create(this.reserve,layout,gfx,this.group);
   host.buildings=w.buildings.map(b=>({...b}));host.indexBuildings();
   host.rocks=w.rocks.slice();host.indexRocks();
  }
  this.blocks=new Blocks(w,host,this.group,this.traffic,gfx.effects==='low');
  if(PHYSICS_COLLAPSE){
   const blocks=this.blocks;
   this.collapse=new BuildingCollapse({
    hide:b=>blocks.hideOriginal(b),
    footprint:(b,h)=>blocks.footprint(b,h),
    dust:(b,_x,_y,_z,big)=>blocks.burst(b,big),
    heightAt:(x,z)=>w.heightAt(x,z),
   },gfx.effects??'high',COLLAPSE_ENGINE);
   blocks.physics=this.collapse;this.group.add(this.collapse.group);
  }
 }
 update(dt:number,cam:T.Camera,frustum:T.Frustum,actors:Iterable<{alive:boolean;pos:T.Vector3;model:{kind:string;root:T.Object3D}}>) {
  const space=this.emptySpace;let n=0;
  for(const r of actors)if(r.alive&&r.model.kind==='ground'&&r.model.root.visible){
   const q=space[n++]??{x:0,z:0,r:5};q.x=r.pos.x;q.z=r.pos.z;space[n-1]=q;
  }
  space.length=n;
  this.traffic.update(dt,cam.position,space,frustum);
  this.garden?.update(cam.position);
  this.gatePlanting?.update(cam.position);
  this.shelters?.update(cam.position);
  this.blocks.update(dt,cam);
  this.collapse?.update(dt,cam);
 }
 reset(){this.blocks.reset();this.traffic.reset()}
 dispose(){
  this.reset();
  this.garden?.dispose();
  this.gatePlanting?.dispose();
  this.shelters?.dispose();
  if(this.collapse){this.group.remove(this.collapse.group);this.collapse.dispose()}
  this.group.traverse(o=>{
   if(!(o instanceof T.InstancedMesh))return;
   o.dispose();o.geometry.dispose();
   const m=o.material as T.MeshBasicMaterial;m.map?.dispose();m.dispose();
  });
 }
}
