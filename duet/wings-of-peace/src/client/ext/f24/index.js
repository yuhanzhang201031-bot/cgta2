import * as T from 'three';
import {makeShop,mix,trim,deep,soot,glint,ochre,cream,rust,stencil} from './geometry.js';
import {colors,hull,underDeck,inlay} from './hulls.js';

export const f24Catalog = Object.freeze([
  {id:'f24_izumo',name:'出云',label:'IZUMO',key:'izumo',mark:'183'},
  {id:'f24_queen_elizabeth',name:'伊丽莎白女王',label:'QUEEN ELIZABETH',key:'queen',mark:'R08'},
  {id:'f24_horizon',name:'地平线级',label:'HORIZON',key:'horizon',mark:'D620'}
].map(Object.freeze));

function lantern(s,x,y,z,w,l,h,light,rim) {
  // A cut-glass ribbon with alternating facets. The cap casts a small lip shadow.
  s.loft(x,z,[[y-.12,w*.83,l*.91],[y,w,l],[y+.041,w,l]],[light,rim],.2);
  let [a,b]=s.loft(x,z,[[y+.039,w*.965,l*.963],[y+h,w*1.04,l*1.03]],
    [glint],.19,null,1);
  s.loft(x,z,[[y+h-.003,w*1.1,l*1.07],[y+h+.072,w*1.1,l*1.07],[y+h+.103,w*.99,l]],
    [light,rim],.19,rim);
  if(s.far)return;
  const edge=(loop,i,t)=>loop[i].map((f,j)=>mix(f,loop[(i+1)%8][j],t));
  for(let i=0;i<8;i++){
    const len=Math.hypot(a[i][0]-a[(i+1)%8][0],a[i][2]-a[(i+1)%8][2]);
    const n=Math.max(1,Math.round(len/.168));
    const dx=a[i][0]-a[(i+1)%8][0],dz=a[i][2]-a[(i+1)%8][2];
    const normal=[-dz/len,0,dx/len];
    const pos=(loop,t)=>edge(loop,i,t).map((f,j)=>f+normal[j]*.012);
    for(let k=0;k<n;k++){
      const p=k/n,q=(k+1)/n;
      s.face([pos(a,p),pos(a,q),pos(b,q),pos(b,p)],
        [0x20506a,0x327084,0x427f93,0x224b61][(k+i)%4],normal,1,[.62,.83,1.48,1.19]);
      s.rod(pos(a,p),pos(b,p),.014,light,4);
    }
  }
}
function cap(s,x,y,z,w,l,h,tone) {
  s.loft(x,z,[[y,w,l],[y+h*.72,w*.88,l*.78,0,-.07],[y+h,w*.9,l*.81,0,-.093]],
    [tone,soot],.19,deep);
  if(s.far)return;
  for(let i=-1;i<=1;i++)s.block(x+i*w*.17,y+h,z-.094,w*.044,.016,l*.56,0x61717b);
}
function pennant(s,x,y,z,c) {
  if(s.far)return;
  s.post(x,y,z,.014,.48,trim,.009,5);
  const pts=[[x,y+.44,z],[x+.045,y+.42,z-.2],[x-.012,y+.36,z-.43],[x+.045,y+.265,z-.2],[x,y+.27,z]];
  for(const k of [-1,1]){
    s.face([pts[0],pts[1],pts[3],pts[4]],c,[k,0,0]);
    s.face([pts[1],pts[2],pts[3]],cream,[k,0,0]);
  }
}
function pinstripe(s,x,h,z1,z2,c,w=.034,step=.83) {
  for(let z=z1;z<z2;z+=step)s.stroke([x,h,z],[x,h,Math.min(z+step*.63,z2)],w,c);
}
function rosette(s,x,h,z,r,c){
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2;
    s.arc(x,h,z,r,.038,c,a+.082,a+1.49,10);
    const t=(v)=>[x+Math.sin(a)*v,h+.001,z+Math.cos(a)*v];
    s.stroke(t(r-.13),t(r+.102),.047,c);
  }
  s.stroke([x-.21,h,z],[x+.21,h,z],.031,c);
}
function izumo(s) {
  const {wall,light,rim,deckY:d}=colors.izumo, {loft,block,rail,post,far}=s;
  const x=-1.43;
  // One long bridge with two short dark shoulders and an open crown.
  loft(x,.69,[[d-.055,1.06,6.41],[d+.48,1.01,6.04],[d+.71,.84,5.47,0,.1]],
    [wall,light],.166,rim);
  loft(x,2.24,[[d+.42,.91,2.93],[d+1.22,.79,2.14,0,.24]],[light],.2);
  lantern(s,x,d+1.11,2.57,1.12,2.14,.27,light,rim);
  loft(x,2.15,[[d+1.48,.61,.99],[d+1.64,.48,.76]],[light],.18);
  lantern(s,x,d+.74,-1.42,.91,1.45,.21,wall,rim);
  for(const z of [-.82,.52])cap(s,x,d+.65,z,.77,.97,.89,wall);
  loft(x,1.56,[[d+1.43,.53,.62],[d+2.49,.175,.19,0,-.12]],[wall],.12);
  post(x,d+2.45,1.44,.068,.72,soot,.04,far?5:9);
  block(x,d+2.33,1.45,.78,.052,.32,rim);
  if(far){s.stroke([.3,d+.01,-10.96],[.3,d+.01,11.1],.093,cream);return;}
  for(const k of [-1,1]){
    inlay(s,k,x+k*.536,d+.16,.52,4.7,.178,deep,21);
    s.rod([x+k*.31,d+1.5,1.97],[x+k*.092,d+2.38,1.47],.038,trim);
    rail([[x+k*.49,d+1.483,1.83],[x+k*.49,d+1.483,3.34]],.081);
    block(x+k*.467,d+.722,2.78,.099,.257,.94,rim);
    stencil(s,'183',[x+k*.522,d+.848,2.78],[k,0,0],.163);
    for(const z of [-1.68,-.19,1.22])block(x+k*.531,d+.021,z,.048,.391,.054,light);
  }
  pennant(s,x,d+3.056,1.44,rust);
  block(x,d+2.67,1.44,.46,.033,.095,trim);
  const h=d+.013;
  for(const z of [-8.7,-4.51,-.32,3.87,8.06])rosette(s,.46,h,z,.793,cream);
  for(const k of [-1,1]){
    pinstripe(s,.46+k*1.02,h,-10.73,9.24,cream,.035,.64);
    for(const z of [-10.6,-6.62,-2.39,1.76,5.97,9.69])
      block(.46+k*.24,h,z,.29,.007,.078,ochre);
  }
  s.stroke([-1.06,h,-10.83],[-1.06,h,-2.95],.047,ochre);
  s.stroke([-1.06,h,-2.95],[-.72,h,-2.36],.047,ochre);
  s.stroke([-.72,h,-2.36],[-.72,h,6.19],.047,ochre);
  stencil(s,'183',[.03,h,10.74],[0,1,0],.801);
}

