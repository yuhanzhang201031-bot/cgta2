'use strict';
const cube=new T.BoxGeometry(),post=new T.CylinderGeometry(.5,.5,1,9),solid=new T.MeshLambertMaterial();
const iron=0x303d40,ivory=0xf7e6c9,ochre=0xcdac83,wood=0x76462c;
const walls=[0xefd9b1,0xc07e57,0xecc598,0xf3e5cb,0xeaa77b,0xf1ecda,0xf7d8ae,0xf6f1eb,0xdabc9b,0xf0c179,0xf3b596,0xa4beb3];
const trims=[0x226063,0x344e55,0x4e7163,0x446d81,0x9b4437,0x4d6359,0x293b4f,0x637563];
const boats=[0x126582,0x8c3025,0x2c5649,0xcfa550,0x489d98,0x123454],roofColours=[0xffeae1,0xffcdb6,0xe4d4bf,0xfff6db,0xdca792];
let plaster,tiles,flagstones,masonry,asphalt;
const boxes=[],street=[],berths=[],decks=[],townCheck={floors:[],front:[],third:[]};
const box=(x,y,z,w,h,d,color,mat=solid,far=3,ang=0)=>batch(cube,mat,x,y,z,w,h,d,color,ang,0,0,far);
const pole=(x,y,z,r,h,col,far=2)=>batch(post,solid,x,y,z,r,h,r,col,0,0,0,far);
function patterned(key,scale,gain,age){
 const m=new T.MeshLambertMaterial({map:textures[key]});m.color.setRGB(...gain);
 m.customProgramCacheKey=()=>key+scale+age;
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 W,N;varying float grit;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  W=(instanceMatrix*vec4(position,1.)).xyz;
  N=normalize(mat3(instanceMatrix)*normal);grit=position.y+.5;
  `);
  s.fragmentShader='varying vec3 W,N;varying float grit;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 panel=abs(N.y)>.68?W.xz:(abs(N.x)>.71?W.zy:W.xy);
    vec3 tint=texture2D(map,panel*`+scale.toFixed(4)+`).rgb;
    diffuseColor.rgb*=tint;
    `+(age?`
    float dirt=(1.-smoothstep(0.,.155,grit))+.21*smoothstep(.91,1.,grit);
    diffuseColor.rgb*=1.-dirt*(.42+.21*sin(W.x*3.1+W.z*.94));
    `:''));
 };
 return m;
}
function materials(){
 plaster=patterned('grey_plaster_02',.174,[3.15,3.86,5.18],true);
 tiles=patterned('clay_roof_tiles_02',.22,[1.38,1.46,1.54],false);
 flagstones=patterned('cobblestone_floor_03',.196,[2.07,2.42,2.85],false);
 masonry=patterned('grey_plaster_02',.214,[1.55,1.75,1.98],true);
 asphalt=patterned('grey_plaster_02',.067,[.671,.849,1.04],false);
}
const roof=new T.BufferGeometry();
{
 const a=[-.5,0,.5],b=[.5,0,.5],c=[.5,0,-.5],d=[-.5,0,-.5],e=[-.29,1,0],f=[.29,1,0];
 roof.setAttribute('position',new T.Float32BufferAttribute([a,b,f,a,f,e,b,c,f,c,d,e,c,e,f,d,a,e].flat(),3));roof.computeVertexNormals();
}
const cone=new T.CylinderGeometry(.05,.5,1,10);
function parasol(x,z,color){
 pole(x,4.72,z,.061,2.64,iron,1);batch(cone,solid,x,6,z,3.35,.66,3.35,color,0,0,0,1);
 pole(x,4.16,z,1.1,.081,ivory,1);pole(x,3.8,z,.185,.79,iron,1);
 for(const s of [-1,1]){pole(x+s*.92,3.64,z,.16,.44,iron,1);pole(x+s*.92,3.89,z,.52,.116,wood,1);}
}
function house(x,z,w,d,level,n,row){
 let story=3.14,h=story*n+.36,f=z+d/2,top=level+h,pickWall=pick(walls),trim=pick(trims);
 boxes.push({x,z,w,d,level,top,row});townCheck.floors.push(n);
 let foundationBottom=Math.min(H(x-w*.5,f+1),H(x+w*.5,f+1),level-1)-2;
 if(row>0)box(x,(level+foundationBottom)/2,z+.7,w+.4,level-foundationBottom,d+1.75,0xe4d4bd,masonry);
 box(x,level+h/2,z,w,h,d,pickWall,plaster);
 box(x,level+.215,z,w+.16,.43,d+.16,0x968775,masonry,2);
 box(x,top-.14,z,w+.28,.23,d+.28,0xd6c0aa,solid,2);
 box(x,top+.03,z,w+.49,.12,d+.49,0x734d39);
 let rise=mix(1.36,2.31);
 batch(roof,tiles,x,top+.073,z,w+.54,rise,d+.54,pick(roofColours));
 box(x,top+rise+.095,z,(w+.54)*.60,.16,.24,0xb06341,solid,2);
 if(rand()<.82){
  let tx=x+w*pick([.315,-.283]);
  box(tx,top+rise,z-.84,.78,1.95,.83,pickWall,plaster,2);
  box(tx,top+rise+1.037,z-.84,.94,.16,.99,0x8b5539,solid,2);
 }
 let count=Math.max(3,Math.floor(w/2.86)),glass=pick([0x233641,0x2f464c,0x455b61,0x303532,0x273132]),mid=Math.floor(count/2);
 let ratio=0;
 for(let k=0;k<n;k++){
  for(let j=0;j<count;j++){
   let px=x+w*((j+.5)/count-.5),fy=level+k*story,door=!k&&(j===mid||row===0),wh=door?2.52:1.56,ww=door?(row===0?2:1.31):1.09;
   let py=fy+(door?1.26:1.71);
   ratio+=wh*ww;
   box(px,py,f+.044,ww+.26,wh+.23,.11,ivory,solid,2);
   box(px,py,f+.111,ww,wh,.042,door&&j===mid?trim:glass,solid,2);
   let fine=row<2?1:0;
   if(fine){
    box(px,py,f+.154,.052,wh,.065,door?ochre:ivory,solid,1);
    box(px,py+wh*.18,f+.154,ww,.05,.06,ivory,solid,1);
    box(px,py-wh/2-.072,f+.133,ww+.35,.125,.285,0xe9d1af,solid,1);
    if(!door&&w/count>2.3)for(let side of [-1,1]){
     let sx=px+side*(ww/2+.4);
     box(sx,py,f+.086,.46,wh+.09,.127,trim,solid,1);
     if(row===0)for(let b of [-.4,.38])box(sx,py+b,f+.162,.36,.62,.057,0x37484a,solid,1);
    }
    if(door&&j!==mid){
     box(px,py-.839,f+.164,ww-.15,.7,.077,trim,solid,1);
     for(let b of [-1,1])box(px+b*.39,py-.11,f+.172,.67,1.01,.043,0x66776f,solid,1);
    }
   }
   if(k===1&&n>1&&j===mid&&row<2){
    const edge=f+.995;
    box(px,fy+.145,f+.475,2.68,.19,1.17,0xd3bda4,solid,2);
    for(let hh of [.395,1.083])box(px,fy+hh,edge,2.67,.058,.05,iron,solid,1);
    for(let b=-6;b<=6;b++)box(px+b*.209,fy+.665,edge,.032,.898,.039,iron,solid,1);
    for(let s of [-1,1])box(px+s*1.266,fy+1.083,f+.536,.047,.054,.916,iron,solid,1);
   }
   if(k>0&&j<3)for(let s of [-1,1])box(x+s*(w/2+.053),py,z+d*((j+.55)/3-.5),.113,1.53,1.03,glass,solid,2);
  }
 }
 if(!row){
  townCheck.front.push(ratio/(h*w));
  let c=pick([trim,0xb74731,0x347670,0xf3d6a4,0x2b5570]);
  for(let a=0;a<11;a++){
   let xx=x+(a-5)*(w-.35)/11,cc=a%2?ivory:c;
   batch(cube,solid,xx,level+2.925,f+1.104,(w-.35)/11,.106,2.238,cc,0,.235,0,1);
   box(xx,level+2.564,f+2.18,(w-.35)/11,.233,.068,cc,solid,1);
  }
  if(rand()<.68){
   const cloth=pick([c,ivory,0xf2af52]);if(f<46.34)parasol(x,50.46,cloth);
  }
  shop(x,f,w,trim);
  for(let s of [-1,1]){
   box(x+s*(w*.5-.14),level+h/2,f+.118,.12,h,.146,0x827161,solid,1);
   box(x+s*(w*.5-.35),level+2.26,f+.294,.2,.42,.22,0xf5c381,solid,1);
  }
 }
}
function harbour(){
 materials();
 // Open waterfront promenade and continuous 6.8 m carriageway on one raised quay.
 box(0,-13.38,24,354,33.3,96,0xa5967f,masonry);
 // Tidal staining at the base of the masonry. All strips stop at the same quay plane.
 box(0,1.159,72.008,354,.33,.031,0x4a5b46,masonry,2);
 box(0,1.456,72.006,354,.273,.026,0x736f50,masonry,2);
 for(let k=0;k<39;k++){
  let xx=-174+k*9.14;
  box(xx,2.43,72.025,.055,1.67,.049,0x50483b,solid,1);
 }
 for(let i=0;i<12;i++){
  let x=-177+29.5*(i+.5);
  box(x,3.335,15,29.5,.13,80,0xfff4e2,flagstones);
  box(x,3.296,58.4,29.5,.092,6.8,0xeeeeee,asphalt);
  box(x,3.335,66.9,29.5,.13,10.2,0xf7e9db,flagstones);
  street.push([x-14.75,x+14.75,3.342]);
  for(let l of [55,61.8])box(x,3.369,l,29.5,.097,.24,0xe1d5be,flagstones,2);
  for(let j=0;j<6;j++){
   box(x-12.29+j*4.916,3.345,58.4,2.45,.005,.089,0xd0c9b4,solid,1);
   box(x-12.29+j*4.916,3.394,71.66,4.877,.22,.763,0xe4dbc1,masonry,2);
  }
  for(let k=0;k<2;k++){
   const gx=x-7.28+k*14.75;
   pole(gx,3.655,70.84,.322,.543,iron,2);pole(gx,3.923,70.84,.468,.124,iron,2);
   box(gx,2.099,72.062,.33,2.61,.24,0x433933,solid,2);
  }
  pole(x,6.026,63.2,.135,5.26,iron,2);
  pole(x,3.874,63.2,.32,.958,iron,2);
  pole(x,8.683,63.2,.489,.711,0xffe5ac,1);
  batch(cone,solid,x,9.197,63.2,.83,.351,.83,iron,0,0,0,1);
  if(i%3===1)for(let t of [-1,1])bench(x+4*t,64.3);
 }
 for(let j=0;j<9;j++){
  let z=j===0?39.8:36.9-j*23.4;
  let x=-175;
  while(x<165){
   let w=mix(9.2,14.8),d=mix(8.06,11.83),px=x+w/2,pz=z+(j?mix(-3,3):mix(-.45,1.3));
   if(x+w>174)break;
   let skip=j>2?rand()<.38+.044*(j-3):j===0?false:rand()<.08;
   if(!skip){
    let level=3.4;
    for(let s of [-.5,0,.5])for(let t of [-.5,0,.5])level=Math.max(level,H(px+w*s,pz+d*t)+.65);
    if(j===0&&level>3.4){
     // Keep the public frontage on the promenade without lowering the inherited slope.
     while(level>3.4){
      pz+=.5;level=3.4;
      for(let s=-5;s<=5;s++)for(let t=-5;t<=5;t++)level=Math.max(level,H(px+w*s*.1,pz+d*t*.1)+.40);
     }
    }
    let floors=j===0?pick([2,3,3,3,4]):pick([2,2,3,4]);
    house(px,pz,w,d,level,floors,j);
   }
   x+=w+(rand()<.17?mix(4.8,6.4):mix(.86,1.32));
  }
 }
 for(let x of [-139,-73,-10,54,119,156]){
  const pieces=pick([5,7,9]);
  for(let k=0;k<pieces;k++)scan('modular_wooden_pier',x-1.02,.758,72.12+2.94*k);
  decks.push({x,pieces,start:72.12,end:72.12+2.94*pieces});
  for(let side of [-1,1])for(let k=0;k<Math.floor(pieces/3);k++)skiff(x+side*3.57,78.65+8.7*k,side*mix(-.115,.115),mix(.83,1.09));
  for(let b of [-1,1]){
   let gx=x+3*b;
   scan('wooden_barrels_01',gx,3.402,68.7,mix(0,6));
   scan('wooden_crate_02',gx+.963,3.415,68.49,mix(-.6,.6));
   scan('wooden_crate_02',gx+.963,3.864,68.49,mix(-.27,.29));
  }
 }
 for(let i=0;i<9;i++)skiff(-146+i*34,mix(120,141),mix(-1.21,1.21),mix(.96,1.33));
 harbourChecks();
}
function bench(x,z){
 for(let i of [-1,1])for(let y of [.284,.489])box(x+i*.81,3.4+y/2,z,.091,y,.51,iron,solid,1);
 for(let k=0;k<4;k++)box(x,3.912,z-.209+k*.144,2.28,.087,.128,wood,solid,1);
 for(let y of [4.132,4.313])box(x,y,z-.268,2.28,.133,.096,wood,solid,1);
}
function skiff(x,z,ang,s){
 let col=pick(boats),sin=Math.sin(ang),cos=Math.cos(ang);
 berths.push({x,z,ang,s});
 const loc=(a,b)=>[x+(a*cos+b*sin)*s,z+(b*cos-a*sin)*s];
 function board(a,y,b,w,h,d,c,addA=0,far=2){
  let [gx,gz]=loc(a,b);box(gx,1+y*s,gz,w*s,h*s,d*s,c,solid,far,ang+addA);
 }
 function breadth(t){return 1.056*(1-.72*t*t-.22*t*t*t);}
 for(let j=0;j<12;j++){
  let u=j/6-1,v=u+1/6,b=(u+v)*1.5,w=(breadth(u)+breadth(v))*.5,y=.37+.256*b*b/9;
  board(0,.133,b,w*1.94,.186,.53,wood);
  for(let side of [-1,1]){
   let a=-Math.atan((breadth(u)-breadth(v))*side/.5),len=.521/Math.cos(a);
   board(w*side,y-.16,b,.121,.6,len,col,a);
   board(w*side,y+.195,b,.131,.158,len,ivory,a);
   board(w*side,y+.33,b,.16,.119,len,col,a);
  }
 }
 board(0,.37,-3,1.055,.82,.174,col);
 for(let t of [-1.88,-.24,1.31])board(0,.519,t,1.918*breadth(t/3),.117,.382,ochre,0,1);
 if(rand()<.45){
  board(0,1.117,-.6,1.595,.848,1.736,ivory);
  board(0,1.199,-.595,1.608,.409,1.759,0x214254);
  board(0,1.583,-.6,1.815,.162,1.952,col);
  board(0,2.261,-.777,.055,1.342,.055,iron);
 }
}
function harbourChecks(){
 const pairs=(list,fn)=>{let n=0;list.forEach((a,i)=>list.slice(i+1).forEach(b=>{if(fn(a,b))n++}));return n;};
 const hull=berths.map(b=>({...b,w:b.s*(2.43*Math.abs(Math.cos(b.ang))+6.4*Math.abs(Math.sin(b.ang))),d:b.s*(6.4*Math.abs(Math.cos(b.ang))+2.43*Math.abs(Math.sin(b.ang)))}));
 let minFree=1e5,meshFree=1e5;
 for(const b of boxes)for(let dx of [-.5,-.375,-.25,-.125,0,.125,.25,.375,.5])for(let dz of [-.5,-.375,-.25,-.125,0,.125,.25,.375,.5]){minFree=Math.min(minFree,b.level-H(b.x+b.w*dx,b.z+b.d*dz));meshFree=Math.min(meshFree,b.level-renderHeight(b.x+b.w*dx,b.z+b.d*dz));}
 let gaps=street.slice(1).map((s,i)=>Math.max(Math.abs(s[0]-street[i][1]),Math.abs(s[2]-street[i][2])));
 report.town={blocks:boxes.length,frontage:townCheck.front.length,floors:[Math.min(...townCheck.floors),Math.max(...townCheck.floors)],openingRatio:townCheck.front.reduce((a,b)=>a+b)/townCheck.front.length,boats:berths.length,decks,street,width:6.8};
 let occupied=0,groundMargin=1e6;
 for(let i=-177;i<=177;i++)for(let j=0;j<=14;j++){
  const g=H(i,55+j*6.8/14);if(g>=3.342)occupied++;
  groundMargin=Math.min(groundMargin,3.342-g);
 }
 report.checks={roadGroundAbove:occupied,minRoadGroundClearance:groundMargin,roadGroundSamples:355*15,maxStreetGap:Math.max(...gaps),bodyOverlaps:pairs(boxes,(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2),minFloorGround:minFree,minFloorMesh:meshFree,
  roofOverlaps:pairs(boxes,(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+.54&&Math.abs(a.z-b.z)<(a.d+b.d)/2+.54),
  hullOverlaps:pairs(hull,(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2),
  minHullQuay:Math.min(...hull.map(a=>a.z-a.d/2-72)),minHullPier:Math.min(...hull.flatMap(a=>decks.filter(b=>a.z-a.d/2<b.end+.38).map(b=>Math.abs(a.x-b.x)-a.w/2-1.29)))};
}

// Hand-painted trade boards and street-level details, independent of downloaded media.
const boards=['PAN  ·  CAFÉ','VELA','CASA DO MAR','OLIVA','TAVERNA','BRISA','PORTO','SAL  &  LIMÃO','O FAROL','MERCADO'];
const signs=new Map(),clay=new T.CylinderGeometry(.5,.365,1,10),sprig=new T.IcosahedronGeometry(.5,1);
function shop(x,z,w,col){
 let label=boards[townCheck.front.length%boards.length];
 if(!signs.has(label)){
  const card=document.createElement('canvas');card.width=512;card.height=96;
  const ctx=card.getContext('2d');ctx.fillStyle='#253e3c';ctx.fillRect(0,0,512,96);ctx.lineWidth=2;ctx.strokeStyle='#cbb996';ctx.strokeRect(6,7,500,82);
  ctx.font='bold 49px serif';ctx.fillStyle='#f6eccb';ctx.textAlign='center';ctx.fillText(label,256,65,448);
  const t=new T.CanvasTexture(card);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  signs.set(label,new T.MeshLambertMaterial({map:t}));
 }
 box(x,6.028,z+2.245,3.52,.596,.083,0xffffff,signs.get(label),1);
 for(let dx of [-w*.426,w*.426]){
  const xx=x+dx;
  batch(clay,solid,xx,3.719,z+2.81,.714,.64,.714,0xad5d3e,0,0,0,1);
  pole(xx,4.01,z+2.81,.78,.144,0xce7754,1);
  for(let i=0;i<7;i++)batch(sprig,solid,xx+.192*Math.sin(i*2.4),4.17+(i%3)*.091,z+2.81+.199*Math.cos(i*2.4),.45,.47+.15*(i%2),.41,i%2?0x5c733b:0x49603a,0,.4,i,1);
 }
 const gutterX=x-w*.43;
 pole(gutterX,6.33,z+.21,.121,5.8,0x626763,1);
}
// The hillside paths follow each contour with joined treads. Exclude the building envelopes.
function terraces(){
 const lanes=[];
 for(let j=1;j<=8;j++){
  let z=36.9-j*23.4+11.85;
  for(let n=0;n<166;n++){
   let x=-165+n*2;
   if(boxes.some(b=>Math.abs(b.x-x)<b.w/2+1.14&&Math.abs(b.z-z)<b.d/2+1.39))continue;
   let y=Math.max(3.401,Math.max(...[-1,1].flatMap(xx=>[-1,1].map(zz=>H(x+xx,z+zz))))+.21);
   box(x,y-.506,z,2,1,2.31,0xe8d6ba,flagstones,2);
   if(y>5&&n%8===0){pole(x,y+.542,z+.999,.081,1.14,iron,1)}
   lanes.push([x,z]);
  }
 }
 report.terraceTreads=lanes.length;
}
