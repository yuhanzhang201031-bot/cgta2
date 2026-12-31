/**
 * Structural state of one fractured building: piece damage, bonds, support and load paths.
 *
 * What decides what falls:
 *  1. Blast damage. Each piece within the blast radius takes energy * (1 - d/R)^2 (d = distance from the blast
 *     centre to the piece's box); a piece whose accumulated damage reaches its strength breaks free, at twice its
 *     strength it is pulverised. Bonds inside the radius are weakened too, so a hit can crack a wall without
 *     knocking it out.
 *  2. Support. A piece is supported when a chain of intact bonds reaches the plinth. A piece that has lost every
 *     piece under it may still hang from at least two supported side neighbours (a lintel over a hole), otherwise
 *     it drops.
 *  3. Load. For every storey and plan zone the mass standing above is compared with what the bearing walls and
 *     columns left in that zone (plus a share of the neighbouring zones) can carry. An overloaded zone fails: its
 *     bearing members break and everything above it in that zone shears off the rest of the building.
 * Unsupported pieces come out as islands (groups still bonded to each other), which the physics layer drops as
 * one rigid body until they hit something.
 */
import type {Bond, Fracture, Piece} from './fracture';
import {pieceBounds} from './fracture';

export interface Blast { x: number; y: number; z: number; radius: number; energy: number }
export interface Outcome {
  /** pieces knocked out by the blast itself, with the impulse direction scale */
  broken: number[];
  /** pieces turned to dust (no rigid debris) */
  dust: number[];
  /** groups of still-bonded pieces that lost their support */
  islands: number[][];
  /** storey/zone failures, for the log and the demo */
  failures: { storey: number; zone: number; load: number; capacity: number }[];
}

const G = 9.81;
/** allowable stress for bearing members, scaled so an undamaged building has a safety factor of about 3.5 */
const SIGMA = 1.25e6;
/** design safety factor of the weakest storey/zone of an undamaged building */
const SAFETY = 2.0;
/** shear a slab bond can transfer per m^2 of contact before a hanging part tears away */
const TAU = 6e4;

export class Structure {
  readonly intact: Uint8Array;
  readonly damage: Float32Array;
  readonly bondHealth: Float32Array;
  readonly bounds: [number, number, number, number, number, number][];
  private adj: { other: number; bond: number }[][];
  hits = 0;
  /** capacity scale set from the intact building so its weakest storey/zone has the design safety factor */
  private k = 1;
  /** storey/zone cells whose own members are gone but whose upper part still hangs from its neighbours */
  private carried = new Set<number>();
  /** cells that carried no load path of their own even when intact (they always lean on neighbours) */
  private leaning = new Set<number>();
  constructor(readonly f: Fracture) {
    const n = f.pieces.length;
    this.intact = new Uint8Array(n).fill(1);
    this.damage = new Float32Array(n);
    this.bondHealth = new Float32Array(f.bonds.length).fill(1);
    this.bounds = f.pieces.map(pieceBounds);
    this.adj = f.pieces.map(() => []);
    f.bonds.forEach((b, i) => { this.adj[b.a].push({ other: b.b, bond: i }); this.adj[b.b].push({ other: b.a, bond: i }); });
    // calibration: the intact building stands with a safety factor of SAFETY in its weakest cell
    const { cap, load } = this.tally(), Z = f.nx * f.nz;
    let worst = 0;
    for (let c = 0; c < cap.length; c++) {
      const C = cap[c] + this.share(cap, load, c, Z);
      if (C <= 0) { if (load[c] > 0) this.leaning.add(c); continue; }
      worst = Math.max(worst, load[c] / C);
    }
    this.k = worst > 0 ? SAFETY * worst : 1;
  }
  get pieces(): Piece[] { return this.f.pieces; }
  get bonds(): Bond[] { return this.f.bonds; }
  intactCount() { let k = 0; for (const v of this.intact) k += v; return k; }

