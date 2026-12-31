// A fictional, decorative canopy for solo Heron practice. Never fed back
// into aircraft state, control, speed, scoring, or shared models.
import * as T from 'three';
import type {FlightPracticeState} from '../flightPracticeState';

export function trainerChuteEligible(room:FlightPracticeState){
  const s=room.state,f=room.field;
  if(room.plane.id!=='heron'||room.carrier||room.selected!=='approach'||room.stage!=='rolling'||
      !room.landed||!s.onGround||!s.gear||s.crashed||room.gearFailed||room.roughSnow)return false;
  const x=s.x-f.x,z=s.z-f.z,c=Math.cos(f.heading),h=Math.sin(f.heading);
  return Math.abs(x*c-z*h)<f.width*.5&&Math.abs(x*h+z*c)<f.length*.5;
}

export class TrainerChute {
  readonly object=new T.Group();
  private readonly cloth: T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  private readonly line: T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  private readonly points=new Float32Array(8*18);
  private readonly anchor=new T.Vector3();
  private lastState?: FlightPracticeState['state'];
  private onGround=false;
  private landedOnStrip=false;
  private infl=0;
  private elapsed=0;
  constructor(){
    const vertices:number[]=[],colors:number[]=[];
    const color=new T.Color();
    for(let i=0;i<24;i++){
      const point=(j:number,r:number)=>{
        const a=j*Math.PI/12;
        return [Math.cos(a)*r,Math.sin(a)*.68*r,.34*(1-r*r)+.04*Math.cos(a*8)*r];
      };
      const paint=(cols:number)=>{color.setHex(cols);colors.push(color.r,color.g,color.b);};
      const pale=Math.floor(i/3)%2!==0;
      const patch=(a:number[],b:number[],c:number[],shade:number)=>{vertices.push(...a,...b,...c);paint(shade);paint(shade);paint(shade);};
      patch([0,0,.34],point(i,.67),point(i+1,.67),pale?0xe0edf0:0xd47446);
      const shade=pale?0xbacfd9:0xa74625;
      patch(point(i,.67),point(i,1),point(i+1,1),shade);
      patch(point(i,.67),point(i+1,1),point(i+1,.67),shade);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    this.cloth=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}));
    const wires=new T.BufferGeometry();
    wires.setAttribute('position',new T.BufferAttribute(this.points,3).setUsage(T.DynamicDrawUsage));
    this.line=new T.Mesh(wires,new T.MeshBasicMaterial({color:0xbacbc9,side:T.DoubleSide}));
    this.line.frustumCulled=false;
    this.object.name='solo-heron-decorative-chute';
    this.object.add(this.cloth,this.line);this.object.visible=false;
  }
  update(room:FlightPracticeState,dt:number){
    const s=room.state;
    if(this.lastState!==s){
      this.lastState=s;this.infl=this.elapsed=0;this.onGround=s.onGround;this.landedOnStrip=false;
    }
    const eligible=trainerChuteEligible(room);
    if(!this.onGround&&s.onGround)this.landedOnStrip=eligible;
    this.onGround=s.onGround;
    if(!eligible||!this.landedOnStrip){
      this.landedOnStrip=false;
      this.object.visible=false;this.infl=this.elapsed=0;return;
    }
    const step=Math.max(0,Math.min(.1,dt));
    this.elapsed+=step;
    this.infl=Math.min(1,this.infl+step*1.48);
    const p=this.infl*this.infl*(3-2*this.infl);
    const sway=Math.sin(this.elapsed*3.7);
    this.object.position.set(s.x,s.y,s.z);this.object.rotation.y=s.yaw;
    const size=.17+1.77*p;
    const tail=-room.plane.size*.50; // scaled cosmetic anchor in the game model
    this.anchor.set(.16*sway*p,.64+1.22*p,tail-.8-5.2*p);
    this.cloth.position.copy(this.anchor);this.cloth.scale.setScalar(size);
    this.cloth.rotation.z=.086*sway*p;
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,sx=Math.cos(angle)*size,sy=Math.sin(angle)*size*.68;
      const rz=this.cloth.rotation.z,q=i*18,w=.028;
      const x=this.anchor.x+sx*Math.cos(rz)-sy*Math.sin(rz);
      const y=this.anchor.y+sx*Math.sin(rz)+sy*Math.cos(rz);
      const z=this.anchor.z+.04*size;
      // Flat, light ribbons keep the drawn cords visible in both the software
      // preview and WebGL without separate objects or per-frame allocations.
      const dst=this.points;
      dst[q]=-w;dst[q+1]=.25;dst[q+2]=tail;
      dst[q+3]=w;dst[q+4]=.25;dst[q+5]=tail;
      dst[q+6]=x+w;dst[q+7]=y;dst[q+8]=z;
      dst[q+9]=-w;dst[q+10]=.25;dst[q+11]=tail;
      dst[q+12]=x+w;dst[q+13]=y;dst[q+14]=z;
      dst[q+15]=x-w;dst[q+16]=y;dst[q+17]=z;
    }
    this.line.geometry.attributes.position.needsUpdate=true;
    this.object.visible=true;
  }
  dispose(){
    this.object.removeFromParent();this.object.visible=false;
    this.cloth.geometry.dispose();this.cloth.material.dispose();
    this.line.geometry.dispose();this.line.material.dispose();
  }
}
