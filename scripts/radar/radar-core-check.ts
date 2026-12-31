// 雷达核心的规则检查：搜索、跟踪、锁定、丢失、干扰，一条一条摆出场面来验。不需要对局。
// 运行：npx tsx scripts/radar/radar-core-check.ts
import { readFileSync } from 'node:fs';
import { RadarCore } from '../../src/shared/radar/core';
import type { LostWhy, RadarEnv, RadarEvent, RadarMissile, RadarUnit } from '../../src/shared/radar/core';
import { atan2Deg } from '../../src/shared/radar/dmath';
import { AIR_SENSORS, JAMMERS, SCAN, TIERS, frameSeconds, rcsM2, sensorsOf } from '../../src/shared/radar/specs';
import type { RadarTier } from '../../src/shared/radar/specs';
import { glbProps } from '../../src/client/render/glbCatalog';
import { decodeRadar } from '../../src/shared/radar/radarWire';

let pass = 0, fail = 0;
const ok = (name: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  FAIL', name, got); } };
const near = (a: number, b: number, e: number) => Math.abs(a - b) <= e;
const flat: RadarEnv = { blocked: () => false, ground: () => 0, backdropM: 4000 };

/** 横飞容易丢的规则只在专门验它的地方打开，别处关掉，免得摆着不动的目标被当成横飞 */
let beam = false;
/** 一架飞机：默认朝北（+z），yaw 是朝向，单位度；雷达给一档 */
function plane(id: number, team: number, x: number, y: number, z: number, yaw = 0, speed = 250, tier: RadarTier = 'doppler2', rangeM = 8000, more: Partial<RadarUnit> = {}): RadarUnit {
  const h = (yaw * Math.PI) / 360, a = (yaw * Math.PI) / 180;
  return { id, team, alive: true, onGround: false, x, y, z, qx: 0, qy: Math.sin(h), qz: 0, qw: Math.cos(h), vx: Math.sin(a) * speed, vy: 0, vz: Math.cos(a) * speed,
    radar: tier === 'none' ? null : { ...TIERS[tier], rangeM, ...(beam ? {} : { notch: 0 }) }, stealth: 0, jammer: null, rwr: true, want: -1, ...more };
}
/** 走 s 秒；hold 为真时飞机停在原地（只比较规则，不管运动） */
function run(c: RadarCore, us: RadarUnit[], s: number, each?: (t: number) => void, hold = true): RadarEvent[] {
  const ev: RadarEvent[] = [], n = Math.round(s * 40);
  for (let i = 0; i < n; i++) {
    if (!hold) for (const u of us) { u.x += u.vx / 40; u.y += u.vy / 40; u.z += u.vz / 40; }
    each?.(i / 40); c.step(us); ev.push(...c.events);
  }
  return ev;
}
const why = (ev: RadarEvent[], k: RadarEvent['k'], by = 1): LostWhy | undefined => ev.find((e) => e.k === k && e.by === by)?.why;

console.log('搜索');
{
  // 一圈：各个方位放一架，只有前方扇面里的看得见
  for (const tier of ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'] as const) {
    const us = [plane(1, 0, 0, 3000, 0, 0, 250, tier)], T = TIERS[tier];
    for (let k = 0; k < 24; k++) { const a = ((k * 15 - 180) * Math.PI) / 180; us.push(plane(10 + k, 1, -Math.sin(a) * 5000, 3000, Math.cos(a) * 5000, 180, 0)); }
    const c = new RadarCore(flat); run(c, us, frameSeconds({ ...T, rangeM: 8000 }) * 4);
    const seen = us.slice(1).filter((u) => c.contactState(1, u.id) > 0).map((u) => (u.id - 10) * 15 - 180), want = us.slice(1).map((u) => (u.id - 10) * 15 - 180).filter((a) => Math.abs(a) <= T.halfAz);
    ok(`${tier} 只看见前方 ±${T.halfAz} 度`, seen.join() === want.join() && T.halfAz * 2 <= 180, seen);
    const v = decodeRadar(c.me(1))!;
    ok(`${tier} 方位右正左负`, v.contacts.every((q) => near(q.azDeg, (q.id - 10) * 15 - 180, 0.2)), v.contacts.map((q) => [q.id, q.azDeg]));
  }
  // 距离：75% 以内一定看见，110% 以外永远看不见，中间看运气（radar-find-check.ts 里验）
  const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0), plane(2, 1, 500, 3000, 5900, 180), plane(3, 1, -500, 3000, 8900, 180)];
  run(c, us, 6); ok('射程以内看见', c.contactState(1, 2) > 0); ok('射程以外看不见', c.contactState(1, 3) === 0);
  // 相控阵扫得快：第一次看见的平均时间比老雷达短
  const first = (tier: RadarTier) => { let sum = 0; for (let id = 1; id <= 20; id++) { const cc = new RadarCore(flat), u = [plane(id, 0, 0, 3000, 0, 0, 250, tier), plane(50, 1, 1500, 3000, 4000, 180)]; for (let i = 1; i < 400; i++) { cc.step(u); if (cc.contactState(id, 50)) { sum += i / 40; break; } } } return sum / 20; };
  const f0 = first('pulse'), f1 = first('doppler'), f2 = first('aesa'); ok('越新的雷达发现得越快', f0 > f1 && f1 > f2 && f2 < 1.5, [f0, f1, f2]);
  // 隐身
  const st = new RadarCore(flat), su = [plane(1, 0, 0, 3000, 0), plane(2, 1, 800, 3000, 5000, 180, 250, 'aesa', 9000, { stealth: 0.45 }), plane(3, 1, -800, 3000, 4000, 180, 250, 'aesa', 9000, { stealth: 0.45 })];
  run(st, su, 6); ok('隐身机近了才看见', st.contactState(1, 2) === 0 && st.contactState(1, 3) > 0);
  ok('反射面积和隐身是同一件事', near(rcsM2(0), 5, 1e-9) && near(Math.pow(rcsM2(0.45) / 5, 0.25), 0.55, 1e-9));
  // 没有雷达、测距瞄准具、停在地面
  for (const [n, u] of [['没雷达', plane(1, 0, 0, 3000, 0, 0, 250, 'none')], ['只有测距瞄准具', plane(1, 0, 0, 3000, 0, 0, 250, 'gunsight', 1)], ['停在地面', plane(1, 0, 0, 0, 0, 0, 0, 'aesa', 8000, { onGround: true })]] as const) {
    const cc = new RadarCore(flat); u.want = 2; run(cc, [u, plane(2, 1, 0, 3000, 2000, 180)], 5);
    ok(`${n}的飞机什么都看不见、锁不了`, cc.contactState(1, 2) === 0 && cc.lockOf(1).progress === 0);
  }
  ok('没雷达时 fitted 是 false', decodeRadar((() => { const cc = new RadarCore(flat); cc.step([plane(1, 0, 0, 3000, 0, 0, 100, 'none')]); return cc.me(1); })())!.fitted === false);
  // 不看自己人
  const fr = new RadarCore(flat); run(fr, [plane(1, 0, 0, 3000, 0), plane(2, 0, 0, 3000, 3000)], 5); ok('不显示队友', fr.contactState(1, 2) === 0);
}

