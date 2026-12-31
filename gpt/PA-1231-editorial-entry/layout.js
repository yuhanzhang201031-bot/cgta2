/* Independent, static civilian landscape artwork. No game / system connection. */
(function(root){
 const D=typeof module==='object'&&module.exports?require('./data.js'):root.EntryData;
 const C={ink:'#F7F4EA',secondary:'#E9E5D8',warm:'#F4C7AA',dark:'#091521',line:'#BFC6C7'};
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),r=x=>Math.round(x*1000)/1000;
 function width(text,key,size,track=0){const f=D.font[key];return [...text].reduce((n,c)=>n+f.glyphs[c].advance*size/f.units,0)+Math.max(0,[...text].length-1)*track;}
 function label(text,x,y,key,size,track=0,color=C.ink,align='left',cap=Infinity){
  const f=D.font[key],actual=width(text,key,size,track);
  if(actual>cap){const k=cap/actual;size*=k;track*=k}
  const advance=width(text,key,size,track);
  if(align==='right')x-=advance;else if(align==='center')x-=advance*.5;
  let out='',v=size/f.units,boxes=[];
  for(const c of text){let g=f.glyphs[c];if(g.d){let b=g.bounds;boxes.push([x+b[0]*v,y-b[3]*v,x+b[2]*v,y-b[1]*v]);out+=`<path transform="translate(${r(x)} ${r(y)}) scale(${v.toFixed(7)} ${(-v).toFixed(7)})" d="${g.d}"/>`;} x+=g.advance*v+track;}
  return {svg:`<g fill="${color}" aria-label="${text}">${out}</g>`,box:[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))],size};
 }
 function layout(w,h,state={scene:'coast',info:false},kind='full'){
  w=Math.max(280,Math.round(w));h=Math.max(250,Math.round(h));let portrait=w/h<.92,compact=h<460,edge=clamp(w*(portrait?.062:.045),18,60),scene=state.scene==='city'?'city':'coast',active=scene==='coast'?0:1;
  let pic=D.image[scene],ph=portrait?h*.58:h,py=portrait?h*.14:0,scale=Math.max(w/pic.w,ph/pic.h),ix=(w-pic.w*scale)*(scene==='coast'?.48:.55),iy=py+(ph-pic.h*scale)*(portrait?.48:.45);
  const artImage=`<image x="${r(ix)}" y="${r(iy)}" width="${r(pic.w*scale)}" height="${r(pic.h*scale)}" href="${pic.uri}"/>`;
  let defs='',background=`<rect width="${w}" height="${h}" fill="${C.dark}"/>`;
  if(portrait){
   // Image is deliberately framed with soft transitions, not a stretched fixed picture.
   defs+=`<clipPath id="imgclip"><rect width="${w}" y="${py}" height="${ph}"/></clipPath><linearGradient id="frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.dark}" stop-opacity="1"/><stop offset="${(py+3)/h}" stop-color="${C.dark}"/><stop offset="${(py+.20*ph)/h}" stop-color="${C.dark}" stop-opacity=".015"/><stop offset="${(py+.54*ph)/h}" stop-color="${C.dark}" stop-opacity="0"/><stop offset="${(py+.75*ph)/h}" stop-color="${C.dark}" stop-opacity=".65"/><stop offset="${(py+ph)/h}" stop-color="${C.dark}" stop-opacity="1"/><stop offset="1" stop-color="${C.dark}" stop-opacity="1"/></linearGradient>`;
   background+=`<g clip-path="url(#imgclip)">${artImage}</g><rect width="${w}" height="${h}" fill="url(#frame)"/>`;
  } else {
   defs+=`<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.dark}" stop-opacity=".96"/><stop offset=".28" stop-color="${C.dark}" stop-opacity="0"/></linearGradient><linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1"><stop offset=".34" stop-color="${C.dark}" stop-opacity="0"/><stop offset=".63" stop-color="${C.dark}" stop-opacity=".64"/><stop offset="1" stop-color="${C.dark}" stop-opacity=".99"/></linearGradient><linearGradient id="left"><stop offset="0" stop-color="${C.dark}" stop-opacity=".96"/><stop offset=".38" stop-color="${C.dark}" stop-opacity=".64"/><stop offset=".72" stop-color="${C.dark}" stop-opacity="0"/></linearGradient><linearGradient id="maskgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset=".24" stop-color="white" stop-opacity=".08"/><stop offset=".45" stop-color="white" stop-opacity=".95"/><stop offset="1" stop-color="white" stop-opacity="1"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#maskgrad)"/></mask>`;
   // Local, feathered right-top tone protection: text remains readable over bright windows/sky with no opaque card.
   const topNotes=clamp(edge*.72+11,28,49)+(state.info?64:28);
   defs+=`<linearGradient id="rightTone" x1="0" y1="0" x2="1" y2="0"><stop offset=".65" stop-color="${C.dark}" stop-opacity="0"/><stop offset=".79" stop-color="${C.dark}" stop-opacity=".83"/><stop offset="1" stop-color="${C.dark}" stop-opacity=".91"/></linearGradient><linearGradient id="rightFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="white"/><stop offset="${Math.min(.68,topNotes/h)}" stop-color="white"/><stop offset="${Math.min(.92,(topNotes+43)/h)}" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="rightMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#rightFade)"/></mask>`;
   background+=artImage+`<rect width="${w}" height="${h}" fill="url(#top)"/><rect width="${w}" height="${h}" fill="url(#bottom)"/><rect width="${w}" height="${h}" fill="url(#left)" mask="url(#m)"/><rect width="${w}" height="${h}" fill="url(#rightTone)" mask="url(#rightMask)"/>`;
  }
  const labels={},txt={},sizes={},buttons={};let line='';
  const put=(id,t,x,y,f,size,track=0,col=C.ink,align='left',cap=Infinity)=>{
   const a=label(t,x,y,f,size,track,col,align,cap);txt[id]=a.svg;labels[id]=a.box;sizes[id]=a.size;
  };
  const yTop=clamp(edge*.72+11,28,49),regCN=clamp(w*.021,15,18),regEN=clamp(w*.0165,12,15),
       topSmall=compact?12:13,navH=compact?51:64,foot=clamp(edge*.42,13,23),navY=h-foot-navH,
       sepY=navY-10,titleMax=portrait?w-2*edge:w*.40-edge;
  /* Header: typographic masthead, no enclosing form boxes. */
  const markScale=compact?.43:.57;
  line+=`<g transform="translate(${edge} ${yTop-15}) scale(${markScale})" fill="${C.warm}"><path d="M0 24 L23 2 L43 2 L20 24 Z"/><path d="M18 24 L37 7 L53 7 L35 24 Z" opacity=".70"/><path d="M32 24 L47 12 L61 12 L46 24 Z" opacity=".40"/></g>`;
  put('header-cn','风景选集',edge+40,yTop,'cn',regCN,1,C.ink,'left');
  put('header-en','VISUAL COLLECTION',edge+40,yTop+18,'latin',topSmall,.95,C.secondary,'left');
  const infoW=compact?79:94,infoLeft=w-edge-infoW;
  buttons.info=[infoLeft,yTop-21,infoW,47];
  put('info-cn',state.info?'收起说明':'作品说明',w-edge-1,yTop,'cn',regCN,.4,C.ink,'right');
  put('info-en',state.info?'CLOSE NOTES':'NOTES',w-edge-1,yTop+17,'latin',12,.95,C.warm,'right');
  if(state.info){
   // Tiny two-line note in the unused upper-right margin, no central opaque card.
   const noteY=yTop+40;
   put('note-cn','静态美术',w-edge-1,noteY,'cn',14,0,C.ink,'right');
   put('note-en','STATIC ART',w-edge-1,noteY+15,'latin',12,.6,C.secondary,'right');
  }
  const sceneNames=scene==='coast'?['海岬暮光','NORTHGLASS COAST']:['雨夜街景','RAINLINE ROW'];
  let titleSize=Math.min(portrait?clamp(h*.088,43,83):clamp(h*.119,32,86),titleMax/width('THE WING','title',1,.0)*.98);
  const subtitleY=sepY-(compact?9:11);
  const title2=subtitleY-(compact?27:34),title1=title2-titleSize*.82,creditY=title1-titleSize*.87;
  put('credit','MADE BY CGTA',edge,creditY,'latin',compact?12:14,1.55,C.warm,'left');
  put('title1','THE WING',edge,title1,'title',titleSize,.25,C.ink,'left',titleMax);
  put('title2','OF PEACE',edge+1,title2,'title',titleSize,.25,C.ink,'left',titleMax);
  put('subtitle',sceneNames[0],edge+1,subtitleY,'cn',regCN,.7,C.secondary,'left');
  if(!portrait&&!compact)put('subtitle-en',sceneNames[1],edge+width(sceneNames[0],'cn',regCN,.7)+17,subtitleY,'latin',regEN,1.25,C.warm,'left');
  // Editorial navigation: two adjacent bottom underlined text options. The user never enters a game.
  let navW=portrait?w-2*edge:Math.min(620,w*.59),gap=portrait?10:20,slot=(navW-gap)/2;
  let yNavCN=navY+(compact?21:25),yNavEN=navY+(compact?39:44);
  line+=`<path d="M${r(edge)} ${r(sepY)} H${r(w-edge)}" stroke="${C.line}" stroke-opacity=".45" stroke-width="1"/>`;
  for(let i=0;i<2;i++){
   let x=edge+i*(slot+gap),cn=i===0?'海岬暮光':'雨夜街景',en=i===0?(portrait||compact?'NORTHGLASS':'NORTHGLASS COAST'):'RAINLINE ROW';
   let is=i===active,col=is?C.ink:C.secondary,accent=is?C.warm:C.secondary,nudge=slot<125?19:24;
   buttons[i===0?'coast':'city']=[x,navY,slot,navH];
   put('nav-'+i+'-number',i===0?'01':'02',x+1,yNavCN,'latin',12,.3,accent,'left');
   put('nav-'+i+'-cn',cn,x+nudge,yNavCN,'cn',regCN,.2,col,'left',slot-nudge-2);
   put('nav-'+i+'-en',en,x+nudge,yNavEN,'latin',12,.45,accent,'left',slot-nudge-3);
   const widthline=Math.min(slot-2,is?slot*.82:slot*.39);
   line+=`<path d="M${r(x+1)} ${r(navY+navH-3)} h${r(widthline)}" stroke="${is?C.warm:C.line}" stroke-opacity="${is?1:.3}" stroke-width="${is?2:1}" stroke-linecap="round"/>`;
  }
  if(!portrait&&!compact&&w>=1060){
   put('footer-caption','独立展示',w-edge-1,yNavCN,'cn',regCN,.6,C.secondary,'right');
   put('footer-en','STATIC ART',w-edge-1,yNavEN,'latin',12,1,C.warm,'right');
  }
  const fg=line+Object.entries(txt).map(([k,v])=>`<g id="${k}">${v}</g>`).join('');
  const body=kind==='background'?background:kind==='foreground'?fg:background+fg;
  const art=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="The Wing of Peace civilian scenery display entry"><title>THE WING OF PEACE — 静态景观展示</title><desc>Independent, fictional civilian scenery display art; no game or real system.</desc><defs>${kind==='foreground'?'':defs}</defs>${body}</svg>`;
  return {art,meta:{w,h,scene,info:!!state.info,portrait,labels,sizes,buttons,titleMax,photo:{window:[0,py,w,ph],display:[ix,iy,pic.w*scale,pic.h*scale],uniformScale:scale},center:[w*.47,h*.20,w*.79,h*.52]}};
 }
 if(typeof module==='object'&&module.exports)module.exports={layout,width};else root.EntryLayout={layout,width};
})(globalThis);
