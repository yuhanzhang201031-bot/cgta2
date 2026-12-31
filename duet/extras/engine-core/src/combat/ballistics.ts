// Shell ballistics (ported unchanged from V165 physics.ts): the integrator the server flies shells with, and the
// solvers that use the same integrator so a gun laid by them hits where the server's shell lands.
export const DRAG_SCALE = 0.12;
export const SIM_DT = 1 / 40;
export const shellSubsteps = (speed: number) => Math.max(1, Math.ceil((speed * SIM_DT) / 45));

export function shellStep(p: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, drag: number, h: number) {
  const v = Math.hypot(p.vx, p.vy, p.vz);
  const kd = drag * DRAG_SCALE * v;
  p.vx -= p.vx * kd * h; p.vy -= (p.vy * kd + 9.81) * h; p.vz -= p.vz * kd * h;
  p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
}

function shellHeightAt(vel: number, drag: number, pitch: number, dist: number, maxT: number): number {
  const p = { x: 0, y: 0, z: 0, vx: Math.cos(pitch) * vel, vy: Math.sin(pitch) * vel, vz: 0 };
  let t = 0;
  while (t < maxT) {
    const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
    for (let k = 0; k < sub; k++) {
      const x0 = p.x, y0 = p.y;
      shellStep(p, drag, h);
      if (p.x >= dist) { const f = (dist - x0) / Math.max(1e-6, p.x - x0); return y0 + (p.y - y0) * f; }
      if (p.vy < 0 && p.y < -4000) return -1e9;
    }
    t += SIM_DT;
  }
  return -1e9;
}

/** Low-trajectory elevation to put a shell `dist` m away and `dy` m higher; null when out of reach. */
export function solveShellPitch(shell: { vel: number; drag: number }, dist: number, dy: number, maxPitch = 0.75, maxT = 60): number | null {
  let lo = -0.35, hi = maxPitch;
  if (shellHeightAt(shell.vel, shell.drag, hi, dist, maxT) < dy) return null;
  if (shellHeightAt(shell.vel, shell.drag, lo, dist, maxT) > dy) return lo;
  for (let it = 0; it < 24; it++) { const mid = (lo + hi) / 2; if (shellHeightAt(shell.vel, shell.drag, mid, dist, maxT) < dy) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

const rangeCache = new Map<string, number>();
export function shellMaxRange(shell: { id: string; vel: number; drag: number }, maxPitch = 0.75): number {
  const key = shell.id + ':' + maxPitch;
  const c = rangeCache.get(key); if (c !== undefined) return c;
  const p = { x: 0, y: 0, z: 0, vx: Math.cos(maxPitch) * shell.vel, vy: Math.sin(maxPitch) * shell.vel, vz: 0 };
  for (let i = 0; i < 8000; i++) {
    const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
    for (let k = 0; k < sub; k++) shellStep(p, shell.drag, h);
    if (p.y < 0 && p.vy < 0) break;
  }
  rangeCache.set(key, p.x);
  return p.x;
}

// fast elevation solver: per-shell table of trajectories (V165 pitchTable)
interface PTab { p0: number; dp: number; xs: Float32Array[]; ys: Float32Array[] }
const pTabs = new Map<string, PTab>();
const PT_N = 241, PT_LO = -0.25, PT_HI = 0.85, PT_EVERY = 2;
function pitchTable(shell: { id: string; vel: number; drag: number }): PTab {
  let tab = pTabs.get(shell.id);
  if (tab) return tab;
  const dp = (PT_HI - PT_LO) / (PT_N - 1), xs: Float32Array[] = [], ys: Float32Array[] = [];
  for (let i = 0; i < PT_N; i++) {
    const pitch = PT_LO + i * dp;
    const p = { x: 0, y: 0, z: 0, vx: Math.cos(pitch) * shell.vel, vy: Math.sin(pitch) * shell.vel, vz: 0 };
    const X: number[] = [0], Y: number[] = [0];
    for (let tick = 1; tick < 4000; tick++) {
      const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
      for (let k = 0; k < sub; k++) shellStep(p, shell.drag, h);
      if (tick % PT_EVERY === 0) { X.push(p.x); Y.push(p.y); }
      if (p.vy < 0 && p.y < -3000) break;
    }
    xs.push(Float32Array.from(X)); ys.push(Float32Array.from(Y));
  }
  tab = { p0: PT_LO, dp, xs, ys };
  pTabs.set(shell.id, tab);
  return tab;
}
function tabHeight(xs: Float32Array, ys: Float32Array, dist: number) {
  if (dist > xs[xs.length - 1]) return -1e9;
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] < dist) lo = mid; else hi = mid; }
  const f = (dist - xs[lo]) / Math.max(1e-6, xs[hi] - xs[lo]);
  return ys[lo] + (ys[hi] - ys[lo]) * f;
}
export function shellPitchFast(shell: { id: string; vel: number; drag: number }, dist: number, dy: number, maxPitch = 0.785): number | null {
  const t = pitchTable(shell);
  let prev = tabHeight(t.xs[0], t.ys[0], dist);
  if (prev >= dy) return t.p0;
  const iMax = Math.min(PT_N - 1, Math.floor((maxPitch - t.p0) / t.dp));
  for (let i = 1; i <= iMax; i++) {
    const h = tabHeight(t.xs[i], t.ys[i], dist);
    if (h >= dy) { const f = (dy - prev) / Math.max(1e-6, h - prev); return t.p0 + (i - 1 + f) * t.dp; }
    if (h < prev - 1 && prev > -1e8) return null;
    prev = h;
  }
  return null;
}
