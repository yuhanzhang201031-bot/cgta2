// Headless preview renderer for the new jets (no browser, no GPU).
// Builds each aircraft with src/buildJet.js, then rasterises the triangles in
// software: z-buffer, perspective-correct interpolation of normals and vertex
// colours, a key-light shadow map, sky/ground ambient, Blinn specular and a
// depth-edge outline. It is a check tool, not the game's renderer: WebGL in the
// game will look different (textures, tone mapping, real shadows).
// Usage: node tools/render.mjs <outDir> [id ...]
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import { buildJet } from '../src/buildJet.js';
import { SPECS } from '../src/specs.js';

const out = process.argv[2] || 'previews';
const only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });

const W = 900, H = 560, SS = 2, RW = W * SS, RH = H * SS;
const VIEWS = [
  { name: 'hero', az: 38, el: 16, fov: 28, ground: true },
  { name: 'rear', az: 218, el: 20, fov: 28, ground: true },
  { name: 'side', az: 90, el: 0, fov: 10, ground: false },
  { name: 'top', az: 0, el: 89.9, fov: 10, ground: false, up: [1, 0, 0] },
  { name: 'front', az: 0, el: 4, fov: 12, ground: false },
  { name: 'below', az: 150, el: -32, fov: 26, ground: false },
];
const KEY = new THREE.Vector3(-.45, .82, .38).normalize(), FILL = new THREE.Vector3(.6, .25, -.6).normalize();
const SKY = new THREE.Color(0x9fc3e0), GND = new THREE.Color(0xaaa596);

function collect(root) {
  root.updateMatrixWorld(true);
  const tris = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    let vis = true; o.traverseAncestors(a => { if (!a.visible) vis = false; }); if (!vis || !o.visible) return;
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, idx = g.index;
    const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), cnt = idx ? idx.count : p.count;
    const m = o.material, kind = m.isMeshBasicMaterial ? 1 : 0, rough = m.roughness ?? 1, metal = m.metalness ?? 0;
    const V = new THREE.Vector3(), N = new THREE.Vector3();
    for (let t = 0; t < cnt; t += 3) {
      const tri = { p: [], n: [], c: [], kind, rough, metal };
      for (let k = 0; k < 3; k++) {
        const i = idx ? idx.getX(t + k) : t + k;
        V.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); tri.p.push(V.x, V.y, V.z);
        N.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); tri.n.push(N.x, N.y, N.z);
        if (c) tri.c.push(c.getX(i), c.getY(i), c.getZ(i)); else tri.c.push(.7, .7, .7);
      }
      tris.push(tri);
    }
  });
  return tris;
}

// orthographic shadow map along the key light
function shadowMap(tris, box) {
  const S = 1400, f = KEY.clone().negate(), up = Math.abs(f.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const r = new THREE.Vector3().crossVectors(up, f).normalize(), u = new THREE.Vector3().crossVectors(f, r);
  const c = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() * .62;
  const depth = new Float32Array(S * S).fill(Infinity);
  const toL = (x, y, z) => { const dx = x - c.x, dy = y - c.y, dz = z - c.z; return [(dx * r.x + dy * r.y + dz * r.z) / rad * .5 * S + S / 2, (dx * u.x + dy * u.y + dz * u.z) / rad * .5 * S + S / 2, dx * f.x + dy * f.y + dz * f.z]; };
  for (const t of tris) {
    const a = toL(t.p[0], t.p[1], t.p[2]), b = toL(t.p[3], t.p[4], t.p[5]), d = toL(t.p[6], t.p[7], t.p[8]);
    const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), maxx = Math.min(S - 1, Math.ceil(Math.max(a[0], b[0], d[0])));
    const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), maxy = Math.min(S - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(area) < 1e-9) continue;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5;
      const w0 = ((b[0] - px) * (d[1] - py) - (b[1] - py) * (d[0] - px)) / area, w1 = ((d[0] - px) * (a[1] - py) - (d[1] - py) * (a[0] - px)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * a[2] + w1 * b[2] + w2 * d[2], i = y * S + x; if (z < depth[i]) depth[i] = z;
    }
  }
  return (x, y, z, bias) => { // fraction lit, 3x3 PCF
    const l = toL(x, y, z); let lit = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const X = Math.floor(l[0]) + ox * 1.5 | 0, Y = Math.floor(l[1]) + oy * 1.5 | 0;
      if (X < 0 || Y < 0 || X >= S || Y >= S) { lit++; continue; }
      lit += l[2] - bias <= depth[Y * S + X] ? 1 : 0;
    }
    return lit / 9;
  };
}

