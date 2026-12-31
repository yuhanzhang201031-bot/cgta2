// Visual-only airfield entrance, facing inward toward the apron. Dimensions in metres.
import * as T from 'three';
import type {Airfield,World} from '../../shared/world';
import {Part} from './kit';
type Nation='china'|'usa';
export const motto='听党指挥，能打胜仗，作风优良';
const china=new Set('j10c j11b j15 j16 j20 j35 h6k h6n'.split(' '));
const usa=new Set('f22 f35a f15a f15c f15e f15ex f16a f16b f16c f16d fa18e f14d f4e p59a bellx5 fj1 f3d2 f107a f4d1 f3h2 f9f8 f84f t33a f9f2 f2h2 a7e f8e f11f1 t38a f89d f94c f102a a4e f80c f84g f100d f105d f106a f104c f86d f86f30 f86f40 rf86f40 b1a b1b b2 b21 a10 av8b f117 f5e'.split(' '));
export function fieldNation(id:string):Nation|undefined{
  return china.has(id)?'china':usa.has(id)?'usa':undefined;
}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const box=(w:number,h:number,d:number,x:number,y:number,z:number,rx=0,rz=0)=>
  new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).translate(x,y,z);
const bar=(a:T.Vector3,b:T.Vector3,r:number,n=8)=>{
  const mid=a.clone().lerp(b,.5);
  return new T.CylinderGeometry(r,r,a.distanceTo(b),n).applyQuaternion(
    new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())).translate(mid.x,mid.y,mid.z);
};
function body(){
  const part=new Part(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.18});
  return {add:(geo:T.BufferGeometry,c:number)=>part.add(mat,geo,c),finish:(g:T.Group)=>part.build(g,false)};
}
function humvee(){
  const group=new T.Group();group.name='HMMWV';
  const {add,finish}=body(),tan=0xb69e70,shadow=0x6b603f,sand=0xcdb989,black=0x242725,
        glass=0x284048,rubber=0x232323,trim=0x40423b;
  // Axles, chassis, low bonnet, separate fender ledges and sloping windscreen.
  add(box(1.66,.3,4.16,0,.57,0),black);
  add(box(1.86,.47,4.17,0,.922,-.01),tan);
  add(box(1.94,.18,1.52,0,1.223,1.28,.058),sand);
  add(box(.87,.025,.58,0,1.342,.99,.058),shadow);
  for(let i=-6;i<=6;i++)add(box(.035,.022,.48,i*.061,1.362,1,.058),black);
  add(box(1.94,.53,1.94,0,1.431,-.437),tan);
  add(box(2.03,.099,1.97,0,1.759,-.505),sand);
  add(box(1.9,.117,.99,0,1.38,-1.704,-.61),tan);
  add(box(1.82,.55,.06,0,1.47,.581,-.31),black);
  for(const s of [-1,1]){
    add(box(.837,.466,.02,s*.444,1.48,.618,-.31),glass);
    add(bar(V(s*.25,1.252,.709),V(s*.586,1.413,.654),.012),black);
    add(box(.086,.574,.091,s*.926,1.467,.57,-.31),sand);
    add(box(.46,.095,4.1,s*.87,1.085,-.018),sand);
    add(box(.24,.065,1.81,s*1.033,.526,-.17),shadow);
    for(const z of [-.823,.078]){
      add(box(.056,1.014,.848,s*.971,1.164,z),shadow);
      add(box(.064,.961,.804,s*.978,1.162,z),tan);
      add(box(.028,.468,.698,s*1.018,1.434,z),black);
      add(box(.03,.399,.628,s*1.024,1.437,z),glass);
      add(box(.054,.056,.185,s*1.029,1.1,z-.231),black);
      for(const y of [.784,1.119])add(box(.071,.065,.105,s*1.024,y,z+.38),sand);
    }
    add(bar(V(s*.962,1.211,.526),V(s*1.254,1.445,.472),.019),black);
    add(box(.183,.303,.07,s*1.22,1.522,.45),trim);
    add(box(.153,.264,.015,s*1.22,1.522,.41),0x91a6a6);
    for(const z of [-1.53,1.61]){
      const x=s*.928;
      add(bar(V(0,.457,z),V(x,.457,z),.11),black);
      add(bar(V(x-s*.17,.457,z),V(x+s*.17,.457,z),.439,24),rubber);
      for(let j=0;j<28;j++){
        const a=2*Math.PI*j/28;
        add(box(.36,.04,.067,x,.457+Math.cos(a)*.439,z+Math.sin(a)*.439,a),0x33322e);
      }
      add(bar(V(x+s*.157,.457,z),V(x+s*.185,.457,z),.261,20),shadow);
      add(bar(V(x+s*.183,.457,z),V(x+s*.201,.457,z),.191,16),tan);
      add(bar(V(x+s*.20,.457,z),V(x+s*.23,.457,z),.101),trim);
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4,y=.457+.145*Math.sin(a),d=z+.145*Math.cos(a);
        add(bar(V(x+s*.197,y,d),V(x+s*.22,y,d),.018,6),black);
      }
    }
    add(bar(V(s*.782,.993,2.065),V(s*.782,.993,2.132),.158,14),black);
    add(bar(V(s*.782,.993,2.132),V(s*.782,.993,2.146),.113,14),0xfff4bf);
    add(box(.174,.073,.065,s*.799,1.194,2.065),0xe59633);
    add(box(.16,.155,.056,s*.77,.94,-2.109),0x993a26);
    add(box(.144,.23,.233,s*.675,.635,2.225),black);
  }
  add(box(1.392,.45,.035,0,.928,2.082),sand);
  for(let i=-3;i<=3;i++)add(box(.109,.362,.032,i*.169,.949,2.114),black);
  add(box(2.147,.15,.222,0,.571,2.165),trim);
  add(box(2.1,.144,.156,0,.555,-2.162),shadow);
  add(bar(V(-.85,1.134,-1.9),V(-.913,2.87,-2.12),.012,5),black);
  finish(group);
  return group;
}
function canvasTexture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d')!);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function stripes(c:CanvasRenderingContext2D){
  c.fillStyle='#f9f7ee';c.fillRect(0,0,988,520);
  c.fillStyle='#b22234';for(let y=0;y<13;y+=2)c.fillRect(0,40*y,988,40);
  c.fillStyle='#283660';c.fillRect(0,0,396,280);c.fillStyle='#fff';
  for(let j=0;j<9;j++)for(let k=j%2;k<11;k+=2){
    c.beginPath();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?6:15.5;
      c.lineTo((k+1)*33+r*Math.sin(a),(j+1)*28-r*Math.cos(a));
    }c.closePath();c.fill();
  }
}
function banner(c:CanvasRenderingContext2D){
  c.fillStyle='#a51415';c.fillRect(0,0,2048,192);
  c.strokeStyle='#ffc559';c.lineWidth=5;c.strokeRect(10,10,2028,172);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffdd82';
  c.font='900 127px "Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif';
  c.fillText(motto,1024,99,1910);
}
function flag(map:T.Texture,width:number,height:number,x:number,y:number,name:string){
  const g=new T.PlaneGeometry(width,height,28,5).translate(width/2,-height/2,0);
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    const u=a.getX(i)/width,v=a.getY(i)/height;
    a.setXYZ(i,a.getX(i),a.getY(i)-.15*u*u,.19*Math.sin(10*u+.86*v)*u+.075*Math.sin(4*u));
  }
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false}));
  mesh.name=name;mesh.position.set(x,y,.12);return mesh;
}
function usaf(){
  // Local copy of the public-domain flag design. See the bundled source notes.
  const t=new T.TextureLoader().load(new URL('./airforce-flag.png',import.meta.url).href);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function buildGate(nation:Nation,airForceTexture=usaf){
  const g=new T.Group();g.name='field-gate-'+nation;
  const {add,finish}=body();
  const ink=0x313b3c,steel=0x757e7c,ivory=0xd6d4c3,cream=0xb7b6a9;
  // Open central lane. Gatehouse and three marked visitor bays stay off the taxiway.
  for(const x of [-7,7]){
    add(box(1.28,6.95,1.54,x,3.425,0),cream);
    add(box(1.58,.76,1.85,x,.36,0),ink);
    add(box(1.52,.19,1.82,x,5.53,0),steel);
    add(box(.66,4.2,.047,x,3.07,.777),ivory);
  }
  add(box(17,1.666,1.74,0,6.45,0),ink);
  add(box(17.36,.19,2.08,0,7.34,0),cream);
  for(const x of [-4,4])add(box(1.626,.085,.384,x,5.598,0),0xffedc3);
  add(box(4.54,3.32,3.6,-10.483,1.62,-.545),cream);
  add(box(5.21,.24,4.1,-10.483,3.32,-.545),ink);
  add(box(4.64,1.16,3.71,-10.483,2.176,-.545),0x344a52);
  for(let j=0;j<5;j++)add(box(.074,1.2,.065,-12.785+1.15*j,2.15,1.32),steel);
  for(const side of [-1,1]){
    for(let i=0;i<24;i++) add(box(.072,2.5,.072,side*(7.76+i*.501),1.22,-1.6),steel);
    for(const y of [.39,2.28])add(box(12,.092,.09,side*13.54,y,-1.6),steel);
    for(let i=0;i<4;i++){
      const x=side*(4.18+i*.692);
      add(bar(V(x,0,1.276),V(x,1.066,1.276),.089),0xd89929);
      add(bar(V(x,.647,1.276),V(x,.83,1.276),.092),ink);
    }
  }
  if(nation==='china'){
    const sign=new T.Mesh(new T.PlaneGeometry(16.66,1.56),new T.MeshBasicMaterial({map:canvasTexture(2048,192,banner),toneMapped:false}));
    sign.name=motto;sign.position.set(0,6.455,.889);g.add(sign);
    const rear=sign.clone();rear.rotation.y=Math.PI;rear.position.z=-.889;g.add(rear);
  }else{
    const nameplate=canvasTexture(2048,192,c=>{
      c.fillStyle='#22344a';c.fillRect(0,0,2048,192);
      c.fillStyle='#e5e5d9';c.font='bold 122px Arial, sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText('U.S.  AIR  FORCE',1024,102);
      for(const x of [104,1615])for(const y of [85,106])c.fillRect(x,y,329,7);
    });
    const sign=new T.Mesh(new T.PlaneGeometry(16.66,1.56),new T.MeshBasicMaterial({map:nameplate,toneMapped:false}));
    sign.position.set(0,6.455,.889);g.add(sign);
    for(const [x,h] of [[-12.2,13.3],[-6.72,12.45]]){
      const z=x===-12.2?2.8:2.24;
      add(new T.CylinderGeometry(.07,.124,h,12).translate(x,h/2,z),0xd3d7d0);
      add(new T.SphereGeometry(.146,10,8).translate(x,h+.1,z),0xd0ab5e);
      add(box(.725,.458,.725,x,.207,z),steel);
      const cloth=x===-12.2?flag(canvasTexture(988,520,stripes),4.56,2.4,x,h-.16,'US flag')
                           :flag(airForceTexture(),3.05,2.4,x,h-.16,'USAF flag');
      cloth.position.z+=z;g.add(cloth);
    }
    const car=humvee();
    for(let i=0;i<3;i++){
      const x=9.2+3.66*i,unit=i?car.clone():car;
      unit.position.set(x,.029,3.15);unit.rotation.y=-.104;g.add(unit);
      add(box(3.55,.036,6.65,x,.013,3.18),0x62686b);
      add(box(.102,.035,6.65,x-1.77,.043,3.18),0xd3cda5);
      add(box(1.915,.135,.232,x,.093,1.03),0xcaba7a);
      add(box(2.28,.015,4.55,x,.042,3.15),0x353a3a);
    }
    add(box(.102,.035,6.65,18.29,.043,3.18),0xd3cda5);
  }
  finish(g);
  return g;
}
export function placeGate(g:T.Group,af:Airfield,w:World){
  const c=Math.cos(af.heading),s=Math.sin(af.heading);
  // The metro apron has a sloping southern edge. Stay on its level northern pad.
  const along=w.def.id==='metro' ? 275 : -207;
  const x=af.x+190*c+along*s,z=af.z-190*s+along*c;
  g.position.set(x,w.heightAt(x,z)+.018,z);g.rotation.y=af.heading-Math.PI/2;
}
export function disposeGate(g:T.Group){
  const resources=new Set<T.BufferGeometry|T.Material|T.Texture>();
  g.traverse(o=>{if(o instanceof T.Mesh){
    resources.add(o.geometry);resources.add(o.material);
    if(o.material.map)resources.add(o.material.map);
  }});
  g.removeFromParent();resources.forEach(v=>v.dispose());
}
