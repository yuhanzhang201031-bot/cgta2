// 200 公里大地图的雷达：量程跟着地图放大，新老飞机的比例不变，10 公里的小地图一点不变。
// 不需要地图数据：用一张假的大地图（全是海，中间一道 2000 米高的山）。设了 MAPS_DIR 就再用真的地形跑一遍对战。
// 运行：[MAPS_DIR=放 map200 的文件夹] npx tsx scripts/radar/radar-big-check.ts
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Room, sanitizeOpts } from '../../src/shared/room';
import type { RoomOpts } from '../../src/shared/protocol';
import type { Ent } from '../../src/shared/entity';
import { BASE_N, ROOT_HALF, BASE_CELL } from '../../src/shared/big/format';
import type { BigManifest } from '../../src/shared/big/format';
import { BigStore } from '../../src/shared/big/store';
import { installStore } from '../../src/shared/big/bigworld';
import { MAPS, MAP_BY_ID } from '../../src/shared/maps';
import { buildWorld } from '../../src/shared/world';
import { AIR_SENSORS, BIG_MAP_RADAR, decodeRadar, decodeScreen, mapRadarScale, miniSpanM, nextContact, scaledView, sensorsOf } from '../../src/shared/radar';
import { VEHICLES, isAir } from '../../src/shared/vehicles';

let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else fail++; console.log(v ? '  通过' : '  没过', n, v ? '' : got); };
const km = (m: number) => (m / 1000).toFixed(1);

/** 假的大地图：海底 -40 米；z 在 20 到 21.6 公里之间是一道山 */
const RIDGE: [number, number] = [20000, 21600];
function fakeMap() {
  const w = BASE_N + 1, base = new Int16Array(w * w).fill(-400);
  for (let z = 0; z < w; z++) { const wz = z * BASE_CELL - ROOT_HALF; if (wz >= RIDGE[0] && wz <= RIDGE[1]) base.fill(20000, z * w, z * w + w); }
  const af = (x: number, z: number, team: number) => ({ name: 'a' + team, x, z, y: 0, heading: 0, length: 2000, width: 60, team });
  const m: BigManifest = { version: 1, id: 'map200', bytes: 0, files: 0, airfields: [af(60000, 80000, 0), af(-90000, 80000, 1)], has: {}, attribution: [] };
  installStore('map200', new BigStore(m, base, { load: async () => { throw new Error('no tiles'); } }));
}
const opts = (o: Partial<RoomOpts>): RoomOpts => sanitizeOpts({ name: 't', map: 'strait200', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 8, bots: false, difficulty: 'hard', timeLimit: 900, ...o });
function room(code: string, o: Partial<RoomOpts> = {}, seed = 5) { (globalThis as unknown as { __matchSeed?: number }).__matchSeed = seed; const r = new Room(code, opts(o)); if (code === 'LOCAL') r.match.localAirframes = true; return r; }

console.log('数值');
{
  const ids = [...new Set([...Object.keys(AIR_SENSORS), ...Object.keys(VEHICLES).filter((v) => isAir(VEHICLES[v]!.cls))])], odd: string[] = [], rest: string[] = []; let n = 0;
  for (const id of ids) {
    const def = VEHICLES[id] ?? {}, a = sensorsOf(id, def), b = sensorsOf(id, def, BIG_MAP_RADAR); if (!a.radar) { if (b.radar) odd.push(id); continue; } n++;
    if (Math.abs(b.radar!.rangeM - a.radar.rangeM * BIG_MAP_RADAR) > 0.5) odd.push(id);
    const { rangeM: _a, ...p } = a.radar, { rangeM: _b, ...q } = b.radar!; if (JSON.stringify([p, a.stealth, a.jammer, a.rwr, a.warner]) !== JSON.stringify([q, b.stealth, b.jammer, b.rwr, b.warner])) rest.push(id);
  }
  ok(`${n} 架有雷达的飞机，大地图量程都是小地图的 ${BIG_MAP_RADAR} 倍`, n > 80 && !odd.length, odd); ok('除了距离，别的雷达参数都没变', !rest.length, rest);
  const big = (id: string) => sensorsOf(id, VEHICLES[id] ?? {}, BIG_MAP_RADAR).radar!.rangeM, modern = ['f15ex', 'su35', 'j20', 'j16', 'f35a', 'su57', 'typhoon', 'f22', 'j10c', 'rafale', 'fa18e'];
  console.log('  ', [...modern, 'f16c', 'gripen', 'm2000', 'f4e', 'mig21', 'mirage3c', 'f14d', 'mig31'].map((id) => `${id} ${km(sensorsOf(id, VEHICLES[id] ?? {}).radar!.rangeM)}→${km(big(id))}`).join('，'));
  ok('现代战斗机都在 40 到 50 公里', modern.every((id) => big(id) >= 40000 && big(id) <= 50000), modern.map(big));
  ok('小地图的倍数是 1', [...MAPS].every((d) => mapRadarScale(buildWorld(d, false).half) === 1));
}

