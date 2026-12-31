/** Fictional civilian dock choreography; no collision, live cargo, damage, or networking. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Building,World} from '../../shared/world';
import {craneFinish} from './terminalArt';

export const CRANE_LOOP=28;
export type CranePhase='pickup'|'raise'|'shift'|'lower'|'unload'|'lift-clear'|'lower-empty';
export interface CranePose {z:number; y:number; cargoZ:number; cargoY:number; attached:boolean; phase:CranePhase}
const clamp=(u:number)=>Math.max(0,Math.min(1,u));
const ease=(u:number)=>{const x=clamp(u);return x*x*(3-2*x);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const BOX_HEIGHT=2.85;
const flat=[.12,.12] as const;
export function harborCranePose(seconds:number,{d,h}:Pick<Building,'d'|'h'>,feet:readonly [number,number]=flat):CranePose{
  const t=((seconds%CRANE_LOOP)+CRANE_LOOP)%CRANE_LOOP;
  const back=t>=CRANE_LOOP/2, u=t%(CRANE_LOOP/2);
  const near=-d*.94,far=d*.26;
  const a=back?far:near,b=back?near:far;
  const low=BOX_HEIGHT+.24+feet[back?1:0],ground=feet[back?0:1],drop=BOX_HEIGHT+.24+ground,high=h*.54, rail=h*.78;
  let z=a,y=low,phase:CranePhase='pickup',attached=true;
  if(u<1){phase='pickup';}
  else if(u<3.6){y=lerp(low,high,ease((u-1)/2.6));phase='raise';}
  else if(u<8.0){z=lerp(a,b,ease((u-3.6)/4.4));y=high;phase='shift';}
  else if(u<10.7){z=b;y=lerp(high,drop,ease((u-8)/2.7));phase='lower';}
  else if(u<11.6){z=b;y=drop;attached=false;phase='unload';}
  else if(u<12.8){z=b;y=lerp(drop,rail*.89,ease((u-11.6)/1.2));attached=false;phase='lift-clear';}
  else{z=b;y=lerp(rail*.89,drop,ease((u-12.8)/1.2));attached=false;phase='lower-empty';}
  return {z,y,cargoZ:attached?z:b,cargoY:attached?y-(BOX_HEIGHT+.24):ground,attached,phase};
}
export class HarborCraneClock {
  private sec=0;
  private powered=true;
  get time(){return this.sec;}
  get isPowered(){return this.powered;}
  setPower(on:boolean){this.powered=on;}
  seek(t:number){if(Number.isFinite(t))this.sec=((t%CRANE_LOOP)+CRANE_LOOP)%CRANE_LOOP;}
  update(dt:number){if(this.powered&&Number.isFinite(dt)&&dt>0)this.seek(this.sec+dt);}
}
/** Never selects real coordinates on maps other than the explicit fictional game test. */
export const metroCraneDemoSite=(w:World)=>w.def.id==='metro'?w.buildings.find(b=>b.type==='crane'):undefined;

type Parts={g:T.BufferGeometry;hex:number}[];
function paint(g:T.BufferGeometry,hex:number){
  const c=new T.Color(hex),n=g.attributes.position.count,data=new Float32Array(n*3);
  for(let i=0;i<n;i++)data.set([c.r,c.g,c.b],i*3);
  g.setAttribute('color',new T.BufferAttribute(data,3));return g;
}
function merge(parts:Parts,name:string,mat:T.Material){
  const geometries=parts.map(p=>paint(p.g,p.hex)),g=mergeGeometries(geometries,false)!;
  geometries.forEach(x=>x.dispose());g.computeBoundingBox();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.name=name;return m;
}
const cube=(arr:Parts,hex:number,w:number,h:number,d:number,x:number,y:number,z:number)=>
 arr.push({hex,g:new T.BoxGeometry(w,h,d).translate(x,y,z)});
