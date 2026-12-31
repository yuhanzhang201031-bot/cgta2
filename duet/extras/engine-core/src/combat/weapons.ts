// Weapons: arming, locking, firing every slot kind, shells in flight, impacts and blast (ported from V165
// match.ts with the same rules and numbers). Missiles in flight are in guidance.ts, ship air defence in
// airDefense.ts, lasers in laser.ts.
import { clamp, forwardOf, upOf, vnorm, vrot, vset, wrapAngle, type Vec3 } from '../core/math.ts';
import type { MissileSpec, ShellSpec, Slot, SlotOf } from '../content/schema.ts';
import type { Entity, WeaponRT, MountRT } from '../sim/entity.ts';
import type { Missile, Projectile, SimState } from '../sim/state.ts';
import { damageRaw, kill, noteDamage, p3, r2 } from '../sim/lifecycle.ts';
import { blastFactor, resolveImpact, segHitEnt, segPointDist2, type HitInfo } from './damage.ts';
import { barrelMuzzle, gunDir, mountCanFire, muzzlePos, turretWorld } from './aiming.ts';
import { SIM_DT, shellMaxRange, shellStep, shellSubsteps } from './ballistics.ts';
import { blastStructures } from '../world/structures.ts';
import { fireLaser } from './laser.ts';

/** seconds between rounds of a missile salvo */
export const RIPPLE = 0.28;
const _o: Vec3 = { x: 0, y: 0, z: 0 }, _d: Vec3 = { x: 0, y: 0, z: 0 }, _u: Vec3 = { x: 0, y: 0, z: 0 };
const _cand: Entity[] = [];

// ------------------------------------------------------------------ arming
/** Load the weapons of an entity's current slots (full: everything; otherwise top up). */
export function rearm(s: SimState, e: Entity, full: boolean) {
  const old = e.wpn;
  e.slots = s.content.weaponsFor(e.def, e.loadout, e.ad, e.custom);
  e.wpn = e.slots.map((slot, i): WeaponRT => {
    const o = old[i];
    let ammo = 0, ready = 0;
    if (slot.kind === 'gun' || slot.kind === 'cannon') ammo = slot.ammo;
    else if (slot.kind === 'missile') { ammo = slot.count; ready = slot.ready ?? slot.count; }
    else if (slot.kind === 'bomb') ammo = slot.count;
    else if (slot.kind === 'battery' || slot.kind === 'laser') ammo = 1e9;
    else if (slot.kind === 'torpedo') { ammo = slot.count; ready = Math.min(slot.ready, slot.count); }
    let mt: MountRT[] = [];
    if (slot.kind === 'ad') {
      const sys = s.content.pack.adSystems[slot.sys];
      const per = sys.type === 'gun' ? (sys.mag ?? 0) : sys.type === 'missile' ? (sys.cells ?? 0) : 0;
      ammo = sys.type === 'gun' ? per * (1 + (sys.reserve ?? 0)) * slot.mounts.length : sys.type === 'missile' ? per * slot.mounts.length : 1e9;
      mt = slot.mounts.map((m, k) => ({ yaw: o?.mt?.[k]?.yaw ?? m.facing, heat: 0, over: false, mag: per, reloadUntil: 0, power: 1, tgt: -1, nextShot: 0, dwell: 0, firing: false, tx: 0, ty: 0, tz: 0 }));
    }
    if (!full && o) ammo = Math.max(o.ammo, ammo);
    return { slot, ammo, ready: ready || ammo, nextFire: 0, reloadUntil: 0, acc: 0, shell: o?.shell ?? 0, mountNext: slot.kind === 'battery' ? slot.turrets.map(() => 0) : [], held: false, wasHeld: false, mt, blkT: 0 };
  });
  e.flares = e.def.flares ?? 0;
  e.smoke = e.def.smoke ?? 0;
  e.laser = e.slots.some((w) => w.kind === 'laser') ? { heat: 0, power: 1, overheated: false, firing: false, target: -1, tx: 0, ty: 0, tz: 0, onTarget: 0 } : null;
  e.aim.shellSel = e.wpn.map((w) => w.shell);
}

