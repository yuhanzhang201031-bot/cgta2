// One authored pocket-park entrance, not a city layout or collision change.
import * as T from 'three';
import {RNG} from '../../shared/noise';
import type {World} from '../../shared/world';
import {parkPath,type ParkLot} from './pocketParks';
import type {Reserve} from './grid';

export const GATE_PARK={a:3,b:-3,x:1027,z:-262,influence:4.6};
type P=readonly [number,number,number];
type Bed={x:number;z:number;r:number};

export function gatePlantingSite(w:World,reserve:Reserve,parks:readonly ParkLot[],beds:readonly Bed[]){
 if(w.def.id!=='metro')return;
 const p=parks.find(p=>p.a===GATE_PARK.a&&p.b===GATE_PARK.b&&p.style===0);
 if(!p)return;
 const {x,z}=GATE_PARK,y=w.heightAt(x,z);
 for(let i=-1.9;i<=1.91;i+=.35)for(let j=-4.6;j<=4.61;j+=.35){
   const px=x+i,pz=z+j;
   if(parkPath(px-p.x,pz-p.z,p.style)<3.2||reserve.paved(px,pz,.8)||reserve.obstacle(px,pz,.32)||
      beds.some(b=>Math.hypot(px-b.x,pz-b.z)<b.r+1.0)||Math.abs(w.heightAt(px,pz)-y)>.17)return;
 }
 return {x,y,z,park:p};
}
const leafGreens=[0x274c44,0x38584a,0x437752,0x648656,0x809665,0x6a8f62];
const crownShades=[0x2c5947,0x51805c,0x6e986a,0x7d9870,0x457457];
const chips=[0x8a847a,0x9e9283,0x9d9a8c,0x7f8076,0xa49b88];

