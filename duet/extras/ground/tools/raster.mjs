// Software rasteriser for headless previews (no browser / GPU here).
// Collects Mesh and InstancedMesh triangles (vertex colour x material colour x instance colour),
// renders with a key-light shadow map, sky/ground ambient, Blinn specular and a depth outline.
// It is a checking tool, not the game's renderer: textures, tone mapping and real shadows differ in game.
// Adapted from the approach in steel-horizon/new-jets/tools/render.mjs (not modified).
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';

const lerp = (a, b, t) => a + (b - a) * t;
export const KEY = new THREE.Vector3(-.45, .82, .38).normalize();

export function collect(roots, { skipRole, paintHex = 0x76704f } = {}) {
  const P = [], N = [], C = [], K = [];
  const V = new THREE.Vector3(), Nn = new THREE.Vector3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4(), nm = new THREE.Matrix3(), col = new THREE.Color(), ic = new THREE.Color();
  for (const root of [].concat(roots)) {
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh) return;
      let vis = o.visible; o.traverseAncestors(a => { if (!a.visible) vis = false; }); if (!vis) return;
      if (skipRole && skipRole(o)) return;
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, idx = g.index;
      if (!p) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const m = mats[0] || {}; let mc = m.color ? m.color : col.set(1, 1, 1);
      if (m.map && mc.r > .95 && mc.g > .95 && mc.b > .95) mc = col.setHex(paintHex);
      const kind = m.isMeshBasicMaterial ? 1 : 0, metal = m.metalness ?? 0;
      if (m.transparent && (m.opacity ?? 1) < .3) return;
      const cnt = idx ? idx.count : p.count, inst = o.isInstancedMesh ? o.count : 1;
      for (let k = 0; k < inst; k++) {
        M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, IM); M.multiply(IM); }
        nm.getNormalMatrix(M);
        if (o.isInstancedMesh && o.instanceColor) o.getColorAt(k, ic); else ic.set(1, 1, 1);
        for (let t = 0; t < cnt; t++) {
          const i = idx ? idx.getX(t) : t;
          V.fromBufferAttribute(p, i).applyMatrix4(M); P.push(V.x, V.y, V.z);
          if (n) Nn.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); else Nn.set(0, 1, 0);
          N.push(Nn.x, Nn.y, Nn.z);
          const r = (c ? c.getX(i) : 1) * mc.r * ic.r, gg = (c ? c.getY(i) : 1) * mc.g * ic.g, b = (c ? c.getZ(i) : 1) * mc.b * ic.b;
          C.push(r, gg, b); if (t % 3 === 0) K.push(kind + (metal > .4 ? 2 : 0));
        }
      }
    });
  }
  return { p: Float32Array.from(P), n: Float32Array.from(N), c: Float32Array.from(C), k: Uint8Array.from(K) };
}

function bounds(T) { const b = new THREE.Box3(); const v = new THREE.Vector3(); for (let i = 0; i < T.p.length; i += 3) b.expandByPoint(v.set(T.p[i], T.p[i + 1], T.p[i + 2])); return b; }

function shadowMap(T, box) {
  const S = 1600, f = KEY.clone().negate(), up = new THREE.Vector3(0, 0, 1);
  const r = new THREE.Vector3().crossVectors(up, f).normalize(), u = new THREE.Vector3().crossVectors(f, r);
  const c = box.getCenter(new THREE.Vector3()), rad = Math.max(1, box.getSize(new THREE.Vector3()).length() * .62);
  const depth = new Float32Array(S * S).fill(Infinity);
  const L = new Float32Array(T.p.length);
  for (let i = 0; i < T.p.length; i += 3) { const dx = T.p[i] - c.x, dy = T.p[i + 1] - c.y, dz = T.p[i + 2] - c.z; L[i] = (dx * r.x + dy * r.y + dz * r.z) / rad * .5 * S + S / 2; L[i + 1] = (dx * u.x + dy * u.y + dz * u.z) / rad * .5 * S + S / 2; L[i + 2] = dx * f.x + dy * f.y + dz * f.z; }
  for (let t = 0; t < T.p.length; t += 9) {
    const ax = L[t], ay = L[t + 1], az = L[t + 2], bx = L[t + 3], by = L[t + 4], bz = L[t + 5], dx = L[t + 6], dy = L[t + 7], dz = L[t + 8];
    const area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax); if (Math.abs(area) < 1e-9) continue;
    const minx = Math.max(0, Math.floor(Math.min(ax, bx, dx))), maxx = Math.min(S - 1, Math.ceil(Math.max(ax, bx, dx)));
    const miny = Math.max(0, Math.floor(Math.min(ay, by, dy))), maxy = Math.min(S - 1, Math.ceil(Math.max(ay, by, dy)));
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5;
      const w0 = ((bx - px) * (dy - py) - (by - py) * (dx - px)) / area, w1 = ((dx - px) * (ay - py) - (dy - py) * (ax - px)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * az + w1 * bz + w2 * dz, i = y * S + x; if (z < depth[i]) depth[i] = z;
    }
  }
  const toL = (x, y, z) => { const dx = x - c.x, dy = y - c.y, dz = z - c.z; return [(dx * r.x + dy * r.y + dz * r.z) / rad * .5 * S + S / 2, (dx * u.x + dy * u.y + dz * u.z) / rad * .5 * S + S / 2, dx * f.x + dy * f.y + dz * f.z]; };
  return (x, y, z, bias) => { const l = toL(x, y, z); let lit = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const X = Math.floor(l[0]) + ox | 0, Y = Math.floor(l[1]) + oy | 0; if (X < 0 || Y < 0 || X >= S || Y >= S) { lit++; continue; } lit += l[2] - bias <= depth[Y * S + X] ? 1 : 0; } return lit / 9; };
}

