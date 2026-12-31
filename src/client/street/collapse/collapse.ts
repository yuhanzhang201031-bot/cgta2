/**
 * Real-time building destruction: fractured lots, structural checks and rigid-body debris.
 *
 * Driven only by the game's existing impact events (shell 'imp' on a building, missile or bomb 'boom' in a lot);
 * it adds no weapon behaviour and sends nothing back to the match. On the first hit a lot is fractured
 * (fracture.ts), its static mesh is hidden and the pieces are drawn instanced in its place. Every hit runs the
 * structural checks (integrity.ts); what breaks free becomes rigid bodies (physics.ts): islands fall as one compound
 * body and shatter into their pieces when they hit hard, loose pieces fly from the blast. Bodies go to sleep and are
 * then frozen into static rubble; budgets cap pieces, bodies, rubble and active lots per quality level, and lots hit
 * far from the camera skip the simulation and drop straight to rubble.
 */
import * as T from 'three';
import type {Building} from '../../../shared/world';
import {RNG} from '../../../shared/noise';
import {DESTRUCTIBLE, fracture, type Piece} from './fracture';
import {Structure, type Outcome} from './integrity';
import {createPhysics, type BodyState, type BoxDef, type Handle, type Physics} from './physics';

export type Quality = 'low' | 'medium' | 'high';
export interface Budget {
  /** pieces per fractured lot */ pieces: number;
  /** simultaneous rigid bodies (compounds count once) */ bodies: number;
  /** frozen rubble pieces kept drawn */ rubble: number;
  /** lots that keep their static colliders and simulate debris */ activeLots: number;
  /** fixed physics step (s) and max sub-steps per frame */ step: number; substeps: number;
  /** a body is frozen after this long even if it never sleeps (s) */ life: number;
  /** lots hit beyond this distance from the camera skip the simulation (m) */ simRange: number;
  /** draw window openings in wall panels */ windows: boolean;
  /** small pieces (kg) below which over-budget debris becomes a cheap ballistic particle */ particleMass: number;
}
export const BUDGETS: Record<Quality, Budget> = {
  low: { pieces: 160, bodies: 60, rubble: 900, activeLots: 2, step: 1 / 30, substeps: 2, life: 6, simRange: 350, windows: false, particleMass: 2500 },
  medium: { pieces: 320, bodies: 140, rubble: 2200, activeLots: 4, step: 1 / 45, substeps: 2, life: 9, simRange: 650, windows: true, particleMass: 1500 },
  high: { pieces: 600, bodies: 260, rubble: 5000, activeLots: 6, step: 1 / 60, substeps: 3, life: 12, simRange: 1100, windows: true, particleMass: 800 },
};

export interface Hooks {
  /** hide the lot's baked static mesh (the fractured pieces replace it) */
  hide(b: Building): void;
  /** offline only: new collision height of the lot above b.y */
  footprint?(b: Building, h: number): void;
  /** a dust burst at a world point */
  dust?(b: Building, x: number, y: number, z: number, big: boolean): void;
  /** terrain height for clamping rubble that came to rest off the lot */
  heightAt(x: number, z: number): number;
}

interface Lot {
  b: Building; seed: number; s: Structure; lotM: T.Matrix4; lotQ: T.Quaternion;
  /** instance slot of every piece (-1 = not drawn), and its mesh (0 solid, 1 window) */
  slot: Int32Array; mesh: Uint8Array;
  statics: Map<number, Handle>; active: boolean; lastHit: number; started: boolean;
}
interface Debris { lot: Lot; pieces: number[]; offsets: T.Matrix4[]; h: Handle; age: number; still: number; prev: number }
interface Particle { lot: Lot; piece: number; p: T.Vector3; v: T.Vector3; q: T.Quaternion; w: T.Vector3; age: number }

const Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0);
/** joules of falling-debris kinetic energy per unit of blast energy (a tank HE shell is about 30 units) */
const IMPACT_J = 2.5e4;
const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _v = new T.Vector3(), _v2 = new T.Vector3(), _s = new T.Vector3();
const _st: BodyState = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleeping: false };