function render(tris, box, groundY, view) {
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), rad = size.length() * .5;
  const az = view.az * Math.PI / 180, el = view.el * Math.PI / 180;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const fovr = view.fov * Math.PI / 180, dist = rad / Math.sin(fovr / 2) * (view.name === 'hero' || view.name === 'rear' || view.name === 'below' ? .86 : .78);
  const eye = c.clone().addScaledVector(dir, dist), fwd = c.clone().sub(eye).normalize();
  const upw = view.up ? new THREE.Vector3(...view.up) : Math.abs(fwd.y) > .99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(fwd, upw).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
  // fit: project every vertex, then pick focal length and centre so the model fills the frame
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity; const T = new THREE.Vector3();
  for (const t of tris) for (let k = 0; k < 3; k++) { T.set(t.p[k * 3] - eye.x, t.p[k * 3 + 1] - eye.y, t.p[k * 3 + 2] - eye.z); const z = T.dot(fwd), X = T.dot(right) / z, Y = T.dot(up) / z;
    if (X < mnx) mnx = X; if (X > mxx) mxx = X; if (Y < mny) mny = Y; if (Y > mxy) mxy = Y; }
  const fill = view.ground ? .8 : .88, f = Math.min(RW * fill / (mxx - mnx), RH * fill / (mxy - mny));
  const CX = RW / 2 - f * (mnx + mxx) / 2, CY = RH / 2 + f * (mny + mxy) / 2;
  const zb = new Float32Array(RW * RH).fill(Infinity), col = new Float32Array(RW * RH * 3);
  const shade = shadowMap(tris, box);
  // background + ground
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const i = y * RW + x, t = y / RH;
    let r = lerp(.56, .86, t), g = lerp(.7, .9, t), b = lerp(.86, .95, t);
    if (view.ground) {
      const dx = (x + .5 - CX) / f, dy = -(y + .5 - CY) / f;
      const rd = fwd.clone().addScaledVector(right, dx).addScaledVector(up, dy);
      if (rd.y < -1e-5) {
        const s = (groundY - eye.y) / rd.y;
        if (s > 0) {
          const hx = eye.x + rd.x * s, hz = eye.z + rd.z * s, dd = s * rd.length();
          const lit = shade(hx, groundY, hz, .05), grid = (Math.abs(((hx % 4) + 4) % 4 - 2) < .03 || Math.abs(((hz % 4) + 4) % 4 - 2) < .03) ? .94 : 1;
          const fade = Math.min(1, Math.exp(-dd / (rad * 9)));
          const gr = .5 * grid * (.62 + .38 * lit), gg = .5 * grid * (.62 + .38 * lit), gb = .48 * grid * (.62 + .38 * lit);
          r = lerp(r, gr, fade); g = lerp(g, gg, fade); b = lerp(b, gb, fade);
          zb[i] = dd * 1.0001;
        }
      }
    }
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  const P = new THREE.Vector3(), Nn = new THREE.Vector3(), Hh = new THREE.Vector3(), Vv = new THREE.Vector3();
  for (const t of tris) {
    const s = [];
    for (let k = 0; k < 3; k++) {
      P.set(t.p[k * 3] - eye.x, t.p[k * 3 + 1] - eye.y, t.p[k * 3 + 2] - eye.z);
      const z = P.dot(fwd); if (z < .05) { s.length = 0; break; }
      s.push([CX + P.dot(right) / z * f, CY - P.dot(up) / z * f, z]);
    }
    if (s.length < 3) continue;
    const [a, b, d] = s, area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(area) < 1e-9) continue;
    const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), maxx = Math.min(RW - 1, Math.ceil(Math.max(a[0], b[0], d[0])));
    const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), maxy = Math.min(RH - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5;
      let l0 = ((b[0] - px) * (d[1] - py) - (b[1] - py) * (d[0] - px)) / area, l1 = ((d[0] - px) * (a[1] - py) - (d[1] - py) * (a[0] - px)) / area, l2 = 1 - l0 - l1;
      if (l0 < 0 || l1 < 0 || l2 < 0) continue;
      let q0 = l0 / a[2], q1 = l1 / b[2], q2 = l2 / d[2]; const qs = q0 + q1 + q2; const z = 1 / qs; q0 /= qs; q1 /= qs; q2 /= qs;
      const i = y * RW + x; if (z >= zb[i]) continue; zb[i] = z;
      const cr = q0 * t.c[0] + q1 * t.c[3] + q2 * t.c[6], cg = q0 * t.c[1] + q1 * t.c[4] + q2 * t.c[7], cb = q0 * t.c[2] + q1 * t.c[5] + q2 * t.c[8];
      if (t.kind === 1) { col[i * 3] = cr; col[i * 3 + 1] = cg; col[i * 3 + 2] = cb; continue; }
      P.set(q0 * t.p[0] + q1 * t.p[3] + q2 * t.p[6], q0 * t.p[1] + q1 * t.p[4] + q2 * t.p[7], q0 * t.p[2] + q1 * t.p[5] + q2 * t.p[8]);
      Nn.set(q0 * t.n[0] + q1 * t.n[3] + q2 * t.n[6], q0 * t.n[1] + q1 * t.n[4] + q2 * t.n[7], q0 * t.n[2] + q1 * t.n[5] + q2 * t.n[8]).normalize();
      Vv.copy(eye).sub(P).normalize(); if (Nn.dot(Vv) < 0) Nn.negate();
      const lit = shade(P.x, P.y, P.z, .06);
      const ndl = Math.max(0, Nn.dot(KEY)) * lit, ndf = Math.max(0, Nn.dot(FILL));
      const hemi = Nn.y * .5 + .5, amb = [lerp(GND.r, SKY.r, hemi), lerp(GND.g, SKY.g, hemi), lerp(GND.b, SKY.b, hemi)];
      const metal = t.metal, rough = t.rough, kd = 1 - metal * .55;
      Hh.copy(KEY).add(Vv).normalize();
      const shin = Math.min(400, Math.max(4, 2 / Math.max(.02, rough * rough * rough) - 2));
      const sp = Math.pow(Math.max(0, Nn.dot(Hh)), shin) * lit * (1 - rough) * 1.4;
      const rfy = (2 * Nn.dot(Vv) * Nn.y - Vv.y) * .5 + .5, env = (metal * .5 + (1 - rough) * .12);
      const sc = [lerp(.04, cr, metal), lerp(.04, cg, metal), lerp(.04, cb, metal)];
      const out3 = [cr, cg, cb].map((cc, j) => cc * kd * (amb[j] * .62 + 1.05 * ndl + .22 * ndf) + sc[j] * sp * 3 + env * lerp(GND[['r', 'g', 'b'][j]], SKY[['r', 'g', 'b'][j]], rfy) * sc[j] * 2.2);
      col[i * 3] = out3[0]; col[i * 3 + 1] = out3[1]; col[i * 3 + 2] = out3[2];
    }
  }
  // depth-edge outline (model silhouettes and creases)
  const outc = new Float32Array(col);
  for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) {
    const i = y * RW + x, z = zb[i]; if (!isFinite(z)) continue;
    let m = 0; for (const j of [i - 1, i + 1, i - RW, i + RW]) { const zz = zb[j]; const dz = isFinite(zz) ? Math.abs(zz - z) / z : 1; if (dz > m) m = dz; }
    if (m > .012) { const k = Math.min(.42, (m - .012) * 14); for (let j = 0; j < 3; j++) outc[i * 3 + j] *= 1 - k; }
  }
  // downsample + tone
  const png = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const i = ((y * SS + sy) * RW + x * SS + sx) * 3; r += outc[i]; g += outc[i + 1]; b += outc[i + 2]; }
    const n = SS * SS, tm = v => Math.round(255 * Math.pow(Math.min(1, (v / n) / (1 + (v / n) * .08)), 1 / 2.2));
    const o = (y * W + x) * 4; png.data[o] = tm(r); png.data[o + 1] = tm(g); png.data[o + 2] = tm(b); png.data[o + 3] = 255;
  }
  return png;
}
function lerp(a, b, t) { return a + (b - a) * t; }

