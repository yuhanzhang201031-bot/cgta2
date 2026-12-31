import {bay12,canberra12,oldCanberraSeam} from './bay12.js';
import {tyre,belly,seams} from './finish.js';
// 钢铁前线 · 新增喷气机外形构建器（独立模块）
// Steel Horizon — standalone exterior builder for the 10 new jets.
//
// The spec format (see specs.js) follows the aircraft table found in the V143
// bundle (`t6 = { f16: …, f22: … }`): fuselage stations `[f, w, t, b, n, y, nb]`,
// intakes/pods rows `[f, x, y, w, t, b, n]`, wings/stab/canard/fins with
// x0/x1, le0/le1, c0/c1, y0/y1, tc, ail/flap/rud, canopy, nozzles and gear.
// The geometry math below is a re-implementation of the routines found in
// that bundle (Catmull-Rom station interpolation, superellipse cross-sections,
// NACA thickness wings, nose toward +Z, model centred with zN = L/2,
// fit scale k so every part stays within L). It is not the game's own code.
//
// Conventions: metres, Y up, nose toward +Z, origin at mid-length on the
// fuselage axis. One shared MeshStandardMaterial per surface class, colours
// in vertex colours, geometry merged per material (like the game's `qe`).
// Output root has `near` (userData.role "lod") and `far` ("lodfar") groups,
// control surfaces tagged userData.role "cs:<kind>:<side>", gear in a group
// named "gear", swing wings in groups tagged "swing:<side>".

import {tailpipe015, sculpt, throat, rim, gearDetail, wingDetail} from './contours.js';
import {tyre11, wells11} from './gear11.js';
import * as THREE from 'three';
import {historyBody} from '../e6-us-history/historyBody.js';
import {coatHistory} from '../e8-other-history/index.js';
import {addColdWarBody} from '../e9-coldwar/shell.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- helpers
export const ki = rows => rows.map(([f, w, t, b, n, y, nb]) =>
  ({ f, w, t, b, n: n ?? 2.2, y: y ?? 0, nb: nb ?? n ?? 2.2 }));
export const tubeRows = rows => rows.map(([f, x, y, w, t, b, n, nb]) =>
  ({ f, x, y, w, t, b, n: n ?? 2.6, nb: nb ?? n ?? 2.6 }));

const catmull = (a, e, t, i, r) => { const n = r * r, s = n * r;
  return .5 * (2 * e + (-a + t) * r + (2 * a - 5 * e + 4 * t - i) * n + (-a + 3 * e - 3 * t + i) * s); };
const spow = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e);
const naca = x => 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = v => Math.max(0, Math.min(1, v));

// station at fraction e (Catmull-Rom between stations, clamped against overshoot)
export function station(rows, e, linear = false) {
  let t = 0;
  while (t < rows.length - 2 && rows[t + 1].f < e) t++;
  const i = rows[Math.max(0, t - 1)], r = rows[t], n = rows[t + 1], s = rows[Math.min(rows.length - 1, t + 2)];
  const o = clamp01((e - r.f) / Math.max(1e-6, n.f - r.f));
  const l = (c, h) => {
    if (linear) return lerp(r[c] ?? h, n[c] ?? h, o);
    const u = catmull(i[c] ?? h, r[c] ?? h, n[c] ?? h, s[c] ?? h, o);
    const d = Math.min(r[c] ?? h, n[c] ?? h), p = Math.max(r[c] ?? h, n[c] ?? h), f = (p - d) * .25 + .02;
    return Math.max(d - f, Math.min(p + f, u));
  };
  return { f: e, w: Math.max(.005, l('w', 0)), t: Math.max(.003, l('t', 0)), b: Math.max(.003, l('b', 0)),
    y: l('y', 0), x: l('x', 0), n: l('n', 2.2), nb: l('nb', 2.2) };
}
// superellipse cross-section point at angle e
export function ring(st, e, out = new THREE.Vector3()) {
  const c = Math.cos(e), s = Math.sin(e), up = s >= 0, p = 2 / (up ? st.n : st.nb);
  out.x = (st.x ?? 0) + st.w * spow(c, p);
  out.y = (st.y ?? 0) + (up ? st.t : st.b) * spow(s, p);
  return out;
}

// loft along stations (fuselage, intakes, pods). z = zN - f * Lb
function loft(rows, Lb, zN, radial, len, o = {}) {
  const from = o.from ?? rows[0].f, to = o.to ?? rows[rows.length - 1].f;
  const pos = [], idx = [], u = new THREE.Vector3();
  let fs = [];
  if (o.stationsOnly) fs = rows.map(r => r.f).filter(f => f >= from - 1e-9 && f <= to + 1e-9);
  else for (let g = 0; g <= len; g++) { const m = g / len; fs.push(from + (to - from) * (m * m * .35 + m * .65)); }
  const a0 = o.angle0 ?? 0;
  for (let gi = 0; gi < fs.length; gi++) {
    const st = station(rows, fs[gi], o.linear);
    for (let y = 0; y <= radial; y++) {
      ring(st, a0 + y / radial * Math.PI * 2, u);
      let z = zN - fs[gi] * Lb;
      if (o.rake) z += o.rake * ((st.y ?? 0) - u.y) * Math.max(0,1-(fs[gi]-from)/.065);
      pos.push(u.x, u.y, z);
    }
  }
  const p = radial + 1;
  for (let g = 0; g < fs.length - 1; g++) for (let m = 0; m < radial; m++) {
    const y = g * p + m, b = y + 1, x = y + p, A = x + 1;
    idx.push(y, x, b, b, x, A);
  }
  const cap = (g, front) => {
    const st = station(rows, fs[g], o.linear), c = pos.length / 3;
    pos.push(st.x ?? 0, st.y ?? 0, zN - fs[g] * Lb);
    for (let A = 0; A < radial; A++) { const M = g * p + A, w = M + 1; front ? idx.push(c, M, w) : idx.push(c, w, M); }
  };
  if (!o.openNose) cap(0, true);
  if (!o.openTail) cap(fs.length - 1, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// lifting surface definition in model space
function surfDef(s, k, zN, abs = true) {
  const Ei = d => zN - k * d;
  return {
    rootX: s.x0, tipX: s.x1, rootLE: abs ? Ei(s.le0) : s.le0, tipLE: abs ? Ei(s.le1) : s.le1,
    rootC: s.c0 * k, tipC: s.c1 * k, rootY: s.y0 ?? 0, tipY: s.y1 ?? s.y0 ?? 0, tc: s.tc ?? .05, tcTip: s.tcTip, levelTo:s.levelTo??0, heights:s.heights, incidence:s.incidence,
    kinks: (s.kinks || []).map(([f, le, c]) => [f, abs ? Ei(le) : le, c * k]),
    ...(s.round ? { round: s.round, roundBias: s.roundBias } : {}),
  };
}
// optional rounded tip (`round`: share of the span over which the outline curves in, `roundBias`: chord point it
// closes towards, 0 = leading edge, 1 = trailing edge, default .5). Without `round` nothing changes.
function tipRound(a, e, le, c) {
  const r = a.round; if (!r || e <= 1 - r) return [le, c];
  const u = Math.min(1, (e - (1 - r)) / r), q = .12 + .88 * Math.sqrt(Math.max(0, 1 - u * u)), mid = le - c * (a.roundBias ?? .5);
  return [mid + (le - mid) * q, c * q];
}
function surfAt(a, e) {
  const t = [[0, a.rootLE, a.rootC], ...a.kinks, [1, a.tipLE, a.tipC]];
  let i = 0; while (i < t.length - 2 && t[i + 1][0] < e) i++;
  const r = t[i], n = t[i + 1], s = (e - r[0]) / Math.max(1e-6, n[0] - r[0]);
  let y=a.rootY+(a.tipY-a.rootY)*(a.levelTo?Math.max(0,e-a.levelTo)/(1-a.levelTo):e);
  if(a.heights){
    // Independent spanwise bends allow the Heinkel's drooped outer tips.
    let from=0,base=a.rootY;
    for(const [to,h] of [...a.heights,[1,a.tipY]]){
      if(e<=to){y=lerp(base,h,(e-from)/(to-from));break;}
      from=to;base=h;
    }
  }
  let le = r[1] + (n[1] - r[1]) * s, c = r[2] + (n[2] - r[2]) * s;
  if (a.round) [le, c] = tipRound(a, e, le, c);
  return { x:a.rootX+(a.tipX-a.rootX)*e, y,
    le, c,
    tc: a.tc + ((a.tcTip ?? a.tc) - a.tc) * e };
}
function surfPt(a, s, t, side, out = new THREE.Vector3()) {
  const n = surfAt(a, s), th = naca(clamp01(t)) * n.tc * n.c;
  const y=a.incidence?n.y+(.32-t)*n.c*Math.tan(a.incidence*Math.PI/180):n.y;
  return out.set(n.x, y + side * th, n.le - t * n.c);
}
// closed airfoil panel between span s0..s1 and chord t0..t1 (port of the game's da())
function panel(a, s0, s1, t0 = 0, t1 = 1, mirror = false, spanSeg = 8, chordSeg = 12, ribs = null) {
  const pos = [], idx = [], u = new THREE.Vector3(), d = [];
  for (let x = 0; x <= chordSeg; x++) { const A = x / chordSeg; d.push(t0 + (t1 - t0) * (t0 === 0 ? 1 - Math.cos(A * Math.PI / 2) : A)); }
  // Fixed panels meet on the same chord samples, including the pitot station.
  if(ribs&&t0===0){
    const knots=[0,.00045,.0016,.004,.009,.018,.034,.064,.115,.19,.31,.48,.61,.687,
      ...ribs.ends,.82,.94,1].sort((x,y)=>x-y);
    d.length=0;
    for(const t of knots){
      if(t>t1)break;
      if(chordSeg>6&&d.length&&t-d.at(-1)>.018)d.push((t+d.at(-1))*.5);
      d.push(t);
    }
  }
  const p = []; d.forEach(x => p.push([x, 1])); for (let x = d.length - 1; x >= 0; x--) p.push([d[x], -1]);
  const f = p.length, v = mirror ? -1 : 1;
  const g = Array.from({ length: spanSeg + 1 }, (_, A) => s0 + (s1 - s0) * A / spanSeg);
  for (const [x] of a.kinks) if (x > s0 && x < s1 && !g.some(A => Math.abs(A - x) < 1e-5)) g.push(x);
  if (a.round) for (let j = 1; j < 8; j++) { const x = 1 - a.round * (1 - Math.sin(j / 8 * Math.PI / 2)); if (x > s0 && x < s1 && !g.some(A => Math.abs(A - x) < 1e-4)) g.push(x); }
  if(ribs)for(const [u] of ribs.webs)for(const dx of [-.018,0,.018]){
    const x=u+dx/(a.tipX-a.rootX);
    if(x>s0&&x<s1&&!g.some(v=>Math.abs(v-x)<1e-5))g.push(x);
  }
  g.sort((x, A) => x - A); const S = g.length - 1;
  for (const x of g) for (let A = 0; A < f; A++) { const [M, w] = p[A]; surfPt(a, x, a.remap?a.remap(x,M):M, w, u); if(a.remap)u.y*=a.depth; pos.push(u.x * v, u.y, u.z); }
  const tri = (x, A, M) => mirror ? idx.push(x, M, A) : idx.push(x, A, M);
  for (let x = 0; x < S; x++) for (let A = 0; A < f - 1; A++) {
    if(a.remap&&A===d.length-1)continue;
    if (A === d.length - 1 && t1 === 1) continue;
    const M = x * f + A, w = M + 1, E = M + f, T = E + 1; tri(M, E, w); tri(w, E, T);
  }
  if(a.remap){
    const edge=(a,b)=>{
      const start=pos.length/3;
      for(let i=0;i<=S;i++)for(const j of [a,b]){
        const o=3*(i*f+j);pos.push(pos[o],pos[o+1],pos[o+2]);
      }
      for(let i=start;i<start+2*S;i+=2){tri(i,i+2,i+1);tri(i+1,i+2,i+3);}
    };
    if(t1<1||a.web)edge(d.length-1,d.length);
    if(t0>0)edge(f-1,0);
  }else if (t0 > 0) for (let x = 0; x < S; x++) { const A = x * f + (f - 1), M = x * f, w = A + f, E = M + f; tri(A, w, M); tri(M, w, E); }
  const cap = (x, first) => {
    let M = 0, w = 0, E = 0;
    for (let T = 0; T < f; T++) { M += pos[(x * f + T) * 3]; w += pos[(x * f + T) * 3 + 1]; E += pos[(x * f + T) * 3 + 2]; }
    const c = pos.length / 3; pos.push(M / f, w / f, E / f);
    pos.push(...pos.slice(3 * x * f, 3 * (x + 1) * f));
    for (let T = 0; T < f; T++) {
      if ((T === f - 1 && t0 === 0) || (T === d.length - 1 && t1 === 1 && !a.web)) continue;
      const R = c + 1 + T, C = c + 1 + (T + 1) % f; first ? tri(c, R, C) : tri(c, C, R);
    }
  };
  cap(0, true); cap(S, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
// Full-depth hinge recess. Map an auxiliary half-chord to the hinge station
// at every height. Keep the hinge walls off the skin's smoothing group.
function sweptFin014(spec,f,def,m,near,Bf,Bc,Ei){
  const us=spec.sabre, [lo,hi]=f.rud;
  const axis=s=>Ei(us?9.871+.977*s:7.956+1.697*s);
  const pivot=s=>new THREE.Vector3(0,f.y+f.h*s,axis(s));
  const split=s=>{
    const n=surfAt(def,s);
    return Math.max(.26,Math.min(.86,(n.le-axis(s))/n.c));
  };
  const span=near?30:12, res=near?19:10;
  const shell=(bucket,a,b,left,right,colour,depth=1)=>{
    const section={...def,remap:(s,t)=>{
      const c=surfAt(def,s).c,h=split(s);
      const start=left===null?0:h+left/c,end=right===null?1:h+right/c;
      return lerp(start,end,left===null?t*2:(t-.5)*2);
    },depth,web:!!colour};
    const mesh=panel(section,a,b,left===null?0:.5,left===null?.5:1,false,
      Math.max(2,Math.ceil(span*(b-a))),left===null?res:Math.ceil(res/2));
    bucket.add(colour?'dark':'paint',mesh.applyMatrix4(m),colour);
  };
  // Fixed swept skin, rudder and short fixed returns share the same
  // longitudinal cuts. A recessed, narrower spar closes the slot.
  const gap=us?.005:.006;
  for(const [a,b,moving] of [[0,lo,false],[lo,hi,true],[hi,1,false]]){
    shell(Bf,a,b,null,moving?-gap:0);
    shell(moving?Bc:Bf,a,b,moving?gap:0,null);
    if(moving)shell(Bf,a,b,-gap-.002,gap+.002,0x3d464a,.81);
  }
  for(const face of [-1,1]){
    const at=(s,t,off=0)=>{
      const v=surfPt(def,s,t,face).applyMatrix4(m);
      v.x-=face*off;return v;
    };
    const seam=(bucket,from,to,fn,r=.0036,col=0x62696b)=>{
      const count=near?24:10;
      const pts=Array.from({length:count+1},(_,i)=>fn(lerp(from,to,i/count)));
      bucket.add('dark',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),count,r,near?6:4,false),col);
    };
    for(const s of [lo,hi])seam(Bf,split(s),.995,t=>at(s,t),.005,0x42494d);
    // Hinge covers offset along the local chord.
    for(const s of (us?[.179,.519,.843]:[.161,.54,.887])){
      const a=at(s,split(s)-.043/surfAt(def,s).c);
      const b=at(s,split(s)-.004/surfAt(def,s).c);
      Bf.add('metal',cylBetween(a,b,.009,.012,near?10:6),0x81888b);
    }
    if(!near)continue;
    // Leading edge joint and the rounded tip cap.
    seam(Bf,us?.192:.157,us?.868:.953,s=>at(s,us?.164:.15));
    const cap=us?.868:.953;
    seam(Bf,.012,split(cap)-.005,t=>at(cap,t));
    if(!us)seam(Bf,split(cap),.981,t=>at(cap,t));
    if(us){
      seam(Bf,.151,.868,s=>at(s,split(s)-.105/surfAt(def,s).c));
      seam(Bc,.207,.746,s=>at(s,1-.118/surfAt(def,s).c));
      for(const s of [.207,.746]){
        seam(Bc,1-.118/surfAt(def,s).c,.989,t=>at(s,t));
        const a=at(s,.992),b=at(s,1-.161/surfAt(def,s).c,.008);
        Bc.add('metal',cylBetween(a,b,.006,.009),0x666c71);
        Bc.add('metal',new THREE.SphereGeometry(.016,10,6).translate(...b.toArray()),0x5a6268);
      }
    }else{
      seam(Bf,.124,.557,s=>at(s,.41));
      seam(Bf,.144,split(.42)-.012,t=>at(.42,t));
    }
    for(let i=0;i<16;i++){
      const s=lerp(lo+.018,hi-.018,i/15);
      const pt=at(s,split(s)-.029/surfAt(def,s).c);
      Bf.add('metal',new THREE.SphereGeometry(.005,6,4).translate(...pt.toArray()),0x747b80);
    }
  }
  return [pivot(lo).toArray(),pivot(hi).toArray()];
}

function lathe(prof, seg) { // prof: [[d, r]] d = distance aft; axis along -Z from origin
  const pts = prof.slice().reverse().map(([d, r]) => new THREE.Vector2(Math.max(5e-4, r), -d));
  const g = new THREE.LatheGeometry(pts, seg); g.rotateX(Math.PI / 2); return g;
}
function cylBetween(a, b, r1, r2 = r1, seg = 8) {
  const dir = b.clone().sub(a), L = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, L, seg, 1, false);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate(a.x, a.y, a.z); return g;
}
const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };

