// 部位损伤的规则检查：打在哪、掉了会怎样、超过载、殉爆、维修、联机两边一致、旧客户端旧快照能用。
// 用法：npx tsx scripts/parts/rules-check.ts
import { Vector3 } from 'three';
import { AIRCRAFT, VEHICLES } from '../../src/shared/vehicles';
import { Match } from '../../src/shared/match';
import { Ent } from '../../src/shared/entity';
import { resolveImpact, segHitEnt } from '../../src/shared/combat';
import { OVERPULL, PARTS, PI, airMods, airTick, ammoAboard, bit, claimG, freshParts, hasParts, jetMods, partFrac, partsFromWire, partsWire, safeG, type PartName } from '../../src/shared/airparts';
import { PhysicsFlight } from '../../src/shared/flight/v165';
import { FULL_MODS, newInput, stepAir, upOf } from '../../src/shared/physics';
import { bayState, rcsNow, senseOf, stepRadar } from '../../src/shared/airRadar';
import { applyRepair, gradeDamage } from '../../src/shared/landRepair';
let ok = 0, bad = 0;
const T = (c: unknown, s: string) => { if (c) ok++; else { bad++; console.log('不对：' + s); } };
const RND = (v: number) => () => v;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = (id: string, y = 3000) => { const e = new Ent(1, VEHICLES[id], 'veh', 0, 1, 0, y, 0, 0, 0); e.s.gear = false; e.s.speed = 260; e.s.vz = 260; e.s.thr = .9; return e; };
const shoot = (e: Ent, from: number[], to: number[], d: number, type: any, r = rnd) => { const a = new Vector3(...from as [number, number, number]).applyQuaternion(e.s.q).add(e.pos()), b = new Vector3(...to as [number, number, number]).applyQuaternion(e.s.q).add(e.pos()); const h = segHitEnt(e, a.x, a.y, a.z, b.x, b.y, b.z); return h ? resolveImpact(e, h, 50, d, type, r) : null; };
const flat = () => ({ heightAt: () => -500, groundAt: () => -500, inBounds: () => true, pointInBuilding: () => false, surfAt: () => 0, half: 9e9 }) as any;
const kill = (e: Ent, ...ps: PartName[]) => { for (const p of ps) { e.parts!.hp[PI[p]] = 0; e.parts!.lost |= bit(p); if (p.startsWith('wing')) for (const q of ['ail', 'flap']) { const k = (q + p[4]) as PartName; if (e.parts!.max[PI[k]]) { e.parts!.hp[PI[k]] = 0; e.parts!.lost |= bit(k); } } } };
const fly = (e: Ent, secs: number, inp: Partial<ReturnType<typeof newInput>> = {}, over?: number, pst = false) => { const pf = new PhysicsFlight(e.def, 'half'), w = flat(), i = { ...newInput(), throttle: 1, ...inp }; let nz = 0; pf.pst = pst; for (let k = 0; k < secs * 40; k++) { const md = e.physMods(); if (over) md.over = over; pf.pst = pst; pf.step(e.s, i, 1 / 40, w, md); nz = Math.max(nz, pf.out.nz); } return { nz, pf }; };

