/**
 * A final layer of illustration on the *visible* hull only. Port and
 * starboard use the same local deck loft as the game art. A key describes
 * (a) the runs of recesses, (b) scupper spacing, (c) a rubbing strake.
 * Stations are layout marks in artwork, not survey measurements.
 */
import * as T from 'three';
import {clearTrim} from './boatyard';
import type {Ctx}from './models_bb';
import {MAT,box}from './kit';

type Pattern=[number,number,number,number,number,number];
const motif:Record<string,Pattern>={
 iowa:[-.257,.179,11,3,2.34,.228],yamato:[-.227,.202,9,5,1.32,.394],
 bismarck:[-.291,.251,13,5,2.21,.326],richelieu:[-.332,.117,14,4,2.68,.156],
 kgv:[-.242,.179,10,3,2.01,.288],sodak:[-.209,.214,12,3,2.61,.239],
 vanguard:[-.307,.163,16,4,1.95,.362],littorio:[-.246,.145,10,5,1.78,.211],
 montana:[-.23,.234,15,3,2.25,.35],h39:[-.28,.265,18,4,2.49,.41],
 burke:[-.243,.082,6,2,2.44,.186],type055:[-.231,.146,5,2,1.81,.271],
 type45:[-.272,.119,6,3,2.33,.189],kirov:[-.241,.17,13,3,1.75,.211],
 atago:[-.15,.112,7,3,1.83,.155],fremm:[-.254,.038,4,2,2.14,.242],
 sh_tico:[-.149,.179,7,2,2.58,.215],sh_sejong:[-.263,.149,8,2,1.64,.271],
 sh_sachsen:[-.252,.027,4,3,2.12,.186],sh_sundog:[-.205,.165,9,3,2.51,.441],
 sh_petrel:[-.313,.172,6,5,2.74,.241],sh_solace:[-.263,.237,12,4,2.37,.527],
 sh_vesper:[-.267,.209,16,3,2.02,.564],sh_auriga:[-.306,.14,7,4,2.49,.411],
 sh_headland:[-.23,.257,11,4,2.18,.397]
};
export function quayside(c:Ctx){
 const {id,cls}=c.def, style=motif[id];
 if(!style)return;
 const [a,b,count,gap,base,weight]=style;
 const {L,hb,dy,dp,camo}=c;
 const historic=cls==='battleship',original=id.startsWith('sh_')&&!['sh_tico','sh_sejong','sh_sachsen'].includes(id);
 const pts:number[]=[],rgb:number[]=[],ix:number[]=[];
 const palette=new Map<number,T.Color>();
 for(const side of [-1,1]){
  // Follow the actual flared skin instead of flat decals floating off a bow.
  function vertex(z:number,y:number,d:number,k:number){
   let col=palette.get(k);
   if(!col){col=new T.Color(k);palette.set(k,col);}
   pts.push(side*(hb(z,y)+d),y,z);rgb.push(col.r,col.g,col.b);
  }
  function patch(z0:number,z1:number,y0:number,y1:number,h0:number,h1:number,d:number,color:number){
   const n=pts.length/3;
   vertex(z0,y0,d,color);vertex(z1,y1,d,color);
   vertex(z1,y1-h1,d,color);vertex(z0,y0-h0,d,color);
   if(side>0)ix.push(n,n+1,n+2,n,n+2,n+3);else ix.push(n,n+2,n+1,n,n+3,n+2);
  }
  const segment=(z:number,w:number,offset:number,h:number,d:number,k:number)=>{
   const z0=z-w/2,z1=z+w/2;patch(z0,z1,dy(z0)-offset,dy(z1)-offset,h,h,d,k);
  };
  // Broken row of narrow insets. Historic hulls have a small raised lip;
  // the six original expedition hulls get elongated smoked-glass ports.
  for(let j=0;j<count;j++){
   if(j%gap===gap-1)continue;
   const z=(a+(b-a)*(j+.25)/count)*L, w=original?2.93:historic?.84:1.47;
   const h=original?.67:historic?.46:.38;
   if(!clearTrim(id,L,z,w*.5+.15))continue;
   if(cls==='cruiser'&&Math.abs(z/L-(id==='sh_tico'?-.343:id==='sh_vesper'?-.274:-.322))<.021+w/(2*L))continue;
   segment(z,w+.18,base-.067,h+.143,.087,0xa6abb3);
   segment(z,w,base,h,.129,original?0x3f637a:0x596879);
   if(historic||original)segment(z,w-.031,base+.037,.093,.145,0xcdd0d2);
  }
  // The strake dies into the side. Change the values over the run, not
  // the saturation of the entire paint, to keep custom skins legible.
  const n=historic?29:23;
  for(let i=0;i<n;i++){
   const q=(j:number)=>((a-.074)+(b-a+.111)*j/n)*L;
   const h=(j:number)=>weight*Math.pow(Math.max(0,Math.sin(Math.PI*j/n)),.44);
   const y=(j:number)=>Math.min(base+.21,dy(q(j))*.36)+Math.max(0,j/n-.701)*.62;
   patch(q(i),q(i+1),y(i),y(i+1),h(i),h(i+1),.086,historic?0xb6bdc4:0xc9d1d6);
   patch(q(i),q(i+1),y(i)-h(i),y(i+1)-h(i+1),h(i)*.4,h(i+1)*.4,.091,0x858c92);
  }
  // Short shelf, capped posts and an inset grab rail, all above the
  // old gangway layer. No separate materials or draw calls.
  if(historic||original){
    const z=a*L,y=dy(z),span=original?4.38:3.78,x=side*(hb(z,y)+.114);
    dp.add(camo,box(.827,.157,span).translate(x,y-.08,z),0xd7dbe0);
    dp.add(MAT.steel(),box(.085,.083,span).translate(x+side*.38,y+.82,z));
    for(const j of [-1,0,1])dp.add(camo,box(.093,.86,.091).translate(x+side*.38,y+.414,z+j*span*.48));
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(ix);g.computeVertexNormals();
 dp.add(camo,g);
 c.root.userData.quayside={id,style:style.join('/'),triangles:ix.length/3};
}