// ------------------------------------------------------------------ actions
export function entAction(s: SimState, e: Entity, a: string, v?: unknown) {
  if (a === 'flare' && e.flares > 0 && e.isAir) {
    e.flares -= 2;
    const decoyed: number[] = [];
    const r = s.rnd('cm');
    for (const m of s.miss) {
      if (m.target !== e.id || m.lost) continue;
      const g = m.spec.guidance;
      if (g === 'ir' && r.next() > m.spec.cmResist) { m.lost = true; m.decoyed = true; decoyed.push(m.id); }
      if (g === 'radar' || g === 'sam') {
        const v = e.body.v, vl = Math.hypot(v.x, v.y, v.z);
        const lx = e.body.p.x - m.x, ly = e.body.p.y - m.y, lz = e.body.p.z - m.z, ll = Math.hypot(lx, ly, lz) || 1;
        const radial = Math.abs((v.x * lx + v.y * ly + v.z * lz) / ll) / Math.max(1, vl);
        const notch = radial < 0.35 ? 1 : 0.3;
        if (r.next() > m.spec.cmResist + (1 - notch) * 0.4) { m.lost = true; m.decoyed = true; decoyed.push(m.id); }
      }
    }
    s.emit({ k: 'cm', e: e.id, what: 'flare', decoyed });
  } else if (a === 'smoke' && e.smoke > 0 && !e.isAir) {
    e.smoke--;
    const f = forwardOf(e.body.q, _d);
    const naval = e.isNaval, r = naval ? 120 : 22, dist = naval ? 0 : 18;
    const sm = { x: e.body.p.x + f.x * dist, y: e.body.p.y + r * 0.4, z: e.body.p.z + f.z * dist, r, until: s.t + (naval ? 45 : 25) };
    s.smokes.push(sm);
    e.smokeUntil = sm.until;
    s.emit({ k: 'smoke', e: e.id, p: p3(sm.x, sm.y, sm.z), r, d: sm.until - s.t });
  } else if (a === 'shell') {
    for (const w of e.wpn) if (w.slot.kind === 'cannon' || w.slot.kind === 'battery') w.shell = clamp(Number(v) | 0, 0, w.slot.shells.length - 1);
    e.aim.shellSel = e.wpn.map((w) => w.shell);
  } else if (a === 'adauto') e.adAuto = !!v;
  else if (a === 'adpri') e.adPri = clamp(Number(v) | 0, 0, 2);
}

// ------------------------------------------------------------------ locking
export function losBlocked(s: SimState, ax: number, ay: number, az: number, bx: number, by: number, bz: number, smoke = true): boolean {
  if (s.terrain.raycast(ax, ay, az, bx, by, bz, 18) >= 0) return true;
  if (smoke) for (const sm of s.smokes) if (segPointDist2(ax, ay, az, bx, by, bz, sm.x, sm.y, sm.z) < sm.r * sm.r * 0.7) return true;
  return false;
}

