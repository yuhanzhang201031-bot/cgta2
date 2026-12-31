// Exterior finish only. The simulation still uses the untouched gameplay definitions.
import * as T from 'three';
import type { Ctx } from './models_bb';
import { VESSELS } from './register';
type Vertex=[number,number,number];
/**
 * A plain stencil alphabet for painted pennant numbers. These are geometry on
 * the actual loft, not floating bitmaps or text projected onto the camera.
 */
const signs:Record<string,string>={
 '0':'0,1.4 0,7.6 1.4,9 5.6,9 7,7.6 7,1.4 5.6,0 1.4,0 0,1.4',
 '1':'1,7 4,9 4,0|1,0 7,0',
 '2':'0,7 1.4,9 5.7,9 7,7.6 7,5.7 0,1.1 0,0 7,0',
 '3':'0,8 1.3,9 5.6,9 7,7.7 7,6 5.3,4.6 2.3,4.6|5.3,4.6 7,3.2 7,1.2 5.9,0 1.1,0 0,1.3',
 '4':'5.5,0 5.5,9 4.5,9 0,3 0,2.4 7,2.4',
 '5':'7,9 0,9 0,5.1 5.8,5.1 7,4.1 7,1.4 5.9,0 1,0 0,1.2',
 '6':'6.6,8 5.5,9 2,9 0,7 0,1.4 1.1,0 5.8,0 7,1.4 7,3.8 5.7,5 1.4,5 0,3.5',
 '7':'0,8 0,9 7,9 2.7,0',
 '8':'1.2,9 5.8,9 7,7.7 7,6 5.3,4.5 1.7,4.5 0,6 0,7.7 1.2,9|1.7,4.5 0,3 0,1.1 1,0 6,0 7,1.1 7,3 5.3,4.5',
 '9':'0,1.1 1.5,0 5.6,0 7,1.6 7,7.5 5.6,9 1.4,9 0,7.5 0,5.4 1.4,4.1 5.6,4.1 7,5.7',
 'D':'0,0 0,9 4.6,9 7,7.2 7,2.1 4.8,0 0,0',
 'F':'0,0 0,9 7,9|0,5 5.6,5'
};
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.08,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
const cache=new Map<string,T.BufferGeometry>();
export function hullNumber(c:Ctx) {
 const ref=VESSELS[c.def.id], label=ref?.mark;if(!label)return;
 let meshGeo=cache.get(c.def.id);
 if(!meshGeo){
   const z0=(ref.centre??.363)*c.L;
   const height=Math.min(c.dy(z0)*.325, c.L*.0157);
   const cy=c.dy(z0)*.512;
   const navyUS=c.def.id==='sh_tico'||c.def.id==='burke', pale=c.def.id==='sh_sejong';
   const positions:number[]=[],cols:number[]=[],indices:number[]=[];
   const unit=height/9;
   const spacing=label.includes(' ')?8.9:9.4;
   const length=Array.from(label).reduce((s,v)=>s+(v===' '?4.2:spacing),0)-(spacing-7);
   const shade=new T.Color();
   for(const side of [-1,1]) for(const shadow of [true,false]){
     const ink=shadow?0x24303a:(navyUS?0xd9dce2:pale?0xcbd3dc:0xe4e7e5);
     const weight=shadow?1.36:1.23,offset=shadow?.33:0;
     shade.setHex(ink);
     let xoff=-length/2;
     const point=(x:number,y:number):Vertex=>{
       const z=z0-side*unit*((x+xoff+offset)*(label.length>3?.71:.805)+(pale?(y-4.5)*.13:0));
       const yy=cy+unit*(y-4.5-offset);
       return [side*(c.hb(z,yy)+(shadow?.062:.086)),yy,z];
     };
     for(const glyph of label){
       if(glyph===' '){xoff+=4.2;continue;}
       for(const path of (signs[glyph]??'').split('|')){
         const nodes=path.split(' ').map(v=>v.split(',').map(Number));
         for(let i=1;i<nodes.length;i++){
           const [x,y]=nodes[i-1],[u,v]=nodes[i],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
           const nx=-dy/len*weight*.5,ny=dx/len*weight*.5;
           const div=Math.ceil(len*unit/.37);
           for(let j=0;j<=div;j++){
             const f=j===0?-.24/len:j===div?1+.24/len:j/div;
             const px=x+dx*f,py=y+dy*f,idx=positions.length/3;
             positions.push(...point(px-nx,py-ny),...point(px+nx,py+ny));
             cols.push(shade.r,shade.g,shade.b,shade.r,shade.g,shade.b);
             if(j)indices.push(idx-2,idx,idx-1,idx-1,idx,idx+1);
           }
         }
       }
       xoff+=spacing;
     }
   }
   meshGeo=new T.BufferGeometry();meshGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   meshGeo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
   meshGeo.setIndex(indices);meshGeo.computeVertexNormals();meshGeo.computeBoundingSphere();
   cache.set(c.def.id,meshGeo);
 }
 const group=new T.Group(),mesh=new T.Mesh(meshGeo,paint);
 mesh.name='Paint / '+label;mesh.receiveShadow=true;mesh.userData.pennant=true;mesh.userData.noCast=true;
 group.userData.role='lod';group.add(mesh);c.root.add(group);
 // Keep the painted bow number in the two intermediate tiers as well. It
 // still vanishes on overlaid festival liveries and on the one-draw horizon.
 if(c.def.cls==='cruiser'){
   const alt=group.clone(true);alt.userData.role='lodfar';alt.visible=false;
   c.root.add(alt);
 }
}

