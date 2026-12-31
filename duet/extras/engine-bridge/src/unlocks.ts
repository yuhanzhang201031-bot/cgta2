// Vehicle availability ("unlocks"). V165 has no unlocks: every vehicle of the mode's classes is free and spawns
// after the 5 s respawn wait. The new loop gates spawns by deck slot and requisition points instead. This file is the
// one place that answers "can this player spawn this now, and for how much", for the server and for the deck UI,
// under either preset; the numbers come from the preset (rules/presets.ts) through engine-core's spawnCost.
import type { VClass } from '../../engine-core/src/content/schema.ts';
import type { PlayerRT, SimState } from '../../engine-core/src/sim/state.ts';
import { spawnCost } from '../../engine-core/src/rules/spawn.ts';
import type { SpawnRefusal } from './commands.ts';

export type Availability = { ok: true; cost: number; free?: 'first' | 'reserve' } | { ok: false; why: SpawnRefusal; cost?: number; wait?: number };

const SPAWN_PHASES = new Set(['warmup', 'battle', 'overtime']);

/** Can player `p` spawn deck slot `slotIdx` now? */
export function spawnAvailability(s: SimState, p: PlayerRT, slotIdx: number, allowed: readonly VClass[]): Availability {
  if (!SPAWN_PHASES.has(s.phase)) return { ok: false, why: 'phase' };
  if (p.ent?.alive) return { ok: false, why: 'alive' };
  if (s.t < p.respawnAt) return { ok: false, why: 'wait', wait: p.respawnAt - s.t };
  const slot = p.deck[slotIdx];
  if (!slot) return { ok: false, why: 'slot' };
  const def = s.content.def(slot.vid);
  if (!def || !allowed.includes(def.cls)) return { ok: false, why: 'class' };
  const c = spawnCost(s, p, slot);
  if (c.cost > p.rp && s.rules.economy) return { ok: false, why: 'cost', cost: c.cost };
  return { ok: true, cost: c.cost, free: c.free };
}

/** Deck view for the client's spawn screen: one entry per slot. */
export interface DeckEntry { slot: number; vid: string; cls: VClass; cost: number; free?: 'first' | 'reserve'; affordable: boolean; uses: number }
export function deckView(s: SimState, p: PlayerRT): DeckEntry[] {
  return p.deck.map((slot, i) => {
    const def = s.content.must(slot.vid), c = spawnCost(s, p, slot);
    return { slot: i, vid: slot.vid, cls: def.cls, cost: c.cost, free: c.free, affordable: !s.rules.economy || c.cost <= p.rp, uses: slot.uses };
  });
}

/** Vehicles a player may put in a deck in this mode (V165's spawn menu list), with the preset's base class cost. */
export function catalog(s: SimState, allowed: readonly VClass[], offline = false) {
  return s.content.selectable(offline).filter((d) => allowed.includes(d.cls) && !d.workboat).map((d) => ({ vid: d.id, cls: d.cls, baseCost: s.rules.economy ? s.rules.cost[d.cls] : 0 }));
}
