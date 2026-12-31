import * as T from 'three';
import { enamel, shade } from './paint.js';

// Authored in v0 local space. Profiles are [longitudinal fraction, left/right
// extent, painted split offset]. They are contours for a showpiece only.
export const art = {
  f14d: {name:'F-14D', no:'14', title:'海灰 · 折肩双线', color:'#b3bbc0', accent:'#b54837',
    w:.324, l:1.21, turn:110, settle:.058, rows:[[0,.69,0],[.065,1,0],[.30,1,0],[.34,.94,.11],[.66,.94,.11],[.70,1,0],[.91,1,0],[1,.78,0]]},
  su35: {name:'Su-35S', no:'35', title:'冰蓝 · 燕尾曲线', color:'#96b2c3', accent:'#235a86',
    w:.36, l:1.36, turn:116, settle:.076, rows:[[0,.62,0],[.036,.81,-.05],[.09,.94,-.09],[.17,1,-.10],[.42,1,-.10],[.57,1,.10],[.86,1,.10],[.94,.94,.07],[1,.79,0]]},
  av8b: {name:'AV-8B', no:'08', title:'岩灰 · 错位短边', color:'#89959e', accent:'#e0a954',
    w:.295, l:1.035, turn:109, settle:.007, rows:[[0,.75,.17],[.05,.84,.17],[.27,.84,.17],[.37,1,.17],[.55,1,.17],[.66,1,-.09],[.88,1,-.09],[.98,.84,-.09],[1,.78,-.09]]},
  f117: {name:'F-117A', no:'17', title:'石墨 · 锯齿切面', color:'#30343a', accent:'#a0b1be',
    w:.47, l:1.57, turn:119, settle:.034, rows:[[0,.53,0],[.13,1,.18],[.26,.91,-.07],[.36,1,.13],[.49,.91,-.12],[.60,1,.10],[.71,.91,-.12],[.82,1,.10],[1,.58,0]]},
  mig21: {name:'MiG-21bis', no:'21', title:'银白 · 弧端圆印', color:'#c1c8c9', accent:'#277368',
    w:.267, l:1.085, turn:114, settle:.054, rows:[[0,.36,-.07],[.015,.56,-.07],[.04,.72,-.07],[.074,.85,-.07],[.12,.95,-.07],[.18,1,-.07],[.81,1,-.07],[.89,.96,-.07],[.95,.84,-.07],[.98,.70,-.07],[1,.5,-.07]]}
};

function spans(rows,t) {
  const i=rows.findIndex(r=>r[0]>=t);
  const [v,w,a]=rows[Math.max(1,i)-1], [end,q,b]=rows[Math.max(1,i)];
  const f=(t-v)/(end-v);
  return [w+(q-w)*f,a+(b-a)*f];
}

// Sample only the local exterior. Neither geometry nor source materials are modified.
function sampler(shell,z,style) {
  const p=shell.getAttribute('position'), ix=shell.index;
  const patches=[];
  function point(i) {
    const n=ix?ix.getX(i):i;
    return [p.getX(n), p.getY(n), p.getZ(n)-z];
  }
  for(let i=0;i<(ix?.count??p.count);i+=3) {
    const [a,b,c]=[point(i),point(i+1),point(i+2)];
    if ([a,b,c].every(v=>v[1]>=0) || [1,-1].some(s=>[a,b,c].every(v=>s*v[0]>style.w)||
        [a,b,c].every(v=>s*v[2]>style.l/2))) continue;
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
    const d=ux*vz-uz*vx;
    if(Math.abs(d)<1e-10)continue;
    patches.push((x,h)=>{
      const u=((x-a[0])*vz-(h-a[2])*vx)/d,v=((h-a[2])*ux-(x-a[0])*uz)/d;
      return Math.min(u,v,1-u-v)<-1e-6 ? Infinity : a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    });
  }
  return (x,h)=>{
    const y=Math.min(...patches.map(fn=>fn(x,h)));
    if(!Number.isFinite(y)||y>=0) throw Error('Missing v0 belly surface');
    return y;
  };
}

