// radar-parity-check.ts 用的场面：跑一局真的空战，把雷达接上去，记下每一步的指纹。
// 同一份代码被打成两个包：服务器包走 Room，离线包走浏览器里用的 LocalTransport。
import { MatchRadar } from '../../src/shared/radar/matchRadar';
import type { RadarUnit } from '../../src/shared/radar/core';
import type { Room } from '../../src/shared/room';
import type { RoomOpts } from '../../src/shared/protocol';

export const OPTS: RoomOpts = { name: 'parity', map: 'alpine', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 10, bots: true, difficulty: 'hard', timeLimit: 900 };
export const SEED = 20261227;
export interface Report {
  steps: number; digests: string[]; me: string[]; kinds: Record<string, number>; inputs: string; peak: number; radarMs: number; stepMs: number;
  /** 每一步喂给雷达的数，和地形问答的结果，给别的浏览器引擎重放 */
  trace?: { u: (number | string)[][]; chaff: number[]; los: string }[];
}
/** 接上雷达。玩家在第 1 秒出生，之后按写好的动作飞；两边收到的消息落在同一步上。 */
export function attach(room: Room, pid: number, steps: number, wantTrace = false): Report {
  const m = room.match, step = m.step.bind(m), rep: Report = { steps: 0, digests: [], me: [], kinds: {}, inputs: '', peak: 0, radarMs: 0, stepMs: 0, trace: wantTrace ? [] : undefined };
  // 离线房间自己带着雷达；联机房间的开关还关着，这里替它打开，比的就是以后联机打开时的样子
  m.engines = true; // 发动机停车也接上，两边打的才是同一局
  const radar = (m.radar ??= new MatchRadar(m)), core = radar.core, tick = radar.step.bind(radar); let spent = 0;
  radar.step = () => { const a = performance.now(); tick(); spent = performance.now() - a; };
  if (wantTrace) {
    const run = core.step.bind(core), chaff = core.chaff.bind(core), blocked = core.env.blocked, ground = core.env.ground; let los = '', puffs: number[] = []; let g: number[] = [];
    core.chaff = (id) => { puffs.push(id); chaff(id); };
    core.env.blocked = (a, b) => { const v = blocked(a, b); los += v ? '1' : '0'; return v; };
    core.env.ground = (x, z) => { const v = ground(x, z); g.push(v); return v; };
    core.step = (us: readonly RadarUnit[]) => { los = ''; g = []; const u = us.map((v) => [v.id, v.team, v.alive ? 1 : 0, v.onGround ? 1 : 0, v.x, v.y, v.z, v.qx, v.qy, v.qz, v.qw, v.vx, v.vy, v.vz, v.stealth, v.rwr ? 1 : 0, v.want, JSON.stringify([v.radar, v.jammer, v.bay, v.stores, v.width, v.tilt])]); run(us); rep.trace!.push({ u, chaff: puffs, los: los + '|' + g.join() }); puffs = []; };
  }
  m.step = (dt: number) => {
    if (rep.steps >= steps) return;
    const t0 = performance.now();
    if (m.tick === 40) m.onMessage(pid, { t: 'spawn', vid: 'f15ex', loadout: 0, at: 'air' });
    const p = m.players.get(pid), e = p?.ent;
    if (e?.alive && m.tick % 2 === 0) {
      // 玩家：朝最近的敌机转过去并锁它
      let best = 1e9, at = e; for (const o of m.ents.values()) if (o.alive && o.team !== e.team && !o.s.onGround && o.kind === 'veh') { const d = (o.s.x - e.s.x) ** 2 + (o.s.y - e.s.y) ** 2 + (o.s.z - e.s.z) ** 2; if (d < best) { best = d; at = o; } }
      const dx = at.s.x - e.s.x, dy = at.s.y - e.s.y, dz = at.s.z - e.s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, v = 240, f = [dx / d, dy / d, dz / d];
      const q = [-f[1], f[0], 0, 1 + f[2]], n = Math.sqrt(q[0] ** 2 + q[1] ** 2 + q[3] ** 2) || 1; // 从 +z 转到目标方向
      m.onMessage(pid, { t: 'st', d: [e.s.x + f[0] * v / 20, Math.max(600, e.s.y + f[1] * v / 20), e.s.z + f[2] * v / 20, q[0] / n, q[1] / n, 0, q[3] / n, v, 0, 0, at.s.x, at.s.y, at.s.z, 0.9, 0, 0, 0, 0, f[0] * v, f[1] * v, f[2] * v], trig: 0, ws: 1, lock: at === e ? -1 : at.id });
      if (m.tick % 400 === 0) m.onMessage(pid, { t: 'act', a: 'flare' });
    }
    spent = 0; step(dt);
    rep.stepMs += performance.now() - t0; rep.radarMs += spent; rep.peak = Math.max(rep.peak, spent);
    rep.steps++; rep.digests.push(core.digest());
    for (const ev of core.events) rep.kinds[ev.k + (ev.why ? ':' + ev.why : '')] = (rep.kinds[ev.k + (ev.why ? ':' + ev.why : '')] ?? 0) + 1;
    if (m.tick % 2 === 0) rep.me.push(JSON.stringify(p?.ent ? radar.me(p.ent, p.ws) : null));
  };
  return rep;
}