// 1 部位有没有、满强度
for (const d of AIRCRAFT) {
  const e = mk(d.id), h = hasParts(d);
  T(e.parts && e.parts.max.every((m, i) => (m > 0) === h[i]), d.id + ' 部位表');
  T(h[PI.tvc] === !!d.tvc, d.id + ' 矢喷'); T(h[PI.wingL] && h[PI.wingR] && h[PI.mid] && h[PI.tail], d.id + ' 主要部位');
  T(JSON.stringify(e.physMods()) === JSON.stringify({ ...FULL_MODS }), d.id + ' 完好时飞行系数不变');
  T(partsWire(e.parts) === 0, d.id + ' 完好时快照是 0');
  // 2 打左翼、右翼、机头、机尾，掉血的是对应部位
  const box = d.hitboxes, W = box.find((b) => b.part === 'wing')!, x = W.s[0] * .38, z = W.c[2];
  for (const s of [1, -1]) { const g = mk(d.id); let tries = 0; while (tries++ < 30) shoot(g, [x * s, 30, z], [x * s, -30, z], 4, 'bullet'); const f = partFrac(g.parts!), mine = s > 0 ? ['wingL', 'ailL', 'flapL'] : ['wingR', 'ailR', 'flapR'], hurt = PARTS.filter((_, i) => f[i] >= 0 && f[i] < 1); T(hurt.length && hurt.every((p) => mine.includes(p)), `${d.id} 从上面打${s > 0 ? '左' : '右'}翼伤到 ${hurt}`); }
  { const g = mk(d.id); for (let k = 0; k < 12; k++) shoot(g, [0, 0, 60], [0, 0, 0], 4, 'bullet'); const f = partFrac(g.parts!); T(f[PI.nose] < 1 || f[PI.cockpit] < 1, d.id + ' 正面打到机头或座舱'); T(f[PI.engL] === 1, d.id + ' 正面打不到发动机'); }
  { const g = mk(d.id); for (let k = 0; k < 12; k++) shoot(g, [.6, 0, -60], [.6, 0, 0], 4, 'bullet'); const f = partFrac(g.parts!); T(f[PI.engL] < 1 || (f[PI.tvc] >= 0 && f[PI.tvc] < 1) || f[PI.tail] < 1, d.id + ' 从后面打到发动机'); T(f[PI.nose] === 1, d.id + ' 从后面打不到机头'); }
}
// 3 掉到 0 就脱落，机翼带走副翼襟翼和那一侧的弹
{
  const e = mk('fa18e'), before = e.wpn.map((w) => w.ammo); let out: any; for (let k = 0; k < 60 && !(e.parts!.lost & bit('wingL')); k++) out = shoot(e, [4.6, 30, e.def.hitboxes.find((b) => b.part === 'wing')!.c[2] + 1.2], [4.6, -30, e.def.hitboxes.find((b) => b.part === 'wing')!.c[2] + 1.2], 6, 'bullet', RND(.5));
  T(e.parts!.lost & bit('wingL'), '左翼打到 0 脱落'); T(e.parts!.lost & bit('ailL') && e.parts!.lost & bit('flapL'), '副翼襟翼跟着掉'); T(out?.modules.includes('xwingL'), '命中结果里有 xwingL');
  T(e.wpn.some((w, i) => w.slot.kind === 'missile' && w.ammo < before[i]), '那一侧的弹没了'); T(e.hp > 0, '掉一侧机翼还没坠毁');
  T(!shoot(e, [e.def.hitboxes.find((b) => b.part === 'wing')!.s[0] * .45, 30, e.def.hitboxes.find((b) => b.part === 'wing')!.c[2]], [e.def.hitboxes.find((b) => b.part === 'wing')!.s[0] * .45, -30, e.def.hitboxes.find((b) => b.part === 'wing')!.c[2]], 1, 'bullet'), '掉了的机翼打不到了');
  T(e.mods.wing === 0, '旧字段 wing 也是 0');
}
// 4 后果
{
  const roll = (id: string, v: number, ...p: PartName[]) => { const e = mk(id, 5000); e.s.speed = v; e.s.vz = v; kill(e, ...p); fly(e, 3); return upOf(e.s.q, new Vector3()).y; };
  T(roll('f16c', 260) > .98, '完好的 F-16 松杆平飞'); T(roll('f16c', 170, 'wingL') < .9, '掉左翼的 F-16 会滚'); T(roll('f15ex', 300, 'wingL') > .5, 'F-15 掉一侧机翼，快速时还能勉强稳住 ' + roll('f15ex', 300, 'wingL').toFixed(2));
  const e = mk('f16c'); e.s.speed = e.s.vz = 170; kill(e, 'wingL'); const pf = new PhysicsFlight(e.def, 'half'); for (let k = 0; k < 20; k++) pf.step(e.s, { ...newInput(), throttle: 1 }, 1 / 40, flat(), e.physMods()); T(pf.body.w.x < 0, '掉左翼往左滚');
  const sp = (id: string, ...p: PartName[]) => { const g = mk(id); g.s.speed = g.s.vz = 200; kill(g, ...p); fly(g, 6, { ab: true }); return g.s.speed; };
  const a = sp('f15ex'), b = sp('f15ex', 'engL'), c = sp('f15ex', 'engL', 'engR'); T(a > b + 15 && b > c + 15, `双发掉一台、掉两台越来越慢 ${a.toFixed(0)}/${b.toFixed(0)}/${c.toFixed(0)}`);
  T(sp('f16c') > sp('f16c', 'engL') + 40, '单发掉发动机没推力'); T(sp('f16c') > sp('f16c', 'nose') + 5, '机头掉了阻力变大');
  const maxA = (...p: PartName[]) => { const g = mk('f22', 4000); g.s.speed = g.s.vz = 110; kill(g, ...p); const q = new PhysicsFlight(g.def, 'half'); let m = 0; for (let k = 0; k < 160; k++) { q.pst = true; q.step(g.s, { ...newInput(), throttle: 1, ab: true, pitch: 1 }, 1 / 40, flat(), g.physMods()); m = Math.max(m, q.out.alpha); } return m * 57.3; };
  T(maxA() > maxA('tvc') + 25, `F-22 喷口掉了就做不了超机动 ${maxA().toFixed(0)}° / ${maxA('tvc').toFixed(0)}°`);
  const turn = (...p: PartName[]) => { const g = mk('f16c'); kill(g, ...p); return fly(g, 1.5, { pitch: 1 }).nz; }; T(turn() > turn('tail') + 1, `机尾掉了拉不动 ${turn().toFixed(1)} / ${turn('tail').toFixed(1)} g`);
  const m1 = airMods(VEHICLES.f16c, partFrac({ ...freshParts(VEHICLES.f16c, 200)!, hp: freshParts(VEHICLES.f16c, 200)!.max.map((v) => v * .75) })); T(m1 === undefined, '伤不到三成不影响飞行');
  // 经典飞行模型也一样
  const k = mk('f16c'); kill(k, 'wingR'); for (let i = 0; i < 40; i++) stepAir(k.s, { ...newInput(), throttle: 1 }, k.def, 1 / 40, flat(), k.physMods()); T(upOf(k.s.q, new Vector3()).y < .95, '经典模型里掉右翼也会滚');
}
// 5 超过载
{
  const hold = (id: string, hpWing: number, pst: boolean, v = 400, secs = 3) => { const e = mk(id, 1500); e.s.speed = e.s.vz = v; e.parts!.hp[PI.wingL] *= hpWing; const m: any = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', maxPlayers: 2, teamSize: 1, bots: false, timeLimit: 99 } as any, () => {}); const pf = new PhysicsFlight(e.def, 'half'), ev: any[] = []; m.event = (x: any) => ev.push(x); let nz = 0; for (let k = 0; k < secs * 40; k++) { const md = e.physMods(); if (pst) md.over = OVERPULL; pf.pst = pst; pf.step(e.s, { ...newInput(), throttle: 1, ab: true, pitch: 1 }, 1 / 40, flat(), md); nz = Math.max(nz, pf.out.nz); airTick(m, e, pf.out.nz, 1 / 40); } return { lost: e.parts!.lost, nz, ev, e }; };
  let r = hold('f16c', 1, false); T(!r.lost, `完好、限制器开着，拉满杆不会断（${r.nz.toFixed(1)} g）`);
  r = hold('su57', 1, true, 430, 4); T(r.lost, `关掉限制器高速拉满杆会拉断（${r.nz.toFixed(1)} g）`); T(r.ev.some((x) => x.k === 'part'), '拉断有提示事件');
  r = hold('f16c', .3, false); T(!r.lost, `电传飞机伤了机翼，飞控自动收到 ${r.nz.toFixed(1)} g，不断`); T(r.nz < 8, '收住了过载');
  r = hold('mig31', .3, false); const r2 = hold('f14d', .25, false); T(r.lost || r2.lost, `没有限制器的飞机伤了机翼还拉满会断（MiG-31 ${r.nz.toFixed(1)}，F-14 ${r2.nz.toFixed(1)} g）`);
  for (const d of AIRCRAFT) { const q = hold(d.id, 1, false, 330, 2.5); T(!q.lost, `${d.id} 完好时正常拉杆不会散（${q.nz.toFixed(1)} g）`); }
  T(safeG(VEHICLES.f16c, partFrac(freshParts(VEHICLES.f16c, 200)!)) >= 9, '完好时安全过载等于限制过载');
}
// 6 殉爆
{
  const boom = (id: string, n: number, empty: boolean) => { let c = 0; for (let k = 0; k < n; k++) { const e = mk(id); if (empty) e.wpn.forEach((w) => (w.ammo = 0)); const z = -1; shoot(e, [.2, -30, z], [.2, 30, z], 60, 'missile'); if (e.cooked) c++; } return c / n; };
  const a = boom('f22', 600, false), b = boom('f22', 600, true); T(a > .05 && a < .5, `F-22 弹舱中弹殉爆 ${(a * 100).toFixed(0)}%`); T(b === 0, '弹打光了就不会殉爆');
  T(ammoAboard(mk('f22')).bay > 0 && ammoAboard(mk('f22')).wing === 0, 'F-22 的弹在弹舱里'); T(ammoAboard(mk('f16c')).wing > 0, 'F-16 的弹在机翼下');
  const t = new Ent(1, VEHICLES[Object.keys(VEHICLES).find((k) => VEHICLES[k].cls === 'tank')!], 'veh', 0, 1, 0, 0, 0, 0); T(t.parts === null && t.physMods().air === undefined, '坦克不受影响');
}
// 7 雷达、弹舱、维修
{
  const m: any = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', maxPlayers: 2, teamSize: 1, bots: false, timeLimit: 99 } as any, () => {});
  const e = m.addEnt(VEHICLES.f22, 'veh', 0, 1, 0, 3000, 0, 0), o = m.addEnt(VEHICLES.f15ex, 'veh', 1, 2, 0, 3000, 3000, 0); for (const x of [e, o]) { x.s.onGround = false; x.alive = true; }
  const look = () => { for (let k = 0; k < 160; k++) { m.t += .025; stepRadar(m, e); } return senseOf(e).contacts.size; };
  T(look() > 0, '雷达看得见'); kill(e, 'nose'); T(look() === 0, '机头掉了雷达全没'); const r0 = rcsNow(e); kill(e, 'bay'); T(bayState(e) === 2 && rcsNow(e) > r0 * 1.5, '弹舱掉了更显眼');
  T(gradeDamage(e) === 'major', '掉了部位算大修'); applyRepair(e); T(e.parts!.lost === 0 && partsWire(e.parts) === 0 && gradeDamage(e) === 'none', '修好后全部恢复'); T(look() > 0, '修好后雷达恢复');
  const h = mk('f22'); h.parts!.hp[PI.cockpit] *= .4; T(gradeDamage(h) === 'medium', '座舱伤过半至少中修'); h.resetModules(); T(partsWire(h.parts) === 0, '维修圈也恢复');
}
// 8 联机：两边算的一样；旧客户端、旧快照
{
  const m: any = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', maxPlayers: 2, teamSize: 1, bots: false, timeLimit: 99 } as any, (_p, x: any) => { if (x.t === 'snap') last = x; }); let last: any;
  m.addPlayer(1, 'A'); const e: Ent = m.spawnPlayer(m.players.get(1), 'su57', 0, 'air'); m.flush();
  let row = last.e.find((x: any) => x[0] === e.id); const len0 = row.length, me0 = last.me; T(len0 === 31 && me0.pt === 0, '完好时实体数组长度不变（31 项）'); T(JSON.stringify(jetMods(e.def, partsFromWire(e.def, 0)!)) === JSON.stringify(e.physMods()), '完好时两边一致');
  e.parts!.hp[PI.wingL] *= .4; e.parts!.hp[PI.engR] *= .2; kill(e, 'ailR', 'tail'); m.flush(); row = last.e.find((x: any) => x[0] === e.id);
  T(row.length === 32 && row[31] === e.parts!.lost, '掉了部位才多一项'); const c = jetMods(e.def, partsFromWire(e.def, last.me.pt)!), s = e.physMods();
  T(Object.keys(s.air!).every((k) => Math.abs((s.air as any)[k] - (c.air as any)[k]) < .02), '玩家端算出的飞行系数和服务器一致'); T(partsFromWire(e.def, undefined) === null, '旧服务器没有这一项时退回老算法');
  const d = [e.s.x, e.s.y, e.s.z, 0, 0, 0, 1, 250, 0, 0, 0, 0, 0, .9, 0, 0, 0, 0, 0, 0, 250]; m.onMessage(1, { t: 'st', d, trig: 0, ws: 0 }); T(e.parts!.n === 1, '旧客户端不报过载就不算');
  const g = mk('su57'); let n = 0; for (let k = 0; k < 20; k++) { const a = k * .05 * (9.81 * 14 / 400); g.s.vx = 400 * Math.sin(a); g.s.vz = 400 * Math.cos(a); n = claimG(g, k * .05, 1); } T(n > 8, `少报过载没用，服务器自己算出 ${n.toFixed(1)}`); for (let k = 20; k < 40; k++) { g.s.vx = 0; g.s.vz = 400; n = claimG(g, k * .05, 30); } T(n < 3, '多报也没用');
}
console.log(`${ok} 项通过，${bad} 项不对`); process.exit(bad ? 1 : 0);
