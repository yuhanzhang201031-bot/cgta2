/* Original exterior dressing for the three fictional training halls. Every element is visual only.
 * Origin: floor centre. W20/D22/H7; entrance is -Z, x[-6,6]. No scene, texture or input dependencies. */
import * as T from 'three';

export type PracticeExteriorId = 'workshop' | 'supply' | 'inspection';
type P = [number,number,number];
type P2 = [number,number];
const palettes = {
  workshop:   {index:1, paint:0x5f9b87, ink:0xf3e5bf, facade:0x6d7a7b, panel:0x84908b, window:0x527381},
  supply:     {index:2, paint:0xbd8b43, ink:0xe4f0dd, facade:0x5b747c, panel:0x819391, window:0x537c83},
  inspection: {index:3, paint:0x728dae, ink:0xf6e5d3, facade:0x978d7f, panel:0xb2a999, window:0x546d7b},
} as const;
const font:Record<string,string[]> = {
 '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],'2':['111','001','111','100','111'],'3':['111','001','111','001','111'],
 W:['10001','10001','10101','10101','01010'],O:['0110','1001','1001','1001','0110'],R:['1110','1001','1110','1010','1001'],K:['1001','1010','1100','1010','1001'],
 S:['0111','1000','0110','0001','1110'],T:['111','010','010','010','010'],C:['0111','1000','1000','1000','0111'],H:['1001','1001','1111','1001','1001'],
 E:['111','100','110','100','111'],B:['110','101','110','101','110'],A:['010','101','111','101','101'],Y:['101','101','010','010','010'],
};
const inkDark=0x243038, shadow=0x36444c, trim=0x6a7778, silver=0xb4bbb0, wet=0x535f63;
const face:Record<string,(u:number,v:number,k:number)=>P>={
 // Each surface's u axis reads left-to-right when seen from outside; winding faces outward.
 front:(u,v,k)=>[-u,v,-11-k], left:(u,v,k)=>[-10-k,v,u], right:(u,v,k)=>[10+k,v,-u], back:(u,v,k)=>[u,v,11+k]
};
export function buildPracticeExterior(id: PracticeExteriorId): T.Mesh<T.BufferGeometry,T.MeshLambertMaterial> {
  const a=palettes[id], pts:number[]=[], cols:number[]=[], idx:number[]=[], colors=new Map<number,T.Color>();
  function quad(p:P,q:P,r:P,s:P,c:number){
    let col=colors.get(c);if(!col){col=new T.Color(c);colors.set(c,col);}
    const n=pts.length/3;for(const v of [p,q,r,s]){pts.push(...v);cols.push(col.r,col.g,col.b);}idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  function tile(side:string,x:number,y:number,w:number,h:number,k:number,c:number){
    const t=face[side];quad(t(x,y,k),t(x+w,y,k),t(x+w,y+h,k),t(x,y+h,k),c);
  }
  // A folded tray has front, shadowed returns and a pale upper lip, all in one draw.
  function tray(side:string,x:number,y:number,w:number,h:number,base:number,deep:number,c:number){
    const t=face[side], k=base+deep;
    tile(side,x,y,w,h,k,c);
    quad(t(x,y,base),t(x+w,y,base),t(x+w,y,k),t(x,y,k),shadow);
    quad(t(x+w,y,base),t(x+w,y+h,base),t(x+w,y+h,k),t(x+w,y,k),trim);
    quad(t(x+w,y+h,base),t(x,y+h,base),t(x,y+h,k),t(x+w,y+h,k),silver);
    quad(t(x,y+h,base),t(x,y,base),t(x,y,k),t(x,y+h,k),shadow);
  }
  // A front-face line can be oblique; no stroke or texture asset is needed.
  function stroke(p:P2,q:P2,w:number,k:number,c:number){
    const h=Math.hypot(q[0]-p[0],q[1]-p[1]);if(!h)return;
    const dx=-(q[1]-p[1])*w/(2*h),dy=(q[0]-p[0])*w/(2*h),t=face.front;
    quad(t(p[0]-dx,p[1]-dy,k),t(q[0]-dx,q[1]-dy,k),t(q[0]+dx,q[1]+dy,k),t(p[0]+dx,p[1]+dy,k),c);
  }
  function text(s:string,cx:number,base:number,unit:number,k:number,c:number){
    const glyphs=[...s].map(ch=>font[ch]),len=glyphs.reduce((n,g)=>n+g[0].length+1,-1);
    let x=cx-len*unit/2;
    for(const g of glyphs){g.forEach((row,j)=>{for(let i=0;i<row.length;){if(row[i]==='0'){i++;continue;}
      let e=i+1;while(e<row.length&&row[e]==='1')e++;
      tile('front',x+i*unit,base+(4-j)*unit,(e-i)*unit,unit,k,c);i=e;}});
      x+=(g[0].length+1)*unit;}
  }
  // Walls are supplied by the parent; don't wrap a second opaque shell around its door.
  for(const u of [-9.85,6.22]){
    tray('front',u,.03,3.63,6.76,.29,.07,a.facade);
    tile('front',u,.11,3.63,.36,.366,wet);
    for(let i=1;i<=4;i++)tile('front',u+i*.73,.54,.037,5.7,.373,shadow);
    for(let i=1;i<=2;i++)tile('front',u,.53+i*1.84,3.63,.040,.375,trim);
    tray('front',u,6.35,3.63,.18,.28,.35,inkDark);
    tile('front',u,6.43,3.63,.09,.638,a.paint);
    // Discrete discoloured runoff accents and kick plates.
    for(const [i,h] of [.28,.42,.20].entries())tile('front',u+.21+i*.09,.46,.047,h,.378,wet);
    tray('front',u+.27,.62,3.02,.16,.36,.065,trim);
  }
  // Different signage silhouette and colour per hall; “WORK”, “STOCK”, “CHECK”.
  tray('front',-9.59,3.03,3.12,2.55,.365,.09,inkDark);
  tile('front',-9.54,5.36,3.02,.19,.46,a.paint);
  tile('front',-9.44,3.21,2.81,.041,.46,a.paint);
  text('0'+a.index,-8.03,3.91,.225,.466,a.ink);
  text(id==='workshop'?'WORK':id==='supply'?'STOCK':'CHECK',-8.03,3.39,.078,.465,0xd8ddd3);
  // Right-hand pictogram: wheel, parcel, or inspection loupe outlined in enamel.
  tray('front',7.13,4.08,1.74,1.74,.367,.115,a.paint);
  const icon=(x:number,y:number):P2=>[8+x,4.95+y];
  const line=(x:number,y:number,xx:number,yy:number,w=.092)=>stroke(icon(x,y),icon(xx,yy),w,.49,a.ink);
  function ring(x:number,y:number,r:number,segments:number,w:number){for(let i=0;i<segments;i++){const t=i*Math.PI*2/segments,t2=(i+1)*Math.PI*2/segments;line(x+Math.cos(t)*r,y+Math.sin(t)*r,x+Math.cos(t2)*r,y+Math.sin(t2)*r,w);}}
  if(id==='workshop'){
    ring(0,0,.37,10,.115);for(let j=0;j<6;j++){const t=j*Math.PI/3;line(Math.cos(t)*.31,Math.sin(t)*.31,Math.cos(t)*.52,Math.sin(t)*.52,.125);}ring(0,0,.105,6,.076);
  }else if(id==='supply'){
    line(-.49,.23,0,.49);line(0,.49,.49,.23);line(.49,.23,0,-.04);line(0,-.04,-.49,.23);
    line(-.49,.23,-.49,-.24);line(-.49,-.24,0,-.5);line(0,-.5,.49,-.24);line(.49,-.24,.49,.23);line(0,-.04,0,-.5);
  }else{ring(-.13,.11,.32,12,.105);line(.08,-.1,.48,-.48,.14);line(-.28,.12,-.17,.02,.065);line(-.17,.02,.02,.22,.065);}
  // A deep horizontal service vent and a folded sill: shadow stays readable in poor light.
  tray('front',6.71,1.22,2.66,1.2,.368,.09,inkDark);
  for(let i=0;i<5;i++)tray('front',6.83,1.33+i*.203,2.42,.082,.457,.075,trim);
  tray('front',6.58,1.10,2.92,.10,.367,.24,silver);
  // Long side elevations. Deep recess/framing, alternate window rhythm by building.
  for(const side of ['left','right']){
    tile(side,-10.94,.03,21.88,.45,.305,wet);
    tray(side,-10.94,6.7,21.88,.18,.29,.135,shadow);
    tile(side,-10.94,6.76,21.88,.061,.429,a.paint);
    for(let i=0;i<6;i++){
      const u=-10.93+i*3.65;
      tray(side,u,.55,3.57,5.89,.30,.045,i%3===0?a.panel:a.facade);
      tile(side,u+.07,.68,.038,5.65,.352,trim);
      if(id==='workshop'||(i%3!==(id==='supply'?1:0))){
        tray(side,u+.29,3.05,3,1.91,.348,.07,inkDark);
        for(let j=0;j<3;j++){
          tile(side,u+.39+j*.95,3.23,.84,1.54,.422,a.window);
          tile(side,u+.39+j*.95,4.61,.84,.14,.426,0x82959a);
        }
        tray(side,u+.19,2.94,3.22,.075,.339,.20,silver);
      }else{
        for(let j=0;j<(id==='supply'?4:2);j++)tile(side,u+.36,2.24+j*.31,2.84,.067,.354,trim);
      }
    }
  }
  // Back panels complete an oblique walkaround; no hidden entrances or physics.
  for(let i=0;i<4;i++){
    const u=-9.88+i*4.95;
    tray('back',u,.55,4.78,5.88,.30,.045,i%2?a.facade:a.panel);
    for(let j=0;j<2;j++)tile('back',u+.1,.70+j*2.77,4.58,.042,.352,shadow);
  }
  tray('back',-9.88,6.7,19.76,.16,.29,.128,shadow);
  // Flush paint outside the entrance; no curb, concrete or collidable meshes.
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=s*7.57,z=-11.92-i*.75,y=.045,w=.105,h=.47;
    quad([x-w,y,z-h/2],[x-w,y,z+h/2],[x+w,y,z+h/2],[x+w,y,z-h/2],i===0?a.paint:0xcfcfc0);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));
  mesh.name='Training facade / '+id;mesh.receiveShadow=true;mesh.raycast=()=>{};return mesh;
}
