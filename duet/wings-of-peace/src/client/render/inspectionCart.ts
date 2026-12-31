/** Small fictional ground-service cart for the solo fixed-wing walkaround.
 *  Visual-only: no collisions, network identity, or vehicle systems. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {FlightPracticeState} from '../flightPracticeState';
import {Surf} from '../../shared/world';

type Position={x:number;z:number};
type Course={origin:Position;stop:Position;yaw:number};
function cartMesh(){
  const parts:T.BufferGeometry[]=[];
  const piece=(g:T.BufferGeometry,color:number)=>{
    const a=new Float32Array(g.attributes.position.count*3),c=new T.Color(color);
    for(let i=0;i<a.length;i+=3)c.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
    piece(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
  box(0,.43,0,1.62,.25,2.76,0x334650);
  box(0,.78,-.55,1.47,.49,1.31,0x278e98);
  box(0,.94,.54,1.44,.74,1.02,0xd9e5d9);
  box(0,1.34,.59,1.50,.10,1.12,0xf1eddd);
  box(0,1.13,1.057,1.13,.33,.028,0x34586c);
  box(0,1.13,-.026,1.13,.33,.030,0x34586c);
  box(0,1.12,1.076,.046,.30,.016,0xcdd9d8);
  box(0,.88,-1.222,1.21,.084,.06,0xf6b755);
  for(const side of [-1,1]){
    box(side*.727,1.13,.53,.027,.29,.66,0x44667b);
    box(side*.60,.63,1.085,.26,.145,.05,0xffeab9);
    box(side*.65,.55,-1.27,.18,.15,.08,0xef785b);
    for(const z of [-.88,.80]){
      piece(new T.CylinderGeometry(.328,.328,.213,10).rotateZ(Math.PI/2).translate(side*.83,.333,z),0x292d33);
      piece(new T.CylinderGeometry(.149,.149,.227,8).rotateZ(Math.PI/2).translate(side*.84,.333,z),0x9aa9a6);
    }
    for(const z of [-.98,-.73,-.48]){
      const stripe=new T.BoxGeometry(.018,.29,.11).rotateX(.40).translate(side*.739,.79,z);
      piece(stripe,0xf2ba59);
    }
  }
  box(0,1.42,.51,.28,.10,.19,0x44565b);
  const g=mergeGeometries(parts)!;for(const p of parts)p.dispose();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}));
}
export class InspectionCart {
  readonly group=new T.Group();
  private cart=cartMesh();
  private light=new T.Mesh(new T.BoxGeometry(.23,.105,.15),new T.MeshBasicMaterial({color:0xffc35d}));
  private course:Course|null=null;
  private at?:FlightPracticeState['state'];
  private called=false;
  constructor(){
    this.group.name='Solo practice · inspection cart';
    this.group.visible=false;
    this.light.position.set(0,1.52,.51);
    this.group.add(this.cart,this.light);
  }

  private plan(p:FlightPracticeState):Course|null{
    const {x,z,yaw}=p.state, w=p.world;
    const si=Math.sin(yaw),co=Math.cos(yaw),sideDist=Math.max(10,p.plane.size*.65+3);
    for(const side of [1,-1]){
      const right=side*sideDist;
      const stop={x:x+co*right+si*4,z:z-si*right+co*4};
      const origin={x:stop.x+si*10,z:stop.z+co*10};
      let good=true;
      for(let j=0;j<=8;j++){
        const a=j/8,px=T.MathUtils.lerp(origin.x,stop.x,a),pz=T.MathUtils.lerp(origin.z,stop.z,a);
        const y=w.groundAt(px,pz);
        const sf=w.surfAt(px,pz);
        if(y<.75||sf===Surf.Forest||sf===Surf.Rock||sf===Surf.Seabed||w.pointInBuilding(px,y+.8,pz)){good=false;break;}
        for(const lateral of [-1,1])for(const along of [-1.6,1.6]){
          const a=px+lateral*co+along*si,b=pz-lateral*si+along*co;
          if(Math.abs(w.groundAt(a,b)-y)>.62||w.pointInBuilding(a,y+.8,b))good=false;
        }
        if(!good)break;
      }
      if(good)return {origin,stop,yaw:yaw+Math.PI};
    }
    return null;
  }
  update(p:FlightPracticeState){
    if(this.at!==p.state){this.at=p.state;this.called=false;this.course=null;}
    if(!p.serviceEligible||(p.serviceTime<=0&&!p.serviceDone)){
      this.group.visible=false;this.called=false;this.course=null;return;
    }
    if(!this.called){this.called=true;this.course=this.plan(p);}
    const c=this.course;
    this.group.visible=!!c;
    if(!c)return;
    const a=p.serviceDone?1:T.MathUtils.smoothstep(5-p.serviceTime,0,1.8);
    const x=T.MathUtils.lerp(c.origin.x,c.stop.x,a),z=T.MathUtils.lerp(c.origin.z,c.stop.z,a);
    this.group.position.set(x,p.world.groundAt(x,z)+.015,z);
    this.group.rotation.y=c.yaw;
    this.light.visible=!p.serviceDone&&Math.sin(p.clock*13)>-.16;
  }

  dispose(){
    for(const m of [this.cart,this.light]){m.geometry.dispose();m.material.dispose();}
  }
}
