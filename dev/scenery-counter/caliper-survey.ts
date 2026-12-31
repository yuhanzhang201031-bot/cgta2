// Caliper S-7 is an original, unarmed cartographic airframe; coordinates,
// livery, scale and game poses are art, not an engineering/performance model.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const SURVEY_ID='caliper' as const;
type Color='ivory'|'blue'|'coral'|'slate'|'metal'|'glass'|'lamp';
type Ring=[x:number,y:number,w:number,h:number];
type Foil=[span:number,nose:number,aft:number,height:number,thickness:number];
const colors:Record<Color,number>={ivory:0xe8dfbd,blue:0x126f83,coral:0xef6738,slate:0x283e48,metal:0x97abac,glass:0x194f65,lamp:0xffe29b};
function loft(p:number[],r:number,c:number){
 const ix:number[]=[];
 for(let i=0;i<r-1;i++)for(let j=0;j<c-1;j++){const a=i*c+j,b=a+c;ix.push(a,b,a+1,b,b+1,a+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
function hull(r:Ring[],z=0,a=0,b=2*Math.PI,n=24){
 const p:number[]=[];for(const [x,y,w,h] of r)for(let i=0;i<=n;i++){
  const u=a+(b-a)*i/n;p.push(x,y+h*Math.cos(u),z+w*Math.sin(u));
 }return loft(p,r.length,n+1);
}
function panel(rows:Foil[],sign=1,vertical=false){
 const p:number[]=[],section=[[0,0],[.12,.62],[.36,1],[.71,.63],[1,0],[.68,-.48],[.29,-.64],[.08,-.31],[0,0]];
 for(const [span,nose,aft,height,t] of rows)for(const [u,v] of section){
  const x=nose+(aft-nose)*u,y=height+v*t;p.push(x,vertical?span:y,sign*(vertical?y:span));
 }return loft(p,rows.length,section.length);
}
export function newCaliperSurvey(){
 const root=new T.Group(),pose=new T.Group(); root.name='two-islands:'+SURVEY_ID;pose.name='scenery-pose';root.add(pose);
 const batch=new Map<Color,T.BufferGeometry[]>(),add=(k:Color,g:T.BufferGeometry)=>{if(!batch.has(k))batch.set(k,[]);batch.get(k)!.push(g);};
 // Long, slim body with a rounded panoramic observation nose and a high, forked T-tail.
 const body:Ring[]=[[-8.2,.39,.04,.046],[-7.38,.38,.28,.28],[-5.9,.33,.48,.47],[-3.9,.26,.78,.77],[-1.3,.20,1.04,.98],[1.67,.18,1.13,1.03],[3.82,.16,1.01,.97],[5.62,.10,.82,.76],[6.83,.04,.55,.47],[7.48,.035,.23,.24],[7.65,.05,.035,.035]];
 add('ivory',hull(body,0,-1.28,1.28));add('blue',hull(body,0,1.44,2*Math.PI-1.44));
 for(const a of [-1.44,1.28])add('coral',hull(body,0,a,a+.16,4));
 const cockpit:Ring[]=[[1.63,.55,.62,.53],[2.5,.58,1.01,.87],[3.6,.52,.98,.88],[4.65,.44,.87,.76],[5.61,.32,.74,.62],[6.13,.23,.66,.48]];
 add('glass',hull(cockpit,0,-1.3,1.3));for(const i of [1,3,4]){const [x,y,w,h]=cockpit[i];add('metal',hull([[x-.048,y,w+.016,h+.018],[x+.048,y,w+.016,h+.018]],0,-1.31,1.31,20));}
 for(const a of [-.61,.58])add('metal',hull(cockpit.map(([x,y,w,h])=>[x,y,w+.013,h+.016]),0,a,a+.04,3));
 const wing:Foil[]=[[.62,1.39,-2.32,.35,.29],[2.78,1.05,-2.51,.44,.25],[6.8,.53,-1.92,.54,.19],[8.25,.34,-1.80,.62,.16],[9.03,.25,-1.72,.69,.14],[11.7,-.17,-1.41,.93,.083],[12.5,-.35,-1.24,1.18,.049],[12.86,-.61,-1.10,1.68,.028]];
 const fin:Foil[]=[[.44,-4.4,-7.72,0,.20],[1.38,-5.18,-7.68,0,.17],[3.24,-6.36,-7.88,0,.095],[3.87,-6.84,-7.87,0,.063]];
 add('ivory',panel(fin.slice(0,3),1,true));add('coral',panel(fin.slice(2),1,true));
 for(const s of [-1,1]){
  for(let i=0;i<wing.length-1;i++)add(i===3||i>=6?'coral':i===5?'blue':'ivory',panel(wing.slice(i,i+2),s));
  const tail:Foil[]=[[.11,-6.87,-8.09,3.62,.12],[1.19,-6.99,-8.17,3.72,.11],[2.50,-7.30,-8.25,3.83,.075],[3.55,-7.62,-8.28,3.91,.034]];
  add('blue',panel(tail.slice(0,3),s));add('coral',panel(tail.slice(2),s));
  // Rear-mounted cigar-shaped pods leave the entire long measuring wing unobstructed.
  const pod:Ring[]=[[-5.22,.89,.15,.17],[-4.89,.91,.45,.43],[-4.2,.95,.62,.62],[-3.12,.97,.68,.67],[-2.12,.99,.68,.64],[-1.76,1.0,.58,.56],[-1.64,1.0,.48,.47]];
  const z=s*1.58; add('blue',hull(pod,z));add('metal',hull([[-1.75,1,.59,.57],[-1.64,1,.50,.49]],z));
  add('slate',hull([[-1.642,1,.50,.49],[-1.63,1,.02,.02]],z));add('slate',hull([[-5.23,.89,.018,.018],[-5.22,.89,.15,.17]],z));
  add('ivory',new T.BoxGeometry(2.24,.14,.85).translate(-3.49,.79,1.02*s));
  // Regular cabin glazing and coloured tip lights are real geometry, not sprites.
  for(const [x,z0] of [[.86,1.10],[.12,1.08],[-.67,1.04],[-1.45,1.00],[-2.13,.94]]){
   add('metal',new T.SphereGeometry(1,14,8).scale(.23,.18,.067).translate(x,.46,z0*s));
   add('glass',new T.SphereGeometry(1,14,8).scale(.18,.13,.067).translate(x,.46,(z0+.015)*s));
  }
  add('lamp',new T.SphereGeometry(.095,10,6).translate(-.86,1.72,12.85*s));
 }
 // Offset amber skylights and a blue observation hatch are visible in chase view.
 for(const x of [-2.08,-2.68,-3.28])add('lamp',new T.SphereGeometry(1,14,8).scale(.17,.052,.19).translate(x,1.14-(Math.abs(x)-2.08)*.098,0));
 for(const [f,gs] of batch){const entries=gs.map(g=>{const v=g.index?g.toNonIndexed():g.clone();v.deleteAttribute('uv');return v;});
  const g=mergeGeometries(entries)!;const m=new T.Mesh(g,new T.MeshPhongMaterial({color:colors[f],side:T.DoubleSide,shininess:f==='glass'?86:f==='metal'?55:22,specular:f==='glass'?0x879fba:0x405460}));
  m.name='caliper/'+f;pose.add(m);entries.forEach(a=>a.dispose());gs.forEach(a=>a.dispose());}
 let bank=0,pitch=0;const aim=new T.Vector3();
 function motion(dt:number,turn:number,rise:number,running:boolean,_tempo:number){if(!running)return;
  const f=1-Math.exp(-Math.min(.075,dt)*5.3);bank=T.MathUtils.lerp(bank,-T.MathUtils.clamp(turn,-1,1)*.36,f);
  pitch=T.MathUtils.lerp(pitch,T.MathUtils.clamp(rise,-1,1)*.10,f);pose.rotation.set(bank,0,pitch,'ZXY');}
 function resetPose(){bank=0;pitch=0;pose.rotation.set(0,0,0);}
 function camera(c:T.PerspectiveCamera,x:number,y:number,z:number,heading:number){
  root.position.set(x,y,z);root.rotation.y=-heading;
  const dx=Math.cos(heading),dz=Math.sin(heading),back=Math.min(95,Math.max(32,35/Math.max(.35,c.aspect))),off=Math.min(4.6,back*.12);
  c.position.set(x-dx*back-dz*off,y+11+back*.036,z-dz*back+dx*off);
  aim.set(x+dx*6,y+1.55,z+dz*6);c.lookAt(aim);c.rotateZ(bank*.12);
  return Math.atan2(aim.z-c.position.z,aim.x-c.position.x);}
 return {root,pose,motion,resetPose,camera};}
