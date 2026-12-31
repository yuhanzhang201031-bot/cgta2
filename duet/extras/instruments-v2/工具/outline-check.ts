import {LAYOUTS} from '../src/client/render/instrumentLayouts';
import {box} from '../src/client/render/galleryCabinFaces';
import {outlineOf} from '../src/client/render/galleryPanel3d';
const inside=(p:[number,number][],x:number,y:number)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [xi,yi]=p[i]!,[xj,yj]=p[j]!;if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;};
for(const [id,l] of Object.entries(LAYOUTS)){if(!l.shape)continue;const polys=outlineOf(l.shape,l.plates??[]);
 for(const i of l.inst){const [x0,y0,x1,y1]=box(i);const ok=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]].every(([x,y])=>polys.some(p=>inside(p,x!,y!)));if(!ok)console.log(id,'outside',i.k,i.x,i.y);}
 console.log(id,'checked',l.inst.length);}
