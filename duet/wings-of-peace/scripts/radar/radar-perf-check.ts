// 12 对 12 时雷达每步要花多少时间。真的开一局离线空战，24 架都在天上，量 MatchRadar.step()。标准是每一步都不超过 1 毫秒。
// 电脑会随时被内存回收、编译打断，和雷达无关。所以同一局（种子一样，每步算的东西完全一样）跑三遍，每步取最小的一次来判断；原始的也打印出来。
// 运行：npx tsx scripts/radar/radar-perf-check.ts [秒数，默认 25]
import { Room, sanitizeOpts } from '../../src/shared/room';
const secs = Number(process.argv[2] ?? 25), SKIP = 400; let bad = 0;
function play(map: string) {
  (globalThis as unknown as { __matchSeed?: number }).__matchSeed = 4;
  const r = new Room('LOCAL', sanitizeOpts({ name: 't', map, mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 12, bots: true, difficulty: 'hard', timeLimit: 900 })), m = r.match; m.localAirframes = true; r.join(1, 'A', 'x', () => {});
  const radar = m.radar!, step = radar.step.bind(radar), t: number[] = []; let up = 0;
  radar.step = () => { const a = performance.now(); step(); t.push(performance.now() - a); };
  for (let i = 0; i < secs * 40; i++) { m.step(1 / 40); let n = 0; for (const e of m.ents.values()) if (e.alive && !e.s.onGround && e.kind === 'veh') n++; up = Math.max(up, n); }
  return { t: t.slice(SKIP), up, mark: radar.core.digest() };
}
play('alpine'); // 热身，不算
for (const map of ['alpine', 'metro', 'desert']) {
  const runs = [play(map), play(map), play(map)], raw = runs.flatMap((r) => r.t), best = runs[0]!.t.map((_, i) => Math.min(...runs.map((r) => r.t[i]!))), avg = raw.reduce((a, b) => a + b, 0) / raw.length, sorted = [...raw].sort((a, b) => a - b), same = runs.every((r) => r.mark === runs[0]!.mark);
  const top = Math.max(...best), over = raw.filter((v) => v > 1).length;
  console.log(`${map}：天上最多 ${runs[0]!.up} 架，平均每步 ${avg.toFixed(3)} 毫秒，99% 在 ${sorted[Math.floor(sorted.length * 0.99)]!.toFixed(2)} 以内；雷达自己最慢的一步 ${top.toFixed(2)} 毫秒；算上电脑被打断，${raw.length} 步里 ${over} 步超过 1 毫秒，最长 ${sorted.at(-1)!.toFixed(2)}`);
  if (top > 1 || !same || runs[0]!.up < 20) bad++;
}
console.log(bad ? '没过' : '通过：每步不超过 1 毫秒'); process.exit(bad ? 1 : 0);
