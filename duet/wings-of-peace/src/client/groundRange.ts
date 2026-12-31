import {settings} from './settings';
import * as T from 'three';
import {buildDistrict} from './districtScene';
import {createModel,disposeModel} from './render/models';
import {placeLinks,trackPathOf} from './render/models_tank';
import {animateAir} from './render/airanim';
import {finishTrainerTracks} from './render/trainerTrackArt';
import {slateRoofRoll} from './render/slateRoofRoll';
import {GroundState,type Ride,type Vehicle,toWorld} from './groundState';
import type {WalkGuide} from './groundGuide';
import {airGates,courseZones,surveyPosts,type CourseZone,type FieldSurvey} from './groundCourse';

const staticMat=(color:number)=>new T.MeshStandardMaterial({color,roughness:.86});
/** One draw call per batched material, not one per concrete joint or roof louvre. */
class Blocks{
  private parts:{matrix:T.Matrix4;color:number}[]=[];
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0,pitch=0,roll=0){
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).scale(new T.Vector3(w,h,d));
    this.parts.push({matrix:matrix.setPosition(x,y,z),color});
  }
  build(parent:T.Object3D){
    const all=new T.InstancedMesh(new T.BoxGeometry(),staticMat(0xffffff),this.parts.length);
    const col=new T.Color();
    this.parts.forEach((p,i)=>{all.setMatrixAt(i,p.matrix);all.setColorAt(i,col.setHex(p.color));});
    parent.add(all);
    return all;
  }
}
function pavement(seed:number,kind:'grass'|'concrete'|'asphalt'){
  // Deterministic, locally drawn surfacing. The three maps are shared by every slab.
  const n=512,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d')!;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const base=kind==='grass'?[117,129,94]:kind==='asphalt'?[91,99,102]:[163,164,156];
  const data=ctx.createImageData(n,n);
  for(let i=0;i<data.data.length;i+=4){
    const grain=(rand()-.5)*(kind==='grass'?48:26);
    for(let j=0;j<3;j++)data.data[i+j]=base[j]+grain;
    data.data[i+3]=255;
  }
  ctx.putImageData(data,0,0);
  for(let i=0;i<340;i++){
    const x=rand()*n,y=rand()*n;
    ctx.fillStyle=i%2?'rgba(35,28,24,.063)':'rgba(244,233,197,.036)';
    ctx.beginPath();ctx.ellipse(x,y,1+rand()*6,4+rand()*17,rand()*Math.PI,0,Math.PI*2);ctx.fill();
  }
  if(kind!=='grass'){
    ctx.strokeStyle='rgba(24,29,29,.55)';ctx.lineWidth=1.3;
    for(const u of [0,256]){
      ctx.beginPath();ctx.moveTo(u,0);ctx.lineTo(u,n);
      ctx.moveTo(0,u);ctx.lineTo(n,u);ctx.stroke();
    }
    for(let i=0;i<14;i++){
      let x=rand()*n,y=i%2?0:256;
      ctx.strokeStyle='rgba(24,25,25,.27)';ctx.lineWidth=.68;ctx.beginPath();ctx.moveTo(x,y);
      for(let k=0;k<8;k++){x+=(rand()-.5)*7;y+=1+rand()*7;ctx.lineTo(x,y);}ctx.stroke();
    }
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}
function flat(w:number,d:number,x:number,y:number,z:number,mat:T.Material){
  const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),mat);m.position.set(x,y,z);return m;
}
function stencil(text:string,w:number,d:number,x:number,z:number){
  const n=document.createElement('canvas');n.width=512;n.height=128;
  const c=n.getContext('2d')!;
  c.fillStyle='#fdf3d6';c.textAlign='center';c.textBaseline='middle';c.font='bold 91px sans-serif';
  c.fillText(text,256,66,495);
  const tex=new T.CanvasTexture(n);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const m=flat(w,d,x,.022,z,new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  m.rotation.y=Math.PI;return m;
}
function softShade(){
  const n=document.createElement('canvas');n.width=n.height=96;
  const c=n.getContext('2d')!,gradient=c.createRadialGradient(48,48,1,48,48,48);
  gradient.addColorStop(0,'rgba(10,17,18,.88)');gradient.addColorStop(.58,'rgba(10,17,18,.64)');
  gradient.addColorStop(1,'rgba(10,17,18,0)');c.fillStyle=gradient;c.fillRect(0,0,96,96);
  return new T.CanvasTexture(n);
}
function buildApron(scene:T.Object3D){
  const slab=(kind:'grass'|'concrete'|'asphalt',w:number,d:number,x:number,y:number,z:number,tile:number)=>{
    const map=pavement(108,kind);
    map.repeat.set(w/tile,d/tile);
    scene.add(flat(w,d,x,y,z,new T.MeshStandardMaterial({map,roughness:.96})));
  };
  slab('grass',1540,1540,0,-.067,0,34);
  slab('asphalt',28,684,-7.25,-.033,0,16);
  slab('asphalt',8,540,3.6,-.021,0,11);
  slab('concrete',56,38,0,0,0,10);
  const paint=new Blocks(),stone=0xe6e1cd,amber=0xefba4f,tar=0x444b4b;
  const line=(x:number,z:number,w:number,d:number,col=stone,a=0)=>paint.box(x,col===tar?.006:col===amber?.009:col===stone?.013:.015,z,w,.006,d,col,a);
  // Recessed apron slot drains and short pedestrian crossing to two service lanes.
  for(const x of [-1.30,1.30]){
    line(x,0,.078,37,amber);
    for(let z=-17;z<=17;z+=2.5){
      line(x*1.15,z,.147,1.48,tar);
      for(let i=0;i<8;i++)line(x*1.15,z-.64+i*.18,.17,.046,0x8b938f);
    }
  }
  for(const z of [-15,-10,-5,0,5,10,15]){
    line(.245,z,.093,.72,stone,-.74);line(-.245,z,.093,.72,stone,.74);
  }
  for(const z of [-17.9,17.9]){
    line(0,z,54,.11,amber);
    for(let i=0;i<15;i++)line(-18+i*2.5,z-.42,.96,.15,amber,.48);
  }
  for(const [x,w,z,d] of [[3.6,4.2,.25,9.1],[-7.25,11.25,-1.4,14.7]]){
    for(const side of [-1,1]){
      line(x+side*w/2,z,.09,d,stone);
      for(const end of [-1,1])line(x+side*(w/2-.59),z+end*d/2,1.2,.108);
    }
    for(let i=0;i<5;i++)line(x-.76+i*.38,z+d/2+.55,.15,.52,amber,.38);
  }
  // Permanent parking labels describe staging, not the timed A/B destinations.
  const parkedService=stencil('01  SERVICE',4.1,1.09,3.75,-5.9);
  const parkedTrainer=stencil('02  TRAINER',6.5,1.43,-7.25,-10.25);
  parkedService.name='service staging 01';parkedTrainer.name='trainer staging 02';
  scene.add(parkedService,parkedTrainer);
  for(const [x,z,w,d,accent] of [[3.75,-5.9,4.3,1.19,amber],[-7.25,-10.25,6.7,1.53,stone]]){
    line(x,z,w,d,0x3e5556);
    line(x-w*.5+.11,z,.12,d,accent);
  }
  // Paint stays on the concrete between the parked vehicles and the outbound
  // lanes. The darker keyline keeps both signs legible against pale concrete.
  for(const [x,z,col] of [[3.60,11.3,amber],[-7.25,13.7,stone]]){
    const key=(dx:number,dz:number,w:number,d:number,turn=0)=>paint.box(dx,.004,dz,w,.003,d,0x596565,turn);
    key(x,z,.36,2.23);line(x,z,.158,2.11,col);
    for(const side of [-1,1]){
      key(x+side*.29,z+.69,.29,.90,-side*.71);
      line(x+side*.29,z+.69,.123,.89,col,-side*.71);
    }
  }
  for(const s of [-1,1]){
    line(-7.25+s*12.4,0,.17,674);
    line(3.6+s*3.66,0,.095,538,amber);
    for(let i=0;i<42;i++){
      const z=s*(21+i*7.55);
      line(-7.25,z,.24,3.72);
      if(i<32)line(3.6,z,.089,2.16,amber);
      if(i%3===0)for(const dx of [-12,12]){
        paint.box(-7.25+dx,.032,z,.39,.08,.39,tar);
        paint.box(-7.25+dx,.09,z,.22,.044,.22,0xddca8b);
      }
    }
    for(let i=0;i<8;i++)line(-17.4+i*2.9,329*s,1.02,9.2,stone);
    for(const dx of [-5.5,5.5])line(-7.25+dx,285*s,.87,12,stone);
  }
  paint.build(scene);
  // Keep tall silhouettes beyond the navigable rim. They never intersect a drive.
  const suburb=new Blocks();
  for(let i=0;i<22;i++){
    const yaw=Math.PI*2*i/22+.07,rad=442+i%3*11;
    const x=Math.sin(yaw)*rad,z=Math.cos(yaw)*rad,w=40+i%4*6,h=8+i%5*1.8;
    const wall=i%2?0xafb4ac:0x8e9b9b;
    const part=(lx:number,y:number,lz:number,b:number,t:number,d:number,c:number,rx=0)=>{
      const p=toWorld({x,z,yaw},lx,lz);suburb.box(p.x,y,p.z,b,t,d,c,yaw,0,rx);
    };
    part(0,h/2,0,w,h,33,wall);part(0,h*.38,-16.58,w*.73,h*.76,.35,0x465968);
    for(const side of [-1,1])part(side*w*.25,h+1.25,0,w*.54,.48,35,0x586b73,-side*.11);
    for(let k=-3;k<=3;k++)part(w*k/9,h*.39,-16.83,.19,h*.76,.13,wall);
    part(0,h*.78,-16.93,w*.75,.57,.25,0xed9954);
    if(i%4===1){
      part(w*.69,11,-8,7,22,7,0xc1bdaf);part(w*.69,23,-8,12,4,11,0x506776);
      part(w*.69,25.45,-8,14,.99,13,wall);part(w*.69,29,-8,.33,7,.33,0x865645);
    }
  }
  suburb.build(scene);
  // Two continuous lines of folded ridges rather than repeated round hills.
  // The skirt closes under the ground; repeating harmonics close the 0/360 seam.
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const m=new T.Matrix4(),color=new T.Color(),n=480;
  for(let layer=0;layer<2;layer++){
    const base=positions.length/3;
    for(let j=0;j<5;j++)for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,t=j/4,b=a+.42*layer+.039*Math.sin(a*9+t*2)*(1-t);
      const d=484+layer*133+t*82+15*Math.sin(7*b)+7*Math.cos(16*b);
      const peak=61+layer*52+22*Math.sin(5*b)+17*Math.cos(9*b)+11*Math.sin(25*b)+6*Math.sin(43*b)+3*Math.cos(112*b);
      const y=-9+t*(peak+9),shade=.73+.1*Math.sin(47*b-4*t)+.085*Math.sin(b*13)+.11*t;
      positions.push(d*Math.sin(a),y,d*Math.cos(a));
      color.setHex(layer?0x7c8e97:0x5d756c).multiplyScalar(shade);
      colors.push(color.r,color.g,color.b);
      if(j===0)continue;
      const k=base+(j-1)*n+i,next=base+(j-1)*n+(i+1)%n;
      indices.push(k,k+n,next,next,k+n,next+n);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));
  const grove=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),staticMat(0x536753),534);
  for(let i=0;i<grove.count;i++){
    const a=2.39996*i,d=402+4*(i%6),h=3+(i*13%71)*.092;
    m.makeRotationY(a).scale(new T.Vector3(2.7+i%4,h,4.2));
    grove.setMatrixAt(i,m.setPosition(d*Math.sin(a),h*.39,d*Math.cos(a)));
    grove.setColorAt(i,color.setScalar(.66+.07*(i%8)));
  }
  scene.add(grove);
}
// The training hull uses a high-visibility observer pod in place of the entire turret.
export function observationPod(parent:T.Object3D){
  const pod=new T.Group(),p=new Blocks();
  p.box(0,1.73,.12,2.48,.27,3.18,0x374549);
  p.box(0,1.95,.12,2.32,.39,2.87,0xb49656);
  p.box(0,2.36,.12,2.03,.57,2.62,0x294455);
  p.box(0,2.68,.12,2.24,.15,2.9,0xd0c4a3);
  p.box(0,2.79,-.48,1.89,.1,1.22,0x374449);
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++)p.box(s*1.041,2.35,.12+i*.63,.061,.58,.055,0xcbbaa0);
    p.box(s*.58,2.35,1.448,.06,.61,.08,0x464743);
    p.box(s*.71,2.34,-1.206,.06,.63,.08,0x424743);
    p.box(s*.99,2.74,1.26,.14,.09,.22,0xffba4d);
    p.box(s*.68,1.96,-1.34,.67,.09,.07,0xffc867);
    p.box(s*1.15,1.94,.12,.09,.12,2.86,0xe9d798);
    for(let k=0;k<4;k++)p.box(s*1.58,1.66,-.67+.43*k,.73,.064,.26,0x6e6752);
  }
  // Glazing and painted seals on the civilian observation cabin. All
  // inserts stay inside the existing roof, rail and ladder envelope.
  for(const side of [-1,1]){
    for(let row=0;row<4;row++){
      const z=.12+(row-1.5)*.63;
      p.box(side*1.020,2.359,z,.010,.462,.546,0x1d313b);
      p.box(side*1.027,2.375,z,.007,.404,.489,row%2?0x4c7180:0x587b88);
      p.box(side*1.032,2.530,z,.006,.051,.476,0x698d98);
      p.box(side*1.032,2.197,z,.006,.030,.479,0x365969);
    }
    p.box(side*1.165,1.975,-.727,.020,.174,.352,0x3d4e4c);
    p.box(side*1.178,1.975,-.727,.010,.129,.301,0xaca17d);
    p.box(side*1.183,1.981,-.632,.010,.031,.094,0x43514c);
  }
  for(const side of [-1,1]){
    p.box(side*.289,2.355,1.434,.523,.480,.011,0x1f333b);
    p.box(side*.289,2.370,1.441,.475,.420,.008,0x517789);
    p.box(side*.289,2.530,1.446,.460,.048,.007,0x709aa4);
  }
  p.box(0,2.356,1.445,.053,.470,.011,0xb4ac92);
  // Survey cabin: roof fan frame, safety rail, rear blind, service ladder.
  for(let k=-5;k<=5;k++)p.box(k*.148,2.843,-.49,.048,.022,.86,0x7e867a);
  for(const s of [-1,1]){
    p.box(s*1.16,2.05,.07,.054,.055,2.94,0xe6a845);
    p.box(s*.87,2.28,-1.408,.16,.12,.047,0xded7ba);
    p.box(s*.87,2.34,-1.446,.077,.036,.085,0xff9b3c);
    p.box(s*.98,2.94,-.48,.039,.036,1.39,0x333e45);
    for(const z of [-1.1,-.44,.15])p.box(s*.98,2.835,z,.036,.21,.035,0x4c5b5d);
    for(let j=0;j<5;j++)p.box(s*(.43+j*.14),1.86,-1.344,.082,.159,.038,j%2?0x474b46:0xf3cf69,0,0,-.39);
  }
  for(const x of [-.23,.23])p.box(x,2.17,-1.421,.049,1.35,.05,0x596365);
  for(let j=0;j<6;j++)p.box(0,1.69+j*.194,-1.441,.48,.032,.062,0xbac0b3);
  p.build(pod);parent.add(pod);return pod;
}

