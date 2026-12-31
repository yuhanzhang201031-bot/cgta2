/** One fictional solo downtown crossing. The shuttle has no Room entity.
 * Use a fixed clock shared with the four crossing paths, not the camera,
 * visibility, wall clock or server. Closing the crossing stops passing
 * traffic, not players; only the visible train itself is a solid prop. */
import * as T from 'three';
import type {Graphics} from '../settings';
import type {Body} from '../../shared/physics';
import type {Reserve} from './grid';
import type {Plans,Track} from './routes';
import {Pool} from './art';
import {coach,lamps,railBed,pitch,halfTrain} from './railArt';

const X=300,Z=124,span=61,cycle=42*60;
type Spot={x:number;z:number;r:number};
type Lane={track:Track;at:number;stop:number;radius:number;speed:number};

export class RailCrossing {
 readonly body:Body;
 readonly lanes=new Map<Track,Lane>();
 private readonly stock:Pool[];
 private readonly beds:Pool;
 private readonly cabs:Pool;
 private readonly centre:Pool;
 private readonly lights:Pool;
 private readonly shadow:Pool;
 private readonly bounds:T.Sphere;
 private readonly m=new T.Matrix4();
 private tick=0;
 private flash=0;
 private fraction=0;
 private readonly range:number;

 static create(grid:Reserve,layout:Plans,gfx:Graphics,parent:T.Group){
  const {w}=grid;
  if(w.def.id!=='metro')return;
  // Fail open rather than draw a train across a new town seed or a
  // moved street. Checking the final reserve also catches parked cars.
  const crossing=layout.trails.filter(t=>Math.abs(t.x-X)<11&&Math.abs(t.dx)<1e-6&&
   (Z-t.z)*t.dz>0&&(Z-t.z)*t.dz<t.length);
  if(![-1,1].every(d=>crossing.some(t=>!t.walk&&t.dz===d)))return;
  const h=w.heightAt(X,Z);
  if(!grid.paved(X,Z,-6))return;
  for(let i=-89;i<=89;i++){
   if(grid.obstacle(X+i,Z,2.44)||Math.abs(w.heightAt(X+i,Z)-h)>.085)return;
  }
  return new RailCrossing(h+.175,crossing,gfx,parent);
 }
 private constructor(y:number,paths:Track[],gfx:Graphics,parent:T.Group){
  this.body={x:X-span,y,z:Z,yaw:Math.PI/2,half:halfTrain-1.37,r:1.64,mass:1};
  for(const track of paths){
   const stop=Math.max(0,(Z-track.z)*track.dz-(track.walk?3.45:7.09));
   this.lanes.set(track,{track,stop,at:track.phase*track.length,radius:track.walk?.68:2.91,speed:track.speed});
  }
  const low=gfx.effects==='low';
  this.range=low?390:gfx.effects==='medium'?530:710;
  this.bounds=new T.Sphere(new T.Vector3(X,y,Z),91);
  this.beds=new Pool(parent,'rail/street',railBed(low),1);
  this.cabs=new Pool(parent,'rail/end-cars',coach(true,low),2);
  this.centre=new Pool(parent,'rail/centre',coach(false,low),1);
  this.lights=new Pool(parent,'rail/lamps',lamps(),1);
  const light=this.lights.node.material as T.MeshStandardMaterial;
  light.emissive.setHex(0xff3516);light.emissiveIntensity=1.8;
  this.shadow=new Pool(parent,'rail/shade',new T.PlaneGeometry(43.55,3.062).rotateX(-Math.PI/2),1,true);
  this.stock=[this.beds,this.cabs,this.centre,this.lights,this.shadow];
 }
 reset(){
  this.fraction=this.tick=this.flash=0;
  this.body.x=X-span;
  for(const l of this.lanes.values()){l.at=l.track.phase*l.track.length;l.speed=l.track.speed}
  for(const p of this.stock){p.node.count=0;p.update()}
 }
 /** The lamps remain active briefly on both sides of the passage. */
 get closed(){return Math.abs(this.body.x-X)<46}
 progress(t:Track){
  const l=this.lanes.get(t);
  if(l)return l.at/t.length;
 }
 private advance(vehicles:Spot[]){
  const closed=this.closed;
  const now=this.body.x,step=(this.tick+1)%cycle;
  const next=X-span*Math.cos(step*(Math.PI*2/cycle));
  const dir=next>now?1:-1;
  this.flash=(this.flash+1)%60;
  let wait=false;
  for(const lane of this.lanes.values()){
   const {track:t,at,stop}=lane;
   const stopping=closed&&at<=stop;
   const limit=stopping?Math.sqrt((t.walk?5:9)*(stop-at)):t.speed;
   lane.speed=Math.min(limit,t.speed,lane.speed+(t.walk?1.8:3.6)/60);
   const distance=at+lane.speed/60;
   // Actors already past their line get to finish crossing. Do not snap
   // them back to the start, even when the camera looks away and returns.
   lane.at=stopping?Math.min(distance,stop):distance%t.length;
   if(Math.abs(t.z+t.dz*lane.at-Z)<1.68+lane.radius&&Math.abs(t.x-next)<halfTrain+lane.radius+.32)wait=true;
  }
  if(wait)return;
  // Give occupied crossings priority. Never push a stopped vehicle along
  // the track; a driver can leave the line or reverse out at any time.
  for(const v of vehicles){
   const ahead=(v.x-next)*dir;
   if(ahead>halfTrain-1.64&&ahead<halfTrain+v.r+.47&&Math.abs(v.z-Z)<1.66+v.r)return;
  }
  this.tick=step;this.body.x=next;
 }
 update(dt:number,cam:T.Vector3,vehicles:Spot[],frustum?:T.Frustum){
  this.fraction+=Math.max(0,Math.min(.5,dt))*60;
  while(this.fraction>=1-1e-9){this.advance(vehicles);this.fraction-=1}
  const {x,y}=this.body;
  const d2=this.bounds.center.distanceToSquared(cam);
  const inView=d2<this.range*this.range&&(!frustum||frustum.intersectsSphere(this.bounds));
  if(!inView&&!this.beds.node.visible)return;
  for(const p of this.stock)p.node.count=0;
  if(inView){
   const a=Math.min(1,(this.range-Math.sqrt(d2))/56);
   const m=this.m;
   this.beds.add(m.identity().setPosition(X,y,Z),a);
   this.centre.add(m.makeRotationY(Math.PI/2).setPosition(x,y,Z),a);
   this.cabs.add(m.setPosition(x+pitch,y,Z),a);
   this.cabs.add(m.makeRotationY(-Math.PI/2).setPosition(x-pitch,y,Z),a);
   if(this.closed)this.lights.add(m.identity().setPosition(X+(this.flash<30?.254:-.254),y,Z),a);
   this.shadow.add(m.identity().setPosition(x,y+.003,Z),a);
  }
  for(const p of this.stock)p.update();
 }
}
