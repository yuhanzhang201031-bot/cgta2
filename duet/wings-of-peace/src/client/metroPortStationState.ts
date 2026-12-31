/** Space invented for the offline port visit, not a plan of an existing building. */
type P={x:number;z:number};
export type Box=P&{w:number;d:number};
export const stationAnchor={x:670,z:-1655} as const;
export const stationSize={w:20,d:15};
export const stationDoor={x:0,z:7.5,w:4.2};
export const stationStart={x:0,z:12.1};
export const stationWalls:readonly Box[]=[
 {x:-10,z:0,w:.28,d:15},{x:10,z:0,w:.28,d:15},{x:-5.84,z:-7.5,w:8.32,d:.28},{x:5.84,z:-7.5,w:8.32,d:.28},
 {x:-6.05,z:7.5,w:7.9,d:.28},{x:6.05,z:7.5,w:7.9,d:.28},
];
export const stationFixtures=[
 {id:'atlas',x:-5.75,z:-1.95,w:3.7,d:2.65},
 {id:'bench',x:5.1,z:4.9,w:3.25,d:.9},
 {id:'desk',x:5.5,z:-4.9,w:3.4,d:1.25},
 {id:'cabinet',x:-7.7,z:3.1,w:1.65,d:1.18},
 {id:'plant',x:-8.8,z:-5.8,w:1.08,d:1.08},
] as const;
// New public reading pavilion, attached through the north wall, solely on this
// fictional offline visit. Everything stays in one walk coordinate system.
export const readingRoom={x:0,z:-12.45,w:9.6,d:9.9} as const;
export const roomWalls:readonly Box[]=[
 {x:-4.8,z:-12.45,w:.26,d:9.90},{x:4.8,z:-12.45,w:.26,d:9.90},
 {x:0,z:-17.4,w:9.60,d:.28},
];
export const roomFixtures=[
 {id:'benchW',x:-3.62,z:-12.10,w:1.02,d:3.55},{id:'benchE',x:3.62,z:-12.10,w:1.02,d:3.55},
 {id:'timetable',x:0,z:-16.81,w:3.84,d:.70},
] as const;
export const boardFront={x:0,z:-15.63} as const;
export const stationStops=[
 {id:'atlas',x:-5.75,z:.24,color:0xffbe68},
 {id:'window',x:7.7,z:-.95,color:0x79ebd2},
 {id:'exit',x:0,z:10.62,color:0x9aceff},
] as const;
const clearOf=(x:number,z:number,q:Box)=>Math.hypot(Math.max(0,Math.abs(x-q.x)-q.w/2),Math.max(0,Math.abs(z-q.z)-q.d/2))>=.28;
const boxes:readonly Box[]=[...stationWalls,...stationFixtures,...roomWalls,...roomFixtures];
export class MetroPortStationWalk {
 readonly position:P={...stationStart};
 boardPage=0;heading=Math.PI;speed=0;stamps=0;finished=false;
 reset(){Object.assign(this.position,stationStart);this.boardPage=0;this.heading=Math.PI;this.speed=0;this.stamps=0;this.finished=false;}
 clear(x:number,z:number){
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=-11.45&&x<=11.45&&z<=13.1&&(z>=-8.6||(Math.abs(x)<=4.8&&z>=-17.4))&&boxes.every(b=>clearOf(x,z,b));
 }
 action(){
  if(this.finished)return null;
  if(Math.hypot(this.position.x-boardFront.x,this.position.z-boardFront.z)<1.03)return 'board';
  const n=stationStops.findIndex((b,i)=>!(this.stamps&(1<<i))&&(i!==2||this.stamps===3)&&Math.hypot(b.x-this.position.x,b.z-this.position.z)<=1.08);
  return n<0?null:stationStops[n].id;
 }
 use(){
  const a=this.action();
  if(a==='board')this.boardPage=(this.boardPage+1)%3;
  if(a==='atlas')this.stamps|=1;
  if(a==='window')this.stamps|=2;
  if(a==='exit')this.finished=true;
  return a;
 }
 tick(dt:number,x:number,z:number){
  this.speed=0;
  if(this.finished||!(Number.isFinite(dt)&&Number.isFinite(x)&&Number.isFinite(z)))return;
  const v=Math.hypot(x,z),step=Math.min(.12,Math.max(0,dt)),len=step*4.5;
  if(!v||!step)return;
  const n=Math.ceil(len/.10),dx=x/v*len/n,dz=z/v*len/n,px=this.position.x,pz=this.position.z;
  this.heading=Math.atan2(x,z);
  for(let i=0;i<n;i++){
   if(this.clear(this.position.x+dx,this.position.z))this.position.x+=dx;
   if(this.clear(this.position.x,this.position.z+dz))this.position.z+=dz;
  }
  this.speed=Math.hypot(this.position.x-px,this.position.z-pz)/step;
 }
}

// Session-local postcard. It stores only fictional scene coordinates and
// collectibles; a corrupt or obsolete card must never strand the visitor.
export const stationPassKey='sh:metro-port-visitor-pass:1';
export type StationPass={v:1;x:number;z:number;heading:number;stamps:number;boardPage:number;finished:boolean};
export function stationPass(w:MetroPortStationWalk):StationPass|null{
 const {x,z}=w.position;
 if(!w.finished&&!w.stamps&&!w.boardPage&&Math.hypot(x-stationStart.x,z-stationStart.z)<.25)return null;
 return {v:1,x,z,heading:w.heading,stamps:w.stamps,boardPage:w.boardPage,finished:w.finished};
}
export function parseStationPass(raw:string|null,w:MetroPortStationWalk):StationPass|null{
 if(!raw||raw.length>512)return null;
 try{
  const d=JSON.parse(raw);
  if(!d||d.v!==1||typeof d.x!=='number'||typeof d.z!=='number'||!w.clear(d.x,d.z)
   ||typeof d.heading!=='number'||!Number.isFinite(d.heading)||Math.abs(d.heading)>Math.PI+.001
   ||!Number.isInteger(d.stamps)||d.stamps<0||d.stamps>3
   ||!Number.isInteger(d.boardPage)||d.boardPage<0||d.boardPage>2
   ||typeof d.finished!=='boolean'||(d.finished&&d.stamps!==3))return null;
  return {v:1,x:d.x,z:d.z,heading:d.heading,stamps:d.stamps,boardPage:d.boardPage,finished:d.finished};
 }catch{return null;}
}
export function storedStationPass(w:MetroPortStationWalk):StationPass|null{
 try{return parseStationPass(sessionStorage.getItem(stationPassKey),w);}catch{return null;}
}
export function useStationPass(w:MetroPortStationWalk,p:StationPass|null){
 w.reset();if(!p)return;
 Object.assign(w.position,{x:p.x,z:p.z});w.heading=p.heading;w.stamps=p.stamps;w.boardPage=p.boardPage;w.finished=p.finished;
}
