// Offline preview renderer: builds the game's own aircraft model (createModel, real geometry and real decal
// geometry) and rasterises it on the CPU. The livery colours come from liveryColor(), the CPU twin of the GLSL
// layout code; decals are sampled from their canvas textures. Simple sun + sky lighting, no shadows, no panel lines.
import './dom';
import * as THREE from '/home/user/r2/base/Steel-Horizon-V165-full/node_modules/three/build/three.module.js';
const { createModel } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/client/render/models');
const { liveryColor } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/client/render/liveryShader');
const { liveryGeo } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/client/render/liveryBake');
const { schemeFor, isLivery } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/shared/liveries');
const { localAircraft } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/client/flightRoster');
const { VEHICLES } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/shared/vehicles');
import { createCanvas } from './dom';

export type View = 'hero' | 'side' | 'top' | 'belly' | 'rear' | 'chase';
const texData = new Map<any, { w: number; h: number; d: Uint8ClampedArray }>();
function texel(t: any, u: number, v: number): [number, number, number, number] {
  let e = texData.get(t);
  if (!e) { const img = t.image; const g = img.getContext('2d'); e = { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data }; texData.set(t, e); }
  const x = Math.min(e.w - 1, Math.max(0, Math.floor(u * e.w))), y = Math.min(e.h - 1, Math.max(0, Math.floor((t.flipY === false ? v : 1 - v) * e.h)));
  const i = (y * e.w + x) * 4; return [e.d[i] / 255, e.d[i + 1] / 255, e.d[i + 2] / 255, e.d[i + 3] / 255];
}
const lin2s = (c: number) => Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2);
const s2lin = (c: number) => Math.pow(c, 2.2);