/** Unit wall panel with a recessed window opening, facing +z and -z; vertex colour: frame 1, glass dark. */
export function windowPanel(): T.BufferGeometry {
  const parts: T.BufferGeometry[] = [];
  const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shade: number) => {
    const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed();
    const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(shade);
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g);
  };
  const wx = .27, wy0 = -.16, wy1 = .3;
  bx(-.5, -wx, -.5, .5, -.5, .5, 1); bx(wx, .5, -.5, .5, -.5, .5, 1);
  bx(-wx, wx, -.5, wy0, -.5, .5, .97); bx(-wx, wx, wy1, .5, -.5, .5, 1);
  bx(-wx, wx, wy0, wy1, -.12, .12, .16); // glass and frame recessed into the reveal
  bx(-wx, wx, wy0 - .03, wy0, -.5, .56, .8); // sill
  return merge(parts);
}
function unitBox(): T.BufferGeometry {
  const g = new T.BoxGeometry(1, 1, 1).toNonIndexed(); g.deleteAttribute('uv');
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g;
}
function merge(parts: T.BufferGeometry[]) {
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array as Float32Array, o * 3); nor.set(p.attributes.normal.array as Float32Array, o * 3); col.set(p.attributes.color.array as Float32Array, o * 3); o += p.attributes.position.count; p.dispose(); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  return g;
}

export class BuildingCollapse {
  readonly group = new T.Group();
  readonly budget: Budget;
  private lots = new Map<Building, Lot>();
  private debris: Debris[] = [];
  private particles: Particle[] = [];
  private rubble: { lot: Lot; piece: number; at: number }[] = [];
  private secondary: { lot: Lot; x: number; y: number; z: number; energy: number; radius: number }[] = [];
  private phys?: Physics;
  private loading?: Promise<void>;
  private pending: (() => void)[] = [];
  private meshes: T.InstancedMesh[] = [];
  private free: number[][] = [[], []];
  private used = [0, 0];
  private dirty = [false, false];
  private acc = 0;
  private clock = 0;
  private cam = new T.Vector3();
  /** last frame's physics cost (ms) and counters, for the frame meter and the bench */
  stats = { ms: 0, bodies: 0, particles: 0, instances: 0, lots: 0, rubble: 0 };

