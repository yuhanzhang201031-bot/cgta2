// 大地图分块加载时，远处的规则计算不能拖慢。
// 照服务器的样子跑 200 公里地图上的电脑对战（联机房间、雷达开着，每步之间让出事件循环，后台读盘能落地），
// 中途不断把一些飞机、坦克、军舰挪到几十公里外，让它们从远处往回赶：电脑往前看地形、雷达长视线、找路都会问到远处的地块。
// 量的东西：
//   一步多久（中位、99%、最慢），一步里当场从硬盘读了几块细地块；
//   单位脚下是不是细地形（store.ready）。“远处用粗地形”只许用在没人的地方，单位脚下必须一直是细的。
// 同一局跑两遍：旧规则（任何地块都当场读）和新规则（big/keepNear.ts：只当场读单位身边的，远处先用粗地形、后台再读）。
// 用法：MAPS_DIR=/path/to/maps npx tsx scripts/big/far-rules.ts [秒=180] [both|new|old]
// both（默认）：新旧各在一个单独的进程里跑，免得后跑的那个沾了先跑的那个算好的弹道表之类的光。
import { Room, sanitizeOpts } from '../../src/shared/room';
import { TICK_HZ } from '../../src/shared/match';
import { isAir, isGround, isNaval } from '../../src/shared/vehicles';
import { openBigMap } from '../../src/server/bigmaps';
import { BIG_MAPS } from '../../src/shared/maps';
import type { BigStore } from '../../src/shared/big/store';
import { execFileSync } from 'node:child_process';
import * as mapFit from '../../src/shared/mapFit';

export const PASS = { worstMs: 60, p99Ms: 12, onCoarse: 0 };
const secs = Number(process.argv[2] ?? 180), which = process.argv[3] ?? 'both';
const dir = process.env.MAPS_DIR ?? 'maps', def = BIG_MAPS[0];