export function lockConditions(s: SimState, e: Entity, tgt: Entity, spec: MissileSpec): boolean {
  const g = spec.guidance, tc = tgt.def.cls;
  const tAir = tgt.isAir || tgt.kind === 'drone';
  if ((spec.targets === 'air') !== tAir && spec.targets !== 'any') { if (!(spec.targets === 'surface' && !tAir) && !(spec.targets === 'sea' && tgt.isNaval)) return false; }
  if (spec.targets === 'sea' && !tgt.isNaval) return false;
  const P = e.body.p, T = tgt.body.p;
  const dx = T.x - P.x, dy = T.y - P.y, dz = T.z - P.z, dist = Math.hypot(dx, dy, dz);
  let range = spec.range;
  if (g === 'radar' && e.def.radar) range = Math.min(range, e.def.radar * (1 - (tgt.def.stealth ?? 0)));
  if (dist > range) return false;
  // radar-guided weapons need the target in this side's picture (spotting rules); IR and optical need sight only
  if (s.rules.fogOfWar && (g === 'radar' || g === 'sam' || g === 'ashm') && s.t - tgt.seenT[e.team] > 1.5) return false;
  let ref: Vec3;
  if (e.isAir && (g === 'ir' || g === 'radar')) ref = forwardOf(e.body.q, _d);
  else ref = vnorm(_d, vset(_d, e.ctl.ax - P.x, e.ctl.ay - P.y, e.ctl.az - P.z));
  const ang = Math.acos(clamp((dx * ref.x + dy * ref.y + dz * ref.z) / Math.max(1, dist), -1, 1));
  let cone = spec.cone;
  if (g === 'ir') cone = 0.32;
  if (g === 'radar') cone = 1.0;
  if (ang > cone) return false;
  if (g === 'ir') {
    const tf = forwardOf(tgt.body.q, _u);
    const aspect = (tf.x * dx + tf.y * dy + tf.z * dz) / Math.max(1, dist);
    if (aspect < 0 && dist > range * 0.6 && !tgt.drive.ab) return false;
  }
  if (losBlocked(s, P.x, P.y + 2, P.z, T.x, T.y + 1, T.z)) return false;
  void tc;
  return true;
}

export function updateLock(s: SimState, e: Entity, dt: number) {
  const w = e.wpn[e.ws];
  const tgt = s.get(e.lock.target);
  const L = e.lock;
  if (!w || (w.slot.kind !== 'missile' && w.slot.kind !== 'bomb' && w.slot.kind !== 'laser') || !tgt || !tgt.alive || tgt.team === e.team) {
    L.progress = Math.max(0, L.progress - dt * 3); if (!tgt || !tgt.alive) L.progress = 0; return;
  }
  if (w.slot.kind === 'laser') { L.progress = 1; return; }
  const spec = w.slot.missile;
  if (lockConditions(s, e, tgt, spec)) {
    L.progress = Math.min(1, L.progress + dt / Math.max(0.05, spec.lockTime));
    if ((spec.guidance === 'radar' || spec.guidance === 'sam' || spec.guidance === 'ashm') && L.progress > 0.3) tgt.warn.rwr = Math.max(tgt.warn.rwr, 1.2);
    if (spec.guidance === 'lockon' && L.progress > 0.5) tgt.warn.laser = Math.max(tgt.warn.laser, 0.5);
  } else L.progress = Math.max(0, L.progress - dt * (spec.guidance === 'lockon' ? 2.5 : 1.5));
}

// ------------------------------------------------------------------ firing
/** Tell the firing player why a weapon did not fire (rate-limited per weapon). */
export function blocked(s: SimState, e: Entity, i: number, why: string) {
  const w = e.wpn[i];
  if (!w || s.t - w.blkT < 0.9) return;
  w.blkT = s.t;
  const p = s.players.get(e.owner);
  if (p && !p.bot) s.emit({ k: 'blocked', e: e.id, w: i, why });
}

