/** Two fictional Alpine scenic viewpoints. Art only: all paths and collisions stay in World. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {World} from '../../shared/world';
import {passRuns} from './mountainPass';
import { alpineDressing } from './b4AlpineVillage';

interface Overlook {
  x:number; z:number; dx:number; dz:number; nx:number; nz:number; hand:number;
}
export function alpineOverlooks(w:World):Overlook[] {
  if(w.def.id!=='alpine')return [];
  const anchors=[[685.08,909.95,1],[-1615.07,1023.74,-1]],runs=passRuns(w);
  return anchors.flatMap(([x,z,hand])=>{
    const p=runs.flatMap(r=>r.parts).find(q=>Math.hypot(q.x-x,q.z-z)<.1);
    if(!p)return [];
    const nx=p.dz*hand,nz=-p.dx*hand;
    return [{x:p.x+16*nx,z:p.z+16*nz,dx:p.dx,dz:p.dz,nx,nz,hand}];
  });
}
const color=(hex:number)=>new T.Color(hex);
export function dressAlpineOverlooks(w:World,low=false):T.Group{
  const group=new T.Group();group.name='Alpine roadside overlooks';
  if (w.def.id === 'alpine') group.add(...alpineDressing(w, low));
  if(low)return group;
  const sites=alpineOverlooks(w);if(!sites.length)return group;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
  for(const [i,s] of sites.entries()){
    type P=[number,number,number];
    const coords=(u:number,v:number,y:number):P=>[s.x+u*s.dx+v*s.nx,y,s.z+u*s.dz+v*s.nz];
    const ground=(u:number,v:number)=>{const [x,,z]=coords(u,v,0);return w.heightAt(x,z)};
    const bits:T.BufferGeometry[]=[],position:number[]=[],colors:number[]=[];
    const face=(a:P,b:P,c:P,hex:number)=>{
      const ink=color(hex);if(s.hand<0)[b,c]=[c,b];
      for(const p of [a,b,c]){position.push(...p);colors.push(ink.r,ink.g,ink.b);}
    };
    const angle=Math.atan2(-s.dz,s.dx);
    function box(u:number,v:number,y:number,a:number,b:number,d:number,hex:number,tilt=0){
      const src=new T.BoxGeometry(a,b,d),g=src.toNonIndexed();src.dispose();
      g.deleteAttribute('uv');g.rotateZ(tilt).rotateY(angle).translate(...coords(u,v,y));
      const c=color(hex),n=g.attributes.position.count,p=new Float32Array(n*3);
      for(let j=0;j<n;j++)c.toArray(p,j*3);
      g.setAttribute('color',new T.BufferAttribute(p,3));bits.push(g);
    }

    // Follow the unmodified terrain with an irregular, wet gravel surface.
    const ends=[[-9,-2.3,1.9],[-7.4,-3.45,3.7],[-5.55,-3.62,3.85],[-3.7,-3.75,3.92],
      [-1.8,-3.83,3.85],[0,-3.85,3.81],[1.8,-3.76,3.84],[3.6,-3.72,3.80],
      [5.5,-3.65,3.82],[7.35,-3.39,3.62],[8.9,-2.24,2.13]];
    const pad=ends.map(([u,lo,hi])=>Array.from({length:7},(_,j)=>{
      const v=lo+(hi-lo)*j/6;
      return coords(u,v,ground(u,v)+.065);
    }));
    const grit=[0x8e8b80,0x928c80,0x827e75,0x8c867c,0x9a9183,0x88857d,0x9e9688];
    for(let j=0;j<pad.length-1;j++)for(let k=0;k<6;k++){
      const a=pad[j][k],b=pad[j+1][k],c=pad[j+1][k+1],d=pad[j][k+1];
      face(a,b,c,grit[(13*j+5*k+i)%grit.length]);
      face(a,c,d,grit[(7*j+11*k+3+i)%grit.length]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();bits.push(g);

    // Stone parapet, staggered joints and pale coping; no change to the road rail.
    const stone=[0x5d6061,0x726e67,0x7e817d,0x6e6c65,0x77746b,0x62696c];
    for(let j=0;j<12;j++){
      const u=-6.3+j*1.145,v=3.05;
      for(let row=0;row<3;row++){
        const a=u+(row===1?.21:0),h=ground(a,v);
        box(a,v,h+row*.193+.067,1.124,.181,.47-(row*.052),stone[(j*5+row*3+i)%stone.length]);
      }
      box(u,v,ground(u,v)+.588,1.15,.115,.57,j%3===0?0xb6ae9a:0xaaa89d);
    }

    // Two timber benches looking over the valley. Metal feet are seated separately.
    for(const u of [-3.45,3.45]){
      const v=1.48,h=ground(u,v);
      for(const d of [-.77,.77]){
        const y=ground(u+d,v);
        box(u+d,v,(y+h+.43)*.5,.13,h+.47-y,.36,0x484b4b);
        box(u+d,v-.23,h+.60,.105,.50,.115,0x414747);
      }
      for(let j=0;j<4;j++)box(u,v-.205+j*.13,h+.466,2.02,.055,.115,[0xa27d53,0xaf8a60,0xbe9666,0xa77c52][j]);
      for(let j=0;j<2;j++)box(u,v-.255,h+.70+j*.166,2.02,.145,.071,j?0xb2926e:0xa88561);
    }

    // Trail board: teal enamel, integral top hood, stylized raised ridge and beacon.
    const u=-6.45,v=-1.82,h=ground(u,v);
    for(const d of [-.95,.95]){
      const y=ground(u+d,v);
      box(u+d,v,(y+h+1.91)*.5,.14,h+2.02-y,.18,0x554a39);
      box(u+d,v,y+.068,.24,.23,.23,0x5c6262);
    }
    box(u,v,h+1.48,2.20,.91,.14,0x61513e);
    box(u,v-.09,h+1.48,2.08,.80,.055,0x285756);
    box(u,v,h+1.99,2.36,.095,.38,0x403e36);
    box(u,v-.09,h+2.05,2.44,.065,.40,0x546060);
    // Public trail illustration only, not a route guide or a traversal
    // mechanic. Everything is baked into the same single near-view mesh.
    box(u-.24,v-.121,h+1.44,1.36,.56,.026,0x244d51);
    box(u+.68,v-.121,h+1.44,.399,.56,.026,0x315752);
    box(u,v-.121,h+1.787,1.86,.034,.025,0xbdc8ad);
    box(u,v-.121,h+1.107,1.86,.026,.025,0x739990);
    function stroke(a:number,b:number,c:number,d:number,w:number,hex:number){
      box(u+(a+c)*.5,v-.144,h+(b+d)*.5,Math.hypot(c-a,d-b)+w*.42,w,.012,hex,Math.atan2(d-b,c-a));
    }
    const ridge=[[-.861,1.389],[-.674,1.496],[-.496,1.438],[-.315,1.566],
      [-.163,1.474],[.026,1.622],[.193,1.515],[.372,1.396]];
    for(let j=1;j<ridge.length;j++){
      const [a,b]=ridge[j-1],[c,d]=ridge[j];
      stroke(a,b,c,d,.025,0xd7e0c9);
      stroke(a,b-.092,c,d-.092,.014,0x84aa9f);
    }
    // Abstract contours and small map-key swatches: readable at the bench,
    // with none of the synthetic repeated text used on placeholder signs.
    const stream=[[-.814,1.236],[-.562,1.218],[-.409,1.29],[-.219,1.261],[.006,1.343],[.302,1.294]];
    for(let j=1;j<stream.length;j++)stroke(...stream[j-1] as [number,number],...stream[j] as [number,number],.019,0x8fbdc3);
    for(let j=0;j<3;j++){
      const y=1.579-j*.128;
      box(u+.562,v-.144,h+y,.067,.048,.012,[0xe5ad63,0x8fbdc3,0xd7e0c9][j]);
      box(u+.731,v-.144,h+y,.178,.017,.012,0xa1baaa);
    }
    for(let j=0;j<=i;j++)box(u-.804+j*.118,v-.145,h+1.676,.073,.052,.014,0xe5ad63);
    // Separate galvanized screw heads and a shadow line at the enamel lip.
    for(const x of [-.968,.968])for(const y of [1.152,1.812])
      box(u+x,v-.128,h+y,.037,.037,.017,0xc0c5b9);
    const geometry=mergeGeometries(bits)!;bits.forEach(b=>b.dispose());
    const mesh=new T.Mesh(geometry,mat);
    mesh.name='Alpine · scenic overlook';mesh.userData.alpineOverlook=true;
    mesh.receiveShadow=true;mesh.visible=false;mesh.matrixAutoUpdate=false;group.add(mesh);
  }
  return group;
}