function guideChevrons(){
  const g=new T.BufferGeometry();
  // A flat double-sided tick, +Z forward; no collider and one draw call.
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,.31, -.28,0,.04, -.28,0,-.12, 0,0,.139, .28,0,-.12, .28,0,.04],3));
  g.setIndex([0,1,3,1,2,3,0,3,5,3,4,5]);
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xffc052,side:T.DoubleSide,transparent:true,
    opacity:.92,depthWrite:false,toneMapped:false}),26);
  m.count=0;m.visible=false;m.frustumCulled=false;
  m.name='course chevrons';return m;
}

function coursePaint(z:Readonly<CourseZone>){
  const root=new T.Group(),marker=new Blocks(),{x,w,d,color,letter}=z;
  const lo=z.z-d/2,hi=z.z+d/2,corners=[x-w/2,x+w/2];
  const strip=z.ride==='jet',width=strip?.31:.17;
  // Short bright paint strips sit above existing asphalt. No meshes move or collide.
  for(const edge of corners)for(let s=lo+1;s<hi;s+=strip?3.2:1.3)
    marker.box(edge,.032,s,width,.012,Math.min(hi-s,strip?1.60:.66),color);
  for(const t of [lo,hi]){
    marker.box(x,.034,t,w,.014,strip?.38:.22,color);
    for(let i=-2;i<=2;i++)
      marker.box(x+i*w*.14,.033,t+Math.sign(z.z-t)*(strip?1.7:.84),strip?.85:.49,.013,strip?2.2:1.07,color);
  }
  marker.build(root);
  const size=strip?5.4:2.9;
  root.add(stencil(letter,size,size*.33,x,lo+(strip?5.4:3.75)));
  root.add(stencil(letter,size,size*.33,x,hi-(strip?5.4:3.75)));
  root.name='inspection apron '+letter;
  root.visible=false;return root;
}

