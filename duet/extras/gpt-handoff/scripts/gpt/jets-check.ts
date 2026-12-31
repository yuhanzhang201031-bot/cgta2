// 检查一份飞机外形数据：真机尺寸、面数、坏顶点、和已有机型的 id 不重复。
// 用法：npx tsx scripts/gpt/jets-check.ts <specs 文件，默认 src/client/ext/newjets/batch2.js> [要求的 id，逗号分隔]
import { resolve } from 'node:path';
import * as THREE from 'three';
import { buildJet } from '../../src/client/ext/newjets/buildJet.js';
import { GAME_IDS } from './ids';
const file = resolve(process.argv[2] ?? 'src/client/ext/newjets/batch2.js'), want = (process.argv[3] ?? '').split(',').filter(Boolean);
const bad: string[] = [];
async function main() {
  const { SPECS } = await import(file) as { SPECS: any[] };
  for (const id of want) if (!SPECS.some((s) => s.id === id)) bad.push(`缺 ${id}`);
  const own = /newjets.specs\.js$|coldwar.specs\.js$/.test(file);
  for (const s of SPECS) {
    if (!own && GAME_IDS.includes(s.id)) bad.push(`${s.id}：和已有机型重复`);
    if (!s.nameZh || !s.real) { bad.push(`${s.id}：缺中文名或真机尺寸`); continue; }
    const j: any = buildJet(s); j.root.updateMatrixWorld(true);
    let nan = 0, meshes = 0;
    j.root.traverse((m: any) => { if (!m.isMesh) return; meshes++; const p = m.geometry.attributes.position.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) nan++; });
    const { tris, size } = j.root.userData.air;
    // 机头空速管会让全长多出一点，所以全长放宽
    const off = (got: number, real: number) => Math.abs(got / real - 1);
    if (off(size.span, s.real.span) > .03) bad.push(`${s.id}：翼展 ${size.span.toFixed(2)}，真机 ${s.real.span}`);
    if (off(size.height, s.real.h) > .08) bad.push(`${s.id}：高 ${size.height.toFixed(2)}，真机 ${s.real.h}`);
    if (off(size.length, s.real.L) > .08) bad.push(`${s.id}：长 ${size.length.toFixed(2)}，真机 ${s.real.L}`);
    const cap = s.real.span > 25 ? 28000 : 22000;
    if (tris.near < 11000 || tris.near > cap) bad.push(`${s.id}：近景 ${tris.near} 面，要在 11000 到 ${cap} 之间`);
    if (tris.far > 5000) bad.push(`${s.id}：远景 ${tris.far} 面，最多 5000`);
    if (nan) bad.push(`${s.id}：${nan} 个坏顶点`);
    console.log(`${s.id}\t长 ${size.length.toFixed(2)} 翼展 ${size.span.toFixed(2)} 高 ${size.height.toFixed(2)}\t近 ${tris.near} 远 ${tris.far} 面\t${meshes} 个网格`);
  }
  if (bad.length) { console.log(bad.join('\n')); console.log(`不通过：${bad.length} 处`); process.exit(1); }
  console.log('通过');
}
main().catch((e) => { console.log('出错：' + e.message.split('\n')[0]); process.exit(1); });
