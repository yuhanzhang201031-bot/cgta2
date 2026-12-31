// Measures how far road ribbons sit above or below the final terrain (as the old renderer built them).
import { MAPS } from '../src/shared/maps';
import { buildWorld, segParam } from '../src/shared/world';
import { roadRibbon } from '../src/shared/roadmesh';
const legacy = process.argv.includes('--legacy');
for (const m of MAPS) {
  const w = buildWorld(m, false);
  const onBridge = (x: number, z: number) => w.bridges.some(b => { const p = segParam(x, z, b.x1, b.z1, b.x2, b.z2); return p.t >= -0.01 && p.t <= 1.01 && p.d < b.width; });
  const inTunnel = (x: number, z: number) => w.tunnels.some(b => { const p = segParam(x, z, b.x1, b.z1, b.x2, b.z2); return p.t >= 0 && p.t <= 1 && p.d < b.width; });
  let maxUp = 0, maxDown = 0, n = 0, over30 = 0, over100 = 0, worst = '';
  for (const rd of w.roads) {
    const rib = legacy ? legacyRibbon(w, rd, onBridge) : roadRibbon(w, rd);
    const { pos, idx } = rib;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      for (const [u, v] of [[1 / 3, 1 / 3], [0.5, 0.5], [0.5, 0], [0, 0.5], [0.8, 0.1], [0.1, 0.8]]) {
        const ww = 1 - u - v;
        const x = pos[a] * ww + pos[b] * u + pos[c] * v, y = pos[a + 1] * ww + pos[b + 1] * u + pos[c + 1] * v, z = pos[a + 2] * ww + pos[b + 2] * u + pos[c + 2] * v;
        if ((!legacy && rd.deck) || (legacy && onBridge(x, z)) || inTunnel(x, z)) continue;
        const d = y - w.heightAt(x, z); n++;
        if (d > 0.3) over30++; if (d > 1) over100++;
        if (d > maxUp) { maxUp = d; worst = `${x.toFixed(0)},${z.toFixed(0)} ${rd.kind}`; }
        maxDown = Math.min(maxDown, d);
      }
    }
  }
  console.log(`${m.id.padEnd(8)} samples ${n} float>0.3m ${(over30 / n * 100).toFixed(2)}% float>1m ${(over100 / n * 100).toFixed(2)}% max float ${maxUp.toFixed(2)}m at ${worst}  max buried ${(-maxDown).toFixed(2)}m`);
}
function legacyRibbon(w: any, rd: any, onBridge: (x: number, z: number) => boolean) {
  const pts = rd.pts, ys = rd.ys; const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i]; const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const rx = dz, rz = -dx, hw = rd.width / 2; const yc = ys ? ys[i] : w.heightAt(x, z);
    const yl = ys && onBridge(x, z) ? yc : Math.max(yc, w.heightAt(x + rx * hw, z + rz * hw));
    const yr = ys && onBridge(x, z) ? yc : Math.max(yc, w.heightAt(x - rx * hw, z - rz * hw));
    pos.push(x + rx * hw, yl + 0.18, z + rz * hw, x - rx * hw, yr + 0.18, z - rz * hw);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  return { pos, idx };
}