/** view: {az, el (deg), fov (deg), ground:boolean, target?:[x,y,z], dist?:number, fit?:number, up?} */
export function render(T, view, { W = 960, H = 600, SS = 2, groundY = 0, box: forcedBox, shadowBox } = {}) {
  const RW = W * SS, RH = H * SS;
  const box = forcedBox || bounds(T);
  const c = view.target ? new THREE.Vector3(...view.target) : box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), rad = size.length() * .5;
  const az = view.az * Math.PI / 180, el = view.el * Math.PI / 180;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const fovr = view.fov * Math.PI / 180, dist = view.dist ?? rad / Math.sin(fovr / 2) * .85;
  const eye = c.clone().addScaledVector(dir, dist), fwd = c.clone().sub(eye).normalize();
  const upw = view.up ? new THREE.Vector3(...view.up) : Math.abs(fwd.y) > .99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(fwd, upw).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
  let f, CX, CY;
  if (view.fit === false) { f = RH / 2 / Math.tan(fovr / 2); CX = RW / 2; CY = RH / 2; }
  else {
    let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
    for (let i = 0; i < T.p.length; i += 3) { const x = T.p[i] - eye.x, y = T.p[i + 1] - eye.y, z0 = T.p[i + 2] - eye.z; const z = x * fwd.x + y * fwd.y + z0 * fwd.z; if (z < .05) continue; const X = (x * right.x + y * right.y + z0 * right.z) / z, Y = (x * up.x + y * up.y + z0 * up.z) / z; if (X < mnx) mnx = X; if (X > mxx) mxx = X; if (Y < mny) mny = Y; if (Y > mxy) mxy = Y; }
    const fill = view.fill ?? (view.ground ? .82 : .9); f = Math.min(RW * fill / (mxx - mnx), RH * fill / (mxy - mny)); CX = RW / 2 - f * (mnx + mxx) / 2; CY = RH / 2 + f * (mny + mxy) / 2;
  }
  const zb = new Float32Array(RW * RH).fill(Infinity), col = new Float32Array(RW * RH * 3);
  const shade = shadowMap(T, shadowBox || box);
  const rd = new THREE.Vector3();
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const i = y * RW + x, t = y / RH;
    let r = lerp(.56, .86, t), g = lerp(.7, .9, t), b = lerp(.86, .95, t);
    if (view.ground) {
      const dx = (x + .5 - CX) / f, dy = -(y + .5 - CY) / f;
      rd.copy(fwd).addScaledVector(right, dx).addScaledVector(up, dy);
      if (rd.y < -1e-5) { const s = (groundY - eye.y) / rd.y; if (s > 0) {
        const hx = eye.x + rd.x * s, hz = eye.z + rd.z * s, dd = s * rd.length();
        const lit = shade(hx, groundY, hz, .05), grid = (Math.abs(((hx % 4) + 4) % 4 - 2) < .03 || Math.abs(((hz % 4) + 4) % 4 - 2) < .03) ? .94 : 1;
        const fade = Math.min(1, Math.exp(-dd / (rad * 12))), k = grid * (.6 + .4 * lit);
        r = lerp(r, .5 * k, fade); g = lerp(g, .49 * k, fade); b = lerp(b, .45 * k, fade); zb[i] = s * 1.0001 * (rd.dot(fwd));
      } }
    }
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  const Hh = new THREE.Vector3(), Vv = new THREE.Vector3(), Nn = new THREE.Vector3();
  const sx = [0, 0, 0], sy = [0, 0, 0], sz = [0, 0, 0];
  for (let t = 0, ti = 0; t < T.p.length; t += 9, ti++) {
    let ok = true;
    for (let k = 0; k < 3; k++) { const x = T.p[t + k * 3] - eye.x, y = T.p[t + k * 3 + 1] - eye.y, z0 = T.p[t + k * 3 + 2] - eye.z; const z = x * fwd.x + y * fwd.y + z0 * fwd.z; if (z < .05) { ok = false; break; } sx[k] = CX + (x * right.x + y * right.y + z0 * right.z) / z * f; sy[k] = CY - (x * up.x + y * up.y + z0 * up.z) / z * f; sz[k] = z; }
    if (!ok) continue;
    const area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sy[1] - sy[0]) * (sx[2] - sx[0]); if (Math.abs(area) < 1e-9) continue;
    const minx = Math.max(0, Math.floor(Math.min(sx[0], sx[1], sx[2]))), maxx = Math.min(RW - 1, Math.ceil(Math.max(sx[0], sx[1], sx[2])));
    const miny = Math.max(0, Math.floor(Math.min(sy[0], sy[1], sy[2]))), maxy = Math.min(RH - 1, Math.ceil(Math.max(sy[0], sy[1], sy[2])));
    if (maxx < minx || maxy < miny) continue;
    const kind = T.k[ti];
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5;
      let l0 = ((sx[1] - px) * (sy[2] - py) - (sy[1] - py) * (sx[2] - px)) / area, l1 = ((sx[2] - px) * (sy[0] - py) - (sy[2] - py) * (sx[0] - px)) / area, l2 = 1 - l0 - l1;
      if (l0 < 0 || l1 < 0 || l2 < 0) continue;
      let q0 = l0 / sz[0], q1 = l1 / sz[1], q2 = l2 / sz[2]; const qs = q0 + q1 + q2; const z = 1 / qs; q0 /= qs; q1 /= qs; q2 /= qs;
      const i = y * RW + x; if (z >= zb[i]) continue; zb[i] = z;
      const cr = q0 * T.c[t] + q1 * T.c[t + 3] + q2 * T.c[t + 6], cg = q0 * T.c[t + 1] + q1 * T.c[t + 4] + q2 * T.c[t + 7], cb = q0 * T.c[t + 2] + q1 * T.c[t + 5] + q2 * T.c[t + 8];
      if (kind & 1) { col[i * 3] = cr; col[i * 3 + 1] = cg; col[i * 3 + 2] = cb; continue; }
      Nn.set(q0 * T.n[t] + q1 * T.n[t + 3] + q2 * T.n[t + 6], q0 * T.n[t + 1] + q1 * T.n[t + 4] + q2 * T.n[t + 7], q0 * T.n[t + 2] + q1 * T.n[t + 5] + q2 * T.n[t + 8]).normalize();
      const wx = q0 * T.p[t] + q1 * T.p[t + 3] + q2 * T.p[t + 6], wy = q0 * T.p[t + 1] + q1 * T.p[t + 4] + q2 * T.p[t + 7], wz = q0 * T.p[t + 2] + q1 * T.p[t + 5] + q2 * T.p[t + 8];
      Vv.set(eye.x - wx, eye.y - wy, eye.z - wz).normalize(); if (Nn.dot(Vv) < 0) Nn.negate();
      const lit = shade(wx, wy, wz, .03), nl = Math.max(0, Nn.dot(KEY));
      Hh.copy(KEY).add(Vv).normalize(); const spec = Math.pow(Math.max(0, Nn.dot(Hh)), kind & 2 ? 40 : 18) * (kind & 2 ? .35 : .12);
      const amb = .34 + .16 * Nn.y, key = 1.05 * nl * lit;
      col[i * 3] = cr * (amb + key) + spec * lit; col[i * 3 + 1] = cg * (amb + key) + spec * lit; col[i * 3 + 2] = cb * (amb + key * .97) + spec * lit;
    }
  }
  // outline on depth jumps
  const out = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, edge = 0;
    for (let sy2 = 0; sy2 < SS; sy2++) for (let sx2 = 0; sx2 < SS; sx2++) {
      const X = x * SS + sx2, Y = y * SS + sy2, i = Y * RW + X; r += col[i * 3]; g += col[i * 3 + 1]; b += col[i * 3 + 2];
      if (X > 0 && Y > 0) { const z = zb[i], zl = zb[i - 1], zu = zb[i - RW]; if (isFinite(z) && (Math.abs(z - zl) > z * .02 || Math.abs(z - zu) > z * .02)) edge++; }
    }
    const n = SS * SS, e = 1 - .45 * edge / n, o = (y * W + x) * 4;
    const tm = v => Math.round(255 * Math.min(1, Math.pow(Math.max(0, v / n * e), 1 / 1.1)));
    out.data[o] = tm(r); out.data[o + 1] = tm(g); out.data[o + 2] = tm(b); out.data[o + 3] = 255;
  }
  return out;
}
export function save(png, file) { fs.writeFileSync(file, PNG.sync.write(png)); }
