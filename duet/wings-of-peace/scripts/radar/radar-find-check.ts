// L6 到 L10 的检查：看不看得见是个可能性，低空、横着飞、隐身、地形各怎么影响。都是从外面摆场面、推进雷达、数结果。
// 运行：npx tsx scripts/radar/radar-find-check.ts
import { RadarCore, chance, visible } from '../../src/shared/radar/core';
import type { RadarEnv, RadarUnit } from '../../src/shared/radar/core';
import { TIERS, sensorsOf } from '../../src/shared/radar/specs';
import { SightMap } from '../../src/shared/radar/sight';
import { decodeScreen } from '../../src/shared/radar/radarScreen';
import { buildWorld } from '../../src/shared/world';
import { MAP_BY_ID } from '../../src/shared/maps';
import { VEHICLES } from '../../src/shared/vehicles';

let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  没过', n, JSON.stringify(got)?.slice(0, 500)); } };
const flat: RadarEnv = { blocked: () => false, ground: () => 0, backdropM: 4000 }, D = Math.PI / 180;
type Tier = 'pulse' | 'doppler' | 'doppler2' | 'pesa' | 'aesa';
const SETS: Tier[] = ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'], NAME = { pulse: '老脉冲', doppler: '早期多普勒', doppler2: '多普勒', pesa: '无源相控阵', aesa: '有源相控阵' };
function plane(id: number, team: number, x: number, y: number, z: number, yaw = 0, speed = 250, tier: Tier = 'doppler2', more: Partial<RadarUnit> = {}): RadarUnit {
  const h = yaw * D / 2; return { id, team, alive: true, onGround: false, x, y, z, qx: 0, qy: Math.sin(h), qz: 0, qw: Math.cos(h), vx: Math.sin(yaw * D) * speed, vy: 0, vz: Math.cos(yaw * D) * speed, radar: { ...TIERS[tier], rangeM: 8000 }, stealth: 0, jammer: null, rwr: true, want: -1, ...more };
}
const pct = (v: number) => (v * 100).toFixed(0) + '%';
/** 同一个场面换 N 个种子，每次照 sec 秒，算出扫过它的次数里有几成看见 */
function rate(us: () => RadarUnit[], sec = 14, N = 30, env = flat) { let looks = 0, seen = 0; for (let k = 1; k <= N; k++) { const c = new RadarCore(env, 40, k * 77), u = us(); for (let i = 0; i < sec * 40; i++) { c.step(u); const v = c.lastLook(u[0]!.id, u[1]!.id); if (v) { looks++; if (v === 'seen') seen++; } } } return looks ? seen / looks : 0; }

console.log('L6 能不能发现');
{
  const at = (d: number, more: Partial<RadarUnit> = {}, yaw = 180) => rate(() => [plane(1, 0, 0, 3000, 0, 0, 0), plane(2, 1, 0, 3000, d, yaw, 250, 'doppler2', more)].map((u) => ({ ...u })));
  const row = [4000, 5500, 6400, 7000, 7400, 7800, 8200, 8600, 9000].map((d) => [d, at(d)] as const); console.log('  迎头，按距离：' + row.map(([d, p]) => `${d / 1000} 公里 ${pct(p)}`).join('，'));
  ok('近处一定看见，远处一定看不见', row[0]![1] === 1 && row.at(-1)![1] === 0); ok('中间是慢慢变的，不是一过线就看见', row.filter(([, p]) => p > 0.05 && p < 0.95).length >= 3 && row.every(([, p], i) => !i || p <= row[i - 1]![1] + 0.05), row);
  ok('可能性在 0 到 1，越远越小', [0, 0.5, 0.75, 0.9, 1, 1.1, 2].every((x, i, a) => chance(x) >= 0 && chance(x) <= 1 && (!i || chance(x) <= chance(a[i - 1]!))));
  const big = at(8000, { stealth: -0.25 }), small = at(6400, { stealth: 0.1 }); ok('大飞机更容易看见，小飞机更难', big > at(8000) + 0.2 && small < at(6400) - 0.02, [big, at(8000), small, at(6400)]);
  const v = (yaw: number, more: Partial<RadarUnit> = {}) => visible(plane(2, 1, 0, 0, 5000, yaw, 250, 'aesa', more), 0, 0, 5000, 5000); ok('朝向：侧面比迎头显眼', v(90) > v(180) * 1.1 && v(0) > v(180), [v(180), v(90), v(0)]);
  const high = rate(() => [plane(1, 0, 0, 200, 0, 0, 0), plane(2, 1, 0, 3000, 6300, 180)]), lowt = rate(() => [plane(1, 0, 0, 20, 0, 0, 0), plane(2, 1, 0, 40, 6300, 180)]); ok('高度：同样远，贴地的更难看见', high > lowt + 0.1, [high, lowt]);
}

