// 空空导弹飞出去以后的事：中段照射、末段自导、红外弹自己找目标、超过过载散架、速度不够点不着火。
// match.ts 的 stepMissiles 把空空导弹整个交给 stepAam，别的导弹（舰空、反舰、反坦克、鱼雷）不走这里。
import { Vector3 } from 'three';
import type { Match } from './match';
import type { Ent, Missile } from './entity';
import { clamp } from './noise';
import { isAir } from './vehicles';
import { resolveImpact, segHitEnt } from './combat';
import { MACH, MEMORY_S, irSees, rcsNow, supports, tailOn } from './airRadar';
import { groundBehind, rcsFactor } from './radar';

/** 空空导弹自己的状态 */
export interface AamState {
  /** 0 没有目标、边飞边找；1 有人照射；2 照射断了；3 自己追踪；4 丢了 */
  gs: 0 | 1 | 2 | 3 | 4;
  /** 最后知道的目标位置、速度和时间 */
  x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number;
  /** 发动机点着了没有；累计的过载；飞了多远；下次找目标的时间；导引头连续看不见目标多久 */
  lit: boolean; stress: number; run: number; look: number; blind: number;
}
export const newAam = (m: Match, ms: Missile, lit: boolean): AamState => {
  const t = m.ents.get(ms.target), v = t?.vel(new Vector3());
  return { gs: ms.target < 0 ? 0 : ms.spec.guidance === 'ir' ? 3 : 1, x: t?.s.x ?? 0, y: t?.s.y ?? 0, z: t?.s.z ?? 0, vx: v?.x ?? 0, vy: v?.y ?? 0, vz: v?.z ?? 0, t: m.t, lit, stress: 0, run: 0, look: m.t + 0.35, blind: 0 };
};

const _v = new Vector3(), _w = new Vector3(), _c = new Vector3();
const airTarget = (o: Ent) => isAir(o.def.cls) || o.kind === 'drone';

/** 在导引头前方找一个敌机：先要原来的目标，否则要最近、最靠中间的。永远不会选友机。 */
function search(m: Match, ms: Missile, cone: number): Ent | null {
  const info = ms.spec.aam!;
  let best: Ent | null = null, score = Infinity;
  for (const o of m.ents.values()) {
    if (!o.alive || o.team === ms.team || !airTarget(o) || o.s.onGround) continue;
    const dx = o.s.x - ms.x, dy = o.s.y - ms.y, dz = o.s.z - ms.z, d = Math.hypot(dx, dy, dz) || 1;
    const c = (dx * ms.dx + dy * ms.dy + dz * ms.dz) / d;
    if (c < Math.cos(cone) || d > info.seeker) continue;
    if (info.kind === 'ir') { if (!irSees(m, info, info.seeker, ms.x, ms.y, ms.z, ms.dx, ms.dy, ms.dz, o, cone)) continue; }
    else if (d > info.seeker * Math.max(0.5, rcsFactor(rcsNow(o))) || m.w.raycast(ms.x, ms.y, ms.z, o.s.x, o.s.y + 1, o.s.z, Math.max(18, d / 250)) >= 0) continue;
    const k = o.id === ms.target ? -1 : d * (1 + 3 * Math.acos(clamp(c, -1, 1)));
    if (k < score) { score = k; best = o; }
  }
  return best;
}
/** 主动导引头也分不清贴着地面横飞的目标 */
function notched(m: Match, ms: Missile, o: Ent): boolean {
  const dx = o.s.x - ms.x, dy = o.s.y - ms.y, dz = o.s.z - ms.z, d = Math.hypot(dx, dy, dz) || 1;
  if (d < 900 || dy >= 0 || !groundBehind(dy / d, o.s.y - Math.max(0, m.w.heightAt(o.s.x, o.s.z)), m.w.half)) return false;
  const v = o.vel(_w);
  return Math.abs(v.x * dx + v.y * dy + v.z * dz) / d < 45;
}