export function fireSlot(s: SimState, e: Entity, i: number, held: boolean, edge: boolean, dt: number) {
  const w = e.wpn[i], slot = w.slot, b = e.body;
  if (w.reloadUntil && s.t >= w.reloadUntil) {
    w.reloadUntil = 0;
    if (slot.kind === 'missile') w.ready = Math.min(w.ammo, slot.ready ?? slot.count);
    if (slot.kind === 'torpedo') w.ready = Math.min(w.ammo, slot.ready);
  }
  if (w.rip && slot.kind === 'missile' && s.t >= w.rip.at) {
    const rt = w.rip.tgt >= 0 ? s.get(w.rip.tgt) : undefined;
    if (w.ready <= 0 || w.ammo <= 0 || w.reloadUntil || (e.mods.launcher ?? 1) <= 0 || (w.rip.tgt >= 0 && (!rt || !rt.alive))) w.rip = undefined;
    else {
      launchMissile(s, e, slot.missile, w.rip.tgt, false, slot);
      w.ammo--; w.ready--; w.rip.n--; w.rip.at = s.t + RIPPLE;
      if (w.ready <= 0 && w.ammo > 0 && slot.reload) w.reloadUntil = s.t + slot.reload;
      if (w.rip.n <= 0) w.rip = undefined;
    }
  }
  switch (slot.kind) {
    case 'gun': {
      if (slot.auto) return;
      if (!held || w.ammo <= 0 || (e.mods.gun !== undefined && e.mods.gun <= 0 && i === 0)) { w.acc = 0; return; }
      w.acc += slot.rof * dt;
      e.gunFiring |= 1 << Math.min(i, 1);
      e.muzzleT = 4;
      let n = 0;
      while (w.acc >= 1 && w.ammo > 0 && n < 6) {
        w.acc -= 1; w.ammo--; n++;
        let inherit: Vec3 | null = null;
        if (e.isAir) {
          const f = forwardOf(b.q, _d), up = upOf(b.q, _u), sz = e.def.size * 0.45;
          vset(_o, b.p.x + f.x * sz + up.x * 0.4, b.p.y + f.y * sz + up.y * 0.4, b.p.z + f.z * sz + up.z * 0.4);
          inherit = b.v;
        } else { muzzlePos(e, _o); gunDir(e, _d); inherit = b.v; }
        spawnProjectile(s, e, _o, _d, slot.shell, slot.spread, inherit, false, 1);
      }
      return;
    }
    case 'cannon': {
      if (!held || s.t < w.nextFire || w.ammo <= 0 || (e.mods.gun ?? 1) <= 0) return;
      const shell = slot.shells[w.shell] ?? slot.shells[0];
      muzzlePos(e, _o); gunDir(e, _d);
      spawnProjectile(s, e, _o, _d, shell, slot.spread, null, false, 1, true);
      w.ammo--;
      e.muzzleT = 4;
      w.nextFire = s.t + slot.reload * (e.crew < e.maxCrew ? 1.35 : 1);
      return;
    }
    case 'battery': {
      if (!held) return;
      const shell = slot.shells[w.shell] ?? slot.shells[0], c = e.ctl;
      if (Math.hypot(c.ax - b.p.x, c.az - b.p.z) > shellMaxRange(shell) * 0.98) { blocked(s, e, i, 'range'); return; }
      if (!slot.turrets.some((m) => Math.abs(wrapAngle(Math.atan2(c.ax - b.p.x, c.az - b.p.z) - b.yaw - m.facing)) <= m.arc + 0.05)) { blocked(s, e, i, 'arc'); return; }
      const r = s.rnd('reload');
      slot.turrets.forEach((m, mi) => {
        if (s.t < w.mountNext[mi] || !mountCanFire(e, i, mi)) return;
        if ((e.mods.turret ?? 1) <= 0 && mi === 0) return;
        for (let bb = 0; bb < m.barrels; bb++) {
          barrelMuzzle(e, i, mi, bb, _o, _d);
          spawnProjectile(s, e, _o, _d, shell, slot.spread, null, true, 1, true, i * 1000 + mi * 10 + bb);
        }
        e.muzzleT = 6;
        w.mountNext[mi] = s.t + slot.reload * (e.mods.turret !== undefined && e.mods.turret <= 0 ? 1.5 : 1) + r.range(0, 0.3);
      });
      return;
    }
    case 'missile':
    case 'bomb': {
      if (!edge) return;
      if (w.ammo <= 0) { blocked(s, e, i, 'ammo'); return; }
      if (slot.kind === 'missile' && (w.ready <= 0 || w.reloadUntil)) { blocked(s, e, i, 'reload'); return; }
      if (s.t < w.nextFire || (e.mods.launcher ?? 1) <= 0) return;
      const spec = slot.missile, g = spec.guidance;
      let target = -1;
      const tgt = s.get(e.lock.target);
      const needsLock = g === 'radar' || g === 'agm' || g === 'ashm' || g === 'sam' || g === 'lockon';
      if (tgt && tgt.alive && e.lock.progress >= 1) target = tgt.id;
      else if (g === 'ir' && tgt && tgt.alive && e.lock.progress >= 0.999) target = tgt.id;
      if (needsLock && target < 0) { blocked(s, e, i, 'nolock'); return; }
      if (target >= 0 && e.isNaval) {
        const tt = s.get(target)!;
        if (Math.hypot(tt.body.p.x - b.p.x, tt.body.p.y - b.p.y, tt.body.p.z - b.p.z) > spec.range) { blocked(s, e, i, 'range'); return; }
      }
      if (g === 'gbu' && tgt && tgt.alive && lockConditions(s, e, tgt, spec)) target = tgt.id;
      launchMissile(s, e, spec, target, slot.kind === 'bomb', slot.kind === 'missile' ? slot : undefined);
      w.ammo--; if (slot.kind === 'missile') w.ready--;
      w.nextFire = s.t + (slot.kind === 'bomb' ? 0.4 : e.isNaval ? 1.2 : 0.8);
      if (slot.kind === 'missile' && (slot.salvo ?? 1) > 1 && w.ready > 0) {
        w.rip = { n: slot.salvo! - 1, at: s.t + RIPPLE, tgt: target };
        w.nextFire += (slot.salvo! - 1) * RIPPLE;
      }
      if (slot.kind === 'missile' && w.ready <= 0 && w.ammo > 0 && slot.reload) w.reloadUntil = s.t + slot.reload;
      return;
    }
    case 'laser': {
      const L = e.laser!;
      if (!held || L.overheated || L.power < 0.03) return;
      fireLaser(s, e, slot, dt);
      return;
    }
    case 'torpedo': {
      if (!edge) return;
      if (w.ammo <= 0) { blocked(s, e, i, 'ammo'); return; }
      if (w.ready <= 0 || w.reloadUntil) { blocked(s, e, i, 'reload'); return; }
      if (s.t < w.nextFire) return;
      const c = e.ctl;
      const bearing = Math.atan2(c.ax - b.p.x, c.az - b.p.z);
      let tube = -1, best = 9;
      slot.tubes.forEach((tb, k) => { const rel = Math.abs(wrapAngle(bearing - b.yaw - tb.facing)); if (rel <= tb.arc && rel < best) { best = rel; tube = k; } });
      if (tube < 0) { blocked(s, e, i, 'arc'); return; }
      const tb = slot.tubes[tube];
      const o = vrot(_o, vset(_o, tb.x, tb.y, tb.z), b.q);
      o.x += b.p.x; o.z += b.p.z;
      const tg = s.get(e.lock.target);
      const target = tg && tg.alive && tg.team !== e.team && tg.isNaval ? tg.id : -1;
      const m: Missile = { id: s.nextId++, spec: slot.spec, shooter: e.id, team: e.team, x: o.x, y: -2.5, z: o.z, dx: Math.sin(bearing), dy: 0, dz: Math.cos(bearing), speed: slot.spec.speed * 0.6, target, age: 0, hp: 999, px: c.ax, py: 0, pz: c.az, lost: false, decoyed: false, phase: 0, tm: -1, run: 0 };
      s.miss.push(m);
      s.emit({ k: 'launch', m: m.id, e: e.id, spec: slot.spec.id, g: 'torp', target });
      w.ammo--; w.ready--;
      w.nextFire = s.t + 0.9;
      if (w.ready <= 0 && w.ammo > 0) w.reloadUntil = s.t + slot.reload;
      return;
    }
    case 'ad': return; // airDefense.ts reads `held` for manual control
  }
}

