import * as T from 'three';

/** Civic causeway only. This model lives entirely outside the existing roadway.
 * Original baked vertex colours, no added image, network request or frame loop. */
export function metroBridgeEdge(span:number, side:number) {
  const positions:number[]=[], colours:number[]=[], indices:number[]=[];
  const c=new T.Color();
  // Rectangular tapered prism; flat quads share no normals. Width may differ at cap and base.
  function prism(x:number, y0:number,y1:number,z0:number,z1:number,lo:number,hi:number,paint:number) {
    const pts=[
      [x-lo/2,y0,z0],[x+lo/2,y0,z0],[x+lo/2,y0,z1],[x-lo/2,y0,z1],
      [x-hi/2,y1,z0],[x+hi/2,y1,z0],[x+hi/2,y1,z1],[x-hi/2,y1,z1],
    ];
    c.setHex(paint);
    for(const corners of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]]){
      const first=positions.length/3;
      for(const corner of corners){positions.push(...pts[corner]);colours.push(c.r,c.g,c.b);}
      indices.push(first,first+1,first+2,first,first+2,first+3);
    }
  }
  const bays=Math.max(1,Math.round(span/24)), step=span/bays;
  const skirt=[0xa7a59b,0xb2afa3,0xa3a197,0xaeaa9f];
  const trim=[0x60767a,0x647a7c,0x596e73];
  for(let i=0;i<bays;i++){
    const a=-span/2+i*step,b=a+step;
    // Recessed seams between separate plinths read from both the road and the water.
    const joint=i===0?0:.035, end=i===bays-1?0:.035;
    prism(0,.052,.32,a+joint,b-end,.53,.35,skirt[(i*7+1)%skirt.length]);
    // Two lengths of pressed metal, with open air on both sides of the upright.
    prism(-side*.035,.64,.75,a+joint,b-end,.155,.145,trim[(i+1)%3]);
    prism(0,1.065,1.165,a+joint,b-end,.20,.145,0x9daaa8);
    for(let k=0;k<4;k++){
      const z=a+(k+.5)*step/4;
      prism(0,.315,1.071,z-.074,z+.074,.12,.085,0x50616a);
      if(k%2===0){
        // Cast collars read at eye height. Slate bezel, amber tab directed toward the traffic lane.
        prism(0,.32,.395,z-.145,z+.145,.235,.215,0x626e70);
        prism(-side*.082,.785,.99,z-.14,z+.14,.092,.092,0x454f51);
        prism(-side*.134,.825,.957,z-.102,z+.102,.025,.025,0xf0ad45);
      }
    }
  }
  // A distant span only needs the plinth and two continuous rails. Keep both
  // layouts in one owned GPU buffer; selecting an index range adds no draw call.
  const nearCount=indices.length;
  prism(0,.052,.32,-span/2,span/2,.53,.35,0xa9a69c);
  prism(-side*.035,.64,.75,-span/2,span/2,.155,.145,0x60767a);
  prism(0,1.065,1.165,-span/2,span/2,.2,.145,0x9daaa8);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  g.setDrawRange(0,nearCount);g.userData.metroEdge={bays,posts:bays*4,reflectors:bays*2,nearCount,farCount:indices.length-nearCount};
  return g;
}

/** Use distance to the *closest point* on the span, not its midpoint; end
 * approaches must stay detailed. Hysteresis avoids oscillation at a boundary. */
export function metroEdgeLOD(mesh:T.Mesh,span:number){
  const eye=new T.Vector3();let near=true;
  mesh.onBeforeRender=(_r,_s,camera)=>{
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    const dz=Math.max(0,Math.abs(eye.z)-span/2);
    const squared=eye.x*eye.x+eye.y*eye.y+dz*dz;
    const next=squared<(near?300*300:240*240);if(near===next)return;
    near=next;const art=mesh.geometry.userData.metroEdge;
    mesh.geometry.setDrawRange(near?0:art.nearCount,near?art.nearCount:art.farCount);
  };
}
