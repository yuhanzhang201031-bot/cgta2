// L11、L12 的检查：先不稳再丢、丢的三种原因、锁定断了雷达弹怎么办、三种告警和新老告警器。
// 运行：npx tsx scripts/radar/radar-loss-check.ts
import { RadarCore } from '../../src/shared/radar/core';
import type { RadarEnv, RadarUnit } from '../../src/shared/radar/core';
import { AIR_SENSORS, GUIDE, GUIDE_LOSS, TIERS, sensorsOf } from '../../src/shared/radar/specs';
import { decodeScreen } from '../../src/shared/radar/radarScreen';
import type { RadarScreen, RadarScreenWarning } from '../../src/shared/radar/radarScreen';
import { decodeRadar } from '../../src/shared/radar/radarWire';
import { Room, sanitizeOpts } from '../../src/shared/room';
import { AIR_STORES } from '../../src/shared/armory';
import { VEHICLES, isAir, isNaval } from '../../src/shared/vehicles';
import type { Ent } from '../../src/shared/entity';

let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  没过', n, JSON.stringify(got)?.slice(0, 500)); } };
const D = Math.PI / 180;
type Tier = 'pulse' | 'doppler' | 'doppler2' | 'pesa' | 'aesa';
const SETS: Tier[] = ['pulse', 'doppler', 'doppler2', 'pesa', 'aesa'], NAME = { pulse: '老脉冲', doppler: '早期多普勒', doppler2: '多普勒', pesa: '无源相控阵', aesa: '有源相控阵' };
const face = (u: RadarUnit, yaw: number) => { u.qy = Math.sin(yaw * D / 2); u.qw = Math.cos(yaw * D / 2); };
function plane(id: number, team: number, z: number, yaw: number, tier: Tier, more: Partial<RadarUnit> = {}): RadarUnit {
  const u: RadarUnit = { id, team, alive: true, onGround: false, x: 0, y: 3000, z, qx: 0, qy: 0, qz: 0, qw: 1, vx: Math.sin(yaw * D) * 100, vy: 0, vz: Math.cos(yaw * D) * 100, radar: { ...TIERS[tier], name: tier, rangeM: 8000, halfAz: 60, halfEl: 60 }, stealth: 0, jammer: null, chaff: false, rwr: true, want: -1, ...more } as RadarUnit; face(u, yaw); return u;
}

console.log('L11 先不稳，再丢');
/** 锁住以后发生一件事，记下屏幕上先看到什么。返回：不稳是几秒后，丢是几秒后，原因，丢之前是不是先不稳 */
function lose(t: Tier, how: (me: RadarUnit, b: RadarUnit, env: { hill: boolean }, sec: number) => void) {
  const g = { hill: false }, env: RadarEnv = { blocked: () => g.hill, ground: () => 0, backdropM: 4000 }, c = new RadarCore(env, 40, 5), me = plane(1, 0, 0, 0, t, { want: 2 }), b = plane(2, 1, 3000, 180, t);
  me.vz = 0; b.vz = -150; const see = () => (decodeScreen(c.me(1)) as RadarScreen); let n = 0; for (; n < 1200 && !c.lockOf(1).locked; n++) c.step([me, b]);
  for (let i = 0; i < 80; i++) c.step([me, b]);
  const out = { locked: c.lockOf(1).locked, shaky: -1, broke: -1, gone: -1, why: '' as string, stillLocked: false };
  for (let i = 0; i < 800 && out.gone < 0; i++) { how(me, b, g, i / 40); c.step([me, b]); const s = see(), q = s.targets.find((x) => x.id === 2);
    if (q?.shaky && out.shaky < 0) { out.shaky = i / 40; out.stillLocked = c.lockOf(1).locked; } if (out.broke < 0 && !c.lockOf(1).locked) { out.broke = i / 40; out.why = s.lostWhy; } if (!q) out.gone = i / 40; }
  return out;
}
for (const [n, why, how] of [
  ['自己急转弯，目标滑出范围', 'fov', (me: RadarUnit, _b: RadarUnit, _g: { hill: boolean }, s: number) => face(me, Math.min(110, s * 60))],
  ['目标躲到山后', 'terrain', (_me: RadarUnit, _b: RadarUnit, g: { hill: boolean }) => { g.hill = true; }],
  ['目标飞远，连续扫不到', 'range', (_me: RadarUnit, b: RadarUnit) => { b.z = Math.min(12000, b.z + 60); }],
] as const) for (const t of SETS) {
  const r = lose(t, how as any); console.log(`  ${NAME[t]}，${n}：${r.shaky.toFixed(1)} 秒不稳，${r.broke.toFixed(1)} 秒断锁定，${r.gone.toFixed(1)} 秒从屏幕上消失`);
  ok(`${NAME[t]} ${n}：先锁住了`, r.locked, r); ok(`${NAME[t]} ${n}：先不稳，再断，再消失`, r.shaky >= 0 && r.shaky <= r.broke && r.broke <= r.gone && r.gone > r.shaky + 0.2, r); ok(`${NAME[t]} ${n}：原因写对了`, r.why === why, r);
}