console.log('各机型扫描角');
{
  const ids = Object.keys(AIR_SENSORS).filter((id) => { const t = AIR_SENSORS[id].tier; return t !== 'none' && t !== 'gunsight'; });
  ok('有雷达的飞机每架都有自己的扫描角，表里没有多余的', ids.every((id) => Object.hasOwn(SCAN, id)) && Object.keys(SCAN).every((id) => ids.includes(id)), ids.filter((id) => !Object.hasOwn(SCAN, id)));
  ok('左右不超过 135 度，上下不超过左右', Object.values(SCAN).every(([a, e]) => a >= 20 && a <= 135 && e >= 10 && e <= a));
  // 每架都摆六个目标：左、右、上，各一个刚好在角度里、一个刚好在外面
  const wrong: string[] = [], D = 3000, rad = Math.PI / 180;
  for (const id of ids) {
    const [az, el] = SCAN[id]!, k = sensorsOf(id, { radar: 8000 }), at = (n: number, a: number, e: number) => plane(n, 1, -Math.sin(a * rad) * Math.cos(e * rad) * D, 5000 + Math.sin(e * rad) * D, Math.cos(a * rad) * Math.cos(e * rad) * D, 180, 0);
    const us = [plane(1, 0, 0, 5000, 0, 0, 250, 'aesa', 8000, { radar: { ...k.radar!, notch: 0 } }), at(2, az - 2, 0), at(3, az + 2, 0), at(4, -az + 2, 0), at(5, -az - 2, 0), at(6, 0, el - 2), at(7, 0, el + 2)];
    const c = new RadarCore(flat); run(c, us, frameSeconds(k.radar!) * 18);
    const got = [2, 3, 4, 5, 6, 7].map((n) => (c.contactState(1, n) ? 1 : 0)).join(''), v = decodeRadar(c.me(1))!;
    if (got !== '101010' || v.halfAzDeg !== az || v.halfElDeg !== el) wrong.push(`${id} ${got} ${v.halfAzDeg}/${v.halfElDeg}`);
  }
  ok(`${ids.length} 架逐一验过：角度里看得见，差 2 度就看不见，屏幕拿到的角度也对`, !wrong.length, wrong);
  // 锁定也受自己的角度限制：同一个目标在机头侧面 60 度，苏-57 锁得住，米格-21 锁不住
  const side = (id: string) => { const a = 60 * rad, c = new RadarCore(flat); run(c, [plane(1, 0, 0, 5000, 0, 0, 250, 'aesa', 8000, { radar: sensorsOf(id, { radar: 8000 }).radar, want: 2 }), plane(2, 1, -Math.sin(a) * D, 5000, Math.cos(a) * D, 180)], 8); return c.lockOf(1).locked; };
  ok('侧面 60 度的目标，苏-57 能锁，米格-21 不能', side('su57') && !side('mig21'));
}

