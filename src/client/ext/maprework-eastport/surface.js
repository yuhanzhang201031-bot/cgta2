// All coordinates in local metres. No map, simulation or runtime dependency.
const $=s=>document.querySelector(s), scene=new T.Scene(),V=(...v)=>new T.Vector3(...v),pi=Math.PI, sin=Math.sin, cos=Math.cos, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const randseed=s=>()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
const rnd=randseed(22941),art=randseed(551),choose=a=>a[Math.floor(rnd()*a.length)];
const materials={},textures={},buf={},model={},statistics={buildings:[],kits:{},plots:[],support:[],roads:[],plant:[],points:{},layers:{},joints:[],overpass:[],shops:[],vehicles:[],deck:[]};
function paint(name,w,h,fn,tiling=true){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d'),p=(x,y,a,b,col)=>{g.fillStyle=col;g.fillRect(x,y,a,b)};
 function ramp(x,y,a,b,...colors){const grad=g.createLinearGradient(x,y,x+a,y+b);colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));return grad}
 fn(g,p,ramp);
 const m=new T.CanvasTexture(c);if(tiling)m.wrapS=m.wrapT=T.RepeatWrapping;
 m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;textures[name]=m;return m
}
function windows(name,kind){
 const old=kind===-1,office=kind===2,bal=kind===1;
 const size=128,cols=8;
 paint(name,size*cols,1024,(g,p,grad)=>{
 p(0,0,1024,1024,'#dfdcd6')
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  g.save();g.translate(128*i,128*j);
  let x=office?4:bal?14:kind===3?29:22,y=office?7:bal?15:22,w=128-x*2,h=office?102:bal?100:68;
  if(old){p(29,27,70,65,art()>.93?'#ad9e79':'#414c57');p(28,94,75,3,'#b5ad9b');g.restore();continue}
  let top=office?'#708994':bal?'#656864':'#6d7a80';
  p(0,0,128,128,grad(0,0,0,128,'#8a8782','#d2cec6','#f1eee8','#dedbd2'))
  p(0,0,1.1,128,'#0002');p(0,127,128,1,'#3334');
  if(kind===3){for(let n=0;n<48;n++)p(0,n*2.7,128,.7,'#38362e29')}
  if(!office){
   p(x-4,y-5,w+8,h+12,'#fffa');p(x-3,y-4,w+6,h+10,'#8a8781')
   for(let k=0;k<9;k++)p(x-2+art()*w,y+h+7,1+art()*3,20+art()*17,'#352b1c10')
  }
  p(x,y,w,h,'#283337');
  const t=art(),light=t<.048, c=light?'#ffdea1':t<.22?'#b4c1bc':t<.67?'#819ba7':'#78929b';
  p(x+3,y+3,w-6,h-6,grad(x,y,0,h,'#1e2b32',top,c,light?'#c4a17a':'#384b53'));
  if(!light){let L=x+2;while(L<x+w-4){let wi=Math.min(w*.34*art()+3,x+w-2-L);let hh=(.1+.32*art())*h;p(L,y+h-hh-2,wi,hh,'#182b395e');L+=wi}}
  if(!office&&art()<.65){
   let ww=(.14+.46*art())*w;for(let q=0;q<ww;q+=4)p(x+3+q,y+4,4,h-9,q%8?'#94928da0':'#cfc6b3a1')
  } else if(art()<.29){let extent=h*art()*.87;for(let i=0;i<extent;i+=3)p(x+2,y+3+i,w-5,2.5,'#b3bdbaaa')}
  for(let a=1;a<(office?3:2);a++){let k=x+w*a/(office?3:2);p(k-1.5,y,3,h,'#353f42');p(k+1,y,1,h,'#afb9bb')}
  p(x,y+h*.28,w,2.3,'#354143');p(x+2,y,w-4,7,'#10191943');
  if(bal){
   p(0,84,128,44,'#16232e80');for(let k=0;k<128;k+=5)p(k,85,1.4,39,'#313a3e')
   p(0,82,128,4,'#434844');p(0,82,128,1.5,'#b8b4a9');p(0,119,128,9,'#cdc8be')
  }else if(!office){
   p(x-4,y+h+3,w+8,4,'#faf8ed');p(x-3,y+h+7,w+7,3,'#5e5e5c57')
   if(art()<.38){p(80,100,37,23,'#453a3066');p(79,97,35,22,'#f0eae1');p(82,100,17,16,'#717877');for(let n=1;n<16;n+=3)p(82+n,100,1,16,'#efeee2')}
  }else{p(0,113,128,15,'#74858b');p(0,122,128,6,'#43535a');p(0,0,3,128,'#384852')}
  g.restore()
 }
 })
}
const brands=[
 ['照海書局','ZHAOHAI  BOOKS','#203f40','#f7edd1'],['南汀冰室','NANTING    •    CAFÉ','#f4e5c4','#176a67'],['七里麵家','手 打 鲜 面   /   汤 饭','#942b1f','#fff3d6'],['森川眼鏡','MORIKAWA  OPTICAL','#173b50','#e5faf3'],['小滿果舖','FRUIT  &  GROCERIES','#446545','#ffebbd'],['映象写真','STUDIO   16','#322f2d','#f6ead7'],['海風茶寮','TEA    HOUSE','#f5eddc','#303e31'],['栞　薬房','PHARMACY','#127165','#fff5d7'],['湊町咖啡','MINATO  COFFEE','#382b26','#ffe5b8'],['東浦電器','TOHO   ELECTRIC','#195b80','#f7fafa'],['渚　食堂','定 食    ·    小 菜','#d57b32','#161e24'],['北島文具','KITAJIMA   &   CO.','#e2d6b9','#373c44'],
 ['南汀物流','NANTING   LOGISTICS','#21536c','#fff9ed'],['潮生紙業','CHAO SHENG  PAPER','#315555','#ffedbc'],['港灣冷藏','BAY  STORAGE','#ecebdf','#215870'],['灣岸製造','BAYSIDE  WORKS','#9e4024','#fff2d5']];