console.log('L11 锁定断了，雷达弹怎么办');
const G = globalThis as unknown as { __matchSeed?: number };
function setup(my: string, foe: string, code = 'LOCAL', mode = 'air') {
  G.__matchSeed = 5; const r = new Room(code, sanitizeOpts({ name: 't', map: 'pacific', mode, objective: 'tdm', isPublic: false, maxPlayers: 6, teamSize: 8, bots: false, difficulty: 'hard', timeLimit: 900 } as any)), m = r.match; if (code === 'LOCAL') m.localAirframes = true;
  r.join(1, 'A', 'x', () => {}); r.join(2, 'B', 'y', () => {}); for (let i = 0; i < 40; i++) m.step(1 / 40);
  const p = m.players.get(1)!, q = m.players.get(2)!; q.team = 1 - p.team; const real = (id: string) => (VEHICLES[id] && isAir(VEHICLES[id].cls) ? id : 'f16c');
  const e = m.spawnPlayer(p, real(my), 0, 'air' as any, undefined, undefined, undefined, my)!, o = m.spawnPlayer(q, real(foe), 0, 'air' as any, undefined, undefined, undefined, foe)!;
  const pose = (x: Ent, zz: number, yaw: number) => { const s = x.s; s.x = 0; s.y = 4000; s.z = zz; s.q.set(0, Math.sin(yaw * D / 2), 0, Math.cos(yaw * D / 2)); s.vx = Math.sin(yaw * D) * 200; s.vy = 0; s.vz = Math.cos(yaw * D) * 200; s.speed = 200; };
  const slot = (x: Ent) => Math.max(0, x.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.guidance === 'radar')); return { r, m, p, q, e, o, pose, slot };
}
/** 5 公里外锁住打一枚，turnAt 秒以后自己掉头，再过 3 秒目标往旁边躲（直直飞的目标，丢了制导也可能碰上）。返回导弹最后命中没有、丢的时候离目标多远 */
function shoot(id: string, turnAt: number, code = 'LOCAL', dist = 5000, dodge = true) {
  const d = setup('f16c', 'f15ex', code), spec = AIR_STORES.find((x) => x.id === id)!; let side = 0, yaw = 0, lostD = -1, hits = 0, hp = d.o.hp, best = 1e9, mid = -1, t = 0;
  const go = () => { d.pose(d.e, 0, yaw); d.pose(d.o, dist, 180); d.o.s.x = side; d.p.ws = d.slot(d.e); d.e.lockTarget = d.o.id; d.o.hp = Math.max(d.o.hp, 1); d.m.step(1 / 40); };
  for (let i = 0; i < 240; i++) go(); const locked = d.e.lockProgress;
  d.m.launchMissile(d.e, spec, d.o.id, false); mid = d.m.miss.at(-1)!.id;
  for (let i = 0; i < 1200; i++) { t = i / 40; if (t >= turnAt) yaw = Math.min(150, yaw + 6); if (dodge && t >= turnAt + 3) side += 5; go(); const x = d.m.miss.find((v) => v.id === mid); if (!x) break; const r = Math.hypot(x.x - d.o.s.x, x.y - d.o.s.y, x.z - d.o.s.z); best = Math.min(best, r); if (x.lost && lostD < 0) lostD = r; }
  if (d.o.hp < hp || !d.o.alive) hits++; return { locked, hit: hits > 0, lostD: Math.round(lostD), best: Math.round(best), t };
}
{
  const a = shoot('aim7', 99), b = shoot('aim7', 2), c = shoot('aim120', 99), e = shoot('aim120', 0.3), f = shoot('aim120', 6), on = shoot('aim7', 2, 'ABCD'), ir = shoot('aim9x', 0.3, 'LOCAL', 2500);
  for (const [n, r] of [['AIM-7 一直锁着', a], ['AIM-7 打出 2 秒后掉头', b], ['AIM-120 一直锁着', c], ['AIM-120 刚打出就掉头', e], ['AIM-120 打出 6 秒后掉头', f], ['联机 AIM-7 打出 2 秒后掉头', on], ['红外弹 打完就掉头', ir]] as const) console.log(`  ${n}：${r.hit ? '打中' : '没中'}${r.lostD >= 0 ? `，离目标 ${r.lostD} 米时失去目标` : ''}`);
  ok('锁着不放，两种弹都能打中', a.locked === 1 && a.hit && c.hit, [a, c]); ok('半主动弹：断了锁定就丢目标', !b.hit && b.lostD > 500, b); ok('主动弹：太早断也会丢', !e.hit && e.lostD > GUIDE.aim120!.seekerM * GUIDE_LOSS.near - 100, e);
  ok('主动弹：自己开机以后就不用管了', f.hit && f.lostD < 0, f); ok('联机导弹和以前一样，不受影响', on.hit && on.lostD < 0, on); ok('红外弹不受雷达影响', ir.hit, ir);
  const no = AIR_STORES.filter((x) => x.guidance === 'radar' && !GUIDE[x.id]).map((x) => x.id); ok('每种雷达弹都在表里', !no.length, no);
}

