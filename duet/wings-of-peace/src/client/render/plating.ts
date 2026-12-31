import { Brushwork, type Brush } from './studioBrush';
// Decorative freeboard strips, inset gallery windows, seams and rub rails.
// All dimensions follow the existing game's painted hull surface. Near LOD only.
import {quayside} from './quayside';
import { fitBoatyard,dockTrimMetal,clearTrim } from './boatyard';
import { galleryLip } from './galleryLip';
import * as T from 'three';
import type { Ctx } from './models_bb';
import { MAT } from './kit';

export function hullTrim(c: Ctx) {
  fitBoatyard(c);quayside(c);cruisingTrim(c);
  const { dp, L, B, dy, hb } = c;
  const historic = c.def.cls==='battleship';
  const study=['sh_tico','sh_sejong','sh_sachsen'].includes(c.def.id);
  const deckGap = historic ? 1.45 : 1.14;
  for (const side of [-1, 1]) {
    const bands = new Map<T.Material,number[]>();
    function strip(mat:T.Material,z0:number,z1:number,gap:number,thickness:number,raise=.06) {
      const data=bands.get(mat)??[]; bands.set(mat,data);
      const edge = (z:number,y:number) => [side*(hb(z,y)+raise),y,z];
      const h0=dy(z0)-gap, h1=dy(z1)-gap;
      const a=edge(z0,h0),b=edge(z1,h1),d=edge(z0,h0-thickness),e=edge(z1,h1-thickness);
      if(side>0)data.push(...a,...b,...d,...b,...e,...d);
      else data.push(...a,...d,...b,...b,...d,...e);
    }
    // Forecastle rail lip and shadow line interrupted at hull joints.
    const count=historic?64:44;
    for(let i=0;i<count;i++){
      const z0=L*(-.425+.84*i/count),step=L*.84/count;
      strip(MAT.dark(),z0,z0+step*.98,.31,.11);
      strip(c.camo,z0,z0+step*.98,.21,.10,.11);
      if(i%3===0&&clearTrim(c.def.id,L,z0,.19))strip(MAT.steel(),z0,z0+.065,.44,deckGap*.8);
      if (!study && (i%6===0 || i%6===1 || i%6===2) && i>2 && i<count-3) {
        const w=B*(historic ? .016 : .044), z=z0+.44*step;
        if(!clearTrim(c.def.id,L,z,w*.66))continue;
        strip(MAT.steel(),z-w*.66,z+w*.66,deckGap-.06,.54,.08);
        strip(MAT.lens(),z-w*.5,z+w*.5,deckGap,.4,.135);
      }
    }
    for(let i=0;i<7&&!study;i++){
      const z=L*.392-i*.105;
      strip(MAT.white(),z-(i%2?.21:.4),z,1.1+i*.44,.12,.15);
    }
    for(const [mat,pts] of bands){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
      // Reuse the existing painted hull material rather than adding draw groups.
      const shade=mat===MAT.dark()?0x515863:mat===MAT.lens()?0x354653:
        mat===MAT.white()?0xffffff:mat===MAT.steel()?0xabb7be:0xededed;
      dp.add(c.camo,g,shade);
    }
  }
}

/** Carry broad exterior features past the fine-detail cut. Real painted
 * surface coordinates, not free-floating planes in front of the ship. */
function cruisingTrim(c:Ctx){
  if(c.def.cls!=='cruiser')return;
  const {L,dy,hb}=c,us=c.def.id==='sh_tico',lantern=c.def.id==='sh_vesper';
  const b=new Brushwork(),near=new Brushwork();
  for (const side of [-1,1]){
    const at=(d:number):Brush=>(u,v)=>{
      const z=u*L, y=dy(z)*v;
      return new T.Vector3(side*(hb(z,y)+d),y,z);
    };
    const patch=(u:number,v:number,w:number,h:number,tint:number,d=.103,count=1)=>{
      // Preserve outward normals on both sides instead of culling
      // every patch seen from port. Do not make the whole hull double sided.
      b.patch(at(d),side>0?u:u-w,v,side>0?u-w:u,v+h,tint,count);
    };
    // A narrow shadow under the lip, an unbroken paint line and a cooler skirt.
    patch(.355,.933,.786,.028,0x838d96,.109,40);
    patch(.352,.973,.782,.015,0xdbe1e5,.108,40);
    patch(.318,.165,.704,.045,0x9ca1a3,.113,25);
    const recesses=us?[-.19,-.145,-.053,.08,.128]:lantern?[-.301,-.204,-.156,.051,.105,.194]:[-.221,-.168,-.082,.056,.112,.187];
    recesses.forEach((center,index)=>galleryLip(c,b,near,side,center,index));
    // Paired narrow walkways, alongside distinctive side galleries.
    for (const z of us?[-.326,.204]:lantern?[-.251,.244]:[-.305,.23]){
      for(let j=0;j<4;j++){
        const p=z-.009*j;
        patch(p,.745,.0053,.076,0x354655,.151);
      }
      patch(z+.002,.701,.035,.017,0xbfc5cc,.175,3);
    }
  }
  // A single rigid, pre-batched, vertex-tinted area rides the existing
  // factory or player-selected camouflage material at near AND middle LOD.
  c.p.add(c.camo,b.geometry());
  c.dp.add(dockTrimMetal,near.geometry());
}
