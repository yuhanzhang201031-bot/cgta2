import {CylinderGeometry,LatheGeometry,Vector2,type Material} from 'three';
import type {Part} from './kit';

/** Display mesh for the fictional, unarmed Tern T-2. Everything is folded
 * into the existing rigid leg's rubber and painted-metal batches; the artwork
 * cannot change leg travel, runway contact height, damage or flight handling. */
export function paintTernWheel(p:Part,r:number,w:number,x:number,y:number,z:number,rubber:Material,metal:Material){
  const sides=24; // a real vertex at the contact plane
  // Round the shoulder in section; keep the inner opening at .62r.
  const tire=[[.62,-.425],[.84,-.50],[.931,-.443],[.982,-.272],[1,0],
              [.982,.272],[.931,.443],[.84,.50],[.62,.425]];
  p.add(rubber,new LatheGeometry(tire.map(([u,v])=>new Vector2(u*r,v*w)),sides)
    .rotateZ(Math.PI/2).translate(x,y,z));
  // A dished face with a proud outer lip, on *both* sides of the wheel.
  // The outer lip buries its outside edge in the rubber: no translucent sliver
  // between differently tessellated tire and rim at oblique apron viewpoints.
  const pos=[[.0,-.50],[.19,-.50],[.235,-.40],[.36,-.29],[.47,-.30],
             [.54,-.42],[.585,-.454],[.65,-.407],[.65,.407],[.585,.454],
             [.54,.42],[.47,.30],[.36,.29],[.235,.40],[.19,.50],[.0,.50]];
  p.add(metal,new LatheGeometry(pos.map(([u,v])=>new Vector2(u*r,v*w)),16)
    .rotateZ(Math.PI/2).translate(x,y,z));
  // Five capped service openings per face, using the existing dark wheel batch.
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const a=(i+.5)*Math.PI*2/5;
    p.add(rubber,new CylinderGeometry(r*.054,r*.054,w*.065,6,1,false)
      .rotateZ(Math.PI/2).translate(x+side*w*.314,y+r*.39*Math.cos(a),z+r*.39*Math.sin(a)));
  }
}
