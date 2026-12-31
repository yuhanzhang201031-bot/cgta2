// F21 | visual-only, dimensionless waterline studies. All vertices are authored here.
// Sketch axes are longitudinal, up, across. Emit the host art convention with the bow at +Z.
import { BufferGeometry, Float32BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, LOD } from 'three';

export const F21 = Object.freeze([
  { id: 'f21_052d', label: '052D', title: '驱逐舰', motif: '折面高艏 · 阶梯舰桥', accent: '#df815a' },
  { id: 'f21_054a', label: '054A', title: '护卫舰', motif: '收腰侧廊 · 桁架高桅', accent: '#52b9be' },
  { id: 'f21_075',  label: '075', title: '两栖攻击舰', motif: '通长平甲板 · 偏置舰岛', accent: '#efb650' }
].map(Object.freeze));

const shell = '#a6b5bf', pale = '#c1cdd0', glint = '#e6e6db', shade = '#728594',
      steel = '#5d717c', floor = '#586975', black = '#273744', inset = '#374956',
      glass = '#174156', aqua = '#32758a', warm = '#fab55a', safety = '#d55534';
const sides = [-1,1], up = [0,1,0], down = [0,-1,0], tau = Math.PI*2;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]),
      mul=(a,k)=>a.map(v=>v*k), mix=(a,b,t)=>add(a,mul(sub(b,a),t)),
      dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
      cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
      unit=a=>mul(a,1/Math.hypot(...a));

function atelier(near) {
  const batches = new Map(), colors = new Map();
  function triangle(a,b,c,face,tint,light=1) {
    const kind = tint===glass || tint===aqua ? 'glass' : tint===warm ? 'amber' : 'paint';
    if (!batches.has(kind)) batches.set(kind, {pos:[],rgb:[]});
    if (!colors.has(tint)) colors.set(tint,new Color(tint));
    const {pos,rgb}=batches.get(kind), {r,g,b:blue}=colors.get(tint);
    const n=cross(sub(b,a),sub(c,a));
    if (dot(n,n)<1e-16) return;
    const winding=dot(n,face)<0 ? [a,c,b] : [a,b,c];
    for (const [x,y,z] of winding) {
      // A soft baked occlusion gradient keeps the lower strakes legible on a distant model.
      const k=light*(0.81 + Math.min(0.19,Math.max(0,y)*0.043));
      pos.push(-z,y,x); rgb.push(k*r,k*g,k*blue);
    }
  }
  function quad(a,b,c,d,f,col,k) {triangle(a,b,c,f,col,k); triangle(a,c,d,f,col,k)}
  function cap(loop,f,col,k=1) {
    const middle=mul(loop.reduce(add),1/loop.length);
    loop.forEach((p,i)=>triangle(middle,p,loop[(i+1)%loop.length],f,col,k));
  }
  // Closed, chamfered two-level blocks. The crown can be shifted for a raked outline.
  function block(x,y,z,L,H,B,col,cut=0,shrink=0,shift=0,roof=col) {
    function level(l,b,h,dx) {
      const u=x+dx-l/2, v=x+dx+l/2, i=z-b/2, j=z+b/2, c=Math.min(cut,b*.48,l*.48);
      return (c ? [[u+c,i],[v-c,i],[v,i+c],[v,j-c],[v-c,j],[u+c,j],[u,j-c],[u,i+c]]
                : [[u,i],[v,i],[v,j],[u,j]]).map(([a,b])=>[a,h,b]);
    }
    const bot=level(L,B,y,0),top=level(L-2*shrink,B-2*shrink,y+H,shift);
    const mid=[x+shift/2,y+H/2,z];
    for(let i=0;i<bot.length;i++){
      const j=(i+1)%bot.length;
      quad(bot[i],bot[j],top[j],top[i],sub(mix(bot[i],bot[j],.5),mid),col);
    }
    if(cut) {cap(top,up,roof); cap(bot,down,col,.72)}
    else {quad(...top,up,roof); quad(...bot,down,col,.72)}
  }
  function rod(a,b,r,col,n=5,r2=r) {
    const w=unit(sub(b,a)),s=unit(cross(w,Math.abs(w[1])>.95 ? [1,0,0]:up)),t=cross(w,s);
    const axis=i=>add(mul(s,Math.cos(tau*i/n)),mul(t,Math.sin(tau*i/n)));
    const bottom=i=>add(a,mul(axis(i),r)), top=i=>add(b,mul(axis(i),r2));
    for(let i=0;i<n;i++){
      quad(bottom(i),bottom(i+1),top(i+1),top(i),axis(i+.5),col);
      triangle(a,bottom(i),bottom(i+1),mul(w,-1),col);
      triangle(b,top(i),top(i+1),w,col);
    }
  }
  function deckLine(x,y,z,u,v,width,col) {
    const p=[x,y,z],q=[u,y,v],off=mul(unit([v-z,0,x-u]),width/2);
    quad(add(p,off),sub(p,off),sub(q,off),add(q,off),up,col);
  }
  function ring(x,y,z,r,width,col,count=40,skip=0) {
    const p=(i,d)=>[x+d*Math.cos(tau*i/count),y,z+d*Math.sin(tau*i/count)];
    for(let i=0;i<count;i++){
      if(skip && i%skip===0) continue;
      quad(p(i,r),p(i+1,r),p(i+1,r-width),p(i,r-width),up,col);
    }
  }
  function rail(a,b,h=.57,col=pale) {
    if(!near)return;
    const n=Math.ceil(Math.hypot(...sub(a,b))/1.52);
    for(let i=0;i<=n;i++){
      const p=mix(a,b,i/n);
      block(p[0],p[1]-.03,p[2],.048,h+.05,.048,col);
    }
    for(const j of [.48,1])rod(add(a,mul(up,h*j)),add(b,mul(up,h*j)),.026,col,4);
  }
  function group(id) {
    const root=new Group();
    root.name=id+(near?'_near':'_far');
    for(const [kind,{pos,rgb}] of batches){
      const g=new BufferGeometry();
      g.setAttribute('position',new Float32BufferAttribute(pos,3));
      g.setAttribute('color',new Float32BufferAttribute(rgb,3));
      g.computeVertexNormals();g.computeBoundingSphere();
      const mat=new MeshStandardMaterial({vertexColors:true,roughness:kind==='glass'?.24:.77,
        metalness:kind==='glass'?.18:.045, emissive:kind==='amber'?0x854013:0});
      const mesh=new Mesh(g,mat);
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=root.name+'_'+kind;root.add(mesh);
    }
    return root;
  }
  return {near,quad,triangle,block,rod,rail,deckLine,ring,group};
}