console.log('下视和地形');
{
  const low = (tier: RadarTier, yaw: number, d = 5000, y = 1500) => { const c = new RadarCore(flat); run(c, [plane(1, 0, 0, y, 0, 0, 250, tier), plane(2, 1, 0, 100, d, yaw)], 8); return c.contactState(1, 2); };
  ok('老雷达往下看，远处看不见', low('pulse', 180) === 0); ok('老雷达往下看，很近才看见', low('pulse', 180, 1500, 700) > 0); beam = true;
  ok('多普勒雷达能往下看', low('doppler', 180, 3500) > 0); ok('往下看时，横着飞的目标看不见', low('doppler', 90) === 0);
  const up = new RadarCore(flat); run(up, [plane(1, 0, 0, 1500, 0, 0, 250, 'aesa'), plane(2, 1, 0, 3000, 4000, 90)], 8); ok('平视或往上看，新雷达对横着飞的也看得见', up.contactState(1, 2) > 0); beam = false;
  let wall = false; const c = new RadarCore({ ...flat, blocked: () => wall }), us = [plane(1, 0, 0, 3000, 0, 0, 250, 'doppler2', 8000, { want: 2 }), plane(2, 1, 0, 3000, 4000, 180)];
  run(c, us, 6); ok('锁住', c.lockOf(1).locked); wall = true; const ev = run(c, us, 8);
  ok('躲到山后会丢，原因是地形', why(ev, 'unlock') === 'terrain' && why(ev, 'lost') === 'terrain' && c.contactState(1, 2) === 0, ev);
}