console.log('对局（假地图）');
fakeMap();
/** 两架飞机面对面摆在空中，每步放回去。返回几秒搜到、几秒锁住、画面数据 */
function face(look: string, foe: string, dist: number, o: { y?: number; y2?: number; z?: number; sec?: number; map?: string; side?: boolean } = {}) {
  const r = room('LOCAL', { map: o.map ?? 'strait200' }), m = r.match; r.join(1, 'A', 'x', () => {}); r.join(2, 'B', 'y', () => {}); for (let i = 0; i < 40; i++) m.step(1 / 40);
  const p = m.players.get(1)!, q = m.players.get(2)!; q.team = 1 - p.team;
  const spawn = (who: typeof p, id: string) => (VEHICLES[id] ? m.spawnPlayer(who, id, 0, 'air' as any) : m.spawnPlayer(who, 'f16c', 0, 'air' as any, undefined, undefined, undefined, id))!;
  const e = spawn(p, look), t = spawn(q, foe), z0 = o.z ?? 30000, out = { seen: -1, lock: -1, heard: false, prog: 0, m, p, q, e, t };
  const put = (x: Ent, z: number, y: number, yaw: number) => { const s = x.s; s.x = 0; s.y = y; s.z = z; s.q.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)); s.vx = 250 * Math.sin(yaw); s.vy = 0; s.vz = 250 * Math.cos(yaw); s.speed = 250; };
  p.ws = Math.max(0, e.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.guidance === 'radar'));
  for (let i = 0; i < (o.sec ?? 8) * 40; i++) {
    put(e, z0, o.y ?? 5000, 0); put(t, z0 + dist, o.y2 ?? o.y ?? 5000, o.side ? Math.PI / 2 : Math.PI); e.lockTarget = t.id; m.step(1 / 40);
    if (out.seen < 0 && m.radar!.sees(e, t)) out.seen = i / 40; if (out.lock < 0 && m.radar!.core.lockOf(e.id).locked) out.lock = i / 40; out.heard ||= m.radar!.core.warned(t.id) > 0; out.prog = Math.max(out.prog, e.lockProgress);
  }
  return out;
}
const screen = (f: ReturnType<typeof face>) => { const me = f.m.privateFor(f.p) as any; return { v: decodeRadar(me)!, s: decodeScreen(me)! }; };
{
  const a = face('f15ex', 'f16c', 45000), s = screen(a);
  ok(`F-15EX 在 45 公里外搜到并锁住 F-16C（${a.seen.toFixed(1)} 秒、${a.lock.toFixed(1)} 秒）`, a.seen >= 0 && a.lock >= 0, [a.seen, a.lock]);
  ok('对方的告警器听得到', a.heard); ok('导弹够不着，锁定进度停在 0.99，发射键不会白打', a.prog === 0.99, a.prog);
  ok(`雷达屏量程是 ${km(s.v.rangeM)} 公里，目标画在 45 公里处`, s.v.rangeM === 49875 && Math.abs(s.v.contacts[0]!.distM - 45000) < 300, [s.v.rangeM, s.v.contacts]);
  ok('目标远，屏幕用全程刻度', scaledView(s.v, s.s).rangeM === 49875, s.s.set); ok('角落小地图看得到量程边上', miniSpanM(s.s) / 2 >= 49875, miniSpanM(s.s));
  const b = face('f15ex', 'f16c', 8000), t = screen(b); ok('8 公里：在射程内，锁满可以打', b.prog === 1, b.prog);
  ok(`锁着近处目标，屏幕放大到 ${km(scaledView(t.v, t.s).rangeM)} 公里，小地图放大到左右各 ${km(miniSpanM(t.s) / 2)} 公里`, scaledView(t.v, t.s).rangeM < 13000 && miniSpanM(t.s) < 27000, [t.s.set, miniSpanM(t.s)]);
  b.e.lockTarget = -1; for (let i = 0; i < 4; i++) b.m.step(1 / 40); const u = screen(b); ok('放开锁定，屏幕回到全程', scaledView(u.v, u.s).rangeM === 49875, u.s.set);
  const c = face('f15ex', 'f16c', 62000); ok('62 公里外看不到', c.seen < 0, c.seen);
  const old1 = face('mig21', 'f16c', 20000), old2 = face('mig21', 'f16c', 33000); ok('米格-21（量程 26 公里）20 公里看得到，33 公里看不到', old1.seen >= 0 && old2.seen < 0, [old1.seen, old2.seen]);
  const h1 = face('f15ex', 'f22', 25000), h2 = face('f15ex', 'f22', 13000); ok('F-22 迎头 25 公里看不到，13 公里看得到', h1.seen < 0 && h2.seen >= 0, [h1.seen, h2.seen]);
  const m1 = face('f15ex', 'f16c', 30000, { z: 5000, y: 1000 }), m2 = face('f15ex', 'f16c', 30000, { z: 5000, y: 4000 }); ok('隔着 2000 米的山：低了看不到，高过山顶看得到', m1.seen < 0 && m2.seen >= 0, [m1.seen, m2.seen]);
  const l1 = face('f4e', 'f16c', 26000, { y: 5000, y2: 120 }), l2 = face('f4e', 'f16c', 26000, { y: 5000 }); ok('老雷达往下看：26 公里外贴海面的看不到，同高度的看得到', l1.seen < 0 && l2.seen >= 0, [l1.seen, l2.seen]);
  const g = face('a10', 'f16c', 8000), gs = screen(g); ok('没有雷达的 A-10 还是没有雷达，小地图还是 24 公里宽', !gs.v.fitted && miniSpanM(gs.s) === 24000, [gs.v.fitted, miniSpanM(gs.s)]);
}
console.log('小地图照旧');
{
  const a = face('f15ex', 'f16c', 9500, { z: -4700, map: 'pacific', y: 4000 }), s = screen(a); ok(`小地图上 F-15EX 的屏幕还是 ${km(s.v.rangeM)} 公里`, s.v.rangeM === VEHICLES.f15ex!.radar, s.v.rangeM);
  const on = room('ABCD', {}), off = room('ABCD', { map: 'pacific' }); ok('联机房间默认还是没有雷达规则', !on.match.radar && !off.match.radar);
}
console.log('按锁定键选谁');
{
  const c = (id: number, azDeg: number, distM: number) => ({ id, azDeg, elDeg: 0, distM }), list = [c(1, 1, 40000), c(2, 5, 7000), c(3, 2, 30000)], got: number[] = [], tried = new Set<number>(); let now = -1;
  for (let i = 0; i < 3; i++) { const q = nextContact(list, now, 8500, tried)!; got.push(now = q.id); tried.add(now); }
  ok('先选射程内的，再按离机头远近轮着来', got.join() === '2,1,3', got);
}

