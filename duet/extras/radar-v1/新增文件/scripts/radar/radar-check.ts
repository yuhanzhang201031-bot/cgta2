// 雷达和空战导弹的自检。用法：npx tsx scripts/radar/radar-check.ts
import { Euler, Quaternion } from 'three';
import { Match, TICK_HZ } from '../../src/shared/match';
import type { Ent } from '../../src/shared/entity';
import { bayState, rcsNow, senseOf } from '../../src/shared/airRadar';
import { DEFAULT_RADAR, detectRange, estimateKm, gameRange, irRange, radarOf, rcsFactor, rcsOf } from '../../src/shared/radar';
import { AIR_HISTORY } from '../../src/shared/data/airHistory';
import { AIR_MISSILES } from '../../src/shared/data/airMissiles';
import { AAM, EXTRA_AIR_STORES } from '../../src/shared/missiles';
import { SMALL_HALF, aamFor, aamStats } from '../../src/shared/aamSpecs';
import { STORE_BY_ID, airframe, assignStations, lookLoadout, mixedLoadout, sanitizeLoadout, whyNot } from '../../src/shared/armory';
import { fitsModel } from '../../src/shared/fits';
import { VEHICLES } from '../../src/shared/vehicles';
import { decodeRadar } from '../../src/shared/radarWire';
let fails = 0;
const check = (name: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? '通过' : '不通过'}  ${name}${info === '' ? '' : '（' + info + '）'}`); if (!ok) fails++; };
const DT = 1 / TICK_HZ;

/** 两队真人玩家的飞机，位置和朝向由这里摆，服务器只跑雷达、开火和导弹 */
class Rig {
  m: Match; ev: any[] = []; snaps = new Map<number, any>(); fly = new Map<number, [number, number, number]>();
  constructor(map = 'pacific') {
    (globalThis as any).__matchSeed = 7;
    this.m = new Match({ name: 't', map, mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 8, teamSize: 4, bots: false, difficulty: 'normal', timeLimit: 3600 } as any, (p, msg: any) => { if (msg.t === 'snap') { this.snaps.set(p, msg); this.ev.push(...msg.ev); } });
  }
  /** at：位置；yaw：朝向（度，0 是 +z）；v：速度 */
  add(id: number, team: number, vid: string, at: [number, number, number], yaw = 0, v = 250, loadout: any = undefined, pitch = 0): Ent {
    const p = this.m.addPlayer(id, 'P' + id, false); p.team = team;
    const e = this.m.spawnPlayer(p, vid, 0, 'air')!;
    if (!e) throw new Error('spawn ' + vid);
    if (loadout) e.setCustom(loadout); // 直接挂上，不走按型号限制

    p.ws = 0; this.place(e, at, yaw, v, pitch); e.protectUntil = 0; return e;
  }
  place(e: Ent, at: [number, number, number], yaw: number, v: number, pitch = 0) {
    const s = e.s; [s.x, s.y, s.z] = at; s.q.copy(new Quaternion().setFromEuler(new Euler(-pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ')));
    const f = [Math.sin(yaw * Math.PI / 180) * Math.cos(pitch * Math.PI / 180), Math.sin(pitch * Math.PI / 180), Math.cos(yaw * Math.PI / 180) * Math.cos(pitch * Math.PI / 180)];
    s.vx = f[0] * v; s.vy = f[1] * v; s.vz = f[2] * v; s.speed = v; s.yaw = yaw * Math.PI / 180; s.onGround = false; s.gear = false; s.ab = false;
  }
  /** 往前推 t 秒；move：飞机按自己的速度走 */
  run(t: number, move = true, each?: () => void) { for (let i = 0; i < Math.round(t * TICK_HZ); i++) { if (move) for (const e of this.m.ents.values()) if (e.kind === 'veh' && e.alive) { e.s.x += e.s.vx * DT; e.s.y += e.s.vy * DT; e.s.z += e.s.vz * DT; } each?.(); this.m.step(DT); } }
  player(e: Ent) { return this.m.players.get(e.owner)!; }
  slot(e: Ent, id: string) { return e.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.id === id); }
  fire(e: Ent, slot: number) { const p = this.player(e); p.ws = slot; p.trig = 1 << slot; this.run(0.05); p.trig = 0; }
  kills() { return this.ev.filter((x) => x.k === 'kill'); }
  sees(e: Ent, o: Ent) { return (senseOf(e).contacts.get(o.id)?.state ?? 0) > 0; }
}
const H = 3000;

// ---- 数据和换算
{
  const small = (id: string) => detectRange(radarOf(id)!, SMALL_HALF), big = (id: string) => detectRange(radarOf(id)!, 100000);
  const gen4 = ['f16c', 'f15c', 'su27', 'mig29', 'j11b', 'typhoon', 'su35', 'j16', 'f15ex'].map(small);
  check('小图上四代机雷达 6 到 13 千米', gen4.every((d) => d >= 6000 && d <= 13000), gen4.map((d) => (d / 1000).toFixed(1)).join(' '));
  check('大图上是真实距离的一半', Math.abs(big('f16c') - 40000) < 1, big('f16c'));
  check('老雷达比新雷达近', small('mig21') < small('f4e') && small('f4e') < small('f15c') && small('f15c') < small('f22'));
  check('方位合起来不超过 180 度', AIR_HISTORY.every((a) => (radarOf(a.id)?.halfAz ?? 0) <= 90));
  check('数据表空着也能用', radarOf('f16c', {}) === DEFAULT_RADAR && rcsOf('f16c', 0, 0, 0, {}) === 5 && rcsOf('f22', 0, 0, 0.45, {}) < 1);
  check('没有公开距离的用六项估算', AIR_HISTORY.filter((a) => a.radar && a.radar.detectKm.v === null).every((a) => { const k = estimateKm(a.radar!); return k > 10 && k <= 400; }));
  const aams = [...Object.values(AAM), ...EXTRA_AIR_STORES].filter((s) => s.aam);
  check('85 种空空导弹都进了弹药库', aams.length === AIR_MISSILES.length && AIR_MISSILES.every((x) => STORE_BY_ID.has(x.id)), aams.length);
  check('射程至少是最近距离的 3 倍', aams.every((s) => s.range >= 3 * s.aam!.min && aamFor(s, 100000).range >= 3 * aamFor(s, 100000).aam!.min));
  check('雷达弹射程和雷达同一套换算', Math.abs(aamStats('aim120').range - gameRange(160, SMALL_HALF)) <= 25 && Math.abs(aamStats('aim120', 100000).range - 80000) <= 25 && Math.abs(aamStats('aim9x').range - irRange(35, SMALL_HALF)) <= 25);
  check('AIM-120 的伤害和以前一样', Math.abs(aamStats('aim120').dmg - 110) <= 5 && aamStats('r60').dmg < aamStats('aim9m').dmg && aamStats('aim9m').dmg < aamStats('aim54').dmg, [aamStats('r60').dmg, aamStats('aim9m').dmg, aamStats('aim120').dmg, aamStats('aim54').dmg].join(' '));
  const f = rcsOf('f35a', 1, 0), o = rcsOf('f35a', 2, 0), x = rcsOf('f35a', 1, 4);
  check('隐身机收起、开舱、外挂三档不同', rcsFactor(f) < rcsFactor(o) && rcsFactor(o) < rcsFactor(x), [f, o, x].join(' '));
}
// ---- 视场、下视、多普勒
{
  const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0]), b = r.add(2, 1, 'su35', [0, H, 4000], 180), c = r.add(3, 1, 'su35', [4500, H, -500], 180), d = r.add(4, 0, 'f15ex', [300, H, 2000]);
  r.run(3.5, false);
  check('机头前面的敌机看得见', r.sees(a, b)); check('视场外的看不见', !r.sees(a, c)); check('友机不进雷达', !r.sees(a, d));
  const v = decodeRadar(r.snaps.get(1)!.me)!;
  check('快照能解出雷达数据', v.fitted && v.name.includes('APG-68') && v.contacts.length === 1 && v.contacts[0].id === b.id && Math.abs(v.contacts[0].azDeg) < 1 && v.contacts[0].closingMs > 400, JSON.stringify(v.contacts[0]));
  r.place(b, [-1500, H, 3000], 180, 250); r.run(3, false);
  check('右边的目标方位是正数（+x 是左边）', decodeRadar(r.snaps.get(1)!.me)!.contacts[0]?.azDeg > 20, decodeRadar(r.snaps.get(1)!.me)!.contacts[0]?.azDeg);
}
const lookDown = (vid: string, yaw: number) => { const r = new Rig(), a = r.add(1, 0, vid, [0, 2600, 0], 0, 250, undefined, -25), b = r.add(2, 1, 'su35', [0, 500, 3500], yaw); r.run(4, false); return r.sees(a, b); };
check('没有多普勒的老雷达往下看不见（F-4E）', !lookDown('f4e', 180));
check('有多普勒的往下看得见（F-16C）', lookDown('f16c', 180));
check('下视时横着飞能躲开多普勒', !lookDown('f16c', 90));
{ const r = new Rig(), a = r.add(1, 0, 'f4e', [0, H, 0]), b = r.add(2, 1, 'su35', [0, H + 200, 4000], 180); r.run(4, false); check('老雷达平着看、往上看都行', r.sees(a, b)); }
// ---- 弹舱
{
  const r = new Rig(), f22 = r.add(1, 0, 'f22', [0, H, 0]), su = r.add(2, 1, 'su35', [0, H, 4000], 180);
  r.run(3, false);
  const closed = rcsNow(f22), seenClosed = r.sees(su, f22);
  r.player(f22).ws = r.slot(f22, 'aim120'); r.run(3, false);
  check('选中弹舱里的弹，弹舱打开，反射面积变大', bayState(f22) === 2 && rcsNow(f22) > closed * 10, `${closed} → ${rcsNow(f22)}`);
  check('4 千米外，关着看不见，打开就被看见', !seenClosed && r.sees(su, f22));
  r.player(f22).ws = 0; r.run(0.8, false); const still = bayState(f22); r.run(1, false);
  check('换到别的武器一秒后关上', still === 2 && bayState(f22) === 1);
  r.ev.length = 0; r.fire(f22, r.slot(f22, 'aim120')); const early = r.m.miss.length; r.run(0.7, false);
  check('门开了才离开弹舱，约半秒', early === 0 && r.m.miss.length === 1);
}
// ---- 半主动弹
const lockOn = (r: Rig, a: Ent, b: Ent, slot: number, t = 5) => { a.lockTarget = b.id; r.player(a).ws = slot; r.run(t, false, () => { a.lockTarget = b.id; }); };
const sarh = (gap: number) => {
  const r = new Rig(), a = r.add(1, 0, 'f14d', [0, H, 0], 0, 250), b = r.add(2, 1, 'su35', [0, H, 5500], 180, 200), s = r.slot(a, 'aim7');
  lockOn(r, a, b, s); r.fire(a, s); r.run(1.2);
  const ms = r.m.miss[0], st1 = ms?.aa?.gs; let st2 = -1;
  if (gap) { if (gap > 3) r.place(b, [b.s.x, b.s.y, b.s.z], 110, 250); r.place(a, [a.s.x, a.s.y, a.s.z], 180, 250); r.run(gap); st2 = ms.aa!.gs; r.place(a, [a.s.x, a.s.y, a.s.z], 0, 250); }
  const hp = b.hp; r.run(9, true, () => { a.lockTarget = b.id; });
  return { st1, st2, hit: b.hp < hp, lost: ms?.aa?.gs, lock: senseOf(a).lock };
};
{ const x = sarh(0); check('半主动弹一直照着能打中', x.st1 === 1 && x.hit, JSON.stringify(x)); }
{ const x = sarh(0.7); check('断照不到 3 秒，重新照上接着追', x.st2 === 2 && x.hit, JSON.stringify(x)); }
{ const x = sarh(4); check('断照超过 3 秒就丢了', !x.hit && x.lost === 4, JSON.stringify(x)); }
// ---- 主动弹
{
  const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0], 0, 250), b = r.add(2, 1, 'su35', [0, H, 6500], 180, 200), s = r.slot(a, 'aim120');
  lockOn(r, a, b, s); r.fire(a, s); const ms = r.m.miss[0]; const st0 = ms.aa!.gs; let warned = b.mws > 0;
  r.run(9, true, () => { a.lockTarget = b.id; if (ms.aa!.gs === 1 && b.mws > 0) warned = true; if (ms.aa!.gs === 3 && a.alive) { r.m.kill(a, -1, 'test'); } });
  check('主动弹自己追上以后，发射机没了也能打中', st0 === 1 && !a.alive && b.hp < b.maxHp, `状态 ${st0}，目标剩 ${Math.round(b.hp)}/${b.maxHp}`);
  check('中段不给目标来袭告警，自己追踪时才给', !warned);
}
// ---- 没有目标也能发射
{
  const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0], 0, 250), b = r.add(2, 1, 'su35', [200, H, 3300], 0, 200), f = r.add(3, 0, 'f15ex', [-100, H, 1800], 0, 250), s = r.slot(a, 'aim120');
  a.lockTarget = -1; r.fire(a, s); check('没有目标照样发射', r.m.miss.length === 1 && r.m.miss[0].target === -1 && !r.ev.some((e) => e.k === 'nolock'));
  r.run(12); check('飞出去自己找最近的敌机，打中了', b.hp < b.maxHp); check('从友机旁边飞过，不打友机', f.hp === f.maxHp);
}
{
  const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0], 0, 250), b = r.add(2, 1, 'su35', [150, H, 1900], 0, 200), s = r.slot(a, 'aim9x');
  a.lockTarget = -1; r.fire(a, s); r.run(8); check('红外弹发射以后自己锁定，不用雷达', b.hp < b.maxHp);
}
{
  const shot = (yaw: number) => { const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0], 0, 250, [['aim9b', 2]]), b = r.add(2, 1, 'su35', [yaw ? 290 : 0, H, yaw ? 1900 : 1200], yaw, 200), s = r.slot(a, 'aim9b'); lockOn(r, a, b, s, 1.5); const lp = a.lockProgress; r.fire(a, s); r.run(6); return { lp, hit: b.hp < b.maxHp }; };
  const tail = shot(0), head = shot(180);
  check('老红外弹从后面能锁能打，迎头锁不住也打不中', tail.lp >= 1 && tail.hit && head.lp < 1 && !head.hit, JSON.stringify([tail, head]));
}
// ---- 散架和点火
{
  const turnShot = (id: string) => { let brk = 0; for (const off of [25, -25, 32]) { const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0], 0, 250, [[id, 2]]), b = r.add(2, 1, 'su35', [Math.sin(off / 57.3) * 2400, H, Math.cos(off / 57.3) * 2400], off + (off > 0 ? 90 : -90), 300), s = r.slot(a, id); r.fire(a, s); const ms = r.m.miss[0]; ms.target = b.id; ms.aa!.gs = 3; ms.spec = { ...ms.spec, aam: { ...ms.spec.aam!, look: 2, rear: false } }; r.run(4); if (r.ev.some((e) => e.k === 'brk')) brk++; } return brk; };
  const old = turnShot('aim9b'), now = turnShot('aim9x'); check('要转得太急，老弹会散架，新弹不会', old > 0 && now === 0, `AIM-9B ${old}/3，AIM-9X ${now}/3`);
  const lit = (v: number) => { const r = new Rig(), a = r.add(1, 0, 'mig31', [0, H, 0], 0, v), s = r.slot(a, 'r37'); r.fire(a, s); const w = decodeRadar(r.snaps.get(1)!.me)!.weapon!; const ms = r.m.miss[0]; r.run(2); return { lit: ms.aa!.lit, y: ms.y, w: w.ignites }; };
  const slow = lit(200), fast = lit(300); check('R-37M 要够快才点火，慢了会掉下去', !slow.lit && !slow.w && slow.y < H - 5 && fast.lit && fast.w, JSON.stringify([slow, fast]));
}
// ---- 告警
{
  const r = new Rig(), a = r.add(1, 0, 'f16c', [0, H, 0]), b = r.add(2, 1, 'su35', [0, H, 5000], 180);
  r.run(4, false); const w1 = decodeRadar(r.snaps.get(2)!.me)!.warnings; lockOn(r, a, b, r.slot(a, 'aim120'), 3); const w2 = decodeRadar(r.snaps.get(2)!.me)!.warnings;
  check('被搜索、被锁定是两种告警', w1.some((w) => w.kind === 1) && w2.some((w) => w.kind === 2) && b.rwr > 0, JSON.stringify([w1, w2]));
  const r2 = new Rig(); r2.add(1, 0, 'f22', [0, H, 0]); const c = r2.add(2, 1, 'su35', [0, H, 6000], 180); r2.run(4, false);
  check('有源相控阵在远处搜索不触发告警', r2.sees(r2.m.players.get(1)!.ent!, c) && !decodeRadar(r2.snaps.get(2)!.me)!.warnings.length);
}
// ---- 大图
{ const sp = aamFor(STORE_BY_ID.get('aim120')!, 100000), af = airframe(VEHICLES.f35a); check('大图射程按比例放大', sp.range === 80000 && sp.speed > 1000 && !!assignStations(af, [['aim120', 4], ['aim9x', 2]])); }
// ---- 按型号限制挂载
{
  const sp = (id: string) => STORE_BY_ID.get(id)!;
  check('歼-10A 能用 PL-12，不能用 PL-15', fitsModel('j10a', sp('pl12')) && !fitsModel('j10a', sp('pl15')));
  check('歼-10C 能用 PL-15，不能用 PL-12', !whyNot(VEHICLES.j10c, [], 'pl15') && whyNot(VEHICLES.j10c, [], 'pl12')?.code === 'model');
  check('旧存档里不合规的挂载换回原厂配置', sanitizeLoadout(VEHICLES.su35, [['aim120', 4]]) === null && !!sanitizeLoadout(VEHICLES.su35, [['r77', 4]]));
  const flanker = lookLoadout('su27')!.items.map((x) => x[0]); check('苏-27 外形带苏-27 自己的弹', flanker.every((x) => fitsModel('su27', sp(x))) && !flanker.includes('r77'), flanker.join(' '));
  let k = 0; const ok = Object.values(VEHICLES).filter((v) => v.cls === 'jet' && v.loadouts).every((v) => Array.from({ length: 40 }, () => mixedLoadout(v, () => ((k = (k * 16807 + 11) % 2147483647) / 2147483647))).every((l) => !l || l.every(([id]) => fitsModel(v.id, sp(id)))));
  check('电脑对手的随机挂载也按型号', ok);
}
console.log(fails ? `不通过 ${fails} 项` : '全部通过'); process.exit(fails ? 1 : 0);