const stats = [];
for (const spec of SPECS) {
  if (only.length && !only.includes(spec.id)) continue;
  const variants = [{ suffix: '', opts: {} }];
  if (spec.wings?.some(w => w.swing)) variants.push({ suffix: '-swept', opts: { sweep: spec.wings.find(w => w.swing).swing.max }, views: ['top', 'hero'] });
  for (const v of variants) {
    const built = buildJet(spec, v.opts), tris = collect(built.near);
    const box = new THREE.Box3().setFromObject(built.near);
    const air = built.root.userData.air;
    for (const view of VIEWS) {
      if (v.views && !v.views.includes(view.name)) continue;
      const png = render(tris, box, air.groundY, view);
      fs.writeFileSync(`${out}/${spec.id}${v.suffix}-${view.name}.png`, PNG.sync.write(png));
    }
    if (!v.suffix) {
      stats.push({ id: spec.id, name: spec.name, nameZh: spec.nameZh, trisNear: air.tris.near, trisFar: air.tris.far, fitScale: +air.k.toFixed(3),
        built: { length: +air.size.length.toFixed(2), span: +air.size.span.toFixed(2), height: +air.size.height.toFixed(2) }, real: spec.real });
      // far LOD hero for comparison
      const far = built.root.children.find(c => c.name === 'far'); far.visible = true;
      const ft = collect(far), fb = new THREE.Box3().setFromObject(far);
      fs.writeFileSync(`${out}/${spec.id}-far-hero.png`, PNG.sync.write(render(ft, fb, air.groundY, VIEWS[0])));
    }
    console.log('rendered', spec.id + v.suffix);
  }
}
fs.writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