console.log('跟踪');
{
  for (const tier of ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'] as const) {
    const us = [plane(1, 0, 0, 3000, 0, 0, 250, tier)]; for (let k = 0; k < 14; k++) us.push(plane(10 + k, 1, (k - 7) * 300, 3000, 4000 + k * 60, 180));
    const c = new RadarCore(flat); run(c, us, 12);
    const n = us.filter((u) => c.contactState(1, u.id) === 2).length; ok(`${tier} 最多跟踪 ${TIERS[tier].tracks} 个`, n === TIERS[tier].tracks, n);
  }
  // 先看见，再跟踪；两次扫描之间显示的是推算位置
  const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 150, 'doppler'), plane(2, 1, 400, 3000, 7500, 180, 200)], ev = run(c, us, 11, undefined, false);
  const a = ev.findIndex((e) => e.by === 1 && e.k === 'seen'), b = ev.findIndex((e) => e.by === 1 && e.k === 'track'); ok('先看见再跟踪', a >= 0 && b > a, ev);
  let worst = 0, aged = 0; run(c, us, 3, () => { const q = decodeRadar(c.me(1))!.contacts[0]; if (q) { aged = Math.max(aged, q.ageS); worst = Math.max(worst, Math.abs(q.distM - Math.hypot(us[1].x - us[0].x, us[1].z - us[0].z))); } }, false);
  ok('两次扫描之间按速度推算，直飞的目标对得上', aged > 1 && worst < 25, [aged, worst]);
  ok('接近速度是正的', decodeRadar(c.me(1))!.contacts[0].closingMs > 300);
}

console.log('锁定');
{
  let last = 9;
  for (const tier of ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'] as const) {
    const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 250, tier), plane(2, 1, 0, 3000, 4000, 180), plane(3, 1, 1500, 3000, 4000, 180)];
    run(c, us, 8); us[0].want = 2; let t = 0; while (!c.lockOf(1).locked && t < 400) { c.step(us); t++; }
    ok(`${tier} 锁定用时 ${TIERS[tier].lockS} 秒`, near(t / 40, TIERS[tier].lockS, 0.2) && t / 40 < last, t / 40); last = t / 40;
    ok(`${tier} 锁定后状态是 3，进度是 1`, c.contactState(1, 2) === 3 && decodeRadar(c.me(1))!.lockProgress === 1 && decodeRadar(c.me(1))!.lockId === 2);
    run(c, us, 8); ok(tier === 'pulse' ? '老雷达锁定后看不见别人' : `${tier} 锁定后还能看见别人`, (c.contactState(1, 3) > 0) === (tier !== 'pulse'));
    ok(`${tier} 被锁的一方有锁定告警`, c.warned(2) === 2); ok(`${tier} 告警给方向不给距离`, decodeRadar(c.me(2))!.warnings.some((w) => w.kind === 2 && w.id === 1 && w.distM === null));
    us[0].want = -1; c.step(us); ok(`${tier} 取消锁定立刻放开`, !c.lockOf(1).locked && c.contactState(1, 2) !== 3);
  }
  // 看不见的锁不了
  const c = new RadarCore(flat); run(c, [plane(1, 0, 0, 3000, 0, 0, 250, 'aesa', 8000, { want: 2 }), plane(2, 1, 0, 3000, -3000)], 6); ok('背后的目标锁不了', c.lockOf(1).progress === 0);
  // 换目标要重新锁
  const d = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 250, 'aesa', 8000, { want: 2 }), plane(2, 1, 0, 3000, 4000, 180), plane(3, 1, 900, 3000, 4000, 180)];
  run(d, us, 4); us[0].want = 3; d.step(us); ok('换目标，进度从头来', !d.lockOf(1).locked && d.lockOf(1).progress < 0.1); run(d, us, 2); ok('新目标锁住', d.lockOf(1).locked && d.lockOf(1).target === 3);
}