// ---------------------------------------------------------------- materials (shared)
const MATS = {};
export function materials() {
  if (!MATS.paint) {
    MATS.paint = new THREE.MeshStandardMaterial({ name: 'jet:paint', vertexColors: true, roughness: .62, metalness: .18 });
    MATS.metal = new THREE.MeshStandardMaterial({ name: 'jet:metal', vertexColors: true, roughness: .34, metalness: .8 });
    MATS.dark = new THREE.MeshStandardMaterial({ name: 'jet:dark', vertexColors: true, roughness: .78, metalness: .1 });
    MATS.glass = new THREE.MeshStandardMaterial({ name: 'jet:glass', vertexColors: true, roughness: .08, metalness: .3 });
    MATS.tire = new THREE.MeshStandardMaterial({ name: 'jet:tire', vertexColors: true, roughness: .95, metalness: 0 });
    MATS.light = new THREE.MeshBasicMaterial({ name: 'jet:light', vertexColors: true });
  }
  return MATS;
}
const DEFAULT_COL = { metal: 0x8d9298, dark: 0x1f2328, glass: 0x22384a, tire: 0x1b1b1b, light: 0xffffff, hot: 0x5a3a28 };

// ---------------------------------------------------------------- livery
function hash3(x, y, z) { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const s = t => t * t * (3 - 2 * t), u = s(xf), v = s(yf), w = s(zf);
  const c = (a, b, d) => hash3(xi + a, yi + b, zi + d);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const col = h => new THREE.Color(h);
function makeLivery(spec) {
  const L = spec.livery || {}, top = col(L.top ?? 0x8a949b), belly = col(L.belly ?? L.top ?? 0xb0b8bd);
  const camo = (L.camo || []).map(col), sc = L.scale ?? 3.2, tmp = new THREE.Color();
  const pattern = p => {
    if (!camo.length) return top;
    if (L.pattern === 'splinter') {
      const a = Math.floor(p.x * .9 + p.z * .35 + .5 * p.y), b = Math.floor(p.z * .42 - p.x * .55), c = Math.floor((p.x + p.z) * .3 + p.y * .6);
      const h = hash3(a, b, c); return h < .25 ? top : camo[Math.floor(h * 4 - 1) % camo.length] ?? top;
    }
    const n = vnoise(p.x / sc + 11.3, p.y / sc * 1.4, p.z / sc) * .65 + vnoise(p.x / sc * 2.3, p.y / sc * 2.3, p.z / sc * 2.3 + 5) * .35;
    const bands = camo.length + 1, i = Math.min(bands - 1, Math.floor(n * bands * 1.08 - .04 * bands));
    return i <= 0 ? top : camo[i - 1];
  };
  return (p, n, isBody, distFromNose) => {
    const base = pattern(p);
    if (isBody && L.radome !== undefined && distFromNose < (L.radomeTo ?? .06) * spec.L) return tmp.set(L.radome);
    if (L.wrap) return tmp.copy(base);
    const w = THREE.MathUtils.smoothstep(n.y, -.35, .12);
    return tmp.copy(belly).lerp(base, w);
  };
}
function paintColors(geo, liv, zN, k, isBody) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i);
    const cc = liv(v, m, isBody, (zN - v.z) / k);
    c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}
function solidColor(geo, hex) {
  const n = geo.attributes.position.count, c = new Float32Array(n * 3), cc = col(hex);
  for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}

// ---------------------------------------------------------------- merge buckets
class Bucket {
  constructor(ctx) { this.ctx = ctx; this.map = new Map(); }
  // mat: 'paint' | 'metal' | 'dark' | 'glass' | 'tire' | 'light'; colour: hex or undefined (paint -> livery)
  add(mat, geo, color, isBody = false) {
    if (this.ctx.facet) geo = flat(geo);
    geo.deleteAttribute('uv'); geo.deleteAttribute('uv1');
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (mat === 'paint' && color === undefined) paintColors(geo, this.ctx.liv, this.ctx.zN, this.ctx.k, isBody);
    else solidColor(geo, color ?? DEFAULT_COL[mat] ?? 0xffffff);
    if (mat === 'hot') mat = 'dark';
    if (!this.map.has(mat)) this.map.set(mat, []);
    this.map.get(mat).push(geo); return geo;
  }
  build(group) {
    const M = materials();
    for (const [mat, list] of this.map) {
      const anyNon = list.some(g => !g.index);
      const ready = list.map(g => {
        const h = anyNon && g.index ? g.toNonIndexed() : g;
        for (const key of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(key)) h.deleteAttribute(key);
        return h;
      });
      const merged = mergeGeometries(ready, false);
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, M[mat]);
      mesh.name = mat; mesh.castShadow = true; mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.map.clear(); return group;
  }
}

// fit scale (port of the game's Sq): shrink chord-wise distances so parts stay within L
function fitScale(s) {
  let e = 1; const t = (i, r = 0) => { if (i > 1e-6) e = Math.min(e, (s.L - r) / i); };
  for (const i of s.noz || []) if (i.kind === 'round') t(i.zf, .62 * i.len);
  for (const i of [...(s.wings || []).filter(r => !r.swing), s.lex, s.stab, s.canard]) i && t(Math.max(i.le0 + i.c0, i.le1 + i.c1));
  for (const i of [...(s.fins || []), s.ventral]) i && t(Math.max(i.le0 + i.c0, i.le1 + i.c1));
  return e;
}

// ---------------------------------------------------------------- insignia
function star(r, inner = .382) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * inner : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  return new THREE.ShapeGeometry(sh);
}
const disc = (r, seg = 24, a0 = 0, a1 = Math.PI * 2) => new THREE.CircleGeometry(r, seg, a0, a1 - a0);
const rect = (w, h, x = 0, y = 0) => new THREE.PlaneGeometry(w, h).translate(x, y, 0);
function insigniaParts(kind, lowVis, tone = [.42, .26]) {
  // each part: [geometry in unit size (radius 1), colour]; later parts drawn on top
  const P = [];
  if (kind === 'rus') { P.push([star(1), 0xc8102e], [star(.86), 0xffffff], [star(.72), 0xc8102e]); }
  else if (kind === 'usa') {
    P.push([rect(2.3, .52), 0x1f3a73], [disc(.62), 0x1f3a73], [rect(2.1, .38), 0xffffff], [rect(2.1, .14), 0xc8102e], [disc(.55), 0x1f3a73], [star(.55), 0xffffff]);
  } else if (kind === 'gbr') { P.push([disc(1), 0x2a3d6e], [disc(.42), 0xb31b2b]); }
  else if (kind === 'swe') {
    P.push([disc(1), 0x2a5caa]);
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 3; P.push([disc(.22, 12).translate(Math.cos(a) * .42, Math.sin(a) * .42, 0), 0xf2c230]); }
  } else if (kind === 'kor') {
    P.push([disc(1), 0xffffff], [disc(.62, 20, 0, Math.PI), 0xc8102e], [disc(.62, 20, Math.PI, Math.PI * 2), 0x1f3a8a],
      [disc(.31, 12, Math.PI, Math.PI * 2).translate(.31, 0, 0), 0xc8102e], [disc(.31, 12, 0, Math.PI).translate(-.31, 0, 0), 0x1f3a8a]);
  }
  if (lowVis) {
    let i = 0;
    for (const p of P) { const c = col(p[1]); const l = c.r * .3 + c.g * .59 + c.b * .11; p[1] = new THREE.Color().setScalar(l > .5 ? tone[0] : tone[1]).getHex(); i++; }
  }
  return P;
}
function placeDecal(bucket, parts, size, basis, origin, lift) {
  parts.forEach(([g0, hex], i) => {
    const g = g0.clone(); g.scale(size, size, 1); g.translate(0, 0, lift + i * .003);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(basis[0], basis[1], basis[2]).setPosition(origin));
    bucket.add('paint', g, hex);
  });
}

// ---------------------------------------------------------------- landing-gear detail (near LOD)
// Oleo leg: painted outer cylinder, chromed piston with its gland nut, torque links, a drag brace back to the bay
// and (main legs) a side brace with a folding knee; wheels get hub bolts and, on main legs, a brake housing.
function legParts(B, top, axle, r, x, isNose, tandem) {
  const V = (a, b, t) => a.clone().lerp(b, t), up = top.clone().sub(axle).normalize();
  const R = .05 + r * .11, mid = V(top, axle, .55), low = V(top, axle, .97);
  B.add('metal', cylBetween(top, mid, R * 1.08, R, 10), 0xb9bdc0);
  B.add('metal', cylBetween(mid, low, R * .68, R * .68, 10), 0xe4e7ea);
  B.add('metal', cylBetween(mid.clone().addScaledVector(up, -.02), mid.clone().addScaledVector(up, .02), R * 1.3, R * 1.3, 12), 0xa8adb2);
  // torque links (scissor) on the front of the leg
  const f = new THREE.Vector3(0, 0, isNose ? 1 : -1), a0 = V(top, axle, .62).addScaledVector(f, R), a2 = V(top, axle, .93).addScaledVector(f, R);
  const a1 = V(a0, a2, .5).addScaledVector(f, .14);
  B.add('metal', cylBetween(a0, a1, .02, .02, 5), 0xb9bdc0); B.add('metal', cylBetween(a1, a2, .02, .02, 5), 0xb9bdc0);
  // drag brace from the leg back (or forward) to the airframe
  const b0 = V(top, axle, .42), b1 = top.clone().add(new THREE.Vector3(0, -.03, isNose ? -.65 : .7));
  B.add('metal', cylBetween(b0, b1, .03, .03, 6), 0xb0b5b9);
  if (!isNose && Math.abs(x) > .01) {
    const inb = -Math.sign(x), s0 = V(top, axle, .38), knee = top.clone().add(new THREE.Vector3(inb * .3, -(top.y - axle.y) * .22, -.04)), s1 = top.clone().add(new THREE.Vector3(inb * .5, -.03, -.06));
    B.add('metal', cylBetween(s0, knee, .022, .022, 6), 0xb0b5b9); B.add('metal', cylBetween(knee, s1, .022, .022, 6), 0xb0b5b9);
    B.add('dark', new THREE.SphereGeometry(.032, 6, 4).translate(knee.x, knee.y, knee.z));
  }
  if (isNose) {
    const c = V(top, axle, .25);
    B.add('metal', cylBetween(c.clone().addScaledVector(up, -.045), c.clone().addScaledVector(up, .045), R * 1.7, R * 1.7, 12), 0xa8adb2);
    B.add('light', new THREE.SphereGeometry(.055, 8, 6).translate(c.x, c.y - .12, c.z + .1), 0xfff2c0);
  }
  if (tandem) B.add('metal', new THREE.BoxGeometry(R * 2.4, .1, R * 2.4).translate(axle.x, axle.y, axle.z), 0xa8adb2);
}
function wheelParts(B, wp, r, w, x, isNose) {
  const out = Math.sign(wp.x - x) || Math.sign(x) || 1, fx = wp.x + out * w * .53;
  for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2; B.add('dark', new THREE.CylinderGeometry(.015, .015, .03, 6).rotateZ(Math.PI / 2).translate(fx, wp.y + Math.cos(t) * r * .3, wp.z + Math.sin(t) * r * .3)); }
  B.add('metal', new THREE.CylinderGeometry(r * .16, r * .2, .06, 12).rotateZ(Math.PI / 2).translate(fx + out * .02, wp.y, wp.z), 0x9aa0a5);
  if (!isNose) B.add('dark', new THREE.CylinderGeometry(r * .5, r * .5, .07, 14).rotateZ(Math.PI / 2).translate(wp.x - out * w * .55, wp.y, wp.z));
}