export class GroundRange{
  readonly scene=new T.Scene();
  readonly tank=createModel('m1a2','factory',false,false);
  readonly jet=createModel('kestrel',settings.skins.kestrel,false,false);
  private readonly pod:T.Group;
  private readonly trackFinish:T.BufferGeometry|undefined;
  private readonly world=new T.Group();
  private readonly guide=guideChevrons();
  private readonly guideMatrix=new T.Matrix4();
  private airRings:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]|null=null;
  private surveySigns:T.Group[]|null=null;
  private surveyOpen=false;
  private coursePaints:Record<Ride,T.Group>|null=null;
  private readonly shade=softShade();
  private readonly marks:Record<Ride,T.Mesh[]>={tank:[],jet:[]};
  private readonly shadows=['person','tank','jet'].map((_,i)=>flat([1.7,5.6,12][i],[1.7,9.65,15.8][i],0,.034,0,
    new T.MeshBasicMaterial({map:this.shade,transparent:true,depthWrite:false})));
  private readonly clock={t:0};
  private district:ReturnType<typeof buildDistrict>|null=null;
  private disposed=false;
  constructor(){
    this.scene.background=new T.Color(0xafcdda);
    this.scene.fog=new T.FogExp2(0xc2d5dc,.00172);
    const glow=new T.HemisphereLight(0xeff7ff,0xb4a17d,1.95);
    const sun=new T.DirectionalLight(0xffe1b1,2.22);sun.position.set(8,12,-7);
    // A camera-centred daytime gradient. No remote panorama or texture fetch.
    const sky=new T.SphereGeometry(965,40,30),tint=[],pos=sky.attributes.position;
    const horizon=new T.Color(0xc2d5dc),zenith=new T.Color(0x417bb4),c=new T.Color();
    for(let i=0;i<pos.count;i++){
      c.copy(horizon).lerp(zenith,Math.sqrt(Math.max(0,pos.getY(i)/965)));
      tint.push(c.r,c.g,c.b);
    }
    sky.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    const dome=new T.Mesh(sky,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,fog:false}));
    dome.frustumCulled=false;
    dome.renderOrder=-100;
    dome.onBeforeRender=(_r,_s,cam)=>{dome.matrixWorld.setPosition(cam.position);};
    this.world.add(dome);
    this.tank.turret?.removeFromParent();
    this.trackFinish=finishTrainerTracks(this.tank);
    this.pod=observationPod(this.tank.root);
    const roll=slateRoofRoll();this.pod.add(roll);this.tank.lod.push(roll);
    if(this.jet.stores)this.jet.stores.visible=false;
    this.jet.anim.canT=1;
    this.scene.add(glow,sun,this.world,this.tank.root,this.jet.root);
    this.world.add(...this.shadows,this.guide);
    buildApron(this.world);
    for(const kind of ['tank','jet'] as const)for(const side of [-1,1]){
      const mat=new T.MeshBasicMaterial({color:kind==='tank'?0xffc052:0x7df4da,transparent:true,opacity:.9,side:T.DoubleSide});
      const band=new T.Mesh(new T.RingGeometry(.61,.68,42).rotateX(-Math.PI/2),mat);
      band.userData.side=side;this.marks[kind].push(band);this.world.add(band);
    }
  }
  showGuide(route?:WalkGuide){
    const m=this.guide;
    m.visible=false;m.count=0;
    if(!route||route.length<.75)return;
    const p=route.points,spacing=1.08,maxRange=26;
    let fromGate=route.length;
    m.material.color.setHex(route.gate.kind==='tank'?0xffc052:0x7df4da);
    for(let i=1;i<p.length&&m.count<26;i++){
      const a=p[i-1],b=p[i],vx=b.x-a.x,vz=b.z-a.z;
      const d=Math.hypot(vx,vz),offset=route.length-fromGate;
      if(d<1e-5)continue;
      // Anchor the spacing to the destination, so dots do not move with the walker.
      const first=fromGate%spacing;
      for(let t=first;t<d-.22&&t+offset<maxRange;t+=spacing){
        if(t+offset<.60||t<.10||fromGate-t<.65)continue;
        const x=a.x+vx*t/d,z=a.z+vz*t/d;
        this.guideMatrix.makeRotationY(Math.atan2(vx,vz)).setPosition(x,this.floor(x,z)+.049,z);
        m.setMatrixAt(m.count++,this.guideMatrix);
      }
      fromGate-=d;
    }
    m.instanceMatrix.needsUpdate=true;m.visible=m.count>0;
  }
  showCourse(kind?:Ride){
    if(kind&&!this.coursePaints){
      this.coursePaints={tank:coursePaint(courseZones.tank),jet:coursePaint(courseZones.jet)};
      this.world.add(this.coursePaints.tank,this.coursePaints.jet);
    }
    if(this.coursePaints)for(const ride of ['tank','jet'] as const)this.coursePaints[ride].visible=ride===kind;
  }
  showAirCourse(index?:number){
    if(index!==undefined&&!this.airRings){
      const rim=new T.RingGeometry(.88,1,64);
      this.airRings=airGates.map((g,i)=>{
        const m=new T.Mesh(rim,new T.MeshBasicMaterial({
          side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,forceSinglePass:true
        }));
        m.position.set(g.x,g.y+1.9,g.z);
        m.scale.set(g.halfX/.88,g.halfY/.88,1);
        m.name='solo sky ring '+(i+1);
        this.world.add(m);return m;
      });
    }
    this.airRings?.forEach((m,i)=>{
      m.visible=index!==undefined&&(i===index||i===index+1);
      m.material.color.setHex(i===index?0xf8a82f:0x237a90);
      m.material.opacity=i===index?.96:.38;
    });
  }
  showSurvey(survey?:FieldSurvey,state?:GroundState){
    this.surveyOpen=!!survey;
    if(survey&&!this.surveySigns)this.surveySigns=surveyPosts.map(({x,z,id})=>{
      const sign=new T.Group(),details=new Blocks();
      const floor=this.floor(x,z);
      // Keep the center clear for the walker. The dark frame catches sight lines.
      details.box(x,floor+.08,z+.96,.72,.16,.39,0x34464c);
      for(const side of [-1,1])details.box(x+side*.23,floor+.57,z+.96,.073,1.14,.074,0x465962);
      details.box(x,floor+1.15,z+.96,.76,.48,.115,0x1d424b);
      for(const side of [-1,1])details.box(x+side*.355,floor+1.15,z+.96,.057,.48,.13,0xeeb67a);
      for(const side of [-1,1])details.box(x+side*.67,floor+.023,z,.095,.016,1.22,0xffcb92);
      details.build(sign);
      // Two small vertical plates so the letter remains readable from either side.
      for(const side of [-1,1]){
        const letter=stencil(id,1.16,.34,0,0);
        letter.rotation.set(Math.PI/2,side<0?Math.PI:0,0,'YXZ');
        letter.position.set(x,floor+1.15,z+.96+side*.067);
        sign.add(letter);
      }
      sign.name='field survey post '+id;
      this.world.add(sign);return sign;
    });
    const nearest=survey&&state?survey.guide(state):null;
    const ready=nearest&&state&&survey?.canLog(state,nearest.distance);
    this.surveySigns?.forEach((sign,index)=>{
      sign.visible=!!survey;
      if(!survey)return;
      const {id}=surveyPosts[index];
      const signal=survey.logged.has(id)?'logged':nearest?.id!==id?'plain':ready?'ready':'next';
      if(sign.userData.surveySignal===signal)return;
      sign.userData.surveySignal=signal;
      // Repaint the same two plates on a state transition. No added draw calls or lights.
      for(const child of sign.children.slice(-2)){
        const texture=(child as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>).material.map!;
        const canvas=texture.image as HTMLCanvasElement,ctx=canvas.getContext('2d')!;
        ctx.clearRect(0,0,512,128);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 91px sans-serif';
        ctx.fillStyle=signal==='logged'?'#8be1c1':signal==='ready'?'#fff594':signal==='next'?'#ffcd83':'#fdf3d6';
        ctx.fillText(signal==='logged'?id+' ✓':signal==='ready'?'['+id+']':signal==='next'?id+' ◆':id,256,66,495);
        texture.needsUpdate=true;
      }
    });
  }
  /** Match the apron, service lane, runway and grass levels under the boots. */
  floor(x:number,z:number){
    if(Math.abs(x)<=28&&Math.abs(z)<=19)return 0;
    if(Math.abs(x-3.6)<=4&&Math.abs(z)<=270)return -.021;
    if(Math.abs(x+7.25)<=14&&Math.abs(z)<=342)return -.033;
    return -.067;
  }
  private move(v:Vehicle,dt:number){
    const {x,y,z,yaw,lift,turn,speed,kind}=v,jet=kind==='jet';
    const model=jet?this.jet:this.tank;
    const floor=this.floor(x,z);
    model.root.position.set(x,jet?y+1.9+floor*Math.max(0,1-y):floor+.024,z);
    model.root.rotation.set(jet?-lift*.013:0,yaw,jet?Math.min(1,y/6)*turn*.38:0,'YXZ');
    const shadow=this.shadows[jet?2:1];
    shadow.position.set(x-y*.18,.035+floor,z+.12*y);shadow.rotation.y=yaw;
    shadow.material.opacity=.76/(1+y*.09);shadow.scale.setScalar(1+y*.015);
    if(jet){
      // The little airfield is short; keep the training wheels down throughout.
      animateAir(model,{cp:lift*.07,cr:turn*.86,cy:turn*.5,thr:speed/49,ab:false,
        gear:true,ground:y===0,speed,stall:12,t:this.clock.t,haze:false},dt);
    }else if(speed||turn){
      for(const [i,mat] of model.belts.entries())if(mat.map){
        mat.map.offset.x=(mat.map.offset.x+(speed-turn*(i?1.4:-1.4))*dt/.64)%1;
      }
      for(const link of model.links){
        const path=trackPathOf(link.key);
        if(path){link.off=(link.off+(speed-turn*(link.side?1.4:-1.4))*dt)%path.len;placeLinks(link.mesh,path,link.off);}
      }
      for(const wheel of model.wheels)if(wheel)wheel.rotation.x+=(speed-turn*(wheel.userData.side>0?1.4:-1.4))*dt/(wheel.userData.r??.45);
    }
  }
  update(s:GroundState,dt:number){
    this.clock.t+=dt;
    if(s.district&&!this.district){this.district=buildDistrict();this.world.add(this.district.root);}
    if(this.district){this.district.root.visible=!!s.district;if(s.district)this.district.sync(s.district);}
    const avatar=s.avatar;
    const shade=this.shadows[0];shade.position.set(avatar.x,.036+this.floor(avatar.x,avatar.z),avatar.z);shade.visible=avatar.visible;shade.material.opacity=.72*(1-s.boarding);
    for(const kind of ['tank','jet'] as const){
      const v=s.rides[kind];this.move(v,dt);
      const focus=s.active?s.rides[s.active]:s.foot;
      const distance=Math.hypot(v.x-focus.x,v.z-focus.z,v.y-(s.active?s.rides[s.active].y:0));
      const model=this[kind];
      model.root.visible=(!s.choosing||distance>6)&&!(s.district&&kind==='jet');
      this.shadows[kind==='jet'?2:1].visible=model.root.visible;
      const near=distance<72;
      for(const part of model.lod)part.visible=near;
      for(const part of model.lodFar)part.visible=!near;
      for(const ring of this.marks[kind]){
        const gate=kind==='tank'?toWorld(v,2.75*ring.userData.side,.12):toWorld(v,2.5*ring.userData.side,3.26);
        ring.position.set(gate.x,.039+this.floor(gate.x,gate.z),gate.z);
        ring.visible=!(s.district&&kind==='jet')&&!this.surveyOpen&&!s.choosing&&!s.active&&!s.transfer&&s.canStand(gate);
        ring.scale.setScalar(1+.045*Math.sin(this.clock.t*3.4));
      }
    }
    if(this.jet.pilotHead)this.jet.pilotHead.visible=s.active==='jet';
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    const mats=new Set<T.Material>(),geos=new Set<T.BufferGeometry>(),maps=new Set<T.Texture>();
    this.pod.removeFromParent();
    for(const parent of [this.world,this.pod]){
      parent.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose();
        if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){
          mats.add(m);if(m.map)maps.add(m.map);
        }}
      });
    }
    for(const m of mats)m.dispose();
    for(const g of geos)g.dispose();
    for(const tex of maps)tex.dispose();
    for(const model of [this.tank,this.jet]){
      model.root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});
      disposeModel(model);
    }
    this.trackFinish?.dispose();
    this.scene.clear();
  }
}