// Silhouette strips. Each entry describes a hand-drawn vertex on the deck edge.
// Deliberately different stems, transoms, chines and sheer for the three designs.
const outlines = [
  [[-50,4.38,3.75],[-47,4.94,3.75],[-35,5.35,3.75],[-27,5.76,3.75],[-14,6.06,3.75],
   [0,6.1,3.75],[13,5.94,3.75],[22,5.66,3.75],[27,5.3,3.95],[34,4.38,4.3],
   [40,3.17,4.68],[46,1.52,5.09],[50,.12,5.41]],
  [[-50,3.6,3.15],[-48,4.2,3.15],[-43,4.66,3.15],[-31,5.22,3.15],[-22,5.43,3.15],
   [-8,5.58,3.15],[10,5.47,3.15],[20,5.26,3.15],[24,5.12,3.15],[29,4.94,3.72],
   [34,4.42,4.06],[40,3.45,4.47],[45,2.09,4.8],[48,.95,5.03],[50,.11,5.2]],
  [[-50,8.25,7.35],[-48,8.87,7.35],[-37,9.05,7.35],[-13,9.12,7.35],[13,9.12,7.35],
   [31,9.09,7.35],[37,8.82,7.35],[42,7.43,7.35],[46,5.51,7.35],[49,2.59,7.35],[50,.52,7.35]]
];
function exterior(A,i) {
  const {near,quad,block,rail}=A,wide=i===2,outline=outlines[i];
  const profile=wide ? [[-.6,.84,2],[-.19,.9,1.8],[.35,.91,1.7],[.74,.96,1.15],[.94,1,.1],[1,1,0]]
                     : [[-.6,.7,3.9],[-.19,.85,3.2],[.35,.9,2.8],[.65,1.01,1.3],[.96,1,.1],[1,.998,0]];
  const paint=['#af4e40','#2e3b44','#7f929e',i===1?'#9cb0b7':shell,pale];
  function at([x,w,h],row,s){
    const [t,b,drift]=profile[row];
    return [x-drift*(Math.max(0,(x-27)/23)**2 - .31*Math.max(0,(-39-x)/11)),t<0||row===2?t:t*h,w*b*s];
  }
  for(let j=0;j<outline.length-1;j++){
    const a=outline[j],b=outline[j+1];
    for(const s of sides){
      for(let r=0;r<5;r++)
        quad(at(a,r,s),at(b,r,s),at(b,r+1,s),at(a,r+1,s),[0,0,s],paint[r]);
      if (near && !wide && (a[0]>20 || a[0]<-32))
        rail(at(a,5,s),at(b,5,s),.46);
    }
    quad(at(a,5,-1),at(a,5,1),at(b,5,1),at(b,5,-1),up,floor);
    quad(at(a,0,-1),at(a,0,1),at(b,0,1),at(b,0,-1),down,paint[0]);
  }
  for(const s of sides){
    const end=outline.at(s>0?-1:0);
    for(let r=0;r<5;r++)quad(at(end,r,-1),at(end,r,1),at(end,r+1,1),at(end,r+1,-1),[s,0,0],paint[r]);
  }
  // Fitted paint follows the facet of the shell. The glyphs denote the study, not a hull number.
  function panel(x,y,L,H,s,col,bias=.032) {
    function point(u,v){
      const j=outline.findIndex(e=>e[0]>=u);
      const a=outline[j-1],b=outline[j], w=mix(a,b,(u-a[0])/(b[0]-a[0]));
      const row=v<.65*w[2] ? 2:3, low=at(w,row,s),high=at(w,row+1,s);
      const t=(v-low[1])/(high[1]-low[1]),p=mix(low,high,t);
      return [p[0],p[1],p[2]+s*bias];
    }
    quad(point(x-L/2,y),point(x+L/2,y),point(x+L/2,y+H),point(x-L/2,y+H),[0,0,s],col);
  }
  const glyphs={0:'abcdef',2:'abdeg',4:'bcfg',5:'acdfg',7:'abc',A:'abcefg',D:'bcdeg'};
  for(const s of sides) {
    const tag=['052D','054A','075'][i],k=wide?1.34:1;
    const segments=[[0,1.6,.85,.16],[.41,.86,.16,.72],[.41,.09,.16,.7],[0,0,.85,.16],
                    [-.41,.09,.16,.7],[-.41,.86,.16,.72],[0,.80,.85,.16]];
    for(let n=0;n<tag.length;n++) for(const seg of glyphs[tag[n]]) {
      const [x,y,l,h]=segments[seg.charCodeAt(0)-97];
      panel((wide?36.65:33)+s*((n-(tag.length-1)/2)*1.29+x)*k,(wide?1.69:1.48)+y*k,l*k,h*k,s,glint,.072);
    }
    if(!near) continue;
    for (const x of (wide?[-44,-40,-29,-24,-17,-13,-8,2,8,16,20,24,36]:
                             [-46,-44,-32,-28,-26,-11,-9,1,6,20,22,24,39,40,41]))
      panel(x,wide?4.68:i===1?2.45:2.86,.54,.19,s,inset,.054);
    // small painted scuff lines and shortened trim at the waterline
    for(let x=-43;x<34;x+=3.3)panel(x,.64+Math.sin(x*1.1)*.075,.86,.045,s,steel);
    if(wide) for(const x of [-35,-17,1,19]) {
      panel(x,2.2,6.4,.11,s,pale);
      panel(x+3,2.25,.24,.48,s,pale);
    }
    if(!wide)for(const x of [-47,-35,23])block(x,outline[0][2],s*(x<-40?3:4.08),.82,.19,.29,steel,.08);
  }
}