export class MetroGatePlanting {
 readonly mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
 readonly farCount:number;
 readonly nearCount:number;
 readonly site:NonNullable<ReturnType<typeof gatePlantingSite>>;
 static create(w:World,reserve:Reserve,parks:readonly ParkLot[],beds:readonly Bed[],low:boolean){
   const site=gatePlantingSite(w,reserve,parks,beds);
   if(site)return new MetroGatePlanting(w,site,low);
 }
 private constructor(w:World,site:MetroGatePlanting['site'],private low:boolean){
   this.site=site;
   const pos:number[]=[],colors:number[]=[],tone=new T.Color();
   const p=(x:number,y:number,z:number):P=>[site.x+x,w.heightAt(site.x+x,site.z+z)+y,site.z+z];
   const tri=(a:P,b:P,c:P,t:number,ta=t,tb=t)=>{
     for(const [q,k] of [[a,t],[b,ta],[c,tb]] as const){
       tone.setHex(k);pos.push(...q);colors.push(tone.r,tone.g,tone.b);
     }
   };
   const quad=(a:P,b:P,c:P,d:P,t:number,t2=t)=>{tri(a,b,c,t,t,t2);tri(a,c,d,t,t2,t2);};
   const ring=(u:number,s:number,h:number)=>{
     const a=u*Math.PI*2;
     const n=1+.055*Math.cos(3*a+.8)+.043*Math.sin(5*a+1.27);
     return p(Math.sin(a)*1.52*s*n+.12*Math.cos(a),h,Math.cos(a)*4.28*s*(1+.06*Math.sin(a*2+.31)));
   };
   function curb(low:boolean){
     const n=low?10:19;
     for(let i=0;i<n;i++){
       const a=i/n,b=(i+1)/n,c=chips[i%chips.length],t0=a+.0022,t1=b-.0022;
       // Low-set tapered curb follows the actual ground. Gaps reveal pointing mortar.
       const D=[ring(t0,1.00,-.03),ring(t1,1.00,-.03),ring(t1,.975,.114),ring(t0,.975,.114)] as const;
       quad(...D,0x6b6d66,c);
       quad(D[3],D[2],ring(t1,.86,.126),ring(t0,.86,.126),c);
       quad(ring(t0,.86,.126),ring(t1,.86,.126),ring(t1,.82,.061),ring(t0,.82,.061),0x6e6861,c);
       tri(p(0,.059,0),ring(a,.88,.061),ring(b,.88,.061),0x5c4c43,0x655848,0x605140);
     }
   }
   const tube=(o:P,t:P,r0:number,r1:number,faces:number,a:number,b:number)=>{
     const O=new T.Vector3(...o),D=new T.Vector3(...t).sub(O).normalize();
     const U=new T.Vector3(0,0,1).cross(D).normalize(),V=D.clone().cross(U);
     for(let i=0;i<faces;i++){
       const q=i*Math.PI*2/faces,h=(i+1)*Math.PI*2/faces;
       const v0=(q:number,s:number,pt:P)=>new T.Vector3(...pt).addScaledVector(U,Math.cos(q)*s).addScaledVector(V,Math.sin(q)*s).toArray();
       quad(v0(q,r0,o),v0(h,r0,o),v0(h,r1,t),v0(q,r1,t),i%3===0?a:b,b);
     }
   };
   const leaf=(x:number,y:number,z:number,angle:number,len:number,w:number,c:number,c2:number,droop:number)=>{
     const co=Math.cos(angle),si=Math.sin(angle);
     const at=(d:number,v:number,h:number)=>p(x+d*co-v*si,y+h,z+d*si+v*co);
     const a=at(0,0,0),m=at(len*.49,0,len*.19),t=at(len,0,-droop);
     const l=at(len*.57,-w,0),r=at(len*.57,w,.015);
     tri(a,l,m,c,c,c2);tri(m,l,t,c2,c,c);tri(a,m,r,c,c2,c);tri(m,t,r,c2,c,c);
   };
   const crown=(x:number,y:number,z:number,rx:number,ry:number,rz:number,seed:number,cheap:boolean)=>{
     const rng=new RNG(seed);
     if(cheap){
       const g=new T.IcosahedronGeometry(1,0),a=g.attributes.position;
       for(let i=0;i<a.count;i+=3){
         const v=(k:number)=>p(x+a.getX(k)*rx,y+a.getY(k)*ry,z+a.getZ(k)*rz);
         tri(v(i),v(i+1),v(i+2),a.getY(i)<-.1?0x38624d:rng.pick(crownShades));
       }
       g.dispose();return;
     }
     // Branch tips bear overlapping folded leaves rather than a single solid blob.
     const n=72;
     for(let j=0;j<n;j++){
       const q=j*2.39996,e=1-2*(j+.5)/n,h=Math.sqrt(1-e*e),f=.53+.42*rng.next();
       const a=x+Math.cos(q)*h*rx*f,b=y+e*ry*f,c=z+Math.sin(q)*h*rz*f;
       leaf(a,b,c,q+rng.range(-.88,.88),rng.range(.14,.27),rng.range(.064,.116),
          rng.pick(leafGreens),rng.pick(crownShades),rng.range(.035,.091));
     }
   };
   // One asymmetrical coppiced shrub tree with bark visible below the crown.
   function scene(cheap:boolean){
     curb(cheap);
     const stem=[[-.36,.058,.83],[-.31,1.02,.79],[-.44,1.94,.55],[-.50,2.33,.46]] as const;
     for(let i=1;i<stem.length;i++)tube(p(stem[i-1][0],stem[i-1][1],stem[i-1][2]),p(stem[i][0],stem[i][1],stem[i][2]),
        .096-(i-1)*.028,.068-(i-1)*.028,cheap?5:8,0x62554a,0x8d795f);
     const fans=[
       [-.62,1.25,.06,-.93,2.30,-.36,.61,.42,.63,1241],
       [-.22,1.32,.81,.43,2.57,.97,.67,.43,.59,449],
       [-.52,1.67,.73,-.53,2.74,1.54,.68,.52,.70,8693],
       [-.38,1.61,.62,-.19,2.86,.02,.78,.53,.66,90113],
       [-.52,1.83,.64,-.76,3.14,1.08,.48,.52,.60,17],
     ] as const;
     for(const [sx,sy,sz,x,y,z,rx,ry,rz,seed] of fans){
       tube(p(sx,sy,sz),p(x,y-.16,z),.039,.013,cheap?4:6,0x685844,0x8a765c);
       crown(x,y,z,rx,ry,rz,seed,cheap);
     }
     const lower=[[-.58,-2.75,.52], [.36,-1.47,.46], [.54,-2.69,.39], [-.27,2.44,.56],[.36,2.92,.51], [.68,.24,.43]] as const;
     for(let i=0;i<lower.length;i++){
       const [dx,dz,r]=lower[i];crown(dx,.33,dz,r,.29,r*1.09,45127+i*206,cheap);
     }
     if(cheap)return;
     const rng=new RNG(4380);
     for(const [dx,dz] of [[-.93,-1.96],[.79,-.86],[-.98,-.83],[.77,1.73],[-.52,2.85],[.18,-3.32],[-.57,-2.34]] as const){
       for(let j=0;j<16;j++){
         const a=j*2.399963+rng.next(),co=Math.cos(a),si=Math.sin(a),len=rng.range(.22,.58),d=rng.range(.08,.27),b=rng.range(.026,.052);
         const q=(u:number,v:number,h:number)=>p(dx+co*u-si*v,h,dz+si*u+co*v);
         const o=q(d*.15,0,.066),l=q(d*.64,b*.46,len*.62),r=q(d*.64,-b*.46,len*.62),m=q(d*.48,0,len*.74),t=q(d+len*.45,0,len*.87);
         const color=rng.pick([0x4f633d,0x536b43,0x7a8350,0x93985f]);
         tri(o,l,m,0x374e36,color,0x869052);tri(o,m,r,0x415739,0x869052,color);tri(l,m,t,color,0x869052,0xa2a16f);tri(m,r,t,0x869052,color,0xa2a16f);
       }
     }
     // Tiny golden seed heads break up the dark base at a pedestrian eye level.
     for(let j=0;j<23;j++){
       const x=.33+rng.range(-.32,.34),z=-1.0+rng.range(-1.03,.89),hh=rng.range(.27,.58);
       tube(p(x,.069,z),p(x+.061,hh,z+.039),.005,.0025,3,0x69754a,0x746b42);
       for(let k=0;k<3;k++){
         const a=k*2.094+rng.range(0,.7);
         leaf(x+.06,hh,z+.039,a,.042,.014,0xc19253,0xe0b973,.01);
       }
     }
   }
   scene(true);this.farCount=pos.length/3;
   if(!low)scene(false);
   this.nearCount=pos.length/3-this.farCount;
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.computeVertexNormals();g.computeBoundingSphere();
   this.mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}));
   this.mesh.name='Metro | east garden entry layered planting';
   this.mesh.receiveShadow=true;this.mesh.matrixAutoUpdate=false;
   this.update(new T.Vector3(site.x,site.y,site.z));
 }
 update(camera:T.Vector3){
   const d=Math.hypot(camera.x-this.site.x,camera.y-this.site.y,camera.z-this.site.z);
   this.mesh.visible=d<181;
   if(this.mesh.visible){
     const high=!this.low&&d<33;
     const start=high?this.farCount:0,count=high?this.nearCount:this.farCount;
     if(this.mesh.geometry.drawRange.start!==start||this.mesh.geometry.drawRange.count!==count)
       this.mesh.geometry.setDrawRange(start,count);
   }
 }
 dispose(){
   this.mesh.removeFromParent();
   this.mesh.geometry.dispose();this.mesh.material.dispose();
 }
}
