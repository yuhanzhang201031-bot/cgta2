// 电脑对电脑的空战：耐打程度、哪些部位掉了、怎么死的。装补丁前后都能跑（没有部位数据时只出前半）。
// 用法：npx tsx scripts/parts/battle.ts [秒数=150] [种子=1000] [地图=...全部]
import { performance } from 'node:perf_hooks';
import { Match, TICK_HZ } from '../../src/shared/match';
import { isAir } from '../../src/shared/vehicles';
const secs = Number(process.argv[2] ?? 150), seed = Number(process.argv[3] ?? 1000), maps = process.argv[4] ? process.argv[4].split(',') : ['pacific', 'desert', 'alpine', 'metro'];
let kills = 0, share = 0, shots = 0, hits = 0, cook = 0, crippled = 0, missKill = 0, hitPlanes = 0, bytes = 0, snaps = 0, nan = 0; const lost: Record<string, number> = {}, cause: Record<string, number> = {}, ms: number[] = [];
let pst = 0, cookMods = 0, alive = 0, aliveSteps = 0;
for (const map of maps) {
  (globalThis as any).__matchSeed = seed;
  const taken = new Map<number, { dmg: number; hits: number }>(), wounded = new Set<number>();
  const m: any = new Match({ name: 't', map, mode: 'air', objective: 'tdm', isPublic: true, maxPlayers: 12, teamSize: 12, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p: number, msg: any) => { if (msg.t === 'snap') { bytes += JSON.stringify(msg).length; snaps++; } });
  const ev = m.event.bind(m);
  m.event = (e: any) => {
    if (e.k === 'msl') shots++;
    for (const x of e.m ?? []) if (x === 'cook') cookMods++; else if (typeof x === 'string' && x[0] === 'x') { lost[x.slice(1)] = (lost[x.slice(1)] ?? 0) + 1; wounded.add(e.tgt ?? e.e); }
    if (e.k === 'hit' && e.d) { const v = m.ents.get(e.tgt); if (v && isAir(v.def.cls)) { const t = taken.get(e.tgt) ?? { dmg: 0, hits: 0 }; t.dmg += e.d / v.maxHp; t.hits++; taken.set(e.tgt, t); if (t.hits === 1) hitPlanes++; if (e.d > 60) hits++; } }
    if (e.k === 'kill' && isAir(m.ents.get(e.ve)?.def.cls ?? 'tank')) { kills++; cause[e.c] = (cause[e.c] ?? 0) + 1; share += taken.get(e.ve)?.dmg ?? 0; if (m.ents.get(e.ve)?.cooked) cook++; if (wounded.has(e.ve)) crippled++; }
    ev(e);
  };
  m.addPlayer(1, 'Observer');
  const t0 = performance.now(), N = secs * TICK_HZ;
  for (let i = 0; i < N; i++) { m.step(1 / TICK_HZ); for (const e of m.ents.values()) { const on = !!e.flight?.pst; if (on && !e._pst) pst++; e._pst = on; } if (i % 40 === 0) for (const e of m.ents.values()) { if (!Number.isFinite(e.s.x + e.s.y + e.s.z + e.hp)) nan++; if (e.alive) alive++; } if (i % 40 === 0) aliveSteps++; }
  ms.push((performance.now() - t0) / N);
}
console.log(JSON.stringify({ seed, kills, shots, bigHits: hits, hitPlanes, dmgPerKill: +(share / Math.max(1, kills)).toFixed(2), cook, cookMods, lostBeforeDeath: crippled, lost, cause, ms: +(ms.reduce((a, b) => a + b) / ms.length).toFixed(2), bytes: Math.round(bytes / snaps), nan, pst }));
