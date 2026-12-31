// Standalone replica of the V165 thrust/drag formulas (shared/physics.ts) for module tests outside the game.
// The V165 adapter uses the real functions; scripts/flight-model-check.ts in the patch compares both.
import { readFileSync } from 'node:fs';
import type { GameAero } from '../src/profile.ts';
const J = JSON.parse(readFileSync(new URL('./v165-defs.json', import.meta.url), 'utf8'));
export const DEFS: Record<string, any> = Object.fromEntries(J.defs.map((d: any) => [d.id, d]));
const G0 = 9.81, IDLE_DRAG = 0.4;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const waveDrag = (M: number) => { const up = clamp((M - 0.85) / 0.2, 0, 1), down = clamp((M - 1.05) / 0.6, 0, 1); return 1.1 * up * up * (3 - 2 * up) * (1 - 0.45 * down * down * (3 - 2 * down)); };
const lapseDry = (s: number, M: number) => s ** 0.75 * (1 + 0.2 * Math.min(M, 2));
const lapseWet = (s: number, M: number) => s ** 0.7 * (1 + 0.55 * Math.min(M, 2.2));
export function gameAero(id: string): GameAero {
  const d = DEFS[id]; if (!d) throw new Error('no def ' + id);
  const p = d.prop;
  return {
    id, stall: d.stall ?? 50, pitchRate: d.pitchRate ?? 0.5, rollRate: d.rollRate ?? 3, yawRate: d.yawRate ?? 0.3, gmax: d.gmax ?? 9,
    length: d.size, inducedK: J.INDUCED * (d.induced ?? 1), tvc: !!d.tvc, mach: d.mach,
    thrust: (thr, ab, sigma, M) => G0 * (ab ? p.wet * lapseWet(sigma, M) : p.dry * (thr * lapseDry(sigma, M) - IDLE_DRAG * (1 - thr) * sigma * M)),
    parasite: (sigma, v, M) => p.K * sigma * v * v * (1 + waveDrag(M) * (d.wave ?? 1)),
  };
}
