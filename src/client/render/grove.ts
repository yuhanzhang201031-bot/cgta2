/**
 * Tree nursery. All dimensions are local; the caller owns the terrain anchor,
 * instance pools, wind and distance bands. No map RNG is consumed here.
 * Species order is the one in World.trees. Close art uses a shared, cut-out
 * atlas. No sorting, network files, per-frame canvases or per-tree materials.
 */
import * as T from 'three';
import { RNG } from '../../shared/noise';

const TAU = Math.PI * 2, turn = 2.39996323;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const rad = (a:number, d:number, y=0) => V(d*Math.cos(a),y,d*Math.sin(a));
const mixed = (a:number,b:number,t:number) => new T.Color(a).lerp(new T.Color(b),t).getHex();
const up=V(0,1), axis=V(1);
type Vec=T.Vector3;
type Band='close'|'mid'|'far';
type Knot=[number,number,number,number]; // centre and radius

/** Cheaper close foliage on low-detail touch screens, for the sprigAtlas of every map. Keeps the 1024px cutout and its
 * mip chain. For this linear atlas only: RGBA4 would lose the colour conversion of an sRGB texture. */
export function lowTouchLeaves(atlas:T.Texture,effects:string){
  if(effects!=='low'||typeof matchMedia!=='function')return;
  if(!matchMedia('(pointer: coarse) and (hover: none)').matches||matchMedia('(any-pointer: fine)').matches)return;
  atlas.type=T.UnsignedShort4444Type;atlas.anisotropy=2;
}

/** Four 512px squares: a leafy shoot, needles, a split palm frond and ridged bark.
 * Draw twigs underneath the leaves so open sky shows through real gaps. */
