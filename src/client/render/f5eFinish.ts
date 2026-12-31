import * as T from 'three';
import { windscreen } from './serviceBays';

// A2-015. Local grey artwork for the existing F-5E, shared by its clones.
// A single atlas in rest space keeps the paint on the moving parts.
function greyPaint() {
  const sheet = document.createElement('canvas');
  sheet.width = 2048;
  sheet.height = 1024;
  const ctx = sheet.getContext('2d')!;
  const slate = '#777e86', grey = '#979ea5', dark = '#535a61', light = '#c2c7ca';
  function fill(paint: string, path: string) {
    ctx.fillStyle = paint;
    ctx.fill(new Path2D(path));
  }
  function stroke(paint: string, width: number, path: string) {
    ctx.lineWidth = width;
    ctx.strokeStyle = paint;
    ctx.stroke(new Path2D(path));
  }
  ctx.setTransform(-128, 0, 0, -128, 1024, 384);
  const coat = ctx.createLinearGradient(0, -.52, 0, .65);
  coat.addColorStop(0, '#b4b9bd');
  coat.addColorStop(.56, '#a1a7ab');
  coat.addColorStop(1, grey);
  ctx.fillStyle = coat;
  ctx.fillRect(-8, -1, 16, 4);
  fill(slate, 'M6.15 .08 Q4.95 .17 4.1 .28 Q3.49 .33 2.88 .21 C2.09 .01 1.43 .13 .88 .34 Q.01 .59 -.85 .39 C-1.67 .15 -2.11 .03 -3.01 .22 Q-4.17 .53 -4.97 .25 L-7 .32 L-7 1 L6.15 1Z');
  fill(grey, 'M-2.1 .49 L-3.4 .67 L-6.45 .42 L-6.45 2.92 L-2.1 2.92Z');
  fill(slate, 'M-3.03 .54 Q-3.49 1.04 -3.91 1.53 Q-4.16 1.72 -4.94 1.63 Q-5.64 1.48 -6.47 1.89 L-6.47 .44Z');
  fill(dark, 'M-6.4 2.38 L-4.78 2.38 L-4.78 2.7 L-6.4 2.7Z');
  stroke(light, .021, 'M-6.3 2.34 L-4.57 2.34 M-4.86 .77 L-3.88 .77');
  // Small fictional serial. Paths avoid installed-font dependencies.
  ctx.save();
  ctx.translate(-3.95, 1.12);
  ctx.scale(-.039, -.039);
  ctx.lineJoin = 'bevel';
  stroke('#d3d6d8', 1.13, 'M1 0L4 0 5 1 5 6 4 7 1 7 0 6 0 1Z M7 1L9 0 9 7 M12 7L16 7 17 6 17 4 16 3 12 3 12 0 17 0');
  ctx.restore();
  fill(dark, 'M1.71 .19 L1.56 .19 L1.41 -.29 L1.49 -.28Z');
  fill(light, 'M1.84 .19 L1.78 .19 L1.56 -.28 L1.6 -.28Z');
  stroke(dark, .012, 'M1.18 .11 L.52 .11 M1.12 .07 L.87 .07 M3.88 .07L3.42 .07 M3.88 .03L3.57 .03');
  ctx.setTransform(-128, 0, 0, 124, 1024, 512);
  ctx.fillStyle = grey;
  ctx.fillRect(-8, 0, 16, 4.13);
  fill(slate, 'M.86 .41 Q-.55 .47 -.64 1.46 C-.77 2.28 -1.78 2.14 -2.1 2.05 Q-2.57 1.96 -3.3 2.6 L-3.3 .4Z');
  fill(slate, 'M.25 2.3 Q-1 2.59 -1.55 3.16 Q-1.84 3.44 -2.92 3.45 L-2.92 4.2 L0 4.2Z');
  fill(slate, 'M-3.75 .12 Q-4.77 .7 -5.19 1.56 Q-5.48 2.07 -6.67 2.03 L-6.8 2.7 L-3.4 2.7Z');
  stroke(dark, .018, 'M-1.71 .96L-1.94 2.49 M-1.85 2.63L-1.88 3.83');
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const paintChunk = /* glsl */ `
  vec3 p = vTigerRest;
  float span = abs(p.x);
  vec2 flank = vec2(.5 - p.z/16., .625 + p.y/8.);
  vec2 wing = vec2(flank.x, .5 - span*(124./1024.));
  // Readable on each side. Elsewhere the strokes run nose to tail.
  if(p.x < 0. && p.z < -3.83 && p.z > -4.74 && p.y > .80 && p.y < 1.18)
    flank.x = .5 + (8.563 + p.z)/16.;
  vec3 varnish = texture2D(tigerPaint, mix(flank,wing,tigerWing)).rgb;
  // M18's red, blue and white insignia share a mesh with the base paint.
  // Leave these and the charcoal nose in their existing vertex colours.
  if(diffuseColor.r > .04 && diffuseColor.g > .05 && diffuseColor.r < .89) {
    vec3 underside = vec3(.525,.554,.576);
    float lower = smoothstep(.05,.65,-vTigerUp);
    if(tigerWing > .5) varnish = mix(varnish, underside, .58*lower);
    if(span > 3.88 && tigerWing < .5) {
      varnish = mix(vec3(.16,.185,.215),vec3(.38,.404,.445),
        1.-smoothstep(.035,.054,abs(p.z+1.057)));
    }
    if(p.z < -5.72 && tigerWing < .5 && p.y < .4) {
      varnish = mix(varnish, vec3(.148,.181,.209), smoothstep(5.72,5.91,-p.z));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, varnish, .91);
    // Flush panel seams, painted directly on the existing lower skin.
    if (vTigerUp < -.25) {
      vec2 d = tigerWing > .5
        ? abs(vec2(span-1.63,p.z+1.34))-vec2(.46,.39)
        : abs(vec2(span,p.z-2.93))-vec2(.153,.528);
      float curve = length(max(d,0.)) + min(max(d.x,d.y),0.) - .055;
      float aa = max(fwidth(curve),.002);
      float seam = 1.-smoothstep(.007,.007+aa,abs(curve));
      diffuseColor.rgb *= 1.-.67*seam*min(1.,.014/aa);
    }
  }
`;

const doorChunk = /* glsl */ `
  vec3 p = vTigerRest;
  float band = abs(p.y + .167 + p.z*.11);
  float aa = max(fwidth(band),.002);
  vec3 coat = mix(vec3(.13,.147,.169),vec3(.49,.51,.54),smoothstep(.051,.051+aa,band));
  coat = mix(coat,vec3(.35,.36,.37),1.-smoothstep(.012,.012+aa,abs(band-.023)));
  diffuseColor.rgb = coat;
`;

function coatTiger(root: T.Group) {
  const texture = greyPaint();
  const cache = new Map<T.MeshStandardMaterial, Map<string,T.MeshStandardMaterial>>();
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
    const original = obj.material;
    if (!['jet:paint', 'jet:paint:skin'].includes(original.name)) return;
    const parent = obj.parent!;
    const role = parent.userData.role ?? '';
    const wing = /^cs:(ail|flap|stab):/.test(role) ||
      parent.children.some(child => child.userData.role?.startsWith('cs:flap:'));
    const panel = role === 'gleg' ? 'door' : wing ? 'wing' : 'body';
    let finishes = cache.get(original);
    if (!finishes) cache.set(original, finishes = new Map());
    let mat = finishes.get(panel);
    if (!mat) {
      mat = original.clone();
      // Preserve the slot and name used by the existing optional liveries.
      mat.name = original.name;
      mat.roughness = .61;
      mat.metalness = .15;
      mat.customProgramCacheKey = () => original.customProgramCacheKey() + '|F5E-015-' + panel;
      mat.onBeforeCompile = (shader, renderer) => {
        original.onBeforeCompile(shader, renderer);
        shader.uniforms.tigerPaint = {value:texture};
        shader.uniforms.tigerWing = {value:wing ? 1 : 0};
        const vary = 'varying vec3 vTigerRest; varying float vTigerUp;\n';
        shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvTigerRest = position; vTigerUp = normal.y;');
        shader.fragmentShader = vary + 'uniform sampler2D tigerPaint; uniform float tigerWing;\n' +
          shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\n' + (panel === 'door' ? doorChunk : paintChunk));
      };
      finishes.set(panel,mat);
    }
    obj.material = mat;
  });
}

