// 接进对局以后的检查：开关、电脑飞机的雷达弹、没有雷达和告警器的飞机、机炮和红外弹。
// 运行：npx tsx scripts/radar/radar-room-check.ts [每张图跑几秒，默认 60]
import { Room, sanitizeOpts } from '../../src/shared/room';
import type { RoomOpts } from '../../src/shared/protocol';
import type { Ent } from '../../src/shared/entity';
import type { MatchPlayer } from '../../src/shared/match';
import { RADAR_ROOMS } from '../../src/shared/radar/switch';
import { visible } from '../../src/shared/radar/core';
import type { RadarUnit } from '../../src/shared/radar/core';
import { AIR_SENSORS, sensorsOf } from '../../src/shared/radar/specs';
import { decodeRadar } from '../../src/shared/radar/radarWire';
import { VEHICLES, isAir } from '../../src/shared/vehicles';

const secs = Number(process.argv[2] ?? 60), G = globalThis as unknown as { __matchSeed?: number };
let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else fail++; console.log(v ? '  通过' : '  没过', n, v ? '' : got); };
const base: RoomOpts = { name: 't', map: 'alpine', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 8, bots: true, difficulty: 'hard', timeLimit: 900 };
function room(code: string, o: Partial<RoomOpts> = {}, seed = 7) { G.__matchSeed = seed; const r = new Room(code, sanitizeOpts({ ...base, ...o })); if (code === 'LOCAL') r.match.localAirframes = true; return r; }

console.log('开关');
{
  ok('离线开，联机关', RADAR_ROOMS.local && !RADAR_ROOMS.online);
  const on = room('LOCAL'), off = room('ABCD'); ok('离线房间有雷达，联机房间没有', !!on.match.radar && !off.match.radar);
  for (const [n, r] of [['离线', on], ['联机', off]] as const) {
    let rd = 0, snap = 0; r.join(1, 'A', 'x', (m) => { const e = (typeof m === 'string' ? JSON.parse(m) : m) as any; const me = e.me; if (me?.ent > 0) { snap++; if ('rdr' in me || 'rdx' in me) rd++; } });
    for (let i = 0; i < 40 * 8; i++) { if (i === 40) r.match.onMessage(1, { t: 'spawn', vid: 'f16c', loadout: 0, at: 'air' }); r.advance(1 / 40); }
    ok(`${n}快照${n === '离线' ? '带' : '不带'}雷达数据`, snap > 50 && rd === (n === '离线' ? snap : 0), [snap, rd]);
  }
}

