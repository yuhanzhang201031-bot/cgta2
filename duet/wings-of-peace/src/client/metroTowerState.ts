/** Fictional, unarmed metro sightseeing task. Walking only; all three
 * playable decks are simplified gallery rooms, not real-world interior plans. */
type P = {x:number;z:number};
type Obstacle = {x:number;z:number;w:number;d:number};
export const towerLift:Readonly<P>={x:-3.8,z:7.7};
export const towerDecks=[
 {id:'lobby',tint:0xe3ad61,goal:{x:6.5,z:-5.1},fixtures:[{x:6.5,z:-6.9,w:3.9,d:1.2},{x:-6.4,z:-5.8,w:3.1,d:1.1},{x:-9.3,z:-.7,w:1.1,d:3.6},{x:9.3,z:1.2,w:1.1,d:3.8}]},
 {id:'garden',tint:0x93e6ab,goal:{x:-7,z:-3.5},fixtures:[{x:0,z:-3.7,w:3.65,d:6.7},{x:-7,z:-5.4,w:2.0,d:1.7},{x:8.9,z:1.7,w:2,d:2.5},{x:-8.9,z:1.7,w:2,d:2.5}]},
 {id:'lookout',tint:0x9ae8ff,goal:{x:6.2,z:-5.9},fixtures:[{x:6.2,z:-7.5,w:2.7,d:.8},{x:0,z:-3.8,w:3.2,d:1.4},{x:-9.1,z:-.7,w:2,d:3.5},{x:-5.2,z:-6.8,w:2.5,d:.9}]},
] as const;
export const towerRoom={left:-10.8,right:10.8,front:-8.25,back:8.95};
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const contact=(x:number,z:number,q:Obstacle,r:number)=>Math.hypot(Math.max(0,Math.abs(x-q.x)-q.w/2),Math.max(0,Math.abs(z-q.z)-q.d/2))<r;
export class MetroTowerState {
  readonly pos:P={x:0,z:10.2};
  yaw=Math.PI;floor=0;stage=0;ride=0;speed=0;
  get complete(){return this.stage===towerDecks.length;}
  action(): 'goal'|'lift'|null{
    if(this.ride||this.complete)return null;
    if(this.floor===this.stage&&distance(this.pos,towerDecks[this.floor].goal)<1.25)return 'goal';
    if(this.floor<this.stage&&distance(this.pos,towerLift)<1.35)return 'lift';
    return null;
  }
  use(){
    const action=this.action();
    if(action==='goal')this.stage++;
    else if(action==='lift')this.ride=.86;
    return action;
  }
  clear(x:number,z:number){
    if(!Number.isFinite(x)||!Number.isFinite(z)||x<towerRoom.left||x>towerRoom.right||z<towerRoom.front||z>11.8)return false;
    if(z>towerRoom.back&&(this.floor!==0||Math.abs(x)>2.05))return false;
    if(contact(x,z,{x:towerLift.x,z:towerLift.z+.84,w:2.58,d:.34},.30))return false;
    return !towerDecks[this.floor].fixtures.some(a=>contact(x,z,a,.30));
  }
  tick(dt:number,dx:number,dz:number){
    dt=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0));
    if(this.ride){
      this.ride=Math.max(0,this.ride-dt);this.speed=0;
      if(!this.ride){this.floor++;this.pos.x=towerLift.x;this.pos.z=towerLift.z-1.1;this.yaw=Math.PI;}
      return;
    }
    this.speed=0;
    if(this.complete||!Number.isFinite(dx)||!Number.isFinite(dz))return;
    const k=Math.hypot(dx,dz);
    if(!k||!dt)return;
    const x0=this.pos.x,z0=this.pos.z;
    const n=Math.max(1,Math.ceil(dt*4.4/.11)),mx=dx/k*dt*4.4/n,mz=dz/k*dt*4.4/n;
    this.yaw=Math.atan2(dx,dz);
    for(let i=0;i<n;i++){
      if(this.clear(this.pos.x+mx,this.pos.z))this.pos.x+=mx;
      if(this.clear(this.pos.x,this.pos.z+mz))this.pos.z+=mz;
    }
    this.speed=Math.hypot(this.pos.x-x0,this.pos.z-z0)/dt;
  }
}
