// Traced distant silhouette for ships. Display only: reads the finished close-up model once per ship class and
// returns a short list of boxes that follow its real broadside, plan width and colour, for the horizon proxy
// (which is also the ship's stand-in in the water reflection). Nothing here feeds collision or simulation.
import * as T from 'three';

/** z/y extents, half-widths at the foot and the top, and an inner offset x0: when x0 > 0 the box is a mirrored pair
 * spanning x0..hw on each side (cranes, boat davits, bridge wings), otherwise one centred box. */
export type TracedBox = { z0: number; z1: number; y0: number; y1: number; hw: number; hwTop: number; x0: number; shade: number };

type Opts = { deckY: (z: number) => number; L: number; maxBoxes?: number };

/**
 * Side-projects every visible triangle above the deck into a z-y grid (about 0.55 m cells), keeps per cell the
 * widest |x| and a paint shade, splits each column into vertical runs of similar width and merges runs across
 * neighbouring columns into boxes. Thin parts narrower than a cell (rails, wires) are sampled at cell centres and
 * drop out; masts and posts wider than a cell stay, so the outline keeps its peaks.
 */
export function traceSuperstructure(full: T.Object3D, o: Opts): TracedBox[] {
  full.updateMatrixWorld(true);
  const tris: number[] = [], shades: number[] = [];
  const v = new T.Vector3(), c = new T.Color();
  let zMin = Infinity, zMax = -Infinity, yMax = -Infinity;
  full.traverseVisible((ob) => {
    const m = ob as T.Mesh;
    if (!m.isMesh || (m as T.InstancedMesh).isInstancedMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as T.MeshStandardMaterial;
    if (!mat || mat.transparent || (mat as unknown as T.MeshBasicMaterial).isMeshBasicMaterial) return;
    const g = m.geometry, p = g.attributes.position; if (!p) return;
    const col = mat.vertexColors ? g.attributes.color : undefined;
    const idx = g.index, n = idx ? idx.count : p.count;
    // paint shade: skin materials carry the livery, so only the vertex shade counts; plain materials by luminance
    const base = mat.color ? mat.color : c.setRGB(1, 1, 1);
    const skin = !!mat.userData.skinSlot;
    for (let k = 0; k + 2 < n; k += 3) {
      let lum = 0;
      for (let j = 0; j < 3; j++) {
        const i = idx ? idx.getX(k + j) : k + j;
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        tris.push(v.x, v.y, v.z);
        if (v.y > 0.3) { if (v.z < zMin) zMin = v.z; if (v.z > zMax) zMax = v.z; if (v.y > yMax) yMax = v.y; }
        const r = (col ? col.getX(i) : 1) * (skin ? 1 : base.r), gg = (col ? col.getY(i) : 1) * (skin ? 1 : base.g), b = (col ? col.getZ(i) : 1) * (skin ? 1 : base.b);
        lum += 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      }
      lum /= 3;
      // relative to the light grey paint the proxy material already carries
      shades.push(skin ? Math.min(1.05, Math.max(0.35, lum)) : Math.min(1.05, Math.max(0.22, lum / 0.62)));
    }
  });
  if (!isFinite(zMin)) return [];
  const dz = Math.max(0.45, o.L / 300), dy = 0.55;
  const nz = Math.ceil((zMax - zMin) / dz) + 1, ny = Math.ceil(Math.max(1, yMax) / dy) + 1;
  const W = new Float32Array(nz * ny), X0 = new Float32Array(nz * ny).fill(1e9), S = new Float32Array(nz * ny), N = new Uint16Array(nz * ny), D = new Float32Array(nz * ny).fill(-1);
  const deck = new Float32Array(nz);
  for (let i = 0; i < nz; i++) deck[i] = o.deckY(zMin + (i + 0.5) * dz);
  for (let t = 0, f = 0; t < tris.length; t += 9, f++) {
    const az = tris[t + 2], ay = tris[t + 1], bz = tris[t + 5], by = tris[t + 4], cz = tris[t + 8], cy = tris[t + 7];
    const area = (bz - az) * (cy - ay) - (by - ay) * (cz - az);
    if (Math.abs(area) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - zMin) / dz)), i1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - zMin) / dz));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) / dy)), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy) / dy));
    const inv = 1 / area, hx = Math.max(Math.abs(tris[t]), Math.abs(tris[t + 3]), Math.abs(tris[t + 6]));
    for (let i = i0; i <= i1; i++) {
      const pz = zMin + (i + 0.5) * dz;
      for (let j = j0; j <= j1; j++) {
        const py = (j + 0.5) * dy;
        if (py < deck[i] + 0.3) continue;
        const w0 = ((bz - pz) * (cy - py) - (by - py) * (cz - pz)) * inv, w1 = ((cz - pz) * (ay - py) - (cy - py) * (az - pz)) * inv;
        if (w0 < 0 || w1 < 0 || w0 + w1 > 1) continue;
        const k = i * ny + j;
        // width from the triangle's own x at the sample (barycentric), so a slanted face gives its local breadth
        const x = Math.abs(w0 * tris[t] + w1 * tris[t + 3] + (1 - w0 - w1) * tris[t + 6]);
        if (x > W[k]) W[k] = Math.min(x, hx);
        if (x < X0[k]) X0[k] = x;
        // shade of the face nearest the viewer on the broadside (largest |x|)
        if (x > D[k]) { D[k] = x; S[k] = shades[f]; }
        N[k]++;
      }
    }
  }
  // fill cells between the outer walls of a column at the same height: a hollow house reads as solid
  type Run = { j0: number; j1: number; hw: number; sh: number; ws: number[]; xs: number[] };
  const cols: Run[][] = [];
  for (let i = 0; i < nz; i++) {
    const runs: Run[] = [];
    let cur: Run | null = null;
    for (let j = 0; j < ny; j++) {
      const k = i * ny + j, on = N[k] > 0;
      if (!on) { if (cur) { runs.push(cur); cur = null; } continue; }
      const hw = Math.max(0.25, W[k]), sh = S[k] || 1, x0 = X0[k] > 1e8 ? 0 : X0[k];
      const prevHw = cur ? cur.ws[cur.ws.length - 1] : 0, prevX0 = cur ? cur.xs[cur.xs.length - 1] : 0;
      if (cur && Math.abs(hw - prevHw) <= Math.max(0.8, 0.3 * prevHw) && Math.abs(x0 - prevX0) <= Math.max(0.8, 0.3 * prevHw)) {
        cur.j1 = j; cur.ws.push(hw); cur.xs.push(x0); cur.sh = (cur.sh * (cur.j1 - cur.j0) + sh) / (cur.j1 - cur.j0 + 1);
      } else { if (cur) runs.push(fin(cur)); cur = { j0: j, j1: j, hw, sh, ws: [hw], xs: [x0] }; }
    }
    if (cur) runs.push(fin(cur));
    cols.push(runs);
  }
  function fin(r: Run): Run { r.hw = median(r.ws); return r; }
  function median(a: number[]) { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length * 0.5)]; }
  // merge runs across columns into boxes
  type Open = TracedBox & { j0: number; j1: number; last: number; n: number; bot: number[]; top: number[]; inner: number[] };
  const open: Open[] = [], done: TracedBox[] = [];
  for (let i = 0; i < nz; i++) {
    const used = new Set<Open>();
    for (const r of cols[i]) {
      let best: Open | null = null, bestCost = Infinity;
      for (const b of open) {
        if (b.last !== i - 1 || used.has(b)) continue;
        const dj = Math.abs(b.j0 - r.j0) + Math.abs(b.j1 - r.j1);
        const dw = Math.abs(b.hw - r.hw) / Math.max(1, b.hw);
        if (dj <= 1 && dw < 0.35) { const cost = dj + dw * 4; if (cost < bestCost) { best = b; bestCost = cost; } }
      }
      const bot = r.ws.slice(0, 2), top = r.ws.slice(-2), xm = median(r.xs);
      if (best && Math.abs(median(best.inner) - xm) <= Math.max(0.8, 0.3 * best.hw)) { best.last = i; best.z1 = zMin + (i + 1) * dz; best.hw = (best.hw * best.n + r.hw) / (best.n + 1); best.shade = (best.shade * best.n + r.sh) / (best.n + 1); best.j0 = Math.min(best.j0, r.j0); best.j1 = Math.max(best.j1, r.j1); best.n++; best.bot.push(...bot); best.top.push(...top); best.inner.push(xm); used.add(best); }
      else { const b: Open = { z0: zMin + i * dz, z1: zMin + (i + 1) * dz, y0: 0, y1: 0, hw: r.hw, hwTop: r.hw, x0: 0, shade: r.sh, j0: r.j0, j1: r.j1, last: i, n: 1, bot: [...bot], top: [...top], inner: [xm] }; open.push(b); used.add(b); }
    }
    for (let k = open.length - 1; k >= 0; k--) if (open[k].last < i) { done.push(close(open[k])); open.splice(k, 1); }
  }
  for (const b of open) done.push(close(b));
  function close(b: Open): TracedBox {
    // seat the foot on the deck of its column range so the house does not float over the sheer
    const i0 = Math.max(0, Math.floor((b.z0 - zMin) / dz)), i1 = Math.min(nz - 1, Math.floor((b.z1 - zMin) / dz) - 1);
    let dmin = Infinity; for (let i = i0; i <= Math.max(i0, i1); i++) dmin = Math.min(dmin, deck[i]);
    const y0 = b.j0 * dy, y1 = (b.j1 + 1) * dy;
    const hwB = Math.max(0.25, median(b.bot)), hwT = Math.max(0.2, Math.min(hwB * 1.6, median(b.top)));
    const inner = median(b.inner);
    // only a clearly detached outboard part becomes a mirrored pair
    const x0 = 0 * inner;
    return { z0: b.z0, z1: b.z1, y0: y0 <= dmin + 0.9 ? dmin - 0.24 : y0, y1, hw: hwB, hwTop: hwT, x0, shade: b.shade };
  }
  // keep the boxes that carry the most silhouette area; tall slender parts (masts) are kept by their height
  const max = o.maxBoxes ?? 80;
  const weight = (b: TracedBox) => (b.z1 - b.z0) * (b.y1 - b.y0) * (b.x0 ? 0.6 : 1) + 2.5 * Math.max(0, b.y1 - b.y0 - 4);
  done.sort((a, b) => weight(b) - weight(a));
  const kept = done.filter((b) => (b.z1 - b.z0) * (b.y1 - b.y0) > 0.35).slice(0, max);
  // Seat every box on what is below it: the deck, or the highest kept box under at least a third of its length.
  // Lattice masts and dropped small boxes otherwise leave pieces hanging in the air at the horizon.
  kept.sort((a, b) => a.y0 - b.y0);
  for (const b of kept) {
    const i0 = Math.max(0, Math.floor((b.z0 - zMin) / dz)), i1 = Math.min(nz - 1, Math.ceil((b.z1 - zMin) / dz) - 1);
    let support = Infinity; for (let i = i0; i <= i1; i++) support = Math.min(support, deck[i] - 0.24);
    for (const c of kept) {
      if (c === b || c.y1 > b.y0 + 0.3) continue;
      const ov = Math.min(b.z1, c.z1) - Math.max(b.z0, c.z0);
      if (ov >= Math.min(b.z1 - b.z0, c.z1 - c.z0) * 0.34) support = Math.max(support, c.y1 - 0.05);
    }
    if (b.y0 > support) b.y0 = support;
  }
  return kept;
}