async function run(old: boolean) {
  const opened = openBigMap(def.tiles!, dir);
  if (!opened) { console.log(`${dir}/${def.tiles} 里没有地图数据，设置 MAPS_DIR`); process.exit(2); }
  const st: BigStore = opened;
  if (old || !st.keepNear) st.keepNear = () => {};
  // 服务器启动时先算好舰炮弹道表（server/index.ts）；旧底稿没有这一步时跳过
  (mapFit as any).warmGunnery?.(); // 旧规则：从不设“有人的地方”，任何地块都当场读
  (globalThis as any).__matchSeed = 3;
  let k = 7; const rnd = () => { k = (k * 48271) % 2147483647; return k / 2147483647; };
  const room = new Room('AUTO1', sanitizeOpts({ name: 'far', map: def.id, mode: 'combined', objective: 'capture', teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600, radar: 'real' }));
  const m = room.match;
  m.addPlayer(1, 'Watcher');
  const ms: number[] = [], readsPer: number[] = [];
  const slow: string[] = [];
  let onCoarse = 0, unitSteps = 0, moved = 0, maxReads = 0;
  // 读盘计数：包住 source.sync
  let reads = 0; const sync0 = st.source.sync!; st.source.sync = (p: string) => { reads++; return sync0(p); };
  const fc = w0(m);
  for (let i = 0; i < secs * TICK_HZ; i++) {
    // 每 20 秒把几架飞机、两辆坦克、一条船挪到远处
    if (i > 20 * TICK_HZ && i % (20 * TICK_HZ) === 0) moved += scatter(m, st, fc, rnd);
    reads = 0;
    const a = performance.now(); m.step(1 / TICK_HZ); const took = performance.now() - a; ms.push(took);
    if (took > 100) slow.push(`第 ${i} 步 ${took.toFixed(0)} ms，读盘 ${reads} 块`);
    readsPer.push(reads); maxReads = Math.max(maxReads, reads);
    for (const e of m.ents.values()) {
      if (!e.alive || e.kind !== 'veh') continue;
      unitSteps++;
      if (!st.ready(e.s.x, e.s.z)) onCoarse++;
    }
    await new Promise((r) => setImmediate(r)); // 服务器两步之间会空出来，后台读盘在这里落地
  }
  ms.sort((a, b) => a - b);
  const q = (p: number) => ms[Math.min(ms.length - 1, Math.floor(ms.length * p))];
  const readSteps = readsPer.filter((r) => r > 0).length;
  const r = { rule: old ? '旧（全部当场读）' : '新（只当场读身边）', median: +q(0.5).toFixed(2), p99: +q(0.99).toFixed(2), worst: +q(1).toFixed(1), readSteps, maxReads, onCoarse, unitSteps, moved, far: { ...(st.farStats ?? { coarse: 0, queued: 0, nearReads: 0, midReads: 0 }) }, loaded: st.stats.loaded, memMB: Math.round(process.memoryUsage().rss / 1e6), tickets: m.tickets.map(Math.round).join('/') };
  console.log(`${r.rule}：一步 中位 ${r.median} / 99% ${r.p99} / 最慢 ${r.worst} ms；当场读盘的步 ${readSteps}，一步最多读 ${maxReads} 块；单位脚下不是细地形 ${onCoarse}/${unitSteps}；挪到远处 ${moved} 次；粗地形回答 ${r.far.coarse} 次，后台读 ${r.far.queued} 块，身边当场读 ${r.far.nearReads}，粗块当场读 ${r.far.midReads}；内存 ${r.memMB} MB；积分 ${r.tickets}`);
  if (slow.length) console.log('  慢的步：' + slow.slice(0, 8).join('；'));
  return r;
}
/** 战场中心：双方出生点的中点 */
function w0(m: any) { const a = m.w.spawns[0].ground[0] ?? m.w.airfields[0], b = m.w.spawns[1].ground[0] ?? m.w.airfields[1]; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; }
function scatter(m: any, st: BigStore, c: { x: number; z: number }, rnd: () => number) {
  let n = 0; const lim = 90000;
  const far = () => { for (let t = 0; t < 50; t++) { const a = rnd() * Math.PI * 2, d = 35000 + rnd() * 45000, x = Math.max(-lim, Math.min(lim, c.x + Math.cos(a) * d)), z = Math.max(-lim, Math.min(lim, c.z + Math.sin(a) * d)); return { x, z }; } return { x: c.x, z: c.z }; };
  const live = [...m.ents.values()].filter((e: any) => e.alive && e.kind === 'veh');
  const pick = (f: (e: any) => boolean, k: number) => live.filter(f).slice(0, k);
  for (const e of pick((e) => isAir(e.def.cls), 4)) { const p = far(); e.s.x = p.x; e.s.z = p.z; e.s.y = Math.max(0, st.height(p.x, p.z)) + 900; e.s.onGround = false; n++; }
  for (const e of pick((e) => isGround(e.def.cls), 2)) { for (let t = 0; t < 40; t++) { const p = far(); const h = st.height(p.x, p.z); if (h > 8 && h < 600) { e.s.x = p.x; e.s.z = p.z; e.s.y = h + 1; n++; break; } } }
  for (const e of pick((e) => isNaval(e.def.cls), 1)) { for (let t = 0; t < 40; t++) { const p = far(); if (st.height(p.x, p.z) < -40) { e.s.x = p.x; e.s.z = p.z; n++; break; } } }
  return n;
}
async function main() {
  if (which === 'both') {
    // 各开一个进程；每个进程最后一行是 JSON
    const one = (w: string) => { let out = ''; try { out = execFileSync(process.execPath, [...process.execArgv, process.argv[1], String(secs), w], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 }); } catch (e: any) { out = String(e.stdout ?? ''); } const lines = out.trim().split('\n'); console.log(lines.slice(0, -1).join('\n')); return JSON.parse(lines[lines.length - 1]); };
    const n = one('new'), o = one('old');
    const ok = n.worst <= PASS.worstMs && n.p99 <= PASS.p99Ms && n.onCoarse <= PASS.onCoarse;
    console.log(`${ok ? 'PASS' : 'FAIL'} 新规则：最慢一步 ${n.worst} ms（要 ≤ ${PASS.worstMs}，旧规则 ${o.worst}），99% ${n.p99} ms（要 ≤ ${PASS.p99Ms}，旧规则 ${o.p99}），单位脚下粗地形 ${n.onCoarse} 次（要 0）`);
    process.exit(ok ? 0 : 1);
  }
  const r = await run(which === 'old');
  console.log(JSON.stringify(r));
  process.exit(0);
}
main();
