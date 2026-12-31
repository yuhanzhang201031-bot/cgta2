// 发动机空中停车的检查：开关、每架几台、被打停、憋停、重启条件、多发、滑翔、落地修理、电脑飞机整局。
// 用法：npx tsx scripts/engine/engine-check.ts
import { Quaternion, Vector3 } from 'three';
import { Room, sanitizeOpts } from '../../src/shared/room';
import { ENGINE, ENGINE_ROOMS, START_WHY, engineCount, pressStart, stepEngines } from '../../src/shared/engineOut';
import { VEHICLES, isAir } from '../../src/shared/vehicles';
import type { Ent } from '../../src/shared/entity';
import type { Match } from '../../src/shared/match';

let pass = 0, bad = 0; const ok = (c: unknown, s: string) => { c ? pass++ : bad++; console.log((c ? '  通过  ' : '  不通过 ') + s); };
const DT = 1 / 40;
function game(code: string, vid: string, bots = false, seed = 7, extra: any = {}) {
  const look = VEHICLES[vid] ? undefined : vid; if (look) vid = 'f16c'; // 离线外观用 F-16C 的位置
  (globalThis as any).__matchSeed = seed; const ev: any[] = [], me: any[] = [];
  const r = new Room(code, sanitizeOpts({ name: 't', map: 'alpine', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: bots ? 6 : 1, bots, difficulty: 'hard', timeLimit: 900, ...extra }));
  const m = r.match; if (code === 'LOCAL') m.localAirframes = true;
  r.join(1, 'A', 'x', (q: any) => { if (q.t === 'snap') { ev.push(...q.ev.filter((e: any) => e.k === 'eng' || (e.k === 'hit' && e.s === 1))); if (q.me) me.push(q.me); } });
  for (let i = 0; i < 40; i++) m.step(DT); m.onMessage(1, { t: 'spawn', vid, loadout: 0, at: 'air', look } as any); for (let i = 0; i < 4; i++) m.step(DT);
  return { r, m, ev, me, e: m.players.get(1)!.ent as Ent };
}
/** 把飞机摆成：速度几倍失速、机头比飞行方向高多少度 */
function pose(e: Ent, stalls: number, off = 0, thr = 1) {
  const v = (e.def.stall ?? 50) * stalls; Object.assign(e.s, { vx: 0, vy: 0, vz: v, speed: v, thr, onGround: false, y: 1500 });
  const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (-off * Math.PI) / 180); e.s.q.x = q.x; e.s.q.y = q.y; e.s.q.z = q.z; e.s.q.w = q.w;
}
const run = (m: Match, e: Ent, s: number) => { for (let i = 0; i < Math.round(s / DT); i++) { m.t += DT; stepEngines(m, e, DT); } };
const set = (m: Match, v: number) => { (m as any).rnd = () => v; };

console.log('1. 开关');
{ const a = game('LOCAL', 'f16c'), b = game('ABCD', 'f16c');
  ok(ENGINE_ROOMS.local && !ENGINE_ROOMS.online, '离线打开，联机关闭');
  ok(a.m.engines && a.e.eng && a.me.at(-1)?.eng?.length === 9, '离线房间有发动机状态');
  ok(!b.m.engines && !b.e.eng && b.me.length && b.me.every((x) => !('eng' in x)), '联机房间没有，发出的数据里也没有');
  ok(!pressStart(b.m, b.e), '联机房间里启动键不归发动机管'); }

console.log('2. 每架几台发动机');
{ const { BY_ID: DATA } = await import('../../src/client/ext/engines/engineData.js' as string);
  const { localAircraft } = await import('../../src/client/flightRoster'); const all = Object.values({ ...localAircraft, ...VEHICLES }).filter((v) => isAir(v.cls)), diff = all.filter((v) => DATA[v.id]?.n && DATA[v.id].n !== engineCount(v.id));
  console.log('        ' + all.length + ' 架，和座舱仪表的发动机数据对得上的 ' + all.filter((v) => DATA[v.id]?.n === engineCount(v.id)).length + ' 架');
  ok(!diff.length, '和座舱仪表用的台数不冲突 ' + diff.map((v) => `${v.id} ${DATA[v.id].n}/${engineCount(v.id)}`).join(' '));
  ok(engineCount('b52h') === 8 && engineCount('xb70') === 6 && engineCount('su27') === 2 && engineCount('f16c') === 1 && engineCount('he111') === 2 && engineCount('spitfire') === 1, 'B-52H 8 台，XB-70 6 台，苏-27 和 He 111 2 台，F-16C 和喷火 1 台'); }

