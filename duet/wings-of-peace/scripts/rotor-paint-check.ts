// node --import tsx scripts/rotor-paint-check.ts [optional comparison.jpg]
// Exercises the same createModel + animateAir path as solo practice. CPU
// projections compare the actual near meshes, not the source textures.
import {strict as check} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {studyJets,studyInfo} from '../src/client/render/airStudyMesh';
import {OrthoStudy} from '../src/client/render/ortho';
import {createModel,disposeModel,type VModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const pose={cp:0,cy:0,cr:0,thr:0,ab:false,gear:false,ground:false,speed:200,stall:55,t:0,haze:true};
const tau=Math.PI*2;
function advance(m:VModel,frames:number,hz:number,thr:number,cp=0,cy=0){
  for(let i=0;i<frames;i++)animateAir(m,{...pose,t:i/hz,thr,cp,cy},1/hz);
}
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const ids=studyJets;
const cards=new Set<string>(),vectoring:string[]=[];
let ordinary=0,rotors=0,mirrors=0,seen=0,least=Infinity;
function capture(m:VModel,id:string,W=432,H=150){
  const c=createCanvas(W,H);
  const L=Number(m.root.userData.air.L);
  const front=id==='horizon'||id==='heron';
  const az=front?Math.PI*.5:-Math.PI*.5;
  // Include the four separate apertures and the outermost pair.
  const fans=(id==="t4_museum"?m.flames:m.fans).map(f=>f.getWorldPosition(new T.Vector3()));
  const width=2*Math.max(...fans.map(f=>Math.abs(f.x)+.8));
  const scale=Math.min(W/width,H/1.68);
  const cy=.5+scale*fans[0].y/H;
  new OrthoStudy(m.root,L,true).draw(c,{az,elev:0,fast:true,
    frame:[.5-scale*L/(2*W),.5+scale*L/(2*W),cy]});
  return {c,scale,cy,fans,data:c.getContext('2d').getImageData(0,0,W,H).data};
}
for(const id of ids){
  const m=createModel(id,'factory',true,false), d=studyInfo(id)!;
  const inspect=createModel(id,'factory',false,false);
  const vector=!!d.tvc;
  if(vector)vectoring.push(id);else ordinary++;
  const size=m.flames.length;
  check.equal(size,m.hazes.length,id+' shimmer mismatch');
  // stealth slot exhausts (F-117, YF-23) hide the engine faces like the B-2/B-21
  if(id==='b2'||id==='b21'||id==='f117'||id==='yf23')check.equal(m.fans.length,0,id+' preserve closed silhouette');
  // vectored-lift jets with no aft nozzle (AV-8B, Yak-38) have neither a plume nor a face card
  else if(size===0&&!['horizon','heron'].includes(id))check.equal(m.fans.length,0,id+' no aft nozzle');
  else{
    check.equal(m.fans.length,['horizon','heron'].includes(id)?4:size,id+' missing artwork');
    check(m.fans.length>0);
    if(id!=='heron'){
      rotors+=m.fans.length;
      for(const [i,f] of m.fans.entries()){
        cards.add(f.name);
        check(f instanceof T.Mesh&&f.geometry.index!.count/3<=32);
        const other=inspect.fans[i] as T.Mesh;
        check.equal(f.geometry,other.geometry,id+' duplicate geometry');
        check.equal(f.material.map,other.material.map,id+' duplicate ink');
        if(id!=='horizon')check.notEqual(f.material,other.material,id+' shared glow');
      }
    }
    const before=inspect.fans.map(q=>q.rotation.z);
    advance(m,180,60,0);
    const one=()=>m.fans[0].rotation.z;
    const start=one();advance(m,1,60,0);
    const idle=delta(one(),start);check(idle>0);
    const edge=one();advance(m,1,60,1);
    const first=delta(one(),edge);
    advance(m,90,60,1);
    const next=one();advance(m,1,60,1);
    const fast=delta(one(),next);
    check(first>idle&&fast>first&&fast>idle*5,id+' throttle ramp');
    const released=one();advance(m,1,60,0);
    check(delta(one(),released)>first,id+' should coast');
    check.deepEqual(inspect.fans.map(q=>q.rotation.z),before,id+' gallery moved with practice');
    advance(m,130,60,.64);m.root.updateMatrixWorld(true);
    // Compare two otherwise stationary projected frames after the controls
    // settle. Count only the square surrounding each visible aperture.
    const a=capture(m,id);
    advance(m,1,30,.64);
    const b=capture(m,id),W=a.c.width,H=a.c.height;
    for(const v of a.fans){
      const x=Math.round(W*.5+a.scale*(id==='horizon'||id==='heron'?v.x:-v.x));
      const y=Math.round(H*a.cy-a.scale*v.y);
      const range=Math.floor(a.scale*(id==='heron'?.85:.325));
      let changed=0;
      for(let u=Math.max(0,x-range);u<Math.min(W,x+range);u++)for(let j=Math.max(0,y-range);j<Math.min(H,y+range);j++){
        const i=4*(j*W+u);
        if(Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2])>15)changed++;
      }
      check(changed>=20,id+' fan occluded or stationary: '+changed);
      least=Math.min(least,changed);seen++;
    }
    const farVisible=new Set<T.Object3D>();
    m.lod.forEach(q=>q.visible=false);m.lodFar.forEach(q=>q.visible=true);
    m.root.traverseVisible(q=>farVisible.add(q));
    check(m.fans.every(f=>!farVisible.has(f)),id+' close detail leaked into distance');
    m.lod.forEach(q=>q.visible=true);m.lodFar.forEach(q=>q.visible=false);
  }
  if(['t4','b1a','b1b','swan','tu22m','h6k','h6n'].includes(id)){
    const x=m.flames.map(q=>q.position.x).sort((a,b)=>a-b);
    check.equal(x.length,['tu22m','h6k','h6n'].includes(id)?2:4,id+' outlet count');
    check(x.every((v,i)=>v!==0&&v===-x[x.length-i-1]));
    check.equal(x.length,new Set(x).size,id+' overlapping outlets');mirrors++;
  }
  for(const dir of [1,-1]){
    advance(m,45,60,.93,dir,-dir);
    if(!vector)check.equal(m.anim.vec2d,0,id+' fictitious deflection');
    for(const f of m.flames){
      if(!vector){
        check(f.rotation.x===0&&f.rotation.y===0,id);
        check(!f.userData.paintAnchor,id);
      }else{
        check(f.rotation.x*dir<-.25,id+' visual tilt');
        if(id==='f22')check.equal(f.rotation.y,0,id);
        else check(f.rotation.y*dir<-.14,id+' yaw');
      }
    }
    for(const {kind,o} of m.noz){
      if(kind==='cd')check.equal(o.rotation.x*o.rotation.x+o.rotation.y*o.rotation.y,0,id);
      if(kind==='tvc')check(o.quaternion.angleTo(m.flames[0].quaternion)<1e-6,id+' disconnected');
    }
  }
  animateAir(m,{...pose,ground:true,speed:0,cp:1,cy:1},1/60);
  check(m.flames.every(f=>!f.rotation.x&&!f.rotation.y),id+' tilt persisted at rest');
  disposeModel(m);disposeModel(inspect);
}
check.deepEqual([...vectoring].sort(),['f22','su35','su57']);
const museum=createModel('t4_museum','factory',false,false);
check.equal(museum.fans.length,0,'dust covers in display pose');
disposeModel(museum);
for(const id of ['f22','f14d','su35','heron','horizon','t4','j15','b1b']){
  const phases=[30,60,120].map(hz=>{
    const m=createModel(id,'factory',true,false);
    for(const power of [0,.7,1,.48,0])advance(m,hz/2,hz,power);
    const z=m.fans[0].rotation.z;
    animateAir(m,{...pose,thr:1},.7);
    check(delta(m.fans[0].rotation.z,z)>0&&delta(m.fans[0].rotation.z,z)<tau*.45/(m.fans[0].userData.strokes??6));
    disposeModel(m);return z;
  });
  for(const x of phases)check(Math.abs(delta(x,phases[0]))<1e-9,id+' frame-rate dependence');
}
console.log({airframes:ids.length,ordinary,vectoring,rotors,styles:cards.size,mirrors,seen,least,Hz:[30,60,120]});
if(process.argv[2]){
  const W=720,H=250,card=createCanvas(1520,1390),p=card.getContext('2d');
  p.fillStyle='#0c1722';p.fillRect(0,0,card.width,card.height);
  p.fillStyle='#80d7ce';p.font='bold 20px sans-serif';p.fillText('STEEL HORIZON    /    ENGINE ART',30,39);
  p.fillStyle='#f4faff';p.font='bold 40px sans-serif';p.fillText('Close-up  ·  Moving highlights and revised silhouettes',30,96);
  const list=[['t4','Sukhoi T-4 · active'],['t4_museum','Sukhoi T-4 · museum covers'],['tu22m','Tu-22M · two separate outlets'],['b1b','B-1B · paired outlets'],['f14d','F-14D · fixed axis'],['su35','Su-35 · articulated pair'],['f22','F-22 · rectangular shutters'],['horizon','Horizon H-3 · front of nacelles']];
  for(const [i,[id,caption]] of list.entries()){
    const m=createModel(id,'factory',true,false);
    const c=capture(m,id,W,H);
    const x=30+i%2*740,y=130+Math.floor(i/2)*312;
    const g=p.createLinearGradient(x,y,x+W,y+H);g.addColorStop(0,'#455e74');g.addColorStop(1,'#1a2d3f');
    p.fillStyle=g;p.fillRect(x,y,W,H);p.drawImage(c.c,x,y);p.fillStyle='#d2e1e7';
    p.font='bold 21px sans-serif';p.fillText(caption,x+5,y+284);disposeModel(m);
  }
  writeFileSync(process.argv[2],card.toBuffer('image/jpeg',94));
}
