// Rule presets: every gameplay number of the match loop in one place. 'classic' reproduces V165; 'standard' is the
// new loop (requisition points, deck, strategic structures, spotting). Rooms pick a preset and may override fields.
import type { VClass } from '../content/schema.ts';

export interface RulesPreset {
  id: string;
  /** seconds of warm-up before the battle (spawn allowed, weapons safe, no capture) */
  warmup: number;
  /** overtime: up to this many seconds while the trailing team is still capturing a zone */
  overtime: number;
  /** seconds of results before the next round starts */
  debrief: number;
  // ---- respawn
  respawnHuman: number;
  respawnBot: [number, number];
  /** spawn protection by domain (s), cleared when the vehicle fires */
  protect: { air: number; ground: number; naval: number };
  // ---- requisition
  economy: boolean;
  startRp: number;
  cost: Record<VClass, number>;
  /** extra cost per air-to-air store and per strike store */
  storeCost: { aa: number; strike: number };
  /** cost multiplier per earlier use of the same deck slot, and its cap */
  reuseMul: number; reuseCap: number;
  /** the first ground vehicle of a match is free */
  firstGroundFree: boolean;
  /** a free fallback vehicle is always available (cheapest ground vehicle / aircraft without strike stores) */
  reserve: boolean;
  deckSize: number;
  rp: { killBase: number; killPerValue: number; assist: number; capture: number; structure: number; spotAssist: number };
  // ---- score (leaderboard), V165 values
  score: { killBase: number; killPerValue: number; assist: number; capture: number; drone: number; structure: number };
  // ---- tickets
  ticketsCapture: [number, number];
  ticketsTdm: [number, number];
  /** ticket value of a lost vehicle by class (V165 KILL_VALUE) */
  value: Record<VClass, number>;
  siteValue: number;
  bleedEvery: number; bleedPerZone: number;
  capRate: { land: number; sea: number };
  strategic: boolean;
  /** ticket value of strategic structures by kind */
  strategicTickets: Record<string, number>;
  // ---- spotting
  fogOfWar: boolean;
  /** entities closer than this are always sent to a client */
  nearAlways: number;
  // ---- movement authority
  serverAuthority: boolean;
}

const VALUE: Record<VClass, number> = { jet: 6, tank: 5, atgm: 4, laser: 4, frigate: 8, destroyer: 10, cruiser: 13, battleship: 15 };

export const CLASSIC: RulesPreset = {
  id: 'classic',
  warmup: 0, overtime: 0, debrief: 20,
  respawnHuman: 5, respawnBot: [6, 12],
  protect: { air: 4, ground: 8, naval: 8 },
  economy: false, startRp: 0,
  cost: { jet: 0, tank: 0, atgm: 0, laser: 0, frigate: 0, destroyer: 0, cruiser: 0, battleship: 0 },
  storeCost: { aa: 0, strike: 0 }, reuseMul: 1, reuseCap: 1, firstGroundFree: false, reserve: false, deckSize: 99,
  rp: { killBase: 0, killPerValue: 0, assist: 0, capture: 0, structure: 0, spotAssist: 0 },
  score: { killBase: 100, killPerValue: 10, assist: 40, capture: 80, drone: 30, structure: 0 },
  ticketsCapture: [500, 60], ticketsTdm: [60, 22],
  value: VALUE, siteValue: 5,
  bleedEvery: 3, bleedPerZone: 2,
  capRate: { land: 0.08, sea: 0.04 },
  strategic: false, strategicTickets: {},
  fogOfWar: false, nearAlways: 1e9,
  serverAuthority: false,
};

export const STANDARD: RulesPreset = {
  ...CLASSIC,
  id: 'standard',
  warmup: 15, overtime: 60,
  economy: true, startRp: 400,
  cost: { jet: 250, tank: 100, atgm: 100, laser: 100, frigate: 150, destroyer: 250, cruiser: 350, battleship: 450 },
  storeCost: { aa: 5, strike: 15 }, reuseMul: 1.5, reuseCap: 3, firstGroundFree: true, reserve: true, deckSize: 5,
  rp: { killBase: 40, killPerValue: 10, assist: 25, capture: 60, structure: 80, spotAssist: 10 },
  score: { ...CLASSIC.score, structure: 60 },
  strategic: true,
  strategicTickets: { hq: 40, radar: 15, aa: 10, hangar: 8, depot: 6 },
  fogOfWar: true, nearAlways: 800,
  serverAuthority: true,
};

export const PRESETS: Record<string, RulesPreset> = { classic: CLASSIC, standard: STANDARD };
export function rulesFor(r: string | Partial<RulesPreset> | undefined): RulesPreset {
  if (!r) return STANDARD;
  if (typeof r === 'string') return PRESETS[r] ?? STANDARD;
  return { ...(PRESETS[r.id ?? ''] ?? STANDARD), ...r };
}
