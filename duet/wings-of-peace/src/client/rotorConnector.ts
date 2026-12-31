import * as T from 'three';

type Pad={readonly x:number;readonly z:number};

/** Static artwork for a fictional civil training range. */
export function rotorConnector(a:Pad,b:Pad){
 const length=Math.hypot(b.x-a.x,b.z-a.z),g=new T.Group();
 g.name='Rotor pad connector';
 g.position.set((a.x+b.x)*.5,0,(a.z+b.z)*.5);
 g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
 const mesh=(name:string,parts:number[],p:number[],colors:number[])=>{
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(parts);geo.computeVertexNormals();
  const o=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));o.name=name;g.add(o);
 };
 let faces:number[]=[],p:number[]=[],colors:number[]=[];
 const rect=(x0:number,x1:number,z0:number,z1:number,y:number,hex:number)=>{
  const i=p.length/3,c=new T.Color(hex);
  p.push(x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0);
  faces.push(i,i+1,i+2,i,i+2,i+3);
  for(let j=0;j<4;j++)colors.push(c.r,c.g,c.b);
 };
 const end=length*.5-7; // Each end tucks under the existing landing pad.
 rect(-4.7,4.7,-end,end,-.021,0x756a56);
 rect(-3.5,3.5,-end,end,-.012,0x35434a);
 mesh('Connector paving',faces,p,colors);
 faces=[];p=[];colors=[];
 const marks=end-6; // Leave the existing pad entrances visually clear.
 for(const x of [-3.04,3.04])rect(x-.078,x+.078,-marks,marks,.003,0xd4cabb);
 for(let d=-18;d<=18;d+=6)rect(-.12,.12,d-.88,d+.88,.003,0xeee8d5);
 mesh('Connector pavement paint',faces,p,colors);
 return g;
}
