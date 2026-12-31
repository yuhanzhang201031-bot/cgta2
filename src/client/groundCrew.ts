import * as T from 'three';

/**
 * Aster / ground-service trainee. Original, texture-free, single-character rig.
 * +Z is forward. The caller owns world placement, yaw, visibility and controls.
 * Geometry authored in millimetres, joints in game metres; the root is unscaled.
 */
export type CrewGear = 'vest' | 'pack' | 'binoculars';
export interface GroundCrew {
  root: T.Group;
  setGear(gear: CrewGear): void;
  update(dtSeconds: number, speedMetersPerSecond: number, boardProgress?: number): void;
  dispose(): void;
}

const tau = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const fade = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };
const sides = [-1, 1] as const;
const ink = 0x192532, midnight = 0x101a25, raven = 0x0c141b, rubber = 0x19222a;
const twill = 0x315164, seam = 0x466778, fold = 0x203946, teal = 0x207776;
const slate = 0x3c5667, navy = 0x283e51, hem = 0x1f3140, stripe = 0xe2ebe7;
const saffron = 0xffae23, orange = 0xf56b1c, rust = 0xab411d, cream = 0xffce75;
const brass = 0xb79355, bolt = 0x9dadb0, silver = 0xcddad9, skin = 0xb77252;

type XYZ = [number, number, number];
// Bottom to top: y, half-width, half-depth, optional z centre, x centre, colour.
type Slice = [number, number, number, number?, number?, number?];

/** One indexed, vertex-painted draw per rigid joint, not one draw per button. */
class Shell {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private idx: number[] = [];
  private tint = new T.Color();

  private point(x: number, y: number, z: number, colour: number) {
    this.xyz.push(x * .001, y * .001, z * .001);
    this.tint.setHex(colour);
    this.rgb.push(this.tint.r, this.tint.g, this.tint.b);
  }

