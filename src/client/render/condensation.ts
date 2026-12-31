/** Stylized aircraft condensation for game readability only. No physics or audio inputs are changed. */
import * as T from 'three';
import {clamp,smoothstep} from '../../shared/noise';
/**
 * A recurring visual cue over the arcade speed gate, not a physical model
 * of either a sonic boom or the atmosphere. Keep visible gaps between puffs.
 */
export class SonicPuffs {
 private running=false;
 private phase=0;
 private strength=0;
 private fadingFrom=0;
 private fadeAge=1;
 private repeat=1.46;
 step(mach:number,dt:number,eligible:boolean){
   const delta=Number.isFinite(dt)?clamp(dt,0,.15):0;
   const active=eligible&&mach>=(this.running?.94:.98);
   if(active){
     if(!this.running){this.phase=0;this.running=true;}
     this.phase=(this.phase+delta)%this.repeat;
     this.strength=smoothstep(0,.095,this.phase)*(1-smoothstep(.17,.68,this.phase));
   }else{
     if(this.running){this.fadeAge=0;this.fadingFrom=this.strength;this.running=false;}
     this.fadeAge+=delta;
     this.strength=this.fadingFrom*(1-smoothstep(0,.26,this.fadeAge));
   }
   return this.strength;
 }
 get growth(){return clamp((this.phase+(this.running?0:this.fadeAge))/.68,0,1);}
 reset(){this.running=false;this.phase=0;this.strength=0;this.fadingFrom=0;this.fadeAge=1;}
}
export const condensationPose=(amount:number,clock:number)=>({
 visible:amount>.022,opacity:Math.min(.72,amount*.78),
 radial:(.82+amount*.24)*(1+.022*Math.sin(clock*21)),
 length:.91+amount*.135,circumferential:((clock*.41)%1+1)%1
});
let cloudTex:T.CanvasTexture|undefined;
const tau=2*Math.PI;
export function condensationMesh(size:number){
 if(!cloudTex){
   const W=192,H=96,c=document.createElement('canvas');c.width=W;c.height=H;
   const g=c.getContext('2d')!,img=g.createImageData(W,H);
   // Circumferential waves are periodic; axial profile is fixed at the model's leading lip.
   const wave=(u:number,q:number,k:number)=>.5+.5*Math.sin(tau*(u*k+q));
   for(let row=0;row<H;row++)for(let x=0;x<W;x++){
     const u=x/W,t=1-row/(H-1),i=(row*W+x)*4;
     const rag=wave(u,t*.23,7)*.18+wave(u,-t*.73,13)*.14+wave(u,t*.42,31)*.16+.54;
     const front=smoothstep(.02,.135,t),rear=1-smoothstep(.45+.14*wave(u,0,7),.98,t);
     const lip=Math.exp(-(((t-.29)/.16)**2)),ribbon=Math.exp(-(((t-.57)/.19)**2));
     const alpha=front*rear*(.36+.57*lip+.22*ribbon)*rag;
     img.data[i]=240;img.data[i+1]=245;img.data[i+2]=250;img.data[i+3]=Math.min(250,Math.round(alpha*255));
   }
   g.putImageData(img,0,0);
   cloudTex=new T.CanvasTexture(c);cloudTex.colorSpace=T.SRGBColorSpace;
   cloudTex.wrapS=T.RepeatWrapping;cloudTex.wrapT=T.ClampToEdgeWrapping;
 }
 const L=size,rings=14,pts:T.Vector2[]=[];
 for(let i=0;i<=rings;i++){
   const t=i/rings;
   pts.push(new T.Vector2(L*(.083+.287*Math.pow(t,.82)+.035*Math.sin(Math.PI*t)), -L*t*.47));
 }
 const geo=new T.LatheGeometry(pts,36);
 geo.rotateX(Math.PI/2);geo.translate(0,L*.015,L*.08);
 const pos=geo.attributes.position,uv=geo.attributes.uv;
 // Remove the smooth plastic-disc silhouette with a small shear on the trailing edge.
 for(let i=0;i<pos.count;i++){
   const t=uv.getY(i),a=uv.getX(i)*tau,d=Math.sin(a*7+t*4)*t*.024;
   pos.setXYZ(i,pos.getX(i)*(1+d),pos.getY(i)*(1+d)*.9,pos.getZ(i)+L*d*.33);
 }
 geo.computeBoundingSphere();
 const tex=cloudTex.clone();tex.needsUpdate=true;
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,color:0xf2f6ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,fog:true}));
 m.renderOrder=2;m.visible=false;return m;
}


/** Own a single lazy, reusable mesh per airframe. No new draws between bursts. */
export class CondensationFX {
 constructor(private readonly practiceReadability=false){}
 private pulse=new SonicPuffs();
 private mesh?: ReturnType<typeof condensationMesh>;
 private root?:T.Object3D;
 draw(root:T.Object3D,size:number,mach:number,height:number,dist:number,wet:number,
      dt:number,inAir:boolean,clock:number,light:number){
   if(this.root!==root){this.dispose();this.root=root;}
   const pulse=this.pulse.step(mach,dt,inAir&&dist<3500);
   const falloff=1-smoothstep(2200,3500,dist);
   const amount=this.practiceReadability
      ? pulse*falloff*(.84+.16*clamp(wet,0,1))
      : pulse*(.40+.60*(1-smoothstep(3200,6700,height)))*falloff*(.74+.26*clamp(wet,0,1));
   const cue=condensationPose(amount,clock);
   if(!this.mesh&&cue.visible){this.mesh=condensationMesh(size);root.add(this.mesh);}
   if(!this.mesh)return;
   this.mesh.visible=cue.visible;
   this.mesh.material.opacity=this.practiceReadability?Math.min(.93,amount*1.05):cue.opacity;
   this.mesh.material.map!.offset.x=cue.circumferential;
   this.mesh.material.color.setHex(0xf2f6ff).multiplyScalar(this.practiceReadability?.78+.22*clamp(light,0,1):.38+.62*clamp(light,0,1));
   const grow=this.pulse.growth;
   const radial=(.79+.36*grow)*(this.practiceReadability?1.31:1),length=.89+.23*grow;
   this.mesh.position.z=-size*.11*grow;
   this.mesh.scale.set(radial,radial,length);
 }
 dispose(){
   if(this.mesh){
     this.mesh.removeFromParent();this.mesh.geometry.dispose();
     this.mesh.material.map?.dispose();this.mesh.material.dispose();this.mesh=undefined;
   }
   this.root=undefined;this.pulse.reset();
 }
}