  constructor(private hooks: Hooks, quality: Quality, private backend: 'rapier' | 'cannon' = 'cannon', budget?: Partial<Budget>) {
    this.budget = { ...BUDGETS[quality], ...budget };
    this.group.name = 'street/collapse';
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: .02 });
    const cap = Math.max(256, this.budget.pieces * this.budget.activeLots + this.budget.rubble);
    for (const g of [unitBox(), this.budget.windows ? windowPanel() : unitBox()]) {
      const m = new T.InstancedMesh(g, mat, cap);
      m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.setColorAt(0, new T.Color(1, 1, 1)); m.instanceColor!.setUsage(T.DynamicDrawUsage);
      this.meshes.push(m); this.group.add(m);
    }
    this.meshes[1].name = 'street/collapse-windows'; this.meshes[0].name = 'street/collapse-solid';
  }

  /** Physics is created on the first hit (the engine's chunk is downloaded then, not at load). */
  private ready(fn: () => void) {
    if (this.phys) { fn(); return; }
    this.pending.push(fn);
    this.loading ??= createPhysics(this.backend).then((p) => {
      this.phys = p; const q = this.pending; this.pending = [];
      for (const f of q) try { f(); } catch (e) { console.error('collapse: hit failed', e); }
    });
  }

  eligible(b: Building) { return DESTRUCTIBLE.has(b.type); }
  damaged(b: Building) { return this.lots.has(b); }

  /**
   * An impact at a world point inside or next to lot b. `energy` and `radius` come from the event: see
   * blastOf() in game.ts (shell size, naval calibre, missile/bomb size).
   */
  hit(b: Building, x: number, y: number, z: number, energy: number, radius: number) {
    if (!this.eligible(b) || !Number.isFinite(x + y + z)) return;
    this.ready(() => this.apply(b, x, y, z, energy, radius));
  }

  private lotOf(b: Building): Lot {
    let lot = this.lots.get(b);
    if (lot) return lot;
    const seed = Math.abs(Math.trunc(b.x * 1231 + b.z * 11)) + 1;
    const f = fracture(b, this.budget.pieces);
    const lotQ = new T.Quaternion().setFromAxisAngle(Y, b.rot);
    lot = { b, seed, s: new Structure(f), lotQ, lotM: new T.Matrix4().compose(new T.Vector3(b.x, b.y, b.z), lotQ, new T.Vector3(1, 1, 1)),
      slot: new Int32Array(f.pieces.length).fill(-1), mesh: new Uint8Array(f.pieces.length), statics: new Map(), active: false, lastHit: this.clock, started: false };
    this.lots.set(b, lot);
    return lot;
  }

  private apply(b: Building, x: number, y: number, z: number, energy: number, radius: number) {
    const lot = this.lotOf(b);
    if (!lot.started) {
      lot.started = true;
      this.hooks.hide(b);
      lot.s.pieces.forEach((p, i) => { if (p.kind !== 'plinth') this.draw(lot, i, this.pieceWorld(lot, i, _m)); });
    }
    lot.lastHit = this.clock;
    const near = Math.hypot(b.x - this.cam.x, b.z - this.cam.z) < this.budget.simRange;
    if (near) this.activate(lot);
    // blast centre in lot coordinates
    const dx = x - b.x, dz = z - b.z;
    const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
    const out = lot.s.apply({ x: lx, y: y - b.y, z: lz, radius, energy });
    this.release(lot, out, [lx, y - b.y, lz], energy, near);
    this.hooks.dust?.(b, x, y, z, out.islands.length > 0);
    this.hooks.footprint?.(b, Math.max(1.45, lot.s.top()));
  }

  /** Keep static colliders for the intact structure of the most recently hit lots only. */
  private activate(lot: Lot) {
    if (!lot.active) {
      lot.active = true;
      lot.s.pieces.forEach((p, i) => { if (lot.s.intact[i]) lot.statics.set(i, this.phys!.addStatic(this.boxWorld(lot, i))); });
      // ground under and around the lot
      const g = this.phys!.addStatic({ x: lot.b.x, y: lot.b.y - .5, z: lot.b.z, qx: 0, qy: 0, qz: 0, qw: 1, hx: lot.b.w / 2 + 35, hy: .5, hz: lot.b.d / 2 + 35 });
      lot.statics.set(-1, g);
    }
    const act = [...this.lots.values()].filter((l) => l.active).sort((a, b) => b.lastHit - a.lastHit);
    for (const old of act.slice(this.budget.activeLots)) {
      if (this.debris.some((d) => d.lot === old)) continue;
      for (const h of old.statics.values()) this.phys!.remove(h);
      old.statics.clear(); old.active = false;
    }
  }

  private release(lot: Lot, out: Outcome, c: [number, number, number], energy: number, simulate: boolean) {
    const rng = new RNG(lot.seed + lot.s.hits * 977);
    const drop = (i: number) => { const h = lot.statics.get(i); if (h !== undefined) { this.phys!.remove(h); lot.statics.delete(i); } };
    for (const i of out.dust) { drop(i); this.undraw(lot, i); }
    for (const i of out.broken) drop(i);
    for (const isl of out.islands) for (const i of isl) drop(i);
    if (!simulate) {
      // far from the camera: no simulation, the pieces settle straight onto the ground
      for (const i of [...out.broken, ...out.islands.flat()]) this.settleNow(lot, i, rng);
      return;
    }
    for (const i of out.broken) {
      const p = lot.s.pieces[i];
      const d = _v.set(p.c[0] - c[0], p.c[1] - c[1] + .3, p.c[2] - c[2]);
      const len = Math.max(.3, d.length()); d.multiplyScalar(1 / len);
      const speed = Math.min(22, 2.2 * Math.sqrt(energy * 4000 / Math.max(80, p.mass)) / Math.max(1, len * .6));
      d.applyQuaternion(lot.lotQ);
      this.spawn(lot, [i], [d.x * speed, d.y * speed + rng.range(0, 2), d.z * speed], [rng.range(-3, 3), rng.range(-3, 3), rng.range(-3, 3)], rng);
    }
    for (const isl of out.islands) {
      // big islands are split into chunks by storey and zone so each falls and breaks on its own
      const groups = new Map<number, number[]>();
      for (const i of isl) { const p = lot.s.pieces[i]; const k = Math.floor(p.storey / 2) * 1000 + p.zone; (groups.get(k) ?? groups.set(k, []).get(k)!).push(i); }
      for (const g of groups.values()) for (let k = 0; k < g.length; k += 28)
        this.spawn(lot, g.slice(k, k + 28), [rng.range(-.4, .4), 0, rng.range(-.4, .4)], [rng.range(-.25, .25), rng.range(-.1, .1), rng.range(-.25, .25)], rng);
    }
  }

  private spawn(lot: Lot, pieces: number[], v: [number, number, number], w: [number, number, number], rng: RNG) {
    if (this.phys!.bodies() >= this.budget.bodies) {
      // over the body budget: small pieces become ballistic particles, big ones settle straight away
      for (const i of pieces) {
        const p = lot.s.pieces[i];
        if (p.mass < this.budget.particleMass && this.particles.length < this.budget.bodies * 2) {
          const M = this.pieceWorld(lot, i, _m); const pos = new T.Vector3(), q = new T.Quaternion();
          M.decompose(pos, q, _s);
          this.particles.push({ lot, piece: i, p: pos, v: new T.Vector3(...v), q, w: new T.Vector3(rng.range(-4, 4), rng.range(-4, 4), rng.range(-4, 4)), age: 0 });
        } else this.settleNow(lot, i, rng);
      }
      return;
    }
    // body origin: the pieces' mean centre, in world coordinates
    const o = new T.Vector3(); for (const i of pieces) o.add(_v.set(...lot.s.pieces[i].c)); o.multiplyScalar(1 / pieces.length).applyMatrix4(lot.lotM);
    const boxes: BoxDef[] = [], offsets: T.Matrix4[] = []; let mass = 0;
    const inv = new T.Matrix4().makeTranslation(-o.x, -o.y, -o.z);
    for (const i of pieces) {
      const bw = this.boxWorld(lot, i);
      boxes.push({ ...bw, x: bw.x - o.x, y: bw.y - o.y, z: bw.z - o.z });
      offsets.push(_m2.copy(inv).multiply(this.pieceWorld(lot, i, _m)).clone());
      mass += lot.s.pieces[i].mass;
    }
    const h = this.phys!.addDynamic(o, boxes, mass, v, w);
    this.debris.push({ lot, pieces, offsets, h, age: 0, still: 0, prev: Math.hypot(...v) });
  }

  /** Lot -> world matrix of a piece's unit box (translation, rotation, scale to its full size). */
  private pieceWorld(lot: Lot, i: number, out: T.Matrix4) {
    const p = lot.s.pieces[i];
    _q.setFromAxisAngle(Y, p.yaw).multiply(_q2.setFromAxisAngle(X, p.pitch));
    out.compose(_v.set(...p.c), _q, _s.set(p.h[0] * 2, p.h[1] * 2, p.h[2] * 2));
    return out.premultiply(lot.lotM);
  }
  private boxWorld(lot: Lot, i: number): BoxDef {
    const p = lot.s.pieces[i];
    _q.setFromAxisAngle(Y, p.yaw).multiply(_q2.setFromAxisAngle(X, p.pitch)).premultiply(lot.lotQ);
    _v.set(...p.c).applyMatrix4(lot.lotM);
    // colliders are a little smaller than the drawn boxes so neighbours in a falling island do not fight
    return { x: _v.x, y: _v.y, z: _v.z, qx: _q.x, qy: _q.y, qz: _q.z, qw: _q.w, hx: Math.max(.05, p.h[0] - .02), hy: Math.max(.05, p.h[1] - .02), hz: Math.max(.05, p.h[2] - .02) };
  }

  // ------------------------------------------------------------------ instances
  private draw(lot: Lot, i: number, M: T.Matrix4) {
    const p = lot.s.pieces[i], k = p.kind === 'window' && this.budget.windows ? 1 : 0;
    let s = lot.slot[i];
    if (s < 0) {
      s = this.free[k].pop() ?? this.used[k]++;
      if (s >= this.meshes[k].instanceMatrix.count) { this.used[k]--; return; }
      lot.slot[i] = s; lot.mesh[i] = k;
      this.meshes[k].setColorAt(s, _c.setHex(p.kind === 'window' && !this.budget.windows ? shade(p.color, .82) : p.color));
    }
    this.meshes[k].setMatrixAt(s, M); this.dirty[k] = true;
  }
  private undraw(lot: Lot, i: number) {
    const s = lot.slot[i]; if (s < 0) return;
    const k = lot.mesh[i];
    this.meshes[k].setMatrixAt(s, _m.makeScale(0, 0, 0)); this.free[k].push(s); lot.slot[i] = -1; this.dirty[k] = true;
  }

  /** Place a piece flat on the ground near where it stood (used for far lots and over-budget debris). */
  private settleNow(lot: Lot, i: number, rng: RNG) {
    const p = lot.s.pieces[i];
    const M = this.pieceWorld(lot, i, _m), pos = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3();
    M.decompose(pos, q, sc);
    pos.x += rng.range(-1.5, 1.5) + (pos.x - lot.b.x) * .15; pos.z += rng.range(-1.5, 1.5) + (pos.z - lot.b.z) * .15;
    const thin = Math.min(sc.x, sc.y, sc.z);
    // lie on the largest face
    q.setFromEuler(new T.Euler(sc.y > sc.x && sc.y > sc.z ? Math.PI / 2 : rng.range(-.2, .2), rng.range(0, Math.PI * 2), rng.range(-.2, .2)));
    pos.y = Math.max(this.hooks.heightAt(pos.x, pos.z), lot.b.y) + thin * .5 + rng.range(0, Math.min(2.5, lot.b.h * .08));
    this.draw(lot, i, _m.compose(pos, q, sc)); this.toRubble(lot, i);
    void p;
  }
  private toRubble(lot: Lot, i: number) {
    // over the budget the smallest (then oldest) rubble is forgotten; that is done once per frame in trimRubble()
    // (sorting all of it for every piece that came to rest took milliseconds per frame once a town was levelled;
    // dropping the smallest once per frame leaves exactly the pieces that dropping one per push did)
    this.rubble.push({ lot, piece: i, at: this.clock });
  }
  private trimRubble() {
    if (this.rubble.length <= this.budget.rubble) return;
    this.rubble.sort((a, b) => (a.lot.s.pieces[a.piece].mass - b.lot.s.pieces[b.piece].mass) || (a.at - b.at));
    for (const r of this.rubble.splice(0, this.rubble.length - this.budget.rubble)) this.undraw(r.lot, r.piece);
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, cam: T.Vector3 | T.Camera) {
    const t0 = performance.now();
    this.cam.copy((cam as T.Camera).isCamera ? (cam as T.Camera).position : (cam as T.Vector3));
    this.clock += dt;
    const B = this.budget;
    if (this.phys && this.debris.length) {
      this.acc = Math.min(this.acc + dt, B.step * B.substeps);
      while (this.acc >= B.step) { this.phys.step(B.step); this.acc -= B.step; }
      for (let k = this.debris.length - 1; k >= 0; k--) {
        const d = this.debris[k]; d.age += dt;
        const s = this.phys.read(d.h, _st), speed = Math.hypot(s.vx, s.vy, s.vz);
        _m2.compose(_v.set(s.x, s.y, s.z), _q.set(s.qx, s.qy, s.qz, s.qw), _s.set(1, 1, 1));
        for (let j = 0; j < d.pieces.length; j++) this.draw(d.lot, d.pieces[j], _m.copy(_m2).multiply(d.offsets[j]));
        // a falling island that just hit something hard breaks into its pieces
        if (d.pieces.length > 1 && d.prev - speed > 3) { this.shatter(k, s); continue; }
        d.prev = speed;
        d.still = s.sleeping || speed < .15 ? d.still + dt : 0;
        if (d.still > .4 || d.age > B.life) this.freeze(k);
      }
    }
    // particles: gravity, ground, friction; then they rest as rubble
    for (let k = this.particles.length - 1; k >= 0; k--) {
      const p = this.particles[k]; p.age += dt;
      p.v.y -= 9.81 * dt; p.p.addScaledVector(p.v, dt);
      const g = Math.max(this.hooks.heightAt(p.p.x, p.p.z), p.lot.b.y) + .25;
      if (p.p.y < g) { p.p.y = g; p.v.multiplyScalar(.35); p.v.y = Math.abs(p.v.y) * .2; p.w.multiplyScalar(.5); }
      _q.setFromAxisAngle(_v2.copy(p.w).normalize(), p.w.length() * dt); p.q.premultiply(_q);
      const pc = p.lot.s.pieces[p.piece];
      this.draw(p.lot, p.piece, _m.compose(p.p, p.q, _s.set(pc.h[0] * 2, pc.h[1] * 2, pc.h[2] * 2)));
      if (p.age > 3 || (p.p.y <= g + 1e-3 && p.v.lengthSq() < .05)) { this.particles.splice(k, 1); this.toRubble(p.lot, p.piece); }
    }
    // debris impacts on the standing structure, at most a few per frame
    for (const h of this.secondary.splice(0, 3)) {
      const b = h.lot.b, dx = h.x - b.x, dz = h.z - b.z, lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) > b.w / 2 + 1 || Math.abs(lz) > b.d / 2 + 1 || !h.lot.active) continue;
      const out = h.lot.s.apply({ x: lx, y: h.y - b.y, z: lz, radius: h.radius, energy: h.energy });
      this.release(h.lot, out, [lx, h.y - b.y, lz], h.energy * .3, true);
      this.hooks.footprint?.(b, Math.max(1.45, h.lot.s.top()));
      if (out.islands.length) this.hooks.dust?.(b, h.x, h.y, h.z, true);
    }
    this.trimRubble();
    for (let k = 0; k < 2; k++) if (this.dirty[k]) {
      const m = this.meshes[k]; m.count = this.used[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.dirty[k] = false;
    }
    this.stats = { ms: performance.now() - t0, bodies: this.phys?.bodies() ?? 0, particles: this.particles.length, instances: this.used[0] + this.used[1] - this.free[0].length - this.free[1].length, lots: this.lots.size, rubble: this.rubble.length };
  }

  private shatter(k: number, s: BodyState) {
    const d = this.debris[k]; this.debris.splice(k, 1); this.phys!.remove(d.h);
    // the impact also loads whatever it landed on: a falling storey can bring down the storeys under it
    let mass = 0; for (const i of d.pieces) mass += d.lot.s.pieces[i].mass;
    const dv = d.prev - Math.hypot(s.vx, s.vy, s.vz), energy = .5 * mass * dv * dv / IMPACT_J;
    if (energy > 2) this.secondary.push({ lot: d.lot, x: s.x, y: s.y, z: s.z, energy, radius: Math.min(6, 1.2 + Math.cbrt(mass / 2400)) });
    const rng = new RNG(d.lot.seed + Math.round(this.clock * 1000));
    const w = new T.Vector3(s.wx, s.wy, s.wz), v0 = new T.Vector3(s.vx, s.vy, s.vz), o = new T.Vector3(s.x, s.y, s.z);
    _m2.compose(o, _q.set(s.qx, s.qy, s.qz, s.qw), _s.set(1, 1, 1));
    for (let j = 0; j < d.pieces.length; j++) {
      const i = d.pieces[j], M = _m.copy(_m2).multiply(d.offsets[j]), pos = new T.Vector3().setFromMatrixPosition(M);
      // keep the piece where it is now: rebuild the lot-relative pose from its current world matrix
      const r = pos.clone().sub(o), v = v0.clone().add(new T.Vector3().crossVectors(w, r));
      v.x += rng.range(-1.5, 1.5); v.z += rng.range(-1.5, 1.5); v.y = Math.abs(v.y) * .25 + rng.range(0, 1.2);
      this.spawnAt(d.lot, i, M, v, rng);
    }
  }
  /** a single loose piece starting from its current world matrix */
  private spawnAt(lot: Lot, i: number, M: T.Matrix4, v: T.Vector3, rng: RNG) {
    const p = lot.s.pieces[i], pos = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3();
    M.decompose(pos, q, sc);
    if (this.phys!.bodies() >= this.budget.bodies) {
      if (p.mass < this.budget.particleMass && this.particles.length < this.budget.bodies * 2)
        this.particles.push({ lot, piece: i, p: pos, v, q, w: new T.Vector3(rng.range(-3, 3), rng.range(-3, 3), rng.range(-3, 3)), age: 0 });
      else { this.draw(lot, i, M); this.toRubble(lot, i); }
      return;
    }
    const box: BoxDef = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, hx: Math.max(.05, p.h[0] - .02), hy: Math.max(.05, p.h[1] - .02), hz: Math.max(.05, p.h[2] - .02) };
    const h = this.phys!.addDynamic(pos, [{ ...box, qx: q.x, qy: q.y, qz: q.z, qw: q.w }], p.mass, [v.x, v.y, v.z], [rng.range(-2, 2), rng.range(-2, 2), rng.range(-2, 2)]);
    const off = new T.Matrix4().compose(new T.Vector3(), q, sc);
    this.debris.push({ lot, pieces: [i], offsets: [off], h, age: 0, still: 0, prev: v.length() });
  }

  private freeze(k: number) {
    const d = this.debris[k]; this.debris.splice(k, 1);
    const s = this.phys!.read(d.h, _st); this.phys!.remove(d.h);
    _m2.compose(_v.set(s.x, s.y, s.z), _q.set(s.qx, s.qy, s.qz, s.qw), _s.set(1, 1, 1));
    for (let j = 0; j < d.pieces.length; j++) {
      const M = _m.copy(_m2).multiply(d.offsets[j]);
      // rubble that came to rest off the lot follows the terrain (the collider there was flat)
      const e = M.elements, gy = this.hooks.heightAt(e[12], e[14]);
      if (gy > d.lot.b.y + .3 && e[13] < gy + .2) e[13] = gy + .2;
      this.draw(d.lot, d.pieces[j], M); this.toRubble(d.lot, d.pieces[j]);
    }
  }

  reset() {
    for (const d of this.debris) this.phys?.remove(d.h);
    for (const l of this.lots.values()) for (const h of l.statics.values()) this.phys?.remove(h);
    this.debris = []; this.particles = []; this.rubble = []; this.lots.clear();
    this.free = [[], []]; this.used = [0, 0];
    for (const m of this.meshes) { m.count = 0; m.instanceMatrix.needsUpdate = true; }
  }
  dispose() {
    this.reset(); this.phys?.dispose();
    for (const m of this.meshes) { m.geometry.dispose(); (m.material as T.Material).dispose(); m.dispose(); }
  }
}
const _c = new T.Color();
function shade(hex: number, k: number) { return (Math.round(((hex >> 16) & 255) * k) << 16) | (Math.round(((hex >> 8) & 255) * k) << 8) | Math.round((hex & 255) * k); }
