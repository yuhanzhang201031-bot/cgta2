// Export V165 (or patched) ship models: world-space triangles with colours and mesh ids, per LOD.
// usage: node tools/export165.mjs <outDir> [ids...]   (env V165 = source root, MOD = optional module to use instead)
import { THREE } from './env165.mjs';
import fs from 'node:fs';
import { installProvenance } from './provenance.mjs';
const R = process.env.V165 || '/tmp/v165/Steel-Horizon-V165';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const PLOG = process.env.NOPROV ? null : await installProvenance(R);
const kitMod = await import(R + '/src/client/render/kit.ts');
const ob = kitMod.Part.prototype.build; kitMod.Part.prototype.build = function (target, sh) { this.__target = target; return ob.call(this, target, sh); };
const { VEHICLES } = await import(R + '/src/shared/vehicles.ts');
const { createModel } = await import(R + '/src/client/render/models.ts');
const NAVAL = ['battleship', 'destroyer', 'cruiser', 'frigate'];
let ids = process.argv.slice(3);
if (!ids.length) ids = Object.keys(VEHICLES).filter((k) => VEHICLES[k].shape && NAVAL.includes(VEHICLES[k].cls));
const tmpM = new THREE.Matrix4(), nM = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
function visibleIn(o, stop) { for (let p = o; p && p !== stop; p = p.parent) if (!p.visible) return false; return true; }
function collect(roots, stopAt, force) {
  const P = [], N = [], Cc = [], I = [], M = [], mats = [];
  let base = 0, mid = 0;
  const meshes = [];
  for (const r of roots) r.traverse((o) => { if (o.isMesh && (force || visibleIn(o, stopAt))) meshes.push(o); });
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position; if (!pos) continue;
    const nor = g.attributes.normal, col = g.attributes.color;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const mc = mat.color ? mat.color : new THREE.Color(1, 1, 1);
    const em = mat.emissive ? mat.emissive.getHex() : 0;
    const path = []; for (let p = o; p && p !== stopAt; p = p.parent) path.unshift(p.userData.role || p.name || '');
    const count = o.isInstancedMesh ? o.count : 1;
    for (let inst = 0; inst < count; inst++) {
      tmpM.copy(o.matrixWorld);
      if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(inst, im); tmpM.multiply(im); }
      nM.getNormalMatrix(tmpM);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(tmpM); P.push(v.x, v.y, v.z);
        if (nor) { n.fromBufferAttribute(nor, i).applyMatrix3(nM).normalize(); N.push(n.x, n.y, n.z); } else N.push(0, 0, 0);
        let r = mc.r, gg = mc.g, b = mc.b;
        if (mat.map && !mat.userData.skinSlot && !mat.vertexColors) { if (mat.roughness > 0.8) { r = 0.45; gg = 0.33; b = 0.2; } else { r = 0.16; gg = 0.17; b = 0.18; } }
        if (col && mat.vertexColors) { r *= col.getX(i); gg *= col.getY(i); b *= col.getZ(i); }
        Cc.push(r, gg, b);
      }
      const flip = tmpM.determinant() < 0;
      const idx = g.index ? g.index.array : null;
      const tc = idx ? idx.length : pos.count;
      for (let k = 0; k < tc; k += 3) {
        const a = idx ? idx[k] : k, b2 = idx ? idx[k + 1] : k + 1, c = idx ? idx[k + 2] : k + 2;
        if (flip) I.push(base + a, base + c, base + b2); else I.push(base + a, base + b2, base + c);
        M.push(mid);
      }
      base += pos.count;
    }
    mats.push({ path: path.join('/'), type: mat.type, color: mc.getHexString(), vc: !!mat.vertexColors, skin: !!mat.userData.skinSlot, transparent: !!mat.transparent, opacity: mat.opacity, side: mat.side, emissive: em, inst: count, verts: pos.count, tris: (g.index ? g.index.count : pos.count) / 3, polygonOffset: !!mat.polygonOffset, depthWrite: mat.depthWrite, name: mat.name || '' });
    mid++;
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(Cc), I: new Uint32Array(I), M: new Uint16Array(M), mats };
}
function save(id, lod, d, draws) {
  const hdr = { id, lod, verts: d.P.length / 3, tris: d.I.length / 3, draws, mats: d.mats };
  const bufs = [d.P, d.N, d.C, d.I, d.M];
  hdr.sizes = bufs.map((b) => b.byteLength);
  fs.writeFileSync(`${out}/${id}.${lod}.json`, JSON.stringify(hdr));
  fs.writeFileSync(`${out}/${id}.${lod}.bin`, Buffer.concat(bufs.map((b) => Buffer.from(b.buffer, b.byteOffset, b.byteLength))));
}
const summary = {};
for (const id of ids) {
  const t0 = performance.now();
  if (PLOG) PLOG.length = 0;
  const m = createModel(id);
  const ms = performance.now() - t0; if (globalThis.__traceMs) console.log('traceMs', id, globalThis.__traceMs.toFixed(1));
  const root = m.root; root.updateMatrixWorld(true);
  const det = collect([root], null, false);
  if (PLOG) {
    // world-space boxes of every added piece; targets reached through clones by name path are not tracked, so use proto targets
    const pieces = [];
    for (const e of PLOG) {
      const t = e.part.__target; if (!t) continue;
      t.updateWorldMatrix(true, false);
      const bx = new THREE.Box3(new THREE.Vector3(...e.min), new THREE.Vector3(...e.max)).applyMatrix4(t.matrixWorld);
      pieces.push({ w: e.where, min: bx.min.toArray().map((x) => +x.toFixed(3)), max: bx.max.toArray().map((x) => +x.toFixed(3)), skin: e.skin });
    }
    fs.writeFileSync(`${out}/${id}.pieces.json`, JSON.stringify(pieces));
  }
  save(id, 'near', det, det.mats.length);
  let far = null, prox = null;
  if (m.far) {
    const rootsFar = [m.far.body, ...m.far.turrets.map((t) => t.f)];
    far = collect(rootsFar, null, true);
    save(id, 'far', far, far.mats.length);
  }
  if (m.horizon && m.horizon.proxy) { prox = collect([m.horizon.proxy], null, true); save(id, 'proxy', prox, prox.mats.length); }
  const bb = new THREE.Box3(); for (let i = 0; i < det.P.length; i += 3) bb.expandByPoint(v.set(det.P[i], det.P[i + 1], det.P[i + 2]));
  const def = VEHICLES[id];
  summary[id] = { name: def.name, cls: def.cls, shape: def.shape, buildMs: +ms.toFixed(0), near: { draws: det.mats.length, tris: det.I.length / 3, verts: det.P.length / 3 }, far: far && { draws: far.mats.length, tris: far.I.length / 3 }, proxy: prox && { tris: prox.I.length / 3 }, bbox: { min: bb.min.toArray().map((x) => +x.toFixed(2)), max: bb.max.toArray().map((x) => +x.toFixed(2)) } };
  console.log(id, JSON.stringify(summary[id].near), 'far', far && far.I.length / 3, 'proxy', prox && prox.I.length / 3, 'bbox', JSON.stringify(summary[id].bbox));
}
fs.writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 1));
