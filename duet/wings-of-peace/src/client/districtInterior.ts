import * as T from 'three';

/** Fictional unarmed service yard. All parts use floor-centred coordinates; the
 * middle 12.4 game units stay empty for the tracked practice vehicle. */
export type DistrictInteriorId='workshop'|'supply'|'inspection';
type Shape='box'|'round'|'lamp';
type Part={m:T.Matrix4,c:number};
const steel=0x405660, joint=0x293e46, pewter=0xa4aca5, cream=0xe4d8b4, timber=0xb58a5f;
const tones={workshop:0xd59150,supply:0x81a797,inspection:0x73adbf} as const;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

/** One instanced batch per solid type and one unlit batch for the light strips;
 * no external models/textures, lights, or per-frame callbacks. */
export function createDistrictInterior(id:DistrictInteriorId):T.Group{
  const group=new T.Group();group.name='district-interior-'+id;
  const buckets:Record<Shape,Part[]>={box:[],round:[],lamp:[]};
  const tint=tones[id];
  const add=(s:Shape,x:number,y:number,z:number,a:number,b:number,d:number,c:number,q?:T.Quaternion)=>{
    const m=new T.Matrix4().compose(V(x,y,z),q??new T.Quaternion(),V(a,b,d));
    buckets[s].push({m,c});
  };
  for (const side of [-1,1]) {
    const X=(u:number)=>side*(9.5-u); // u grows inwards from the side wall
    const box=(u:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
      add('box',X(u),y,z,w,h,d,c);
    };
    const strip=(u:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
      add('lamp',X(u),y,z,w,h,d,c);
    };
    const rod=(u:number,y:number,z:number,u2:number,y2:number,z2:number,r:number,c:number)=>{
      const a=V(X(u),y,z),b=V(X(u2),y2,z2),delta=b.clone().sub(a);
      const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize());
      add('round',(a.x+b.x)*.5,(y+y2)*.5,(z+z2)*.5,r*2,delta.length(),r*2,c,q);
    };
    // A continuous dado, piers set out with a consistent bay rhythm, and short
    // light fixtures. Warm brackets pick up the workshop hue, cold task lights
    // distinguish the survey bay even without its HUD/mission label.
    box(.06,1.0,0,.10,1.94,19.7,side<0?0x81908c:0x778788);
    box(.13,.16,0,.18,.28,19.84,joint);
    box(.135,1.94,0,.11,.115,19.76,tint);
    box(.13,3.75,0,.10,.10,19.25,pewter);
    for(const z of [-8.95,-2.96,3.03,9]){
      box(.24,3.36,z,.27,6.52,.22,steel);box(.35,.25,z,.44,.46,.49,steel);
      box(.31,6.36,z,.39,.24,1.3,pewter);
    }
    for(const z of [-5.95,0,6]){
      box(.39,4.97,z,.40,.22,2.44,joint);
      strip(.55,4.90,z,.12,.075,2.2,id==='workshop'?0xffddac:0xd3f0f2);
    }
    // Colored enamel signage with embossed tally marks (one/two/three) and
    // a tactile lip makes each building identifiable even without color.
    box(.26,3.2,-7.55,.14,1.02,2.15,joint);
    box(.35,3.24,-7.55,.13,.79,1.94,tint);
    const count=id==='workshop'?1:id==='supply'?2:3;
    for(let i=0;i<count;i++)box(.428,3.24,-7.55+(i-(count-1)/2)*.38,.025,.51,.14,cream);
    if(id==='workshop'){
      // Bench with apron, drawer fronts, wire handles and inset rubber lining.
      for(const z of [-5.95,.15]){
        box(1.30,1.16,z,1.72,.18,4.64,timber);
        box(1.38,1.28,z,1.10,.05,3.83,0x526363);
        for(const dz of [-1.98,1.98])for(const u of [.61,2.0]){
          box(u,.56,z+dz,.16,1.12,.16,steel);box(u,.085,z+dz,.28,.17,.30,joint);
        }
        box(1.72,.72,z+.68,.59,.68,1.59,0x697b78);
        for(const dy of [.50,.79]){
          box(2.035,dy,z+.68,.07,.245,1.45,steel);
          box(2.09,dy+.04,z+.68,.07,.06,.59,pewter);
        }
        box(.40,2.15,z,.20,1.28,3.87,0x5b6b69);
        for(let k=0;k<7;k++){
          const p=z-1.44+k*.47, h=.26+(k%3)*.095;
          box(.53,2.59,p,.12,.08,.20,timber);
          box(.55,2.51-h/2,p,.10,h,.074,k%2?cream:pewter);
        }
      }
      // Cable reel on two triangular supports; flanges and hub change the silhouette.
      const z=5.68;
      for(const u of [.85,2.05]){
        rod(u,.13,z-.98,u,1.29,z,.084,steel);rod(u,.13,z+.98,u,1.29,z,.084,steel);
        box(u,.10,z,.21,.19,2.18,joint);
      }
      rod(.72,1.3,z,2.15,1.3,z,.12,pewter);
      rod(.89,1.3,z,.99,1.3,z,1.02,tint);rod(1.90,1.3,z,2.0,1.3,z,1.02,tint);
      rod(.99,1.3,z,1.90,1.3,z,.74,joint);
      for(let k=0;k<6;k++)rod(1.04+k*.15,1.3,z,1.10+k*.15,1.3,z,.78,0x53666a);
      rod(1.99,1.3,z,2.10,1.3,z,.34,steel);
    }else if(id==='supply'){
      // Open pallet rack: shelf gaps and staggered cartons read in silhouette.
      for(const center of [-4.55,4.47]){
        for(const u of [.52,2.06])for(const z of [-3.05,3.05]){
          box(u,2.04,center+z,.15,4.08,.16,steel);box(u,.15,center+z,.28,.27,.31,joint);
        }
        for(const y of [.46,2.13,3.81]){
          box(1.28,y,center,1.73,.10,6.28,timber);
          box(2.05,y-.09,center,.16,.18,6.34,tint);
        }
        for(const dz of [-3.02,3.02])rod(.53,.50,center+dz,2.04,3.77,center+dz,.067,steel);
        for(let row=0;row<2;row++)for(let i=0;i<3;i++){
          if(row===1&&i===(side<0?1:2))continue;
          const y=row?2.18:.51,h=.49+((i+row+(side+1)/2)%3)*.21,p=center-2.10+i*2.04;
          const base=[0xc4af84,0xad8664,0xa29c79][(i+row)%3];
          box(1.37,y+h/2,p,1.06,h,1.49,base);
          box(1.37,y+h+.018,p,1.07,.036,.18,cream);
          box(1.916,y+h/2,p,.037,h,.18,cream);
          box(1.92,y+h*.53,p+.4,.039,.18,.27,0xe3dfcb);
        }
      }
    }else{
      // A survey booth on one rail and alternating scale boards with opposing
      // score marks. Nothing spans the drive aisle, even high overhead.
      const z=side<0?2.12:-.62;
      box(1.29,.15,z,2.40,.28,4.28,steel);
      box(1.28,.96,z,2.15,1.4,3.94,0x6b939e);
      box(1.29,1.74,z,2.24,.15,4.01,cream);
      box(.69,2.31,z,.19,.97,2.62,joint);
      box(.81,2.31,z,.08,.73,2.42,0x42616a);
      for(let k=0;k<5;k++){
        const h=.14+(k%3)*.12;
        strip(.86,2.01+h/2,z-.81+k*.32,.025,h,.12,k===3?0xe6ba6c:0xb3dcd5);
      }
      for(const dz of [-1.44,1.44]){
        rod(.56,1.79,z+dz,.56,2.84,z+dz,.064,pewter);
        rod(.53,2.83,z+dz,1.20,2.83,z+dz,.078,pewter);
        strip(1.20,2.79,z+dz,.13,.07,.30,0xf9e6b7);
      }
      for(const pos of [-7.65,6.78]){
        const u=1.52;
        box(u,.09,pos,.96,.17,1.44,steel);
        box(u,2.14,pos,.24,4.12,.95,cream);
        for(let j=0;j<9;j++){
          const d=j%2?.28:.47;
          box(u+.14,.53+j*.40,pos+.35-d/2,.06,.093,d,j%2?joint:0x9a6447);
        }
        box(u,4.22,pos,.42,.115,1.11,tint);
      }
    }
  }
  for(const key of ['box','round','lamp'] as const){
    const parts=buckets[key];if(!parts.length)continue;
    const geo=key==='round'?new T.CylinderGeometry(.5,.5,1,12):new T.BoxGeometry();
    const mat=key==='lamp'?new T.MeshBasicMaterial({color:0xffffff}):
      new T.MeshStandardMaterial({color:0xffffff,roughness:key==='round'?.63:.83,metalness:key==='round'?.16:.06});
    const mesh=new T.InstancedMesh(geo,mat,parts.length);mesh.name=id+'-'+key;
    const color=new T.Color();
    for(let i=0;i<parts.length;i++){
      mesh.setMatrixAt(i,parts[i].m);mesh.setColorAt(i,color.setHex(parts[i].c));
    }
    mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
  }
  return group;
}