const unit = (e: Ent) => ({ qx: e.s.q.x, qy: e.s.q.y, qz: e.s.q.z, qw: e.s.q.w }) as RadarUnit;
console.log('电脑飞机');
/** 看每一枚电脑发射的雷达弹：发射那一刻，瞄的目标是不是隔着地形、是不是超出这部雷达看这架飞机的距离 */
function bots(map: string, on: boolean, seed: number) {
  const r = room('LOCAL', { map }, seed), m = r.match; if (!on) m.radar = null;
  const seen = new Set<number>(), clear = new Map<string, number>(); const out = { shots: 0, hill: 0, far: 0, kills: 0, ir: 0 };
  r.join(1, 'A', 'x', () => {});
  const los = (a: Ent, b: Ent) => m.w.raycast(a.s.x, a.s.y + 2, a.s.z, b.s.x, b.s.y + 1, b.s.z, 25) < 0;
  for (let i = 0; i < secs * 40; i++) {
    m.step(1 / 40);
    for (const x of m.miss) {
      if (seen.has(x.id)) continue; seen.add(x.id); const e = m.ents.get(x.shooter), t = m.ents.get(x.target); if (!e || !t || !isAir(e.def.cls) || x.spec.targets !== 'air') continue;
      if (x.spec.guidance !== 'radar') { out.ir++; continue; } out.shots++;
      // 雷达跟丢以后按规则还会记住目标一小会儿，所以看最近 2.5 秒里有没有真的看得见过
      if (!los(e, t) && m.t - (clear.get(e.id + ':' + t.id) ?? -9) > 2.5) out.hill++;
      const k = sensorsOf(e.look || e.def.id, e.def), s = sensorsOf(t.look || t.def.id, t.def).stealth, d = Math.hypot(e.s.x - t.s.x, e.s.y - t.s.y, e.s.z - t.s.z);
      if (d > (k.radar?.rangeM ?? 0) * visible({ ...unit(t), stealth: s, bay: 2, stores: 10 }, t.s.x - e.s.x, t.s.y - e.s.y, t.s.z - e.s.z, d) * 1.08 * 1.1 + 300) out.far++; // 按最显眼的样子算：开着舱、挂满
    }
    if (i % 4 === 0) for (const e of m.ents.values()) if (e.alive && e.lockTarget > 0 && isAir(e.def.cls)) { const t = m.ents.get(e.lockTarget); if (t && los(e, t)) clear.set(e.id + ':' + t.id, m.t); }
  }
  for (const p of m.players.values()) out.kills += p.kills; return out;
}
{
  const sum = (a: ReturnType<typeof bots>, b: ReturnType<typeof bots>) => { for (const k in a) (a as any)[k] += (b as any)[k]; return a; }, zero = () => ({ shots: 0, hill: 0, far: 0, kills: 0, ir: 0 });
  const a = zero(), b = zero(); for (const [map, seed] of [['alpine', 11], ['pacific', 12], ['desert', 13]] as const) { sum(a, bots(map, true, seed)); sum(b, bots(map, false, seed)); }
  console.log(`  开雷达：雷达弹 ${a.shots}，隔着地形 ${a.hill}，超出能看见的距离 ${a.far}，红外弹 ${a.ir}，击落 ${a.kills}`); console.log(`  不开　：雷达弹 ${b.shots}，隔着地形 ${b.hill}，超出能看见的距离 ${b.far}，红外弹 ${b.ir}，击落 ${b.kills}`);
  ok('电脑还会打雷达弹', a.shots >= 4, a); ok('没有一枚是隔着地形锁的', a.hill === 0, a); ok('没有一枚超出雷达看得见的距离（算上隐身）', a.far === 0, a);
}