export function sprigAtlas() {
  const c=document.createElement('canvas'); c.width=c.height=1024;
  const g=c.getContext('2d')!, r=new RNG(462);
  const pigment=(v:number)=>'rgb('+[v,v,v].join(',')+')';
  const line=(x:number,y:number,u:number,v:number,w:number,k:number)=>{
    g.lineWidth=w; g.strokeStyle=pigment(k);g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  };
  const blade=(x:number,y:number,a:number,d:number,w:number,k:number)=>{
    g.save();g.translate(x,y);g.rotate(a);
    const tone=g.createLinearGradient(0,0,d*.3,w*.55);
    tone.addColorStop(0,pigment(Math.min(255,k+17)));
    tone.addColorStop(.44,pigment(k));
    tone.addColorStop(1,pigment(Math.max(55,k-33)));
    g.fillStyle=tone;g.beginPath();g.moveTo(0,0);
    g.quadraticCurveTo(d*.25,w*.55,d*.54,w*.47);
    g.quadraticCurveTo(d*.84,w*.35,d,0);
    g.quadraticCurveTo(d*.75,-w*.52,d*.49,-w*.37);
    g.quadraticCurveTo(d*.16,-w*.42,0,0);g.fill();
    line(.8,0,d*.88,-w*.022,Math.max(.28,w*.054),Math.max(80,k-38));
    if(w>8) for(let j=1;j<=4;j++){
      const t=j/5, xx=d*t, reach=Math.sin(t*Math.PI)*w*.32;
      line(xx,0,Math.min(d*.92,xx+d*.14),reach,.27,k-12);
      line(xx,0,Math.min(d*.92,xx+d*.13),-reach*.8,.26,k-15);
    }
    g.restore();
  };
  for(let slot=0;slot<4;slot++) {
    g.save();g.scale(2,2);g.translate((slot%2)*256,(slot>>1)*256);
    g.beginPath();g.rect(2,2,252,252);g.clip();
    if(slot===3) {
      // Layer fissures, raised plates and several generations of bark grain.
      const raw=g.createLinearGradient(0,0,255,165);
      raw.addColorStop(0,'#dad6cc');raw.addColorStop(.31,'#bab5ac');
      raw.addColorStop(.62,'#d6d0c4');raw.addColorStop(1,'#c5bcb1');
      g.fillStyle=raw;g.fillRect(0,0,256,256);
      const seam=(x:number,y:number,w:number,d:number,k:number)=>{
        const y0=y-d*.16, y1=y+d*.36, y2=y+d*.77, wob=r.range(1.8,4.4), bend=r.range(-5.8,6.4);
        g.beginPath();g.moveTo(x-w*.12,y0);g.lineTo(x+w*.45,y);g.lineTo(x+bend+w*.46,y1);
        g.lineTo(x+bend+wob,y2);g.lineTo(x+w*.35,y+d);g.lineTo(x-1,y2);
        g.lineTo(x+bend-w*.63,y1);g.lineTo(x-w*.49,y+d*.10);g.closePath();
        g.fillStyle=pigment(k);g.fill();
        line(x+w*.35,y+d*.08,x+bend+wob,y2,Math.max(.45,w*.39),Math.min(250,k+89));
      };
      for(let i=0;i<42;i++) seam(r.range(3,254),r.range(-54,251),r.range(2.8,8.1),r.range(26,102),r.int(52,119));
      for(let i=0;i<1460;i++){
        const x=r.next()*256,y=r.range(-55,256);
        line(x,y,x+r.range(-1.7,1.7),y+r.range(2,38),r.range(.16,1.25),r.int(124,247));
      }
      for(let i=0;i<520;i++){
        const x=r.next()*256,y=r.next()*256;
        g.fillStyle=i%7===0?'#a8a99a':'rgba(42,34,25,.21)';
        g.fillRect(x,y,r.range(.3,1.04),r.range(.34,1.43));
      }
    } else {
      line(128,256,128,19,slot===0?7:5,157);
      for(const s of [-1,1]) {
        const count=[10,19,31][slot];
        for(let j=0;j<count;j++){
          const t=(j+r.next()*.5)/count, y=229-t*193;
          const w=(slot===0?75:99)*(.53+.57*Math.sin((t+.05)*Math.PI))*(1-.48*t)*r.range(.84,1.12);
          const ex=128+s*w,ey=y-r.range(18,53)*(1-.42*t);
          if(slot===2) {
            // The gaps divide the individual leaflets; do not use a flat fan.
            blade(128,y,Math.atan2(ey-y,s*w),Math.hypot(w,ey-y),r.range(7,15),r.int(158,253));
            continue;
          }
          line(128,y,ex,ey,slot===0?3.9:2.7,171);
          const steps=slot===0?6:12;
          for(let l=0;l<steps;l++){
            const f=(l+r.range(.2,1))/steps;
            for(const side of [-1,1]){
              const a=Math.atan2(ey-y,s*w)+side*r.range(.47,1.36);
              const k=r.int(132,235)+Math.round(t*20);
              blade(128+s*w*f,y+(ey-y)*f,a,slot===0?r.range(16,38):r.range(9,26),slot===0?r.range(11,23):r.range(2,7),k);
            }
          }
        }
      }
      blade(128,45,-Math.PI/2,43,15,220);
    }
    g.restore();
  }
  const tex=new T.CanvasTexture(c);
  tex.name='grove/veined-foliage';tex.anisotropy=8;
  // Grayscale values are linear reflectance weights, not sRGB albedo.
  return tex;
}

