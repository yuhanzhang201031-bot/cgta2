// E5 series 2. Local edition of the original E5 art primitives, with no aircraft presets.
import * as T from 'three';

// Coordinates belong to the flat 864 × 288 artwork. The host folds this group
// exactly once, together with the coaming. +Z faces the viewer.
type Vertex = [number, number, number];
type Edge = Vertex[];
type Pass = 'paint' | 'lit' | 'lens';
const circle = 2 * Math.PI;

export class Relief {
  private readonly batches:Record<Pass,number[]> = {paint:[],lit:[],lens:[]};
  constructor(readonly low:boolean) {}

  round(x:number,y:number,r:number,z:number,segments=0):Edge {
    const n=segments || (this.low ? 20 : 44);
    return Array.from({length:n},(_,i)=>{
      const a=circle*i/n;
      return [x+Math.sin(a)*r,y-Math.cos(a)*r,z];
    });
  }
  rect(x:number,y:number,w:number,h:number,z:number,cut=1):Edge {
    const b=x+w,d=y+h,k=Math.min(w*.4,h*.4,cut);
    return [[x+k,y,z],[b-k,y,z],[b,y+k,z],[b,d-k,z],
            [b-k,d,z],[x+k,d,z],[x,d-k,z],[x,y+k,z]];
  }
  band(a:Edge,b:Edge,pass:Pass='paint') {
    const out=this.batches[pass];
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      out.push(...a[i],...b[i],...a[j], ...b[i],...b[j],...a[j]);
    }
  }
  cap(a:Edge,pass:Pass='paint') {
    const out=this.batches[pass];
    for(let i=1;i<a.length-1;i++)out.push(...a[0],...a[i+1],...a[i]);
  }
  pad(x:number,y:number,w:number,h:number,base:number,top:number,cut=1,bevel=.6,pass:Pass='paint'){
    const a=this.rect(x,y,w,h,base,cut);
    const b=this.rect(x+bevel,y+bevel,w-bevel*2,h-bevel*2,top,Math.max(.2,cut-bevel));
    this.band(a,b);
    this.cap(b,pass);
  }
  finish(id:string,cv:HTMLCanvasElement){
    const group=new T.Group();
    group.name='e5-series2:'+id;
    const atlas=new T.CanvasTexture(cv);
    atlas.colorSpace=T.SRGBColorSpace;
    atlas.anisotropy=this.low?1:4;
    const materials:Record<Pass,T.Material>={
      paint:new T.MeshStandardMaterial({map:atlas,roughness:.61,metalness:.26,
        emissive:0xffffff,emissiveIntensity:.28,emissiveMap:atlas}),
      lit:new T.MeshBasicMaterial({map:atlas,toneMapped:false,fog:false}),
      lens:new T.MeshPhongMaterial({color:0x8199ad,transparent:true,opacity:.075,
        shininess:54,specular:0x9bb8c6,depthWrite:false}),
    };
    for(const pass of ['paint','lit','lens'] as const){
      const raw=this.batches[pass];
      if(!raw.length)continue;
      const p=new Float32Array(raw.length),uv=new Float32Array(raw.length*2/3);
      for(let i=0,k=0;i<raw.length;i+=3,k+=2){
        p[i]=raw[i]-432;p[i+1]=-raw[i+1];p[i+2]=raw[i+2];
        uv[k]=raw[i]/864;uv[k+1]=1-raw[i+1]/288;
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(p,3));
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
      g.computeVertexNormals();
      const mesh=new T.Mesh(g,materials[pass]);
      mesh.name=group.name+':'+pass;
      if(pass==='lens')mesh.renderOrder=2;
      group.add(mesh);
    }
    let closed=false;
    return {group,dispose(){
      if(closed)return;
      closed=true;
      group.removeFromParent();
      // The host's folding pass can replace and release the original geometry.
      for(const child of group.children)if(child instanceof T.Mesh)child.geometry.dispose();
      group.clear();
      for(const m of Object.values(materials))m.dispose();
      atlas.dispose();
    }};
  }
}