// Generic trim. Covers, seams, blank doors and glass are decorative surfaces only.

// The foredeck is a blank exhibition surface. A folded bird in flat paint follows its camber.
function foredeck(A,i) {
  const {near,rod,block,quad,triangle}=A,line=outlines[i];
  function h(x) {
    const j=line.findIndex(e=>e[0]>=x);
    return mix(line[j-1],line[j],(x-line[j-1][0])/(line[j][0]-line[j-1][0]))[2];
  }
  const p=([x,z],d=.035)=>[x,h(x)+d,z];
  const a=i===0?'#e2a071':'#61b7be';
  for(const s of sides) {
    const tip=p([35.85,0]), elbow=p([31.4,2.68*s]),neck=p([32.61,.32*s]),tail=p([30.55,.07*s]);
    triangle(tip,elbow,neck,up,glint);
    triangle(elbow,neck,tail,up,s===1?pale:shade);
    triangle(p([30.91,2.58*s]),p([30.09,.35*s]),p([29.33,1.23*s]),up,a);
    if(!near)continue;
    for(let j=line.findIndex(e=>e[0]>=20);j<line.length-2;j++){
      const [x,w]=line[j],[u,b]=line[j+1];
      quad(p([x,(w-.34)*s]),p([x,(w-.43)*s]),p([u,(b-.43)*s]),p([u,(b-.34)*s]),up,pale);
    }
    for(const [x,z] of [[27.56,3.07],[37.58,2.23],[41.89,1.45]]) {
      const q=z*s,y=h(x);
      block(x,y-.1,q,1.12,.24,.57,steel,.095,0,0,shade);
      for(const k of sides) {
        const X=x+.25*k;
        rod([X,y+.11,q],[X,y+.49,q],.111,black,7);
        rod([X,y+.455,q],[X,y+.535,q],.168,steel,7);
      }
    }
    for(const x of [27.2,36.59,39.2,44.1]) {
      const w=x<36?2.5:x>40?.86:1.56;
      quad(p([x,.02*s]),p([x+.04,.02*s]),p([x+.04,w*s]),p([x,w*s]),up,shade);
    }
    rod(p([38.1,.48*s],.12),p([42.8,.32*s],.12),.077,'#c7ab80',6);
    for(let j=0;j<2;j++) {
      const k=.56-j*.155;
      function point(n) {return p([27.85+Math.cos(n*tau/16)*k,1.36*s+Math.sin(n*tau/16)*k],.12)}
      for(let n=0;n<16;n++)rod(point(n),point(n+1),.072,'#dcc9a1',4);
    }
  }
  if(!near)return;
  block(45.27,h(45.27)-.09,0,1.19,.27,1.05,steel,.18,0,0,shade);
  rod([45.27,h(45.27)+.18,0],[45.27,h(45.27)+.53,0],.32,pale,12);
  rod([45.27,h(45.27)+.53,0],[45.27,h(45.27)+.63,0],.39,steel,12);
  rod([48.05,h(48.05),0],[48.05,h(48.05)+1.68,0],.042,pale,5);
  block(48.05,h(48.05)+1.68,0,.1,.13,.1,warm);
}