  loft(col: number, rows: Slice[], n = 12, power = .88) {
    const base = this.xyz.length / 3;
    const shape = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), power);
    for (const [y, rx, rz, cz = 0, cx = 0, c = col] of rows) {
      for (let i = 0; i < n; i++) {
        const theta = i * tau / n;
        this.point(cx + rx * shape(Math.sin(theta)), y, cz + rz * shape(Math.cos(theta)), c);
      }
    }
    for (let k = 1; k < rows.length; k++) {
      const row = base + (k - 1) * n;
      for (let i = 0; i < n; i++) {
        const a = row + i, b = row + ((i + 1) % n);
        this.idx.push(a, b, a + n, b, b + n, a + n);
      }
    }
    // Isolated cap vertices keep contact surfaces flat.
    for (const k of [0, rows.length - 1]) {
      const [y, rx, rz, cz = 0, cx = 0, c = col] = rows[k];
      const hub = this.xyz.length / 3;
      this.point(cx, y, cz, c);
      for (let i = 0; i < n; i++) {
        const theta = i * tau / n;
        this.point(cx + rx * shape(Math.sin(theta)), y, cz + rz * shape(Math.cos(theta)), c);
      }
      for (let i = 0; i < n; i++) {
        const a = hub + 1 + i, b = hub + 1 + (i + 1) % n;
        this.idx.push(hub, k ? a : b, k ? b : a);
      }
    }
  }

  // A shallow bevel on the top and bottom, rounded corners in plan.
  pad(col: number, cx: number, cy: number, cz: number, w: number, h: number, d: number, radius = 4) {
    const r = Math.min(radius, w * .25, h * .25, d * .25);
    const x = w / 2, y = h / 2, z = d / 2;
    this.loft(col, [
      [cy-y, x-r, z-r, cz, cx], [cy-y+r, x, z, cz, cx],
      [cy+y-r, x, z, cz, cx], [cy+y, x-r, z-r, cz, cx],
    ], 8, .17);
  }

  private add(col: number, g: T.BufferGeometry) {
    const base = this.xyz.length / 3, p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) this.point(p.getX(j), p.getY(j), p.getZ(j), col);
    if (g.index) for (let j = 0; j < g.index.count; j++) this.idx.push(base + g.index.getX(j));
    else for (let j = 0; j < p.count; j++) this.idx.push(base + j);
    g.dispose();
  }

  oval(col: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n = 10) {
    this.add(col, new T.SphereGeometry(1, n, Math.max(4, n / 2)).scale(rx, ry, rz).translate(cx, cy, cz));
  }

  pipe(col: number, r: number, ...path: XYZ[]) {
    const pts = path.map(p => new T.Vector3(...p));
    const curve = pts.length === 2 ? new T.LineCurve3(pts[0], pts[1]) : new T.CatmullRomCurve3(pts);
    this.add(col, new T.TubeGeometry(curve, pts.length === 2 ? 1 : 2 * (pts.length - 1), r, 6, false));
  }

  // A ribbon conforming to the chest or back. Front and rear both visible.
  ribbon(col: number, width: number, ...path: XYZ[]) {
    const base = this.xyz.length / 3;
    for (let i = 0; i < path.length; i++) {
      const [x,y,z] = path[i];
      this.point(x-width/2, y, z, col);
      this.point(x+width/2, y, z, col);
      if (!i) continue;
      const a = base + (i-1)*2;
      this.idx.push(a, a+1, a+2, a+1, a+3, a+2);
    }
  }

  // Low-cost front-facing plates and a single blend shape for the eye
  // closure, baked into the same opaque draw as the head and hardhat.
  private eyes = new Map<number,XYZ>();
  patch(colour:number,pts:XYZ[],faces:number[],closed?:XYZ[],flip=false){
    const base=this.xyz.length/3;
    for(let i=0;i<pts.length;i++){
      this.point(...pts[i],colour);
      if(closed)this.eyes.set(base+i,closed[i]);
    }
    for(let k=0;k<faces.length;k+=3){
      const [a,b,c]=[faces[k]+base,faces[k+1]+base,faces[k+2]+base];
      this.idx.push(a,flip?c:b,flip?b:c);
    }
  }
  // Narrow authored seam paths use fewer radial sides than load-bearing
  // profile tubes. Safe for smooth lips, brows and small helmet trim.
  stroke(colour:number,r:number,...path:XYZ[]){
    const pts=path.map(p=>new T.Vector3(...p));
    const curve=pts.length===2?new T.LineCurve3(pts[0],pts[1]):new T.CatmullRomCurve3(pts);
    this.add(colour,new T.TubeGeometry(curve,Math.max(1,pts.length-1),r,4,false));
  }

  bake(parent: T.Group, mat: T.Material, name: string) {
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    geom.setIndex(this.idx);
    geom.computeVertexNormals();
    if(this.eyes.size){
      const closed=new Float32Array(this.xyz);
      for(const [i,[x,y,z]] of this.eyes){closed[3*i]=x*.001;closed[3*i+1]=y*.001;closed[3*i+2]=z*.001;}
      const morph=new T.BufferAttribute(closed,3);morph.name='Blink';
      geom.morphAttributes.position=[morph];
    }
    geom.computeBoundingSphere();
    const mesh = new T.Mesh(geom, mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

function waist(s: Shell) {
  s.loft(navy, [
    [-92,129,87,-7,0,hem],[-65,163,115,-18],[-16,171,124,-24],
    [35,164,118,-19,0,slate],[89,148,100,-12,0,hem],
  ], 16);
  s.loft(ink, [[32,166,125,-15],[37,171,129,-15],[70,168,124,-14],[76,160,118,-14]],16);
  s.pad(midnight,0,54,118,77,45,19);
  s.pad(bolt,0,54,128,62,33,8);
  s.pad(ink,0,54,133,35,19,5);
  s.pad(saffron,0,53,136,15,5,3);
  for (const q of sides) {
    s.pad(hem, q*134,51,80,25,59,35);
    s.pad(midnight, q*81,51,-131,23,55,17);
  }
  s.pad(ink,171,17,-24,46,98,96,10);
  s.pad(fold,177,43,-24,45,46,99,8);
  s.pad(brass,202,28,-25,5,9,14);
}

function jacket(s: Shell) {
  s.loft(twill, [
    [54,151,107,-12,0,hem],[78,163,116,-9],[104,165,116,-11,0,fold],
    [119,158,112,-11,0,seam],[126,156,107,-13,0,fold],[155,154,111,-13],
    [222,165,123,-11],[290,181,131,-8,0,seam],[358,194,137,-6],
    [410,202,124,-12],[448,204,108,-17,0,seam],[470,180,93,-15],
    [494,95,74,-14,0,fold],[500,76,66,-11,0,hem],
  ], 20, .84);
  // Quilted storm collar with a narrow inner lining.
  s.loft(ink, [[469,100,78,-9],[485,100,81,-9],[514,96,76,-12,0,slate],[522,94,72,-15,0,hem]],16);
  s.loft(skin, [[498,59,58,-7],[518,60,55,-6,0,0x8b533e],[586,58,54,-1]],14);
  for (const q of sides) {
    s.pipe(fold, 4,[q*123,87,69],[q*135,260,81],[q*168,387,72],[q*154,440,65]);
    s.pipe(seam, 3,[q*92,88,-108],[q*116,223,-117],[q*149,382,-112],[q*143,458,-91]);
    s.pipe(fold,5,[q*35,486,56],[q*85,457,83],[q*185,431,54]);
    s.pipe(fold,4,[q*44,483,-76],[q*133,442,-112],[q*174,383,-91]);
    s.pad(fold,q*80,317,115,100,94,15,5);
    s.pad(slate,q*80,343,124,105,33,15,6);
    s.pad(bolt,q*80,338,132,9,8,4);
  }
  s.pipe(ink,6,[0,82,109],[0,187,109],[0,340,135],[0,406,115],[0,509,65]);
  s.pad(bolt,0,434,104,10,27,7);
  s.pad(orange,0,421,109,6,18,4);
}

function vest(s: Shell) {
  s.loft(orange, [
    [108,168,124,-9,0,rust],[116,172,128,-9],[189,171,132,-10],
    [297,190,151,-7],[353,201,155,-8,0,0xf88a24],[389,203,143,-11,0,saffron],
    [442,187,126,-12],[465,162,111,-10],[481,128,97,-12],[484,106,90,-13,0,rust],
  ],20,.82);
  s.loft(ink,[[108,172,129,-9],[114,174,130,-9],[119,173,129,-9]],20,.82);
  // The fluorescent band follows the contour, rather than floating in front.
  s.loft(saffron,[[174,174,135,-10],[223,181,143,-9]],20,.82);
  s.loft(silver, [[183,177,139,-10],[213,181,144,-9]],20,.82);
  for (const q of sides) {
    const x=q*101;
    const front: XYZ[]=[[x,215,116],[x,292,127],[x,352,134],[x,392,118],[x,442,103],[x,470,83],[x,482,22],[x,484,-31]];
    s.ribbon(saffron,54,...front);
    s.ribbon(stripe,29,...front.map(([a,b,c]):XYZ=>[a,b+1,c+2]));
    const back: XYZ[]=[[x,215,-135],[x,293,-147],[x,350,-151],[x,392,-141],[x,447,-125],[x,479,-96],[x,485,-29]];
    s.ribbon(saffron,54,...back);
    s.ribbon(silver,29,...back.map(([a,b,c]):XYZ=>[a,b+1,c-2]));
    s.pipe(rust,5,[q*147,136,62],[q*165,322,88],[q*185,408,52],[q*144,474,32]);
  }
  s.pipe(hem,9,[0,110,123],[0,232,136],[0,327,151],[0,394,135],[0,474,93]);
  s.pipe(bolt,3,[0,112,132],[0,235,145],[0,327,160],[0,396,142],[0,478,98]);
  s.pad(ink,0,394,153,15,31,7);
  // Back patch, two staggered chevrons and a small cyan crew tag.
  s.pad(ink,0,343,-167,151,83,13,8);
  for (const y of [323,345]) s.pipe(stripe,5,[-46,y,-176],[0,y+16,-177],[46,y,-176]);
  s.pad(teal,0,302,-173,53,10,6);
  s.pad(ink,-88,306,143,70,91,10);
  s.pad(stripe,-88,304,150,58,68,6);
  s.pad(teal,-96,312,154,24,31,4);
  s.pad(ink,-88,282,155,41,6,3);
  s.pad(bolt,-88,354,148,23,10,10);
  s.pad(rust,84,292,140,79,66,14);
  s.pad(orange,84,312,149,81,28,11);
  for(const x of [63,82]) s.pipe(ink,5,[x,319,146],[x,357,145]);
}

const faceRows:Slice[]=[
  [-116,27,29,38,0,0x855441],[-108,46,41,30,0,0xa16b52],[-96,59,54,22,0,0xb27b5d],
  [-78,66,66,13,0,0xbe8665],[-61,71,74,7,0,0xc08b67],[-43,76,79,4,0,0xc68e6a],
  [-24,78,84,2,0,0xc38b66],[-5,77,84,-1,0,0xb98061],
  [14,77,86,-4,0,0xb77f64],[34,76,92,-7,0,0xc78e6d],
  [54,73,89,-10,0,0xbc8465],[75,61,73,-14,0,0xb07b5e],[99,41,54,-14,0,0xa97458],
];
const faceSides=20, facePower=.92;
function shellDepth(rows:Slice[],sides:number,power:number,x:number,y:number){
  let i=0;
  while(i<rows.length-2&&y>rows[i+1][0])i++;
  const a=rows[i],b=rows[i+1],f=clamp((y-a[0])/(b[0]-a[0]));
  const w=T.MathUtils.lerp(a[1],b[1],f),d=T.MathUtils.lerp(a[2],b[2],f),z=T.MathUtils.lerp(a[3]??0,b[3]??0,f);
  // Interpolate in the same fan as the authored cheek instead of leaving
  // tiny eye and cheek overlays suspended over an analytic sphere.
  const abs=Math.min(w,Math.abs(x)),sign=(t:number)=>Math.sin(t)**power;
  let j=0;
  while(j<Math.floor(sides/4)-1 && w*sign((j+1)*tau/sides)<abs)j++;
  const a0=j*tau/sides,a1=(j+1)*tau/sides;
  const f0=clamp((abs-w*sign(a0))/Math.max(.001,w*(sign(a1)-sign(a0))));
  return z+d*T.MathUtils.lerp(Math.cos(a0)**power,Math.cos(a1)**power,f0);
}
const faceDepth=(x:number,y:number)=>shellDepth(faceRows,faceSides,facePower,x,y);
const faceAt=(x:number,y:number,lift:number):XYZ=>[x,y,faceDepth(x,y)+lift];
const eyelidY=10;
const eyeTilt=(x:number,cx:number)=>eyelidY+Math.sign(cx)*(x-cx)*.037;
function eyeOval(s:Shell,col:number,cx:number,offset:number,w:number,up:number,low:number,lift:number,bulge:number,n:number,blink=false){
  const p:XYZ[]=[],q:XYZ[]=[],ix:number[]=[];
  const mark=(x:number,y:number,r:number)=>{
    p.push(faceAt(x,y,lift+bulge*(1-r*r)));
    if(blink){
      const g=eyeTilt(x,cx)+(y-eyeTilt(x,cx))*.039-.55;
      q.push(faceAt(x,g,lift+.15*bulge*(1-r*r)));
    }
  };
  mark(cx,eyelidY+offset,0);
  for(let j=0;j<n;j++){
    const angle=tau*j/n,si=Math.sin(angle),x=cx+w*Math.cos(angle);
    mark(x,eyeTilt(x,cx)+offset+Math.sign(si)*Math.abs(si)**1.20*(si>=0?up:low),1);
    ix.push(0,j+1,(j+1)%n+1);
  }
  s.patch(col,p,ix,blink?q:undefined);
}
function eyeSet(s:Shell,side:number) {
  const x=side*32.3;
  // A narrow lower socket and brow under the rim; white and iris close
  // together instead of fading or swapping the whole head at blink time.
  eyeOval(s,0x95634d,x,-.33,15.4,6.55,5.2,1.19,.55,20);
  eyeOval(s,0x553b36,x,.06,14.38,5.48,4.30,1.77,.64,20,true);
  eyeOval(s,0xcfc6b6,x,-.20,13.31,4.17,3.48,2.03,1.0,20,true);
  eyeOval(s,0x3d4b40,x-side*.64,.12,4.58,4.04,3.62,3.21,.41,18,true);
  eyeOval(s,0x655d43,x-side*.67,.14,3.97,3.55,3.24,3.61,.37,18,true);
  eyeOval(s,0x1b2227,x-side*.64,.11,2.43,2.38,2.36,4.03,.20,14,true);
  eyeOval(s,0xe5ede9,x-1.37,1.31,.89,.69,.67,4.51,.07,8,true);
  eyeOval(s,0x866051,x,-6.95,12.43,.71,.61,1.0,.18,14);
  // Broken, tapered strokes, both ends flush with the forehead instead of
  // a broad sculpted brow bar like a helmet component.
  const t=x-side*1.2;
  for(const [col,v] of [[0x563c31,24.4],[0x725042,23.30]] as const){
    const p1=faceAt(t-side*14.8,v-2.0,.70),p2=faceAt(t-side*6.5,v+.30,1.01),
      p3=faceAt(t+side*3.9,v+.62,1.03),p4=faceAt(t+side*13.2,v-2.2,.83);
    s.stroke(col,1.30,p1,p2,p3,p4);
  }
}
function foreheadToJaw(s:Shell){
  s.loft(skin,faceRows,faceSides,facePower);
  // Short nape and sideburns, below the separate brim.
  s.loft(0x413a34,[[-98,32,16,-37],[-80,47,24,-48],[-49,60,32,-57],
    [-22,70,39,-56],[29,74,40,-51],[72,55,41,-45]],14,.84);
  for(const q of sides){
    s.oval(0xa67155,q*72,-24,-6,12,27,16,8);
    s.oval(0x935848,q*80,-32,4,6,12,7,6);
    eyeSet(s,q);
  }
  s.loft(0xbd835e,[[-49,7,8,81,0,0xa1644e],[-42,13,14,85,0,0xb57355],
    [-32,13.2,15.3,89,0,0xcc926c],[-23,10.5,13.0,88],[-11,8,9,87],
    [5,5.4,6.1,87],[17,4.8,4.2,85,0,0xb17b5b]],12,.86);
  for(const q of sides) {
    s.oval(0x754737,q*8.5,-42.0,95.65,2.8,1.43,1.6,6);
  }
  const lipX=[-18,-13,-7,-3,0,3,7,13,18];
  const seamY=[-66.80,-67.1,-67.9,-67.6,-67.85,-67.6,-67.9,-67.1,-66.80];
  const upperY=[-66.77,-65.6,-64.55,-64.85,-65.72,-64.85,-64.55,-65.6,-66.77];
  const lowerY=[-66.83,-69.0,-70.65,-71.39,-71.62,-71.39,-70.65,-69.0,-66.83];
  const strip=(colour:number,a:number[],b:number[],da:number,db:number)=>{
    const p:XYZ[]=[],ix:number[]=[];
    for(let i=0;i<lipX.length;i++){
      const x=lipX[i],t=1-.80*(Math.abs(x)/18)**3,j=2*i;
      p.push(faceAt(x,a[i],da*t),faceAt(x,b[i],db*t));
      if(i)ix.push(j-2,j,j-1,j,j+1,j-1);
    }
    s.patch(colour,p,ix,undefined,true);
  };
  strip(0xa76955,upperY,seamY,.92,1.64);
  strip(0xb57960,seamY,lowerY,1.64,1.04);
  strip(0x855042,seamY.map(x=>x+.29),seamY.map(x=>x-.27),1.91,1.91);
}
function eyeProtection(s:Shell,lens:Shell) {
  for(const side of sides){
    const front=(u:number,v:number,raise:number):XYZ=>{
      const x=side*(5.2+61.0*u);
      const bottom= -2.6-3.4*Math.sin(Math.PI*u)+7.4*u*u;
      const top=21.45+9.5*Math.sin(Math.PI*(.10+.84*u));
      const y=T.MathUtils.lerp(bottom,top,v);
      return faceAt(x,y,5.4+5.4*Math.sin(Math.PI*u)+raise);
    };
    const edge=(i:number,d:number):XYZ=>{
      const ang=i*tau/32;
      const sh=(x:number)=>Math.sign(x)*Math.abs(x)**.29;
      return front(.5+(.5-d)*sh(Math.cos(ang)),.5+(.5-d)*sh(Math.sin(ang)),d*12);
    };
    const ring=(m:Shell,colour:number,d0:number,d1:number)=>{
      const p:XYZ[]=[],faces:number[]=[];
      for(let k=0;k<32;k++){
        p.push(edge(k,d0),edge(k,d1));const a=k*2,b=(k+1)%32*2;
        faces.push(a,b,a+1,b,b+1,a+1);
      }
      m.patch(colour,p,faces,undefined,side<0);
    };
    ring(s,0x243438,0,.045);
    ring(s,0x58716f,.045,.070);
    // Lightly tinted clear safety panes, no opaque black wraparound mask.
    const grid:XYZ[]=[front(.5,.5,1.24)],faces:number[]=[];
    for(let i=0;i<32;i++){
      grid.push(edge(i,.071));faces.push(0,i+1,(i+1)%32+1);
    }
    lens.patch(0x9bbdc6,grid,faces,undefined,side<0);
    s.stroke(ink,2.2,edge(31,0),[side*76,17,68],[side*82,9,35],[side*85,5,-12]);
    s.stroke(0x6f827e,1.02,front(.25,.999,1.3),front(.48,1.01,1.7),front(.69,.997,1.5));
    s.pad(0x8da29a,side*64,14.2,faceDepth(64,14.2)+6.6,5.8,5.2,2.2,1);
  }
  s.stroke(ink,2.65,[-7.5,15.7,89],[0,21.0,93],[7.5,15.7,89]);
}
function helmet(s: Shell, lens: Shell) {
  foreheadToJaw(s);
  eyeProtection(s,lens);
  for(const q of sides) {
    s.stroke(ink,4.2,[q*82,63,-13],[q*94,47,-22],[q*96,16,-26]);
    s.stroke(bolt,2.2,[q*91,59,-6],[q*97,40,-6],[q*99,15,-6]);
    s.loft(raven,[[-63,10,26,-11,q*91],[-48,19,42,-17,q*95],[-9,20,47,-18,q*97],
      [24,18,38,-19,q*94],[40,11,23,-20,q*92]],10,.79);
    s.loft(0xcd721d,[[-54,9,26,-15,q*107],[-36,12,36,-16,q*108],[-9,13,38,-17,q*110],
      [22,10,28,-17,q*106],[30,6,17,-17,q*103]],10,.78);
    s.oval(hem,q*117,-12,-16,8,29,27,8);
    s.pad(silver,q*123,-13,-15,4,6,19,1);
  }
  s.stroke(hem,3.0,[-77,-27,3],[-68,-70,17],[-35,-103,48],[0,-110,63],
    [35,-103,48],[68,-70,17],[77,-27,3]);
  // Tapered orange hardhat and narrow folded bill; never touches the eyewear.
  s.loft(rubber,[[42,98,107,0],[55,102,112,-2]],20);
  s.loft(orange,[[47,103,130,10,0,rust],[52,109,137,13],[60,106,131,13,0,0xff9433]],22);
  const crown:Slice[]=[[56,102,115,-4,0,orange],[81,102,112,-5],
    [109,94,105,-6,0,0xffa03b],[132,80,89,-7,0,0xffb04b],
    [151,57,69,-8],[161,29,46,-9],[164,9,14,-9]];
  s.loft(0xf58929,crown,22,1);
  for (const q of sides) {
    const trace=[64,81,100,116,132,146,155].map((y,i):XYZ=>{
      const x=q*(33-1.65*i);return [x,y,shellDepth(crown,22,1,x,y)+1.52];
    });
    s.stroke(cream,3.2,...trace);
    s.stroke(stripe,4.9,[q*83,89,55],[q*102,92,16],[q*100,88,-41],[q*72,84,-87]);
  }
  s.pad(hem,0,85,110,41,31,9);
  s.pad(stripe,0,86,114,19,5,4);
  s.pad(stripe,0,86,115,6,19,4);
  s.pad(ink,0,42,-105,78,20,12);
  s.pad(bolt,0,42,-113,26,11,5);
}

/** Slow–quick eye closure is visible in the kit view; grounded input,
 * limb matrices, hit tests and walking phase do not depend on this clock. */
function blinkAt(time:number){
  const cycle=Math.floor(time/4.76),t=time-4.76*cycle;
  const begin=1.615+.66*Math.sin(cycle*2.398);
  const lid=(x:number)=>fade(x/.075)*(1-fade((x-.104)/.108));
  const first=lid(t-begin);
  return cycle%4===2?Math.max(first,lid(t-begin-.316)):first;
}

function utilityPack(s: Shell) {
  for (const q of sides) {
    const x=q*106;
    const path:XYZ[]=[[q*145,169,59],[q*134,252,93],[x,359,126],[x,442,94],[x,477,68],[x,491,0],[x,470,-104],[x,430,-151]];
    s.ribbon(ink,46,...path);
    s.ribbon(slate,31,...path.map(([a,b,c]):XYZ=>[a,b+2,c+2]));
    s.pad(midnight,x,361,135,48,56,12);
    s.pad(bolt,x,361,143,33,19,8);
    s.pad(midnight,x,361,149,24,9,6);
  }
  s.loft(ink,[[78,101,63,-175],[107,144,85,-179],[189,153,91,-182],[398,143,82,-182],[457,120,71,-176],[476,71,46,-171]],16,.62);
  s.loft(teal,[[102,101,35,-221,0,fold],[127,137,61,-224],[259,140,61,-229],[381,135,58,-223],[428,122,52,-211,0,0x328888],[451,102,43,-203]],16,.62);
  s.pad(hem,0,215,-285,210,145,46,15);
  s.pad(slate,0,217,-311,195,131,22,10);
  s.pad(ink,0,266,-321,174,11,9);
  s.pad(orange,62,249,-326,13,31,8);
  s.pipe(ink,10,[-60,454,-191],[-37,497,-191],[38,497,-191],[60,454,-191]);
  for (const q of sides) {
    s.pipe(ink,7,[q*132,147,-259],[q*135,326,-258],[q*119,399,-258],[q*92,427,-254],[0,434,-255]);
    s.pad(silver,q*43,353,-286,41,12,7);
    s.pad(midnight,q*140,195,-180,56,154,105,12);
    s.pad(teal,q*147,235,-180,55,64,108);
    s.pad(orange,q*166,182,-180,14,19,99);
  }
  s.pad(orange,0,350,-284,29,30,12);
}

function fieldGlasses(s: Shell) {
  for(const q of sides) {
    const x=q*42;
    s.pipe(ink,8,[x,306,156],[q*84,397,131],[q*85,481,70],[q*72,516,0],[0,525,-71]);
    s.pad(brass,q*75,373,140,17,24,9);
    s.loft(ink, [[177,38,39,161,x],[194,39,40,161,x],[255,31,33,152,x],[295,33,34,147,x],[307,29,29,146,x],[320,22,22,144,x]],14);
    s.loft(teal,[[195,39,41,161,x],[207,39,41,161,x]],14);
    s.loft(raven,[[317,25,25,144,x],[335,27,26,142,x]],12);
    s.loft(0x5eb4b3,[[335,19,19,142,x],[336,18,18,142,x]],12);
    s.pipe(slate,4,[q*55,217,192],[q*55,248,187],[q*55,288,181]);
  }
  s.pad(slate,0,270,158,60,48,46);
  s.pad(ink,0,280,182,23,31,18);
  s.pad(bolt,0,280,192,14,8,3);
}

function arm(up: Shell, low: Shell, q: number) {
  up.loft(twill, [
    [-309,48,49,0,0,fold],[-278,57,57,-5],[-250,60,64,-6,0,fold],[-230,55,62,1,0,seam],
    [-205,63,69,-3],[-116,69,76,-3],[-63,73,85,0,0,seam],[-8,75,82,0,-4*q],
    [29,66,71,0,-10*q],[54,55,55,-3,-19*q],[67,34,37,0,-31*q,slate],
  ],14);
  up.loft(hem,[[-214,64,70,-3],[-191,66,73,-3]],14);
  up.loft(silver,[[-210,66,73,-3],[-195,67,75,-3]],14);
  up.pipe(fold,4,[q*68,-3,14],[q*74,-32,28],[q*66,-112,24],[q*53,-231,22]);
  up.pad(hem,q*70,-99,-10,17,95,93,6);
  up.pad(q<0?teal:rust,q*80,-97,-10,9,80,76);
  up.pad(stripe,q*85,-84,-10,6,10,55);
  up.pad(stripe,q*85,-105,-10,6,7,36);
  low.loft(twill, [
    [-258,39,43],[-209,44,49,0,0,fold],[-197,47,51,2,0,seam],
    [-188,44,49,0,0,fold],[-122,54,57,6],[-68,57,65,5,0,seam],[-20,58,61,-2],
    [11,55,54,-4,0,fold],[36,47,43,-3],[45,33,36,0,0,fold],
  ],12);
  low.loft(ink,[[-262,41,46],[-235,44,49],[-217,46,50]],12);
  low.loft(orange,[[-233,46,50],[-226,47,51]],12);
  low.pad(hem,0,-38,-55,65,84,26,10);
  // Gloved palm, four bent fingers, raised thumb, contrasting knuckle seams.
  low.loft(midnight,[[-350,31,37,12,-q*7],[-311,36,49,9,-q*3,ink],[-276,32,43,4],[-242,30,34,1]],12);
  low.pad(fold,q*26,-309,7,20,54,65);
  for(let i=0;i<4;i++) {
    const z=-20+i*20, h=[342,353,356,349][i];
    low.pipe(rubber,10,[q*10,-326,z],[q*10,-h,z+4],[-q*8,-h-19,z+10],[-q*26,-h-9,z+11]);
    low.oval(slate,q*24,-330,z,9,14,9,6);
  }
  low.pipe(ink,16,[-q*11,-284,34],[-q*26,-302,45],[-q*35,-331,38]);
  if (q>0) {
    low.loft(raven,[[-218,48,53,1],[-196,50,55,1]],12);
    low.pad(bolt,q*48,-208,3,16,41,39);
    low.pad(0x163948,q*57,-208,3,7,32,32);
    low.pad(0x87d9d3,q*62,-206,1,3,4,21);
  }
}

const thigh = .443, shin = .443, ankle = .097;
function leg(upper: Shell, lower: Shell, foot: Shell, q: number) {
  upper.loft(navy,[
    [-477,61,65,-5,0,hem],[-439,70,76,-2],[-392,79,86,2,0,hem],
    [-372,80,87,0,0,slate],[-358,78,87,-4],[-298,84,94,4],[-193,91,109,3],
    [-108,93,118,-5],[-53,96,123,-12,0,slate],[8,90,115,-13],[34,70,80,-16,0,hem],
  ],14);
  upper.pipe(hem,4,[q*91,-65,23],[q*93,-154,32],[q*81,-289,27],[q*76,-382,17]);
  upper.pad(hem,q*89,-204,-8,34,146,144,13);
  upper.pad(slate,q*101,-196,-8,32,141,129,11);
  upper.pad(navy,q*116,-155,-8,21,52,137,8);
  upper.pipe(hem,3,[q*119,-250,46],[q*122,-191,50],[q*118,-180,20]);
  upper.pad(bolt,q*127,-153,-38,6,10,13);
  upper.pad(bolt,q*127,-153,25,6,10,13);
  lower.loft(navy,[
    [-449,51,55,0,0,hem],[-385,58,62],[-326,66,74,-1],[-315,61,68,1,0,hem],
    [-307,66,72,0,0,slate],[-262,65,75,-5],[-171,72,85,-11],
    [-97,73,80,-5,0,slate],[-72,70,76,2],[-27,74,78,1,0,hem],
    [10,70,73,1],[37,61,62],[47,46,43,1,0,hem],
  ],14);
  lower.loft(hem,[[-87,52,36,40],[-65,67,44,45],[-12,72,51,46],[26,65,46,40],[54,40,38,37]],12);
  lower.loft(slate,[[-57,42,20,64],[-32,56,22,75],[6,58,23,77],[30,47,18,68]],10);
  lower.pipe(hem,3,[q*58,-300,29],[q*68,-162,29],[q*65,-78,35]);
  lower.loft(hem,[[-304,68,76,-1],[-263,68,77,-5]],12);
  lower.loft(silver,[[-296,70,79,-1],[-280,70,80,-3]],12);
  lower.loft(orange,[[-277,70,80,-3],[-271,70,80,-3]],12);
  // Bevelled toe, rubber shank, suede quarter, padded cuff and crossing laces.
  foot.loft(raven,[[-97,55,140,42],[-89,65,151,42],[-70,68,153,43],[-62,63,150,44]],16,.68);
  foot.loft(0x526166,[[-75,67,153,44],[-67,68,154,44],[-61,64,151,44]],16,.68);
  foot.loft(ink,[[-66,64,149,44],[-36,64,148,44],[-19,59,132,32],[-2,57,103,10],
    [29,58,82,0],[68,58,71,-9],[91,57,69,-8]],16,.7);
  foot.loft(rubber,[[-59,58,56,142],[-31,58,54,141],[-15,45,45,134]],12,.8);
  foot.loft(hem,[[47,62,80,-8],[63,62,77,-7],[88,63,73,-7],[104,58,66,-7]],14);
  for (let i=0;i<3;i++) {
    const y = 3+i*15, z = 111-i*13;
    foot.pipe(0x75818a,3,[-32,y,z-21],[30,y+11,z-12]);
    foot.pipe(0x75818a,3,[32,y,z-21],[-30,y+11,z-12]);
  }
  foot.pad(orange,q*62,12,-18,8,13,48);
  for(let k=0;k<6;k++) foot.pad(rubber,q*59,-86,-68+k*43,10,11,22,2);
}

function joint(parent: T.Group, name: string, x=0, y=0, z=0) {
  const g = new T.Group();
  g.name = 'crew/' + name;
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

export function createGroundCrew(): GroundCrew {
  const cloth = new T.MeshStandardMaterial({vertexColors:true, roughness:.76, metalness:.025, side:T.DoubleSide});
  const lens = new T.MeshPhysicalMaterial({vertexColors:true, color:0xedfbff, transparent:true, opacity:.20,
    roughness:.125, metalness:.04, clearcoat:.85, clearcoatRoughness:.15, depthWrite:false, side:T.DoubleSide});
  const root = new T.Group();
  root.name='Aster / ground crew';
  const hips = joint(root,'hips'), body = joint(hips,'spine'), head = joint(body,'head',0,.635,.007);
  function part(parent: T.Group, name: string, build: (s: Shell) => void) {
    const s = new Shell();
    build(s);
    return s.bake(parent,cloth,name);
  }
  part(hips,'waist',waist);
  part(body,'jacket',jacket);
  const glass = new Shell();
  const face=part(head,'helmet',s=>helmet(s,glass));
  const glasses=glass.bake(head,lens,'visor');
  glasses.castShadow=false;glasses.renderOrder=2;
  const gear = {vest: joint(body,'vest'), pack: joint(body,'pack'), binoculars: joint(body,'binoculars')};
  part(gear.vest,'high-visibility vest',vest);
  part(gear.pack,'utility pack',utilityPack);
  part(gear.binoculars,'field glasses',fieldGlasses);
  function setGear(choice: CrewGear) {
    gear.vest.visible = choice === 'vest';
    gear.pack.visible = choice === 'pack';
    gear.binoculars.visible = choice === 'binoculars';
  }
  setGear('vest');
  const limbs = sides.map(q=>{
    const side = q>0?'L':'R';
    const femur = joint(hips,'thigh'+side,q*.096);
    const calf = joint(femur,'shin'+side,0,-thigh);
    const boot = joint(calf,'boot'+side,0,-shin);
    const shoulder = joint(body,'upperArm'+side,q*.215,.414,-.011);
    const elbow = joint(shoulder,'forearm'+side,0,-.279);
    const a=new Shell(), b=new Shell(), c=new Shell();
    leg(a,b,c,q);
    a.bake(femur,cloth,'trousers'); b.bake(calf,cloth,'kneepad'); c.bake(boot,cloth,'boot');
    const d=new Shell(), e=new Shell();
    arm(d,e,q);
    d.bake(shoulder,cloth,'sleeve'); e.bake(elbow,cloth,'glove');
    return {femur,calf,boot,shoulder,elbow,q,dx:0,dz:0,ay:0,pitch:0,counter:0};
  });
  const pitchAxis=new T.Vector3(1,0,0), pitchQ=new T.Quaternion();
  let time=0, speed=0, phase=0;
  function update(dtSeconds: number, speedMetersPerSecond: number, boardProgress=0) {
    const dt = Number.isFinite(dtSeconds) ? Math.max(0, Math.min(.1,dtSeconds)) : 0;
    const target = Number.isFinite(speedMetersPerSecond) ? Math.min(9, Math.abs(speedMetersPerSecond)) : 0;
    const board = Number.isFinite(boardProgress) ? fade(boardProgress) : 0;
    time+=dt;
    if(face.morphTargetInfluences)face.morphTargetInfluences[0]=blinkAt(time);
    speed+=(target-speed)*(1-Math.exp(-dt*14));
    const stride=fade(speed/.36)*(1-board), run=fade((speed-1.60)/4.45);
    const cycleRate=.76+Math.min(speed,2.1)*.237+Math.min(Math.max(speed-2.1,0),6.5)*.161;
    phase=(phase+dt*cycleRate*fade(speed/.28)*(1-board))%1;
    const angle=tau*phase;
    const length=speed/cycleRate;
    // Shorten ground-contact time at a sprint instead of shortening the stride:
    // a planted boot must not skate backwards or slide forward on the tarmac.
    const duty=Math.min(.586-.238*run,.704/Math.max(.001,length));
    const breath=Math.sin(time*2.26);
    const bob=Math.cos(2*angle-tau*duty);
    const sway=Math.sin(angle+.13);
    hips.position.x=-.021*sway*stride;
    hips.position.y=.974-.235*board+stride*(-.031-.048*run+(.014-.027*run)*bob);
    hips.position.z=-.139*board;
    const upperPhase=Math.cos(angle+tau*(.037+.15*run));
    hips.rotation.y=.082*upperPhase*stride;
    body.position.y=.0035*breath*(1-stride);
    body.rotation.set(.028+.21*run*stride+.56*board+.009*breath,
      -.212*upperPhase*stride-.15*board,.021*sway*stride+.017*board,'YXZ');
    head.rotation.set(-body.rotation.x*.77+.015*Math.sin(1.46*time),.114*upperPhase*stride+.094*Math.sin(.72*time)*(1-stride),-.013*breath);
    gear.binoculars.rotation.x=.031*stride*(1+Math.sin(2*angle))+.053*board;
    gear.pack.position.y=.006*(1-bob)*stride;
    const cy=Math.cos(hips.rotation.y), sy=Math.sin(hips.rotation.y);
    for(const limb of limbs) {
      const {q}=limb;
      const p=(phase+(q>0?.5:0))%1;
      const swing=clamp((p-duty)/(1-duty)), bend=Math.sin(Math.PI*swing);
      const lift=bend*bend*(.106+.318*run)*(1+.34*Math.cos(Math.PI*swing))*stride;
      // The contact foot travels backward at the ground speed; cubic recovery
      // preserves velocity at toe-off and the next heel strike.
      const step=length*(duty*.44-p+fade(swing)+.058*Math.sin(tau*swing)*bend);
      const z=(step-(.064+.052*run)*fade(speed/.97)*fade((swing-.67)/.25)*fade((1-swing)/.16))*stride+q*.027*(1-stride)+.105*board*q;
      const heel=.155*(1-fade(p/.12))+.155*fade((p-.86)/.14);
      const toe=(.43+.53*run)*fade((p-duty+.13)/.18)*(1-fade((swing-.15)/.67));
      const pitch=(toe-heel)*stride+.09*board*(q<0?1:0);
      const cp=Math.cos(pitch), sp=Math.sin(pitch);
      // Project the outsole's actual toe and heel pivots onto the ground.
      const floor=Math.max(ankle*cp+(sp>=0?.182:-.098)*sp, .089*cp+(sp>=0?.193:-.109)*sp);
      const x=q*(.096-.023*run*stride)-hips.position.x, fz=z-hips.position.z;
      limb.dx=cy*x-sy*fz-limb.femur.position.x;
      limb.dz=sy*x+cy*fz;
      limb.ay=floor+lift+.055*board*(q<0?1:0);
      limb.pitch=pitch;
      limb.counter=Math.cos(tau*(p+.037+.15*run));
      // Lower the hips by the minimum needed for both knees to remain unlocked.
      const reach=(thigh+shin-.003)**2-limb.dx**2-limb.dz**2;
      hips.position.y=Math.min(hips.position.y,limb.ay+Math.sqrt(Math.max(0,reach)));
    }
    for(const {femur,calf,boot,shoulder,elbow,q,dx,dz,ay,pitch,counter} of limbs) {
      const dy=hips.position.y-ay;
      const knee=Math.acos(Math.max(-1,Math.min(.9999,(dy*dy+dx*dx+dz*dz-thigh*thigh-shin*shin)/(2*thigh*shin))));
      const hip=-Math.atan2(dz,Math.hypot(dy,dx))-Math.atan2(shin*Math.sin(knee),thigh+shin*Math.cos(knee));
      femur.rotation.set(hip,0,Math.atan2(dx,dy),'ZXY');
      calf.rotation.x=knee;
      boot.quaternion.copy(hips.quaternion).multiply(femur.quaternion).multiply(calf.quaternion)
        .invert().multiply(pitchQ.setFromAxisAngle(pitchAxis,pitch));
      shoulder.rotation.set(.116+.13*run*stride+(.37+.465*run)*counter*stride-1.27*board+.018*breath,
        -q*.10, q*(.107+.035*stride+.04*board),'ZXY');
      elbow.rotation.x=-.238-(.15+1.02*run)*stride+(.245*run-.05)*counter*stride-.33*board;
    }
  }
  update(0,0);
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed=true;
    root.removeFromParent();
    root.traverse(n=>{if (n instanceof T.Mesh) n.geometry.dispose()});
    cloth.dispose(); lens.dispose();
  }
  return {root,setGear,update,dispose};
}
