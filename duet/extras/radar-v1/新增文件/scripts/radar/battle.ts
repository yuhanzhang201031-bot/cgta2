// 电脑对电脑的空战统计：发射、命中、击落、弹种、步耗时。改前改后各跑一次就能比。
// 用法：npx tsx scripts/radar/battle.ts [秒数=180] [地图=pacific] [每队几架=12] [种子=1000]
import { performance } from 'node:perf_hooks';
import { Match, TICK_HZ } from '../../src/shared/match';
const secs = Number(process.argv[2] ?? 180), map = process.argv[3] ?? 'pacific', n = Number(process.argv[4] ?? 12), seed = Number(process.argv[5] ?? 1000);
(globalThis as any).__matchSeed = seed;
const shot: Record<string, number> = {}, hit: Record<string, number> = {}, kill: Record<string, number> = {}, brk: Record<string, number> = {}, spec = new Map<number, string>();
let boomHit = 0;
const m = new Match({ name: 't', map, mode: 'air', objective: 'tdm', isPublic: true, maxPlayers: n, teamSize: n, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p, msg: any) => {
  if (msg.t !== 'snap') return;
  for (const ev of msg.ev) {
    if (ev.k === 'msl') { spec.set(ev.id, ev.sp); shot[ev.sp] = (shot[ev.sp] ?? 0) + 1; }
    if (ev.k === 'kill') kill[ev.c] = (kill[ev.c] ?? 0) + 1;
    if (ev.k === 'brk') { const s = spec.get(ev.id) ?? '?'; brk[s] = (brk[s] ?? 0) + 1; }
  }
});
const note = m.noteDamage.bind(m); // 直接命中：同一步里 boom 带 mid，前面有 hit
const event = m.event.bind(m); let lastHit = false;
m.event = (e: any) => { if (e.k === 'hit') lastHit = true; if (e.k === 'boom' && e.mid !== undefined) { if (lastHit) { const s = spec.get(e.mid) ?? '?'; hit[s] = (hit[s] ?? 0) + 1; boomHit++; } lastHit = false; } if (e.k === 'msl') spec.set(e.id, e.sp); event(e); };
m.noteDamage = note;
m.addPlayer(1, 'Observer');
const N = secs * TICK_HZ; let worst = 0; const t0 = performance.now(); let bad = 0;
for (let i = 0; i < N; i++) { const a = performance.now(); m.step(1 / TICK_HZ); worst = Math.max(worst, performance.now() - a); for (const e of m.ents.values()) if (!Number.isFinite(e.s.x + e.s.y + e.s.z)) bad++; }
const ms = (performance.now() - t0) / N, sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
console.log(`${map} ${n}v${n} ${secs} 秒：每步 ${ms.toFixed(3)} ms，最慢 ${worst.toFixed(1)} ms，NaN ${bad}`);
console.log(`  发射 ${sum(shot)}，直接命中 ${sum(hit)}（${((100 * sum(hit)) / Math.max(1, sum(shot))).toFixed(0)}%），散架 ${sum(brk)}，击落 ${sum(kill)}`);
console.log('  每种弹 发射/命中：' + Object.keys(shot).sort((a, b) => shot[b] - shot[a]).map((k) => `${k} ${shot[k]}/${hit[k] ?? 0}`).join('  '));
console.log('  击落原因：' + Object.entries(kill).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('  '));
