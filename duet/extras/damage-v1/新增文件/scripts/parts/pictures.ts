// 脱落效果图的素材：几架飞机断开的样子，加上对应的状态小图（HTML 存进 json，由外面的排版脚本配字）。
// 用法：npx tsx --import ./scripts/parts/node-stub.mjs scripts/parts/pictures.ts <输出目录>
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { VEHICLES } from '../../src/shared/vehicles';
import { PI, bit, freshParts, partsWire, type PartName } from '../../src/shared/airparts';
import { partsStatus } from '../../src/client/partsView';
import { setLang } from '../../src/client/i18n';
import { createModel } from '../../src/client/render/models';
import { pieceOf, piecesFor, syncBreak } from '../../src/client/render/airBreak';
import { Canvas, draw } from './raster';
setLang('zh-CN', false);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), W = 1800, H = 1160, out = process.argv[2];
const list: { id: string; lost: PartName[]; hurt?: Partial<Record<PartName, number>>; view: THREE.Vector3; scale: number; wreck?: boolean; bank?: number }[] = [
  { id: 'f16c', lost: ['wingL', 'ailL'], hurt: { tail: .5 }, view: V(.5, .75, .75), scale: 78, bank: .35 },
  { id: 'su35', lost: ['tail'], hurt: { engL: .3, wingR: .6 }, view: V(-.75, .6, -.8), scale: 62 },
  { id: 'f15ex', lost: ['engR', 'ailL'], hurt: { bay: .4 }, view: V(-.55, .5, -1), scale: 66 },
  { id: 'f22', lost: ['bay'], hurt: { flapL: .4, mid: .6 }, view: V(.55, -.9, .45), scale: 68 },
  { id: 'j20', lost: ['nose', 'flapR', 'ailR'], view: V(-.7, .8, .55), scale: 60 },
  { id: 'mig31', lost: [], view: V(.6, .8, .7), scale: 52, wreck: true },
];
const html: Record<string, string> = {};
list.forEach((c, n) => {
  const cv = new Canvas(W, H, [142, 172, 204]); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 3, t = y / H; cv.px[k] = 118 + 74 * t; cv.px[k + 1] = 152 + 56 * t; cv.px[k + 2] = 190 + 34 * t; }
  const m = createModel(c.id, undefined, true, true), d = VEHICLES[c.id]; m.lodFar.forEach((o) => (o.visible = false)); m.gearParts.forEach((g) => { if (!g.door) g.o.visible = false; });
  let mask = c.lost.reduce((a, p) => a | bit(p), 0); const q = c.bank ? new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), c.bank) : new THREE.Quaternion(); m.root.quaternion.copy(q);
  const parts = c.wreck ? (['nose', 'wingL', 'wingR', 'tail'] as PartName[]) : piecesFor(mask); let had = 0; const all: [string, ReturnType<typeof pieceOf>][] = [];
  for (const p of parts) { all.push([p, pieceOf(m, c.id, p, had, true)]); had |= bit(p); if (p.startsWith('wing')) had |= bit(('ail' + p[4]) as PartName) | bit(('flap' + p[4]) as PartName); }
  if (c.wreck) mask = had;
  syncBreak(m, c.id, mask); draw(cv, m.root, c.view, c.scale * .84, W * .55, H * .42, [0, 0, W, H]);
  const go: Record<string, [THREE.Vector3, THREE.Euler]> = { wingL: [V(3.6, -1.4, -2.2), new THREE.Euler(.25, .3, -.7)], wingR: [V(-3.4, -.8, -2), new THREE.Euler(-.2, -.3, .6)], tail: [V(0, 1.6, -3), new THREE.Euler(.5, 0, .1)], nose: [V(0, -.6, 3.2), new THREE.Euler(.5, .3, 0)], engR: [V(-1, -1.2, -3.2), new THREE.Euler(-.4, .2, .3)], ailL: [V(1.4, .8, -2.2), new THREE.Euler(.8, .2, .4)], ailR: [V(-1.5, .9, -2.3), new THREE.Euler(.8, .1, .5)], flapR: [V(-.6, -.4, -2.9), new THREE.Euler(-.7, 0, .3)], bay: [V(6.5, -2.5, 4.5), new THREE.Euler(.5, .4, .7)] };
  for (const [p, x] of all) { if (!x) { console.log(c.id, p, '没有'); continue; } const g = new THREE.Group(), [mv, r] = go[p]; x.o.position.copy(x.at).add(mv); x.o.rotation.copy(r); g.add(x.o); g.quaternion.copy(q); draw(cv, g, c.view, c.scale * .84, W * .55, H * .42, [0, 0, W, H]); }
  writeFileSync(`${out}/p${n}.png`, cv.png());
  const pp = freshParts(d, d.hp)!; for (const p of [...c.lost, ...(c.lost.includes('wingL') ? ['flapL'] : [])]) pp.hp[PI[p as PartName]] = 0; for (const [p, v] of Object.entries(c.hurt ?? {})) pp.hp[PI[p as PartName]] *= v as number; html['p' + n] = c.wreck ? '' : partsStatus(d, partsWire(pp), .62)!;
});
writeFileSync(`${out}/html.json`, JSON.stringify(html));