// Piecewise canopy heights, with a straight armoured front pane where required.
function interpolateHood(profile,u){
 const i=profile.findIndex(([x])=>x>=u);
 if(i<=0)return i===0?profile[0][1]:profile.at(-1)[1];
 const [a,b]=profile[i-1], [c,d]=profile[i];
 return lerp(b,d,(u-a)/(c-a));
}
// ---------------------------------------------------------------- main builder
export function buildJet(spec, opts = {}) {
  const root = new THREE.Group(); root.name = spec.id;
  const k = fitScale(spec), zN = spec.L / 2, Lb = spec.L * k, Ei = d => zN - k * d;
  const ctxBase = { k, zN, liv: makeLivery(spec), facet: !!spec.facet };
  const parts = { surfaces: { rud: [] }, gear: null, canopy: null };
  const lods = { near: { fus: [32, 60], tube: [22, 18], wing: [10, 14], tail: [6, 12], can: [18, 16], whl: 18, noz: 22, ext: 14, decals: true },
    far: { fus: [12, 14], tube: [10, 6], wing: [2, 4], tail: [1, 4], can: [6, 4], whl: 8, noz: 8, ext: 6, decals: false } };
  if (spec.facet) { lods.near.fus = [8, 0]; lods.far.fus = [8, 0]; lods.near.wing = [4, 2]; lods.near.tail = [3, 2]; lods.far.wing = [2, 2]; lods.far.tail = [1, 2]; lods.near.can = [5, 4]; lods.far.can = [5, 4]; }
  // Match the rolled intake perimeter point for point.
  if(spec.mig15||spec.sabre){lods.near.fus=[48,72];lods.far.fus=[24,25];lods.far.wing=[4,8]}
  const swingAngle = opts.sweep ?? 0; // radians beyond spread position for swing wings

  for (const lodName of ['near', 'far']) {
    const q = lods[lodName], grp = new THREE.Group(); grp.name = lodName;
    grp.userData.role = lodName === 'near' ? 'lod' : 'lodfar'; if (lodName === 'far') grp.visible = !!opts.showFar;
    root.add(grp);
    const ctx = { ...ctxBase, facet: ctxBase.facet };
    const B = new Bucket(ctx);
    const near = lodName === 'near';

    // fuselage
    const tools = { ring, loft, station, tubeRows, lathe, cylBetween, Ei, k, Lb, zN, disc, surfPt, surfAt, near };
    sculpt(spec,B,tools);
    if(near&&(spec.series20||spec.series21||spec.series22||spec.series24||spec.series25)&&spec.id!=='f106a')belly(spec,B,tools);
    const fo = spec.facet ? { stationsOnly: true, linear: true, angle0: 0 }
      : ['he162a2','e2839','e2839late'].includes(spec.id)&&!near ? { stationsOnly:true } : {};
    // body panels by type: US history (E6), Cold War (E9); the others keep the plain loft, which E8 may re-coat below
    let shell;
    if (!historyBody(spec, B, tools, fo) && !addColdWarBody(spec, grp, tools, materials().paint, g => paintColors(g, ctx.liv, zN, k, true)))
      shell = B.add('paint', loft(spec.body, Lb, zN, q.fus[0], q.fus[1], { ...fo, openNose: !!spec.noseIntake, openTail: !!spec.openTail }), undefined, true);
    if(spec.id==='f106a')bay12(grp,B,tools);
    if(spec.id==='canberrab2')canberra12(grp,B,tools);
    if (spec.noseIntake && !spec.noseIntake.duct) {
      const ni = spec.noseIntake, st0 = station(spec.body, 0);
      B.add('dark', disc(st0.w * .97, q.noz).translate(0, st0.y, 0).translate(0, 0, zN - .35));
      B.add(ni.mat ?? 'paint', lathe(ni.cone.map(([d, r]) => [d, r]), q.noz).translate(0, st0.y, zN + ni.ahead), ni.color);
    }
    // intakes and pods (mirrored when x > 0)
    for (const it of spec.intakes || []) {
      const rows = tubeRows(it.rows), sides = rows[0].x > .01 ? [1, -1] : [0];
      for (const sd of sides) {
        const r = rows.map(w => ({ ...w, x: sd ? w.x * sd : 0 }));
        B.add('paint', loft(r, Lb, zN, q.tube[0], q.tube[1], { openNose: true, openTail: true, rake: it.rake ?? 0 }));
        throat(spec,B,r[0],it.rake||0,q.tube[0],tools);
      }
    }
    for (const pod of spec.pods || []) {
      const rows = tubeRows(pod.rows ?? pod), sides = rows[0].x > .01 ? [1, -1] : [0];
      for (const sd of sides) B.add('paint', loft(rows.map(w => ({ ...w, x: sd ? w.x * sd : 0 })), Lb, zN, q.tube[0], q.tube[1], {}));
    }

    // lifting surfaces with control surfaces
    const addSurface = (s, kind, sideList = [1, -1]) => {
      const surfs = [];
      for (const a of s.ail ? [s.ail] : []) surfs.push({ kind: 'ail', s0: a[0], s1: a[1], cf: a[2] });
      for (const a of s.flap ? [s.flap] : []) surfs.push({ kind: 'flap', s0: a[0], s1: a[1], cf: a[2] });
      for (const a of s.elevon || []) surfs.push({ kind: 'elevon', s0: a[0], s1: a[1], cf: a[2] });
      surfs.sort((x, y) => x.s0 - y.s0);
      let def, pivotOf = null;
      if (s.swing) { // geometry relative to pivot, like the game: custom chordwise hinge, default 45%
        def = { rootX: 0, tipX: s.x1, rootLE: s.c0 * (s.swing.hinge ?? .45) * k, tipLE: (s.c0 * (s.swing.hinge ?? .45) - s.le1) * k, rootC: s.c0 * k, tipC: s.c1 * k,
          rootY: 0, tipY: s.y1 ?? 0, tc: s.tc ?? .06, kinks: [] };
        pivotOf = sd => new THREE.Vector3(sd * s.swing.px, s.y0 ?? .12, Ei(s.swing.pz));
      } else def = surfDef(s, k, zN);
      for (const sd of sideList) {
        const mir = sd < 0, tgt = new THREE.Group();
        let host = grp;
        if (s.swing) {
          const pv = new THREE.Group(); pv.position.copy(pivotOf(sd)); const sw = new THREE.Group();
          sw.userData.role = 'swing:' + sd; sw.userData.min = s.swing.min; sw.userData.max = s.swing.max; sw.rotation.y = sd * swingAngle;
          pv.add(sw); grp.add(pv); host = sw;
        }
        host.add(tgt);
        const Bw = new Bucket(ctx);
        const placeGeo = g => { if (s.swing) { // colour in world space first, then move to pivot frame
            const off = pivotOf(sd); g.translate(off.x, off.y, off.z); return g; } return g; };
        const fin = (g, b) => { if (s.swing) { const off = pivotOf(sd); for (const [m, list] of b.map) for (const gg of list) gg.translate(-off.x, -off.y, -off.z); } return g; };
        // Split the wing at the true slat boundaries. The slot has a
        // recessed back wall and the leading-edge shell has its own caps.
        const ribs=kind==='wing'&&spec.recess&&s.fences?.length
          ?{webs:s.fences,ends:[...new Set(surfs.map(b=>b.cf-.003))]}:null;
        const fixedPanel=(a,b,end)=>{
          const cuts=[a,...(s.slat?s.slat.slice(0,2).filter(u=>u>a&&u<b):[]),b];
          for(let i=1;i<cuts.length;i++){
            const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)*.5;
            const count=Math.max(1,Math.round(q.wing[0]*(hi-lo)));
            const t=s.slat&&mid>s.slat[0]&&mid<s.slat[1]?s.slat[2]:0;
            Bw.add('paint',placeGeo(panel(def,lo,hi,t,end,mir,count,q.wing[1],ribs)));
          }
        };
        if(s.slat){
          const [lo,hi,t]=s.slat;
          const slat=panel(def,lo+.0006,hi-.0006,0,t-.005,mir,near?21:6,near?9:4);
          Bw.add('metal',placeGeo(slat),0xb6bfc1);
          const strip=panel(def,lo,hi,t-.009,t+.003,mir,near?21:6,2);
          const pos=strip.getAttribute('position');
          for(let i=0;i<pos.count;i++){
            const base=surfAt(def,(Math.abs(pos.getX(i))-def.rootX)/(def.tipX-def.rootX)).y;
            pos.setY(i,base+.84*(pos.getY(i)-base));
          }
          strip.computeVertexNormals();Bw.add('dark',placeGeo(strip),0x515a61);
        }
        let v = 0;
        for (const b of surfs) {
          if (b.s0 > v) fixedPanel(v,b.s0,1);
          fixedPanel(b.s0,b.s1,b.cf-.003);
          const cs = new THREE.Group(); cs.userData.role = `cs:${b.kind}:${sd}`;
          const ha = surfPt(def, b.s0, b.cf, 0), hb = surfPt(def, b.s1, b.cf, 0);
          ha.x *= sd; hb.x *= sd; cs.userData.hinge = [ha.toArray(), hb.toArray()];
          const Bc = new Bucket(ctx);
          Bc.add('paint', placeGeo(panel(def, b.s0 + .001, b.s1 - .001, b.cf, 1, mir, Math.max(1, Math.round(q.wing[0] * (b.s1 - b.s0) * .6)), Math.max(2, q.wing[1] >> 2))));
          fin(null, Bc); Bc.build(cs); tgt.add(cs);
          if (b.kind === 'ail' || b.kind === 'elevon') parts.surfaces[sd < 0 ? 'ailL' : 'ailR'] ??= cs;
          v = b.s1;
        }
        if (v < 1) fixedPanel(v,1,1);
        if (s.swing && near) Bw.add('dark', new THREE.CylinderGeometry(.22, .22, .2, 14).translate(pivotOf(sd).x, pivotOf(sd).y, pivotOf(sd).z));
        // insignia on the upper surface of the main wing
        if(kind==='wing'&&near&&(spec.series20||spec.series21||spec.series22||spec.series24||spec.series25))seams(spec.id,s.swing?{add:(m,g,c)=>Bw.add(m,placeGeo(g),c)}:Bw,def,sd,tools);
        if(kind==='wing'&&(near||s.fences||spec.recess))wingDetail(spec,Bw,def,sd,tools,placeGeo);
        if (kind === 'wing' && q.decals && spec.insignia && !s.noDecal) {
          const ds = s.decalAt ?? .7, n = surfAt(def, ds), size = Math.min(.62, Math.max(.22, n.c * .3));
          const o = surfPt(def, ds, .45, 1); o.x *= sd;
          // Map every insignia vertex to the local airfoil. A horizontal plane floats above anhedral wings.
          const span=def.tipX-def.rootX;
          const radius=Math.min(size,.22*n.c,(1-ds)*span*.77);
          insigniaParts(spec.insignia,spec.lowVis,spec.insigniaTone).forEach(([g,col],j)=>{
            const pos=g.attributes.position;
            for(let a=0;a<pos.count;a++){
              const u=ds-sd*pos.getX(a)*radius/span, r=surfAt(def,u);
              const v=(r.le-o.z-pos.getY(a)*radius)/r.c;
              const pt=surfPt(def,u,v,1);
              pos.setXYZ(a,sd*pt.x,pt.y+.009+j*.0022,pt.z);
            }
            g.computeVertexNormals();Bw.add('paint',placeGeo(g),col);
          });
        }
        fin(null, Bw); Bw.build(tgt);
      }
      return def;
    };
    for (const w of spec.wings || []) addSurface(w, 'wing');
    if (spec.lex) addSurface(spec.lex, 'lex');
    for (const [key, kind] of [['stab', 'stab'], ['canard', 'canard']]) {
      const s = spec[key]; if (!s) continue;
      if (s.ail || s.flap || s.elevon) { addSurface(s, kind); continue; }
      const def = surfDef(s, k, zN);
      for (const sd of [1, -1]) {
        const cs = new THREE.Group(); cs.userData.role = `cs:${kind}:${sd}`;
        const pv = surfPt(def, 0, s.pivot ?? .42, 0); pv.x *= sd; cs.userData.pivot = pv.toArray();
        const Bs = new Bucket(ctx); Bs.add('paint', panel(def, 0, 1, 0, 1, sd < 0, q.tail[0], q.tail[1]));
        if(spec.id==='e2839late'&&kind==='stab'){
          // Solid trim tabs follow the angled trailing edge, overlapping the skin at the hinge.
          const vertices=[],faces=[];
          for(const u of [.442,.649,.723]){
            const edge=surfPt(def,u,1,0);
            for(const [d,h] of [[-.039,-.005],[.046,-.011],[.046,.001],[-.039,.006]]){
              vertices.push(sd*edge.x,edge.y+h,edge.z-d);
            }
          }
          for(let k=0;k<8;k++){
            const b=(k&4)+((k+1)%4);faces.push(k,b,k+4,b,b+4,k+4);
          }
          faces.push(0,2,1,0,3,2,8,9,10,8,10,11);
          if(sd<0)faces.reverse();
          const tab=new THREE.BufferGeometry();
          tab.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
          tab.setIndex(faces);tab.computeVertexNormals();Bs.add('paint',tab);
        }
        if(near && kind==='stab' && ['mig15bis','mig15uti','mig17f','f86d','rf86f40','f86f30','f86f40','me262a','a10','he162a2','e2839','e2839late'].includes(spec.id)){
          const joint=(a,b,c,d)=>{
            const pts=Array.from({length:19},(_,i)=>{
              const p=surfPt(def,lerp(a,c,i/18),lerp(b,d,i/18),1);
              p.x*=sd;p.y+=.002;return p;
            });
            Bs.add('dark',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),18,.006,4,false),0x555c61);
          };
          if(spec.id==='e2839late'){
            joint(.442,.891,.723,.891); joint(.442,.891,.442,1); joint(.723,.891,.723,1);
            joint(.819,.09,.819,.965);
          }
          joint(.091,.69,.889,.726); joint(.892,.095,.892,.945); joint(.328,.123,.328,.703);
        }
        if(spec.sabre&&kind==='stab'){
          // Turn the inboard skin over the round tailpipe within its fairing.
          const n=spec.noz[0],radius=spec.dog?.397:.338;
          for(const list of Bs.map.values())for(const g of list){
            const p=g.attributes.position;
            let moved=false;
            for(let i=0;i<p.count;i++){
              const x=Math.abs(p.getX(i)),y=p.getY(i);
              if(x>=radius)continue;
              const r=n.y+Math.sqrt(radius*radius-x*x);
              if(y<r){p.setY(i,r+(y-r)*.09);moved=true;}
            }
            if(moved)g.computeVertexNormals();
          }
        }
        Bs.build(cs); grp.add(cs);
        if (kind === 'stab' || !spec.stab) parts.surfaces[sd < 0 ? 'stabL' : 'stabR'] ??= cs;
      }
    }
    // fins (vertical / canted, optional ventral)
    const finList = (spec.fins || []).map(f => ({ f, ventral: false }));
    if (spec.ventral) finList.push({ f: spec.ventral, ventral: true });
    for (const { f, ventral } of finList) {
      // optional: `kinks` [[span share, LE, chord], ...] for a cranked fin outline, `round` / `roundBias` for a rounded top
      const def = { rootX: 0, tipX: f.h, rootLE: Ei(f.le0), tipLE: Ei(f.le1), rootC: f.c0 * k, tipC: f.c1 * k, rootY: 0, tipY: 0, tc: f.tc ?? .05,
        kinks: (f.kinks || []).map(([fr, le, c]) => [fr, Ei(le), c * k]), ...(f.round ? { round: f.round, roundBias: f.roundBias } : {}) };
      for (const sd of f.x > .01 ? [1, -1] : [0]) {
        const m = new THREE.Matrix4().makeRotationZ((ventral ? -Math.PI / 2 : Math.PI / 2) + (sd ? -sd * (f.cant ?? 0) * (ventral ? -1 : 1) : 0)).setPosition(sd * f.x, f.y, 0);
        const fg = new THREE.Group(); grp.add(fg);
        const Bf = new Bucket(ctx);
        const P = g => g.applyMatrix4(m);
        if (f.allMoving) {
          const cs = new THREE.Group(); cs.userData.role = `cs:fin:${sd || 1}`;
          // Match the native all-moving fin's local artwork pivot.
          const base = surfPt(def, 0, .42, 0);
          cs.userData.hinge = [base.clone().applyMatrix4(m).toArray(),
            base.add(new THREE.Vector3(1, 0, 0)).applyMatrix4(m).toArray()];
          const Bc = new Bucket(ctx); Bc.add('paint', P(panel(def, 0, 1, 0, 1, false, q.tail[0] + 2, q.tail[1]))); Bc.build(cs); fg.add(cs); parts.surfaces.rud.push(cs);
        } else if (f.sweptHinge) {
          const cs=new THREE.Group(),Bc=new Bucket(ctx);
          cs.userData.role='cs:rud:1';
          cs.userData.hinge=sweptFin014(spec,f,def,m,near,Bf,Bc,Ei);
          Bc.build(cs);fg.add(cs);parts.surfaces.rud.push(cs);
        } else if (f.rud) {
          const [p0, p1, cf] = f.rud;
          if (p0 > 0) Bf.add('paint', P(panel(def, 0, p0, 0, 1, false, 2, q.tail[1])));
          Bf.add('paint', P(panel(def, p0, p1, 0, cf - .015, false, q.tail[0], q.tail[1])));
          if (p1 < 1) Bf.add('paint', P(panel(def, p1, 1, 0, 1, false, 3, q.tail[1])));
          const cs = new THREE.Group(); cs.userData.role = `cs:rud:${sd || 1}`;
          const ha = surfPt(def, p0, cf, 0).applyMatrix4(m), hb = surfPt(def, p1, cf, 0).applyMatrix4(m); cs.userData.hinge = [ha.toArray(), hb.toArray()];
          const Bc = new Bucket(ctx); Bc.add('paint', P(panel(def, p0 + .004, p1 - .004, cf, 1, false, Math.max(1, q.tail[0] - 2), Math.max(2, q.tail[1] >> 2)))); Bc.build(cs); fg.add(cs); parts.surfaces.rud.push(cs);
        } else Bf.add('paint', P(panel(def, 0, 1, 0, 1, false, q.tail[0], q.tail[1])));
        if(spec.id==='he162a2'&&near){
          for(const face of [-1,1]){
            const trim=(a,b,d,e)=>{
              const pts=Array.from({length:19},(_,i)=>{
                const v=surfPt(def,lerp(a,d,i/18),lerp(b,e,i/18),face);
                v.y+=.001*face;return v.applyMatrix4(m);
              });
              Bf.add('dark',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),18,.004,4,false),0x454839);
            };
            trim(.112,.177,.839,.182);trim(.164,.179,.164,.662);trim(.728,.18,.728,.665);
          }
        }
        if (!ventral && near && !['f104c','f86f30','f86f40','rf86f40','mig15bis','mig15uti','mig17f','f86d','he162a2','f117','e2839','e2839late'].includes(spec.id)) { const tp = surfPt(def, 1, .96, 0).applyMatrix4(m); Bf.add('light', new THREE.SphereGeometry(.05, 6, 4).translate(tp.x, tp.y, tp.z), 0xffffff); }
        if (!ventral && q.decals && spec.insignia && spec.finDecal !== false) {
          const ds = f.decalAt ?? .5, n = surfAt(def, ds), size = Math.min(.5, Math.max(.2, n.c * .22));
          for (const face of [1, -1]) {
            const o = surfPt(def, ds, .5, face).applyMatrix4(m);
            const nrm = new THREE.Vector3(0, face, 0).transformDirection(m), fwd = new THREE.Vector3(0, 0, 1), upv = new THREE.Vector3().crossVectors(nrm, fwd).negate();
            placeDecal(Bf, insigniaParts(spec.insignia, spec.lowVis, spec.insigniaTone), size, [fwd.clone().multiplyScalar(face * (sd || 1) < 0 ? -1 : 1).multiplyScalar(-1).negate(), upv.multiplyScalar(1), nrm], o, .01);
          }
        }
        // Raise only the hidden foot of each fin. Keep the rudder bearing
        // and all stations above it at their previous heights.
        if(!ventral && spec.mig15){
          const stop=f.y+f.h*f.rud[0],base=spec.fresco?.690:.601;
          for(const list of Bf.map.values())for(const g of list){
            const p=g.attributes.position;
            let moved=false;
            for(let i=0;i<p.count;i++)if(p.getY(i)<stop-.00001){
              p.setY(i,lerp(base,stop,(p.getY(i)-f.y)/(stop-f.y)));moved=true;
            }
            if(moved)g.computeVertexNormals();
          }
        }
        Bf.build(fg);
      }
    }

    // nozzles
    const nozG = new THREE.Group(); nozG.name = 'noz'; grp.add(nozG);
    const Bn = new Bucket({ ...ctx, facet: false });
    for (const nz of spec.noz || []) {
      for (const sd of nz.x > .01 ? [1, -1] : [0]) {
        const x = sd * nz.x, y = nz.y, z0 = Ei(nz.zf - .38 * nz.len), L = nz.len * k;
        // The Nighthawk's outlet is integral to the aft skin in sculpt().
        if(spec.id==='f117' && nz.kind==='slot')continue;
        if(spec.sabre||spec.mig15){
          tailpipe015(spec,Bn,tools);
          continue;
        }
        if (nz.kind === 'slot') { // F-117 style flattened slot
          const rows = tubeRows([[0, x, y, nz.r, nz.h, nz.h, 8], [1, x, y, nz.r * 1.02, nz.h * .7, nz.h * .7, 8]]);
          Bn.add('paint', loft(rows, L, z0, q.noz, 1, { openNose: true, openTail: true }));
          Bn.add('dark', new THREE.BoxGeometry(nz.r * 1.95, nz.h * 1.2, .05).translate(x, y, z0 - L * .6));
          continue;
        }
        const g = new THREE.Group(); nozG.add(g); g.position.set(x, y, z0);
        if (nz.kind === 'swivel') g.rotation.x = -(nz.angle ?? 0);
        const Bs = new Bucket({ ...ctx, facet: false });
        const r = nz.r, sc = [], radial=nz.segments?nz.segments[near?0:1]:q.noz;
        for (let i = 0; i <= 6; i++) { const t = i / 6; sc.push([t * L, r * lerp(1, nz.exit ?? .86, t)]); }
        Bs.add(nz.mat ?? 'metal', lathe(sc, radial), nz.color ?? (nz.kind === 'swivel' ? 0x4c5156 : 0x7d8288));
        Bs.add('dark', lathe([[L, r * (nz.exit ?? .86) * .93], [L * .02, r * .84]], radial));
        Bs.add('dark', disc(r * .848, radial).rotateY(Math.PI).translate(0, 0, -L * .624), 0x141619);
        rim(nz,Bs,L,tools);
        Bs.build(g);
      }
    }
    Bn.build(nozG);

    // canopy
    if (spec.canopy) {
      const c = spec.canopy, cg = new THREE.Group(); cg.name = 'canopy'; grp.add(cg); if (near) parts.canopy = cg;
      const Bc = new Bucket({ ...ctx, facet: !!(spec.facet || c.facet) });
      if(spec.sabre||spec.mig15) sweptGlazing(Bc,spec,near,Ei);
      else {
      const z0 = Ei(c.zf0), z1 = Ei(c.zf1), [nU, nR] = q.can, a = c.peak ?? .32, pos = [], idx = [];
      const prof = u => c.outline ? interpolateHood(c.outline,u) : u < a ? Math.sin(Math.PI / 2 * u / a) : Math.pow(Math.max(0, Math.cos(Math.PI / 2 * (u - a) / (1 - a))), c.tail ?? .55);
      const sample = (u, th, sc = 1) => {
        const z = lerp(z0, z1, u), st = station(spec.body, (zN - z) / Lb), base = st.y + st.t * (c.base ?? .78), p = Math.max(0, prof(u));
        const hw = Math.min(c.w * (.62 + .38 * p), st.w * .74) * sc, h = c.h * p * sc + (sc - 1) * .02;
        const cth = Math.cos(th), sth = Math.sin(th);
        return new THREE.Vector3(hw * spow(cth, c.square ?? 1), base + (h + .03) * spow(sth, c.square ?? 1) - .03, z);
      };
      for (let i = 0; i <= nU; i++) for (let j = 0; j <= nR; j++) { const v = sample(i / nU, Math.PI * j / nR); pos.push(v.x, v.y, v.z); }
      for (let i = 0; i < nU; i++) for (let j = 0; j < nR; j++) { const A = i * (nR + 1) + j, Bq = A + 1, C = A + nR + 1, D = C + 1; idx.push(A, Bq, C, Bq, D, C); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      Bc.add('glass', gg, spec.livery?.glass ?? DEFAULT_COL.glass);
      if (near || c.facet) {
        const frameCol = c.frameColor ?? spec.livery?.frame;
        const bows = c.frameless ? (c.bows || []).slice(-1) : (c.bows || []);
        for (const u of [c.windscreen ?? (c.frameless ? null : a * .9), ...bows]) {
          if (u == null) continue;
          for (let j = 0; j < 10; j++) Bc.add(frameCol ? 'paint' : 'dark', cylBetween(sample(u, Math.PI * j / 10, 1.015), sample(u, Math.PI * (j + 1) / 10, 1.015), .03, .03, 4), frameCol);
        }
        for (const th of [0, Math.PI]) for (let i = 0; i < 8; i++) Bc.add(frameCol ? 'paint' : 'dark', cylBetween(sample(i / 8, th, 1.01), sample((i + 1) / 8, th, 1.01), .03, .03, 4), frameCol);
      }
      }
      Bc.build(cg);
    }

    // gear (extended)
    if (spec.gear && !opts.gearUp) {
      // B.2 hinges sit between the fuselage and the Avon nacelles.
      const G = spec.id==='canberrab2'
        ? {...spec.gear,main:{...spec.gear.main,x:1.96,attachY:-.094,zf:9.58}}
        : spec.gear;
      const gg = new THREE.Group(); gg.name = 'gear'; grp.add(gg); if (near) parts.gear = gg;
      const ground=G.ground;
      const leg = (o, x, isNose) => {
        const Bg=new Bucket({ ...ctx, facet:false });
        const z = Ei(o.zf), st = station(spec.body, o.zf / spec.L);
        let ay = o.attachY;
        if (ay === undefined) {
          if (Math.abs(x) < st.w * .85) ay = st.y - st.b * .7;
          else { const w = spec.wings?.[0]; ay = w ? lerp(w.y0 ?? 0, w.y1 ?? 0, clamp01((Math.abs(x) - w.x0) / (w.x1 - w.x0))) - .05 : st.y - st.b; }
        }
        const r = o.r, wy = ground + r, wheelW = r * .62;
        const top = new THREE.Vector3(x, ay, z), axle = new THREE.Vector3(x + (o.offset ?? 0) * Math.sign(x || 1), wy + r * .15, z + (o.rake ?? (isNose ? .12 : 0)));
        if(spec.sabre||spec.mig15)sweptLeg(Bg,top,G,o,isNose,tools,spec);
        else if(spec.id==='he162a2')spatzLeg(Bg,top,G,o,isNose,tools);
        else if(G.parkPitch)pioneerLeg(Bg,top,G,o,isNose,tools);
        else {
        if (near) legParts(Bg, top, axle, r, x, isNose, !!o.tandem);
        else Bg.add('metal', cylBetween(top, axle, .06 + r * .12, .05 + r * .1, 5), 0xb9bdc0);
        const wheels = [];
        const twin = o.twin && !(isNose && spec.id==='f105d');
        const ws = twin ? [-1, 1] : [0];
        const zs = o.tandem ? [-1, 1] : [0];
        for (const tz of zs) for (const tw of ws) wheels.push(new THREE.Vector3(axle.x + tw * (wheelW * .62 + .05), wy, axle.z + tz * r * 1.08));
        if (o.tandem) Bg.add('metal', cylBetween(new THREE.Vector3(axle.x, wy + r * .1, axle.z + r * 1.2), new THREE.Vector3(axle.x, wy + r * .1, axle.z - r * 1.2), .07, .07, 6), 0x9da2a6);
        if(near)gearDetail(Bg,top,axle,wheels,r,wheelW,tools,(spec.series20||spec.series21||spec.series22||spec.series24||spec.series25));
        for (const wp of wheels) {
          if(tyre11(spec.id,Bg,wp,r,wheelW,near,isNose))continue;
          if((spec.series20||spec.series21||spec.series22||spec.series24||spec.series25)){tyre(spec.id,Bg,wp,r,wheelW,near,isNose);continue}
          Bg.add('tire', new THREE.CylinderGeometry(r, r, wheelW, q.whl).rotateZ(Math.PI / 2).translate(wp.x, wp.y, wp.z));
          Bg.add('metal', new THREE.CylinderGeometry(r * .58, r * .58, wheelW * 1.04, q.whl).rotateZ(Math.PI / 2).translate(wp.x, wp.y, wp.z), 0xb5b9bc);
          if (near) wheelParts(Bg, wp, r, wheelW, x, isNose);
        }
        if(near && o.door!==false){
          const dir=Math.sign(x)||1;
          const reach=dir*(twin?.8:.53)*r;
          const h=Math.max(.15,ay-wy-r*.71),taper=isNose?.92:1.47;
          const path=new THREE.Shape();
          path.moveTo(-.79*r,0);path.lineTo(.88*r,0);path.lineTo(.82*r,-h*.495);
          path.lineTo(.44*r,-h*.81);path.lineTo(-.22*r,-h);path.lineTo(-.49*r,-h*.93);
          path.lineTo(-.54*r,-h*.172);path.closePath();
          const cover=new THREE.ExtrudeGeometry(path,{depth:spec.id==="me262a"?.016:.024,bevelEnabled:true,bevelThickness:.004,bevelSize:.005,bevelSegments:1});
          cover.scale(taper,1,1).rotateY(Math.PI/2);
          cover.translate(x+reach,ay,z);
          Bg.add('paint',cover);
          for(const f of [.15,.48]){
            const p=top.clone().lerp(axle,h*f/(ay-axle.y));
            const q=new THREE.Vector3(x+reach,ay-h*f,z);
            Bg.add('metal',cylBetween(p,q,.021,.018,6),0x6e777d);
            Bg.add('metal',new THREE.BoxGeometry(.041,.021,1.14*r*taper).translate(q.x+.01,q.y,z-.15*r),0x7e898d);
          }
        }
        }
        const pivot=new THREE.Group();
        pivot.position.copy(top);
        pivot.userData.role='gleg';
        pivot.userData.ax=isNose||Math.abs(x)<.1?[1,0,0]:[0,0,1];
        pivot.userData.ang=(isNose||Math.abs(x)<.1?1:-Math.sign(x))*Math.PI*.49;
        if(isNose && (spec.id==='f106a'||spec.id==='f105d'))pivot.userData.ang*=-1;
        // Badger bogies fold aft along the pods.
        if(spec.id==='tu16'&&!isNose){pivot.userData.ax=[1,0,0];pivot.userData.ang=Math.PI*.49;}
        Bg.build(pivot);
        for(const child of pivot.children)child.geometry.translate(-top.x,-top.y,-top.z);
        gg.add(pivot);
      };
      if (G.nose) leg(G.nose, G.nose.x ?? 0, true);
      for (const key of ['main', 'outrig']) {
        const o = G[key]; if (!o) continue;
        for (const sd of o.x > .01 ? [1, -1] : [0]) leg(o, sd * o.x, false);
      }
      if(['f106a','f105d','canberrab2','tu16'].includes(spec.id))wells11(spec,gg,new Bucket({...ctx,facet:false}),{...tools,surfDef});
    }

    // extras: [x, y, d] with d = distance from nose (metres)
    for (const ex of spec.extras || []) {
      if(spec.id==='canberrab2'&&oldCanberraSeam(ex))continue;
      if (ex.near && !near) continue;
      const sides = ex.mirror ? [1, -1] : [1];
      for (const sd of sides) {
        const P = ([x, y, d]) => new THREE.Vector3(x * sd, y, Ei(d));
        let g;
        if (ex.kind === 'cyl') g = cylBetween(P(ex.from), P(ex.to), ex.r, ex.r2 ?? ex.r, ex.seg ?? (near ? 10 : 5));
        else if (ex.kind === 'box') {
          g = new THREE.BoxGeometry(...ex.size);
          if (ex.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ex.rot[0], ex.rot[1] * sd, ex.rot[2] * sd)));
          const p = P(ex.at); g.translate(p.x, p.y, p.z);
        } else if (ex.kind === 'sphere') { g = new THREE.SphereGeometry(ex.r, near ? 14 : 6, near ? 10 : 4); if (ex.scale) g.scale(...ex.scale); const p = P(ex.at); g.translate(p.x, p.y, p.z); }
        else if (ex.kind === 'lathe') { g = lathe(ex.prof.map(([d, r]) => [d * k, r]), ex.seg ?? q.ext); if (ex.scale) g.scale(...ex.scale); const p = P(ex.at); g.translate(p.x, p.y, p.z); }
        if (!g) continue;
        B.add(ex.mat ?? 'paint', g, ex.color);
      }
    }
    if (shell && coatHistory(spec, shell, grp, tools, q.fus[0])) {
      const layer = B.map.get('paint'), i = layer.indexOf(shell);
      if (i >= 0) layer.splice(i, 1);
      if (!layer.length) B.map.delete('paint');
    }
    B.build(grp);
    if(spec.parkedWell&&spec.recess){
      for(const sd of [1,-1])openWell(grp,spec,sd,tools,ctx);
      if(spec.noseWell)openWell(grp,spec,1,tools,ctx,true);
    }
  }
  // stats
  const tris = g => { let n = 0; g.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; };
  const near = root.children.find(c => c.name === 'near'), far = root.children.find(c => c.name === 'far');
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(near);
  root.userData.air = { id: spec.id, name: spec.name, L: spec.L, k, groundY: spec.gear?.ground ?? box.min.y,
    tris: { near: tris(near), far: tris(far) },
    size: { length: box.max.z - box.min.z, span: box.max.x - box.min.x, height: box.max.y - (spec.gear?.ground ?? box.min.y) } };
  return { root, near, far, ...parts };
}

