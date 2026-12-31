// Software renderer for headless previews (no browser or GPU on this machine).
// Opaque PBR-ish pass with skin albedo + normal maps and a sun shadow map, then
// sorted alpha-blended smoke (re-using the trail module's own JS formulas), then
// additive plumes. It is a check tool: the game's WebGL output will differ in
// tone mapping, environment light and anti-aliasing.
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import { trailDrift, trailWidth, trailAlpha } from '../src/missileTrails.js';
import { plumeIntensity, PLUME_K } from '../src/missilePlume.js';

const s2l = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const LUT = new Float32Array(256).map((_, i) => s2l(i / 255));
const aces = x => Math.max(0, Math.min(1, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)));
const l2s = c => (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);

export class Raster {
  constructor(W, H, { ss = 2, sun = [-.45, .82, .38], sky = [.38, .55, .78], horizon = [.78, .84, .9], ground = null, fog = 0, exposure = 1.25 } = {}) {
    this.W = W; this.H = H; this.ss = ss; this.RW = W * ss; this.RH = H * ss;
    this.col = new Float32Array(this.RW * this.RH * 3); this.z = new Float32Array(this.RW * this.RH).fill(Infinity);
    this.sun = new THREE.Vector3(...sun).normalize(); this.sky = sky; this.horizon = horizon; this.ground = ground; this.fog = fog; this.exposure = exposure;
    this.stats = { tris: 0, smokeFrags: 0, smokeQuads: 0, plumeFrags: 0 };
  }
  setCamera(pos, target, fov = 30, up = [0, 1, 0]) {
    const cam = new THREE.PerspectiveCamera(fov, this.W / this.H, .05, 50000); cam.position.set(...pos); cam.up.set(...up); cam.lookAt(...target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    this.cam = cam; this.vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.camPos = cam.position.clone();
  }
  background() {
    const { RW, RH } = this, inv = new THREE.Matrix4().copy(this.vp).invert(), v = new THREE.Vector3();
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      v.set((x + .5) / RW * 2 - 1, 1 - (y + .5) / RH * 2, .5).applyMatrix4(inv).sub(this.camPos).normalize();
      const c = this.skyCol(v), i = (y * RW + x) * 3; this.col[i] = c[0]; this.col[i + 1] = c[1]; this.col[i + 2] = c[2];
      if (this.ground && v.y < 0) { const t = -this.camPos.y / v.y, gx = this.camPos.x + v.x * t, gz = this.camPos.z + v.z * t;
        const chk = ((Math.floor(gx / 200) + Math.floor(gz / 200)) & 1) ? 1 : .93, f = 1 - Math.exp(-t * (this.fog || .00012));
        for (let k = 0; k < 3; k++) this.col[i + k] = this.ground[k] * chk * (1 - f) + this.horizon[k] * f; this.z[y * RW + x] = t * 0 + 1e9; }
    }
  }
  skyCol(v) { const t = Math.max(0, v.y) ** .5; const s = Math.max(0, v.dot(this.sun)) ** 200 * 6; return [this.horizon[0] + (this.sky[0] - this.horizon[0]) * t + s, this.horizon[1] + (this.sky[1] - this.horizon[1]) * t + s * .95, this.horizon[2] + (this.sky[2] - this.horizon[2]) * t + s * .85]; }
  project(p) { const v = new THREE.Vector4(p[0], p[1], p[2], 1).applyMatrix4(this.vp); return v; }
  // generic triangle with clip-space vertices and varyings; frag(vary, px, py, depth) -> called per pixel
  tri(c0, c1, c2, v0, v1, v2, frag, { cull = 0, depthWrite = true, depthTest = true } = {}) {
    let poly = [[c0, v0], [c1, v1], [c2, v2]];
    const near = .05; // clip against w > near
    const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[0].w > near, ib = b[0].w > near;
      if (ia) out.push(a); if (ia !== ib) { const t = (near - a[0].w) / (b[0].w - a[0].w); out.push([new THREE.Vector4().lerpVectors(a[0], b[0], t), a[1].map((x, k) => x + (b[1][k] - x) * t)]); } }
    if (out.length < 3) return; poly = out;
    const { RW, RH } = this;
    const sv = poly.map(([c, v]) => ({ x: (c.x / c.w * .5 + .5) * RW, y: (1 - (c.y / c.w * .5 + .5)) * RH, z: c.z / c.w, iw: 1 / c.w, v: v.map(x => x / c.w) }));
    for (let k = 1; k < sv.length - 1; k++) this.rasterTri(sv[0], sv[k], sv[k + 1], frag, cull, depthWrite, depthTest);
  }
  rasterTri(a, b, c, frag, cull, depthWrite, depthTest) {
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(area) < 1e-12) return;
    if (cull && (cull > 0 ? area > 0 : area < 0)) return;
    const { RW, RH } = this; this.stats.tris++;
    const minx = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), maxx = Math.min(RW - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const miny = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), maxy = Math.min(RH - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    const n = a.v.length, vv = new Float32Array(n);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5;
      const w0 = ((b.x - px) * (c.y - py) - (b.y - py) * (c.x - px)) / area, w1 = ((c.x - px) * (a.y - py) - (c.y - py) * (a.x - px)) / area, w2 = 1 - w0 - w1;
      if (w0 < -1e-7 || w1 < -1e-7 || w2 < -1e-7) continue;
      const z = w0 * a.z + w1 * b.z + w2 * c.z, i = y * RW + x; if (depthTest && z >= this.z[i]) continue;
      const iw = w0 * a.iw + w1 * b.iw + w2 * c.iw;
      for (let k = 0; k < n; k++) vv[k] = (w0 * a.v[k] + w1 * b.v[k] + w2 * c.v[k]) / iw;
      const r = frag(vv, i, z, area > 0); if (r === false) continue; if (depthWrite) this.z[i] = z;
    }
  }
  // ---------------- shadow map (sun) for opaque meshes
  buildShadow(meshes, radius, center = [0, 0, 0]) {
    const S = 1600, f = this.sun.clone().negate(), up = Math.abs(f.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const r = new THREE.Vector3().crossVectors(up, f).normalize(), u = new THREE.Vector3().crossVectors(f, r), C = new THREE.Vector3(...center);
    const depth = new Float32Array(S * S).fill(Infinity);
    const toL = p => { const dx = p[0] - C.x, dy = p[1] - C.y, dz = p[2] - C.z; return [(dx * r.x + dy * r.y + dz * r.z) / radius * .5 * S + S / 2, (dx * u.x + dy * u.y + dz * u.z) / radius * .5 * S + S / 2, dx * f.x + dy * f.y + dz * f.z]; };
    for (const m of meshes) for (const t of m.tris) {
      const A = toL(t.p[0]), B = toL(t.p[1]), D = toL(t.p[2]), area = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if (Math.abs(area) < 1e-9) continue;
      const mnx = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), mxx = Math.min(S - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), mny = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), mxy = Math.min(S - 1, Math.ceil(Math.max(A[1], B[1], D[1])));
      for (let y = mny; y <= mxy; y++) for (let x = mnx; x <= mxx; x++) { const px = x + .5, py = y + .5;
        const w0 = ((B[0] - px) * (D[1] - py) - (B[1] - py) * (D[0] - px)) / area, w1 = ((D[0] - px) * (A[1] - py) - (D[1] - py) * (A[0] - px)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * A[2] + w1 * B[2] + w2 * D[2], i = y * S + x; if (z < depth[i]) depth[i] = z; }
    }
    const texel = radius * 2 / S;
    this.shadow = (p, bias) => { const l = toL(p); let lit = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const X = Math.floor(l[0]) + ox | 0, Y = Math.floor(l[1]) + oy | 0; if (X < 0 || Y < 0 || X >= S || Y >= S) { lit++; continue; } lit += l[2] - bias - texel * 3 <= depth[Y * S + X] ? 1 : 0; } return lit / 9; };
  }
  // ---------------- collect meshes from an Object3D
  static collect(root) {
    root.updateMatrixWorld(true); const out = [];
    root.traverse(o => {
      if (!o.isMesh || o.material?.isShaderMaterial) return; let vis = o.visible; o.traverseAncestors(a => { if (!a.visible) vis = false; }); if (!vis) return;
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), tris = [];
      const V = new THREE.Vector3(), Nn = new THREE.Vector3();
      for (let i = 0; i < P.count; i += 3) { const t = { p: [], n: [], uv: [] };
        for (let k = 0; k < 3; k++) { V.fromBufferAttribute(P, i + k).applyMatrix4(o.matrixWorld); t.p.push([V.x, V.y, V.z]); Nn.fromBufferAttribute(N, i + k).applyMatrix3(nm).normalize(); t.n.push([Nn.x, Nn.y, Nn.z]); t.uv.push(U ? [U.getX(i + k), U.getY(i + k)] : [0, 0]); }
        tris.push(t); }
      out.push({ mat: o.material, tris, name: o.name });
    });
    return out;
  }
  drawMeshes(meshes, transparentPass = false) {
    const camPos = this.camPos, sun = this.sun;
    for (const m of meshes) {
      const mat = m.mat, isGlass = !!mat.transparent; if (isGlass !== transparentPass) continue;
      const skin = mat.userData?.skin, base = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [.7, .7, .7];
      const rough = mat.roughness ?? .6, metal = mat.metalness ?? 0, opacity = mat.opacity ?? 1, dbl = mat.side === THREE.DoubleSide;
      for (const t of m.tris) {
        const c = t.p.map(p => this.project(p));
        // per-triangle tangent frame for the normal map
        let T = [1, 0, 0], B = [0, 1, 0];
        if (skin) { const e1 = sub(t.p[1], t.p[0]), e2 = sub(t.p[2], t.p[0]), du1 = t.uv[1][0] - t.uv[0][0], dv1 = t.uv[1][1] - t.uv[0][1], du2 = t.uv[2][0] - t.uv[0][0], dv2 = t.uv[2][1] - t.uv[0][1];
          const r = du1 * dv2 - du2 * dv1; if (Math.abs(r) > 1e-12) { T = nrm(scl(sub(scl(e1, dv2), scl(e2, dv1)), 1 / r)); B = nrm(scl(sub(scl(e2, du1), scl(e1, du2)), 1 / r)); } }
        const vary = k => [...t.p[k], ...t.n[k], ...t.uv[k]];
        this.tri(c[0], c[1], c[2], vary(0), vary(1), vary(2), (v, i, z, front) => {
          let n = [v[3], v[4], v[5]]; const p = [v[0], v[1], v[2]], vd = nrm(sub([camPos.x, camPos.y, camPos.z], p));
          n = nrm(n); if (dot(n, vd) < 0) { if (!dbl && !isGlass) { /* back face of closed mesh */ } n = scl(n, -1); }
          let alb = base;
          if (skin) { const s = sample(skin, v[6], v[7]); alb = s.a; if (s.n) { const tn = s.n; const Tn = nrm(sub(T, scl(n, dot(T, n)))), Bn = nrm(sub(B, scl(n, dot(B, n)))); n = nrm(add(add(scl(Tn, tn[0]), scl(Bn, tn[1])), scl(n, tn[2]))); } }
          const ndl = Math.max(0, dot(n, [sun.x, sun.y, sun.z])), sh = this.shadow && ndl > 0 ? this.shadow(p, .004) : 1;
          const h = nrm(add(vd, [sun.x, sun.y, sun.z])), sp = Math.max(0, dot(n, h)) ** (2 / Math.max(.02, rough * rough) - 1) * (1 - rough) * 1.4;
          const ref = sub(scl(n, 2 * dot(n, vd)), vd), env = this.skyCol({ y: ref[1], dot: q => ref[0] * q.x + ref[1] * q.y + ref[2] * q.z });
          const fres = .04 + .96 * (1 - Math.max(0, dot(n, vd))) ** 5, hemi = .5 + .5 * n[1];
          const out = [0, 0, 0];
          for (let k = 0; k < 3; k++) {
            const diff = alb[k] * (1 - metal) * (ndl * sh * 2.6 + (this.sky[k] * hemi + .35 * (1 - hemi)) * .55);
            const f0 = .04 * (1 - metal) + alb[k] * metal, spec = (sp * sh * 2.6) * (f0 + (1 - f0) * fres * .3) + env[k] * (f0 + (1 - f0) * fres) * (1 - rough) * .9 + env[k] * metal * alb[k] * .25;
            out[k] = diff + spec;
          }
          const j = i * 3;
          if (isGlass) { const a = opacity; for (let k = 0; k < 3; k++) this.col[j + k] = this.col[j + k] * (1 - a) + out[k] * a; return; }
          for (let k = 0; k < 3; k++) this.col[j + k] = out[k];
        }, { depthWrite: !isGlass });
      }
    }
  }
  // ---------------- smoke from a MissileTrails instance (mirrors the GLSL)
  drawTrails(trails, noise) {
    const B = trails.buf, cap = trails.cap, t = trails.time, wind = trails.uniforms.uWind.value.toArray(), rise = trails.uniforms.uRise.value, sun = this.sun;
    const cam = [this.camPos.x, this.camPos.y, this.camPos.z], quads = [];
    const N = noise.N, nz = (u, v) => { u = (u % 1 + 1) % 1 * N; v = (v % 1 + 1) % 1 * N; const x0 = Math.floor(u), y0 = Math.floor(v), tx = u - x0, ty = v - y0, g = (x, y) => noise.data[(((y % N) * N) + (x % N)) * 4] / 255;
      return (g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty; };
    const camR = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), camU = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    for (let i = 0; i < cap; i++) {
      const o = i * 4, life = B.iD[o + 3]; if (life <= 0) continue;
      const tA = B.iA[o + 3], tB = B.iB[o + 3], seed = B.iD[o + 2]; if (t - Math.max(tA, tB) >= life + 1 && t - Math.min(tA, tB) >= life) continue;
      const pa = trailDrift([B.iA[o], B.iA[o + 1], B.iA[o + 2]], B.iC[o + 3], t - tA, seed, wind, rise), pb = trailDrift([B.iB[o], B.iB[o + 1], B.iB[o + 2]], B.iE[o + 3], t - tB, seed, wind, rise);
      const w0 = B.iD[o], dens = B.iD[o + 1], grow = B.iF[o], grey = B.iF[o + 1], heat = B.iF[o + 2], puff = B.iF[o + 3];
      // ribbon
      const ends = [0, 1].map(e => { const tt = e ? tB : tA, age = t - tt, p = e ? pb : pa, d = e ? [B.iE[o], B.iE[o + 1], B.iE[o + 2]] : [B.iC[o], B.iC[o + 1], B.iC[o + 2]];
        const tng = nrm(d), tc = sub(cam, p), dc = Math.hypot(...tc), v = scl(tc, 1 / dc); let side = cross(tng, v); const sl = Math.hypot(...side); side = sl > 1e-4 ? scl(side, 1 / sl) : [0, 1, 0];
        let w = Math.max(trailWidth(w0, grow, age), dc * .0016); const ok = age >= 0 && age < life;
        return { p, side, w, age, ok, a: ok ? trailAlpha(dens, w0, grow, w, age, life) * smooth(.02, .35, sl) : 0, v, dist: e ? B.iE[o + 3] : B.iC[o + 3], heat: heat * Math.exp(-age * 60) }; });
      if (ends[0].ok || ends[1].ok) quads.push({ kind: 0, ends, grey, seed, depth: Math.hypot(...sub(cam, scl(add(pa, pb), .5))) });
      if (puff > .5) { const age = t - (tA + tB) / 2; if (age >= 0 && age < life) { const p = scl(add(pa, pb), .5), tng = nrm(add([B.iC[o], B.iC[o + 1], B.iC[o + 2]], [B.iE[o], B.iE[o + 1], B.iE[o + 2]])), tc = sub(cam, p), dc = Math.hypot(...tc), endOn = Math.abs(dot(tng, scl(tc, 1 / dc)));
        let w = trailWidth(w0, grow, age) * (1.5 + .3 * fract(B.iC[o + 3] * .137)); w = Math.max(w, dc * .0026);
        quads.push({ kind: 1, p, w, a: trailAlpha(dens, w0, grow, w, age, life) * (.08 + (.7 - .08) * endOn * endOn) * smooth(.15, .9, age), rot: fract(B.iC[o + 3] * .0731 + seed) * 6.2831 + age * .05, grey, heat: heat * Math.exp(-age * 60), seed: seed + fract(B.iC[o + 3] * .31), depth: dc }); } }
    }
    quads.sort((a, b) => b.depth - a.depth); this.stats.smokeQuads += quads.length;
    const amb = trails.uniforms.uAmbient.value, sc = trails.uniforms.uSunColor.value;
    const shade = (sh, n, grey, heat) => { const out = []; const lit = [amb.r + sc.r * sh, amb.g + sc.g * sh, amb.b + sc.b * sh]; for (let k = 0; k < 3; k++) out.push(grey * lit[k] * (1 - .28 * n) + [1, .62, .3][k] * heat * .9); return out; };
    const sunv = [sun.x, sun.y, sun.z];
    for (const q of quads) {
      if (q.kind === 0) {
        const [A, Bq] = q.ends, P = [add(A.p, scl(A.side, -A.w * .5)), add(A.p, scl(A.side, A.w * .5)), add(Bq.p, scl(Bq.side, Bq.w * .5)), add(Bq.p, scl(Bq.side, -Bq.w * .5))];
        const V = [[-1, 0, A.a, A.dist, A.w, A.heat], [1, 0, A.a, A.dist, A.w, A.heat], [1, 1, Bq.a, Bq.dist, Bq.w, Bq.heat], [-1, 1, Bq.a, Bq.dist, Bq.w, Bq.heat]];
        const sideN = [A.side, A.side, Bq.side, Bq.side], vv = [A.v, A.v, Bq.v, Bq.v];
        const sh = [0, 1, 2, 3].map(k => Math.min(1, Math.max(0, dot(nrm(add(scl(sideN[k], V[k][0]), scl(vv[k], .6))), sunv) * .5 + .5)));
        const C = P.map(p => this.project(p));
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) this.tri(C[a], C[b], C[c], [...V[a], sh[a]], [...V[b], sh[b]], [...V[c], sh[c]], (v, i) => {
          if (v[2] <= .002) return false; const x = Math.abs(v[0]), along = v[3] / (v[4] * 10);
          const n = nz(along, v[0] * .05 + q.seed) * .65 + nz(along * 2.3 + .37, v[0] * .115 + q.seed * 1.9) * .35;
          const edge = 1 - smooth(.18 + .42 * n, 1, x), core = Math.max(0, 1 - x * x) ** .35, al = Math.min(1, v[2] * edge * core * (.55 + .75 * n)); if (al <= .003) return false;
          const c = shade(v[6], n, q.grey, v[5]), j = i * 3; for (let k = 0; k < 3; k++) this.col[j + k] = this.col[j + k] * (1 - al) + c[k] * al; this.stats.smokeFrags++;
        }, { depthWrite: false });
      } else {
        const cr = Math.cos(q.rot), sr = Math.sin(q.rot), corner = (x, y) => { const cx = cr * x - sr * y, cy = sr * x + cr * y; return add(q.p, add(scl([camR.x, camR.y, camR.z], cx * q.w * .5), scl([camU.x, camU.y, camU.z], cy * q.w * .5))); };
        const P = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], UV = [[-1, -1], [1, -1], [1, 1], [-1, 1]], C = P.map(p => this.project(p));
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) this.tri(C[a], C[b], C[c], UV[a], UV[b], UV[c], (v, i) => {
          const r = Math.hypot(v[0], v[1]), n = nz(v[0] * .08 + q.seed, v[1] * .08 + q.seed * 1.7), al = Math.min(1, q.a * Math.exp(-r * r * (3.2 - 1.4 * n)) * smooth(1, .75, r) * (.55 + .6 * n)); if (al <= .003) return false;
          const sh = Math.min(1, Math.max(0, dot(nrm([v[0] * camR.x + v[1] * camU.x, v[0] * camR.y + v[1] * camU.y, v[0] * camR.z + v[1] * camU.z].map((x, k) => x + .6 * [this.camPos.x - q.p[0], this.camPos.y - q.p[1], this.camPos.z - q.p[2]][k] / q.depth)), sunv) * .5 + .5));
          const c = shade(sh, n, q.grey, q.heat), j = i * 3; for (let k = 0; k < 3; k++) this.col[j + k] = this.col[j + k] * (1 - al) + c[k] * al; this.stats.smokeFrags++;
        }, { depthWrite: false });
      }
    }
  }
  // ---------------- additive plume (mirrors missilePlume.js shader)
  drawPlume(plume, time) {
    if (!plume.outer || !plume.group.visible) return; plume.group.updateMatrixWorld(true);
    for (const mesh of [plume.outer, plume.core]) {
      const u = mesh.material.uniforms, layer = u.uLayer.value, L = u.uLen.value, core = [u.uCore.value.r, u.uCore.value.g, u.uCore.value.b], edge = [u.uEdge.value.r, u.uEdge.value.g, u.uEdge.value.b];
      const g = mesh.geometry, P = g.attributes.position, Nr = g.attributes.normal, idx = g.index, mw = mesh.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(mw), V = new THREE.Vector3(), Nn = new THREE.Vector3();
      for (let t = 0; t < idx.count; t += 3) {
        const vs = [0, 1, 2].map(k => { const i = idx.getX(t + k); V.fromBufferAttribute(P, i); const sLoc = Math.min(1, Math.max(0, -V.z / L)); V.applyMatrix4(mw); Nn.fromBufferAttribute(Nr, i).applyMatrix3(nm).normalize(); return { p: [V.x, V.y, V.z], n: [Nn.x, Nn.y, Nn.z], s: sLoc }; });
        const C = vs.map(v => this.project(v.p));
        this.tri(C[0], C[1], C[2], [...vs[0].p, ...vs[0].n, vs[0].s], [...vs[1].p, ...vs[1].n, vs[1].s], [...vs[2].p, ...vs[2].n, vs[2].s], (v, i) => {
          const vd = nrm(sub([this.camPos.x, this.camPos.y, this.camPos.z], [v[0], v[1], v[2]])), vf = Math.abs(dot(nrm([v[3], v[4], v[5]]), vd)), s = v[6];
          const flick = .86 + .14 * Math.sin(time * 61 + s * 23) * Math.sin(time * 37 - s * 11);
          const I = plumeIntensity(s, vf, u.uDiamonds.value, u.uLambda.value, flick, layer) * u.uOn.value * u.uGain.value;
          const fall = layer ? Math.exp(-s * 5.5) : Math.exp(-s * 2.6) * (1 - s), m = Math.min(1, Math.max(0, fall * 1.3 * vf)), j = i * 3;
          for (let k = 0; k < 3; k++) this.col[j + k] += (edge[k] + (core[k] - edge[k]) * m) * I; this.stats.plumeFrags++;
        }, { depthWrite: false });
      }
    }
    // glow sprite
    const gl = plume.glow; const wp = new THREE.Vector3(); gl.getWorldPosition(wp); const sz = gl.scale.x * .5, c = gl.material.color, op = gl.material.opacity;
    const camR = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), camU = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [wp.x + (camR.x * x + camU.x * y) * sz, wp.y + (camR.y * x + camU.y * y) * sz, wp.z + (camR.z * x + camU.z * y) * sz]), C = P.map(p => this.project(p)), UV = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [a, b, cc] of [[0, 1, 2], [0, 2, 3]]) this.tri(C[a], C[b], C[cc], UV[a], UV[b], UV[cc], (v, i) => { const r = Math.hypot(v[0], v[1]), g = Math.max(0, 1 - r) ** 2.2 * op, j = i * 3; this.col[j] += c.r * g; this.col[j + 1] += c.g * g; this.col[j + 2] += c.b * g; }, { depthWrite: false });
  }
  // old V143 smoke: individual puffs (approximation of fx.smokePuff + the game's particle sprite)
  drawPuffs(puffs, t) {
    const camR = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), camU = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1), list = [];
    for (const p of puffs) { const age = t - p.t0; if (age < 0 || age > p.life) continue; const k = age / p.life; const pos = [p.x + p.vx * age, p.y + p.vy * age, p.z + p.vz * age]; list.push({ pos, size: p.size + p.grow * age, a: .6 * (1 - k) * Math.min(1, age / .08), g: p.c + .15 * k, depth: Math.hypot(pos[0] - this.camPos.x, pos[1] - this.camPos.y, pos[2] - this.camPos.z) }); }
    list.sort((a, b) => b.depth - a.depth);
    for (const q of list) { const s = q.size * .5, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [q.pos[0] + (camR.x * x + camU.x * y) * s, q.pos[1] + (camR.y * x + camU.y * y) * s, q.pos[2] + (camR.z * x + camU.z * y) * s]), C = P.map(p => this.project(p)), UV = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) this.tri(C[a], C[b], C[c], UV[a], UV[b], UV[c], (v, i) => { const r = Math.hypot(v[0], v[1]), al = q.a * Math.max(0, 1 - r) ** 1.5; if (al < .003) return false; const j = i * 3, col = q.g * 1.05; for (let k = 0; k < 3; k++) this.col[j + k] = this.col[j + k] * (1 - al) + col * al; this.stats.smokeFrags++; }, { depthWrite: false }); }
  }
  toPNG(file) {
    const { W, H, ss, RW } = this, png = new PNG({ width: W, height: H });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = [0, 0, 0]; for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) { const i = ((y * ss + sy) * RW + x * ss + sx) * 3; for (let k = 0; k < 3; k++) o[k] += aces(this.col[i + k] * this.exposure); }
      const j = (y * W + x) * 4; for (let k = 0; k < 3; k++) png.data[j + k] = Math.round(l2s(o[k] / (ss * ss)) * 255); png.data[j + 3] = 255; }
    fs.writeFileSync(file, PNG.sync.write(png));
  }
}
function sample(skin, u, v) {
  const W = skin.W, H = skin.H, x = (u % 1 + 1) % 1 * W - .5, y = Math.min(H - 1, Math.max(0, v * H - .5)), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  const at = (arr, X, Y, lin) => { X = ((X % W) + W) % W; Y = Math.min(H - 1, Math.max(0, Y)); const i = (Y * W + X) * 4; return lin ? [LUT[arr[i]], LUT[arr[i + 1]], LUT[arr[i + 2]]] : [arr[i] / 255 * 2 - 1, arr[i + 1] / 255 * 2 - 1, arr[i + 2] / 255 * 2 - 1]; };
  const bil = (arr, lin) => { const a = at(arr, x0, y0, lin), b = at(arr, x0 + 1, y0, lin), c = at(arr, x0, y0 + 1, lin), d = at(arr, x0 + 1, y0 + 1, lin); return a.map((_, k) => (a[k] * (1 - tx) + b[k] * tx) * (1 - ty) + (c[k] * (1 - tx) + d[k] * tx) * ty); };
  const n = skin.normal ? bil(skin.normal, false) : null; return { a: bil(skin.albedo, true), n: n ? (() => { const l = Math.hypot(...n) || 1; return [n[0] / l * .9, n[1] / l * .9, n[2] / l]; })() : null };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