class Plant {
  private pos:number[]=[]; private norm:number[]=[]; private ix:number[]=[];
  private uv:number[]=[]; private rgb:number[]=[];
  private v(p:Vec,n:Vec,color:number,k:number,slot:number,u:number,v:number) {
    const j=this.pos.length/3, c=new T.Color(color).multiplyScalar(k);
    this.pos.push(...p.toArray());this.norm.push(...n.toArray());this.rgb.push(...c.toArray());
    this.uv.push((slot%2+.035+u*.93)*.5,1-((slot>>1)+.035+(1-v)*.93)*.5);
    return j;
  }
  /** A continuous ring sweep: bends are never made of stacked, offset cylinders. */
  stem(knots:Knot[],sides:number,bark:number,rib=0,cap=false) {
    let prev=0,U=V(),j=0;
    const points=knots.map(([x,y,z])=>V(x,y,z));
    for(const [i,p] of points.entries()){
      const Y=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(i-1,0)]).normalize();
      if(!i) U.copy(Math.abs(Y.x)<.88?axis:up);
      const Z=U.clone().cross(Y).normalize();U=Y.clone().cross(Z).normalize();
      const r=knots[i][3],lit=.65+.35*Math.min(1,Math.max(0,p.y));
      for(let k=0;k<=sides;k++) {
        const a=k*TAU/sides, N=U.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z,Math.sin(a));
        const trough=k%2===1?rib:0;
        j=this.v(p.clone().addScaledVector(N,r*(1-trough)),N,bark,lit*(1-trough*2),3,k/sides,i%2);
        if(i&&k) this.ix.push(prev+k-1,j-1,j,prev+k-1,j,prev+k);
      }
      prev=j-sides;
    }
    if(cap)for(let k=1;k<sides-1;k++)this.ix.push(prev,prev+k+1,prev+k);
  }
  limb(a:Vec,b:Vec,r:number,end:number,color:number,n=4) {
    this.stem([[a.x,a.y,a.z,r],[b.x,b.y,b.z,end]],n,color);
  }
  /** A tapering, arched spray with a wood-to-tip gradient. */
  spray(start:Vec,end:Vec,side:Vec,lift:Vec,color:number,k:number,slot:number,steps=1,normal?:Vec) {
    const front=end.clone().sub(start).cross(side).normalize(), n=normal||front;
    // Keep the geometric winding consistent with the chosen soft normals.
    const flip=n.dot(front)<0;
    for(let i=0;i<=steps;i++) {
      const t=i/steps, p=start.clone().lerp(end,t).addScaledVector(lift,4*t*(1-t));
      let j=0;
      for(const s of [-1,1]) {
        const N=n.clone().addScaledVector(side,s*.46).addScaledVector(up,t*.4).normalize();
        j=this.v(p.clone().addScaledVector(side,s*(1-.24*t)),N,color,k*(.57+.68*t),slot,(s+1)*.5,t);
      }
      if(i){
        if(flip)this.ix.push(j-3,j,j-1,j-3,j-2,j);
        else this.ix.push(j-3,j-1,j,j-3,j,j-2);
      }
    }
  }
  /** Shaded, irregular silhouettes for lower-detail crown lobes and the dark
   * inner core of a twig fan. Smooth normals are retained across the seam. */
  lobe(p:Vec,w:number,h:number,d:number,rings:number,sides:number,color:number,k:number,r:RNG) {
    let prev=0,j=0;
    for(let i=0;i<=rings;i++) {
      const t=i/rings,b=t*Math.PI,y=-Math.cos(b),width=Math.sin(b);
      for(let l=0;l<sides;l++){
        const a=TAU*(l+.33*i)/sides, N=rad(a,width,y);
        const e=r.range(.83,1.12);
        j=this.v(p.clone().add(V(w*e*N.x,h*y,d*e*N.z)),N,color,k*(.57+.63*t)*r.range(.91,1.11),3,.5,.5);
        if(i) {
          const before=prev+l, next=prev+(l+1)%sides, after=next+sides;
          if(i>1)this.ix.push(before,j,next);
          if(i<rings)this.ix.push(next,j,after);
        }
      }
      prev=j-sides+1;
    }
  }
  finish(name:string) {
    const g=new T.BufferGeometry();g.name=name;
    const attr=(a:number[],n=3)=>new T.Float32BufferAttribute(a,n);
    g.setAttribute('position',attr(this.pos));g.setAttribute('normal',attr(this.norm));
    g.setAttribute('color',attr(this.rgb));g.setAttribute('uv',attr(this.uv,2));g.setIndex(this.ix);
    g.computeBoundingSphere();return g;
  }
}

const bark=0x66503c;
function roots(g:Plant,n:number,width:number,color:number,r:RNG) {
  for(let i=0;i<n;i++){
    const a=i*turn,p=rad(a,width*r.range(.35,.52),.29),q=rad(a+.19,width*r.range(.77,1.1),-.08);
    g.stem([[0,.84,0,width*.19],[p.x,p.y,p.z,width*.155],[q.x,q.y,q.z,.03]],5,color);
  }
}