// A shallow illustrated skin and two separate, solid-edged decorative leaves.
function patch(style, side, height, lean) {
  const {rows,w,l}=style, cols=lean?6:14, steps=lean?12:34;
  const ts=[0];
  rows.slice(1).forEach(([b],i)=>{
    const a=rows[i][0], n=Math.ceil((b-a)*steps);
    for(let j=1;j<=n;j++) ts.push(j===n?b:a+(b-a)*j/n);
  });
  const pos=[],uv=[],idx=[],groups=[];
  const stride=cols+1, count=stride*ts.length;
  function face(back) {
    const offset=pos.length/3, start=idx.length;
    ts.forEach((t,i)=>{
      const [outer,split]=spans(rows,t);
      const x0=side===1?split+.012:-outer+(side?.017:0);
      const x1=side===-1?split-.012:outer-(side?.017:0);
      for(let j=0;j<=cols;j++) {
        const u=x0+(x1-x0)*j/cols, x=u*w, z=(.5-t)*l;
        const depth=side?(back?.017:.034):.007;
        const a=offset+i*stride+j;
        pos.push(x,height(x,z)-depth,z); uv.push(.5+.5*u,1-t);
        if(j===cols||i===ts.length-1)continue;
        const b=a+1,c=a+stride,d=c+1;
        if(back)idx.push(a,b,c,c,b,d);else idx.push(a,c,b,b,c,d);
      }
    });
    groups.push([start,idx.length-start,back?1:0]);
  }
  face(false);
  if(side) {
    face(true);
    const start=idx.length;
    function band(a,b) {
      const n=pos.length/3;
      for(const i of [a,b,a+count,b+count]){
        pos.push(...pos.slice(i*3,i*3+3));uv.push(0,0);
      }
      idx.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    for(let i=0;i<cols;i++){band(i,i+1);band(count-1-i,count-2-i);}
    for(let i=0;i<ts.length-1;i++){const p=i*stride;band(p+stride,p);band(p+cols,p+cols+stride);}
    groups.push([start,idx.length-start,2]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  groups.forEach(([a,n,m])=>g.addGroup(a,n,m));
  g.computeVertexNormals();
  return g;
}

// Caller owns the parent transform. No event subscription, game import or global state.
export function createPanel(id, shell, centerZ) {
  if(!Object.hasOwn(art,id)||!Number.isFinite(centerZ))throw Error('Unsupported E3 preview');
  const style=art[id], {w,turn}=style, y=sampler(shell,centerZ,style);
  const group=new T.Group(), layers=[];
  group.name='e3-bay/'+id;group.position.z=centerZ;
  const focus=new T.Vector3(0,y(0,0),centerZ);
  const skin=enamel(id,style), dark=shade(id,style,false), back=shade(id,style,true);
  const rim=new T.MeshStandardMaterial({color:0x788894,metalness:.42,roughness:.48,side:T.DoubleSide});
  const sides=[-1,1];
  for(const lean of [false,true]){
    const layer=new T.Group(); layer.name=lean?'mid':'near';
    group.add(layer);
    const border={w:style.w*1.32,l:style.l*1.21,rows:[[0,1,0],[1,1,0]]};
    const inset=new T.Mesh(patch(border,0,sampler(shell,centerZ,border),lean),dark);inset.name='ink';layer.add(inset);
    const leaves=sides.map(side=>{
      const g=patch(style,side,y,lean);
      const origin=new T.Vector3(side*w*.5,y(side*w*.5,0),0);
      g.translate(-origin.x,-origin.y,0);
      const m=new T.Mesh(g,[skin,back,rim]);
      m.name=side<0?'left':'right'; m.position.copy(origin); layer.add(m);
      return {m,origin,side};
    });
    layers.push({layer,leaves});
  }
  function pose(value) {
    if(!Number.isFinite(value))throw RangeError('Invalid display fraction');
    const t=T.MathUtils.clamp(value,0,1);
    // Exhibition motion in local space, deliberately no joint or mechanical model.
    for(const {leaves} of layers)for(const {m,origin,side} of leaves){
      m.position.copy(origin);
      m.position.x+=side*w*.79*t*t;
      m.position.y-=w*(.54*t+.34*Math.sin(Math.PI*t))-style.settle*t*t*t;
      m.rotation.z=side*T.MathUtils.degToRad(turn)*t;
    }
  }
  function lod(level) {
    if(!['near','mid','far'].includes(level))throw RangeError('Unknown E3 level');
    for(const {layer} of layers)layer.visible=layer.name===level;
  }
  function dispose() {
    group.removeFromParent();
    group.traverse(o=>o.geometry?.dispose());
    for(const m of [skin,dark,back,rim]){
      if(m.map){m.map.dispose();m.map.image.width=1;m.map.image.height=1;}
      m.dispose();
    }
  }
  lod('near');pose(0);
  return {group,focus,pose,lod,dispose};
}
