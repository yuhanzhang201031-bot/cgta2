import * as T from 'three';
/** Original, fictional tide-pool diorama for a noncombat arcade sightseeing course. */
export function larkTidepool(){
 const g=new T.Group();g.name='Lark tidepool coast · C';
 const pos:number[]=[],col:number[]=[];
 const tri=(a:number[],b:number[],c:number[],hex:number)=>{
  const ink=new T.Color(hex);pos.push(...a,...b,...c);for(let i=0;i<3;i++)col.push(ink.r,ink.g,ink.b);
 };
 const quad=(a:number[],b:number[],c:number[],d:number[],hex:number)=>{tri(a,b,c,hex);tri(a,c,d,hex);};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,side:number,top:number)=>{
  const p=[[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]],q=p.map(a=>[a[0],y+h,a[2]]);
  quad(q[0],q[1],q[2],q[3],top);for(let i=0;i<4;i++)quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],side);
 };
 // Tidal ribbon follows an uneven bluff. Water bands have varying width and tones.
 const n=29;
 const width=(i:number)=>.05+.95*Math.pow(Math.max(0,Math.sin(Math.PI*i/n)),.54)*(.94+.06*Math.sin(i*.77));
 for(let i=0;i<n;i++){
  const shore=(k:number)=>[-49+2.9*Math.sin(k*.51)+.8*Math.cos(k*1.74),-15+3.05*k];
  const [x,z]=shore(i),[xx,zz]=shore(i+1),y=.041;
  const e=width(i),f=width(i+1);
  for(const [inner,outer,hex] of [[0,1.15,0xbac2ab],[1.15,3.35,0x689d95],[3.35,9.6,0x45848a],[9.6,24,0x3c6d78]]){
   quad([x-inner*e,y,z],[xx-inner*f,y,zz],[xx-outer*f,y,zz],[x-outer*e,y,z],hex);
  }
  const outer=x-24*e,far=xx-24*f;
  quad([outer,y,z],[far,y,zz],[far-.48,.12,zz],[outer-.48,.12,z],0xa0a28b);
  quad([outer-.48,.12,z],[far-.48,.12,zz],[far-1.7,.23,zz],[outer-1.7,.23,z],i%3?0x7d8b71:0x899276);
  const h=.9+.75*(1+Math.sin(i*.49)),hh=.9+.75*(1+Math.sin((i+1)*.49));
  quad([x,y,z],[xx,y,zz],[xx+.65,hh,zz],[x+.65,h,z],i%3?0x8d8073:0x9a8975);
  quad([x+.65,h,z],[xx+.65,hh,zz],[xx+2.4,.075,zz],[x+2.4,.075,z],i%3?0xad9e7d:0xb5a884);
  if(i%3!==1)quad([x-2.5,.06,z+.38],[x-2.4,.06,z+1.45],[x-2.53,.06,z+1.65],[x-2.7,.06,z+.48],0xc7d7c5);
 }
 // Short tabletop observation deck and a warm striped weather pole behind the C marker.
 for(const x of [-42.35,-39.65])for(const z of [25.1,29.6])box(x,0,z,.27,1.5,.27,0x5e5141,0x857158);
 for(let k=0;k<10;k++)box(-41,1.43,24.92+k*.55,3.28,.18,.5,0x816947,k%2?0xab906c:0xb49974);
 for(let k=0;k<4;k++)box(-42.45,1.58+k*.52,29.8,.19,.53,.19,k%2?0xf5e4bd:0xa35439,k%2?0xf5e4bd:0xa35439);
 tri([-42.45,3.68,29.8],[-41.12,3.42,29.89],[-42.45,3.19,29.8],0xce6b47);
 // Two steps, the rail and the ladder make the deck read as a person-sized viewpoint.
 box(-38.96,.1,26.35,.7,.40,2.0,0x7f7158,0x9d8b68);box(-39.40,.1,26.35,.53,.85,2.0,0x897658,0xa08e6a);
 for(const z of [25.05,27.35,29.72])box(-42.5,1.60,z,.11,.88,.11,0x78694f,0xae9c77);
 box(-42.5,2.38,27.38,.14,.13,4.89,0x8d7e5f,0xb9a884);
 box(-42.5,1.98,27.38,.10,.09,4.89,0x7e7158,0xa39373);
 // Irregular sedge and wrack on the dry lip; all blades share the ground draw.
 for(let k=0;k<60;k++){
  const i=2+(k*17%25),z=-15+3.05*i+Math.sin(k*4.11),x=-49+2.9*Math.sin(i*.51)+.8*Math.cos(i*1.74);
  const px=k%3===0?x-24*width(i)-2-(k%5)*.33:x+2.3+(k%5)*.72;
  const py=k%3===0?.23:.095;
  for(let j=0;j<5;j++){const u=Math.sin(j*1.83+k)*.24,v=Math.cos(j*1.63+k)*.24,h=.36+((k*7+j*13)%11)*.049;
   tri([px+u-.07,py,z+v],[px+u+.07,py,z+v+.06],[px+u+.17,py+h,z+v+.11],j%2?0x7a8259:0x929069);}
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3));geom.computeVertexNormals();geom.computeBoundingSphere();
 const surface=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide}));surface.name='Shoreline, bluff and lookout';g.add(surface);
 const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x897f6f,flatShading:true,roughness:.96}),18);
 const o=new T.Object3D();for(let i=0;i<18;i++){const z=-8+(i*19%69);const x=-52.6+2*Math.sin(z*.17)-(i*5%8);
 o.position.set(x,.10+(i%3)*.07,z);o.scale.set(1.1+(i%4)*.55,.6+(i%3)*.32,.89+(i%5)*.33);o.rotation.set(.14,i*.86,.2*Math.sin(i));o.updateMatrix();rocks.setMatrixAt(i,o.matrix);}
 rocks.name='Tidepool scattered stones';g.add(rocks);return g;
}
