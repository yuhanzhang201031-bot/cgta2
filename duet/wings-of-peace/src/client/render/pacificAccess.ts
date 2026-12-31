/** Close art on already existing fictional Pacific wharf faces. Not enterable. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {World} from '../../shared/world';

export const accessSiteOffsets=[-80,60] as const;
const LIMIT=99;
export function portLadderArt(){
  const parts:T.BufferGeometry[]=[];
  const add=(g:T.BufferGeometry,c:number)=>{
    const a=new Float32Array(g.attributes.position.count*3),ink=new T.Color(c);
    for(let i=0;i<a.length;i+=3)ink.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
    add(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
  const rod=(a:readonly [number,number,number],b:readonly [number,number,number],r:number,c:number)=>{
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
    const length=v.length();start.addScaledVector(v,.5);
    add(new T.CylinderGeometry(r,r,length,7,1,true).applyQuaternion(q).translate(start.x,start.y,start.z),c);
  };
  // Water-worn streaks on the wall, not new parapet or deck props.
  for(const z of [-.73,.73]){
    box(.012,-2.69,z,.013,2.6,.13,0x63716a);
    box(.014,-3.02,z-.092,.015,1.74,.049,0x48574d);
  }
  for(const z of [-.58,.58]){
    for(const [y,c] of [[-.46,0xa19c83],[-1.87,0x79796b],[-3.43,0x58665c]] as const){
      box(.043,y,z,.083,.30,.26,c);
      box(.137,y-.016,z,.21,.115,.117,0x686f65);
      for(const j of [-1,1])box(.091,y+.09*j,z+.071*j,.038,.050,.054,0x3d4744);
    }
    rod([.25,-.52,z],[.25,-3.88,z],.062,0x899387);
    rod([.25,-.52,z],[.245,-.30,z],.066,0xcfab5d);
    rod([.245,-.30,z],[.155,-.14,z],.064,0xcfab5d);
    rod([.155,-.14,z],[.033,-.125,z],.064,0xcfab5d);
    box(.048,-.12,z,.10,.077,.12,0x83735b);
  }
  for(let i=0;i<10;i++){
    const y=-.46-i*.348;
    rod([.25,y,-.58],[.25,y,.58],.037,i<6?0xb3b1a0:0x747f71);
    // Worn grip pattern reads as a short highlight at water level.
    box(.263,y+.034,0,.064,.011,.89,i<6?0x646e66:0x525e54);
  }
  // Two color bands and a painted rectangular access marker on existing face.
  box(.018,-.44,0,.018,.26,.71,0x6f5740);
  box(.029,-.44,0,.014,.197,.636,0xcfa653);
  for(const [z,w] of [[-.181,.081],[.182,.081],[0,.16]] as const)
    box(.04,-.44,z,.012,.071,w,0x4c4638);
  const g=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());return g;
}

export class PacificAccess {
  readonly mesh:T.InstancedMesh;
  readonly centers:T.Vector3[]=[];
  private readonly matrices:T.Matrix4[]=[];
  private last=-1;
  private readonly fade={value:LIMIT};
  constructor(w:World,material:T.MeshStandardMaterial){
    for(const pier of w.piers)for(const side of [-1,1])for(const z of accessSiteOffsets){
      // Pacific shape and awash deck are gated before construction.
      const x=pier.x+side*pier.w*.5;
      this.centers.push(new T.Vector3(x,pier.y-2.05,pier.z+z));
      this.matrices.push(new T.Matrix4().makeRotationY(side<0?Math.PI:0).setPosition(x,pier.y,pier.z+z));
    }
    material.onBeforeCompile=sh=>{
      sh.uniforms.uQuayAccessFade=this.fade;
      sh.fragmentShader='uniform float uQuayAccessFade;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        float accessCut=smoothstep(uQuayAccessFade-22.0,uQuayAccessFade-4.0,length(vViewPosition));
        float accessNoise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(accessCut>accessNoise)discard;`);
    };
    material.customProgramCacheKey=()=>'pacific-quay-access';
    const m=this.mesh=new T.InstancedMesh(portLadderArt(),material,this.matrices.length);
    m.name='Pacific · quay access ladders';
    m.count=0;m.visible=false;m.frustumCulled=false;m.receiveShadow=true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  update(camera:T.Vector3,zoom:number,view:number){
    const r=Math.min(view,LIMIT*Math.max(1,Math.min(zoom,2.25)));
    this.fade.value=r;
    let mask=0;
    for(let i=0;i<this.centers.length;i++)if(camera.distanceToSquared(this.centers[i])<r*r)mask|=1<<i;
    if(mask===this.last)return;
    this.last=mask;let n=0;
    for(let i=0;i<this.matrices.length;i++)if(mask&(1<<i))this.mesh.setMatrixAt(n++,this.matrices[i]);
    this.mesh.count=n;this.mesh.visible=n>0;
    if(n)this.mesh.instanceMatrix.needsUpdate=true;
  }
}