function fanPalm(g:Plant,close:boolean,far:boolean) {
  const r=new RNG(811);
  const base=0x8a6f4e,leaf=0x527632;
  const count=close?16:far?6:12, steps=close?5:2;
  const knots:Knot[]=[[0,-.45,0,.43],[.16,3.8,0,.27],[.74,7.4,0,.21],[1.04,9.23,0,.25]];
  if(close) {
    roots(g,7,.76,base,r);
    for(let i=1;i<20;i++){
      const y=8.93*i/20, x=y<3.8?.16*(y+.45)/4.25:y<7.4?.16+.58*(y-3.8)/3.6:.74+.3*(y-7.4)/1.83;
      const w=y<3.8?.46-.035*y:.36-.012*y;
      g.stem([[x,y,0,w*.86],[x+.01,y+.065,0,w],[x+.02,y+.13,0,w*.83]],7,0x84603b);
    }
  }
  g.stem(far?[knots[0],knots[3]]:knots,close?8:4,base);
  if(!far)g.lobe(V(1.02,9,0),.59,.78,.58,3,6,0x6b532f,1,r);
  // Keep the arched lines of the mid-distance fronds in the far mesh. A
  // six-frond fan of straight cards had an entirely different canopy.
  for(let i=0;i<count;i++) {
    const b=far?[0,3,1,4,7,10][i]:i;
    const a=turn*b,h=b/(far?12:count), w=close?.62:far?.66:.5, l=4.06-h*1.88+r.range(-.14,.14);
    const start=V(1.04,9.2,0);
    const end=start.clone().add(rad(a,l,-2.48+4.11*h));
    g.spray(start,end,rad(a-Math.PI/2,w),V(0,1.43-.72*h),leaf,.83+h*.48,2,steps,up);
  }
}

function canopy(g:Plant,close:boolean,far:boolean,shrub:boolean,leaf:number,lobes=12,lobeScale=1) {
  const r=new RNG(204),twig=new RNG(939);
  if(far){
    if(!shrub)g.limb(V(0,-.35),V(0,4.5),.36,.19,bark,3);
    g.lobe(V(0,shrub?.78:5.93),shrub?1.38:3.12,shrub?.92:2.91,shrub?1.28:2.92,3,6,leaf,1,r);return;
  }
  if(!shrub) {
    g.stem([[0,-.48,0,.49],[.08,.55,0,.36],[-.16,2.33,.07,.27],[.17,3.65,.12,.2],[-.15,5.34,0,.16],[.2,7.26,-.17,.058]],close?9:5,bark,.044);
    if(close) roots(g,8,1.17,bark,twig);
  }
  const n=shrub?8:lobes;
  for(let i=0;i<n;i++){
    const t=i/(n-1),a=i*turn+.17, w=(1-t*.3)*r.range(.82,1.13);
    const width=shrub?.6:1.41, height=shrub?.59:1.32;
    const centre=rad(a,(shrub?.86:2.05)*Math.sqrt(1-t)*w,(shrub?.66:4.48)+(shrub?.86:3.29)*t+r.range(-.2,.22));
    const base=shrub?V(0,-.12,0):V(-.01,2.16+t*2.7,.06), joint=base.clone().lerp(centre,.59).add(rad(a+.7,shrub?.13:.37,-.16));
    if(close) g.stem([[base.x,base.y,base.z,shrub?.052:.147],[joint.x,joint.y,joint.z,shrub?.036:.09],[centre.x,centre.y,centre.z,.025]],5,bark);
    else if(i<5) g.limb(base,centre,shrub?.04:.125,.034,bark,3);
    const tint=mixed(leaf,0x719335,shrub?.04+.13*t:.02+.15*t);
    const k=.76+t*.42+r.next()*.13;
    const size=(close?.48:1.08)*(shrub?1:lobeScale);
    g.lobe(centre,width*size,height*size,width*size,3,shrub?4:5,tint,k*.88,r);
    if(!close) continue;
    // A branch carries its own rosette, not a single screen-aligned billboard.
    for(let j=0;j<12;j++) {
      const phi=turn*j+t*3, u=(j+.5)/12, dir=rad(phi,Math.sqrt(1-(2*u-1)**2),2*u-1);
      const off=dir.clone().multiplyScalar(width*twig.range(.88,1.21));
      const p=centre.clone().addScaledVector(off,.10),q=centre.clone().add(off);
      if(j%4===0) g.limb(joint,p.clone().lerp(q,.54),shrub?.021:.04,.009,bark);
      const nr=dir.clone().addScaledVector(up,.56).normalize();
      for(let h=0;h<2;h++){
        const side=rad(phi-Math.PI/2,.58*width).applyAxisAngle(dir,h*Math.PI/2+twig.range(-.31,.31));
        g.spray(p,q,side,V(),tint,k*twig.range(.88,1.4),0,1,nr);
      }
    }
  }
}

