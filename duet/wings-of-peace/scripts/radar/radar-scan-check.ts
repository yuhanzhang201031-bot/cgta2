// L1 到 L5 的检查：天线真的在扫、目标只在扫过那一刻更新、三档宽度、天线高低、搜到跟踪锁定分三步。真的一步一步推进雷达，再从外面看数据，不看内部实现。
// 运行：npx tsx scripts/radar/radar-scan-check.ts
import { RadarCore } from '../../src/shared/radar/core';
import type { RadarEnv, RadarUnit } from '../../src/shared/radar/core';
import { cosDeg, sinDeg } from '../../src/shared/radar/dmath';
import { SCAN, TIERS, frameSeconds, scanPlan, sensorsOf } from '../../src/shared/radar/specs';
import type { ScanWidth } from '../../src/shared/radar/specs';
import { decodeScreen } from '../../src/shared/radar/radarScreen';
import type { RadarScreen } from '../../src/shared/radar/radarScreen';

let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  没过', n, JSON.stringify(got)?.slice(0, 400)); } };
const flat: RadarEnv = { blocked: () => false, ground: () => 0, backdropM: 4000 }, D = Math.PI / 180;
type Tier = keyof typeof TIERS;
const SETS: Tier[] = ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'], NAME: Record<string, string> = { pulse: '老脉冲', doppler: '早期多普勒', doppler2: '多普勒', pesa: '无源相控阵', aesa: '有源相控阵' };
/** 这里很多目标停着不动，横飞会丢的规则先关掉（notch: 0），那条规则在 radar-find-check.ts 里验 */
/** yaw 航向、pitch 抬头、bank 压坡度，度 */
function q(yaw: number, pitch = 0, bank = 0) {
  const [cy, sy] = [Math.cos(yaw * D / 2), Math.sin(yaw * D / 2)], [cp, sp] = [Math.cos(-pitch * D / 2), Math.sin(-pitch * D / 2)], [cb, sb] = [Math.cos(bank * D / 2), Math.sin(bank * D / 2)];
  const m = (a: number[], b: number[]) => [a[3]! * b[0]! + a[0]! * b[3]! + a[1]! * b[2]! - a[2]! * b[1]!, a[3]! * b[1]! - a[0]! * b[2]! + a[1]! * b[3]! + a[2]! * b[0]!, a[3]! * b[2]! + a[0]! * b[1]! - a[1]! * b[0]! + a[2]! * b[3]!, a[3]! * b[3]! - a[0]! * b[0]! - a[1]! * b[1]! - a[2]! * b[2]!];
  const r = m(m([0, sy, 0, cy], [sp, 0, 0, cp]), [0, 0, sb, cb]); return { qx: r[0]!, qy: r[1]!, qz: r[2]!, qw: r[3]! };
}
function plane(id: number, team: number, x: number, y: number, z: number, yaw = 0, speed = 250, tier: Tier | 'none' = 'doppler2', more: Partial<RadarUnit> = {}): RadarUnit {
  return { id, team, alive: true, onGround: false, x, y, z, ...q(yaw), vx: Math.sin(yaw * D) * speed, vy: 0, vz: Math.cos(yaw * D) * speed, radar: tier === 'none' ? null : { ...TIERS[tier], rangeM: 8000, notch: 0 }, stealth: 0, jammer: null, rwr: true, want: -1, ...more };
}
const move = (us: RadarUnit[]) => { for (const u of us) { u.x += u.vx / 40; u.y += u.vy / 40; u.z += u.vz / 40; } };
const see = (c: RadarCore, id = 1): RadarScreen => decodeScreen(c.me(id))!;
/** 目标在天线那套方向里的左右、高低：右正，高低相对地平线 */
const dir = (a: RadarUnit, b: RadarUnit) => [Math.atan2(-(b.x - a.x), b.z - a.z) / D, Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) / D];