function trim(A,accent) {
  const {near,block,quad,rod,rail,deckLine,ring}=A;
  function stripe(x,y,z,L,H,s,col) {
    quad([x-L/2,y,z],[x+L/2,y,z],[x+L/2,y+H,z],[x-L/2,y+H,z],[0,0,s],col);
  }
  function grille(x,y,z,L,H,s,n=5) {
    stripe(x,y,z,L,H,s,inset);
    if(near)for(let j=0;j<n;j++)stripe(x,y+.055+H*j/n,z+s*.02,L,.055,s,shade);
  }
  function ports(x,y,z,n,step,s) {
    if(!near)return;
    for(let j=0;j<n;j++){
      const q=x+step*(j-(n-1)/2);
      stripe(q,y,z,.49,.35,s,black);
      stripe(q,y+.04,z+s*.017,.41,.26,s,j%7===1?warm:j%4===2?aqua:glass);
      stripe(q,y-.04,z+s*.018,.61,.045,s,glint);
    }
  }
  function cabin(x,y,z,L,B,H,c) {
    // projecting brow, wrap-around windows and a contrasting shadow reveal
    const h=H*.27;
    block(x,y,z,L,H-h,B,pale,c,.04,0,shade);
    block(x,y+H-h-.02,z,L-.11,h+.03,B-.11,glass,c,-.11);
    block(x,y+H,z,L+.48,.18,B+.48,glint,c+.06,0,0,steel);
    if(!near)return;
    for(const s of sides){
      const d=B/2*s;
      for(let j=0;j<7;j++){
        const X=x+((j+.5)/7-.5)*(L-2*c-.18);
        const w=(L-2*c-.18)/7-.12;
        quad([X-w/2,y+H-h+.03,z+d-.021*s],[X+w/2,y+H-h+.03,z+d-.021*s],
             [X+w/2,y+H-h*.6,z+d+.033*s],[X-w/2,y+H-h*.49,z+d+.05*s],[0,0,s],aqua,.58);
      }
      for(let j=0;j<=7;j++) {
        const u=x+(j/7-.5)*(L-2*c-.18);
        rod([u,y+H-h,z+d-.03*s],[u,y+H,z+d+.1*s],.051,pale,4);
      }
      stripe(x,y+.27,z+d+.025*s,L-2*c-.1,.085,s,shade);
      ports(x-.18,y+.56,z+d+.02*s,Math.max(2,Math.floor((L-2*c)/1.35)),1.18,s);
      for(let j=0;j<=6;j++){
        const v=z+(j/6-.5)*(B-2*c-.17);
        rod([x+s*(L/2-.04),y+H-h,v],[x+s*(L/2+.09),y+H,v],.052,pale,4);
      }
      block(x+.19*L,y+H+.19,z+(B/2-.32)*s,.34,.18,.23,warm,.07);
      rail([x-L*.32,y+H+.18,z+s*(B/2-.1)],[x+.22*L,y+H+.18,z+s*(B/2-.1)],.36);
    }
  }
  function stack(x,y,z,L,H,B,rake) {
    const top=x-rake;
    block(x,y,z,L,H,B,shell,.63,.39,-rake);
    block(top,y+H-.05,z,L-.48,.76,B-.46,black,.57,.13,-.15,steel);
    if(!near)return;
    block(top-.16,y+H+.69,z,L-1.3,.08,B-1.3,inset,.42);
    for(const s of sides) {
      const q=z+s*(B/2-.22);
      grille(top,y+H+.03,q,L-1.86,.52,s,4);
      for(const t of [.52,.59,.66,.73,.80]) {
        const u=x-t*rake;
        stripe(u,y+t*H,z+s*(B/2-.39*t+.04),L-2.12,.11,s,steel);
      }
    }
  }
  function gallery(x,y,z,L,s) {
    if(!near)return;
    block(x,y,z,L,.18,.93,pale,.16,0,0,steel);
    rail([x-L/2+.1,y+.18,z+.42*s],[x+L/2-.1,y+.18,z+.42*s],.47);
    const n=Math.ceil(L/2.35);
    for(let j=0;j<=n;j++){
      const u=x+(j/n-.5)*(L-.6);
      rod([u,y-.63,z-.37*s],[u,y,z+.34*s],.074,shade,4);
    }
  }
  function float(x,y,z,s,n=3){
    if(!near)return;
    block(x,y,z,n*1.42,.14,.64,steel,.09);
    for(let j=0;j<n;j++) {
      const u=x+(j-(n-1)/2)*1.42;
      rod([u-.55,y+.36,z],[u+.55,y+.36,z],.24,glint,8);
      for(const k of sides)rod([u+k*.33-.04,y+.36,z],[u+k*.33+.04,y+.36,z],.251,shade,8);
      stripe(u,y+.32,z+.251*s,.26,.085,s,safety);
    }
  }
  function hatch(x,y,z,L,B) {
    if(!near)return;
    block(x,y,z,L,.13,B,shade,.22,.045,0,pale);
    for(const s of sides)block(x,y+.13,z+s*B*.31,L-.42,.035,.065,steel);
  }
  function aft(x,y,z,L,H,B) {
    block(x,y,z,L,H,B,shell,.78,.44,0,floor);
    block(x,y+H,z,L-.58,.18,B-.55,pale,.57,0,0,steel);
    if(!near)return;
    const end=x-L*.5;
    // Single flush corrugated mural at the stern.
    block(end+.21,y,z,.57,H*.79,B*.62,shade,.1,.12,0,pale);
    for(let j=0;j<10;j++)block(end-.073+.011*j,y+.11+j*H*.072,z,.08,.065,B*.555,pale);
    for(const s of sides) {
      block(end+.24,y+.25,z+s*B*.34,.13,H*.81,.16,pale);
      block(end+.21,y+H*.85,z+s*B*.36,.23,.23,.22,warm);
      gallery(x+1,y+H*.67,z+s*(B/2+.06),L*.7,s);
      grille(x-L*.21,y+.61,z+s*(B/2-.01),L*.21,H*.28,s);
      ports(x+L*.19,y+H*.39,z+s*(B/2-.11),4,1.09,s);
      float(x+.08*L,y+H+.18,z+s*(B/2-.86),s);
    }
    hatch(x-L*.27,y+H+.18,z,2.76,2.42);
  }
  function pennant(x,y,z) {
    if(!near)return;
    rod([x,y,z],[x,y+2.36,z],.055,shade,6,.032);
    const a=[x,y+2.22,z],b=[x-1.13,y+2.05,z-.25],c=[x-2.12,y+2.12,z-.07];
    for(const s of sides) {
      quad(a,b,sub(b,[0,.7,0]),sub(a,[0,.79,0]),[0,0,s],safety);
      quad(b,c,sub(c,[0,.54,0]),sub(b,[0,.7,0]),[0,0,s],safety);
      stripe(x-.16,y+1.95,z-.04+.05*s,.17,.15,s,warm);
    }
  }
  // Exhibition paint, an open circle and a two-stroke wing. No real deck markings.
  function wing(x,y,z,r) {
    ring(x,y,z,r,.105,glint,near?48:18);
    if(near)ring(x,y+.002,z,r*.88,.05,pale,48,4);
    for(const s of sides){
      deckLine(x-r*.36,y+.009,z+s*r*.62,x+r*.19,z+s*.02,r*.125,glint);
      if(near)deckLine(x-r*.42,y+.016,z+s*r*.39,x-r*.06,z+s*.03,r*.071,accent);
      deckLine(x-.56*r,y+.01,z+s*r*1.17,x+.56*r,z+s*r*1.17,.08,accent);
    }
  }
  return {stripe,grille,ports,cabin,stack,gallery,float,hatch,aft,pennant,wing};
}