  /** distance from a point to a piece's box (lot coordinates) */
  dist(i: number, x: number, y: number, z: number) {
    const b = this.bounds[i];
    const dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z, 0, z - b[5]);
    return Math.hypot(dx, dy, dz);
  }

  /** Top of the intact, supported structure (lot y), used to keep the collision footprint honest. */
  top() {
    let t = 0;
    for (let i = 0; i < this.intact.length; i++) if (this.intact[i] && this.pieces[i].kind !== 'plinth') t = Math.max(t, this.bounds[i][4]);
    return t;
  }

  apply(blast: Blast): Outcome {
    this.hits++;
    const out: Outcome = { broken: [], dust: [], islands: [], failures: [] };
    const { x, y, z, radius: R, energy: E } = blast;
    for (let i = 0; i < this.pieces.length; i++) {
      if (!this.intact[i]) continue;
      const p = this.pieces[i];
      if (p.kind === 'plinth') continue;
      const d = this.dist(i, x, y, z);
      if (d >= R) continue;
      const k = 1 - d / R, dmg = E * k * k * (d < .05 ? 1.5 : 1);
      this.damage[i] += dmg;
      if (this.damage[i] >= p.strength) {
        this.intact[i] = 0;
        (this.damage[i] >= 2 * p.strength && p.mass < 6000 ? out.dust : out.broken).push(i);
      }
    }
    // bonds crack inside the radius even when neither piece broke
    this.bonds.forEach((b, i) => {
      if (this.bondHealth[i] <= 0) return;
      const pa = this.pieces[b.a].c, pb = this.pieces[b.b].c;
      const d = Math.hypot((pa[0] + pb[0]) / 2 - x, (pa[1] + pb[1]) / 2 - y, (pa[2] + pb[2]) / 2 - z);
      if (d < R * .8) this.bondHealth[i] -= E * (1 - d / (R * .8)) / Math.max(.4, b.area * 1.5);
    });
    this.settle(out);
    return out;
  }

  private bondOk(i: number) { const b = this.bonds[i]; return this.bondHealth[i] > 0 && this.intact[b.a] && this.intact[b.b]; }

  /** Iterate support, lintel and load checks until nothing more fails. */
  private settle(out: Outcome) {
    for (let pass = 0; pass < 12; pass++) {
      let changed = false;
      // zone load check (storey by storey, from the bottom)
      changed = this.loadCheck(out) || changed;
      // lintels: a piece with nothing intact under it needs two supported side neighbours
      for (let i = 0; i < this.pieces.length; i++) {
        if (!this.intact[i] || this.pieces[i].kind === 'plinth') continue;
        let below = 0, side = 0;
        const bi = this.bounds[i];
        for (const { other, bond } of this.adj[i]) {
          if (!this.bondOk(bond)) continue;
          const bo = this.bounds[other];
          if (bo[4] <= bi[1] + .08) below++;
          else if (bo[1] < bi[4] - .08 && bo[4] > bi[1] + .08) side++;
        }
        const p = this.pieces[i];
        // slabs and roofs rest on what is under them; with nothing under them they need two side bonds;
        // walls need something under them or two sides; columns need something under them
        const need = p.kind === 'column' ? (below ? 0 : 99) : below ? 0 : 2;
        if (side < need) { this.cut(i); changed = true; }
      }
      if (!changed) break;
    }
    // connectivity: whatever no longer reaches the plinth falls, grouped by remaining bonds
    const n = this.pieces.length, seen = new Uint8Array(n), q: number[] = [];
    for (let i = 0; i < n; i++) if (this.pieces[i].kind === 'plinth') { seen[i] = 1; q.push(i); }
    while (q.length) {
      const i = q.pop()!;
      for (const { other, bond } of this.adj[i]) if (!seen[other] && this.intact[other] && this.bondOk(bond)) { seen[other] = 1; q.push(other); }
    }
    for (let i = 0; i < n; i++) {
      if (seen[i] || !this.intact[i]) continue;
      const island: number[] = [];
      const st = [i]; seen[i] = 1;
      while (st.length) {
        const k = st.pop()!; island.push(k); this.intact[k] = 0;
        for (const { other, bond } of this.adj[k]) if (!seen[other] && this.intact[other] && this.bondHealth[bond] > 0) { seen[other] = 1; st.push(other); }
      }
      out.islands.push(island);
    }
  }

  /** Detach a piece from its neighbours without destroying it (it will join an island or fall alone). */
  private cut(i: number) { for (const { bond } of this.adj[i]) this.bondHealth[bond] = 0; }

  /** capacity and load per storey/zone cell (index storey * zones + zone) */
  private tally() {
    const { storeys, nx, nz } = this.f, Z = nx * nz;
    const cap = new Float64Array(storeys * Z), load = new Float64Array(storeys * Z);
    for (let i = 0; i < this.pieces.length; i++) {
      if (!this.intact[i]) continue;
      const p = this.pieces[i];
      if (p.storey < 0) continue;
      if (p.bearing) {
        // damaged members carry less
        const health = Math.max(0, 1 - this.damage[i] / p.strength);
        cap[p.storey * Z + p.zone] += p.area * SIGMA * this.k * (.25 + .75 * health);
      }
      // a piece loads its own storey's members and every storey below, in its zone
      for (let s = 0; s <= Math.min(p.storey, storeys - 1); s++) load[s * Z + p.zone] += p.mass * G;
    }
    // cells hanging from their neighbours pass their load sideways
    for (const c of [...this.carried, ...this.leaning]) {
      const nb = this.neighbours(c, Z);
      for (const j of nb) load[j] += load[c] / Math.max(1, nb.length);
    }
    return { cap, load };
  }
  private neighbours(c: number, Z: number) {
    const { nx, nz } = this.f, s = Math.floor(c / Z), zi = c % Z, ix = zi % nx, iz = Math.floor(zi / nx), r: number[] = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + dx, jz = iz + dz;
      if (jx >= 0 && jz >= 0 && jx < nx && jz < nz) r.push(s * Z + jx + jz * nx);
    }
    return r;
  }
  private share(cap: Float64Array, load: Float64Array, c: number, Z: number) {
    let share = 0;
    for (const j of this.neighbours(c, Z)) { const spare = cap[j] - load[j]; if (spare > 0) share += spare * .15; }
    return share;
  }

  private loadCheck(out: Outcome) {
    const { storeys, nx, nz } = this.f, Z = nx * nz;
    const { cap, load } = this.tally();
    for (let s = 0; s < storeys; s++) for (let zi = 0; zi < Z; zi++) {
      const c = s * Z + zi, L = load[c];
      if (L <= 0 || this.carried.has(c) || this.leaning.has(c)) continue;
      const C = cap[c] + this.share(cap, load, c, Z);
      if (L <= C) continue;
      out.failures.push({ storey: s, zone: zi, load: L, capacity: C });
      // the cell's bearing members give way
      for (let i = 0; i < this.pieces.length; i++) {
        const p = this.pieces[i];
        if (!this.intact[i] || p.storey !== s || p.zone !== zi || !p.bearing) continue;
        this.intact[i] = 0; out.broken.push(i);
      }
      // everything above in this zone shears off its neighbours unless the bonds can hold it hanging
      let hang = 0, shear = 0;
      const above: number[] = [];
      for (let i = 0; i < this.pieces.length; i++) {
        const p = this.pieces[i];
        if (this.intact[i] && p.zone === zi && p.storey >= s) { hang += p.mass * G; above.push(i); }
      }
      const inZone = new Set(above);
      for (const i of above) for (const { other, bond } of this.adj[i]) if (!inZone.has(other) && this.bondOk(bond)) shear += this.bonds[bond].area * TAU * this.bondHealth[bond];
      if (hang > shear) {
        for (const i of above) for (const { other, bond } of this.adj[i]) if (!inZone.has(other)) this.bondHealth[bond] = 0;
      } else this.carried.add(c);
      // one failure per pass: loads are re-tallied before the next cell is judged
      return true;
    }
    return false;
  }
}