// Long-leg installation. The first pivot is inside the lower nose, behind
// the centre of the tyre. Projection of the contact plane in body axes.
function pioneerLeg(B,top,g,o,nose,{cylBetween,near}){
 const r=o.r,sd=Math.sign(top.x)||1,A=g.parkPitch*Math.PI/180;
 const z=top.z+o.rake;
 const w=nose?.108:.145;
 const wheel=new THREE.Vector3(top.x+sd*(o.offset||0),(g.ground+r-z*Math.sin(A))/Math.cos(A),z);
 const v=(x,y,d)=>wheel.clone().add(new THREE.Vector3(x,y,d));
 const rod=(a,b,r1,r2=r1,c=0x979c9c)=>B.add('metal',cylBetween(a,b,r1,r2,near?12:6),c);
 const cross=(x,y,d,len,r,c)=>rod(v(x-len/2,y,d),v(x+len/2,y,d),r,r,c);
 const knee=v(nose?0:-sd*.104,nose?.255:.287,nose?.071:.035),sh=t=>top.clone().lerp(knee,t);
 rod(top,knee,nose?.033:.049,nose?.024:.035,0xd0d2ce);
 rod(top,sh(.58),nose?.052:.062,nose?.047:.057,0x747a74);
 if(near){
   for(const h of [.14,.54])rod(sh(h),sh(h+.054),nose?.054:.066,nose?.054:.066,0x45494a);
   const bend=sh(.81);bend.z-=nose?.076:.089;
   rod(sh(.57),bend,.014);rod(bend,knee,.014);
   const brace=top.clone();brace.z-=nose?.28:.33;brace.x-=nose?0:sd*.214;
   rod(brace,sh(.49),.022,.018,0x767a73);
   cross(knee.x-wheel.x,knee.y-wheel.y,knee.z-wheel.z,.11,.031,0x565957);
 }
 // Fork with a transverse axle and a swept trailing arm.
 cross(0,0,0,w+.078,r*.148,0x797b76);
 for(const face of (nose?[-1,1]:[-sd])){
   const dx=face*(w*.5+.023), joint=v(dx,r*.84,nose?.101:.119);
   rod(knee,joint,nose?.022:.037);
   rod(joint,v(dx,0,0),nose?.025:.043,nose?.019:.038,0x585d5b);
 }
 // Revolve a crowned tyre section instead of flat cylindrical side walls.
 const profile=[[.47,-.45],[.71,-.5],[.89,-.41],[.982,-.234],[1,-.09],[1,.09],[.982,.234],[.89,.41],[.71,.5],[.47,.45],[.47,-.45]];
 const ring=new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(r*a,w*b)),near?36:12);
 B.add('tire',ring.rotateZ(Math.PI/2).translate(...wheel.toArray()));
 cross(0,0,0,w*.94,r*.512,0x8d9290);
 if(near)for(const face of [-1,1]){
   const x=face*w*.47;
   B.add('metal',new THREE.TorusGeometry(.456*r,.035*r,6,30).rotateY(Math.PI/2).translate(wheel.x+x,wheel.y,wheel.z),0xc1c4bd);
   cross(x,0,0,.023,.221*r,0x5f6864);
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3;
     cross(x+face*.003,.338*r*Math.sin(a),.338*r*Math.cos(a),.008,r*.063,0x2d322e);
   }
 }
 // The long nose doors and paired main bay leaves have different hinges.
 const leaf=(x,y,z,pts,bend)=>{
   const path=new THREE.Shape();
   pts.forEach(([d,h],i)=>i?path.lineTo(d,h):path.moveTo(d,h));path.closePath();
   const plate=new THREE.ExtrudeGeometry(path,{depth:near?.012:.018,bevelEnabled:false});
   plate.translate(0,0,near?-.006:-.009).rotateY(Math.PI/2).rotateZ(bend).translate(x,y,z);
   B.add('paint',plate);
   if(near){
     for(const u of [.23,.76]){
       const d=THREE.MathUtils.lerp(pts[0][0],pts[1][0],u);
       const at=h=>new THREE.Vector3(x-h*Math.sin(bend),y+h*Math.cos(bend),z-d);
       rod(at(-.026),at(-.165),.011,.009,0x807866);
     }
   }
 };
 if(nose){
   for(const side of [-1,1])leaf(side*.124,-.44,top.z,[[-.243,.052],[.43,-.034],[.387,-.289],[-.136,-.239],[-.243,-.147]],side*.27);
 }else{
   leaf(sd*1.433,-.432,top.z,[[-.405,.051],[.432,.021],[.48,-.344],[.314,-.389],[-.389,-.385]],sd*.096);
   leaf(sd*.855,-.425,top.z,[[-.293,.061],[.352,.05],[.324,-.323],[-.272,-.27]],-sd*.29);
   if(near){
     rod(sh(.42),new THREE.Vector3(sd*1.459,-.704,top.z-.104),.017);
     rod(sh(.52),new THREE.Vector3(sd*1.459,-.704,top.z+.149),.014);
   }
 }
}