function rise(z){const t=(z-6.7)/5.225;return .68*t*t;}
function jump(s,d) {
  const l=-.12,r=2.025, n=s.far?4:18;
  for(let i=0;i<n;i++) {
    const a=mix(6.7,11.925,i/n),b=mix(6.7,11.925,(i+1)/n);
    const v=(x,z,t=0)=>[x,d+.017+rise(z)+t,z];
    const strip=(x0,x1,c,t)=>s.face([v(x0,a,t),v(x0,b,t),v(x1,b,t),v(x1,a,t)],c,[0,1,0],t?2:0);
    strip(l,r,0x4a5968,0);
    for(const x of [l,r]){
      const k=x===l?-1:1;
      s.face([[x,d,a],[x,d,b],v(x,b),v(x,a)],0x8194a3,[k,0,0]);
      strip(x-k*.095,x-k*.034,cream,.008);
    }
    strip(.914,1.001,ochre,.013);
    if(!s.far&&i%2===0)strip(.048,.104,cream,.009);
  }
  const z=11.925;
  s.face([[l,d,z],[r,d,z],[r,d+.017+rise(z),z],[l,d+.017+rise(z),z]],0x859aa6,[0,0,1]);
  if(!s.far) {
    s.block(.95,d+.607,z+.009,2.1,.083,.037,trim);
    for(let i=0;i<9;i++)s.block(.028+i*.23,d+.244,z+.015,.135,.24,.016,soot);
  }
}
function queen(s) {
  const {wall,light,rim,deckY:d}=colors.queen,{loft,post,block,rail,far}=s;
  jump(s,d);
  for(const fwd of [true,false]) {
    const x=-2.178,z=fwd?3.76:-3.69,sign=fwd?1:-1;
    const h=fwd?1.27:1.08;
    loft(x,z,[[d-.046,1.23,3.17],[d+.56,1.16,2.86],[d+h,.897,2.334,0,.057*sign]],
      [wall,light],.26,rim);
    lantern(s,x,d+h-.134,z+sign*.44,1.328,1.98,.276,light,rim);
    cap(s,x,d+h-.094,z-sign*.714,.83,1.078,fwd?.988:.87,wall);
    loft(x,z+.42*sign,[[d+h+.238,.766,.85],[d+h+.993,.44,.535,0,-.115]],[wall],.18,light);
    block(x,d+h+.976,z+.42*sign-.115,.63,.108,.63,rim,.16);
    post(x,d+h+1.07,z+.42*sign-.115,.096,fwd?.69:.41,wall,.044,6);
    if(!fwd)post(x,d+h+1.13,z-.53,.248,.294,light,.157,8);
    if(far)continue;
    for(const k of [-1,1]){
      inlay(s,k,x+k*.609,d+.18,z,.99,.214,deep,7);
      block(x+k*.573,d+.587,z+.53*sign,.098,.278,.882,rim);
      stencil(s,fwd?'R08':'Q',[x+k*.628,d+.726,z+.53*sign],[k,0,0],.183);
      rail([[x+k*.572,d+h+.251,z+.44*sign-.69],[x+k*.572,d+h+.251,z+.44*sign+.69]],.088);
      for(let j=0;j<4;j++)block(x+k*.521,d+.713+j*.087,z-.614*sign,.113,.034,.54,soot);
    }
    if(fwd)pennant(s,x,d+h+1.679,z+.305,ochre);
    for(let j=0;j<4;j++)block(x+.18*j-.278,d+h+.254,z+.928*sign,.052,.134,.085,trim);
  }
  const h=d+.015;
  s.stroke([.958,h,-10.89],[.958,h,6.703],.086,ochre);
  s.stroke([-.053,h,-10.86],[-.053,h,6.703],.059,cream);
  s.stroke([1.947,h,-10.71],[1.947,h,6.703],.054,cream);
  if(far)return;
  pinstripe(s,.226,h,-10.81,6.66,cream,.035,.59);
  for(const z of [-8.89,-5.378,-1.802,1.78,5.33]){
    rosette(s,-.832,h,z,.534,0xd1d6cc);
    s.stroke([1.538,h,z],[1.888,h,z],.041,cream);
    s.stroke([.306,h,z],[.661,h,z],.041,cream);
  }
  for(let i=0;i<13;i++){
    const z=-7.26+1.13*i;
    s.stroke([2.234,h,z],[2.563,h,z+.21],.038,ochre);
    s.stroke([2.563,h,z+.21],[2.234,h,z+.42],.038,ochre);
  }
  for(const z of [-6.3,-.21]){
    const w=1.48;
    for(const u of [z-w/2,z+w/2])s.stroke([-2.51,h,u],[-1.71,h,u],.036,cream);
    for(const x of [-2.51,-1.71])s.stroke([x,h,z-.74],[x,h,z+.74],.036,cream);
  }
  stencil(s,'R08',[.32,h+.012,-11.357],[0,1,0],.68);
}