console.log('丢失');
{
  const lockOn = (tier: RadarTier = 'doppler2', y0 = 3000, y1 = 3000) => { const c = new RadarCore(flat), us = [plane(1, 0, 0, y0, 0, 0, 250, tier, 8000, { want: 2 }), plane(2, 1, 0, y1, 4000, 180)]; run(c, us, 9); return { c, us }; };
  { const { c, us } = lockOn(); us[1].x = 6000; us[1].z = 100; run(c, us, 0.8); ok('刚照不到，靠记忆还锁着', c.lockOf(1).locked && decodeRadar(c.me(1))!.contacts[0].ageS > 0.4); const ev = run(c, us, 8); ok('飞出扫描范围，丢失原因是角度', why(ev, 'unlock') === 'fov' && why(ev, 'lost') === 'fov', ev); }
  { const { c, us } = lockOn(); us[1].x = 6000; us[1].z = 100; run(c, us, 0.8); us[1].x = 0; us[1].z = 4000; run(c, us, 0.7); ok('记忆时间内转回来，锁定接得上', c.lockOf(1).locked && decodeRadar(c.me(1))!.contacts[0].ageS < 0.65); }
  { const { c, us } = lockOn(); us[1].z = 9500; ok('跑出距离，丢失原因是距离', why(run(c, us, 8), 'unlock') === 'range'); }
  { const { c, us } = lockOn(); us[1].alive = false; const ev = run(c, us, 0.1); ok('目标被击落，马上消失', why(ev, 'lost') === 'gone' && c.contactState(1, 2) === 0); }
  { const { c, us } = lockOn(); const ev = run(c, [us[0]], 0.1); ok('目标离开对局，马上消失', why(ev, 'lost') === 'gone' && !c.lockOf(1).locked); }
  { beam = true; const { c, us } = lockOn('doppler', 1500, 100); beam = false; Object.assign(us[1], { vx: 250, vz: 0 }); ok('贴地横着飞能甩掉，原因是横飞', why(run(c, us, 6), 'unlock') === 'notch'); }
  { const { c, us } = lockOn(); us[0].alive = false; c.step(us); ok('自己被击落，锁定清空', !c.lockOf(1).locked && c.contactState(1, 2) === 0); }
}

console.log('干扰');
{
  const jam = (d: number, tier: RadarTier, mode: 'off' | 'on') => { const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 250, tier), plane(2, 1, 0, 3000, d, 180, 250, 'aesa', 8000, { jammer: JAMMERS.heavy, jam: mode })]; run(c, us, 5); return c.contactState(1, 2) > 0; };
  ok('开着干扰，远处看不见', jam(6500, 'doppler', 'off') && !jam(6500, 'doppler', 'on')); ok('靠近以后干扰压不住', jam(3500, 'doppler', 'on')); ok('抗干扰强的雷达看得更远', jam(6500, 'aesa', 'on'));
  // 自动：被锁定才开，用完要充电
  const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0, 0, 250, 'doppler', 8000, { want: 2 }), plane(2, 1, 0, 3000, 6500, 180, 250, 'aesa', 8000, { jammer: JAMMERS.heavy })];
  let on = 0, first = 0, run1 = 0, cur = 0, lockT = 0; const ev = run(c, us, 60, (t) => { if (c.lockOf(1).progress > 0.3 && !lockT) lockT = t; if (c.jamming(2)) { on++; cur++; if (!first) first = t; } else { run1 = Math.max(run1, cur); cur = 0; } });
  ok('被锁定时自动开干扰', first > 0 && first - lockT < 0.2, [first, lockT]); ok('干扰能打断锁定，原因是干扰', ev.some((e) => e.k === 'unlock' && e.why === 'jam'), ev.filter((e) => e.by === 1).slice(0, 8));
  ok('干扰机不能一直开', run1 / 40 <= JAMMERS.heavy.onS + 0.1 && on / 2400 < 0.6, [run1 / 40, on / 2400]);
  // 箔条：放 200 次，看多少次骗得过
  const chaff = (tier: RadarTier, yaw: number) => { let broke = 0; for (let k = 0; k < 200; k++) { const cc = new RadarCore(flat, 40, k + 1), u = [plane(1, 0, 0, 3000, 0, 0, 250, tier, 8000, { want: 2 }), plane(2, 1, 0, 3000, 3000, yaw)]; run(cc, u, 9); cc.chaff(2); if (run(cc, u, 2.5).some((e) => e.k === 'unlock' && e.why === 'chaff')) broke++; } return broke / 200; };
  const side = chaff('doppler', 90), head = chaff('doppler', 180), modern = chaff('aesa', 90);
  console.log(`  箔条骗过雷达：横着飞 ${(side * 100).toFixed(0)}%，迎头 ${(head * 100).toFixed(0)}%，对最新雷达横着飞 ${(modern * 100).toFixed(0)}%`);
  ok('箔条横着飞时最管用，对新雷达差一些', side > head * 1.8 && side > modern * 1.8 && head > 0.05 && modern > 0.05, [side, head, modern]);
  const cc = new RadarCore(flat), u = [plane(1, 0, 0, 3000, 0, 0, 250, 'doppler', 8000, { want: 2 }), plane(2, 1, 0, 3000, 3000, 180)]; run(cc, u, 9); ok('不放箔条不会无故丢', !run(cc, u, 30).some((e) => e.k === 'unlock'));
}

