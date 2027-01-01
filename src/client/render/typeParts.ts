/** Short constructors shared by the per-type panels (typeLayouts.ts, typeLayoutsGlass.ts). */
import type {Inst,Theme} from './galleryCabinFaces';
import type {Gauge,Read} from './typeDials';
import type {Layout} from './instrumentLayouts';
import type {Cab} from './galleryCabinSpecs';
export type TypeLayout=Layout&{theme?:Partial<Theme>;cab?:Partial<Cab>};
export const G='#3f9a4c',R='#d23a28',Y='#d9a21e',B='#3f86c9',WHITE='#f2efe2';
export const gau=(x:number,y:number,r:number,v:Read,min:number,max:number,step:number,label:string,o:Partial<Gauge>={}):Inst=>({k:'gau',x,y,r,v,min,max,step,label,...o});
export const slab=(x:number,y:number,w:number,h:number,text:string,col?:string,lit?:'gear'|'ab'|'brk'|'always'):Inst=>({k:'slab',x,y,w,h,text,col,lit});
export const plate=(x:number,y:number,text:string,size=7,align?:CanvasTextAlign):Inst=>({k:'plate',x,y,text,size,align});
export const sw=(x:number,y:number,n:number,dx=18,guard?:boolean):Inst=>({k:'switches',x,y,n,dx,guard});
export const knb=(x:number,y:number,n:number,dx=26,r=8):Inst=>({k:'knobs',x,y,n,dx,r});
export const lamp=(x:number,y:number,n:number,dx:number,r:number,colors:string,label?:string):Inst=>({k:'lamps',x,y,n,dx,r,colors,label});
/** rows of lettered lamps */
export const bank=(x:number,y:number,w:number,h:number,cols:number,items:[string,string?,('gear'|'ab'|'brk')?][],gap=3):Inst[]=>items.map(([s,c,l],k)=>slab(x+(k%cols)*(w+gap),y+Math.floor(k/cols)*(h+gap),w,h,s,c,l));