export function model(vid: string, skin: string, num = 1) {
  const m = createModel(vid, skin, false, false, num);
  m.flames.forEach((f: any) => (f.visible = false)); if (m.gear) m.gear.visible = false; if (m.stores) m.stores.visible = false;
  return m.root;
}
export function render(vid: string, skin: string, view: View, W = 720, H = 480, num = 1, given?: any) {
  const def = localAircraft[vid] ?? VEHICLES[vid];
  const root = given ?? model(vid, skin, num); root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o: any) => { if (!o.isMesh || o.isInstancedMesh || o.material?.transparent) return; for (let q = o; q; q = q.parent) if (!q.visible) return; box.expandByObject(o); });
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const L = Math.max(size.x, size.z);
  // camera
  const dirs: Record<View, [number, number, number]> = { chase: [0.25, 0.42, -1],  hero: [0.95, 0.62, 0.85], side: [1, 0.06, 0.0001], top: [0.0001, 1, 0.0001], belly: [0.0001, -1, 0.0001], rear: [0.55, 0.45, -1.0] };
  const d = new THREE.Vector3(...dirs[view]).normalize();
  const persp = view === 'hero' || view === 'rear' || view === 'chase';
  const cam = persp ? new THREE.PerspectiveCamera(30, W / H, 0.1, 1000) : new THREE.OrthographicCamera(-L * 0.56 * W / H, L * 0.56 * W / H, L * 0.56, -L * 0.56, 0.1, 1000);
  cam.position.copy(ctr).addScaledVector(d, persp ? L * 1.75 : L * 3);
  cam.up.set(0, 1, 0); if (view === 'top') cam.up.set(0, 0, 1); if (view === 'belly') cam.up.set(0, 0, 1);
  cam.lookAt(ctr); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const sun = new THREE.Vector3(0.45, 0.85, 0.35).normalize();
  const col = new Float32Array(W * H * 3), z = new Float32Array(W * H).fill(Infinity);
  // background gradient (sky)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = y / H, i = (y * W + x) * 3; col[i] = s2lin(0.55 + 0.25 * t); col[i + 1] = s2lin(0.66 + 0.2 * t); col[i + 2] = s2lin(0.8 + 0.12 * t); }
  const meshes: any[] = [];
  root.traverse((o: any) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    meshes.push(o);
  });
  const opaque = meshes.filter((o) => !o.material.transparent), trans = meshes.filter((o) => o.material.transparent);
  const geo = liveryGeo(def), scheme = skin === 'private' ? (globalThis as any).__privScheme : isLivery(skin) ? schemeFor(skin as any, def.id) : null;
  const pv = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3();
  const draw = (o: any, pass: 'opaque' | 'trans') => {
    const g = o.geometry, mat = o.material, pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv, vc = g.attributes.color;
    const aLv = g.attributes.aLv, aLvN = g.attributes.aLvN, idx = g.index;
    const lvMat = !!mat.userData?.livery && scheme && aLv;
    const decal = !!mat.userData?.decal;
    nm.getNormalMatrix(o.matrixWorld);
    const n = pos.count, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), sw = new Float32Array(n), wn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pv.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const e = vp.elements, X = pv.x, Y = pv.y, Z = pv.z;
      const cx = e[0] * X + e[4] * Y + e[8] * Z + e[12], cy = e[1] * X + e[5] * Y + e[9] * Z + e[13], cz = e[2] * X + e[6] * Y + e[10] * Z + e[14], cw = e[3] * X + e[7] * Y + e[11] * Z + e[15];
      sx[i] = (cx / cw * 0.5 + 0.5) * W; sy[i] = (1 - (cy / cw * 0.5 + 0.5)) * H; sz[i] = cz / cw; sw[i] = 1 / cw;
      if (nrm) { nv.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize(); wn[i * 3] = nv.x; wn[i * 3 + 1] = nv.y; wn[i * 3 + 2] = nv.z; }
    }
    const base = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.5, 0.5, 0.5];
    const tri = idx ? idx.count / 3 : n / 3;
    for (let t = 0; t < tri; t++) {
      const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      if (sw[a] <= 0 || sw[b] <= 0 || sw[c] <= 0) continue;
      const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
      for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
        const qx = px + 0.5, qy = py + 0.5;
        let w0 = ((x1 - qx) * (y2 - qy) - (x2 - qx) * (y1 - qy)) / area, w1 = ((x2 - qx) * (y0 - qy) - (x0 - qx) * (y2 - qy)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const depth = w0 * sz[a] + w1 * sz[b] + w2 * sz[c], k = py * W + px;
        const bias = decal ? 0.00004 : 0;
        if (depth - bias >= z[k]) continue;
        // perspective-correct weights
        const p0 = w0 * sw[a], p1 = w1 * sw[b], p2 = w2 * sw[c], ps = p0 + p1 + p2; const u0 = p0 / ps, u1 = p1 / ps, u2 = p2 / ps;
        const I = (attr: any, comp: number, i0 = a, i1 = b, i2 = c) => u0 * attr.getComponent(i0, comp) + u1 * attr.getComponent(i1, comp) + u2 * attr.getComponent(i2, comp);
        let r = base[0], gg = base[1], bb = base[2], alpha = 1;
        if (lvMat) {
          const cc = liveryColor(scheme!, geo, [I(aLv, 0), I(aLv, 1), I(aLv, 2)], [I(aLvN, 0), I(aLvN, 1), I(aLvN, 2)], 0.0012);
          r = s2lin(cc[0]) * 0.92; gg = s2lin(cc[1]) * 0.92; bb = s2lin(cc[2]) * 0.92;
        } else if (mat.map && uv) {
          const tx = texel(mat.map, I(uv, 0), I(uv, 1));
          if (decal) { r = s2lin(tx[0]); gg = s2lin(tx[1]); bb = s2lin(tx[2]); alpha = tx[3]; if (alpha < 0.02) continue; }
          else { if (tx[3] < 0.5) continue; r *= s2lin(tx[0]); gg *= s2lin(tx[1]); bb *= s2lin(tx[2]); }
        }
        if (vc && !decal && mat.vertexColors) { r *= I(vc, 0); gg *= I(vc, 1); bb *= I(vc, 2); }
        if (mat.transparent && !decal) alpha = Math.min(0.85, mat.opacity ?? 0.6);
        let nx = nrm ? u0 * wn[a * 3] + u1 * wn[b * 3] + u2 * wn[c * 3] : 0, ny = nrm ? u0 * wn[a * 3 + 1] + u1 * wn[b * 3 + 1] + u2 * wn[c * 3 + 1] : 1, nz = nrm ? u0 * wn[a * 3 + 2] + u1 * wn[b * 3 + 2] + u2 * wn[c * 3 + 2] : 0;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        // face the camera (double sided)
        const vx = cam.position.x - ctr.x, vy = cam.position.y - ctr.y, vz = cam.position.z - ctr.z;
        if (nx * vx + ny * vy + nz * vz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const dif = Math.max(0, nx * sun.x + ny * sun.y + nz * sun.z), sky = 0.5 + 0.5 * ny;
        const lit = 0.95 * dif + 0.38 * sky + 0.08;
        const hx = sun.x + d.x, hy = sun.y + d.y, hz = sun.z + d.z, hl = Math.hypot(hx, hy, hz);
        const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 40) * 0.25;
        const i3 = k * 3;
        const R = r * lit + spec, Gc = gg * lit + spec, B = bb * lit + spec;
        if (alpha >= 0.999) { col[i3] = R; col[i3 + 1] = Gc; col[i3 + 2] = B; z[k] = depth; }
        else { col[i3] = col[i3] * (1 - alpha) + R * alpha; col[i3 + 1] = col[i3 + 1] * (1 - alpha) + Gc * alpha; col[i3 + 2] = col[i3 + 2] * (1 - alpha) + B * alpha; }
      }
    }
  };
  for (const o of opaque) draw(o, 'opaque');
  const decals = trans.filter((o) => o.material.userData?.decal), glass = trans.filter((o) => !o.material.userData?.decal);
  for (const o of decals) draw(o, 'trans');
  for (const o of glass) draw(o, 'trans');
  const c = createCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { img.data[i * 4] = lin2s(col[i * 3]) * 255; img.data[i * 4 + 1] = lin2s(col[i * 3 + 1]) * 255; img.data[i * 4 + 2] = lin2s(col[i * 3 + 2]) * 255; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
}