/** 决定现在往哪飞。返回 null 就是直着飞。 */
function guide(m: Match, ms: Missile, dt: number): Vector3 | null {
  const a = ms.aa!, info = ms.spec.aam!, shooter = m.ents.get(ms.shooter);
  if (ms.lost) { a.gs = 4; return null; }
  let t = m.ents.get(ms.target);
  if (t && !t.alive) { t = undefined; ms.target = -1; a.gs = 0; }
  const ang = (o: Ent) => { const dx = o.s.x - ms.x, dy = o.s.y - ms.y, dz = o.s.z - ms.z; return Math.acos(clamp((dx * ms.dx + dy * ms.dy + dz * ms.dz) / (Math.hypot(dx, dy, dz) || 1), -1, 1)); };
  const direct = (o: Ent) => { const v = o.vel(_w); a.x = o.s.x; a.y = o.s.y; a.z = o.s.z; a.vx = v.x; a.vy = v.y; a.vz = v.z; a.t = m.t; };
  const looking = m.t >= a.look && ms.age > 0.35;
  if (looking) a.look = m.t + 0.15;
  const cone = info.year < 1970 ? 0.3 : info.year < 1990 ? 0.45 : 0.7;

  if (info.kind === 'ir') {
    if (!t) { a.gs = 0; if (looking) { const o = search(m, ms, cone); if (o) { ms.target = o.id; t = o; } } }
    if (t) {
      a.gs = 3;
      if (info.rear) {
        // 老红外弹只认尾喷口：目标转过来对着它，一会儿就丢
        const dx = t.s.x - ms.x, dy = t.s.y - ms.y, dz = t.s.z - ms.z, d = Math.hypot(dx, dy, dz) || 1;
        a.blind = tailOn(t, dx / d, dy / d, dz / d) < -0.15 && !t.s.ab ? a.blind + dt : 0;
        if (a.blind > 0.6) { ms.lost = true; a.gs = 4; return null; }
      }
      if (ms.age > 0.8 && ang(t) > (info.year < 1970 ? 0.7 : info.year < 1990 ? 1 : 1.4)) { ms.lost = true; a.gs = 4; return null; }
      direct(t);
    }
  } else if (info.kind === 'arh') {
    if (a.gs === 3 && t) {
      if (ang(t) > 1.2) a.blind += dt * 2; else if (notched(m, ms, t)) a.blind += dt; else a.blind = Math.max(0, a.blind - dt);
      if (a.blind > 1) { a.gs = 2; a.blind = 0; } else direct(t);
    } else {
      // 中段：发射机的雷达还跟踪着，就一直更新目标位置
      const s = shooter?.sense;
      if (!t && s && s.lock >= 1 && ms.age < 6) { const o = m.ents.get(s.lockId); if (o?.alive && o.team !== ms.team && ang(o) < 1) { ms.target = o.id; t = o; } }
      if (t && supports(m, shooter, t.id, false)) { a.gs = 1; direct(t); } else a.gs = t ? 2 : 0;
      // 到了自导距离就自己找，先认原来的目标
      if (looking) {
        const near = !t || Math.hypot(a.x + a.vx * (m.t - a.t) - ms.x, a.y + a.vy * (m.t - a.t) - ms.y, a.z + a.vz * (m.t - a.t) - ms.z) < info.seeker;
        const o = near ? search(m, ms, t ? 0.9 : 0.6) : null;
        if (o) { ms.target = o.id; t = o; a.gs = 3; a.blind = 0; direct(o); }
      }
    }
  } else {
    // 半主动和驾束：发射机一直照着才能追
    const s = shooter?.alive ? shooter.sense : undefined;
    if (!t && s && s.lock >= 1) { const o = m.ents.get(s.lockId); if (o?.alive && o.team !== ms.team && ang(o) < 0.8) { ms.target = o.id; t = o; a.t = m.t; } }
    if (!t) { a.gs = 0; return null; }
    const c = s?.contacts.get(t.id);
    let lit = supports(m, shooter, t.id, true) && ang(t) < 1.3;
    if (lit && info.kind === 'beam') lit = Math.hypot(c!.az, c!.el) < 20;
    if (lit) { a.gs = 1; direct(t); }
    else { a.gs = 2; if (m.t - a.t > MEMORY_S) { ms.lost = true; a.gs = 4; } return null; }
  }
  if (!t && a.gs === 0) return null;
  // 提前量：目标按现在的速度飞，导弹到那里要多久
  const el = m.t - a.t, px = a.x + a.vx * el, py = a.y + a.vy * el, pz = a.z + a.vz * el;
  const d = Math.hypot(px - ms.x, py - ms.y, pz - ms.z);
  const tgo = clamp(d / Math.max(100, Math.max(ms.speed, ms.age < ms.spec.motor ? ms.spec.speed * 0.8 : 0)), 0, m.w.half > 20000 ? 25 : 6);
  return _v.set(px + a.vx * tgo, Math.max(py + a.vy * tgo, m.w.heightAt(px, pz) + 5), pz + a.vz * tgo);
}