function signs(){
 brands.forEach(([title,en,bg,ink],j)=>{
  paint('logo'+j,768,160,(g,p)=>{
   p(0,0,768,160,bg);g.fillStyle=ink;g.textAlign='center';g.font='bold 86px "Noto Serif CJK SC",serif';
   g.fillText(title.split('').join(' '),384,97,703);g.font='600 25px sans-serif';g.fillText(en,384,139);
   for(let dx of [18,749])p(dx,17,2,127,ink);
  },false)
  if(j>11)return;
  paint('blade'+j,156,640,(g,p)=>{
   p(0,0,156,640,bg);g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(10,10,136,620);g.font='bold 99px "Noto Sans CJK SC",sans-serif';g.textAlign='center';g.fillStyle=ink;
   Array.from(title).forEach((c,i)=>g.fillText(c,78,153+i*131,115))
  },false)
 })
 for(let i=0;i<4;i++)paint('inside'+i,768,384,(g,p,ramp)=>{
  p(0,0,768,384,ramp(0,0,0,384,'#261d19','#5b493b','#271a13','#795437'))
  for(let j=0;j<4;j++){
   let h=77+j*66;
   for(let x=10;x<750;){
    let w=9+art()*27,v=21+art()*28;
    p(x,h-v,w,v,['#917c5e','#53433d','#bcada0','#e8b577','#ab5c39','#374740'][Math.floor(art()*6)])
    p(x+2,h-v+6,w-3,6,'#eddfb576');x+=w+3;
   }
   p(0,h,768,8,'#201d19');p(0,h-2,768,4,'#c28b52')
  }
  for(let j=0;j<6;j++){p(j*130+31,29,89,5,'#ffedac');p(j*130+27,31,98,16,'#ffdfa42a')}
  p(0,0,768,384,ramp(0,0,0,384,'#18292fa3','#45607380','#5476822c','#1d292ba0'))
  for(let q=0;q<8;q++)p(q*107,126+art()*26,96,135,'#bddbed13')
 })
 paint('walk',512,512,(g,p)=>{
  p(0,0,512,512,'#8f887e')
  for(let j=0;j<10;j++)for(let k=-1;k<6;k++){let b=Math.floor(178+art()*19);p(k*102.4+(j%2)*51.2,j*51.2,101,50,'rgb('+b+','+(b-4)+','+(b-11)+')')}
 })
 paint('crowns',512,512,(g,p)=>{
  for(let i=0;i<236;i++){
   let angle=art()*pi*2,r=Math.sqrt(art())*.81,u=256+222*cos(angle)*r,v=256+222*sin(angle)*r;
   let d=20+art()*22,s=Math.round(225-v*.26+art()*28);
   for(let j=0;j<19;j++){
    let x=u+(art()-.5)*d*2,y=v+(art()-.5)*d*2,t=Math.min(255,s+art()*28);
    g.fillStyle='rgb('+t+','+t+','+(t*.87)+')';g.beginPath();g.ellipse(x,y,d*.39,d*.18,art()*pi,0,pi*2);g.fill()
   }
  }
 },false)
}
function parse(name,data){
 const n=new DataView(data.buffer).getUint32(12,true),g=JSON.parse(new TextDecoder().decode(data.subarray(20,n+20)));
 const ar=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return new ({5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType])(data.buffer,28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='SCALAR'?1:3))};
 const ps=g.meshes[0].primitives.map(p=>[ar(p.attributes.POSITION),ar(p.indices),g.materials[p.material].name]);
 const l=[Infinity,Infinity,Infinity],h=l.map(x=>-x);let count=0;
 for(const [v,ix] of ps){count+=ix.length/3;v.forEach((x,i)=>{l[i%3]=Math.min(l[i%3],x);h[i%3]=Math.max(h[i%3],x)})}
 model[name]={ps,l,h};statistics.kits[name]={count,instances:0,bounds:[l,h]};
}
async function initMaterials(){
 for(let [id,c] of Object.entries(BINARY)){
  if(c.startsWith('/9j/')){const map=await new T.TextureLoader().loadAsync('data:image/jpeg;base64,'+c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;textures[id]=map}
  else parse(id,Uint8Array.from(atob(c),t=>t.charCodeAt(0)))
 }
 for(let i=-1;i<=3;i++)windows('win'+i,i);signs();plates()
 for(let id of ['plain','shine',...Object.keys(textures)]){
  const foliage=id==='crowns',glass=id==='shine'||id==='win2'||id.startsWith('inside');
  const attr={vertexColors:true,map:textures[id]||null,side:foliage?T.DoubleSide:T.FrontSide,alphaTest:foliage?.45:0};
  const m=materials[id]=glass?new T.MeshPhongMaterial({...attr,shininess:26,specular:0x425060}):new T.MeshLambertMaterial(attr);
  if(id.startsWith('inside')||id.startsWith('logo')||id.startsWith('blade')){m.emissiveMap=m.map;m.emissive.setScalar(id.startsWith('inside')?.42:.24)}
 }
}
function plates(){
 const varied=randseed(566)
 for(let [nm,cols,rows,offX,offY,w,h,ink] of [['baseFlat',4,4,.22,.25,.56,.5,'#2b3138'],['baseHigh',8,8,.08,.12,.84,.7,'#33475a'],['baseStore',3,2,.22,.25,.56,.3,'#2b3138']]){
  paint(nm,512,512,(g,p)=>{
   p(0,0,512,512,'#f2efe9')
   for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=(i+offX)*512/cols,y=(j+offY)*512/rows
    p(x,y,w*512/cols,h*512/rows,varied()<.18?'#c9b98a':ink)
    p(x,y,w*512/cols,h*92/rows,'#fff3')
    if(cols===4)p(x+2,y+h*512/rows+3,w*512/cols+3,2,'#0004')
   }
  })
 }
 paint('menu',300,300,(g,p)=>{
  g.fillStyle='#24312c';g.fillRect(0,0,300,300);g.fillStyle='#f4deb3';g.font='bold 35px "Noto Serif CJK SC", serif';g.fillText('今日推荐',62,53)
  g.font='26px sans-serif';g.fillStyle='#eee6cf';g.fillText('鲜柠茶　　　 18',28,122);g.fillText('红豆冰　　　 16',28,175);g.fillText('桂花乌龙　　 22',28,234)
  for(let i of [18,282])p(i,12,1,273,'#fbecb6');p(31,76,233,1,'#fff4ca')
 },false)
}
