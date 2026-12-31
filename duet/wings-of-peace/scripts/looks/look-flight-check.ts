// 只有外形的飞机，现在每架飞起来是不是自己的性能。每架在同一个空中位置飞同样的动作，量平飞最快、持续转一圈、爬升、从机场起飞。
// 运行：npx tsx scripts/looks/look-flight-check.ts
import { VEHICLES } from '../../src/shared/vehicles';
import type { VehicleDef } from '../../src/shared/vehicles';
import { LOOK_FLIGHT_IDS, lookDef, lookSource } from '../../src/shared/lookFlight';
import { airAutopilot, newInput, stepAir } from '../../src/shared/physics';
import type { PhysState } from '../../src/shared/physics';
import { PhysicsFlight } from '../../src/shared/flight/v165';
import { Room, sanitizeOpts } from '../../src/shared/room';
import { Vector3 } from 'three';

let pass = 0, fail = 0; const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  没过', n, JSON.stringify(got)?.slice(0, 300)); } };
const G = globalThis as unknown as { __matchSeed?: number };
function room() { G.__matchSeed = 5; const r = new Room('LOCAL', sanitizeOpts({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'hard', timeLimit: 3000 } as any)); r.match.localAirframes = true; r.join(1, 'A', 'x', () => {}); for (let i = 0; i < 10; i++) r.match.step(1 / 40); return r.match; }
const m = room(), W = m.w, F = VEHICLES.f16c!;
const sea = { ...W, heightAt: () => -50, buildingTopNear: () => 0, groundAt: () => -50 } as any; Object.setPrototypeOf(sea, Object.getPrototypeOf(W));
/** 从 1500 米、同样的速度开始，按 aim 给的方向飞 sec 秒 */
function fly(def: VehicleDef, look: string | undefined, sec: number, v0: number, aim: (s: PhysState, t: number) => Vector3, each: (s: PhysState, t: number) => void, y0 = 1500, vmax = 1e9) {
  const p = m.players.get(1)!, vid = VEHICLES[look ?? '']?.id ?? (look ? 'f16c' : def.id); const e = m.spawnPlayer(p, vid, 0, 'air' as any, undefined, undefined, undefined, look)!; const s = e.s, d = e.def, pf = new PhysicsFlight(d, 'half');
  s.x = 0; s.y = y0; s.z = 0; s.q.set(0, 0, 0, 1); s.vx = 0; s.vy = 0; s.vz = v0; s.speed = v0; s.thr = 1; s.gear = false; s.onGround = false;
  for (let i = 0; i < sec * 40; i++) { const t = i / 40, inp = newInput(); inp.ab = s.speed < vmax; inp.throttle = inp.ab ? 1 : 0.4; const c = airAutopilot(s, aim(s, t).normalize()); inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw; if (pf.owns(s, inp)) pf.step(s, inp, 1 / 40, W); else stepAir(s, inp, d, 1 / 40, W); s.x = 0; s.z = 0; each(s, t); if (s.crashed) break; }
  m.despawn(e); return { s, d };
}
function measure(id: string) {
  const def = VEHICLES[id] ?? lookDef(F, id), st = def.stall ?? 50, look = VEHICLES[id] ? undefined : id;
  let top = 0; fly(def, look, 90, Math.max(150, st * 2), () => new Vector3(0, 0, 1), (s) => { top = s.speed; });
  // 持续转弯：先让它转稳，再量一整圈
  let turn = 0, last = 0, t0 = -1, t1 = -1; fly(def, look, 200, Math.max(170, st * 2.4), (s, t) => { const h = Math.atan2(s.vx, s.vz); let dd = h - last; if (dd > Math.PI) dd -= 2 * Math.PI; if (dd < -Math.PI) dd += 2 * Math.PI; if (t > 0) turn += Math.abs(dd); last = h; if (t > 10 && t0 < 0) { t0 = t; turn = 0; } if (t0 >= 0 && t1 < 0 && turn > 2 * Math.PI) t1 = t; const g = Math.min((def.gmax ?? 8), 6), lift = 1 / Math.sqrt(Math.max(0.2, g * g - 1)); return new Vector3(Math.sin(h + 0.9), (1500 - s.y) / 900 + lift * 0.4, Math.cos(h + 0.9)); }, () => {}, 1500, st * Math.sqrt((def.gmax ?? 8) + 1) * 1.05); // 太快就收油门，像人会做的那样
  let y = 0, up = 0; fly(def, look, 30, Math.max(200, st * 2.6), () => new Vector3(0, 0.35, 1), (s, t) => { if (t < 0.03) y = s.y; up = s.y - y; });
  return { id, top: Math.round(top), turn: t1 < 0 ? 999 : +(t1 - t0).toFixed(1), up: Math.round(up), src: look ? lookSource(id) : '自己' };
}
/** 从机场真的滑跑起飞，多少秒离地 */
function takeoff(id: string) {
  const p = m.players.get(1)!, e = m.spawnPlayer(p, 'f16c', 0, 'airfield' as any, undefined, undefined, undefined, id)!, s = e.s, pf = new PhysicsFlight(e.def, 'half'); const x0 = s.x, z0 = s.z; let t = -1, dist = 0;
  for (let i = 0; i < 40 * 60; i++) { const inp = newInput(); inp.throttle = 1; inp.ab = true; inp.pitch = s.speed > (e.def.stall ?? 50) * 1.15 ? 0.6 : 0; if (pf.owns(s, inp)) pf.step(s, inp, 1 / 40, W); else stepAir(s, inp, e.def, 1 / 40, W); if (s.crashed) break; if (!s.onGround && s.y > W.heightAt(s.x, s.z) + 8) { t = i / 40; dist = Math.hypot(s.x - x0, s.z - z0); break; } } const c = s.crashed; m.despawn(e); return { t, dist: Math.round(dist), crashed: c };
}
const show = (r: ReturnType<typeof measure>) => `${r.id}（${{ data: '有资料', same: '同型号', guess: '估的', 自己: '原来就有', '': '没有' }[r.src]}）：平飞最快 ${r.top}，转一圈 ${r.turn} 秒，30 秒爬 ${r.up} 米`;
const ref = ['f16c', 'f4e', 'f15ex', 'm2000', 'f22', 'b52h', 'xb70'].map(measure); console.log(ref.map(show).join('\n'));
const all = LOOK_FLIGHT_IDS.map(measure); const by = Object.fromEntries(all.map((r) => [r.id, r])); console.log(all.map(show).join('\n'));
const f16 = ref[0]!; ok('原来的 F-16C 没有变', lookDef(F, undefined) === F && lookDef(F, 'f16c') === F && lookDef(F, 'nobody') === F);
ok('没有一架还和 F-16C 一样', all.every((r) => lookDef(F, r.id) !== F), all.filter((r) => lookDef(F, r.id) === F).map((r) => r.id));
ok('米格-21 转弯、爬升都不如 F-16C', by.mig21!.turn > f16.turn * 1.1 && by.mig21!.up < f16.up * 0.95, [by.mig21, f16]);
ok('米格-25 又快又笨', by.mig25!.turn > f16.turn * 1.6 && by.mig25!.top > f16.top * 0.9, by.mig25); ok('苏-27、F-15C 接近 F-16C', by.su27!.turn < f16.turn * 1.5 && by.f15c!.turn < f16.turn * 1.5, [by.su27, by.f15c]);
ok('轰炸机转得很慢', ['b2', 'h6k', 'tu22m', 'b1b', 't4'].every((x) => by[x]!.turn > 25), ['b2', 'h6k', 'tu22m', 'b1b', 't4'].map((x) => by[x])); ok('早期喷气机慢', by.me262a!.top < f16.top * 0.85, by.me262a);
ok('每架都能平飞、能转、能爬，不会自己掉下来', all.every((r) => r.top > 90 && r.turn < 150 && r.up > 100), all.filter((r) => !(r.top > 90 && r.turn < 150 && r.up > 100)));
const off = LOOK_FLIGHT_IDS.map((id) => ({ id, ...takeoff(id) })); console.log('起飞最久的几架：' + off.slice().sort((a, b) => b.t - a.t).slice(0, 6).map((x) => `${x.id} ${x.t} 秒 ${x.dist} 米`).join('，'));
ok('每架都能从机场跑道飞起来', off.every((x) => x.t > 0 && !x.crashed), off.filter((x) => !(x.t > 0) || x.crashed));
{ const online = new Room('ABCD', sanitizeOpts({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'hard', timeLimit: 900 } as any)); online.join(1, 'A', 'x', () => {}); for (let i = 0; i < 10; i++) online.match.step(1 / 40); const e = online.match.spawnPlayer(online.match.players.get(1)!, 'f16c', 0, 'air' as any, undefined, undefined, undefined, 'mig21')!; ok('联机房间里带外形也还是 F-16C', e.def === F); }
console.log(`通过 ${pass}，没过 ${fail}`); process.exit(fail ? 1 : 0);
