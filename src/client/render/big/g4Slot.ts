import * as THREE from 'three';
import { Tier } from './g4Fabric';
import { officeGeometry, offices } from './g4Office';
import { G4Finishes } from './g4Finishes';

type Block = {type:string; x:number; y:number; z:number; rot:number; w:number; d:number; h:number};
type Cached = {root:THREE.Group; users:number; height:number};
export function pickOffice(list:Block[]){
  let chosen=-1;
  for (let i=0;i<list.length;i++){
    const b=list[i];
    if ((b.type==='tower'||b.type==='skyscraper') && b.h>=62 && b.h<=245 &&
        Math.min(b.w,b.d)>=23 && Math.max(b.w,b.d)/Math.min(b.w,b.d)<1.87 &&
        (chosen<0||b.h>list[chosen].h))chosen=i;
  }
  if(chosen<0)return;
  const candidate=list[chosen];
  // The list is local to buildCell. Its last draw can be toggled without editing the tile.
  list[chosen]=list[list.length-1];
  list[list.length-1]=candidate;
  return candidate;
}
export function officeIndex(x:number,z:number) {
  const mixed=Math.imul(Math.floor(x),73856093)^Math.imul(Math.floor(z),19349663);
  return (mixed>>>0)%offices.length;
}

export class G4Shelf {
  private cache=new Map<string,Cached>();
  readonly finishes:G4Finishes;
  usable=false;
  constructor(night:boolean){
    this.finishes=new G4Finishes(night);
    this.finishes.ready.then(()=>{this.usable=true;},()=>{this.usable=false;});
  }
  acquire(id:number,level:Tier,shadows:boolean){
    const k=id+'-'+level;
    let item=this.cache.get(k);
    if(!item){
      const root=new THREE.Group();
      root.name='G4-'+String(id+1).padStart(2,'0')+'-'+level;
      let height=0;
      for (const {finish,geometry} of officeGeometry(id,level)){
        const mesh=new THREE.Mesh(geometry,this.finishes.materials[finish]);
        mesh.name=finish;
        height=Math.max(height,geometry.boundingBox!.max.y);
        root.add(mesh);
      }
      item={root,users:0,height};
      this.cache.set(k,item);
    }
    item.users++;
    const display=item.root.clone();
    for(const p of display.children){p.castShadow=shadows;p.receiveShadow=true;}
    display.userData.g4Height=item.height;
    display.userData.g4Key=k;
    return display;
  }
  release(group:THREE.Group) {
    const k=group.userData.g4Key;
    const obj=this.cache.get(k);
    if(obj && --obj.users===0){
      for(const child of obj.root.children)(child as THREE.Mesh).geometry.dispose();
      this.cache.delete(k);
    }
    group.removeFromParent();
  }
  dispose(){
    for(const item of this.cache.values())for(const p of item.root.children)(p as THREE.Mesh).geometry.dispose();
    this.cache.clear();
    this.finishes.dispose();
  }
}

export class G4Slot {
  private group?:THREE.Group;
  private tier?:Tier;
  private readonly count:number;
  constructor(private b:Block, private batch:THREE.InstancedBufferGeometry,private parent:THREE.Group,
              private shelf:G4Shelf,private shadows:boolean) {
    this.count=batch.instanceCount;
  }
  update(cam:THREE.Vector3) {
    if(!this.shelf.usable)return;
    const b=this.b;
    const distance=Math.hypot(cam.x-b.x,cam.z-b.z,Math.max(0,cam.y-b.y-b.h,b.y-cam.y));
    const nearLimit=this.tier==='near'?320:270;
    const farLimit=this.tier?1330:1200;
    const target=distance<nearLimit?'near':distance<farLimit?'far':undefined;
    if(this.tier===target)return;
    this.dispose();
    if(!target)return;
    const g=this.shelf.acquire(officeIndex(b.x,b.z),target,this.shadows);
    g.position.set(b.x-this.parent.position.x,b.y,b.z-this.parent.position.z);
    g.rotation.y=b.rot;
    g.scale.set(b.w/54,b.h/g.userData.g4Height,b.d/52);
    this.parent.add(g);
    this.batch.instanceCount=this.count-1;
    this.group=g;
    this.tier=target;
  }
  dispose(){
    if(this.group)this.shelf.release(this.group);
    this.batch.instanceCount=this.count;
    this.group=undefined;
    this.tier=undefined;
  }
}