// The Spatz stows its main gear in the fuselage. The open covers flare
// away from the shell, with a shallow forward cutout for the main leg.
function spatzLeg(B,top,G,o,nose,{near,cylBetween,Ei}){
 const side=Math.sign(top.x)||1, r=o.r, w=nose?.114:.168;
 const hub=new THREE.Vector3(top.x+side*(o.offset||0),G.ground+r,top.z+o.rake);
 const from=(x,y,z)=>hub.clone().add(new THREE.Vector3(x,y,z));
 const rod=(a,b,r,r2=r,c=0x717675)=>B.add('metal',cylBetween(a,b,r,r2,near?14:7),c);
 const cross=(x,y,d,l,r,c)=>rod(from(x-l/2,y,d),from(x+l/2,y,d),r,r,c);
 const foot=from(nose?0:-side*.107,nose?.312:.353,nose?-.042:-.096);
 const k=t=>top.clone().lerp(foot,t);
 rod(top,foot,.05,.037,0xadb5b4);
 rod(top,k(.57),.069,.063,0x656c69);
 cross(0,0,0,w+.086,.044,0x5a5e5b);
 for(const f of nose?[-1,1]:[-side]){
   const bend=from((w*.5+.021)*f,r*.982,nose?-.025:-.114);
   rod(foot,bend,.048,.037);
   rod(bend,from((w*.5+.021)*f,0,0),nose?.035:.05,nose?.033:.044);
 }
 if(near){
   for(const t of [.374,.58,.946])rod(k(t-.04),k(t+.04),.069,.07,0x424744);
   const link=k(.68);link.z+=nose?.136:-.15;
   rod(k(.36),link,.018);rod(link,foot,.017);
   const anchor=top.clone();anchor.z-=nose?.24:.46;
   rod(anchor,k(.48),.036,.023);
   const brake=[k(.12),k(.88),from(-side*w*.59,r*.71,-r*.83),from(-side*w*.59,0,0)];
   B.add('dark',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(brake),16,.009,6,false),0x302e2e);
 }
 const profile=[[.55,-.47],[.724,-.5],[.931,-.416],[.992,-.206],[1,0],[.992,.206],[.931,.416],[.724,.5],[.55,.47],[.55,-.47]];
 B.add('tire',new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,b*w)),near?40:12).rotateZ(Math.PI/2).translate(...hub.toArray()));
 cross(0,0,0,w*.97,.576*r,nose?0x5f625c:0xadb0ab);
 if(near)for(const f of [-1,1]){
   const x=f*w*.486;
   for(const [a,t,c] of [[.54,.027,0x484d49],[.191,.022,0x757775],[.132,.029,0x323537]]){
     B.add('metal',new THREE.TorusGeometry(a*r,t*r,6,32).rotateY(Math.PI/2).translate(hub.x+x,hub.y,hub.z),c);
   }
   for(let i=0;i<10;i++){
     const q=i*Math.PI/5;
     cross(x+.002*f,r*.446*Math.sin(q),r*.446*Math.cos(q),.008,.011,0x454944);
   }
 }
 if(nose){
   const panel=new THREE.Shape();
   [[.879,-.295],[1.652,-.313],[1.639,-.621],[.991,-.62],[.991,-.53],[.879,-.53]].forEach(([d,y],i)=>i?panel.lineTo(d,y):panel.moveTo(d,y));
   panel.closePath();
   const shape=new THREE.ExtrudeGeometry(panel,{depth:.015,bevelEnabled:false});
   B.add('metal',shape.rotateY(Math.PI/2).translate(-.139,0,Ei(0)),0x858b85);
   for(const t of [.48,.714])rod(k(t),new THREE.Vector3(-.135,k(t).y,Ei(1.039)),.018);
   if(near){
     const p=(d,y)=>new THREE.Vector3(-.122,y,Ei(d));
     const pts=[p(1.38,-.392),p(1.507,-.462),p(1.462,-.553),p(1.256,-.562)];
     for(let i=1;i<pts.length;i++)rod(pts[i-1],pts[i],.012,.012,0x424744);
   }
   return;
 }
 const rows=[[4.041,.453,-.048,.121,.083],[4.177,.463,-.048,.197,.164],[4.829,.42,-.052,.356,.314],[5.232,.353,-.068,.436,.39],[5.597,.317,-.095,.395,.361]];
 const point=([d,x,y,dx,h],t,f)=>new THREE.Vector3(side*(x+t*dx+.063*Math.sin(Math.PI*t)+f*.012),y-t*h,Ei(d));
 const n=near?8:3, vertices=[],faces=[];
 for(const row of rows)for(const f of [0,1])for(let j=0;j<=n;j++)vertices.push(...point(row,j/n,f).toArray());
 const stride=2*(n+1),quad=(a,b,c,d)=>faces.push(a,b,c,a,c,d);
 for(let j=0;j<rows.length-1;j++){
   const a=j*stride,b=a+n+1;
   for(let i=0;i<n;i++){
     quad(a+i,a+i+stride,a+i+stride+1,a+i+1);
     quad(b+i,b+i+1,b+i+1+stride,b+i+stride);
   }
   quad(a,b,b+stride,a+stride);quad(a+n,a+n+stride,b+n+stride,b+n);
 }
 for(let i=0;i<n;i++){
   const j=i+stride*(rows.length-1);
   quad(i,i+1,i+n+2,i+n+1);quad(j,j+n+1,j+n+2,j+1);
 }
 if(side<0)faces.reverse();
 const skin=new THREE.BufferGeometry();skin.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 skin.setIndex(faces);skin.computeVertexNormals();B.add('metal',skin,0x9ca6a3);
 for(const i of [1,3]){
   const hinge=point(rows[i],0,0);
   rod(hinge.clone().add(new THREE.Vector3(-side*.094,.019,0)),hinge,.027);
   if(near)rod(hinge,point(rows[i],.92,0),.014);
 }
 rod(k(.58),point(rows[2],.55,0),.019);
}

// Early swept-wing aircraft. Coordinates below are measured from the hub,
// x positive outboard, y up, z forward. The wheel sits inboard of the oleo.
// A cambered metal leaf between two skins. Keep the cut edges sharp by
// sharing the same boundary samples but splitting the rim normals.
function gearLeaf(B,near,sample,reverse,symmetric=false){
 const m=near?12:4,n=near?10:4,t=near?.004:.005;
 const grid=(a,b,get,flip,color)=>{
   const v=[],ix=[];
   for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){
     v.push(...get(i,j).toArray());
     if(i&&j){
       const d=j*(a+1)+i,c=d-1,h=d-a-1,g=h-1;
       if(symmetric&&i>a/2){
         if(flip)ix.push(g,c,d,g,d,h);else ix.push(g,d,c,g,h,d);
       }else if(flip)ix.push(g,c,h,c,d,h);else ix.push(g,h,c,c,h,d);
     }
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ix);
   geo.computeVertexNormals();B.add('paint',geo,color);
 };
 grid(m,n,(i,j)=>sample(i/m,j/n,t),reverse,0xb9c2c6);
 grid(m,n,(i,j)=>sample(i/m,j/n,-t),!reverse,0x818e92);
 for(const k of [0,1]){
   grid(m,1,(i,j)=>sample(i/m,k,t*(2*j-1)),k?!reverse:reverse,0x667479);
   grid(n,1,(j,i)=>sample(k,j/n,t*(2*i-1)),k?reverse:!reverse,0x667479);
 }
}
function sabreDoor(B,near,p,rod,bar,top,slide,throat){
 // Forward fairing with a separate lower return at the transverse knuckle.
 const face=(u,v,d)=>{
   const a=2*u-1;
   return p(a*(.117+.009*v),.681-.294*v,.103+.11*v+.014*(1-a*a)+d);
 };
 const fold=(u,v,d)=>{
   const a=2*u-1;
   return p(a*(.122-.016*v),.386-.086*v,.213-.105*v+.014*(1-a*a)+d);
 };
 gearLeaf(B,near,face,true,true);gearLeaf(B,near,fold,true,true);
 bar(0,.677,.107,.234,.014,0x515b60);
 bar(0,.388,.216,.254,.012,0x657075);
 bar(0,.401,.168,.183,.012,0x879498);
 rod(p(0,.677,.107),top,.014);
 for(const f of [-1,1]){
   rod(p(.083*f,.677,.107),p(.083*f,.768,.08),.014);
   rod(p(.082*f,.401,.168),p(.082*f,.388,.211),.012);
   rod(p(.082*f,.401,.168),p(0,.403,-.087),.012);
   if(!near)continue;
   const u=.5+f*.36;
   rod(face(u,.035,-.008),face(u,.96,-.008),.007,0x657379);
   rod(fold(u,.04,-.007),fold(u,.96,-.007),.006);
   bar(f*.096,.388,.211,.046,.014,0xaeb8bd);
   for(const v of [.066,.88])rod(face(u,v,.002),face(u,v,.006),.0045,0x657178);
   const q=p(f*.036,.438,-.212);
   rod(slide.clone().add(new THREE.Vector3(f*.036,0,0)),q,.013);
   rod(q,p(f*.036,.319,-.066),.012);
   bar(f*.055,.438,-.212,.009,.011,0x5d6568);
 }
 bar(0,.31,-.066,.153,.037,0x636e72);
 if(!near)return;
 bar(0,.438,-.212,.107,.019,0xadb5b9);
 const strut=u=>slide.clone().lerp(top,u);
 for(const u of [.025,.14,.56,.63])rod(strut(u),strut(u+.05),.055,0x768388);
 rod(throat,throat.clone().lerp(slide,.163),.042,0xaab4b8);
 bar(0,.403,-.087,.096,.023,0x707b81);
 // Triangulated aft drag link.
 const pivot=p(0,.615,-.33);
 rod(strut(.19),pivot,.021);rod(pivot,p(0,.803,-.47),.019);
 bar(0,.803,-.47,.123,.021,0x6e797c);
 for(const f of [-1,1]){
   const lug=p(.045*f,.825,-.47);
   B.add('metal',new THREE.BoxGeometry(.023,.062,.052).translate(...lug.toArray()),0x89969b);
 }
 bar(0,.615,-.33,.079,.028,0x677379);
}
function migDoor(B,near,p,rod,f,cylBetween){
 const pressed=(a,b,r,c)=>B.add('dark',cylBetween(a,b,r,r,8),c);
 // Rolled side covers tuck inward towards the lower edge. The forward
 // cutback follows the slope of the fork. Both hinge pins stay in the rim.
 const leaf=(u,v,d)=>{
   const z=lerp(-.049+.023*v,.539-.113*v-.034*v*v,u);
   return p(f*(.138+.011*Math.sin(Math.PI*v)-.014*v*v+d),.421+.028*u-v*(.171-.032*u),z);
 };
 gearLeaf(B,near,leaf,f<0);
 for(const z of [.102,.472]){
   rod(p(f*.137,.425,z),p(f*.127,.537,z),.013);
   rod(p(f*.136,.425,z-.032),p(f*.136,.425,z+.032),.014,0x4a5458);
   if(near){
     rod(p(f*.133,.425,z),p(f*.125,.383,z-.03),.011);
     rod(p(f*.123,.383,z-.03),p(f*.145,.383,z-.03),.012);
   }
 }
 if(!near)return;
 // Inset stiffening bead with radiused-looking clipped corners.
 const path=[[.055,.18],[.12,.105],[.87,.105],[.956,.23],[.956,.71],[.88,.88],[.132,.88],[.055,.76]];
 path.forEach((a,i)=>{
   const b=path[(i+1)%path.length];
   const at=s=>leaf(lerp(a[0],b[0],s),lerp(a[1],b[1],s),-.006);
   for(let j=0;j<4;j++)pressed(at(j/4),at((j+1)/4),.0055,0x69767b);
 });
 for(const u of [.1,.35,.6,.87])for(const v of [.19,.82])pressed(leaf(u,v,.002),leaf(u,v,.005),.004,0x68777d);
}
// Nose-wheel casting in wheel-local coordinates. Each station gives the
// centre, the two section radii and the lean of the section in the XY plane.
function noseCasting(B,p,near,rows,base){
 const n=near?16:8,pos=[],idx=[];
 for(let j=0;j<rows.length;j++){
   const [x,y,z,a,b,t=0]=rows[j];
   for(let i=0;i<n;i++){
     const theta=i*2*Math.PI/n;
     const round=v=>Math.sign(v)*Math.pow(Math.abs(v),.71);
     const d=a*round(Math.cos(theta));
     pos.push(...p(x+d*Math.cos(t),y-d*Math.sin(t),z+b*round(Math.sin(theta))).toArray());
     const k=j*n+i,l=j*n+(i+1)%n;
     if(j)idx.push(k-n,l-n,k,l-n,l,k);
   }
 }
 const end=(rows.length-1)*n;
 for(let i=1;i<n-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
 const cast=new THREE.BufferGeometry();
 cast.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));cast.setIndex(idx);
 cast.computeVertexNormals();B.add('metal',cast,base);
}
function sweptHub(B,p,r,w,us,near,bar){
 const dark=0x444c50,light=0xd4d9da,alloy=us?0xb3b8b9:0x768277;
 const n=us?6:5;
 const web=new THREE.Shape();
 web.absarc(0,0,r*.502,0,Math.PI*2,false);
 // Real apertures, with rounded inside and outside corners. Wheel axis is X.
 for(let i=0;i<n;i++){
   const phi=(i+.5)*Math.PI*2/n, hole=new THREE.Path();
   for(let j=0;j<(near?20:10);j++){
     const a=j*Math.PI*2/(near?20:10),u=Math.cos(a),v=Math.sin(a);
     const h=r*((us?.306:.322)+(us?.101:.079)*Math.sign(u)*Math.abs(u)**.73);
     const d=phi+(us?.292:.25)*Math.sign(v)*Math.abs(v)**.67;
     hole[j?'lineTo':'moveTo'](h*Math.cos(d),h*Math.sin(d));
   }
   hole.closePath();web.holes.push(hole);
 }
 const thick=w*.66;
 const plate=new THREE.ExtrudeGeometry(web,{depth:thick,curveSegments:near?28:12,bevelEnabled:near,bevelSegments:2,bevelSize:.002,bevelThickness:.003});
 plate.translate(0,0,-thick/2).rotateY(Math.PI/2).translate(...p(0,0,0).toArray());
 B.add('metal',plate,alloy);
 const profile=[[.428,-.315],[.428,-.43],[.446,-.49],[.48,-.49],[.498,-.44],[.498,.44],[.48,.49],[.446,.49],[.428,.43],[.428,.315],[.428,-.315]];
 B.add('metal',new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,b*w)),near?48:20)
   .rotateZ(Math.PI/2).translate(...p(0,0,0).toArray()),alloy);
 bar(0,0,0,w*.98,r*.184,alloy);
 for(const f of [-1,1]){
   bar(w*.495*f,0,0,.012,r*.147,dark);
   bar(w*.53*f,0,0,.01,r*.115,light);
   if(!near)continue;
   for(let i=0;i<n;i++){
     const phi=i*Math.PI*2/n;
     const spoke=(l,x)=>p(f*w*x,l*r*Math.sin(phi),-l*r*Math.cos(phi));
     B.add('metal',cylBetween(spoke(.17,.36),spoke(.435,.36),.008,.005,8),light);
     bar(w*.434*f,.207*r*Math.sin(phi),-.207*r*Math.cos(phi),.023,.007,dark);
     bar(w*.514*f,.207*r*Math.sin(phi),-.207*r*Math.cos(phi),.007,.0049,light);
   }
 }
}

