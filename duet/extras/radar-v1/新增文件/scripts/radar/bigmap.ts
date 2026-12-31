// 200 千米宽的假地图（平地加丘陵），只看大图上的距离换算、步耗时和导弹能不能打到。真地图的瓦片不在源码包里。
// 用法：npx tsx scripts/radar/bigmap.ts [秒数=120]
import { Match, TICK_HZ } from '../../src/shared/match';
import { MAPS } from '../../src/shared/maps';
import { World } from '../../src/shared/world';
import { BigWorld } from '../../src/shared/big/bigworld';
class Hills extends World { override heightAt(x: number, z: number) { return 60 + 120 * Math.sin(x / 2300) * Math.cos(z / 3100); } override surfAt() { return 0 as any; } override groundAt(x: number, z: number) { return this.heightAt(x, z); } }
void BigWorld;
const w = new Hills(MAPS[0]); w.half = 100000;
for (const t of [0, 1]) w.spawns[t].air = [-6000, 0, 6000].map((x) => ({ x, z: t ? 30000 : -30000, y: 5000, heading: t ? Math.PI : 0 })) as any;
const secs = Number(process.argv[2] ?? 120), shot: Record<string, number> = {}, kill: Record<string, number> = {}; let far = 0;
const m = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: true, maxPlayers: 12, teamSize: 12, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p, msg: any) => { if (msg.t === 'snap') for (const e of msg.ev) { if (e.k === 'msl') shot[e.sp] = (shot[e.sp] ?? 0) + 1; if (e.k === 'kill') kill[e.c] = (kill[e.c] ?? 0) + 1; } }, w);
m.addPlayer(1, 'Observer');
const launch = m.launchMissile.bind(m); m.launchMissile = (e, sp, t, d, s) => { const o = m.ents.get(t); if (o) far = Math.max(far, Math.hypot(o.s.x - e.s.x, o.s.z - e.s.z)); launch(e, sp, t, d, s); };
const t0 = performance.now(); let worst = 0; for (let i = 0; i < secs * TICK_HZ; i++) { const a = performance.now(); m.step(1 / TICK_HZ); worst = Math.max(worst, performance.now() - a); }
console.log(`大图 ${secs} 秒：每步 ${((performance.now() - t0) / secs / TICK_HZ).toFixed(2)} ms，最慢 ${worst.toFixed(1)}，最远一次发射 ${(far / 1000).toFixed(1)} 千米`);
console.log('发射', JSON.stringify(shot), '击落', JSON.stringify(kill));
