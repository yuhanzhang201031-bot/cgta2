import * as T from 'three';
import {newIslandSuAircraft} from './island-su-aircraft';
import type {IslandRace} from './island-race';

const colour={player:0x6ff0ca,rival:0xffa45d,draw:0xdeddef};
export function raceDisplay(r: IslandRace){
 const root=new T.Group(), gates=new T.Group(), opponent=newIslandSuAircraft('j20');
 root.name='two-islands-gate-contest';gates.name='claimable-flight-gates';opponent.root.name='two-islands-rival';
 root.add(gates,opponent.root);
 // Small warm stripe/crown distinguishes the computer even if both aircraft
 // have the same silhouette. It is a fixed scenery ornament, not a sensor.
 const pennant=new T.Mesh(new T.BoxGeometry(.65,.09,6.9),new T.MeshBasicMaterial({color:0xff954d}));
 pennant.position.set(-.48,2.26,0);opponent.pose.add(pennant);
 const ringMaterial=new T.MeshBasicMaterial({color:colour.player,transparent:true,opacity:.96});
 const tickMaterial=new T.MeshBasicMaterial({color:0xc7f0ee});
 const parts:T.Group[]=[];
 const fromZ=new T.Vector3(0,0,1),target=new T.Vector3();
 let oldHeading=r.rivalHeading,oldHeight=r.rival.y;
 function reset(){
  for(const part of parts){part.traverse(o=>{if(o instanceof T.Mesh){
   o.geometry.dispose();if(o.material instanceof T.Material)o.material.dispose();}});gates.remove(part);}
  parts.length=0;
  for(const gate of r.course.gates){
   const group=new T.Group(),material=ringMaterial.clone();
   const hoop=new T.Mesh(new T.TorusGeometry(gate.radius*.98,6.0,8,48),material);
   const marks=new T.Mesh(new T.BufferGeometry(),tickMaterial.clone());
   const dots:number[]=[];
   for(let i=0;i<4;i++){
    const a=Math.PI*i/2,c=Math.cos(a),s=Math.sin(a);
    for(const [node,perp] of [[.98,0],[1.12,.045],[1.12,-.045]])dots.push((c*node-s*perp)*gate.radius,(s*node+c*perp)*gate.radius,0);
   }
   marks.geometry.setAttribute('position',new T.Float32BufferAttribute(dots,3));(marks.material as T.MeshBasicMaterial).side=T.DoubleSide;
   group.add(hoop,marks);group.quaternion.setFromUnitVectors(fromZ,target.set(gate.nx,0,gate.nz));
   parts.push(group);gates.add(group);
  }
  oldHeading=r.rivalHeading;oldHeight=r.rival.y;opponent.resetPose();
 }
 function update(baseX:number,baseZ:number,dt:number,progress:boolean){
  for(let i=0;i<parts.length;i++){
   const p=parts[i],g=r.course.gates[i],claim=r.claims[i],active=i===r.gateIndex&&r.playing;
   p.position.set(g.x-baseX,g.y,g.z-baseZ);
   p.visible=active||i<=r.gateIndex+1;
   const hoop=(p.children[0] as T.Mesh<T.TorusGeometry,T.MeshBasicMaterial>),mark=(p.children[1] as T.Mesh);
   const value=claim?colour[claim]:active?colour.player:0x7b9fba;
   hoop.material.color.setHex(value);hoop.material.opacity=active?.97:claim?.44:.52;
   mark.visible=active;
  }
  const delta=r.rivalHeading-oldHeading;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta))*3.1,rise=(r.rival.y-oldHeight)*.032;
  opponent.motion(dt,turn,rise,progress,1);
  opponent.root.position.set(r.rival.x-baseX,r.rival.y,r.rival.z-baseZ);
  opponent.root.rotation.y=-r.rivalHeading;oldHeading=r.rivalHeading;oldHeight=r.rival.y;
 }
 function dispose(){
  root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.material instanceof T.Material)o.material.dispose();}});
  ringMaterial.dispose();tickMaterial.dispose();root.clear();
 }
 reset();
 return {root,reset,update,dispose};
}
