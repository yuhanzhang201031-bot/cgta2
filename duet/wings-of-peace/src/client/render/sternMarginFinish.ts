/** Paint and inset shadow marks along the fictional model's rendered aft
 * deck edge. Existing deck plates, safety geometry and simulation stay put. */
import * as T from 'three';
import type { Part } from './kit';

export type DeckPlate = { a:number; b:number; half:number };
export function deckMarginGeometry(plates:readonly DeckPlate[], y:number, inset:number, width:number) {
  const p:number[]=[];
  // At the joins use the narrower of the two deck plates. The painted
  // stripe is then an unbroken ribbon without overhanging the tapered edge.
  for(let i=0;i<plates.length;i++){
    const q=plates[i],edge0=Math.min(q.half,plates[i-1]?.half??q.half),edge1=Math.min(q.half,plates[i+1]?.half??q.half);
    const a=q.a+(i===0?.13:0),b=q.b-(i===plates.length-1?.13:0);
    if(b<=a||Math.min(edge0,edge1)<inset+width)continue;
    for(const side of [-1,1]){
      const P=(x:number,z:number)=>[side*x,y,z];
      const s=P(edge0-inset-width,a),t=P(edge0-inset,a),u=P(edge1-inset,b),v=P(edge1-inset-width,b);
      if(side===1)p.push(...s,...v,...t,...t,...v,...u);
      else p.push(...s,...t,...v,...t,...u,...v);
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(p,3));
  mesh.computeVertexNormals();
  return mesh;
}
export function sternMarginFinish(part:Part,plates:readonly DeckPlate[],top:number,coat:T.Material,white:T.Material) {
  part.add(coat,deckMarginGeometry(plates,top+.021,.15,.63),0x717b83);
  part.add(coat,deckMarginGeometry(plates,top+.024,.12,.038),0xbac1c6);
  part.add(white,deckMarginGeometry(plates,top+.027,.355,.105));
  part.add(coat,deckMarginGeometry(plates,top+.024,.77,.066),0x484d50);
}