function fir(g:Plant,close:boolean,far:boolean,forest:number) {
  const leaf=mixed(forest,0x254c3a,.48),r=new RNG(881);
  g.stem([[0,-.42,0,.34],[.005,far?2.3:10.84,.01,far?.23:.028]],close?8:4,bark,.045);
  if(close)roots(g,6,.96,bark,r);
  if(far){
    for(let i=0;i<2;i++){
      const y=1.6+i*3.43;
      for(let j=0;j<5;j++)g.spray(V(0,y+5.9-i*.67),rad(j*turn,2.48-i*.94,y),rad(j*turn+Math.PI/2,1.18-i*.44),V(),leaf,.9,1,1,rad(j*turn,1,.53).normalize());
    }
    return;
  }
  const tiers=close?12:7;
  for(let i=0;i<tiers;i++){
    const t=i/(tiers-1), h=2.14+8.44*(1-(1-t)**1.25), w=(2.37-2.04*t)*(.88+.12*Math.sin(t*Math.PI));
    const n=close?9:5;
    for(let j=0;j<n;j++){
      const a=TAU*j/n+i*turn, L=w*r.range(.75,1.12), y=h+r.range(-.31,.21)*(1-t);
      const tip=rad(a,L,y+.09-.88*(1-t)), normal=rad(a,.74,.82).normalize();
      const k=.79+.38*t+r.range(-.1,.19);
      if(close){
        const start=V(0,y,0),bend=rad(a,L*.68,tip.y-.1);
        g.stem([[0,y,0,.038*(1-t)+.011],[bend.x,bend.y,bend.z,.02],[tip.x,tip.y,tip.z,.008]],3,bark);
        // Layer the boughs vertically and horizontally. A pine must still read
        // correctly viewed from straight above or below the crown.
        const radius=L*.34+.14;
        for(const phi of [-.88,.88]){
          const side=rad(a-Math.PI/2,radius).applyAxisAngle(tip.clone().sub(start).normalize(),phi);
          g.spray(V(0,y+.79-.15*t),tip,side,V(0,-.1),leaf,k*1.4,1,2,normal);
        }
        if(i<9) for(const s of [-1,1]){
          const p=rad(a,L*.21,y-.09),q=rad(a+s*.38,L*.84,tip.y-.33);
          g.spray(p,q,rad(a-Math.PI/2,radius*.71),V(),leaf,k*1.14,1,1,normal);
        }
      } else {
        g.spray(V(0,y+1.1),tip,rad(a-Math.PI/2,L*.78),V(),leaf,k,1,1,normal);
      }
    }
  }
}