// ------------------------------------------------------------------ shells
export function spawnProjectile(s: SimState, e: Entity, o: Vec3, d: Vec3, shell: ShellSpec, spread: number, inherit: Vec3 | null, fromShip: boolean, mul = 1, evented = false, gun = -1) {
  const r = s.rnd('spread');
  const sx = (r.next() - 0.5) * 2 * spread, sy = (r.next() - 0.5) * 2 * spread, sz = (r.next() - 0.5) * spread;
  let dx = d.x + sx, dy = d.y + sy, dz = d.z + sz;
  const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= l; dy *= l; dz *= l;
  const pr: Projectile = {
    id: s.nextId++, shooter: e.id, team: e.team, x: o.x, y: o.y, z: o.z,
    vx: dx * shell.vel + (inherit?.x ?? 0), vy: dy * shell.vel + (inherit?.y ?? 0), vz: dz * shell.vel + (inherit?.z ?? 0),
    shell, life: fromShip ? 40 : 7, mul, fromShip,
  };
  s.proj.push(pr);
  if (evented) s.emit({ k: 'shot', e: e.id, p: p3(o.x, o.y, o.z), v: [r2(pr.vx), r2(pr.vy), r2(pr.vz)], sh: shell.id, ty: shell.type, ...(gun >= 0 ? { g: gun } : {}) });
}