// 052D: forward trapezoidal house, tall pedestal and a split, lower after profile.
function folded(A,T) {
  const {near,block,rod,rail}=A, {cabin,stack,gallery,grille,ports,hatch,aft,pennant,wing}=T;
  const y=3.75;
  block(11,y,0,22.8,3.89,11.35,shell,1.51,.84,-.24,steel);
  block(12.07,7.64,0,15.08,3.41,9.28,pale,1.55,.71,-.34,shade);
  block(13.48,11.05,0,10.63,.38,9.28,steel,1.34);
  cabin(13.54,11.43,0,10.38,9.19,2.62,1.36);
  block(8.35,11.05,0,6.76,4.51,5.82,shell,.82,1.04,-.56);
  block(7.91,15.56,0,4.25,4.68,3.58,pale,.63,1.03,-.66);
  block(7.24,20.24,0,2.9,.39,2.39,steel,.5);
  rod([7.24,20.63,0],[7.24,23.67,0],.19,shade,near?8:4,.075);
  block(-5.16,y,0,10.06,3.24,9.38,shade,.61,.5,0,steel);
  stack(-4.81,6.99,0,6.76,5.87,6.16,.56);
  block(-14.05,y,0,9.45,1.59,8.5,shell,.83,.3,0,floor);
  stack(-14.24,5.34,0,5.01,4.21,4.39,.61);
  aft(-24.46,y,0,14.19,4.6,9.35);
  wing(-40.9,y+.033,0,3.52);
  if(!near)return;
  pennant(7.5,21.32,.22);
  for(const s of sides) {
    gallery(10.28,7.48,s*5.04,13.89,s);
    ports(10.56,5.21,s*5.45,10,1.26,s);
    ports(13,9.06,s*4.43,5,1.21,s);
    grille(4.31,4.27,s*5.6,3.24,1.54,s,6);
    gallery(-4.61,6.83,s*4.68,7.67,s);
    T.float(-4.49,7.04,s*3.79,s,4);
    rail([-17.32,y,5.56*s],[-.55,y,5.9*s],.51);
    block(7.91,16.63,s*1.59,2.3,.16,1.38,pale,.28,0,0,steel);
    rod([7.4,15.25,s*1.56],[7.49,16.66,s*2.11],.078,shade);
    block(7.24,20.67,s*.97,.23,.19,.23,warm);
    block(1.02,7.65,s*3.2,1.11,.45,.9,pale,.22);
    hatch(24.17,y+.012,s*2.22,2.47,1.16);
    for(const x of [29,36,43]){
      const q=outlines[0],j=q.findIndex(e=>e[0]>x),p=mix(q[j-1],q[j],(x-q[j-1][0])/(q[j][0]-q[j-1][0]));
      block(x,p[2]-.08,s*(p[1]-.66),.7,.22,.42,steel,.08);
    }
  }
  hatch(-21.5,8.53,0,2.46,3.42);
  for(const s of sides) {
    block(-19.06,8.52,s*2.98,1.87,.74,1.1,pale,.21,.09,0,shade);
    rail([-28.31,8.53,s*3.75],[-18.09,8.53,s*3.75],.51);
    block(12.56,14.23,s*2.9,1.46,.53,.93,shell,.24,.13,0,pale);
  }
  block(-24.48,8.53,0,2.39,.92,2.81,shell,.29,.12,0,shade);
  block(-24.48,9.46,0,2.3,.11,2.74,pale,.3);
  block(20.16,7.65,0,1.87,.34,4.1,shell,.39);
  block(7.37,19.39,0,2.75,.18,2.27,shade,.33);
  hatch(15.16,14.23,0,2.66,2.7);
}