console.log('3. 被打停');
{ const { m, e } = game('LOCAL', 'f16c'), g = e.eng!; pose(e, 3);
  set(m, 0.9); e.engineHits++; run(m, e, 2); ok(g.running === 1 && Math.abs(g.thrust - ENGINE.hurtThrust) < 1e-6 && e.physMods().engine === g.thrust, '第一次打中、没停：推力剩 75%');
  e.engineHits++; run(m, e, 2); ok(g.out && g.dead === 1 && g.thrust === 0 && e.physMods().engine === 0, '同一台第二次打中：坏掉，推力为 0');
  ok(g.why(e, m.t) === 'dead', '坏掉的在空中不能启动'); }
{ const { m, e } = game('LOCAL', 'f16c'), g = e.eng!; pose(e, 3); set(m, 0.1); e.engineHits++; run(m, e, 2); ok(g.out && g.stopped === 1 && g.why(e, m.t) === 'ok', '第一次打中就停的那种：没坏，可以启动');
  pressStart(m, e); run(m, e, ENGINE.startS.jet - 0.2); ok(g.out && g.starting, '4 秒没到还没转'); run(m, e, 1.6); ok(g.running === 1 && Math.abs(g.thrust - ENGINE.hurtThrust) < 1e-6, '4 秒后转起来，推力 75%'); }
{ const { m, e } = game('LOCAL', 'su27'), g = e.eng!; pose(e, 3); set(m, 0.1); e.engineHits += 2; run(m, e, 2); ok(g.dead === 1 && g.running === 1 && Math.abs(g.thrust - 0.5) < 1e-6 && !g.out, '双发坏一台：剩 50% 推力，照常飞'); }

console.log('4. 憋停');
// 每一档做 1000 次眼镜蛇（机头偏 60 度、满油门 2.5 秒），停车比例要对得上
for (const [id, want] of [['tejas', 0.25], ['mig21', 0.25], ['f104', 0.25], ['mig29', 0.05], ['su27', 0.05], ['su35', 0.01], ['f22', 0.01], ['j20', 0]] as const) {
  const { m, e } = game('LOCAL', id), g = e.eng!; let n = 0;
  for (let k = 0; k < 1000; k++) { g.on.fill(true); g.surge = 0; pose(e, 1.5, 60); run(m, e, ENGINE.cobraS); if (g.running < g.n) n++; }
  ok(want === 0 ? n === 0 : Math.abs(n / 1000 - want) < 0.012 + want * 0.16, `${id} 1000 次眼镜蛇停了 ${n} 次，应在 ${want * 1000} 次上下`);
  g.on.fill(true); pose(e, 3); let out = 0; for (let k = 0; k < 60; k++) { run(m, e, 60); if (g.running < g.n) out++; } ok(!out, '        平飞 1 小时 0 次');
}
{ const { m, e, ev } = game('LOCAL', 'su27'), g = e.eng!; pose(e, 1.5, 60); set(m, 0); run(m, e, DT); ok(g.running === 1 && !g.out && g.stopped === 1, '双发一次只停一台'); m.step(DT); m.step(DT); ok(ev.some((x) => x.a === 'stop' && x.why === 'surge'), '        停车有通知'); }
{ const { m, e } = game('LOCAL', 'f16c'), g = e.eng!; pose(e, 1.5, 60, 0.4); run(m, e, 20); ok(!g.out && g.surge === 0, '油门收到一半以下不会憋停'); pose(e, 1.5, 38); run(m, e, 20); ok(!g.out, '偏 38 度满油门不会憋停');
  set(m, 0.9999); pose(e, 1.5, 60); run(m, e, 2); pose(e, 1.5, 5); run(m, e, 2); ok(!g.out && g.surge === 0, '警告后放平，进度退回 0'); }
{ const { m, e } = game('LOCAL', 'spitfire'), g = e.eng!; pose(e, 1.2, 90); run(m, e, 60); ok(!g.out, '螺旋桨飞机不会憋停'); }