const _sh = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
export function stepProjectiles(s: SimState, dt: number) {
  const keep: Projectile[] = [];
  for (const p of s.proj) {
    p.life -= dt;
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    const sub = dt === SIM_DT ? shellSubsteps(sp) : Math.max(1, Math.ceil((sp * dt) / 45));
    const h = dt / sub;
    let alive = p.life > 0;
    for (let k = 0; k < sub && alive; k++) {
      const v = Math.hypot(p.vx, p.vy, p.vz);
      _sh.x = p.x; _sh.y = p.y; _sh.z = p.z; _sh.vx = p.vx; _sh.vy = p.vy; _sh.vz = p.vz;
      shellStep(_sh, p.shell.drag, h);
      p.vx = _sh.vx; p.vy = _sh.vy; p.vz = _sh.vz;
      const nx = _sh.x, ny = _sh.y, nz = _sh.z;
      let best: Entity | null = null, bestHit: HitInfo | null = null;
      for (const e of s.grid.seg(p.x, p.z, nx, nz, 1, _cand)) {
        if (!e.alive || e.id === p.shooter || e.team === p.team) continue;
        const hit = segHitEnt(e, p.x, p.y, p.z, nx, ny, nz, e.isAir ? 0.8 : 0);
        if (hit && (!bestHit || hit.t < bestHit.t)) { best = e; bestHit = hit; }
      }
      const wt = s.terrain.raycast(p.x, p.y, p.z, nx, ny, nz, 8);
      const water = ny < 0 && s.terrain.heightAt(nx, nz) < 0;
      if (best && bestHit && (wt < 0 || bestHit.t <= wt)) {
        const t = bestHit.t;
        projectileHit(s, p, best, bestHit, p.x + (nx - p.x) * t, p.y + (ny - p.y) * t, p.z + (nz - p.z) * t, v);
        alive = false;
      } else if (wt >= 0) {
        const hx = p.x + (nx - p.x) * wt, hy = p.y + (ny - p.y) * wt, hz = p.z + (nz - p.z) * wt;
        const sid = s.terrain.structureAt(hx, hy + 0.5, hz);
        explodeAt(s, p, hx, hy, hz, sid >= 0 ? 'building' : 'ground', sid);
        alive = false;
      } else if (water) {
        const f = p.y / Math.max(1e-6, p.y - ny);
        explodeAt(s, p, p.x + (nx - p.x) * f, 0, p.z + (nz - p.z) * f, 'water', -1);
        alive = false;
      } else { p.x = nx; p.y = ny; p.z = nz; }
    }
    if (alive) keep.push(p);
  }
  s.proj = keep;
}

