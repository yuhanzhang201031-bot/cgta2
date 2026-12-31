/**
 * Stylised moving end cards for the close-up artwork, not engine internals.
 * All proportions live on a unit disc. The drawing is cached once per motif;
 * only its local rotation changes, never its texture, vertex buffer or UVs.
 */
import * as T from 'three';
import {M} from './kit';

const tau=2*Math.PI;
// Number of brush strokes, twist, warm/cold tint, graphic tempo and hub size.
// The tempo is a screen-space choice: no reference to shaft speed or real data.
const motifs={
  ash:    [13, .74, '#a9b9c7', 4.65, .22],
  indigo: [15, .51, '#91accc', 4.02, .27],
  copper: [11,-.63, '#d9aa80', 5.32, .25],
  steel:  [14,-.39, '#a9bec4', 4.38, .31],
  brass:  [16, .31, '#c8a989', 3.81, .19],
  satin:  [12,-.48, '#b3b6be', 4.91, .26],
  iris:   [10, .49, '#8c9baf', 5.53, .26],
  cloud:  [17, .88, '#c2d0d6', 3.52, .23]
} as const;
type Motif=keyof typeof motifs;
function motif(id:string):Motif{
  if(id==='horizon')return 'cloud';
  if(id==='f22')return 'iris';
  if(id==='t4'||id==='tu22m'||id==='h6k'||id==='h6n')return 'brass';
  if(id==='f14'||id==='f4e'||id==='mig31'||id==='b1a')return 'copper';
  if(id==='su35'||id==='su57'||id==='j20'||id==='carrier35')return 'indigo';
  if(id.startsWith('su')||id.startsWith('j')||id==='swan')return 'steel';
  if(id.startsWith('f15')||id==='f18'||id==='b1b'||id==='ternjet')return 'satin';
  return 'ash';
}