console.log('L1 天线');
for (const tier of SETS) {
  const me = plane(1, 0, 0, 3000, 0, 0, 250, tier), c = new RadarCore(flat), T = me.radar!, frame = Math.round(frameSeconds(T) * 40);
  const az: number[] = [], el = new Set<number>(), layers = new Set<number>(); let top = 0, jump = 0, last: number | null = null;
  for (let i = 0; i < frame * 2; i++) { c.step([me]); const s = see(c); az.push(s.antenna.azDeg); layers.add(s.antenna.layer); el.add(Math.round(s.antenna.elDeg)); if (last !== null) jump = Math.max(jump, Math.abs(s.antenna.azDeg - last)); last = s.antenna.azDeg; top = s.antenna.layers; }
  const lo = Math.min(...az), hi = Math.max(...az);
  ok(`${NAME[tier]}：天线从最左扫到最右`, hi > T.halfAz - 1 && lo < -T.halfAz + 1 && hi <= T.halfAz + 0.1 && lo >= -T.halfAz - 0.1, [lo, hi]);
  ok(`${NAME[tier]}：每一层都走到，共 ${T.layers} 层`, layers.size === T.layers && top === T.layers && el.size >= T.layers, [...layers]);
  ok(`${NAME[tier]}：天线是连着走的，不会瞬移`, jump <= T.rate / 40 * 1.35 + 0.2, [jump, T.rate / 40]);
}
{ // 每架飞机自己的扫描速度、左右范围、层数
  const all = Object.keys(SCAN), kinds = new Set(all.map((id) => SCAN[id]!.join())); ok('每架有雷达的飞机都有扫描速度、左右、上下、层数', all.length > 90 && all.every((id) => SCAN[id]!.length === 4 && SCAN[id]![2] >= 60 && SCAN[id]![3] >= 1 && SCAN[id]![3] <= 6), all.length);
  console.log(`  ${all.length} 架，一共 ${kinds.size} 种不同的扫法`); ok('各机型的扫法分得开', kinds.size > 60, kinds.size);
  const f = (id: string) => frameSeconds(sensorsOf(id, { radar: 8000 }).radar!); ok('米格-21 扫一遍比苏-57 慢两倍以上', f('mig21') > f('su57') * 2, [f('mig21'), f('su57')]);
}
{ // 压坡度时扫描面保持水平：目标在正右 40 度、同高度，坡度 60 度照样扫得到；画面给的方向也不变
  for (const bank of [0, 45, -60]) { const me = plane(1, 0, 0, 3000, 0, 0, 250, 'doppler2', { ...q(0, 0, bank) }), b = plane(2, 1, -2000, 3000, 2400, 180, 0), c = new RadarCore(flat); for (let i = 0; i < 280; i++) c.step([me, b]); const t = see(c).targets[0]; ok(`压坡度 ${bank} 度，水平方向的目标还在 +39.8 度`, !!t && Math.abs(t.azDeg - 39.8) < 0.3 && Math.abs(t.elDeg) < 0.3, t); }
}