console.log('5. 重启条件');
{ const { m, e } = game('LOCAL', 'f16c'), g = e.eng!; pose(e, 1.5, 60); set(m, 0); run(m, e, 3.2); set(m, 0.99); const st = g.why(e, m.t);
  pose(e, 1.5); const slow = g.why(e, m.t); pose(e, 1.7, 40); const nose = g.why(e, m.t); pose(e, 1.7); e.fire = 5; const fire = g.why(e, m.t); e.fire = 0;
  ok(st !== 'ok' && slow === 'slow' && nose === 'nose' && fire === 'fire' && g.why(e, m.t) === 'ok', '太慢、机头太偏、着火都不行，够 1.6 倍失速速度、机头 35 度内就行');
  pressStart(m, e); run(m, e, 1); pose(e, 1.4); run(m, e, 1); ok(g.starting, '启动中速度稍微掉一点不会断'); pose(e, 1.2); run(m, e, 0.1); ok(!g.starting && g.out && g.why(e, m.t) === 'wait', '掉太多就断掉，过 1.5 秒才能再按'); pose(e, 2); run(m, e, 1.6); ok(g.why(e, m.t) === 'ok', '然后可以再试');
  pressStart(m, e); run(m, e, 4.1); ok(g.running === 1 && g.hits[0] === 0 && g.why(e, m.t) === 'dead' && pressStart(m, e), '憋停的重启后推力完整');
  ok(START_WHY.length === 7, '状态编号没有变'); }
{ const { m, e } = game('LOCAL', 'spitfire'), g = e.eng!; pose(e, 1.4); set(m, 0.1); e.engineHits++; run(m, e, 1); pressStart(m, e); run(m, e, ENGINE.startS.prop + 0.1); ok(g.running === 1, '螺旋桨飞机 1.3 倍失速速度、2.5 秒启动'); }

console.log('6. 落地修理');
{ const { m, e } = game('LOCAL', 'f16c'), g = e.eng!; set(m, 0.1); e.engineHits += 2; pose(e, 2); run(m, e, 1); const dead = g.out && e.mods.engine === 0; e.mods.engine = 1; run(m, e, 2); ok(dead && g.running === 1 && g.dead === 0 && g.thrust === 1, '地勤把发动机修到完好后，直接转起来，推力 100%'); }

console.log('7. 电脑飞机整局（困难，各 150 秒）');
for (const [map, vid] of [['alpine', 'f16c'], ['pacific', 'su27'], ['desert', 'spitfire']] as const) {
  const { m, ev } = game('LOCAL', vid, true, 11, { map }); let nan = 0, over = 0, stuck = 0; const since = new Map<number, number>();
  for (let i = 0; i < 150 * 40; i++) { m.step(DT); if (i % 10) continue; for (const e of m.ents.values()) { if (e.kind !== 'veh' || !e.alive) { since.delete(e.id); continue; } if (!Number.isFinite(e.s.x + e.s.y + e.s.z + e.s.speed)) nan++; const g = e.eng; if (!g) continue; if (g.running + g.dead + g.stopped !== g.n || g.thrust < 0 || g.thrust > 1) over++;
    // 电脑飞机停在地上、不会再动的，应当在 20 秒内离开
    if (m.players.get(e.owner)?.bot && g.out && e.s.onGround && e.s.speed < 1) { since.set(e.id, since.get(e.id) ?? m.t); if (m.t - since.get(e.id)! > 20) stuck++; } else since.delete(e.id); } }
  const hits = ev.filter((x) => x.k === 'hit' && isAir(m.ents.get(x.tgt)?.def.cls ?? 'tank')); ok(hits.every((x) => x.m.includes('engine')), `        ${hits.length} 次导弹直接命中，每次都伤到发动机`);
  const c = (a: string) => ev.filter((x) => x.a === a).length; ok(!nan && !over && !stuck, `${map} ${vid}：停 ${c('stop')} 次，启动成功 ${c('run')} 次，没有坏数据，没有停在地上不走的`); }
console.log(`\n${pass} 通过，${bad} 不通过`); process.exit(bad ? 1 : 0);