function ink(key:Motif){
  const [count,bend,tint,,hub]=motifs[key];
  const c=document.createElement('canvas');
  c.width=c.height=192;
  const p=c.getContext('2d')!;
  p.setTransform(96,0,0,96,96,96);
  const arc=(r:number,w:number,colour:string,start=0,end=tau)=>{
    p.strokeStyle=colour;p.lineWidth=w;p.beginPath();p.arc(0,0,r,start,end);p.stroke();
  };
  p.fillStyle='#0b101b';p.fillRect(-1,-1,2,2);
  // Swept, satin highlights. An uneven value rhythm plus a broken hub line
  // keeps the direction readable without a strobing high-contrast stripe.
  const step=tau/count;
  for(let i=0;i<count;i++){
    const alpha=.72+.16*Math.cos(i*step)+.09*Math.sin(i*step*3);
    p.save();p.rotate(step*i);p.globalAlpha=alpha;
    const point=(r:number,edge:number)=>{
      const a=step*((r-hub)*bend+edge);
      return [Math.cos(a)*r,Math.sin(a)*r] as const;
    };
    const shade=p.createLinearGradient(...point(.77,0),...point(.77,.94));
    shade.addColorStop(0,'#101a2a');shade.addColorStop(.24,'#364452');
    shade.addColorStop(.72,'#6a737b');shade.addColorStop(.91,tint);shade.addColorStop(1,'#3c4145');
    p.fillStyle=shade;p.beginPath();p.moveTo(...point(hub,0));
    p.quadraticCurveTo(...point(.54,.15),...point(.894,.058));
    p.lineTo(...point(.915,.96));p.quadraticCurveTo(...point(.56,.98),...point(hub,.72));p.closePath();p.fill();
    p.strokeStyle=tint;p.lineWidth=.011;p.beginPath();
    p.moveTo(...point(.42,.80));p.quadraticCurveTo(...point(.58,.94),...point(.86,.93));p.stroke();
    p.restore();
  }
  const shadow=p.createRadialGradient(0,0,hub,0,0,.965);
  shadow.addColorStop(0,'#010307c0');shadow.addColorStop(.32,'#050a141a');
  shadow.addColorStop(.77,'#06080e36');shadow.addColorStop(1,'#03050cf2');
  p.fillStyle=shadow;p.fillRect(-1,-1,2,2);
  arc(.938,.026,'#54535a');arc(.973,.015,'#887973');
  arc(hub+.025,.026,'#121923');arc(hub,.019,'#787775');
  const cap=p.createRadialGradient(0,0,.012,0,0,hub);
  cap.addColorStop(0,'#626673');cap.addColorStop(.6,'#2f3744');cap.addColorStop(1,'#0e151c');
  p.fillStyle=cap;p.beginPath();p.arc(0,0,hub-.012,0,tau);p.fill();
  arc(hub*.61,.034,tint,.3,3.95);
  arc(hub*.37,.028,'#c2b398',3.83,5.89);
  if(key==='cloud'){
    // Original Horizon livery: three unequal, muted blade-tip patches leave
    // a low-frequency cue even when the individual fine vanes alias away.
    p.save();p.lineCap='round';
    for(const [from,span,alpha] of [[.16,.86,.62],[2.85,.39,.45],[4.82,.17,.34]]){
      p.globalAlpha=alpha;
      arc(.815,.072,'#bcbdaf',from,from+span);
      arc(.756,.029,'#828f94',from+.07,from+span+.02);
    }
    p.globalAlpha=1;
    // The off-white brush sweep curls into an off-centre dot. Its broad
    // width is deliberate: a thin regular stripe vanishes in the intake.
    arc(hub+.018,.034,'#18242f');
    p.strokeStyle='#d1cfb4';p.lineWidth=.054;p.beginPath();
    for(let i=0;i<=32;i++){
      const t=i/32,a=-.85+4.75*t,r=hub*(.90-.77*t);
      const x=r*Math.cos(a),y=r*Math.sin(a);
      if(i===0)p.moveTo(x,y);else p.lineTo(x,y);
    }
    p.stroke();p.restore();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
  return map;
}

export function rotorCard(id:string,r:number,phase:number){
  const key=motif(id),[strokes,,,tempo]=motifs[key];
  const mat=M('rotor-paint:'+key,()=>{
    const map=ink(key);
    const paint=new T.MeshStandardMaterial({map,roughness:.65,metalness:.19,
      emissive:key==='cloud'?0x000000:0x632910,emissiveMap:map,emissiveIntensity:0});
    // Reuse the existing per-airframe glow channel. Each clone has its own
    // light level, but all clones share the same immutable, mipmapped ink.
    if(key!=='cloud')paint.userData.glow=true;
    return paint;
  });
  const disk=new T.Mesh(new T.CircleGeometry(r,32),mat);
  if(key!=='cloud')disk.rotation.y=Math.PI;
  disk.name='rotor-paint:'+key;
  disk.userData={role:'fan',noHit:true,tempo,strokes,inkSpeed:0};
  disk.rotation.z=phase;
  return disk;
}

/** Exponentially ramp the graphic. Integrating the eased speed over this
 * frame keeps 30/60/120 Hz clients in phase, including throttle changes. */
export function turnPaint(fans:T.Object3D[],power:number,dt:number){
  if(!fans.length||dt<=0)return;
  const target=Math.min(1,Math.max(0,power));
  const step=Math.min(dt,.1);
  const ease=1-Math.exp(-step*5.5);
  for(const f of fans){
    const u=f.userData,previous=u.inkSpeed??0;
    const span=target*step+(previous-target)*ease/5.5;
    u.inkSpeed=previous+(target-previous)*ease;
    // The utility plane's existing six-stroke propellers use the same
    // graphic clock. Limit apparent motion on a missed frame, never reverse.
    const delta=.41*step+(u.tempo??8.9)*span;
    f.rotation.z=(f.rotation.z+Math.min(delta,tau*.43/(u.strokes??6)))%tau;
  }
}