console.log('L7 低空');
{
  const res: number[] = [];
  for (const t of SETS) { const lo = rate(() => [plane(1, 0, 0, 2500, 0, 0, 0, t), plane(2, 1, 0, 80, 3600, 180)]), hi = rate(() => [plane(1, 0, 0, 2500, 0, 0, 0, t), plane(2, 1, 0, 2500, 3600, 180)]); res.push(lo); console.log(`  ${NAME[t]}：3.6 公里外贴地 80 米，从 2500 米往下看，扫过时看见 ${pct(lo)}；同高度 ${pct(hi)}`); ok(`${NAME[t]}：同高度看得见`, hi > 0.95, hi); }
  ok('老雷达往下几乎看不到，新雷达好很多', res[0]! < 0.05 && res[2]! > 0.8 && res[4]! > 0.9 && res[1]! > res[0]!, res);
}

console.log('L8 横着飞');
/** 锁住以后目标改成横着飞，多久断；返回断的比例和平均几秒断 */
function shake(t: Tier, y0: number, y1: number, yaw: number, N = 40) {
  let broke = 0, sum = 0; for (let k = 1; k <= N; k++) { const c = new RadarCore(flat, 40, k * 131), me = plane(1, 0, 0, y0, 0, 0, 0, t, { want: 2 }), b = plane(2, 1, 0, y1, y1 < 500 ? 2200 : 3500, 180, 250); let i = 0; for (; i < 2400 && !c.lockOf(1).locked; i++) { c.step([me, b]); } if (!c.lockOf(1).locked) continue;
    // 绕着我转，一直保持同一个夹角，像真的在“横着飞躲锁定”
    let t0 = -1; for (let j = 0; j < 320; j++) { const a = Math.atan2(b.x, b.z) + 0, h = a + (yaw - 0) * D; b.vx = Math.sin(h) * 250; b.vz = Math.cos(h) * 250; b.qy = Math.sin(h / 2); b.qw = Math.cos(h / 2); b.x += b.vx / 40; b.z += b.vz / 40; me.qy = Math.sin(Math.atan2(b.x, b.z) / 2); me.qw = Math.cos(Math.atan2(b.x, b.z) / 2); c.step([me, b]); if (!c.lockOf(1).locked) { t0 = j / 40; break; } }
    if (t0 >= 0) { broke++; sum += t0; } } return [broke / N, broke ? sum / broke : 0] as const;
}
{
  const lv: number[] = [], lo: number[] = [];
  for (const t of SETS) { const a = shake(t, 3000, 3000, 90), b = t === 'pulse' ? null : shake(t, 1500, 150, 90), head = shake(t, 3000, 3000, 180), off = shake(t, 3000, 3000, 130); lv.push(a[0]); if (b) lo.push(b[1] || 9);
    console.log(`  ${NAME[t]}：同高度横飞 8 秒内甩掉 ${pct(a[0])}，平均 ${a[1].toFixed(1)} 秒；${b ? `贴地横飞 ${pct(b[0])}，平均 ${b[1].toFixed(1)} 秒` : '贴地本来就锁不上'}；迎头 ${pct(head[0])}；斜 40 度 ${pct(off[0])}`);
    ok(`${NAME[t]}：迎头飞不会丢`, head[0] === 0, head); if (b) ok(`${NAME[t]}：贴地横飞一定甩得掉`, b[0] > 0.9, b); ok(`${NAME[t]}：不够横就甩不掉`, off[0] < 0.1, off); }
  ok('同高度横飞：老雷达丢得明显比新雷达多', lv[0]! > 0.8 && lv[4]! < lv[0]! - 0.4 && lv[1]! > lv[4]! + 0.2, lv);
}