function projectileHit(s: SimState, p: Projectile, e: Entity, hit: HitInfo, ax: number, ay: number, az: number, v: number) {
  const sh = p.shell;
  const penMul = sh.type === 'APFSDS' || sh.type === 'APDS' || sh.type === 'AP' || sh.type === 'bullet' ? clamp(v / sh.vel, 0.4, 1) ** 1.3 : 1;
  if (s.t < e.protectUntil) { s.emit({ k: 'hit', tgt: e.id, by: p.shooter, p: p3(ax, ay, az), r: 'protected', dmg: 0, size: 0 }); return; }
  const r = s.rnd('dmg');
  const res = resolveImpact(e, hit, sh.pen * penMul, sh.dmg, sh.type, () => r.next(), p.mul);
  const big = sh.type === 'AP' || (sh.type === 'HE' && p.fromShip) ? 2 : sh.type === 'bullet' || sh.type === 'HEI' || sh.type === 'APDS' ? 0 : 1;
  const naval = e.isNaval ? { surface: (hit.part === 'superstructure' || hit.part === 'gunhouse' ? 'super' : hit.ny > 0.5 ? 'deck' : 'belt') as 'super' | 'deck' | 'belt', l: [r2(hit.lx), r2(hit.ly), r2(hit.lz)] as [number, number, number], sh: sh.id } : {};
  s.emit({ k: 'hit', tgt: e.id, by: p.shooter, p: p3(ax, ay, az), r: res.result, dmg: Math.round(res.dmg), mods: res.modules.length ? res.modules : undefined, part: hit.part, size: big, ty: sh.type, ...naval });
  noteDamage(s, e, p.shooter, res.dmg);
  if (sh.radius > 2 && (sh.type === 'HE' || sh.type === 'HESH' || sh.type === 'HEI')) splash(s, ax, ay, az, sh.radius, sh.dmg * 0.4, sh.pen * 0.4, p.shooter, p.team, e.id);
  if (res.ammoRack) kill(s, e, p.shooter, 'ammo detonation');
  else if (e.hp <= 0) kill(s, e, p.shooter, 'destroyed');
}

function explodeAt(s: SimState, p: Projectile, x: number, y: number, z: number, medium: 'ground' | 'water' | 'building', structure: number) {
  const sh = p.shell;
  const size = p.fromShip ? (sh.type === 'AP' || sh.type === 'HE' ? 2 : 1) : sh.type === 'bullet' || sh.type === 'HEI' || sh.type === 'APDS' ? 0 : 1;
  if (size > 0 || s.rnd('fx').next() < 0.15) s.emit({ k: 'impact', p: p3(x, y, z), size, medium, ...(p.fromShip ? { sh: sh.id } : {}) });
  if (sh.radius > 0.5) splash(s, x, y, z, sh.radius, sh.dmg * 0.6, sh.pen * 0.35, p.shooter, p.team, -1);
  if (medium !== 'water') {
    const l = Math.hypot(p.vx, p.vy, p.vz) || 1;
    if (structure >= 0 || sh.radius > 4) blastStructures(s, x, y, z, sh.radius, sh.dmg, sh.type, sh.pen, p.shooter, structure, p.vx / l, p.vy / l, p.vz / l);
  }
}

/** Blast damage around a point (V165 splash). */
export function splash(s: SimState, x: number, y: number, z: number, radius: number, dmg: number, pen: number, shooter: number, team: number, skip: number) {
  for (const e of s.grid.near(x, z, radius, _cand).slice()) {
    if (!e.alive || e.id === skip || e.team === team) continue;
    const d = Math.hypot(e.body.p.x - x, e.body.p.y - y, e.body.p.z - z) - e.def.size * 0.35;
    const f = blastFactor(Math.max(0, d), radius);
    if (f <= 0 || s.t < e.protectUntil) continue;
    let dealt = dmg * f;
    if (e.isGround || e.kind === 'site') {
      const top = e.def.armor?.top ?? 20;
      dealt = pen * (0.5 + f) > top ? dealt * 0.6 : dealt * 0.05;
      if (pen * f > top && s.rnd('dmg').next() < 0.3) e.mods.tracks = 0;
    } else if (e.isNaval) dealt *= 0.5;
    if (dealt < 0.5) continue;
    damageRaw(s, e, dealt, shooter, 'blast');
    s.emit({ k: 'hit', tgt: e.id, by: shooter, p: p3(e.body.p.x, e.body.p.y + 2, e.body.p.z), r: 'hit', dmg: Math.round(dealt), size: 0, blast: true });
  }
}