console.log('告警和导弹');
{
  const c = new RadarCore(flat), us = [plane(1, 0, 0, 3000, 0), plane(2, 1, 0, 3000, 5000, 90)]; run(c, us, 4);
  const w = decodeRadar(c.me(2))!.warnings; ok('被扫到有搜索告警，方向对', w.length === 1 && w[0].kind === 1 && near(w[0].azDeg, -90, 1), w);
  const q = new RadarCore(flat); run(q, [plane(1, 0, 0, 3000, 0, 0, 250, 'aesa'), plane(2, 1, 0, 3000, 5000, 90)], 4); ok('最新雷达搜索时对方听不见', q.warned(2) === 0 && q.contactState(1, 2) > 0);
  const o = new RadarCore(flat); run(o, [plane(1, 0, 0, 3000, 0, 0, 250, 'doppler2', 8000, { want: 2 }), plane(2, 1, 0, 3000, 4000, 90, 120, 'none', 0, { rwr: false })], 6); ok('没有告警器的飞机不知道被锁', o.warned(2) === 0 && o.lockOf(1).locked);
  const ms = (link: RadarMissile['link'], z: number, more: Partial<RadarMissile> = {}): RadarMissile => ({ id: 90, spec: 'aim120', shooter: 1, target: 2, lost: false, x: 0, y: 3000, z, vx: 0, vy: 0, vz: 700, link, seekerM: 1500, ...more });
  // 导弹来袭告警也要看有没有告警器：同一枚导弹，装了的有告警，没装的没有
  for (const rwr of [true, false]) {
    const n = new RadarCore(flat); run(n, [plane(1, 0, 0, 3000, 0, 0, 250, 'doppler2', 8000, { want: 2 }), plane(2, 1, 0, 3000, 4000, 90, 120, 'none', 0, { rwr })], 6);
    const got = decodeRadar(n.me(2, [ms('active', 3000)]))!.warnings.map((x) => x.kind); ok(rwr ? '有告警器：导弹来袭有告警' : '没有告警器：导弹来袭也不告警', rwr ? got.includes(3) : got.length === 0, got);
  }
  us[1] = plane(2, 1, 0, 3000, 5000, 180); us[0].want = 2; run(c, us, 5);
  const st = (m: RadarMissile) => decodeRadar(c.me(1, [m]))!.missiles[0];
  ok('照射中 1', st(ms('active', 1000)).state === 1 && st(ms('active', 1000)).supportS > 1); ok('进了自导距离 3', st(ms('active', 4000)).state === 3 && st(ms('active', 4000)).supportS === 0);
  ok('半主动一直要照', st(ms('semi', 4000)).state === 1 && st(ms('semi', 4000)).supportS === st(ms('semi', 4000)).etaS); ok('自己追踪 3', st(ms('self', 1000)).state === 3);
  ok('没有目标 0', st(ms('self', 1000, { target: -1 })).state === 0 && st(ms('self', 1000, { target: -1 })).etaS === null); ok('丢失 4', st(ms('self', 1000, { lost: true })).state === 4);
  us[0].want = -1; run(c, us, 0.1); ok('放开锁定，半主动变 2', st(ms('semi', 1000)).state === 2);
  const v = decodeRadar(c.me(2, [ms('self', 2000)]))!.warnings.find((x) => x.kind === 3); ok('导弹来袭有方向和距离', !!v && v.distM === 3000 && near(v.azDeg, 0, 1), v);
  us[0].want = 2; run(c, us, 3); const a = decodeRadar(c.me(1, [], { spec: 'aim120', maxM: 4000, minM: 0 }))!.weapon!; ok('目标在不在射程里', a.inRange === false && a.ignites); us[0].want = -1; run(c, us, 0.1); ok('没有目标是 null', decodeRadar(c.me(1, [], { spec: 'x', maxM: 1, minM: 0 }))!.weapon!.inRange === null);
}

