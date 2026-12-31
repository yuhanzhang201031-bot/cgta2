import * as T from 'three';
import type {World} from '../../shared/world';
import {Surf} from '../../shared/world';

/** Short bounded track history. Marks stay on the surveyed snow surface, not glued to the plane. */
export class SnowTracks {
  readonly marks:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private cursor=0;
  private added=0;
  private last?:[number,number];
  private matrix=new T.Matrix4();
  private orientation=new T.Euler(0,0,0,'YXZ');
  private q=new T.Quaternion();
  private at=new T.Vector3();
  private scale=new T.Vector3();
  constructor(){
    const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const m=new T.MeshBasicMaterial({color:0x74859b,opacity:.42,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    this.marks=new T.InstancedMesh(g,m,192);
    this.marks.frustumCulled=false;
    this.marks.count=0;
    this.marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.marks.renderOrder=3;
  }
  reset(){this.last=undefined;this.cursor=this.added=this.marks.count=0;}
  drop(world:World,x:number,z:number,yaw:number,span:number){
    if(this.last&&Math.hypot(x-this.last[0],z-this.last[1])<1.9)return;
    this.last=[x,z];
    const a=Math.sin(yaw),b=Math.cos(yaw),offset=Math.min(3.3,Math.max(1.3,span*.12));
    const dim=1.22+(this.cursor%5)*.095;
    this.q.setFromEuler(this.orientation.set(0,yaw,0,'YXZ'));
    for(const sign of [-1,1]){
      const px=x+b*offset*sign,pz=z-a*offset*sign,y=world.heightAt(px,pz);
      if(world.surfAt(px,pz)!==Surf.Snow||y<=.5)continue;
      this.at.set(px,y+.08,pz);this.scale.set(.28+(this.cursor%4)*.021,1,dim);
      this.marks.setMatrixAt(this.cursor,this.matrix.compose(this.at,this.q,this.scale));
      this.cursor=(this.cursor+1)%192;this.added=Math.min(192,this.added+1);
    }
    this.marks.count=this.added;this.marks.instanceMatrix.needsUpdate=true;
  }
  dispose(){this.marks.geometry.dispose();this.marks.material.dispose();}
}