// Main-wheel bearing, dished rim and brake. Local +X goes out to the strut.
// The exposed (-X) web has open pockets down to the recessed brake drum.
// Keep the moulded tyre and hub separate, with overlapping beads at both LODs.
function sweptMain(B,p,r,w,us,near,rod){
 const count=us?8:10, N=near?(us?56:60):32;
 // Use round shoulders and bearing caps even where the smaller fasteners are culled.
 const bar=(x,y,z,len,radius,c)=>B.add('metal',cylBetween(p(x-len/2,y,z),p(x+len/2,y,z),radius,radius,near?32:18),c);
 const alloy=us?0xb9bfc0:0x697e65,shade=us?0x656e74:0x42564a;
 const brake=0x454b4d, steel=0x929b9e;
 // Mirror by reversing the generating curve instead of a negative mesh scale.
 const turn=(points,col,seg=N,mat='metal')=>{
   const orientation=p(1,0,0).x>p(0,0,0).x?1:-1;
   const section=points.map(([a,b])=>new THREE.Vector2(a*r,b*w*orientation));
   if(orientation<0)section.reverse();
   const shape=new THREE.LatheGeometry(section,seg);
   shape.rotateZ(Math.PI/2).translate(...p(0,0,0).toArray());
   B.add(mat,shape,col);
 };
 // Section ordered from outboard heel to inboard heel. Narrow grooves use
 // sloping walls so specular highlights don't bridge them on the crown.
 const shoulder=near?[[.474,-.409],[.49,-.453],[.531,-.472],[.61,-.494],[.694,-.5],[.776,-.479],[.855,-.437],
   [.919,-.383],[.964,-.307],[.987,-.234],[.994,-.193],[.994,-.179],[.977,-.169],[.977,-.146],[.996,-.138],[1,-.048],[1,-.019],[.981,-.011]]
   :[[.472,-.418],[.541,-.475],[.702,-.498],[.856,-.428],[.959,-.319],[.988,-.22],[1,-.117]];
 turn([...shoulder,...shoulder.slice().reverse().map(([a,b])=>[a,-b]),shoulder[0]],undefined,N,'tire');
 // Dished flange and two returns. Leave the wall of the dish visible at distance.
 const rim=near?[[.381,-.328],[.387,-.404],[.414,-.466],[.442,-.477],[.469,-.476],[.482,-.446],
   [.493,-.405],[.492,.405],[.481,.465],[.467,.487],[.442,.488],[.417,.446],[.397,.362],[.376,.335],[.369,.247],[.376,-.238],[.381,-.328]]
   :[[.375,-.26],[.4,-.435],[.47,-.47],[.49,-.405],[.49,.42],[.468,.481],[.41,.458],[.376,.305],[.375,-.26]];
 turn(rim,alloy);
 // Positive local X. The drum closes the pockets behind the wheel web.
 bar(.059*w,0,0,w*.427,r*.404,brake);
 bar(.327*w,0,0,w*.124,r*.344,shade);
 bar(.419*w,0,0,w*.113,r*.271,brake);
 bar(.462*w,0,0,w*.077,r*.219,steel);
 const web=new THREE.Shape();
 web.absarc(0,0,r*.403,0,Math.PI*2,false);
 const phases=us?.5:0;
 for(let j=0;j<count;j++){
   const path=new THREE.Path(),m=near?16:8;
   const angle=2*Math.PI*(j+phases)/count;
   for(let i=0;i<m;i++){
     const a=i*2*Math.PI/m;
     const v=Math.sin(a),u=Math.cos(a);
     const radial=r*((us?.304:.322)+(us?.066:.043)*Math.sign(u)*Math.pow(Math.abs(u),us?.72:.95));
     const phi=angle+(us?.218:.145)*Math.sign(v)*Math.pow(Math.abs(v),us?.77:.98);
     path[i?'lineTo':'moveTo'](radial*Math.cos(phi),radial*Math.sin(phi));
   }
   path.closePath();web.holes.push(path);
 }
 const relief=new THREE.ExtrudeGeometry(web,{depth:.166*w,curveSegments:near?32:16,bevelEnabled:near,bevelSize:.0016,bevelThickness:.0017,bevelSegments:1});
 // Rotate the same angular pattern into the wheel plane on each side.
 relief.translate(0,0,-.083*w).rotateY(Math.PI/2).translate(...p(-.242*w,0,0).toArray());
 B.add('metal',relief,alloy);
 bar(-.347*w,0,0,w*.111,r*(us?.191:.214),shade);
 bar(-.421*w,0,0,w*.077,r*(us?.16:.178),alloy);
 bar(-.459*w,0,0,w*.038,r*.115,us?steel:shade);
 if(!near)return;
 turn([[.416,.44],[.428,.468],[.433,.476],[.438,.476],[.429,.451],[.416,.44]],steel);
 turn([[.186,-.498],[.189,-.519],[.218,-.514],[.224,-.465],[.207,-.461],[.186,-.498]],steel);
 for(let i=0;i<count;i++){
   const phi=2*Math.PI*(i+phases+.5)/count;
   const loc=(rho,x)=>p(x*w,r*rho*Math.sin(phi),-r*rho*Math.cos(phi));
   rod(loc(us?.16:.192,-.355),loc(.405,-.338),us?.0085:.0065,alloy,.0048);
   rod(loc(.212,-.319),loc(.212,-.391),.0094,shade);
   rod(loc(.212,-.381),loc(.212,-.418),.0066,0xc1c8c6);
   rod(loc(.305,.376),loc(.305,.421),.0078,steel);
 }
 // Stepped grease cap on the exposed side and a short valve at the bead.
 bar(-.487*w,0,0,.007,r*.084,us?0xd0d6d5:alloy);
 const phi=2*Math.PI*(phases+.5)/count;
 const valve=(rho,x)=>p(x*w,r*rho*Math.sin(phi),-r*rho*Math.cos(phi));
 rod(valve(.402,-.36),valve(.371,-.459),.0042,0x45474b);
 rod(valve(.371,-.459),valve(.363,-.474),.0051,steel);
}

function sweptLeg(B,top,g,o,nose,{cylBetween,near,k,zN,surfPt,surfAt},spec){
 const us=spec.sabre, sd=Math.sign(top.x)||1,r=o.r,w=nose?(us?.137:.132):(us?.185:.17);
 const hub=new THREE.Vector3(top.x+sd*(o.offset||0),g.ground+r,top.z+o.rake);
 const p=(x,y,z)=>hub.clone().add(new THREE.Vector3(sd*x,y,z));
 const rod=(a,b,d,c=0x90989b,e=d)=>B.add('metal',cylBetween(a,b,d,e,near?12:6),c);
 const bar=(x,y,z,l,d,c)=>rod(p(x-l/2,y,z),p(x+l/2,y,z),d,c);
 const steel=0xb2b8b7, dark=0x495357, silver=0xd8dedf;
 if(!nose&&spec.recess)sweptMain(B,p,r,w,us,near,rod);
 else{
 // Revolved shoulder, bead and three longitudinal tread channels.
 const section=near?[[.48,-.44],[.626,-.501],[.821,-.476],[.928,-.39],[.988,-.275],
   [.997,-.209],[.975,-.198],[.975,-.176],[.999,-.166],[1,-.018],[.973,-.011],[.973,.011],[1,.018],
   [.999,.166],[.975,.176],[.975,.198],[.997,.209],[.988,.275],[.928,.39],[.821,.476],[.626,.501],[.48,.44],[.48,-.44]]
   :nose&&spec.noseWell?[[.47,-.44],[.69,-.5],[.86,-.45],[.967,-.318],[1,-.15],[1,.15],[.967,.318],[.86,.45],[.69,.5],[.47,.44],[.47,-.44]]:[[.46,-.419],[.822,-.475],[1,-.17],[1,.17],[.822,.475],[.46,.419],[.46,-.419]];
 B.add('tire',new THREE.LatheGeometry(section.map(([a,b])=>new THREE.Vector2(r*a,w*b)),near?40:(nose&&spec.noseWell?24:12))
   .rotateZ(Math.PI/2).translate(...hub.toArray()));
 if(nose&&spec.noseWell)sweptHub(B,p,r,w,us,near,bar);
 else{
 // Match the hub edge count to the far sidewall to avoid gaps at hexagon flats.
 B.add('metal',cylBetween(p(-w*.459,0,0),p(w*.459,0,0),r*.498,r*.498,near?32:12),us?0x969da0:0x596a59);
 if(near)for(const f of [-1,1]){
   const x=f*w*.457;
   B.add('metal',new THREE.TorusGeometry(.479*r,.026*r,6,36).rotateY(Math.PI/2).translate(...p(x,0,0).toArray()),steel);
   bar(x,0,0,.024,.192*r,dark);bar(x+f*.015,0,0,.018,.133*r,steel);
   const n=us?(nose?6:8):(nose?5:10);
   for(let i=0;i<n;i++){
     const a=i*Math.PI*2/n;
     bar(x+f*.003,.335*r*Math.cos(a),.335*r*Math.sin(a),.007,r*(us?.076:.059),0x30373b);
     bar(x+f*.009,.207*r*Math.sin(a),.207*r*Math.cos(a),.009,.008,silver);
   }
 }
 }
 }
 // Each cover has a centred thickness so reflection preserves its position.
 const cover=(x,y,z,pts,tilt=0,front=false)=>{
   const outline=new THREE.Shape(pts.map(([d,h])=>new THREE.Vector2(d,h)));
   const t=near?.014:.019;
   const panel=new THREE.ExtrudeGeometry(outline,{depth:t,bevelEnabled:false});
   panel.translate(0,0,-t/2);
   if(front)panel.rotateX(tilt);
   else panel.rotateY(Math.PI/2).rotateZ(sd*tilt);
   panel.translate(...p(x,y,z).toArray());
   B.add('paint',panel);
   if(near){
     const q=([d,h])=>front?p(x+d,y+h*Math.cos(tilt),z+h*Math.sin(tilt)):p(x-h*Math.sin(tilt),y+h*Math.cos(tilt),z-d);
     pts.forEach((a,i)=>rod(q(a),q(pts[(i+1)%pts.length]),.0077,0x687074));
   }
 };
 if(nose){
   if(us){
     // Forward-raked strut with a family-specific wheel carrier and front deflector.
     const throat=p(0,.319,-.066), slide=p(0,.484,-.107);
     rod(top,slide,.049,steel);rod(slide,throat,.031,silver);
     if(spec.noseWell){
       // Single cantilever. Curve across the crown before coming down beside the tyre.
       noseCasting(B,p,near,[
         [0,.336,-.066,.031,.031],[0,.314,-.066,.04,.039],
         [.018,.30,-.064,.043,.039,.46],[.05,.294,-.06,.031,.038,.99],
         [.079,.279,-.055,.031,.036,.71],[.094,.25,-.05,.027,.035,.19],
         [.099,.198,-.04,.024,.034],[.101,.115,-.019,.019,.031],
         [.101,.055,-.005,.019,.027],[.101,.014,0,.022,.03],[.101,.002,0,.019,.028]
       ],steel);
       bar(.013,0,0,.18,.021,steel);
       bar(.103,0,0,.051,.036,0x9da7aa);
       bar(.126,0,0,.013,.025,dark);
       bar(-.078,0,0,.014,.022,dark);
       if(near){
         bar(.133,0,0,.006,.016,silver);bar(.137,0,0,.004,.009,dark);
         bar(-.086,0,0,.008,.015,steel);
         rod(p(.12,.05,-.004),p(.122,.126,-.021),.004,0x828e91);
         rod(p(.122,.126,-.021),p(.121,.226,-.046),.004,0x828e91);
         for(const z of [-.012,-.113])bar(.008,.309,z,.068,.009,0x929ea4);
       }
     }else{
     for(const f of [-1,1]){
       const b=p(f*.092,.204,-.073);
       rod(throat,b,.032);rod(b,p(f*.092,0,0),.029,steel,.021);
     }
     bar(0,0,0,.225,.033,steel);
     }
     if(spec.noseWell)sabreDoor(B,near,p,rod,bar,top,slide,throat);
     else{
       cover(0,.68,.11,[[-.102,0],[.096,.003],[.122,-.217],[.07,-.269],[-.069,-.269],[-.106,-.244]],-.32,true);
       if(near){
         rod(p(0,.49,.164),slide,.018);rod(p(0,.634,.114),top,.015);
         rod(slide,p(0,.444,-.223),.015);rod(p(0,.444,-.223),throat,.014);
         bar(0,.309,-.066,.151,.037,dark);
       }
     }
   }else{
     // Twin bay leaves and a trailing fork swept back from the forward hinge.
     const joint=p(0,.348,.322);
     rod(top,joint,.045,steel);
     for(const f of [-1,1]){
       if(spec.noseWell)migDoor(B,near,p,rod,f,cylBetween);
       else cover(f*.134,.49,.272,[[-.248,.02],[.329,-.012],[.312,-.17],[-.143,-.112]],f*.16);
       if(spec.noseWell){
         // Broad cast bifurcation, shallow waist at the two axle ends.
         noseCasting(B,p,near,[
           [f*.027,.377,.32,.033,.032],[f*.041,.354,.318,.046,.043],
           [f*.061,.337,.306,.044,.044,.38*f],[f*.084,.312,.283,.034,.046,.4*f],
           [f*.098,.276,.252,.027,.046,.13*f],[f*.101,.23,.212,.025,.045],
           [f*.102,.177,.162,.021,.043],[f*.103,.112,.1,.018,.037],
           [f*.103,.054,.044,.018,.033],[f*.103,.014,.008,.02,.035],
           [f*.103,.001,0,.019,.033]
         ],0xbec4c5);
         bar(f*.103,0,0,.045,.037,steel);
         bar(f*.125,0,0,.012,.024,dark);
         if(near){
           bar(f*.132,0,0,.007,.016,silver);bar(f*.136,0,0,.004,.009,dark);
           rod(p(f*.121,.038,.029),p(f*.123,.186,.169),.004,0x859297);
           rod(p(f*.123,.186,.169),p(f*.125,.254,.238),.005,0x859297);
           bar(f*.099,.337,.312,.037,.026,steel);
           bar(f*.119,.337,.312,.008,.015,dark);
         }
       }else{
         const b=p(f*.094,.23,.226);
         rod(joint,b,.031);rod(b,p(f*.094,0,0),.029,steel,.018);
       }
     }
     if(spec.noseWell&&near){
       const shaft=u=>joint.clone().lerp(top,u);
       rod(shaft(.21),shaft(.65),.051,0x9aa5aa);
       for(const t of [.18,.64])rod(shaft(t),shaft(t+.07),.056,dark);
       bar(0,.348,.322,.19,.023,steel);
       bar(0,.348,.322,.201,.014,dark);
     }
     rod(p(0,.512,.136),joint,.026,silver);
     bar(0,0,0,.213,.029,steel);bar(0,.348,.322,.176,.043,dark);
   }
   return;
 }
 const dx=-o.offset,high=us?.343:.51,low=us?.215:.298;
 const upper=p(dx,high,us?.043:.085),lower=p(dx,low,us?.023:.042);
 rod(top,upper,.058,steel,.05);rod(upper,lower,.035,silver);
 rod(lower,p(dx,0,0),.049,0x80888b,.039);
 bar(dx*.5,0,0,dx+.091,.053,dark);
 const elbow=p(dx,low+.051,us?-.085:-.105);
 if(near){
   for(const [y,z] of [[high,.05],[low,.028],[low-.068,.02]]){
     rod(p(dx,y-.017,z),p(dx,y+.017,z),.057,dark);
   }
   rod(upper,elbow,.018);rod(elbow,lower,.018);bar(dx,low+.051,us?-.085:-.105,.085,.021,steel);
   const hose=[top,p(dx-.053,high+.03,.124),p(dx-.038,high-.034,.135),p(dx-.019,.184,.107),p(dx,.075,.064),p(.097,0,.047)];
   for(let i=1;i<hose.length;i++)rod(hose[i-1],hose[i],.008,0x343938);
 }
 if(us){
   cover(.227,.608,.083,[[-.155,.014],[.148,0],[.137,-.157],[.081,-.199],[.069,-.426],[-.078,-.435],[-.126,-.276]],.018);
   const mount=spec.recess?p(-.239,.596,.334):p(-.346,.596,.201),pin=p(.034,.443,.104);
   rod(mount,pin,.026);rod(pin,upper,.024,dark);
   if(near){
     for(const y of [.477,.249])rod(p(dx,y,.055),p(.228,y,.055),.021);
     rod(p(.216,.514,.172),p(.216,.227,.098),.012);
   }
 }else{
   // Short upper leaf opened outwards, lower shield fixed to strut.
   cover(.24,.932,.161,[[-.176,0],[.207,-.015],[.209,-.339],[-.124,-.35]],.51);
   cover(.232,.867,.121,[[-.129,0],[.041,.006],[.121,-.212],[.383,-.532],[.278,-.716],[.03,-.858],[-.12,-.816],[-.18,-.418]],.043);
   const pin=p(-.156,.68,.179);
   rod(p(-.609,.967,.264),pin,.031);rod(pin,p(dx,.524,.096),.027,steel);
   if(near){
     rod(p(-.454,.961,spec.parkedWell&&spec.recess?.127:.032),pin,.019);
     for(const y of [.771,.435,.218])rod(p(dx,y,.052),p(.232+(.867-y)*.043,y,.052),.02);
     rod(p(.22,.746,.143),p(.241,.264,-.064),.013);
     rod(p(.235,.893,.112),p(.331,.744,.092),.015);
   }
 }
 if(spec.parkedWell&&spec.recess)return;
 // Conform the gear-down bay liner to the lower airfoil. No subtraction
 // from the clean wing, which is still used with the gear group hidden.
 const a=surfDef(spec.wings[0],k,zN);
 const under=(x,d)=>{
   const u=(x-a.rootX)/(a.tipX-a.rootX),s=surfAt(a,u);
   const q=surfPt(a,u,(s.le-zN+d*k)/s.c,-1);q.x*=sd;q.y-=.013;return q;
 };
 const stations=spec.recess|| (spec.dog?[[.799,5.853,6.342],[1.019,5.68,6.426],[1.334,5.769,6.389],[1.594,5.932,6.31]]
   :spec.fresco?[[.813,4.112,4.912],[1.25,4.103,4.957],[1.725,4.179,4.944],[2.071,4.324,4.893],[2.221,4.435,4.779]]
   :us?[[.723,5.022,5.596],[.91,4.88,5.643],[1.224,4.923,5.599],[1.481,5.139,5.447]]
   :[[.866,3.848,4.433],[1.25,3.809,4.498],[1.68,3.867,4.476],[2.038,3.961,4.451],[2.173,4.039,4.337]]);
 const pts=[],tri=[];
 stations.forEach(([x,d1,d2],i)=>{
   const m=2*i;
   for(const d of [d1,d2])pts.push(...under(x,d).toArray());
   if(i){
     const t=[m-2,m-1,m,m,m-1,m+1];tri.push(...(sd>0?t:t.reverse()));
     if(near)for(const j of [1,2])rod(under(x,stations[i][j]),under(stations[i-1][0],stations[i-1][j]),.012,0x737b79);
   }
   if(near)rod(under(x,d1),under(x,d2),.015,0x737b79);
 });
 const liner=new THREE.BufferGeometry();
 liner.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));liner.setIndex(tri);liner.computeVertexNormals();
 B.add('dark',liner,0x394044);
}

