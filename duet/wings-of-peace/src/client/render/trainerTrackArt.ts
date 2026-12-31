/** Cosmetic casting and finish unique to Slate, the unarmed apron trainer.
 * Does not alter the track path, link transforms, shared model or distant belt. */
import * as T from 'three';
import type {VModel} from './models';

type Pt=[number,number,number];
function trainingShoe(source:T.BufferGeometry){
  if(source.index)return;
  const {position:p,uv,color,aH}=source.attributes;
  if(!p||!uv||!color||!aH)return;
  const edge=Math.max(...Array.from({length:p.count},(_,i)=>Math.abs(p.getX(i))))*.73;
  const pos:number[]=[],rgb:number[]=[],tex:number[]=[],heights:number[]=[];
  const bounds=[new T.Box3(),new T.Box3()],faces=[0,0],point=new T.Vector3(),ink=new T.Color();
  // Only paint the already-modelled rubber blocks. Work in each pad's local
  // coordinates so the worn face follows the shoe around the track.
  const pad=new T.Box3(),rubber=new T.Color(),soot=new T.Color(0x22272a);
  const burnish=new T.Color(0x777c7c),grit=new T.Color(0x605344);
  for(let j=0;j<p.count;j++)if(Math.round(uv.getX(j)*4-.5)===1)
    pad.expandByPoint(point.set(Math.abs(p.getX(j)),p.getY(j),p.getZ(j)));
  const size=pad.getSize(new T.Vector3());
  const projected=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)] as Pt;
  for(let i=0;i<p.count;i+=3){
    const x=p.getX(i),side=x<0?0:1,u=uv.getX(i),sw=Math.round(u*4-.5);
    if((sw===2||sw===3)&&[i,i+1,i+2].every(j=>p.getX(j)*Math.sign(x)>edge)){
      for(let j=i;j<i+3;j++)bounds[side].expandByPoint(point.set(...projected(j)));
      faces[side]++;continue;
    }
    for(let j=i;j<i+3;j++){
      pos.push(...projected(j));tex.push(uv.getX(j),uv.getY(j));heights.push(aH.getX(j));
      if(sw===1 && size.x>0 && size.y>0 && size.z>0){
        const outside=(Math.abs(p.getX(j))-pad.min.x)/size.x;
        const end=(p.getZ(j)-pad.min.z)/size.z;
        const exposed=(pad.max.y-p.getY(j))/size.y;
        const face=Math.max(0,-source.attributes.normal.getY(j));
        // A soft, skewed graphite wear mark; recessed sidewalls retain dust.
        // Baked per vertex; no extra texture, per-frame update or draw.
        rubber.copy(soot).lerp(burnish,exposed*(.18+.48*outside+.24*(1-end))*(.60+.40*face));
        rubber.lerp(grit,(1-exposed)*(.20+.33*outside));
        rgb.push(rubber.r,rubber.g,rubber.b);
        continue;
      }
      const tint=sw===0?[1.10,.93,.77]:[1.05,.95,.84];
      rgb.push(color.getX(j)*tint[0],color.getY(j)*tint[1],color.getZ(j)*tint[2]);
    }
  }
  if(faces.some(n=>n!==24))return;
  for(const [i,b] of bounds.entries()){
    const s=i?1:-1,a=i?b.min.x:b.max.x,o=i?b.max.x:b.min.x;
    const y=(b.min.y+b.max.y)*.5,z=(b.min.z+b.max.z)*.5;
    const dy=(b.max.y-b.min.y)*.49,dz=(b.max.z-b.min.z)*.49;
    const rear:Pt[]=[],face:Pt[]=[];
    for(let j=0;j<8;j++){
      const t=(j+.5)*Math.PI/4,c=Math.cos(t),k=Math.sin(t);
      rear.push([a,y+c*dy,z+k*dz]);
      face.push([o-s*.0015,y+c*dy*.74,z+k*dz*.76]);
    }
    const tri=(a:Pt,b:Pt,c:Pt,hex:number,sw:number)=>{
      ink.setHex(hex);
      for(const p of s>0?[a,b,c]:[a,c,b]){
        pos.push(...p);rgb.push(ink.r,ink.g,ink.b);tex.push((sw+.5)/4,.5);heights.push(p[1]);
      }
    };
    const coats=[0x967f64,0x8e775e,0x786757,0x635850,0x60534b,0x6e6258,0x8c7863,0xa18c71];
    for(let j=0;j<8;j++){
      const k=(j+1)%8,c=coats[j];
      tri(rear[j],rear[k],face[j],c,2);tri(rear[k],face[k],face[j],c,2);
    }
    for(let j=1;j<7;j++)tri(face[0],face[j],face[j+1],0xa49a85,3);
    const stripe=(u:number,v:number):Pt=>[o-s*.0007,y+dy*u,z+dz*v];
    const a0=stripe(-.27,-.46),b0=stripe(-.16,-.47),c0=stripe(.27,.46),d0=stripe(.16,.47);
    tri(a0,b0,c0,0x504942,2);tri(a0,c0,d0,0x504942,2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  g.setAttribute('aH',new T.Float32BufferAttribute(heights,1));
  g.computeVertexNormals();
  return g;
}

/** Swap one private geometry into both original instanced draws. */
export function finishTrainerTracks(model:VModel){
  const meshes=model.links.map(link=>link.mesh),source=meshes[0]?.geometry;
  if(!source||meshes.length!==2||meshes.some(mesh=>mesh.geometry!==source))return;
  const finish=trainingShoe(source);if(!finish)return;
  for(const mesh of meshes){
    mesh.geometry=finish;
    // Persistent per-shoe wear should travel with the shoe, not flash in
    // repeating bars (the old palette repeated exactly every 23 links).
    // Hash each side independently once; leave the rubber/metal shader as is.
    const dust=new T.Color(),salt=mesh.position.x<0?0x284e53dd:0x6894ab73;
    for(let i=0;i<mesh.count;i++){
      let n=(i+salt)|0;
      n=Math.imul(n^(n>>>16),0x7feb352d);
      n=Math.imul(n^(n>>>15),0x846ca68b);
      const wear=((n^(n>>>16))>>>0)/4294967296;
      dust.setRGB(.81+.19*wear,.79+.20*wear,.76+.22*wear);
      mesh.setColorAt(i,dust);
    }
    mesh.instanceColor!.needsUpdate=true;
  }
  return finish;
}
