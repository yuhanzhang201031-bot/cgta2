import * as T from 'three';

/** Closed cosmetic boulder for Desert Frontier. Retains the stock instance
 * radius, placement, draw batches and triangle budget; it is not a collider. */
export function sandstoneRock(hex:number){
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,colors=new Float32Array(p.count*3);
 const rock=new T.Color(hex),face=new T.Color(),sand=new T.Color(0xbd9367),seam=new T.Color(0x755042);
 const clean=(x:number)=>Math.round(x*1e6)*1e-6;
 for(let i=0;i<p.count;i++){
  // The same point belongs to several non-indexed triangles. Distorting
  // each occurrence independently opens seams even at ordinary camera range.
  const x=clean(p.getX(i)),y=clean(p.getY(i)),z=clean(p.getZ(i));
  const theta=Math.atan2(z,x),bend=Math.cos(3*theta+.62)*.091*(1-y*y);
  const radius=.989+bend+.041*Math.sin(2.81*x-1.67*y+3.11*z);
  const X=x*radius+.055*y,Z=z*(radius-.031)+.063*y;
  const Y=.70*y*(1+.07*Math.sin(2.2*x+.4*z))-.065*Math.max(0,y)**2+.121*X;
  p.setXYZ(i,X,Y,Z);
  const level=Y+.134*X-.094*Z+.028*Math.sin(4.3*Z+1.7*X);
  // Broad, aligned bands are visible with the low-poly mesh, even without
  // vertex-normal detail or a new texture. Keep narrow streaks subdued.
  const grain=.5+.5*Math.sin(18*level+.31*Math.cos(5.7*X-4.3*Z));
  const bed=.5+.5*Math.sin(8.5*level-1.16);
  face.copy(rock).lerp(sand,.12+.37*bed+.12*grain).lerp(seam,.24*(1-bed)**2);
  face.toArray(colors,3*i);
 }
 g.computeVertexNormals();
 // Keep the small faceted planes rather than rounding the stratified boulder.
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 g.name='closed desert sandstone';
 return g;
}
