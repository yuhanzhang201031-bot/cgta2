// Art-only palette and local silhouette choices. Distances are in v0 mesh space.
// No dimensions from manuals. Nothing here is a vehicle or motion specification.
export const skins = Object.freeze({
  f14d: { label:'F-14D', grooves:4, slots:8, rim:0xc4c9c8, accent:0xc33a2f,
    coat:0xe7e4d9, shell:0xb2bec5, notch:.17, inset:0x788895, stripe:0xb72e27, sink:.064 },
  su35: { label:'Su-35S', grooves:5, slots:10, rim:0x518777, accent:0xeec160,
    coat:0xabbcc7, shell:0x8eaabb, notch:.08, inset:0x345448, stripe:0x45796b, sink:.062 },
  av8b: { label:'AV-8B', grooves:3, slots:6, rim:0x929c99, accent:0xf1ad41,
    coat:0xc3c6bc, shell:0x778781, notch:.27, inset:0x46514e, stripe:0xe7ab44, sink:.046 },
  f117: { label:'F-117A', grooves:3, slots:7, rim:0x89939f, accent:0xc5cdd3,
    coat:0x9da7b2, shell:0x333b46, notch:.36, inset:0x373c46, stripe:0x768392, sink:.038 },
  mig21: { label:'MiG-21bis', grooves:4, slots:6, rim:0x71a487, accent:0xebbd5e,
    coat:0xc0c3b6, shell:0xb7bdbb, notch:.12, inset:0x3b6552, stripe:0x45826d, sink:.051 }
});

// Read only the unposed visual clone, in its native local frame. The v0 tyre
// geometry uses its full radius along local Z even when its Y tessellation misses
// a pole. Axis X is transverse. +Z points to the nose. No world-space scale.
export function samples(id, gear) {
  if (!Object.hasOwn(skins,id)) throw new RangeError('E4 has no art for '+id);
  const nodes=gear.children.filter(c=>c.userData.role==='gleg');
  if(nodes.length!==(id==='av8b'?4:3)) throw new Error('Unexpected v0 display structure');
  return nodes.map(({position,children},i)=>{
    const {x,y,z}=position, side=Math.sign(x)||1;
    const classic=id==='f14d'||id==='su35', nose=i===0, tip=id==='av8b'&&i>1;
    const twin=classic?nose:id==='av8b'&&i===1;
    const rubber=children.find(m=>m.isMesh&&(classic?
      m.material.color?.getHexString()==='1b1b1c':m.material.name==='jet:tire'));
    if(!rubber)throw new Error('Missing v0 display tyre');
    const p=rubber.geometry.getAttribute('position');
    let lo=Infinity,hi=-Infinity,top=-Infinity,bottom=Infinity,minX=Infinity,maxX=-Infinity;
    for(let j=0;j<p.count;j++){
      lo=Math.min(lo,p.getZ(j));hi=Math.max(hi,p.getZ(j));
      bottom=Math.min(bottom,p.getY(j));top=Math.max(top,p.getY(j));
      minX=Math.min(minX,p.getX(j));maxX=Math.max(maxX,p.getX(j));
    }
    const r=(hi-lo)*.5, ground=y+(bottom+top)*.5-r;
    const spread=classic?.2:r*.62*.62+.05;
    const wx=twin?[-spread,spread]:[(maxX+minX)*.5];
    const key=tip?'tip':nose?'nose':'main';
    // Underside contact sampled in the art fixture, above the visible collars.
    // F-14's hidden pivot is below the skin, Su-35 has an existing cutout.
    const ceiling={
      f14d:[-.59,.042],su35:[-.55,-.171],av8b:[-.566,-.646,-.178],
      f117:[-.47,-.322],mig21:[-.588,-.297]
    }[id][tip?2:nose?0:1];
    const gap=ceiling-ground-r;
    if(!(gap>0&&r>0))throw Error('Invalid display bounds');
    return {key,id,x,z,side,wx,ceiling,ground,gap,r,nose,twin,tip,dz:(lo+hi)*.5};
  });
}