// 054A: cut-away waist, exposed lattice, low rear house, one broad swept cap.
function lattice(A,T) {
  const {near,block,rod,rail}=A, {cabin,stack,gallery,grille,ports,hatch,aft,pennant,wing}=T;
  const y=3.15;
  block(13.12,y,0,20.44,3.22,9.83,shell,1.18,.45,-.19,floor);
  block(13.73,6.37,0,13.03,2.57,8.11,pale,1.42,.48,-.71,steel);
  cabin(14.29,8.94,0,8.61,8.34,2.63,1.24);
  block(7.36,6.37,0,5.92,5.27,6.11,shell,.78,.87,-.48,steel);
  const leg=(s,t,u)=>[6.85-u*1.33+s*(1.78-1.23*u),11.64+u*8.54,t*(1.68-u*1.1)];
  for(const s of sides) for(const t of sides) {
    rod(leg(s,t,0),leg(s,t,1),near?.108:.155,shade,near?6:4,.079);
    if(near) for(let j=0;j<3;j++){
      rod(leg(s,t,j/3),leg(-s,t,(j+1)/3),.061,pale,4);
      rod(leg(s,t,j/3),leg(s,-t,(j+1)/3),.061,pale,4);
    }
  }
  for(const u of [.33,.67,1])block(6.85-u*1.33,11.64+u*8.54-.09,0,4.58-u*2.71,.2,4.38-u*2.36,pale,.23,0,0,steel);
  rod([5.5,20.23,0],[5.5,23.19,0],.13,steel,6,.039);
  block(-4.92,y,0,12.49,2.17,6.95,shade,.72,.26,0,floor);
  stack(-5.81,5.32,0,7.31,6.57,5.72,1.45);
  block(-14.61,y,0,7.42,1.41,7.76,pale,.38,.26,0,floor);
  aft(-25.01,y,0,14.57,4.19,8.53);
  wing(-40.69,y+.026,0,3.21);
  if(!near)return;
  pennant(5.5,20.86,.07);
  for(const s of sides) {
    gallery(13.68,6.21,4.45*s,13.85,s);
    ports(13.48,4.57,4.76*s,12,1.21,s);
    grille(7.34,7.05,s*2.99,2.34,1.15,s);
    rail([-18.01,y,s*4.97],[3.27,y,s*5.36],.59);
    T.float(-14.47,4.56,s*3.07,s);
    block(-3.96,y,s*4.23,5.98,.65,1.36,glint,.59,.08,0,shade);
    block(-4.06,y+.64,s*4.24,5.58,.37,1.26,'#c57842',.52,.17,0,'#de9765');
    for(const x of [-6.23,-1.59]) {
      rod([x,y,s*3.42],[x,5.74,s*3.57],.09,pale);
      rod([x,5.74,s*3.57],[x,5.94,s*4.63],.074,pale);
      rod([x,5.88,s*4.5],[x,4.12,s*4.5],.03,shade,4);
    }
    hatch(25.32,y+.22,s*2.46,1.22,.92);
    rail([-15.43,4.56,s*3.3],[-11.61,4.56,s*3.3],.42);
    block(5.51,20.29,s*.81,.21,.21,.19,warm);
    for(let j=0;j<4;j++)rod([9.71+j*.27,6.41,s*3.49],[9.51+j*.27,8.93,s*3.45],.073,shade,4);
  }
  for(const s of sides) {
    rail([-31.23,7.52,s*3.54],[-18.8,7.52,s*3.54],.47);
    block(-21.64,7.52,s*1.33,3.5,.64,1.84,shell,.39,.16,0,pale);
    for(let j=0;j<3;j++)block(-22.43+.74*j,8.16,s*1.33,.14,.08,1.13,shade);
  }
  hatch(14.07,11.75,0,3.25,3.06);
  hatch(-14.67,4.56,0,3.45,2.83);
}