const round=(arr:Parts,hex:number,ra:number,h:number,x:number,y:number,z:number,axis:'x'|'y'='y')=>{
 const g=new T.CylinderGeometry(ra,ra,h,10);if(axis==='x')g.rotateZ(Math.PI/2);arr.push({hex,g:g.translate(x,y,z)});
};
const gray=0x454d4d,dark=0x202a30,orange=0xd49942,silver=0xa8b7b8,white=0xe4dbc4;
export function createHarborCraneDemo(b:Building,variant=0,options:{overlay?:boolean;feet?:readonly [number,number]}={}){
  if(b.type!=='crane')throw new Error('The harbor demo needs a crane record');
  const root=new T.Group();root.name='Fictional harbor crane / one demo station';root.position.set(b.x,b.y,b.z);root.rotation.y=b.rot;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.2});
  const shell:Parts=[],trolley:Parts=[],hook:Parts=[],cargo:Parts=[],cord:Parts=[],yard:Parts=[];
  if(!options.overlay)craneFinish(b,(_k,g,hex)=>shell.push({g,hex}),variant,false);
  const {d,h}=b,rail=h*.78,begin=-d*.94,end=d*.26,span=end-begin;
  for(const x of [-b.w*.14,b.w*.14]){
    cube(shell,gray,.52,.17,span+3,x,rail+.24,(begin+end)/2);
    for(let j=0;j<8;j++)cube(shell,silver,1.05,.18,.2,x,rail-.22,lerp(begin-1, end+1,j/7));
  }
  cube(trolley,dark,4.65,.51,4.36,0,0,0);cube(trolley,orange,3.28,.67,1.68,0,-.42,0);
  for(const x of [-1.93,1.93])for(const z of [-1.26,1.26]){
    round(trolley,silver,.36,.21,x,.38,z,'x');
    round(trolley,dark,.21,.25,x,.38,z,'x');
  }
  for(const x of [-.82,.82])round(trolley,gray,.53,.76,x,-.57,.52,'x');
  for(const x of [-.82,.82])cube(trolley,silver,.78,.5,.87,x,-.51,-1.35);
  for(const x of [-1.82,1.82])for(let n=0;n<5;n++)cube(trolley,n%2?dark:orange,.08,.24,.26,x,-.28,-.61+n*.30);

  cube(hook,orange,2.64,.37,5.58,0,.12,0);cube(hook,gray,1.76,.42,2.28,0,.34,0);
  for(const x of [-1.16,1.16])for(const z of [-2.55,2.55]){
    cube(hook,dark,.33,.32,.4,x,-.16,z);
    round(hook,silver,.122,.4,x,.24,z);
  }
  for(const x of [-.65,.65])for(const z of [-1.48,1.48])
    round(cord,dark,.036,1,x,-.5,z);
  const boxPaint=0x387d79,boxes=0x538b83;
  cube(cargo,boxPaint,2.58,2.85,5.38,0,BOX_HEIGHT*.5,0);
  for(const x of [-1,1]){
    for(let i=-8;i<=8;i++)cube(cargo,i%4===0?boxes:0x316b6b,.072,2.5,.09,x*1.31,1.43,i*.298);
    for(const z of [-1,1])cube(cargo,gray,.16,2.85,.16,x*1.28,1.43,z*2.64);
    for(const y of [.12,2.73])cube(cargo,silver,.11,.098,5.53,x*1.29,y,0);
  }
  for(const z of [-2.72,2.72]){
    for(const x of [-.83,-.43,.43,.83]){
      round(cargo,silver,.047,2.33,x,1.44,z);
      cube(cargo,gray,.18,.18,.08,x,1.48,z);
    }
    cube(cargo,white,.57,.28,.036,.68,2.39,z);
  }
  const feet=options.feet??flat;
  for(const [i,at] of [begin,end].entries()) {
    const floor=feet[i]-.11;
    for(const x of [-1.71,1.71])for(const z of [-2.86,2.86]){
      cube(yard,orange,.80,.021,.15,x,floor+.025,at+z);
      cube(yard,orange,.14,.022,.79,x,floor+.025,at+z*.91);
    }
    for(const x of [-.86,.86])cube(yard,gray,.63,.11,4.35,x,floor+.055,at);
  }
  const structure=merge(shell,'Gantry and rail',mat),move=merge(trolley,'Rail trolley',mat),lift=merge(hook,'Spreader and locks',mat),
    crate=merge(cargo,'Practice box',mat),hoist=merge(cord,'Four suspension lines',mat),pads=merge(yard,'Demo marks',mat);
  // Lift endpoints defined at the two visible brackets. The carriages are not separate draws.
  root.add(structure,move,lift,crate,hoist,pads);
  const clock=new HarborCraneClock();
  function sample(){
    const pose=harborCranePose(clock.time,b,feet);
    move.position.set(0,rail,pose.z);lift.position.set(0,pose.y,pose.z);crate.position.set(0,pose.cargoY,pose.cargoZ);
    hoist.position.set(0,rail-.55,pose.z);hoist.scale.y=(rail-.55)-(pose.y+.24);
    return pose;
  }
  sample();let disposed=false;
  return {root,clock,sample,update(dt:number){clock.update(dt);return sample();},
    setPower(on:boolean){clock.setPower(on);},dispose(){if(disposed)return;disposed=true;root.removeFromParent();[structure,move,lift,crate,hoist,pads].forEach(m=>m.geometry.dispose());mat.dispose();}};
}