console.log('L9 隐身');
{
  /** 从远往近飞，第一次搜到时的距离 */
  const find = (id: string, yaw: number, more: Partial<RadarUnit> = {}, t: Tier = 'doppler2') => { let s = 0; const N = 15, k0 = sensorsOf(id, VEHICLES[id] ?? { radar: 8000 }); for (let k = 1; k <= N; k++) { const c = new RadarCore(flat, 40, k * 9), me = plane(k, 0, 0, 3000, 0, 0, 0, t); me.radar = { ...me.radar!, notch: 0 }; let d = 9600; for (; d > 300 && !c.contactState(k, 90); d -= 5) c.step([me, plane(90, 1, 0, 3000, d, yaw, 200, 'aesa', { stealth: k0.stealth, ...more })]); s += d; } return s / N; };
  const f15 = find('f15ex', 180), f = find('f22', 180), side = find('f22', 90), tail = find('f22', 0), bay = find('f22', 180, { bay: 2 }), load = find('f16c', 180, { stores: 10 }), clean = find('f16c', 180);
  console.log(`  多普勒雷达（标准 8 公里）搜到的距离：F-15EX 迎头 ${(f15 / 1000).toFixed(1)}；F-22 迎头 ${(f / 1000).toFixed(1)}，侧面 ${(side / 1000).toFixed(1)}，背后 ${(tail / 1000).toFixed(1)}，迎头开弹舱 ${(bay / 1000).toFixed(1)}；F-16C 光身 ${(clean / 1000).toFixed(1)}，挂 10 件 ${(load / 1000).toFixed(1)} 公里`);
  ok('隐身机要近一半以上才发现', f < f15 * 0.5, [f, f15]); ok('正面最难，背后好一点，侧面最容易', side > tail && tail > f * 1.1, [f, side, tail]); ok('开弹舱明显更容易被看见', bay > f * 1.5, [bay, f]); ok('外挂多的更容易被看见', load > clean + 300, [load, clean]);
  for (const id of ['f35a', 'su57', 'j20', 'b2']) ok(`${id} 也比普通飞机晚发现`, find(id, 180) < f15 * 0.7, id);
}

console.log('L10 地形');
{
  let hide = false; const c = new RadarCore({ ...flat, blocked: () => hide }), us = [plane(1, 0, 0, 3000, 0, 0, 0, 'doppler2'), plane(2, 1, 0, 3000, 4000, 180, 0)]; us[0]!.radar!.notch = 0;
  for (let i = 0; i < 600; i++) c.step(us); ok('没挡住时看得见', c.contactState(1, 2) === 2); hide = true; let shaky = false, ghost = 0; for (let i = 0; i < 400; i++) { c.step(us); const t = decodeScreen(c.me(1))!.targets[0]; if (t) { ghost = i / 40; shaky ||= t.shaky; } } ok('躲到山后，先不稳再消失', shaky && ghost > 1 && ghost < 7 && c.contactState(1, 2) === 0, ghost);
  hide = false; const n = c.tick; let one = 0, two = 0, hits = 0; for (let i = 0; i < 400 && !two; i++) { c.step(us); if (c.lastLook(1, 2) === 'seen') hits++; if (hits && !one) { one = c.tick - n; ok('露出来的第一下还不算搜到', c.contactState(1, 2) === 0); } if (c.contactState(1, 2)) two = c.tick - n; } ok('露出来以后要重新扫中两次', hits === 2 && two > one, [hits, one, two]);
}
/** 真地图：快算的视线和逐点细查比，再比用时 */
for (const map of ['alpine', 'desert', 'pacific', 'metro']) {
  const w = buildWorld(MAP_BY_ID[map]!, false), s = new SightMap(w), t0 = performance.now(); s.prepare(1e9); const ready = performance.now() - t0; let seed = 5; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, L: number[][] = [];
  for (let i = 0; i < 3000; i++) { const p = [] as number[]; for (let k = 0; k < 2; k++) { const x = (r() * 2 - 1) * w.half * 0.9, z = (r() * 2 - 1) * w.half * 0.9, low = Math.max(0, w.heightAt(x, z)); p.push(x, low + 60 + r() * r() * 2500, z); } L.push(p); }
  let hid = 0, off = 0; for (const [a, b, c0, d, e, f] of L as [number, number, number, number, number, number][]) { const fast = s.blocked(a, b, c0, d, e, f), slow = w.raycast(a, b, c0, d, e, f, 6) >= 0; if (slow) hid++; if (fast !== slow) off++; }
  const tm = (fn: (p: number[]) => unknown) => { const a = performance.now(); for (const p of L) fn(p); return (performance.now() - a) / L.length; }; const q = tm((p) => s.blocked(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!)), o = tm((p) => w.raycast(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, 18) >= 0);
  console.log(`  ${map}：3000 条视线，挡住 ${hid} 条，和细查不同 ${off} 条；一条 ${(q * 1000).toFixed(0)} 微秒，原来 ${(o * 1000).toFixed(0)} 微秒；整张图预备 ${ready.toFixed(0)} 毫秒`);
  ok(`${map}：快算和细查一致（差不到 0.5%）`, off <= 15, off); ok(`${map}：快了一倍以上`, q < o / 2, [q, o]);
}
console.log(`\n雷达发现：${pass} 项通过，${fail} 项没过`); process.exit(fail ? 1 : 0);