// Aperture sections: station, half-width, sill, crown, longitudinal
// rake at the crown, section exponent. Each row follows the metal rim.
// The host assigns its clear canopy material only to the near pane.
function sweptGlazing(B,s,near,Ei){
 const us=s.sabre,dual=s.trainer;
 const spans=s.dog?[
   [2.236,.097,.691,.726,0,1],[2.429,.24,.715,.843,.037,.971],
   [2.743,.333,.747,1.029,.049,.935],[2.987,.366,.77,1.194,.063,.918],
   [3.157,.393,.782,1.255,.049,.936],[3.41,.408,.792,1.291,.006,.948],
   [3.737,.403,.807,1.283,-.019,.963],[4.116,.378,.809,1.236,-.039,.973],
   [4.479,.324,.824,1.159,-.064,.986],[4.766,.267,.832,1.066,-.088,1],
   [5.017,.22,.852,.979,-.059,1],[5.449,.073,.854,.87,0,1]
 ]:s.fresco?[
   [1.181,.124,.541,.609,0,1],[1.326,.239,.562,.73,.028,.927],
   [1.576,.334,.58,.948,.05,.884],[1.684,.354,.585,1.012,.047,.882],
   [1.849,.378,.589,1.057,.014,.911],[2.077,.392,.599,1.083,.002,.942],
   [2.315,.381,.607,1.068,-.014,.963],[2.503,.36,.623,1.042,-.031,.975],
   [2.732,.33,.639,.98,-.04,.985],[2.964,.277,.66,.911,-.075,1],
   [3.199,.22,.689,.821,-.047,1],[3.408,.134,.69,.747,0,1]
 ]:us?[
   [1.199,.121,.617,.643,.00,1],[1.34,.238,.639,.748,.024,.95],
   [1.606,.325,.668,.937,.038,.91],[1.897,.369,.703,1.123,.028,.92],
   [2.072,.389,.713,1.167,.016,.92],[2.372,.404,.728,1.202,.002,.925],
   [2.727,.395,.745,1.201,-.018,.946],[3.017,.379,.762,1.176,-.04,.952],
   [3.326,.349,.782,1.119,-.078,.981],[3.619,.305,.808,1.038,-.109,1],
   [3.981,.209,.831,.948,-.062,1],[4.355,.113,.829,.856,0,1]
 ]:dual?[
   [1.073,.122,.522,.587,0,.98],[1.247,.25,.537,.708,.018,.92],
   [1.536,.343,.55,.988,.022,.866],[1.634,.362,.559,1.043,.015,.872],
   [1.867,.382,.566,1.067,.022,.91],[2.239,.392,.577,1.084,.046,.92],
   [2.442,.386,.582,1.086,.122,.925],[2.51,.384,.588,1.085,.121,.927],
   [2.798,.381,.605,1.082,.069,.936],[3.095,.37,.623,1.068,.033,.944],
   [3.38,.343,.66,1.031,-.014,.949],[3.585,.317,.726,.983,-.034,.965],
   [3.808,.26,.745,.912,-.022,.989],[4.16,.169,.749,.825,0,1]
 ]:[
   [1.079,.131,.517,.586,0,1],[1.228,.249,.532,.726,.027,.904],
   [1.528,.349,.552,.986,.041,.885],[1.646,.365,.56,1.039,.019,.89],
   [1.789,.385,.562,1.067,0,.917],[2.056,.405,.577,1.096,0,.947],
   [2.301,.406,.586,1.089,-.016,.964],[2.565,.383,.607,1.051,-.029,.98],
   [2.796,.34,.633,.98,-.056,.994],[3.016,.289,.674,.901,-.058,1],
   [3.251,.23,.698,.822,-.029,1],[3.542,.133,.692,.742,0,1]
 ];
 // Keep each bow on an original station. Interpolate the changing sill,
 // crown and rake separately with limited slopes at the tandem divider.
 const V=THREE.Vector3,end=spans.length-1,lastGlass=dual?11:9;
 const N=near?40:24,step=near?5:3, seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 const profile=u=>{
   const i=Math.min(end-1,Math.floor(u)),t=u-i;
   return spans[i].map((a,k)=>{
     const b=spans[i+1][k],d=b-a;
     if(!k||!d)return a+t*d;
     const limited=r=>d*r>0?2*d*r/(d+r):0;
     const m=i?limited(a-spans[i-1][k]):d;
     const n=i+1<end?limited(spans[i+2][k]-b):d;
     return lerp(a,b,t*t*(3-2*t))+t*(1-t)*(m*(1-t)-n*t);
   });
 };
 // Fixed windscreens on the single-seat F Sabres and MiG-15bis.
 // Form the forward lights as separate openings, sharing boundary vertices
 // with the pressed cheeks. The later interceptor and trainer use other bows.
 const pressed=!!s.recess&&!dual;
 const edge=(u)=>us?.368+.016*(u-2):.367+.022*(u-2);
 const pane=(u,v,h=0)=>{
   const [d,w,base,top,rake,e]=profile(u),a=v*Math.PI;
   const x=spow(Math.cos(a),e),y=Math.pow(Math.max(0,Math.sin(a)),e);
   // The centre windscreen is almost planar. Flatten only inside the
   // mullions, blending into the blown sliding hood behind the first bow.
   const f=clamp01(4-u),corner=Math.abs(v-.5);
   const blend=clamp01((.25-corner)*8);
   const flat=lerp(y,1-.052*x*x,f*blend*.91);
   if(pressed&&u<=4){
     const z=d+rake*flat;
     // Flat armoured centre. Blend to the domed sides under the metal posts.
     const slope=(spans[3][3]-spans[0][3])/(spans[3][0]+spans[3][4]-spans[0][0]);
     const line=spans[0][3]+(z-spans[0][0])*slope;
     const k=clamp01((Math.min(v,1-v)-edge(u)+.089)/.095);
     const t=clamp01(u-3);
     const delta=spans[3][3]-spans[3][4]*slope*(1-flat)-(spans[3][2]+(spans[3][3]-spans[3][2])*flat);
     const plane=t>0 ? base+(top-base)*flat+delta*(1-t)**2 : line;
     const dy=lerp(base+(top-base)*flat,plane,k*k*(3-2*k));
     return new V((w+h)*x,dy+h*y,Ei(z));
   }
   return new V((w+h)*x,base+(top-base)*flat+h*y,Ei(d+rake*flat));
 };
 const grid=(rows,mat,col,reverse=false)=>{
   const pos=[],ix=[],n=rows[0].length;
   rows.forEach((row,i)=>row.forEach((p,j)=>{
     pos.push(p.x,p.y,p.z);
     if(i&&j){
       const b=i*n+j,a=b-n-1;
       // Opposite diagonals on either side of the crown keep the left
       // and right edges of a sloped windshield at the same height.
       if(n===N+1&&j>N/2){
         if(reverse)ix.push(a,a+1,b,a,b,b-1);
         else ix.push(a,b,a+1,a,b-1,b);
       }else if(reverse)ix.push(a,a+1,b-1,b-1,a+1,b);
       else ix.push(a,b-1,a+1,b-1,b,a+1);
     }
   }));
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
   // The two tips of a triangular side light each converge at one point.
   // Weld each collapsed row to a single vertex and retain a clean fan.
   if(pressed&&mat==='glass'&&rows[0][0].distanceToSquared(rows[0][1])<1e-15){
     const last=(rows.length-1)*n,one=i=>i<n?0:i>=last?last:i;
     const fan=[];
     for(let i=0;i<ix.length;i+=3){
       const a=one(ix[i]),b=one(ix[i+1]),c=one(ix[i+2]);
       if(a!==b&&b!==c&&a!==c)fan.push(a,b,c);
     }
     g.setIndex(fan);
   }else g.setIndex(ix);
   g.computeVertexNormals();B.add(mat,g,col);
 };
 const skin=(a,b,mat,c)=>grid(seq((b-a)*step,t=>seq(N,v=>pane(lerp(a,b,t),v))),mat,c);
 if(!pressed)skin(0,3,'glass',0x405869);
 skin(3,dual?6:lastGlass,'glass',s.livery.glass);
 if(dual){skin(6,7,'metal',0xa4a9aa);skin(7,11,'glass',0x314a5e)}
 skin(lastGlass,end,'paint');
 const seal=0x39444b,alloy=us?0xa4acae:0x929ea3;
 const bead=(pts,r,c)=>{
   B.add('metal',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length-1,r,near?8:6,false),c);
 };
 const stud=p=>B.add('metal',new THREE.SphereGeometry(.0065,6,5).translate(...p.toArray()),0x575f60);
 // Pressed bows with a wider foot and a recessed rubber seal on either edge.
 for(const i of (dual?[3,6,7,11]:[3,9])){
   const front=i===3,divider=dual&&(i===6||i===7);
   const width=divider?.015:front?(us?.039:.035):us?.031:.026;
   const pt=(v,q,h)=>{
     const foot=1+(divider?.6:1.45)*Math.exp(-Math.min(v,1-v)*26);
     const offset=q*width*foot;
     const span=Math.abs(spans[i+Math.sign(q||1)][0]-spans[i][0]);
     return pane(i+offset/span,v,h);
   };
   const arc=(q,h)=>seq(N,v=>pt(v,q,h));
   grid([arc(-1.12,-.006),arc(-1.12,.008),arc(-.92,.012),arc(.92,.012),arc(1.12,.008),arc(1.12,-.006)],'metal',alloy);
   if(near){
     for(const q of [-1,1])bead(arc(q*1.1,.006),.006,seal);
     if(!divider)for(let k=0;k<21;k++)stud(pt((k+.5)/21,0,.012));
   }
 }
 // The selected Fresco has the rear-looking fairing above the
 // fixed windscreen joint. The opening faces aft, clear of the upper bow.
 if(s.fresco){
   const sections=[[1.688,1.006,.061,1.035],[1.731,1.009,.108,1.106],
     [1.779,1.022,.125,1.154],[1.854,1.038,.129,1.158],[1.908,1.048,.121,1.15]];
   const shell=sections.map(([d,y,w,h])=>seq(near?20:10,f=>{
     const a=f*Math.PI;
     return new V(w*spow(Math.cos(a),.56),y+(h-y)*Math.pow(Math.sin(a),.54),Ei(d));
   }));
   grid(shell,'metal',alloy);
   const back=shell.at(-1);
   const inner=back.map(p=>new V(p.x*.84,1.051+(p.y-1.048)*.838,p.z+.004));
   grid([back,inner],'metal',0x666f70);
   const inset=inner.map(p=>p.clone().add(new V(0,0,.013)));
   grid([inner,inset],'metal',seal);
   grid([inset,inset.map(p=>new V(p.x*.85,1.045,p.z))],'metal',0x33424d);
   if(near)bead(back,.005,0x848e91);
 }
 // Return the cut-off front and aft cross sections into the fuselage.
 const under=(x,d)=>{
   const st=station(s.body,d/s.L);
   return st.y+st.t*Math.pow(1-Math.min(.99,Math.abs(x)/st.w)**st.n,1/st.n);
 };
 for(const i of [0,end]){
   const extra=i===0?-.081:.128;
   const cap=seq(near?6:2,t=>seq(N,v=>{
     const p=pane(i,v),d=spans[i][0]+extra*t;
     p.x*=1-.35*t;p.y=lerp(p.y,under(p.x,d)-.032,t);p.z=Ei(d);return p;
   }));
   grid(cap,'paint',undefined,i===0);
 }
 for(const sd of [-1,1]){
   const at=(u,v=0,h=0)=>pane(u,sd>0?v:1-v,h);
   const skirt=(u,t)=>{
     const p=at(u),d=profile(u)[0];
     const w=(us?.041:.036)*Math.min(1,(u+.1)*.7,(end+.1-u)*.7);
     p.x+=sd*w*(1-(1-t)**2);
     p.y=lerp(p.y,Math.min(p.y-.045,under(p.x,d)-.024),t);
     return p;
   };
   grid(seq(step*end,t=>seq(near?6:3,v=>skirt(t*end,v))),'paint',undefined,sd>0);
   // Fixed central pane, two lateral triangular windows and sill surround.
   if(pressed){
     // Distinct horseshoe on the MiG and shallower peaked Sabre header.
     // u is fore-aft station and v is angle from the lower sill.
     const lip=us?.55:.70, toe=us?1.025:1.155, aft=us?2.79:2.75;
     const nodes=[0,lip,toe,aft,3];
     const stations=[];
     for(let k=0;k<4;k++){
       const a=nodes[k],b=nodes[k+1],m=near?[5,6,22,5][k]:[3,5,18,4][k];
       for(let j=0;j<m;j++)stations.push(lerp(a,b,.5-.5*Math.cos(Math.PI*j/m)));
     }
     stations.push(3);
     const bounds=u=>{
       const z=clamp01((u-toe)/(aft-toe));
       const nose=Math.sqrt(Math.max(0,1-Math.pow(clamp01(1-z/(us?.20:.24)),2)));
       const tail=Math.sqrt(Math.max(0,1-Math.pow(clamp01(1-(1-z)/.094),2)));
       const spread=nose*tail;
       const step=us?.018:.024;
       const cut=edge(u)-step;
       const low=(us?.047:.062)+.043*(1-z)**3;
       const center=lerp(low,cut,.38+.12*z);
       const a=lerp(center,low,spread),b=lerp(center,cut,spread);
       const round=Math.sqrt(Math.max(0,1-Math.pow(clamp01((lip+.24-u)/.24),2)));
       const top=Math.sqrt(Math.max(0,1-Math.pow(clamp01((u-2.21)/(aft-2.21)),2)));
       const outer=edge(u)+step+(us?.012:.018)*(1-round)+(us?.038:.058)*(1-top);
       return [a,b,outer];
     };
     const band=(lo,hi,n,mat,col,depth)=>{
       const rows=stations.slice(lo,hi+1).map(u=>seq(n,t=>{
         const [a,b,c]=bounds(u);
         const v=lerp([0,a,b,c][depth],[a,b,c,.5][depth],t);
         const rise=mat==='glass'?.001:.009;
         return at(u,v,rise);
       }));
       grid(rows,mat,col,sd<0);
     };
     const last=stations.length-1,tip=stations.indexOf(toe),heel=stations.indexOf(aft),foot=stations.indexOf(lip);
     const n=near?12:10;
     band(0,last,n,'metal',alloy,0);
     band(tip,heel,n+4,'glass',0x384e5f,1);
     band(0,last,n,'metal',alloy,2);
     band(0,foot,n,'metal',alloy,3);
     band(foot,heel,n,'glass',0x455b69,3);
     band(heel,last,n,'metal',alloy,3);
     // Short returns close the offset from the raised frame to the glazing.
     const gasket=(points,reverse)=>{
       grid([points.map(([u,v])=>at(u,v,.009)),points.map(([u,v])=>at(u,v,.001))],'metal',seal,reverse);
       bead(points.map(([u,v])=>at(u,v,.008)),near?.005:.006,seal);
     };
     for(let k=0;k<3;k++){
       const arr=stations.slice(k===2?foot:tip,heel+1);
       gasket(arr.map(u=>[u,bounds(u)[k]]),sd<0? k===1:k!==1);
     }
     gasket(seq(n,t=>[lip,lerp(bounds(lip)[2],.5,t)]),sd>0);
     gasket(seq(n,t=>[aft,lerp(bounds(aft)[2],.5,t)]),sd<0);
     if(near){
       for(const u of [.85,1.13,1.44,1.76,2.07,2.38,2.68]){
         const [,b,c]=bounds(u);
         stud(at(u,(Math.max(b,edge(u)-.02)+c)/2,.010));
       }
       for(let i=0;i<4;i++)stud(at(lip-.11,.5-(i+.5)*.036,.01));
       for(const u of [1.38,1.73,2.08,2.43,2.7])stud(at(u,.036,.01));
     }
   }else{
   const post=t=>at(3*t,.375,.007);
   // Fair the exposed edge across the foot of the windscreen.
   bead(seq(N/2,t=>at(0,t*.5,.003)),.013,alloy);
   bead(seq(3*step,post),us?.017:.019,alloy);
   if(near){
     for(const dv of [-.018,.018])bead(seq(15,t=>at(t*3,.375+dv,.004)),.005,seal);
   }
   }
   const sill=(u,t)=>{
     const ramp=dual?(Math.exp(-Math.abs(u-6)*3)+Math.exp(-Math.abs(u-7)*3))*.037:0;
     const rise=(.026+ramp+(us?.018:.033)*Math.exp(-Math.abs(u-3)*2.9));
     return at(u,rise*t,.011);
   };
   const row=t=>seq(step*lastGlass,f=>sill(lerp(pressed?3:0,lastGlass,f),t));
   grid([row(0),row(.5),row(1)],'metal',alloy,sd<0);
   bead(row(0),.012,alloy);
   bead(row(1),near?.006:.008,seal);
   if(near){
     for(let i=pressed?3:0;i<lastGlass;i++)for(const a of [.25,.75])stud(sill(i+a,.5));
     const slide=t=>{
       const u=lerp(dual?7.1:3.14,lastGlass-.12,t),p=skirt(u,.27);
       p.y=profile(u)[2]-.032;return p;
     };
     bead(seq(36,slide),.011,seal);
     bead(seq(36,t=>slide(t).add(new V(sd*.006,.004,0))),.006,0xbcc5c4);
     if(dual){
       // Forward half is side-hinged. Only the instructor hood has a runner.
       const foot=t=>at(lerp(3.12,5.95,t),.006,.022);
       bead(seq(21,foot),.008,seal);
       for(const u of [7.69,9.61]){
         const p=at(u,0,.013);
         B.add('metal',new THREE.BoxGeometry(.03,.042,.084).translate(p.x,p.y-.017,p.z),0x8a9398);
       }
     }
     if(dual&&sd<0)for(const u of [3.64,5.5]){
       const p=at(u,0,.014);
       B.add('metal',new THREE.BoxGeometry(.027,.06,.076).translate(p.x,p.y-.008,p.z),0x727e83);
       for(let k=-1;k<=1;k++){
         const a=p.clone().add(new V(sd*.012,-.011,k*.034));
         B.add('metal',cylBetween(a.clone().setZ(a.z-.016),a.clone().setZ(a.z+.016),.014,.014,9),k?0xaab1af:0x646e71);
       }
     }
   }
 }
}