// A single open strip mesh for the two rings. No centre discs or interiors.
function cuffPair(nozzles: T.Object3D) {
  const points: number[] = [], colours: number[] = [], faces: number[] = [];
  function strip(origin: T.Vector3, a: number, b: number,
                 z0: number, z1: number, r0: number, r1: number, colour: number) {
    const start = points.length / 3;
    const rgb = new T.Color(colour);
    for (const [z,r] of [[z0,r0],[z1,r1]]) for (const angle of [a,b]) {
      points.push(origin.x + r*Math.cos(angle),origin.y + r*Math.sin(angle),origin.z + z);
      colours.push(rgb.r,rgb.g,rgb.b);
    }
    faces.push(start,start+2,start+1, start+1,start+2,start+3);
  }
  for (const cuff of nozzles.children) {
    if (!cuff.getObjectByName('metal')) continue;
    const step = Math.PI * 2 / 32;
    for (let i = 0; i < 32; ++i) {
      const a = i * step, b = a + step, p = cuff.position;
      strip(p,a,b,-.023,-.075,.310,.308,0x9dabb3);
      strip(p,a,b,-.075,-.098,.308,.306,0x373f4e);
      strip(p,a,b,-.098,-.123,.306,.303,0xb99b78);
      strip(p,a+.008,b-.008,-.126,-.469,.299,.268,
        [0x566375,0x77818b,0x647483,0x7a8387][i%4]);
      strip(p,a+.022,a+.043,-.164,-.373,.2966,.2777,0xabb8bc);
      strip(p,a,b,-.47,-.499,.269,.266,0x373d50);
      strip(p,a,b,-.499,-.535,.266,.255,0xc3b39c);
      strip(p,a,b,-.535,-.54,.255,.25,0x84785d);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const satin = new T.MeshStandardMaterial({vertexColors:true,metalness:.68,roughness:.38});
  const trim = new T.Mesh(geometry,satin);
  trim.name = 'F5E exterior cuffs';
  nozzles.add(trim);
}

function glazing(near: T.Group, far: T.Group) {
  const hinge = near.children.find(o => o.userData.role === 'canopyHinge');
  if (!(hinge instanceof T.Group)) return;
  const pane = hinge.children.find((o): o is T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial> =>
    o instanceof T.Mesh && o.material instanceof T.MeshPhysicalMaterial && o.material.transparent);
  if (!pane) return;
  const glass = pane.material.clone();
  glass.color.setHex(0x7896a2);
  glass.roughness = .14;
  glass.opacity = .5;
  glass.side = T.DoubleSide;
  glass.forceSinglePass = false;
  glass.depthWrite = false;
  glass.metalness = .16;
  glass.clearcoatRoughness = .16;
  pane.material = glass;
  // Locate the M18 low-poly canopy by the actual outline, not a child index.
  const bounds = new T.Box3().setFromObject(pane,true);
  const low = far.children.find(o => {
    if (!(o instanceof T.Mesh) || o.name) return false;
    const box = new T.Box3().setFromObject(o,true);
    return box.min.distanceTo(bounds.min) < .06 && box.max.distanceTo(bounds.max) < .06;
  });
  const pivots = [hinge];
  if (low) {
    // Coarse M18 glazing has no vertex tint. Keep its low tessellation and
    // use a light transparent surface instead of a solid dark silhouette.
    if (low instanceof T.Mesh) {
      low.material = new T.MeshStandardMaterial({
        color:0x657985,metalness:.13,roughness:.24,opacity:.59,
        transparent:true,side:T.DoubleSide,depthWrite:false
      });
      low.renderOrder = pane.renderOrder;
    }
    const coarse = new T.Group();
    coarse.name = 'F5E coarse hood';
    coarse.position.copy(hinge.position);
    far.add(coarse);
    coarse.attach(low);
    pivots.push(coarse);
  }
  const cut = T.MathUtils.lerp(bounds.max.z,bounds.min.z,.314) - hinge.position.z;
  for (const pivot of pivots) {
    const base = pivot === hinge ? near : far as T.Group;
    windscreen(pivot,base,cut);
  }
  // Join the two moving rails with a return around the newly cut edge.
  const edge = pane.geometry.getAttribute('position');
  const border: T.Vector3[] = [];
  for (let i = 0; i < edge.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(edge,i);
    if (Math.abs(p.z-cut) < .00001 && !border.some(q => q.distanceToSquared(p)<1e-7)) border.push(p);
  }
  border.sort((a,b) => a.x-b.x);
  const seal = new T.MeshStandardMaterial({color:0x41484f,metalness:.37,roughness:.53,side:T.DoubleSide});
  const addSeal = (base:T.Group, path:T.Vector3[], radius:number) => {
    const buffer = new T.TubeGeometry(new T.CatmullRomCurve3(path),24,radius,6,false);
    const trim = new T.Mesh(buffer,seal);
    trim.name = 'F5E rim';
    base.add(trim);
  };
  if (border.length > 2) addSeal(hinge,border,.016);
  // Fixed raised seals cover the stepped cut in the original sill.
  const sill: number[] = [], triangles: number[] = [];
  for (const side of [-1,1]) {
    const path = [[.391,.491,3.56],[.402,.526,3.18],[.40,.552,2.75],
                  [.391,.577,2.38],[.366,.593,2.05],[.315,.601,1.93]];
    const start = sill.length/3;
    for (const [x,y,z] of path) {
      for (const [dx,dy] of [[.02,-.116],[.023,-.024],[.001,0],[-.114,0],[-.119,-.134]]) {
        sill.push((x+dx)*side,y+dy,z);
      }
    }
    for (let row=1; row<path.length; ++row) for (let j=0; j<4; ++j) {
      const k = start + (row-1)*5+j;
      if (side>0) triangles.push(k,k+5,k+1,k+5,k+6,k+1);
      else triangles.push(k,k+1,k+5,k+5,k+1,k+6);
    }
  }
  const lip = new T.BufferGeometry();
  lip.setAttribute('position',new T.Float32BufferAttribute(sill,3));
  lip.setIndex(triangles);
  lip.computeVertexNormals();
  const surround = new T.Mesh(lip,seal);
  surround.name = 'F5E sill';
  near.add(surround);
}

// Runs once on the existing common prototype, before model instances are
// cloned. The regular livery selector can still replace the factory coating.
export function finishF5e(root: T.Group, near: T.Group, far: T.Group, canopy: T.Group) {
  if (typeof document !== 'undefined' && typeof Path2D !== 'undefined') coatTiger(root);
  const cuffs = near.getObjectByName('noz');
  if (cuffs) cuffPair(cuffs);
  glazing(canopy,far);
}