/** 推进一枚空空导弹。返回 false 表示它没了。 */
export function stepAam(m: Match, ms: Missile, dt: number): boolean {
  const sp = ms.spec, info = sp.aam!, a = ms.aa ?? (ms.aa = newAam(m, ms, true));
  const gone = () => { m.event({ k: 'boom', p: [r2(ms.x), r2(ms.y), r2(ms.z)], s: 0, air: 1, mid: ms.id }); return false; };
  ms.age += dt;
  if (ms.hp <= 0) return gone();
  // 速度：发动机烧着就加速，烧完靠惯性滑；没点着的直接往下掉
  if (a.lit && ms.age < sp.motor) { if (ms.speed < sp.speed) ms.speed = Math.min(sp.speed, ms.speed + sp.speed * 1.4 * dt); }
  else ms.speed = Math.max(0, ms.speed - (ms.speed * (a.lit ? info.drag : 0.12) + ms.dy * 9.81) * dt);
  const g = a.lit ? guide(m, ms, dt) : null;
  if (!a.lit) { a.gs = 4; ms.dy -= (9.81 * dt) / Math.max(60, ms.speed); const l = Math.hypot(ms.dx, ms.dy, ms.dz); ms.dx /= l; ms.dy /= l; ms.dz /= l; }
  if (g) {
    const want = _c.set(g.x - ms.x, g.y - ms.y, g.z - ms.z).normalize();
    const cur = _w.set(ms.dx, ms.dy, ms.dz), ang = Math.acos(clamp(cur.dot(want), -1, 1));
    const cap = sp.turn * clamp(ms.speed / Math.max(200, sp.speed * 0.6), 0.25, 1.2);
    if (ang > 1e-4) { cur.lerp(want, Math.min(1, (cap * dt) / ang)).normalize(); ms.dx = cur.x; ms.dy = cur.y; ms.dz = cur.z; }
    // 过载：要转的比能转的多太多、速度又快，弹体受不了就散架。老弹没有限制器，散得快
    const over = ang / 0.2 / cap;
    if (ang > 0.12 && over > 1.5 && ms.speed > sp.speed * 0.6 && ms.age > 0.6) a.stress += dt * info.brittle * 1.3 * Math.min(1, (over - 1) * 0.3);
    else a.stress = Math.max(0, a.stress - dt * 0.8);
    if (a.stress > 1) { m.event({ k: 'brk', id: ms.id, s: ms.shooter }); return gone(); }
  }
  const nx = ms.x + ms.dx * ms.speed * dt, ny = ms.y + ms.dy * ms.speed * dt, nz = ms.z + ms.dz * ms.speed * dt;
  a.run += ms.speed * dt;
  // 近炸引信要飞过最近发射距离才解除保险，之前只有直接撞上才算
  const prox = a.lit && a.run > info.min ? sp.radius * 0.7 : 0.5;
  for (const e of m.ents.values()) {
    if (!e.alive || e.team === ms.team || !airTarget(e)) continue;
    const hit = segHitEnt(e, ms.x, ms.y, ms.z, nx, ny, nz, prox);
    if (!hit) continue;
    const at = new Vector3(ms.x + (nx - ms.x) * hit.t, ms.y + (ny - ms.y) * hit.t, ms.z + (nz - ms.z) * hit.t), p = [r2(at.x), r2(at.y), r2(at.z)];
    if (m.t >= e.protectUntil) {
      const res = resolveImpact(e, hit, sp.pen, sp.dmg, 'missile', m.rnd);
      m.noteDamage(e, ms.shooter, res.dmg);
      m.event({ k: 'hit', p, r: res.result, s: 1, tgt: e.id, by: ms.shooter, m: res.modules, d: Math.round(res.dmg) });
      if (res.ammoRack || e.hp <= 0) m.kill(e, ms.shooter, sp.name);
    }
    m.event({ k: 'boom', p, s: 1, air: 1, mid: ms.id });
    m.splash(at.x, at.y, at.z, sp.radius, sp.dmg * 0.35, sp.pen * 0.1, ms.shooter, ms.team, e.id);
    return false;
  }
  const gh = m.w.heightAt(nx, nz);
  if (ny < Math.max(gh, 0) || m.w.pointInBuilding(nx, ny, nz)) {
    m.event({ k: 'boom', p: [r2(nx), r2(Math.max(ny, gh, 0)), r2(nz)], s: 1, w: gh < 0 && ny <= 0.5 ? 1 : 0, mid: ms.id });
    m.splash(nx, Math.max(ny, gh), nz, sp.radius, sp.dmg * 0.7, sp.pen * 0.2, ms.shooter, ms.team, -1);
    return false;
  }
  if (ms.age > sp.life || (ms.speed < 90 && ms.age > sp.motor)) { ms.x = nx; ms.y = ny; ms.z = nz; return gone(); }
  ms.upd = m.tick; ms.ox = ms.x; ms.oy = ms.y; ms.oz = ms.z;
  ms.x = nx; ms.y = ny; ms.z = nz;
  // 来袭告警：红外弹和正在被照射的半主动弹一直响；主动弹开了自己的雷达才响
  const t = a.gs === 4 ? undefined : m.ents.get(ms.target);
  ms.warn = !!t && a.gs !== 0 && (info.kind !== 'arh' || a.gs === 3);
  if (t && ms.warn) t.mws = Math.max(t.mws, 0.4);
  return true;
}
const r2 = (v: number) => Math.round(v * 100) / 100;