console.log('没有雷达或告警器的飞机');
/** 一架我方飞机和一架敌机，都停在空中摆好的位置，每步放回去 */
function duel(look: string, enemy: string, want: 'ir' | 'radar', z = 1500) {
  const r = room('LOCAL', { bots: false, maxPlayers: 4 }, 5), m = r.match; r.join(1, 'A', 'x', () => {}); r.join(2, 'B', 'y', () => {});
  for (let i = 0; i < 40; i++) m.step(1 / 40);
  const p = m.players.get(1)!, q = m.players.get(2)!; q.team = 1 - p.team;
  const real = VEHICLES[look] && isAir(VEHICLES[look].cls) && !['spitfire'].includes(look) ? look : 'f16c';
  const e = m.spawnPlayer(p, real, 0, 'air' as any, undefined, undefined, undefined, look)!, o = m.spawnPlayer(q, enemy, 0, 'air' as any)!;
  const pose = (x: Ent, zz: number, ident = true) => { const s = x.s; s.x = 0; s.y = 4000; s.z = zz; s.q.set(0, ident ? 0 : 1, 0, ident ? 1 : 0); s.vx = 0; s.vy = 0; s.vz = ident ? 200 : -200; s.speed = 200; };
  const slot = (x: Ent, g: string) => x.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.guidance === g && w.slot.missile.targets === 'air');
  return { m, p, q, e, o, slot, hold: (sec: number, face: boolean, each?: () => void) => { for (let i = 0; i < sec * 40; i++) { pose(e, 0); pose(o, z, !face); if (want) { p.ws = Math.max(0, slot(e, want)); e.lockTarget = o.id; q.ws = Math.max(0, slot(o, 'radar')); o.lockTarget = e.id; } m.step(1 / 40); each?.(); } } };
}
const GUNS_ONLY = ['mig15', 'me262a']; // 这两架本来就没有导弹；没有雷达又带红外弹的由 f100、a10 来测
for (const look of ['spitfire', 'mig15', 'me262a', 'f100', 'a10']) {
  const d = duel(look, 'f15ex', 'ir'), warner = AIR_SENSORS[look].rwr !== false; let rwr = 0, mws = 0, w = 0, locked = 0;
  const watch = () => { const v = d.m.privateFor(d.p) as any; rwr += v.rwr; mws += v.mws; w += decodeRadar(v)?.warnings.length ?? 0; locked = Math.max(locked, d.m.radar!.core.lockOf(d.o.id).progress); };
  d.hold(5, true, watch); // 真的朝它打一枚雷达弹
  const sl = d.o.wpn[d.slot(d.o, 'radar')].slot as any; d.m.launchMissile(d.o, sl.missile, d.e.id, false, sl); d.hold(2, true, watch);
  const v = d.m.privateFor(d.p) as any, sc = decodeRadar(v); const gone = !sc?.fitted || sc.scan === 3;
  ok(`${look} 雷达屏收起`, gone, sc); ok(`${look} 被锁住、被导弹追时${warner ? '有' : '没有'}告警`, locked === 1 && (warner ? rwr > 0 && mws > 0 && w > 0 : rwr === 0 && mws === 0 && w === 0), { rwr, mws, w, locked });
  const i = duel(look, 'f15ex', 'ir', 1200); const s = i.slot(i.e, 'ir'); i.hold(4, false);
  if (GUNS_ONLY.includes(look)) ok(`${look} 只有机炮`, i.e.wpn.every((x) => x.slot.kind === 'gun'), i.e.wpn.map((x) => x.slot.name)); else ok(`${look} 红外弹照常锁定`, s >= 0 && i.e.lockProgress === 1, [s, i.e.lockProgress, i.e.wpn.map((x) => x.slot.name)]);
  const n = duel(look, 'f15ex', 'ir', 350), g = n.e.wpn.findIndex((x) => x.slot.kind === 'gun'); n.hold(4.5, false); const had = n.e.wpn[g]?.ammo ?? 0, hp = n.o.hp; n.p.trig = 1; n.hold(2, false, () => { n.p.trig = 1; });
  ok(`${look} 机炮照常打中`, g >= 0 && n.e.wpn[g].ammo < had && (n.o.hp < hp || !n.o.alive), [g, had, n.e.wpn[g]?.ammo, hp, n.o.hp]);
}
{ const d = duel('f16c', 'f15ex', 'radar'); d.hold(5, false); ok('有雷达的飞机照常用雷达弹锁定', d.e.lockProgress === 1, d.e.lockProgress); }
console.log('地形和隐身（和电脑飞机走同一条路）');
{
  // 找一座山，两架飞机放在山两边；电脑飞机的锁定也只来自 updateLock 和 radar.sees
  const d = duel('f16c', 'f15ex', 'radar'), m = d.m, w = m.w, put = (x: Ent, px: number, y: number, z: number, back: boolean) => { const s = x.s; s.x = px; s.y = y; s.z = z; s.q.set(0, back ? 1 : 0, 0, back ? 0 : 1); s.vx = s.vy = 0; s.vz = back ? -200 : 200; s.speed = 200; };
  let spot: number[] | null = null; for (let x = -5000; x <= 5000 && !spot; x += 250) for (let z = -5000; z <= 3000 && !spot; z += 250) { const y = Math.max(w.heightAt(x, z), w.heightAt(x, z + 3000), 0) + 150; if (w.raycast(x, y + 2, z, x, y + 1, z + 3000, 20) >= 0 && w.raycast(x, y + 1502, z, x, y + 1501, z + 3000, 20) < 0) spot = [x, y, z]; }
  ok('找到一座挡得住的山', !!spot);
  if (spot) for (const [n, up, want] of [['隔着山', 0, false], ['同样位置升高到山顶以上', 1500, true]] as const) {
    let best = 0, sees = false; for (let i = 0; i < 240; i++) { put(d.e, spot[0], spot[1] + up, spot[2], false); put(d.o, spot[0], spot[1] + up, spot[2] + 3000, true); d.p.ws = d.slot(d.e, 'radar'); d.e.lockTarget = d.o.id; m.step(1 / 40); best = Math.max(best, d.e.lockProgress); sees ||= m.radar!.sees(d.e, d.o); }
    ok(`${n}${want ? '能' : '不能'}锁`, sees === want && (best === 1) === want, [sees, best]);
  }
  for (const [id, want] of [['f15ex', true], ['f22', false]] as const) { const k = duel('f16c', id, 'radar', 5000); let best = 0; k.hold(5, false, () => { best = Math.max(best, k.e.lockProgress); }); ok(`5 公里外的 ${id}${want ? '能' : '不能'}锁`, (best === 1) === want, best); }
}
console.log(`通过 ${pass}，没过 ${fail}`); process.exit(fail ? 1 : 0);