console.log('L2 只在扫过时更新');
for (const tier of SETS) {
  // 两架目标不停变速转弯；每一步都看：记录变了没有，变的那一步天线是不是正好在它身上
  for (const lock of [false, true]) {
    const me = plane(1, 0, 0, 3000, 0, 0, 200, tier), us = [me, plane(2, 1, 1200, 3300, 6000, 170, 260), plane(3, 1, -1800, 2700, 6500, 190, 240)], c = new RadarCore(flat); let off = 0, ups = 0, drift = 0, between = 0, worst = 0, conf = true;
    const was = new Map<number, { x: number; y: number; z: number; vx: number; vz: number; age: number }>();
    for (let i = 0; i < 40 * 14; i++) {
      for (const u of us.slice(1)) { const a = Math.atan2(u.vx, u.vz) + Math.sin(i / 60 + u.id) * 0.012, v = 250 + Math.sin(i / 90) * 40; u.vx = Math.sin(a) * v; u.vz = Math.cos(a) * v; Object.assign(u, q(a / D)); }
      move(us); if (lock && i === 200) me.want = 2; const pre = see0(c); c.step(us); const s = see(c);
      for (const t of s.targets) {
        const o = was.get(t.id), b = us[t.id - 1]!; conf &&= t.confidence >= 0 && t.confidence <= 1;
        if (t.ageS === 0) {
          ups++; const [az, el] = dir(me, b), step = TIERS[tier].rate / 40 + 3, hit = Math.abs(s.antenna.azDeg - az!) <= step && Math.abs(s.antenna.elDeg - el!) <= TIERS[tier].layerDeg / 2 + 1; if (!hit) off++;
          if (Math.hypot(t.x - b.x, t.y - b.y, t.z - b.z) > 0.2) off++;
        } else if (o) { between++; // 没扫到：速度一点不变，位置正好是上一步加速度乘时间
          if (t.vx !== o.vx || t.vz !== o.vz || Math.hypot(t.x - o.x - o.vx / 40, t.z - o.z - o.vz / 40) > 0.25) drift++; worst = Math.max(worst, Math.hypot(t.x - b.x, t.z - b.z)); }
        was.set(t.id, { x: t.x, y: t.y, z: t.z, vx: t.vx, vz: t.vz, age: t.ageS });
      }
      void pre;
    }
    ok(`${NAME[tier]}${lock ? '（锁着）' : ''}：更新的那一刻天线都在目标身上（${ups} 次）`, ups > 6 && off === 0, [ups, off]);
    ok(`${NAME[tier]}${lock ? '（锁着）' : ''}：两次扫描之间只按上次的速度推`, between > 60 && drift === 0, [between, drift]);
    if (!lock) console.log(`  ${NAME[tier]}：14 秒更新 ${ups} 次，两次之间最多偏离真实位置 ${Math.round(worst)} 米`);
    ok(`${NAME[tier]}${lock ? '（锁着）' : ''}：可信程度在 0 到 1`, conf);
  }
}
function see0(c: RadarCore) { return c.tick; }
{ // 可信程度：扫到越多越高，丢了以后往下掉；不稳标记
  let hide = false; const c = new RadarCore({ ...flat, blocked: () => hide }), us = [plane(1, 0, 0, 3000, 0, 0, 0), plane(2, 1, 0, 3000, 4000, 180, 0)]; const first: number[] = [];
  for (let i = 0; i < 400; i++) { c.step(us); const t = see(c).targets[0]; if (t && t.ageS === 0) first.push(t.confidence); }
  ok('可信程度一次比一次高', first.length > 3 && first[0]! < 0.75 && first[2]! > first[0]! && first.at(-1)! > 0.9, first); ok('稳的时候没有不稳标记', !see(c).targets[0]!.shaky);
  hide = true; let shaky = false, low = 1, gone = 0; for (let i = 0; i < 400; i++) { c.step(us); const t = see(c).targets[0]; if (t) { shaky ||= t.shaky; low = Math.min(low, t.confidence); } else { gone = i / 40; break; } }
  ok('被挡住以后先不稳、可信程度掉下去、再消失', shaky && low < 0.2 && gone > 1.5, [shaky, low, gone]);
}
{ // 记录里的数对不对
  const me = plane(1, 0, 0, 2000, 0, 0, 200), b = plane(2, 1, -1500, 2600, 4000, 90, 300), c = new RadarCore(flat); for (let i = 0; i < 400; i++) c.step([me, b]); while (see(c).targets[0]!.ageS > 0) c.step([me, b]);
  const t = see(c).targets[0]!, d = Math.hypot(1500, 600, 4000), [az, el] = dir(me, b);
  ok('距离、方位、高度', Math.abs(t.distM - d) < 1 && Math.abs(t.azDeg - az!) < 0.1 && Math.abs(t.elDeg - el!) < 0.1 && t.altM === 2600, [t, d, az, el]);
  ok('接近速度、速度', Math.abs(t.closingMs - Math.round((200 * 4000 - 300 * -1500 * -1 * -1) / d)) <= 1 || Math.abs(t.closingMs - (-300 * -1500 + 200 * 4000) / d) < 1.5, [t.closingMs]); ok('速度 300', t.speedMs === 300);
  ok('朝向：往世界 +x 飞是往左，航向 -90', t.headingDeg === -90, t.headingDeg); ok('机头偏离正对我的角度', t.aspectDeg > 60 && t.aspectDeg < 120, t.aspectDeg);
}