// Parked exterior only. Clip the belly against a convex vertical opening.
// Interpolate vertex colours and normals on crossing edges, then extend
// the actual rim segments to the inner roof (including the root fillet).
function openWell(group,spec,sd,tools,ctx,nose=false){
 const {near,zN,Ei,k}=tools,us=spec.sabre;
 const stations=nose?spec.noseWell:spec.recess;
 const roof=nose?(us?-.474:-.457):us?-.583:.049;
 const poly=stations.map(([x,d])=>[x,d]);
 for(const [x,,d] of [...stations].reverse())poly.push([x,d]);
 const planes=poly.map(([x,d],i)=>{
   const [X,D]=poly[(i+1)%poly.length],l=Math.hypot(X-x,D-d);
   return p=>((X-x)*((zN-p[2])/k-d)-(D-d)*(sd*p[0]-x))/l;
 });
 const xMin=stations[0][0],xMax=stations.at(-1)[0],zMin=Ei(Math.max(...stations.map(x=>x[2]))),zMax=Ei(Math.min(...stations.map(x=>x[1])));
 const walls=[],edges=[],covers=[];
 const project=p=>new THREE.Vector3(p[0],p[1],p[2]);
 const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<1e-7;
 const cutter=[p=>roof-p[1],...planes];
 function cut(o){
   const g=o.geometry,P=g.attributes.position,idx=g.index;
   const keys=['position','normal','color'];
   const attrs=keys.map(key=>g.attributes[key]);
   if(!attrs.every(a=>a&&a.itemSize===3))return;
   const arrays=attrs.map(a=>Array.from(a.array)),out=[],lidSkin=[];
   let changed=false;
   const read=i=>[...attrs.flatMap(a=>[a.getX(i),a.getY(i),a.getZ(i)]),i];
   function push(v){
     if(v[9]!=null)return v[9];
     const m=arrays[0].length/3;
     for(let j=0;j<3;j++)arrays[j].push(...v.slice(3*j,3*j+3));
     v[9]=m;return m;
   }
   for(let i=0;i<(idx?.count||P.count);i+=3){
     const tri=idx?[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]:[i,i+1,i+2];
     if(tri.every(j=>sd*P.getX(j)<xMin)||tri.every(j=>sd*P.getX(j)>xMax)||
       tri.every(j=>P.getZ(j)<zMin)||tri.every(j=>P.getZ(j)>zMax)||
       tri.every(j=>P.getY(j)>roof)){out.push(...tri);continue}
     let core=tri.map(read);
     const offcuts=[];
     for(const f of cutter){
       const inside=[],outside=[];
       for(let j=0;j<core.length;j++){
         const a=core[j],b=core[(j+1)%core.length],A=f(a),B=f(b);
         (A>=0?inside:outside).push(a);
         if((A<0)!==(B<0)){
           const v=a.slice(0,9).map((x,h)=>x+(b[h]-x)*A/(A-B));
           const n=Math.hypot(...v.slice(3,6))||1;
           for(let h=3;h<6;h++)v[h]/=n;
           inside.push(v);outside.push(v);
         }
       }
       if(outside.length>=3)offcuts.push(outside);
       core=inside;if(core.length<3)break;
     }
     if(core.length<3){out.push(...tri);continue}
     changed=true;
     if(spec.liveDoors && o.name==='paint')for(let j=2;j<core.length;j++)lidSkin.push(core[0],core[j-1],core[j]);
     for(const ring of offcuts){
       for(let j=2;j<ring.length;j++){
         const a=ring[0],b=ring[j-1],c=ring[j];
         if(!same(a,b)&&!same(b,c)&&!same(c,a))out.push(push(a),push(b),push(c));
       }
     }
     if(o.name==='paint')for(let j=0;j<core.length;j++){
       const a=core[j],b=core[(j+1)%core.length];
       if(same(a,b)||!planes.some(f=>Math.abs(f(a))+Math.abs(f(b))<1e-6))continue;
       const p=project(a),q=project(b),P=p.clone().setY(roof),Q=q.clone().setY(roof);
       walls.push(p,q,P,q,Q,P);edges.push([p,q]);
     }
   }
   if(changed){
     const h=new THREE.BufferGeometry();
     keys.forEach((key,i)=>h.setAttribute(key,new THREE.Float32BufferAttribute(arrays[i],3)));
     h.setIndex(out);h.computeBoundingSphere();o.geometry=h;
     if(lidSkin.length){
       const skin=new THREE.BufferGeometry();
       keys.forEach((key,i)=>skin.setAttribute(key,new THREE.Float32BufferAttribute(lidSkin.flatMap(v=>v.slice(i*3,i*3+3)),3)));
       const panel=new THREE.Mesh(skin,o.material);
       panel.userData.role='wellCover';panel.visible=false;
       panel.name='well-cover';skin.computeBoundingBox();
       const anchor=skin.boundingBox.getCenter(new THREE.Vector3());
       anchor.x=sd>0?skin.boundingBox.max.x:skin.boundingBox.min.x;
       skin.translate(-anchor.x,-anchor.y,-anchor.z);
       panel.position.copy(anchor);panel.userData.side=sd;
       covers.push(panel);
     }
   }
 }
 function visit(o){
   if(o.name==='gear'||o.name==='noz'||o.name==='canopy'||o.name.startsWith('well-'))return;
   if(o.isMesh)cut(o);
   else for(const child of o.children)visit(child);
 }
 visit(group);
 for(const cover of covers)group.add(cover);
 if(!walls.length)throw Error('Missing well cut '+spec.id);
 const well=new THREE.Group();well.name=nose?'nose-bay':'well-'+(sd>0?'right':'left');
 group.add(well);
 const B=new Bucket(ctx);
 const at=(x,d,y=roof)=>new THREE.Vector3(sd*x,y,Ei(d));
 const ring=poly.map(([x,d])=>at(x,d));
 const center=ring.reduce((a,b)=>a.add(b),new THREE.Vector3()).multiplyScalar(1/ring.length);
 const surfaces=(pts,color)=>{
   const g=new THREE.BufferGeometry().setFromPoints(pts);
   g.computeVertexNormals();B.add('metal',g,color);
 };
 const lid=[];
 ring.forEach((p,i)=>{const q=ring[(i+1)%ring.length];lid.push(center,sd>0?q:p,sd>0?p:q)});
 surfaces(lid,0x48575b);surfaces(walls,0x69767b);
 const bar=(p,q,r,col=0x919c9f)=>{
   if(p.distanceTo(q)>.0001)B.add('metal',cylBetween(p,q,r,r,near?9:5),col);
 };
 if(nose){
   // Bearing blocks bridge the skin opening to the upper trunnion.
   const {zf,attachY}=spec.gear.nose, W=xMax-.023, H=roof-.012;
   const block=(x,d,y,w,h,l,col)=>B.add('metal',new THREE.BoxGeometry(w,h,l).translate(...at(x,d,y).toArray()),col);
   bar(at(-W,zf,attachY),at(W,zf,attachY),.034,0x97a2a3);
   for(const side of [-1,1]){
     const x=side*.078;
     block(x,zf,(roof+attachY)*.5,.038,roof-attachY+.016,.102,0x7b878d);
     bar(at(x-.018,zf,attachY),at(x+.018,zf,attachY),.046,0x637177);
     if(us){
       const hinge=at(side*.083,.591,-.559);
       bar(hinge,at(side*.083,.591),.016,0x8f9a9a);
       bar(at(side*.062,.591,-.559),at(side*.103,.591,-.559),.021);
     }else for(const d of [.722,1.092]){
       bar(at(side*.127,d,-.505),at(side*.127,d),.015);
       bar(at(side*.127,d,-.505),at(side*.14,d,-.505),.019);
     }
     const first=us?.626:.66,last=us?1.709:1.224;
     block(side*W,(first+last)/2,H,.021,.033,last-first,0x7e898d);
     if(near){
       for(const d of (us?[.71,1.102,1.434,1.667]:[.686,.872,1.058,1.208])){
         bar(at(side*W,d,H),at(side*W,d,roof-.072),.012);
         bar(at(side*W,d,roof-.064),at(side*xMax,d,roof-.064),.017,0x616d72);
       }
       const a=side*(W-.021);
       bar(at(a,first,H),at(a,last,H),.008,side>0?0x303d45:0xb6bdb9);
     }
   }
   if(!us){
     const pin=at(0,1.058,-.530);
     bar(pin,at(0,1.058),.029);
     bar(at(-W,1.058,-.53),at(W,1.058,-.53),.019);
   }
   if(near){
     for(const [p,q] of edges)bar(p,q,.005,0x89969b);
     for(const d of (us?[.665,1.024,1.348,1.606,1.739]:[.608,.934,1.174,1.285])){
       block(0,d,H,2*W,.021,.024,0x778289);
       for(const x of [-.065,.065])bar(at(x,d,H),at(x,d,H-.016),.011,0xb9bfb9);
     }
   }
 }else{
 const x=spec.gear.main.x,d=spec.gear.main.zf;
 const boss=at(x,d,spec.gear.main.attachY-.023);
 bar(boss,at(x,d,roof+.008),.076,0x586268);
 bar(at(x-.109,d,roof-.028),at(x+.109,d,roof-.028),.041);
 if(near){
   for(const [p,q] of edges)bar(p,q,.006,0x8a9699);
   for(const [x,a,b] of stations.slice(1,-1)){
     const i=stations.findIndex(st=>st[0]===x);
     if(i%2===0)continue;
     const y=roof-.013;
     bar(at(x,a,y),at(x,b,y),.016,0x899496);
     for(const r of [.025,-.025])bar(at(x+r,a),at(x+r,b),.006);
   }
   for(const [ratio,color] of [[.13,0x303940],[.193,0xa2aba9]]){
     const run=stations.map(([x,a,b])=>at(x,a+ratio*(b-a),roof-.037));
     for(let i=1;i<run.length;i++)bar(run[i-1],run[i],.009,color);
     for(const p of run.slice(1,-1))bar(p,p.clone().setY(roof),.014,0x7f8783);
   }
   // Aft stiffener with pressed openings. Vary the flange width along the sweep.
   const rail=stations.map(([x,a,b])=>at(x,a+.79*(b-a),roof-.014));
   for(let i=1;i<rail.length;i++)bar(rail[i-1],rail[i],.017,0x788486);
   for(let i=1;i<rail.length-1;i++){
     const p=rail[i].clone();
     bar(p,p.clone().setY(roof-.036),.029,0x99a2a3);
     bar(p,p.clone().setY(roof-.038),.013,0x323f44);
   }
 }
 // Keep the diagonal brace captive in both resolutions.
 const anchor=us?at(.92,5.036,-.647):at(1.31,4.066,.01);
 bar(anchor,anchor.clone().setY(roof+.003),.047,0x788289);
 bar(anchor,at(x,d,roof-.034),.017);
 if(near){
   bar(anchor.clone().add(new THREE.Vector3(0,0,-.064)),anchor.clone().add(new THREE.Vector3(0,0,.064)),.024);
   if(!us){
     const aft=at(1.465,4.203,.004);
     bar(aft,aft.clone().setY(roof+.002),.036,0x737e81);
     bar(aft.clone().add(new THREE.Vector3(-.047,0,0)),aft.clone().add(new THREE.Vector3(.047,0,0)),.018);
     bar(aft,anchor,.014,0x879294);
   }
   const pad=us?at(.861,4.887):at(1.16,4.018);
   B.add('metal',new THREE.BoxGeometry(.103,.027,.155).translate(pad.x,roof-.012,pad.z),0x687578);
   for(const f of [-1,1]){
     const p=pad.clone().setZ(pad.z+f*.039);
     bar(p,p.clone().setY(roof-.045),.019,0xadb5ad);
     bar(p.clone().setY(roof-.04),at(us?.89:1.191,us?4.697:3.72,roof-.034),.007,0x454d4d);
   }
 }
 }
 B.build(well);
 well.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.side=THREE.DoubleSide}});
}
