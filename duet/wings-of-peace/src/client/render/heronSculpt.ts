/** Six original, static exterior castings for the fictional Heron transport.
 * Reuses the aircraft's finish and its existing draw buckets; no moving or gameplay parts. */
import * as T from 'three';
import type {Part} from './kit';

// [longitudinal offset, lateral sweep, vertical centre, half-width, half-height].
// Independent stations break the football silhouette: a higher blunt shoulder,
// level lower sill and long, upswept trailing return into the painted fuselage.
type Row=[number,number,number,number,number];
const lower:Row[]=[
  [3.66,-.16,.05,.045,.042],[3.22,-.08,.06,.31,.25],[2.68,-.01,.06,.55,.46],
  [1.76,.036,.03,.695,.565],[.96,.063,-.014,.725,.574],[-.48,.077,-.027,.72,.56],
  [-1.45,.066,-.015,.655,.527],[-2.36,.026,.048,.498,.435],
  [-3.08,-.043,.12,.31,.315],[-3.62,-.132,.214,.096,.118],[-3.84,-.20,.25,.036,.038],
];
const saddle:Row[]=[
  [.48,0,-.06,.035,.035],[.29,0,-.032,.194,.10],[.06,0,.015,.302,.165],
  [-.37,0,.10,.334,.222],[-.84,0,.162,.295,.246],[-1.24,0,.207,.208,.232],
  [-1.66,0,.259,.092,.137],[-1.9,0,.301,.028,.038],
];
const spow=(v:number,e:number)=>Math.sign(v)*Math.abs(v)**e;
function spot(row:Row,a:number,mirror:number,e:number,h=0){
  const [z,x,y,rx,ry]=row;
  return new T.Vector3(mirror*(x+(rx+h)*spow(Math.cos(a),e)),y+(ry+h)*spow(Math.sin(a),e),z);
}
function shell(rows:Row[],slices:number,mirror:number,e:number){
  const p:T.Vector3[]=[],ix:number[]=[];
  for(let j=0;j<rows.length;j++)for(let i=0;i<slices;i++)p.push(spot(rows[j],2*Math.PI*i/slices,mirror,e));
  const face=(a:number,b:number,c:number)=>ix.push(a,mirror>0?b:c,mirror>0?c:b);
  for(let j=1;j<rows.length;j++)for(let i=0;i<slices;i++){
    const a=(j-1)*slices+i,b=(j-1)*slices+(i+1)%slices,c=a+slices,d=b+slices;
    face(a,c,d);face(a,d,b);
  }
  for(const j of [0,rows.length-1]){
    const [z,x,y]=rows[j],q=p.push(new T.Vector3(mirror*x,y,z))-1;
    for(let i=0;i<slices;i++){const a=j*slices+i,b=j*slices+(i+1)%slices;face(q,j?b:a,j?a:b);}
  }
  const g=new T.BufferGeometry().setFromPoints(p);g.setIndex(ix);g.computeVertexNormals();return g;
}
const offset=(g:T.BufferGeometry,x:number,y:number,z:number)=>g.translate(x,y,z);
function blend(a:Row,b:Row,t:number){return a.map((v,i)=>v+(b[i]-v)*t) as Row;}
export function heronLowerCasing(near:Part,far:Part,side:number,z:number,paint:T.Material,joint:T.Material){
  const x=1.77*side,y=-.91;
  near.add(paint,offset(shell(lower,22,side,.76),x,y,z));
  const simple=lower.filter((_,i)=>[0,3,6,10].includes(i));
  far.add(paint,offset(shell(simple,6,side,.76),x,y,z));
  // Inset panel breaks stop under the shoulder; they are neither painted rings
  // nor isolated raised rods. Sample the same stations as the surrounding skin.
  for(const j of [2,6]){
    const p:T.Vector3[]=[],ix:number[]=[];
    for(let i=0;i<11;i++){
      const a=-.91+1.84*i/10, skew=.41+.18*Math.sin(a);
      for(const k of [skew,skew+.032])p.push(spot(blend(lower[j],lower[j+1],k),a,side,.76,.007));
      if(i){const a=2*i-2,b=a+1,c=a+2,d=c+1;ix.push(...(side>0?[a,b,d,a,d,c]:[a,d,b,a,c,d]));}
    }
    const g=new T.BufferGeometry().setFromPoints(p);g.setIndex(ix);g.computeVertexNormals();
    near.add(joint,offset(g,x,y,z));
  }
}
export function heronSaddle(near:Part,far:Part,x:number,y:number,z:number,paint:T.Material){
  near.add(paint,offset(shell(saddle,14,1,.81),x,y,z));
  far.add(paint,offset(shell([saddle[0],saddle[4],saddle[7]],5,1,.81),x,y,z));
}
