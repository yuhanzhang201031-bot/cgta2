// 画面这边的检查：状态小图的大小和行数、三种语言的字、残骸会掉落会清掉、机翼断了那一侧的挂弹跟着没。
// 用法：npx tsx --import ./scripts/parts/node-stub.mjs scripts/parts/view-check.ts
import * as THREE from 'three';
import { AIRCRAFT, VEHICLES } from '../../src/shared/vehicles';
import { PARTS, PI, bit, freshParts, hasParts, partsWire } from '../../src/shared/airparts';
import { setLang } from '../../src/client/i18n';
import { partsStatus } from '../../src/client/partsView';
import { partText, tidy } from '../../src/client/partsWords';
import { createModel } from '../../src/client/render/models';
import { AirDebris, piecesFor, syncBreak } from '../../src/client/render/airBreak';
let ok = 0, bad = 0; const T = (c: unknown, s: string) => { if (c) ok++; else { bad++; console.log('不对：' + s); } };
for (const d of AIRCRAFT) for (const lang of ['zh-CN', 'en', 'ja'] as const) {
  setLang(lang, false); const p = freshParts(d, d.hp)!, n = hasParts(d).filter(Boolean).length;
  T(partsStatus(d, undefined, 1) === null, '旧服务器退回老图');
  const good = partsStatus(d, partsWire(p), 1)!; T((good.match(/<path/g) ?? []).length === n && !/p-(hurt|bad|off)/.test(good), `${d.id} 完好时画 ${n} 块`);
  for (let k = 0; k < 40; k++) { const q = freshParts(d, d.hp)!; q.hp = q.max.map((m) => m * (Math.random() < .5 ? 1 : Math.random() * 1.2 - .2)); q.hp.forEach((h, i) => { if (h <= 0 && q.max[i] > 0) q.lost |= 1 << i; q.hp[i] = Math.max(0, Math.min(q.max[i], h)); }); const h = partsStatus(d, partsWire(q), .5, k % 2 ? 12 : 1)!; if ((h.match(/<li/g) ?? []).length > 4 || /undefined|NaN/.test(h)) { T(false, `${d.id} ${lang} 行数或内容`); break; } }
  const nums = [...good.matchAll(/ d="([^"]+)"/g)].flatMap((m) => m[1].match(/[\d.]+/g)!.map(Number)); T(Math.max(...nums) <= 70, '不出框');
  for (const p of PARTS) for (const k of ['x', 'h']) T(partText(k + p) && !/[{}]/.test(partText(k + p)!), '词 ' + k + p);
}
T(partText('engine') === undefined && partText('crew') === undefined && partText('hull') === undefined, '坦克军舰的词照旧查词典'); T(tidy(['xwingL', 'xailL', 'xflapL', 'xtail']).join() === 'xwingL,xtail', '机翼断了不重复说副翼襟翼'); T(piecesFor(bit('wingL') | bit('ailL') | bit('flapL')).join() === 'wingL', '机翼带着副翼襟翼掉一整块');
const fx = { n: 0, smokePuff() { this.n++; }, fire() {} };
for (const d of AIRCRAFT) {
  const m = createModel(d.id, undefined, true, true), sc = new THREE.Group(), D = new AirDebris(sc, () => 10, fx), before = m.root.children.length;
  m.root.position.set(0, 800, 0); let nan = false;
  T(D.shed(m, d.id, 'wingL', 0, true, new THREE.Vector3(0, 0, 220)), d.id + ' 左翼残骸'); syncBreak(m, d.id, bit('wingL') | bit('ailL') | bit('flapL'));
  const left = (m.stores?.userData.lists as THREE.Object3D[][] | undefined)?.flat().filter((o) => o.visible && o.parent!.visible && (o.parent?.position.x ?? 0) > .9).length ?? 0; T(left === 0, d.id + ' 左翼的挂弹还在 ' + left);
  D.wreck(m, d.id, bit('wingL') | bit('ailL') | bit('flapL'), false, new THREE.Vector3(0, 0, 220)); T(D.count >= 5, d.id + ' 击毁分成 ' + D.count + ' 块');
  const y0 = sc.children[0].position.y; for (let k = 0; k < 40; k++) D.update(.05); T(sc.children[0].position.y < y0 - 5, d.id + ' 往下掉'); for (let k = 0; k < 1300; k++) { D.update(.05); for (const o of sc.children) if (!Number.isFinite(o.position.y)) nan = true; } T(!nan && D.count === 0 && sc.children.length === 0, d.id + ' 最后清干净');
  syncBreak(m, d.id, 0); T(m.root.children.length === before, d.id + ' 修好复原');
}
T(fx.n > 0, '有烟'); console.log(`${ok} 项通过，${bad} 项不对`); process.exit(bad ? 1 : 0);
