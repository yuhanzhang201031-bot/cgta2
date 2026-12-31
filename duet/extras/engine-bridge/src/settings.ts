// Rules switch for the bridge: the classic/standard choice and the five design defaults from PLAN.md section 10.
// The bridge never decides those defaults. It reads them from the core's presets (engine-core/src/rules/presets.ts)
// and lets a room override each one, so whatever the owner settles on is one edit in presets.ts or one room option.
import { rulesFor, type RulesPreset } from '../../engine-core/src/rules/presets.ts';

/** The five open design questions of PLAN.md section 10, as switches. `undefined` = keep the preset's value. */
export interface DesignToggles {
  /** 1. spawning costs requisition points (deck, reserve vehicle, first free ground vehicle) */
  spawnCosts?: boolean;
  /** 2. snapshots only carry enemies the team has spotted (plus everything within nearAlways metres) */
  fogOfWar?: boolean;
  /** 3. the server simulates player movement; clients send controls and predict */
  serverAuthority?: boolean;
  /** 4. structures can be destroyed and strategic structures cost tickets */
  strategicStructures?: boolean;
  /** 5. overtime while the trailing team is still capturing (seconds, 0 = off) */
  overtime?: number;
}

export interface BridgeSettings {
  /** 'classic' = V165 rules (free respawn, everything visible, client-reported movement); 'standard' = new loop */
  rules: 'classic' | 'standard' | Partial<RulesPreset>;
  toggles?: DesignToggles;
  /**
   * Accept V165 'st' state reports (client-side movement) even when the preset is server-authoritative.
   * Needed while V165 clients still run their own physics; the reports are envelope-checked (authority.ts).
   */
  legacyStateReports?: boolean;
  /** offline practice: offline-only hulls (workboats etc.) may be picked */
  offline?: boolean;
}

/** Resolve the preset the core should run with. Only the switches the room sets change anything. */
export function resolveRules(s: BridgeSettings): RulesPreset {
  const base = rulesFor(s.rules);
  const t = s.toggles ?? {};
  const r: RulesPreset = { ...base };
  if (t.spawnCosts !== undefined) {
    // turning costs off keeps the rest of the preset; turning them on takes the standard numbers
    const std = rulesFor('standard');
    if (!t.spawnCosts) Object.assign(r, { economy: false, firstGroundFree: false, reserve: false });
    else if (!base.economy) Object.assign(r, { economy: true, startRp: std.startRp, cost: std.cost, storeCost: std.storeCost, reuseMul: std.reuseMul, reuseCap: std.reuseCap, firstGroundFree: std.firstGroundFree, reserve: std.reserve, deckSize: std.deckSize, rp: std.rp });
  }
  if (t.fogOfWar !== undefined) { r.fogOfWar = t.fogOfWar; r.nearAlways = t.fogOfWar ? rulesFor('standard').nearAlways : 1e9; }
  if (t.serverAuthority !== undefined) r.serverAuthority = t.serverAuthority;
  if (t.strategicStructures !== undefined) { r.strategic = t.strategicStructures; r.strategicTickets = t.strategicStructures ? rulesFor('standard').strategicTickets : {}; }
  if (t.overtime !== undefined) r.overtime = Math.max(0, t.overtime);
  return r;
}

/** Does the core accept a client-reported body ('state' command) under these settings? */
export const acceptsStateReports = (rules: RulesPreset, s: BridgeSettings) => !rules.serverAuthority || !!s.legacyStateReports;
