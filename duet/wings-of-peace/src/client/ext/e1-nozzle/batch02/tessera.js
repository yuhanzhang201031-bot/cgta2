// E1 original brush + disconnected patch utility, independent second-batch palette.
import * as T from 'three';

const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const wave=(x,y,i,j)=>Math.sin(tau*(x*i+y*j));
const byte=x=>Math.round(255*clamp(x));
function texture(size,at){
  const pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)
    pixels.set([...at(x/size,y/size).map(byte),255],4*(y*size+x));
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}

// Tileable enamel grain and interference stains. No external images or runtime noise.
export function enamel(){
  let seed=685411;
  function grain(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5;}
  const stain=texture(512,(x,y)=>{
    const m=wave(x,y,7,3)*.21+wave(x,y,11,-5)*.13+wave(x,y,27,5)*.067;
    const oxide=Math.sin(tau*(3*y+.038*m+.012*wave(x,y,31,-4)));
    const streak=.047*wave(x,y,84,1)+.032*wave(x,y,167,2)+.028*wave(x,y,208,0);
    const scar=Math.max(0,wave(x,y,57,-1)-.96)*4*Math.max(0,wave(x,y,6,3));
    const pit=grain()>.486?.26:0;
    const light=.785+grain()*.22-pit+streak+scar+.07*m;
    return [light+.134*oxide,light-.033*oxide,light-.135*oxide+.13*m];
  });
  const rough=texture(256,(x,y)=>{
    const grainValue=.78+grain()*.17+.09*wave(x,y,45,1)+.07*wave(x,y,4,6);
    return [grainValue,grainValue,grainValue];
  });
  const metal=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.61,
    roughness:.67,flatShading:true,map:stain,roughnessMap:rough});
  const shade=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:stain});
  const distant=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  metal.name='E1 / striated enamel';shade.name='E1 / recess';distant.name='E1 / distant colour';
  return {metal,shade,distant,dispose(){[metal,shade,distant,stain,rough].forEach(x=>x.dispose());}};
}

// Painted relief consists of disconnected islands batched by finish. Two poses
// share topology. Normals are evaluated from the posed surface by flat shading.
export class Mosaic {
  constructor(){this.p=[];this.uv=[];this.col=[];this.ix=[];this.colour=new T.Color();}
  patch(fn,u,v){
    const base=this.p.length/3, stride=u.length;
    for(const y of v)for(const x of u){
      const [px,py,pz,a,b,col,tint=1]=fn(x,y);
      this.p.push(px,py,pz);
      this.uv.push(a,b);
      this.colour.setHex(col).multiplyScalar(tint).toArray(this.col,this.col.length);
    }
    for(let y=1;y<v.length;y++)for(let x=1;x<u.length;x++){
      const k=base+y*stride+x;
      this.ix.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
    }
  }
  band(fn,u=[0,1]){this.patch(fn,u,[0,1]);}
  bake(end,material){
    if(this.p.length!==end.p.length||this.ix.length!==end.ix.length)
      throw Error('Incompatible display poses');
    if(!this.p.length)return null;
    const g=new T.BufferGeometry(),attr=(arr,n=3)=>new T.Float32BufferAttribute(arr,n);
    const cold=Float32Array.from(this.col),warm=Float32Array.from(end.col);
    const color=attr(this.col);color.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',attr(this.p));g.setAttribute('color',color);
    g.setAttribute('uv',attr(this.uv,2));g.setIndex(this.ix);
    g.morphAttributes.position=[attr(end.p)];
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    let last=-1;
    function pose(q){
      if(q===last)return;
      mesh.morphTargetInfluences[0]=q;
      for(let i=0;i<cold.length;i++)color.array[i]=cold[i]+q*(warm[i]-cold[i]);
      color.needsUpdate=true;last=q;
    }
    return {mesh,pose};
  }
}
