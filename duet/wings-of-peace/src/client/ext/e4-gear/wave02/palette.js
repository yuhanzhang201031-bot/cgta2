import * as T from 'three';

// Per-airframe art choices. Slots and colours are decorative. No catalogue
// measurements. The existing local visual canvas supplies every tyre centre.
function style(label,family,slots,grooves,rim,accent,shell,coat,inset,notch,sink,yaw=.57) {
  return Object.freeze({label,family,slots,grooves,rim,accent,shell,coat,inset,
    stripe:family==='satin'?inset:accent,notch,sink,yaw});
}
export const skins=Object.freeze({
  mig29:  style('MiG-29','petal',9,4,0x578972,0xde9f53,0xb5c4c9,0xbbcad0,0x3d5d54,.12,.043,.45),
  su25:   style('Su-25','petal',7,5,0x728761,0xd9bd75,0x97acaf,0xbac2b2,0x404e3e,.24,.031,.51),
  a10:    style('A-10C','field',8,5,0x989d96,0xedb346,0x89928f,0xc5cdc6,0x4c5656,.32,.026,.44),
  tornado:style('Tornado IDS','field',10,4,0xc8ccc4,0xc05743,0x969e9d,0xd9d9d2,0x495861,.18,.067,.58),
  f5e:    style('F-5E','satin',6,3,0xd0cdc3,0xdf7050,0xb6c3cd,0xdddcd6,0x63788b,.075,.037,.61),
  viggen: style('AJ 37 Viggen','field',8,3,0x989e86,0xecb943,0x939d8b,0xc9cdba,0x4a5a44,.21,.057,.35),
  kf21:   style('KF-21','facet',9,4,0x8597a6,0x9baebb,0x586370,0xb3c2cd,0x364551,.35,.05,.63),
  mig19:  style('MiG-19S','petal',6,3,0x6e987a,0xe1b662,0xbfc2bf,0xd1cfc2,0x416456,.07,.025,.55),
  mig25:  style('MiG-25PD','petal',11,5,0x497c66,0xe2b14c,0xa0afbb,0xb8c5ca,0x344c44,.18,.062,.49),
  su24:   style('Su-24M','field',9,4,0x648876,0xd2a450,0x92aabc,0xcbd4d7,0x425e57,.14,.054,.55),
  yak38:  style('Yak-38','petal',7,3,0x5b8578,0xe29c60,0x8faebe,0xadbfc9,0x365454,.09,.031,.57),
  su47:   style('Su-47','facet',10,4,0x547764,0xc6ae71,0x373f46,0xa1acb4,0x2b3435,.31,.07,.56),
  f100:   style('F-100D','satin',8,4,0xb7b9b9,0xc36339,0xc3c6c2,0xddd9cc,0x6a7779,.11,.033,.61),
  a4:     style('A-4E','satin',7,3,0xd1d1c8,0xb83d34,0xdadcd6,0xdadcd3,0xb34d44,.16,.042,.56),
  yf23:   style('YF-23','facet',8,4,0x798999,0x849db9,0x495564,0x99adba,0x333c45,.39,.027,.53)
});

function skinAt(gear){
  const meshes=[];
  for(const branch of gear.parent.children){
    if(branch===gear)continue;
    branch.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)meshes.push(o)});
  }
  gear.parent.updateWorldMatrix(true,true);
  const ray=new T.Raycaster(),axis=new T.Vector3(0,1,0);
  return (x,z)=>{
    ray.set(new T.Vector3(x,-4,z),axis);
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  };
}

// Expects the local, unscaled, unposed preview group. Split distinct tyres
// before measuring the bounds. AJ 37 has two separate rings along Z.
export function samples(id,gear){
  if(!Object.hasOwn(skins,id))throw RangeError('Unknown E4/02 exterior: '+id);
  const nodes=gear.children.filter(c=>c.userData.role==='gleg');
  if(nodes.length!==3||!gear.parent)throw Error('Expected a v0 display gear clone');
  const height=skinAt(gear);
  return nodes.map(({position,children},i)=>{
    const {x,y,z}=position,side=Math.sign(x)||1,nose=i===0;
    const twin=(nose&&['mig29','tornado','viggen','mig25','su47'].includes(id))||id==='su24';
    const tandem=!nose&&id==='viggen';
    const rubber=children.find(m=>m.isMesh&&m.material.name==='jet:tire');
    if(!rubber)throw Error('No v0 visual tyre');
    const attr=rubber.geometry.getAttribute('position');
    const boxes=[new T.Box3(),new T.Box3()],v=new T.Vector3();
    for(let j=0;j<attr.count;j++){
      v.fromBufferAttribute(attr,j);
      boxes[Number((twin&&v.x>0)||(tandem&&v.z>0))].expandByPoint(v);
    }
    const centers=boxes.filter(b=>!b.isEmpty()).map(b=>b.getCenter(new T.Vector3()));
    if(centers.length!==(twin||tandem?2:1))throw Error('Wheel layout mismatch: '+id);
    const r=boxes[0].getSize(v).z*.5,ground=y+centers[0].y-r;
    const wx=twin?centers.map(p=>p.x):[0],dz=tandem?0:centers[0].z;
    const rows=tandem?centers.map(p=>p.z):[0];
    // Keep the anchor on the shell when the gear is drawn under a thin edge.
    // Only the trim moves sideways. Tyre centres stay on their original marks.
    const narrow=!nose&&['viggen','mig19','su47'].includes(id);
    const ledge=!nose&&['mig29','su25','a10','kf21','yf23','f5e'].includes(id);
    const inset=!nose&&id==='mig25';
    const shift=twin?0:-side*r*(inset?1.025:.615);
    const ceiling=height(x+shift,z),gap=ceiling-ground-r;
    if(!(gap>0&&r>0))throw Error('Missing exterior or invalid display bounds: '+id);
    const panels=[-1,1].map(sign=>{
      const out=sign===side;
      const d=twin?Math.abs(wx[0])+.42*r+.037:
        inset?r*(out?-.83:1.42):narrow?r*(out?-.245:1.15):
        ledge?r*(out?-.16:id==='a10'?.80:.94):r*(out?.56:.94);
      const zip=nose?-.047:narrow?-.24*r:id==='f5e'?.14:.022;
      const edge=height(x+sign*d,z+zip);
      // The short colour tabs are a local seam treatment, not new body geometry.
      const rise=Math.min(.13,Math.max(-.07,(edge??ceiling)-ceiling+.034));
      return {sign,d,rise,zip};
    });
    return {key:nose?'nose':'main',id,x,z,side,wx,rows,ceiling,ground,gap,r,nose,
      twin,tandem,dz,shift,panels};
  });
}