console.log('L3 三档宽度');
{
  const rows: string[] = [];
  for (const tier of SETS) {
    const T = { ...TIERS[tier], rangeM: 8000 }, f = ([0, 1, 2] as ScanWidth[]).map((w) => frameSeconds(T, w)), a = ([0, 1, 2] as ScanWidth[]).map((w) => scanPlan(T, w, 40).az);
    // 真的数：同一个目标，20 秒里各档更新几次
    const n = ([0, 1, 2] as ScanWidth[]).map((w) => { const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 0, tier, { width: w }), plane(2, 1, 0, 3000, 4000, 180, 0)]; let k = 0; for (let i = 0; i < 800; i++) { c.step(us); if (see(c).targets[0]?.ageS === 0) k++; } return k; });
    rows.push(`  ${NAME[tier]}：扫一遍 ${f.map((v) => v.toFixed(2)).join(' / ')} 秒，左右 ±${a.map((v) => Math.round(v)).join(' / ±')}，20 秒更新 ${n.join(' / ')} 次`);
    ok(`${NAME[tier]}：窄档刷新最快，宽档看得最广`, f[0]! < f[1]! && f[1]! < f[2]! && a[0]! < a[1]! && a[1]! < a[2]! && n[0]! > n[1]! && n[1]! > n[2]!, [f, n]);
    ok(`${NAME[tier]}：${tier === 'pesa' || tier === 'aesa' ? '相控阵三档差别小' : '机械天线三档差别大'}`, tier === 'pesa' || tier === 'aesa' ? f[2]! / f[0]! < 2.8 : f[2]! / f[0]! > 3, f[2]! / f[0]!);
  }
  console.log(rows.join('\n'));
  // 窄档看不见两边；窄档会对着目标
  const wide = (w: ScanWidth) => { const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 0, 'doppler2', { width: w }), plane(2, 1, -3000, 3000, 2600, 180, 0)]; for (let i = 0; i < 320; i++) c.step(us); return see(c).targets.length; };
  ok('偏右 49 度的目标：宽档看见，窄档看不见', wide(2) === 1 && wide(0) === 0);
  const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 0, 'doppler2', { width: 2 }), plane(2, 1, -2600, 3000, 3000, 180, 0)]; for (let i = 0; i < 320; i++) c.step(us); us[0]!.width = 0; for (let i = 0; i < 200; i++) c.step(us);
  const s = see(c); ok('先用宽档找到，再换窄档，扫描中心跟到目标那边', s.targets.length === 1 && s.pattern.width === 0 && Math.abs(s.pattern.centerAzDeg - Math.min(60 - s.pattern.halfAzDeg, 40.9)) < 1, s.pattern);
  ok('扫描范围的数对得上', s.pattern.topElDeg > s.pattern.bottomElDeg && s.pattern.halfAzDeg === 24 && Math.abs(s.pattern.frameS - frameSeconds({ ...TIERS.doppler2, rangeM: 8000 }, 0)) < 0.01, s.pattern);
}
console.log('L4 天线高低');
{
  const at = (el: number, id = 2, az = 0) => plane(id, 1, -Math.sin(az * D) * 4000 * Math.cos(el * D), 5000 + Math.sin(el * D) * 4000, Math.cos(az * D) * 4000 * Math.cos(el * D), 180, 0);
  const got = (tier: Tier, tilt: number | null, ts: RadarUnit[], sec = 25, me: Partial<RadarUnit> = {}) => { const c = new RadarCore(flat), us = [plane(1, 0, 0, 5000, 0, 0, 0, tier, { tilt, ...me }), ...ts]; for (let i = 0; i < sec * 40; i++) c.step(us); return { ids: see(c).targets.map((t) => t.id).join(), s: see(c) }; };
  for (const tier of SETS) {
    const T = TIERS[tier], out = Math.min(T.halfEl - 3, 24), wide = got(tier, 0, []).s.pattern, half = wide.topElDeg;
    ok(`${NAME[tier]}：扫的上下范围比天线能转的小（±${half.toFixed(0)} 对 ±${T.halfEl}）`, half < T.halfEl);
    if (half + 2 < T.halfEl - 1) { const e = Math.min(half + 4, T.halfEl - 1);
      ok(`${NAME[tier]}：天线放平，上面 ${e.toFixed(0)} 度的目标看不见，下面的也看不见`, got(tier, 0, [at(e), at(-e, 3)]).ids === '');
      ok(`${NAME[tier]}：天线往上调就看见上面那架，往下调看见下面那架`, got(tier, Math.round(e), [at(e), at(-e, 3)]).ids === '2' && got(tier, -Math.round(e), [at(e), at(-e, 3)]).ids === '3');
      ok(`${NAME[tier]}：自动时，上下两架轮流都照得到`, got(tier, null, [at(e), at(-e, 3)]).ids === '2,3'); }
    void out;
  }
  const up = got('doppler2', 0, [at(0)], 25, q(0, 25)); ok('机头抬 25 度，天线跟着地平线走，平飞的目标还看得见', up.ids === '2' && Math.abs(up.s.targets[0]!.elDeg) < 0.2, up.s.targets);
  const lim = got('doppler', 60, []).s.pattern; ok('调过头会停在天线的极限', lim.topElDeg <= TIERS.doppler.halfEl + 14 && !lim.tiltAuto, lim);
}

