/* Standalone static landscape art. The same function renders exact SVG in Node or local page. */
(function(root){
 const D=typeof module==='object'&&module.exports?require('./data.js'):root.ArtData;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=v=>Math.round(v*1000)/1000,F='#F4F5ED',A='#F0BEA0',B='#07121F';
 function width(text,font,size,tracking=0){
  const f=D.font[font];return [...text].reduce((n,c)=>n+f.glyphs[c].advance*size/f.units,0)+Math.max(0,text.length-1)*tracking;
 }
 function lettering(text,x,y,font,size,tracking=0,fill=F,align='left',max=null){
  let w=width(text,font,size,tracking);if(max&&w>max){size*=max/w;tracking*=max/w;w=max}
  if(align==='right')x-=w;else if(align==='center')x-=w/2;
  const f=D.font[font],v=size/f.units;let body='',boxes=[];
  for(const c of text){const g=f.glyphs[c];if(g.d){const b=g.bounds;boxes.push([x+b[0]*v,y-b[3]*v,x+b[2]*v,y-b[1]*v]);body+=`<path transform="translate(${rnd(x)} ${rnd(y)}) scale(${v.toFixed(7)} ${(-v).toFixed(7)})" d="${g.d}"/>`;}x+=g.advance*v+tracking;}
  return {svg:`<g fill="${fill}" aria-label="${text}">${body}</g>`,bbox:[Math.min(...boxes.map(a=>a[0])),Math.min(...boxes.map(a=>a[1])),Math.max(...boxes.map(a=>a[2])),Math.max(...boxes.map(a=>a[3]))],fontPx:size};
 }
 function layout(w,h,variant='full'){
  w=Math.max(220,Math.round(w));h=Math.max(200,Math.round(h));const portrait=w/h<.96;const edge=clamp(w*(portrait?.067:.047),18,76),phone=Math.min(w,h)<550;
  const regular=clamp(w*.0185,14,18),header=regular,footer=clamp(w*.0185,14,17),motif=clamp(w/1500,.52,1);
  const tmax=portrait?w-edge*2:w*(w/h<1.6?.63:.55)-edge;
  let size=Math.min(portrait?clamp(h*.080,34,96):clamp(h*.132,29,112),tmax/width('THE WING','title',1,0)*.985);
  const line=size*.86,footY=h-clamp(edge*.85,18,54),divY=footY-(portrait?25:22),ty2=divY-clamp(h*.056,18,46),ty1=ty2-line,kickY=ty1-size*1.03;
  const top=clamp(Math.min(h*.08,edge*.95+7),25,66);
  // True dynamic artwork layout. The artboard dimensions exactly equal the requested
  // viewport, while landscape image scales uniformly. Portrait uses an intentional
  // feathered scene window rather than stretching or letterboxing the artwork.
  let ph=portrait?h*.66:h,px=0,py=portrait?h*.105:0,pw=w,scale=Math.max(pw/D.imageWidth,ph/D.imageHeight),ix=px+(pw-D.imageWidth*scale)*.49,iy=py+(ph-D.imageHeight*scale)*(portrait?.49:.32);
  const picture=`<image x="${rnd(ix)}" y="${rnd(iy)}" width="${rnd(D.imageWidth*scale)}" height="${rnd(D.imageHeight*scale)}" href="${D.uri}"/>`;
  let defs='',bg=`<rect width="${w}" height="${h}" fill="${B}"/>`;
  if(portrait){
   defs=`<clipPath id="picclip"><rect x="0" y="${py}" width="${pw}" height="${ph}"/></clipPath><linearGradient id="portraitFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${B}" stop-opacity="1"/><stop offset="${(py+3)/h}" stop-color="${B}" stop-opacity="1"/><stop offset="${(py+.22*ph)/h}" stop-color="${B}" stop-opacity=".02"/><stop offset="${(py+.54*ph)/h}" stop-color="${B}" stop-opacity="0"/><stop offset="${(py+.76*ph)/h}" stop-color="${B}" stop-opacity=".52"/><stop offset="${(py+ph-3)/h}" stop-color="${B}" stop-opacity="1"/><stop offset="1" stop-color="${B}" stop-opacity="1"/></linearGradient>`;
   bg+=`<g clip-path="url(#picclip)">${picture}</g><rect x="0" y="0" width="${w}" height="${h}" fill="url(#portraitFade)"/>`;
  } else {
   defs=`<linearGradient id="topfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${B}" stop-opacity=".96"/><stop offset=".31" stop-color="${B}" stop-opacity="0"/><stop offset="1" stop-color="${B}" stop-opacity="0"/></linearGradient><linearGradient id="bottomfade" x1="0" y1="0" x2="0" y2="1"><stop offset=".28" stop-color="${B}" stop-opacity="0"/><stop offset=".53" stop-color="${B}" stop-opacity=".10"/><stop offset=".72" stop-color="${B}" stop-opacity=".47"/><stop offset="1" stop-color="${B}" stop-opacity=".93"/></linearGradient><linearGradient id="leftfade"><stop offset="0" stop-color="${B}" stop-opacity=".97"/><stop offset=".42" stop-color="${B}" stop-opacity=".72"/><stop offset=".78" stop-color="${B}" stop-opacity="0"/></linearGradient><linearGradient id="titlefade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset=".28" stop-color="white" stop-opacity="0"/><stop offset=".43" stop-color="white" stop-opacity=".91"/><stop offset="1" stop-color="white" stop-opacity=".8"/></linearGradient><mask id="tm" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#titlefade)"/></mask>`;
   bg+=picture+`<rect width="${w}" height="${h}" fill="url(#topfade)"/><rect width="${w}" height="${h}" fill="url(#bottomfade)"/><rect width="${w}" height="${h}" fill="url(#leftfade)" mask="url(#tm)"/>`;
  }
  const groups={},boxes={},fonts={};function label(k,t,x,y,font,sz,track,color,align,max){
   const l=lettering(t,x,y,font,sz,track,color,align,max);groups[k]=l.svg;boxes[k]=l.bbox;fonts[k]=l.fontPx;
  }
  label('top','VISUAL DIRECTION',edge+71*motif,top,'regular',header,1.2*motif,F,'left',w-edge*2-74*motif);
  if(!portrait&&w>=520)label('topright',w>1150?'SCENE STUDY / 01':'SCENE / 01',w-edge,top,'regular',header,1.25*motif,F,'right');
  label('kicker','A WORLD IN VIEW',edge+45*motif,kickY,'regular',regular,1.35*motif,A,'left',w-edge*2-45*motif);
  label('title1','THE WING',edge,ty1,'title',size,.65*motif,F,'left',tmax);
  label('title2','OF PEACE',edge+2*motif,ty2,'title',size,.65*motif,F,'left',tmax);
  label('credit','MADE BY CGTA',edge,footY,'regular',footer,.9*motif,F,'left',w*.40);
  const coast=w<345?'NORTHGLASS':'NORTHGLASS COAST';
  label('scene',coast,w-edge,footY,'regular',footer,.75*motif,A,'right',w*.47);
  const logo=`<g fill="${A}" transform="translate(${rnd(edge)} ${rnd(top-22*motif)}) scale(${motif})"><path d="M0 24 L23 2 L43 2 L20 24 Z"/><path d="M18 24 L37 7 L53 7 L35 24 Z" opacity=".68"/><path d="M32 24 L47 12 L61 12 L46 24 Z" opacity=".35"/></g>`;
  const graphic=logo+`<path d="M${edge} ${kickY-5*motif} h${31*motif}" stroke="${A}" stroke-width="${Math.max(1.3,2*motif)}" stroke-linecap="round"/><path d="M${edge} ${divY} H${w-edge}" stroke="#D2DBDE" stroke-opacity=".38" stroke-width="1"/><path d="M${edge} ${divY} H${edge+57*motif}" stroke="${A}" stroke-width="2"/>`;
  const text=Object.entries(groups).map(([id,g])=>`<g id="${id}">${g}</g>`).join('');
  let body=variant==='background'?bg:variant==='foreground'?graphic+text:bg+graphic+text;
  if(variant==='foreground')defs='';
  const art=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="THE WING OF PEACE — Northglass Coast, independent static civilian landscape study"><title>THE WING OF PEACE — NORTHGLASS COAST</title><desc>Static scenery artwork, no game controls or system connection.</desc><defs>${defs}</defs>${body}</svg>`;
  return {art,meta:{w,h,portrait,edge,fonts,boxes,photo:{window:[px,py,pw,ph],display:[ix,iy,D.imageWidth*scale,D.imageHeight*scale],uniformScale:scale},artboard:[0,0,w,h]}};
 }
 if(typeof module==='object'&&module.exports)module.exports={layout};else root.ResponsiveArt={layout};
})(globalThis);