// 075: overhanging continuous terrace, asymmetric island and open-looking painted recesses.
function terrace(A,T){
  const {near,block,rod,rail,deckLine}=A,{cabin,stack,gallery,grille,ports,hatch,pennant,wing}=T;
  const deck=[[-50,6.18],[-46.46,9.805],[41.55,9.805],[45.26,8.67],[49.96,5.47]];
  for(let j=0;j<deck.length-1;j++){
    const [x,w]=deck[j],[X,W]=deck[j+1];
    for(const s of sides){
      A.quad([x,7.345,s*(w-.21)],[X,7.345,s*(W-.21)],[X,8.01,s*W],[x,8.01,s*w],[0,0,s],pale);
    }
    if(j===0||j===deck.length-2){
      const [u,d]=j===0?deck[0]:deck.at(-1);
      A.quad([u,7.345,-d+.21],[u,7.345,d-.21],[u,8.01,d],[u,8.01,-d],[j===0?-1:1,0,0],pale);
    }
    A.quad([x,8.01,-w],[X,8.01,-W],[X,8.01,W],[x,8.01,w],up,'#4c6071');
    A.quad([x,7.345,-w+.21],[X,7.345,-W+.21],[X,7.345,W-.21],[x,7.345,w-.21],down,shade);
  }
  // The broad stripe changes scale with the deck and remains visible on the far mesh.
  for(const s of sides) {
    deckLine(-46,8.034,s*8.93,43.91,s*8.93,.17,glint);
    deckLine(43.91,8.034,s*8.93,48.97,s*5.11,.17,glint);
    deckLine(-46,8.034,s*8.93,-49.05,s*6.05,.17,glint);
    if(near) {
      for(let i=0;i<24;i++) {
        const x=-45+i*3.74;
        deckLine(x,8.019,s*8.89,x,s*.08,.044,'#65717c');
        deckLine(x,8.052,s*8.64,x+.85,s*8.64,.107,warm);
      }
      for(const x of [-42,-32,-22,-11,1,13,25,36])
        gallery(x,6.59,9.44*s,8.14,s);
      for(const x of [-42,-33,-17,-8,6,15,24,33]) {
        const z=9.04*s;
        block(x,5.05,z,5.41,1.35,.18,inset,.08);
        block(x,5.02,z+s*.11,5.68,.14,.66,shade,.055,0,0,steel);
        for (const d of [-2.26,-.83,.93,2.26])block(x+d,5.16,z+s*.12,.19,1.31,.25,pale);
        rail([x-2.65,5.16,z+s*.39],[x+2.65,5.16,z+s*.39],.56);
        block(x,6.14,z+s*.1,3.4,.12,.22,steel);
        block(x-.48,6.01,z+s*.13,.34,.11,.23,warm);
      }
      for(const x of [-32,-11,13,36])T.float(x,6.76,s*9.74,s,4);
      for(const x of [-25,-1,28]) {
        block(x,2.06,s*8.95,4.74,2.49,.36,shade,.13);
        for(let j=0;j<8;j++)T.stripe(x,2.14+j*.29,s*9.15,4.36,.174,s,shell);
      }
    }
  }
  for(const x of [-35,-16,3,22,39])wing(x,8.047,-2.47,3.52);
  deckLine(-47.75,8.029,2.91,44.53,2.91,.145,'#e0ad62');
  if(near){
    deckLine(-47.75,8.03,3.24,44.53,3.24,.063,glint);
    for(const x of [-42,-29,-21,-10,-2,9,18,28,34])
      deckLine(x,8.03,-7.26,x+2.87,-7.26,.104,pale);
    for(const x of [-41,-26,30,38]) {
      const z=5.81;
      deckLine(x-2.73,8.042,z+1.47,x+2.73,z+1.47,.085,pale);
      deckLine(x-2.73,8.042,z-1.47,x+2.73,z-1.47,.085,pale);
      for(const s of sides)deckLine(x+s*2.73,8.042,z-1.47,x+s*2.73,z+1.47,.085,pale);
    }
    block(-49.94,.65,0,.42,5.66,11.98,shade,.12,.08,.11,steel);
    for(let j=0;j<14;j++)block(-50.12+.011*j,.85+j*.37,0,.13,.22,11.37,shell);
    block(-49.91,6.34,0,.59,.22,13.61,pale,.08);
    rail([-50.04,6.56,-6.55],[-50.04,6.56,6.55],.53);
    for(const s of sides)block(-49.99,5.93,s*6.31,.32,.26,.63,warm);
  }
  const z=6.48;
  block(4.43,8.01,z,32.65,3.62,5.52,shell,.94,.31,0,floor);
  block(9.62,11.63,z,19.37,2.12,4.83,pale,.73,.23,0,steel);
  cabin(14.42,13.75,z,11.78,5.76,2.63,.96);
  cabin(-7.82,11.63,z,7.94,5.09,2.29,.74);
  stack(-.69,11.63,z,5.02,4.38,4.2,.45);
  stack(5.67,13.75,z,4.38,3.22,3.68,.37);
  block(10.69,16.56,z,3.82,4.26,3.02,pale,.49,.83,-.41);
  block(10.31,20.82,z,3.22,.34,2.32,steel,.38);
  rod([10.27,21.16,z],[10.27,23.76,z],.18,pale,near?8:4,.064);
  block(-6.81,14.1,z,2.62,3.6,2.42,shell,.32,.73,-.42);
  block(-7.21,17.7,z,2.46,.19,1.85,shade,.34);
  rod([-7.23,17.89,z],[-7.23,20.56,z],.12,steel,6,.04);
  if(!near)return;
  pennant(10.29,21.35,z);
  for(const s of sides) {
    ports(13.78,9.53,z+s*2.68,9,1.26,s);
    ports(-7.11,9.53,z+s*2.68,5,1.23,s);
    grille(2.23,9.21,z+s*2.69,6.15,1.13,s,6);
    gallery(4,11.51,z+s*2.86,27.81,s);
    gallery(13.97,13.59,z+s*2.66,12.68,s);
    for(const x of [4.73,7.42])grille(x,12.09,z+s*2.43,2.15,1.05,s);
    block(10.33,21.16,z+s*.98,.22,.24,.21,warm);
  }
  hatch(16.79,16.56,z,3.17,1.63);
  hatch(-9.31,14.1,z,1.68,1.55);
}

export function makeF21(id, detail='near') {
  const i=F21.findIndex(v=>v.id===id);
  if(i<0 || !['near','far'].includes(detail)) throw new RangeError('F21: unknown study or detail');
  const A=atelier(detail==='near');
  exterior(A,i);
  if(i!==2)foredeck(A,i);
  [folded,lattice,terrace][i](A,trim(A,F21[i].accent));
  return A.group(id);
}

// Optional distance-driven presentation for a host scene. Distance is in local art units.
export function makeF21LOD(id, distance=210) {
  if(!Number.isFinite(distance)||distance<=0)throw new RangeError('F21: invalid distance');
  const lod=new LOD();
  lod.name=id;
  lod.addLevel(makeF21(id,'near'),0);
  lod.addLevel(makeF21(id,'far'),distance,.1);
  lod.levels[1].object.visible=false;
  return lod;
}

export function disposeF21(object) {
  object.traverse(o=>{ if(o.isMesh){o.geometry.dispose();o.material.dispose()} });
}