function horizon(s) {
  const {wall,light,rim,deckY:d,accent}=colors.horizon,{loft,post,block,rail,far}=s;
  const h=d+.13;
  // Sloped facades, forward prism and rear open crown give three distinct negative spaces.
  loft(0,2.68,[[h-.033,2.431,6.32],[h+.695,2.36,5.51,0,-.11],[h+1.333,1.96,3.88,0,.126]],
    [wall,light],.19,rim);
  loft(0,-3.72,[[d-.01,2.392,5.78],[h+.963,2.06,4.99,0,.054]],[wall],.144,rim);
  loft(0,-.318,[[h-.02,2.313,1.89],[h+.61,1.94,1.61]],[rim],.18,soot);
  lantern(s,0,h+1.234,3.833,2.35,2.13,.34,light,rim);
  loft(0,2.663,[[h+1.26,1.552,2.26],[h+1.891,1.216,1.8],
    [h+3.28,.619,.742,0,-.209],[h+3.409,.715,.811,0,-.219]],[light,wall,rim],.252,soot);
  post(0,h+3.4,2.444,.22,.213,light,.185,8);
  post(0,h+3.608,2.444,.054,.48,soot,.023,6);
  cap(s,0,h+1.291,1.16,1.373,1.359,1.21,wall);
  cap(s,0,h+.96,-3.284,1.327,1.27,1.532,light);
  for(const k of [-1,1]){
    s.rod([k*.455,h+.905,-2.6],[k*.179,h+3.02,-1.994],.074,rim);
    s.rod([k*.566,h+.905,-1.557],[k*.179,h+3.02,-1.994],.074,light);
  }
  block(0,h+2.905,-1.994,.791,.134,.802,rim,.14);
  post(0,h+3.03,-1.994,.262,.179,light,.386,far?6:10);
  post(0,h+3.205,-1.994,.386,.367,light,.223,far?6:10);
  post(0,h+3.57,-1.994,.223,.069,trim,.074,far?6:10);
  if(far)return;
  for(const k of [-1,1]){
    block(k*1.20,h+.209,3.619,.158,.476,1.755,wall,.1);
    stencil(s,'D620',[k*1.288,h+.441,3.619],[k,0,0],.365);
    inlay(s,k,k*1.163,h+.11,-4.593,1.59,.373,deep,8);
    inlay(s,k,k*1.143,h+.27,-2.598,1.369,.341,soot,4);
    inlay(s,k,k*1.025,h+.753,2.161,1.28,.252,rim,7);
    for(let i=0;i<4;i++){
      block(k*1.103,h+.52+i*.082,-4.336,.092,.039,1.324,light);
      block(k*1.117,h+.546+i*.092,.625,.148,.047,.656,soot);
    }
    rail([[k*.941,d,-11.67],[k*1.077,d,-9.25],[k*1.129,d,-7.08]],.176);
    rail([[k*1.207,h+.03,5.71],[k*1.057,h+.078,7.28],[k*.843,h+.131,8.9],
      [k*.531,h+.234,10.41],[k*.127,h+.339,11.7]],.166,trim,.483);
    rail([[k*.922,h+.961,-5.644],[k*.922,h+.961,-3.195]],.156);
    s.rod([k*.19,h+2.718,-2.121],[-k*.387,h+1.585,-2.41],.047,light);
    for(let i=0;i<3;i++)
      s.block(k*(.711-i*.033),h+1.714+i*.13,2.838,.191,.042,.803,rim);
    for(let j=0;j<5;j++)block(.159*k,.432+j*.086,-12.009,.247,.037,.023,light);
  }
  block(0,h+.031,-6.197,1.338,.758,.076,deep);
  for(let j=0;j<7;j++)block(0,h+.084+j*.095,-6.241,1.24,.072,.026,rim);
  pennant(s,0,h+3.913,2.444,accent);
  const v=d+.013;
  rosette(s,0,v,-9.411,.819,cream);
  for(const k of [-1,1]){
    s.stroke([k*.781,v,-11.573],[k*.924,v,-7.241],.043,cream);
    s.stroke([k*.237,v,-9.13],[k*.237,v,-9.69],.067,cream);
  }
  s.stroke([-.232,v+.001,-9.411],[.232,v+.001,-9.411],.068,cream);
  pinstripe(s,0,v,-11.565,-10.43,ochre,.044,.34);
  for(const z of [6.3,7.11,7.92]){
    const y=h+.031+.037*(z-5.71);
    s.stroke([-.481,y,z],[.481,y,z],.043,trim);
  }
}

const makers={izumo,queen,horizon};
export function createF24(id,detail='near') {
  const spec=f24Catalog.find(e=>e.id===id);
  if(!spec)throw new RangeError('Unknown F24 art id');
  if(detail!=='near'&&detail!=='far')throw new RangeError('Expected near or far');
  const shop=makeShop(detail==='far');
  hull(shop,spec.key);
  if(spec.key!=='horizon')underDeck(shop,spec.key);
  makers[spec.key](shop);
  return shop.finish(id+'/'+detail);
}

// Optional Three.js distance switch. The threshold is in the caller's scene units.
export function createF24LOD(id,threshold=68){
  if(!Number.isFinite(threshold)||threshold<=0)throw new RangeError('Expected a positive threshold');
  const root=new T.LOD();
  root.name=id;
  root.addLevel(createF24(id,'near'),0);
  root.addLevel(createF24(id,'far'),threshold,.085);
  root.levels[1].object.visible=false;
  return root;
}

// Call only on an exclusively owned result of createF24 or createF24LOD.
export function disposeF24(root){
  root.removeFromParent();
  root.traverse(n=>{if(n.isMesh){n.geometry.dispose();n.material.dispose();}});
  root.clear();
  if(root.isLOD)root.levels.length=0;
}