console.log('L12 三种告警');
/** 敌机在 az 方向 2.5 公里，先搜索，再锁定，再打一枚。每一阶段收集听到的告警 */
function hear(look: string, az: number, foe = 'f15c') {
  const d = setup(look, foe), warn: Record<string, RadarScreenWarning[]> = { a: [], b: [], c: [] }, old: number[][] = []; let lights = 0;
  const go = (sec: number, k: 'a' | 'b' | 'c', lock: boolean) => { for (let i = 0; i < sec * 40; i++) { d.pose(d.e, 0, 0); d.pose(d.o, 0, 180); const s = d.o.s, R = 2500; d.e.s.vx = -Math.sin(az * D) * 200; d.e.s.vz = Math.cos(az * D) * 200; /* 朝它靠近，免得横着飞躲掉锁定 */ s.x = -Math.sin(az * D) * R; s.z = Math.cos(az * D) * R; const yaw = Math.atan2(-s.x, -s.z); s.q.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)); s.vx = Math.sin(yaw) * 200; s.vz = Math.cos(yaw) * 200;
    d.q.ws = d.slot(d.o); d.o.lockTarget = lock ? d.e.id : -1; d.e.hp = Math.max(d.e.hp, 1); d.m.step(1 / 40); const v = d.m.privateFor(d.p) as any; if (!d.e.alive) return; lights += v.rwr + v.mws; for (const w of decodeScreen(v)?.warnings ?? []) warn[k]!.push(w); for (const w of decodeRadar(v)?.warnings ?? []) old.push([w.kind as any, w.id]); } };
  go(6, 'a', false); go(6, 'b', true); if (d.o.wpn[d.slot(d.o)]?.slot.kind === 'missile') { d.m.launchMissile(d.o, (d.o.wpn[d.slot(d.o)]!.slot as any).missile, d.e.id, false); go(2, 'c', true); }
  return { warn, lights, old: old.length, foeId: d.o.id, foe: d.o.look || d.o.def.id };
}
const kinds = (w: RadarScreenWarning[]) => [...new Set(w.map((x) => x.kind))].sort().join();
{
  const n = hear('f16c', 70), o = hear('mig21', 70), no = Object.keys(AIR_SENSORS).filter((x) => AIR_SENSORS[x]!.rwr === false), z = hear(no.includes('mig15') ? 'mig15' : no[0]!, 70);
  const say = (w: RadarScreenWarning[], k: string) => { const q = w.filter((x) => x.kind === k).at(-1); return q ? `${q.azDeg} 度，粗细 ${q.spreadDeg}，来源 ${q.source || '不知道'}` : '没有'; };
  for (const [name, r] of [['F-16C', n], ['米格-21', o], ['没有告警器的', z]] as const) console.log(`  ${name}，敌机在右边 70 度：搜索 ${say(r.warn.a!, 'search')}；锁定 ${say(r.warn.b!, 'lock')}；导弹 ${say(r.warn.c!, 'missile')}`);
  for (const [name, r] of [['新飞机', n], ['老飞机', o]] as const) ok(`${name}：搜索、锁定、导弹三种信号先后分开`, kinds(r.warn.a!) === 'search' && kinds(r.warn.b!).includes('lock') && !kinds(r.warn.b!).includes('missile') && kinds(r.warn.c!).includes('missile'), [kinds(r.warn.a!), kinds(r.warn.b!), kinds(r.warn.c!)]);
  const all = (r: typeof n) => [...r.warn.a!, ...r.warn.b!, ...r.warn.c!];
  ok('新飞机：方向是准的，知道是谁', all(n).every((w) => w.spreadDeg === 0 && Math.abs(w.azDeg - 70) < 3 && w.source !== '') && n.warn.a![0]!.source === n.foe && n.warn.c!.some((w) => w.kind === 'missile' && !!AIR_STORES.find((x) => x.id === w.source)), all(n).at(-1));
  ok('老飞机：只知道大概方向，不知道是谁、也不知道多远', all(o).length > 50 && all(o).every((w) => w.spreadDeg === 45 && w.azDeg % 45 === 0 && Math.abs(w.azDeg - 70) <= 26 && w.source === '' && w.distM === null), all(o).at(-1));
  ok('没有告警器：什么都不提示', all(z).length === 0 && z.lights === 0 && z.old === 0, [all(z).length, z.lights, z.old]); ok('没有告警器的飞机表里有好几架', no.length >= 5, no);
  const front = hear('mig21', 5), left = hear('mig21', -100); ok('老飞机：正前方是 0，左边是负的', front.warn.a!.every((w) => w.azDeg === 0) && left.warn.a!.every((w) => w.azDeg === -90), [front.warn.a![0], left.warn.a![0]]);
  const g = Object.values(VEHICLES).filter((v) => isAir(v.cls)).map((v) => [v.id, sensorsOf(v.id, v)] as const), c = (k: string) => g.filter(([, s]) => s.warner === k).map(([i]) => i); console.log(`  能飞的 ${g.length} 架：准的 ${c('new').length}，粗的 ${c('old').length}（${c('old').join('、')}），没有的 ${c('none').length}`);
  ok('有没有告警器，两处写法一致', g.every(([, s]) => (s.warner === 'none') === !s.rwr));
}
{
  // 军舰锁我：新飞机知道是哪种船
  const d = setup('f16c', 'f15c', 'LOCAL', 'combined'), ship = Object.values(VEHICLES).find((v) => isNaval(v.cls))!; d.r.join(3, 'C', 'z', () => {}); const k = d.m.players.get(3)!; k.team = d.q.team; const s = d.m.spawnPlayer(k, ship.id, 0, 'base' as any);
  let w: RadarScreenWarning[] = []; if (s) for (let i = 0; i < 40; i++) { d.pose(d.e, 0, 0); s.s.x = -3000; s.s.z = 0; s.lockTarget = d.e.id; s.lockProgress = 1; w = decodeScreen(d.m.privateFor(d.p))?.warnings ?? []; d.m.step(1 / 40); }
  const q = w.find((x) => x.id === s?.id); ok('军舰锁我也算一条告警，方向对', !!q && q.kind === 'lock' && q.source === ship.id && Math.abs(q.azDeg - 90) < 12, [!!s, w]);
}
console.log(`通过 ${pass}，没过 ${fail}`); process.exit(fail ? 1 : 0);