// ------------------------------------------------------------------ missiles: launch
export function launchMissile(s: SimState, e: Entity, spec: MissileSpec, target: number, drop: boolean, slot?: SlotOf<'missile'>) {
  const b = e.body;
  let speed: number;
  if (e.isAir) {
    const f = forwardOf(b.q, _d), up = upOf(b.q, _u);
    vset(_o, b.p.x - up.x * 1.4, b.p.y - up.y * 1.4, b.p.z - up.z * 1.4);
    speed = b.speed + (drop ? 0 : 15);
    void f;
  } else if (e.isNaval) {
    const at = slot?.at ?? [0, e.def.shape.H + 2, e.def.size * 0.25];
    vrot(_o, vset(_o, at[0], at[1] + 1.5, at[2]), b.q);
    _o.x += b.p.x; _o.y += b.p.y; _o.z += b.p.z;
    if (slot?.vls) vset(_d, 0, 1, 0);
    else {
      const tg = s.get(target);
      const br = tg ? Math.atan2(tg.body.p.x - _o.x, tg.body.p.z - _o.z) : b.yaw;
      vnorm(_d, vset(_d, Math.sin(br) * 0.85, 0.5, Math.cos(br) * 0.85));
    }
    speed = 60;
  } else {
    turretWorld(e, _o);
    gunDir(e, _d);
    const ry = b.yaw + e.aim.ty, side = s.rnd('spread').next() < 0.5 ? -1 : 1;
    _o.x += Math.cos(ry) * side * 1.1; _o.y += 0.6; _o.z += -Math.sin(ry) * side * 1.1;
    if (spec.guidance === 'lockon') _d.y += 0.25;
    vnorm(_d, _d);
    speed = 60;
  }
  if (e.isAir) forwardOf(b.q, _d);
  const tgt = s.get(target);
  const aids = s.content.penAids(spec);
  const m: Missile = { id: s.nextId++, spec, shooter: e.id, team: e.team, x: _o.x, y: _o.y, z: _o.z, dx: _d.x, dy: _d.y, dz: _d.z, speed, target, age: 0, hp: spec.size * 20 * (aids?.hard ?? 1), px: e.ctl.ax, py: e.ctl.ay, pz: e.ctl.az, lost: false, decoyed: false, phase: _d.y > 0.9 ? 1 : 0, tm: -1, run: 0 };
  if (spec.guidance === 'gbu') { const v = b.v; m.speed = Math.max(1, Math.hypot(v.x, v.y, v.z)); m.dx = v.x / m.speed; m.dy = v.y / m.speed; m.dz = v.z / m.speed; }
  s.miss.push(m);
  s.emit({ k: 'launch', m: m.id, e: e.id, spec: spec.id, g: spec.guidance, target });
  if (tgt && spec.guidance !== 'gbu' && spec.guidance !== 'saclos') tgt.warn.mws = Math.max(tgt.warn.mws, 2);
}

/** All slots of the entity: triggers, lock, firing; spawn protection ends when firing (V165 updateEntity part). */
export function updateWeapons(s: SimState, e: Entity, dt: number) {
  e.gunFiring = 0; e.autoTarget = null;
  const W = e.warn;
  W.rwr = Math.max(0, W.rwr - dt); W.mws = Math.max(0, W.mws - dt); W.laser = Math.max(0, W.laser - dt); W.torp = Math.max(0, W.torp - dt);
  e.muzzleT = Math.max(0, e.muzzleT - dt);
  updateLock(s, e, dt);
  const trig = s.phase === 'warmup' ? 0 : e.trig;
  for (let i = 0; i < e.wpn.length; i++) {
    const w = e.wpn[i], held = !!(trig & (1 << i));
    w.wasHeld = w.held; w.held = held;
    fireSlot(s, e, i, held, !w.wasHeld && held, dt);
  }
  if (trig) e.protectUntil = Math.min(e.protectUntil, s.t);
  if (e.laser && !e.laser.firing) {
    const ls = e.slots.find((w): w is SlotOf<'laser'> => w.kind === 'laser')!;
    e.laser.heat = Math.max(0, e.laser.heat - ls.coolRate * dt);
    e.laser.power = Math.min(1, e.laser.power + ls.recharge * dt);
    if (e.laser.overheated && e.laser.heat < 0.35) e.laser.overheated = false;
  }
  if (e.laser) e.laser.firing = false;
}
export type { Slot };