console.log('电脑对手（假地图，8 对 8，90 秒）');
function bots(o: Partial<RoomOpts> = {}, secs = 90) {
  const r = room('LOCAL', { bots: true, maxPlayers: 2, ...o }, 7), m = r.match, out = { farLock: 0, farGoal: 0, shots: 0, wild: 0, bad: 0, ms: [] as number[], up: 0 }; r.join(1, 'A', 'x', () => {});
  const step = m.radar!.step.bind(m.radar), seen = new Set<number>(); m.radar!.step = () => { const a = performance.now(); step(); out.ms.push(performance.now() - a); };
  const dist = (a: Ent, b: Ent) => Math.hypot(a.s.x - b.s.x, a.s.y - b.s.y, a.s.z - b.s.z);
  for (let i = 0; i < secs * 40; i++) {
    m.step(1 / 40);
    for (const q of m.radar!.core.events) if (q.k === 'lock') { const a = m.ents.get(q.by), b = m.ents.get(q.id); if (a && b) out.farLock = Math.max(out.farLock, dist(a, b)); }
    for (const x of m.miss) if (!seen.has(x.id)) { seen.add(x.id); const a = m.ents.get(x.shooter), b = m.ents.get(x.target); if (a && b && isAir(a.def.cls) && x.spec.targets === 'air') { out.shots++; if (dist(a, b) > x.spec.range * 1.05) out.wild++; } }
    if (i % 40) continue; let n = 0;
    for (const e of m.ents.values()) if (e.alive && e.kind === 'veh' && isAir(e.def.cls)) { if (!e.s.onGround) n++; if (!Number.isFinite(e.s.x + e.s.y + e.s.z)) out.bad++; const t = m.ents.get((e.brain as any)?.target ?? -1); if (t) out.farGoal = Math.max(out.farGoal, dist(e, t)); }
    out.up = Math.max(out.up, n);
  }
  return out;
}
function judge(a: ReturnType<typeof bots>, n: string) {
  console.log(`  ${n}：最远锁到 ${km(a.farLock)} 公里，最远冲着 ${km(a.farGoal)} 公里外的敌机去，打了 ${a.shots} 枚空空弹`);
  ok('电脑会去找 15 公里以外的敌机', a.farGoal > 15000, a.farGoal); ok('电脑打出了导弹，没有一枚超出射程', a.shots > 0 && a.wild === 0, [a.shots, a.wild]); ok('飞机位置没有算坏', a.bad === 0, a.bad);
}
judge(bots(), '假地图');
{
  // 和 radar-perf-check 一样：同一局跑三遍，每步取最快的一次，去掉电脑被打断的影响
  const o = { teamSize: 12 }; bots(o, 15); const t = [bots(o, 30), bots(o, 30), bots(o, 30)], best = t[0]!.ms.slice(200).map((_, i) => Math.min(...t.map((q) => q.ms[i + 200]!))), top = Math.max(...best);
  ok(`12 对 12，天上最多 ${t[0]!.up} 架，雷达平均每步 ${(best.reduce((a, b) => a + b, 0) / best.length).toFixed(2)} 毫秒，最慢 ${top.toFixed(2)} 毫秒，不超过 1 毫秒`, top <= 1 && t[0]!.up >= 20, [top, t[0]!.up]);
}
const dir = process.env.MAPS_DIR;
if (dir && existsSync(join(dir, MAP_BY_ID.strait200!.tiles!, 'manifest.json'))) {
  console.log('真的 200 公里地形'); const { openBigMap } = await import('../../src/server/bigmaps'); openBigMap('map200', dir, 200);
  const a = face('f15ex', 'f16c', 45000, { z: 40000 }); ok('真地形上 45 公里外搜到并锁住', a.seen >= 0 && a.lock >= 0, [a.seen, a.lock]); judge(bots({}, 100), '真地形');
} else console.log('没有设 MAPS_DIR，真的地形这次没测');
console.log(`通过 ${pass}，没过 ${fail}`); process.exit(fail ? 1 : 0);
