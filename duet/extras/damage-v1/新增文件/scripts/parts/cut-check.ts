// 逐架逐部位检查切口：切得出来、左右没切反、大小合理、切下来的加留下来的面积等于原来（没有多也没有少）、修好以后恢复原样。
// 用法：npx tsx --import ./scripts/parts/node-stub.mjs scripts/parts/cut-check.ts [第几份=0] [共几份=1]
import * as THREE from 'three';
import { practiceAircraft } from '../../src/client/flightRoster';
import { createModel } from '../../src/client/render/models';
import { pieceOf, syncBreak } from '../../src/client/render/airBreak';
import { PARTS, PI, bit, hasParts, type PartName } from '../../src/shared/airparts';
const [part = 0, of = 1] = process.argv.slice(2).map(Number);
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const area = (root: THREE.Object3D, inv: THREE.Matrix4, skip = 'torn') => { let s = 0; root.updateMatrixWorld(true); root.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.name === skip || m.userData.own || (m as any).isInstancedMesh || (m.material as any).userData?.haze || (m.material as any).isShaderMaterial) return; const M = inv.clone().multiply(m.matrixWorld), P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const k = (j: number) => (I ? I.getX(i + j) : i + j); a.fromBufferAttribute(P as any, k(0)).applyMatrix4(M); b.fromBufferAttribute(P as any, k(1)).applyMatrix4(M).sub(a); c.fromBufferAttribute(P as any, k(2)).applyMatrix4(M).sub(a); s += b.cross(c).length() / 2; } }); return s; };
const bad: string[] = []; let n = 0, checks = 0, tMax = 0, tSum = 0;
practiceAircraft.forEach((def, di) => {
  if (di % of !== part) return;
  n++;
  const id = def.id, h = hasParts(def), I = new THREE.Matrix4();
  for (const near of [true, false]) {
    const m = createModel(id, undefined, true, false); m.lod.forEach((o) => (o.visible = near)); m.lodFar.forEach((o) => (o.visible = !near));
    const all = area(m.root, I); if (!near && !m.lodFar.length) continue;
    for (const p of PARTS) {
      if (!h[PI[p]] || p === 'cockpit' || p === 'mid') continue;
      const t = performance.now(); syncBreak(m, id, bit(p)); const ms = performance.now() - t; tMax = Math.max(tMax, ms); tSum += ms; checks++;
      const q = pieceOf(m, id, p as PartName, 0, near), say = (s: string) => bad.push(`${id} ${p} ${near ? '近' : '远'}：${s}`);
      if (!q) { say('没有切出来'); syncBreak(m, id, 0); continue; }
      const cut = area(q.o, I), rest = area(m.root, I), side = /L$/.test(p) ? 1 : /R$/.test(p) ? -1 : 0;
      if (Math.abs(cut + rest - all) > all * .012 && near) say(`面积对不上 ${(100 * (cut + rest - all) / all).toFixed(1)}%`);
      if (side && (p !== 'engL' || h[PI.engR]) && q.at.x * side < .05) say(`左右不对 x=${q.at.x.toFixed(2)}`);
      if (/^wing/.test(p) && cut < all * .035) say(`机翼太小 ${(100 * cut / all).toFixed(1)}%`);
      if (cut > all * .45) say(`切掉太多 ${(100 * cut / all).toFixed(0)}%`);
      if ([...q.o.children].some((o) => [...((o as THREE.Mesh).geometry.attributes.position.array as any)].some((v) => !Number.isFinite(v)))) say('坏点');
      syncBreak(m, id, 0);
      if (Math.abs(area(m.root, I) - all) > 1e-3 * all) say('修好以后没恢复');
    }
  }
});
console.log(`${n} 架，${checks} 次切割，平均 ${(tSum / checks).toFixed(1)} ms，最慢 ${tMax.toFixed(0)} ms，问题 ${bad.length} 处`); bad.forEach((x) => console.log('  ' + x));
