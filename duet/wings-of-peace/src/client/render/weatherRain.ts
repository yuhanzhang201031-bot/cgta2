import * as T from 'three';
import { RNG } from '../../shared/noise';

/** Local render-space streaks only. No physics/collision or per-drop world entity. */
export class WeatherRain {
  private cloud:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>;
  private data:Float32Array;
  private seeds:number[]=[];
  private drift=0;
  private fallPhase=0;
  constructor(private scene:T.Scene,private max:number){
    const r=new RNG(8517);
    this.data=new Float32Array(max*6);
    for(let i=0;i<max;i++)this.seeds.push(r.range(0,1),r.range(0,1),r.range(0,1),r.range(.78,1.23));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(this.data,3).setUsage(T.DynamicDrawUsage));
    const m=new T.LineBasicMaterial({color:0xaec8de,transparent:true,depthWrite:false,fog:false,opacity:0});
    this.cloud=new T.LineSegments(g,m);
    this.cloud.frustumCulled=false;this.cloud.visible=false;
    // View-only effect: do not reflect rain streaks back onto the surface.
    this.cloud.layers.set(2);
    this.scene.add(this.cloud);
  }
  update(dt:number,cam:T.Camera,rain:number,wind:number){
    // Integrate just this frame's displacement. Multiplying the whole session
    // clock by today's rain rate made older squalls jump or even fly upwards
    // when the rain eased. The vertical phase is multiplied by each drop's
    // unique rate before wrapping, so it must not be wrapped globally.
    const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
    this.drift=(this.drift+elapsed*(.08+wind*.04))%1;
    this.fallPhase+=elapsed*(.82+rain*.25);
    const amount=Math.max(0,(rain-.11)/.89);
    const n=Math.min(this.max,Math.round(this.max*amount));
    this.cloud.visible=n>0;
    if(!n)return;
    const p=this.data,seed=this.seeds;
    const origin=this.cloud.position;
    const span=72,fall=43;
    // Use independent wrapping coordinates, avoiding a visible respawn line as
    // the camera crosses the volume, and keep all visible streaks near the lens.
    const cx=Math.floor(cam.position.x/8)*8,cy=Math.floor(cam.position.y/8)*8,cz=Math.floor(cam.position.z/8)*8;
    origin.set(cx,cy,cz);
    const wrap=(u:number)=>u-Math.floor(u);
    for(let i=0,j=0,k=0;i<n;i++,j+=6,k+=4){
      const x=(wrap(seed[k]+this.drift-cx/span)-.5)*span+cx,
            z=(wrap(seed[k+1]-cz/span)-.5)*span+cz,
            y=(wrap(seed[k+2]-this.fallPhase*seed[k+3]-cy/fall)-.35)*fall+cy;
      p[j]=x-cx;p[j+1]=y-cy;p[j+2]=z-cz;
      p[j+3]=p[j]+.39+wind*.19;p[j+4]=p[j+1]-1.22-rain*.48;p[j+5]=p[j+2]+.11;
    }
    this.cloud.geometry.setDrawRange(0,n*2);
    this.cloud.geometry.attributes.position.needsUpdate=true;
    this.cloud.material.opacity=.42*amount;
  }
  dispose(){this.scene.remove(this.cloud);this.cloud.geometry.dispose();this.cloud.material.dispose();}
}