function saguaro(g:Plant,close:boolean,far:boolean) {
  const sides=close?16:6,skin=0x54774c,rib=close?.14:0;
  if(far) {
    // Use the three faces of a continuous stem for the distant crown.
    // The two different elbows remain visible instead of vanishing at LOD.
    g.stem([[0,-.38,0,.45],[.009,5.29,0,.38]],3,skin);
    for(const s of [-1,1]){
      const y=s<0?2.26:1.49,top=s<0?4.38:3.96;
      g.stem([[0,y,0,.25],[1.09*s,y+.49,.12*s,.29],[1.08*s,top,.26*s,.14]],3,skin,0,true);
    }
    return;
  }
  g.stem([[0,-.38,0,.38],[0,4.91,0,.39],[.01,5.19,0,.3],[.01,5.31,0,.09]],sides,skin,rib,true);
  for(const s of [-1,1]){
    const y=s<0?2.26:1.49,top=s<0?4.14:3.72;
    g.stem([[0,y,0,.22],[.68*s,y+.13,.07*s,.26],[1.03*s,y+.36,.1*s,.25],[1.11*s,y+.77,.15*s,.235],[1.08*s,top,.26*s,.23],[1.08*s,top+.16,.26*s,.152],[1.08*s,top+.24,.26*s,.046]],sides,skin,rib,true);
  }
  if(close)for(let i=0;i<7;i++){
    const p=rad(i*turn,.21,5.15),q=rad(i*turn,.3,5.34+.089*Math.sin(i));
    g.limb(p,q,.045,.08,0xb26d39,5);
  }
}

function bamboo(g:Plant,close:boolean,far:boolean) {
  const r=new RNG(555),leaf=0x64893b;
  if(far){
    // Leave sky between culms and leaf clusters; the old solid oval read
    // as a different species when the nearby cluster switched to stems.
    for(let i=0;i<6;i++){
      const a=i*turn,start=rad(a,.31,-.55),tip=rad(a,.59,7.12+.97*Math.sin(i));
      g.spray(start,tip,rad(a+.51,.115),V(),leaf,1.10,3,1,up);
      const nodes=i<4?[5+i%2,8-i%2]:[6+i%2];
      for(const j of nodes){
        const p=start.clone().lerp(tip,(j+1)/9);
        const q=p.clone().add(rad(a+Math.cos(j)*1.2,.71,.61+.28*Math.cos(j*2+i)));
        const side=rad(a-Math.PI/2,.46);
        g.spray(p,q,side,V(),leaf,1.06+j*.013,1,1,rad(a,1,.68).normalize());
      }
    }
    return;
  }
  for(let i=0;i<6;i++){
    const a=i*turn,start=rad(a,.31,-.55),tip=rad(a,.59,7.12+.97*Math.sin(i));
    g.limb(start,tip,.083,.043,leaf,close?6:3);
    for(let j=0;j<9;j++){
      const p=start.clone().lerp(tip,(j+1)/9);
      if(close)g.limb(p,p.clone().addScaledVector(up,.05),.091-j*.004,.086-j*.004,0xa1a355,5);
      if(j<5)continue;
      const q=p.clone().add(rad(a+Math.cos(j)*1.2,.59,.61+.28*Math.cos(j*2+i)));
      if(close)g.limb(p,q,.022,.007,leaf,3);
      for(let k=0;k<(close?3:1);k++){
        const side=rad(a+Math.PI/2,.29).applyAxisAngle(q.clone().sub(p).normalize(),k*2.02);
        g.spray(p,q,side,V(),leaf,r.range(.93,1.29),1,1,rad(a,1,.68).normalize());
      }
    }
  }
}

/** opts.treeLobes / lobeScale: a lighter broadleaf with fewer, larger leaf masses (metro pocket gardens); defaults
 * leave every other caller's meshes unchanged. */
export function saplings(band:Band,forest:number,opts:{treeLobes?:number;lobeScale?:number}={}) {
  const close=band==='close',far=band==='far';
  return ['palm','broadleaf','fir','shrub','saguaro','bamboo'].map((name,i)=>{
    const g=new Plant();
    if(i===0)fanPalm(g,close,far);
    if(i===1||i===3)canopy(g,close,far,i===3,forest,i===1?opts.treeLobes??12:12,i===1?opts.lobeScale??1:1);
    if(i===2)fir(g,close,far,forest);
    if(i===4)saguaro(g,close,far);
    if(i===5)bamboo(g,close,far);
    return g.finish('grove/'+name+'/'+band);
  });
}