console.log('数值表和一致性');
{
  ok('接口文件和包里的逐字节一样', readFileSync(new URL('../../gpt-tasks/D3-radar-ui/radarWire.ts', import.meta.url)).equals(readFileSync(new URL('../../src/shared/radar/radarWire.ts', import.meta.url))));
  ok('每一档合起来不超过 180 度', Object.values(TIERS).every((t) => t.halfAz <= 90)); ok('没有雷达距离的飞机不会凭空有雷达', sensorsOf('unknown', { radar: 0 }).radar === null && sensorsOf('unknown', {}).rwr === false);
  ok('表里每架都能查出来', Object.keys(AIR_SENSORS).every((id) => { const s = sensorsOf(id, { radar: 8000 }); return s.stealth < 0.9 && (s.radar === null || s.radar.rangeM >= 0); }));
  const looks = /extraAirLooks=\[([^\]]*?),\.\.\.Object/.exec(readFileSync(new URL('../../src/client/formalAirLooks.ts', import.meta.url), 'utf8'))?.[1].match(/\w+/g) ?? [];
  const miss = [...looks, ...Object.keys(glbProps)].filter((id) => !AIR_SENSORS[id]); ok('离线空战选机列表里的飞机都有雷达设置', looks.length > 60 && !miss.length, [looks.length, miss]);
  ok('二战飞机没有雷达和告警器', Object.keys(glbProps).every((id) => { const s = sensorsOf(id, { radar: 8000, stealth: 0.4 }); return !s.radar && !s.rwr && !s.jammer && Math.abs(s.stealth) < 0.1; }));
  // 会因浏览器不同而差最后一位的函数，核心里不许出现
  for (const f of ['core', 'dmath', 'specs', 'matchRadar', 'radarScreen']) { const src = readFileSync(new URL(`../../src/shared/radar/${f}.ts`, import.meta.url), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); const bad = src.match(/Math\.(?!abs|max|min|round|floor|ceil|sqrt|imul)\w+|\*\*|Date\.|performance\.|new Date/g); ok(`${f}.ts 没有用各浏览器结果可能不同的函数`, !bad, bad); }
  let e = 0; for (let i = -3600; i <= 3600; i++) { const a = (i / 3600) * Math.PI; e = Math.max(e, Math.abs(atan2Deg(Math.sin(a), Math.cos(a)) - Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI)); } ok('自带的反正切够准', e < 1e-4, e);
  // 飞机排列先后、中途清空重来，都不改变结果
  const go = (shuffle: boolean) => { const c = new RadarCore(flat), us: RadarUnit[] = []; for (let i = 0; i < 16; i++) us.push(plane(i + 1, i % 2, ((i * 977) % 6000) - 3000, 1500 + ((i * 331) % 2500), i % 2 ? 4000 : -2000, i % 2 ? 180 : 0, 220 + i * 5, (['pulse', 'doppler', 'pesa', 'aesa'] as const)[i % 4], 8000, { want: i % 2 ? i : i + 2, jammer: JAMMERS.medium })); const out: string[] = []; for (let t = 0; t < 1600; t++) { for (const u of us) { u.x += u.vx / 40; u.z += u.vz / 40; } if (t % 90 === 0) c.chaff(1 + (t / 90) % 16); c.step(shuffle ? [...us].sort((a, b) => ((a.id * 7919 + t) % 31) - ((b.id * 7919 + t) % 31)) : us); out.push(c.digest()); } return out.join(); };
  ok('飞机先后打乱，结果逐位相同', go(false) === go(true)); ok('同样的输入算两遍，结果逐位相同', go(true) === go(true));
}
console.log(`\n雷达核心：${pass} 项通过，${fail} 项失败`);
process.exit(fail ? 1 : 0);