console.log('L5 搜到、跟踪、锁定');
{
  const rows: string[] = []; let last = 99;
  for (const tier of SETS) {
    const T = TIERS[tier]; let a = 0, b = 0, l = 0, skip = 0, early = 0; const N = 20;
    for (let id = 1; id <= N; id++) {
      const c = new RadarCore(flat, 40, id), me = plane(id, 0, 0, 3000, 0, 0, 0, tier), us = [me, plane(90, 1, 1200, 3000, 5000, 180, 0)]; let seen = 0, track = 0, lock = 0, press = 0, hits = 0, was = 9;
      for (let i = 1; i < 40 * 60 && !lock; i++) { c.step(us); const k = c.contactState(id, 90), h = see(c, id); void was; if (k >= 1 && !seen) seen = i; if (k >= 2 && !track) track = i; if (k === 3) lock = i; if (seen && !press && i > seen + 40 * 12) { press = i; me.want = 90; if (k !== 2 && tier !== 'pulse') skip++; } hits += +(h.targets[0]?.ageS === 0); if (!press && k === 3) early++; }
      if (!seen || !track || !lock || track < seen || lock < press) skip++; a += seen / 40; b += (track - seen) / 40; l += (lock - press) / 40;
    }
    rows.push(`  ${NAME[tier]}：平均 ${(a / N).toFixed(1)} 秒搜到，再 ${(b / N).toFixed(1)} 秒跟住，按下锁定后 ${(l / N).toFixed(1)} 秒锁住`);
    ok(`${NAME[tier]}：一定是先搜到、再跟踪、按了才锁`, skip === 0 && early === 0, { skip, early }); ok(`${NAME[tier]}：锁定比上一代快`, l / N < last, [l / N, last]); last = l / N;
    void T;
  }
  console.log(rows.join('\n'));
  // 只扫中一次不算搜到
  let open = 0; const c = new RadarCore({ ...flat, blocked: () => open !== 1 }), us = [plane(1, 0, 0, 3000, 0, 0, 0), plane(2, 1, 0, 3000, 4000, 180, 0)]; let ever = 0, once = false;
  for (let i = 0; i < 800; i++) { open = once ? 0 : 1; c.step(us); if (c.lookedAt(1, 2)) once = true; ever = Math.max(ever, c.contactState(1, 2)); } ok('只扫中一次，不算搜到', once && ever === 0, ever);
}
{ let e = 0; for (let a = -180; a <= 180; a += 0.25) e = Math.max(e, Math.abs(sinDeg(a) - Math.sin(a * D)), Math.abs(cosDeg(a) - Math.cos(a * D))); ok('自带的正弦余弦够准', e < 1e-6, e); }
console.log(`\n雷达扫描：${pass} 项通过，${fail} 项没过`); process.exit(fail ? 1 : 0);
