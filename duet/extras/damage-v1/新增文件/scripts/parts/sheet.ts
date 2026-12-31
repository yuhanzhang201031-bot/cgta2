// 把每架飞机按指定部位断开画成一张总图，用眼睛检查切口。
// 用法：npx tsx --import ./scripts/parts/node-stub.mjs scripts/parts/sheet.ts <输出.png> <部位,部位> [top|bottom|rear] [机型,机型] [far]
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { practiceAircraft } from '../../src/client/flightRoster';
import { createModel } from '../../src/client/render/models';
import { pieceOf, piecesFor, syncBreak } from '../../src/client/render/airBreak';
import { PARTS, bit, hasParts, type PartName } from '../../src/shared/airparts';
import { PART_GEO } from '../../src/shared/airpartsData';
import { Canvas, draw } from './raster';
const [out, partArg, v = 'top', only, lod] = process.argv.slice(2), parts = partArg.split(',').filter(Boolean) as PartName[], asked = parts.reduce((a, p) => a | bit(p), 0);
const ids = practiceAircraft.map((d) => d.id).filter((id) => !only || only === '-' || only.split(',').includes(id));
const W = ids.length > 12 ? 300 : 620, H = Math.round(W * .74), cols = ids.length > 12 ? 10 : Math.min(3, ids.length), cv = new Canvas(W * cols, H * Math.ceil(ids.length / cols));
const view = v === 'bottom' ? new THREE.Vector3(.5, -1, .5) : v === 'rear' ? new THREE.Vector3(.7, .55, -1) : new THREE.Vector3(.55, 1, .6);
let worst = 0; const slow: string[] = [];
ids.forEach((id, i) => {
  const h = hasParts(practiceAircraft.find((d) => d.id === id)!), mask = PARTS.reduce((a, p, k) => (h[k] ? a : a & ~bit(p)), asked); // 没有的部位不切
  const m = createModel(id, undefined, true, false), x = (i % cols) * W, y = Math.floor(i / cols) * H, near = lod !== 'far';
  m.lod.forEach((o) => (o.visible = near)); m.lodFar.forEach((o) => (o.visible = !near));
  if (m.gear) m.gearParts.forEach((g) => { if (!g.door) g.o.visible = false; });
  const t = performance.now(); syncBreak(m, id, mask); const ms = performance.now() - t; if (ms > worst) worst = ms; if (ms > 60) slow.push(`${id} ${ms.toFixed(0)}`);
  const G = PART_GEO[id], s = Math.min(W * .95, H * 1.25) / Math.max(G.L * 1.05, G.w[1] * 1.7) / (mask ? 1.12 : 1), clip: [number, number, number, number] = [x, y, x + W, y + H];
  draw(cv, m.root, view, s, x + W / 2, y + H / 2, clip);
  let had = 0; const col = new THREE.Color(.9, .35, .2);
  for (const p of piecesFor(mask)) { const q = pieceOf(m, id, p, had, near); had |= bit(p); if (!q) { console.log(id, '没有切出', p); continue; } const g = new THREE.Group(); g.add(q.o); const d = q.at.clone().setY(q.at.y * .2).normalize().multiplyScalar(2.2); if (p === 'bay') d.set(0, -2.5, 0); if (p === 'tail') d.set(0, 1.6, -2.4); q.o.position.copy(q.at).add(d); draw(cv, g, view, s, x + W / 2, y + H / 2, clip, undefined, col); }
});
writeFileSync(out, cv.png()); console.log('张数', ids.length, '最慢一次切割', worst.toFixed(0), 'ms', slow.join(' ')); console.log(ids.map((id, i) => (i % cols ? '' : '\n') + id).join(' '));
