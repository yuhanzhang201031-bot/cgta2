// The one call V165 makes to get a room on the new core. V165 swaps
//   server/index.ts:   new Room(code, sanitizeOpts(msg.opts))
//   client/net.ts:     new Room('LOCAL', sanitizeOpts({ ...opts, isPublic: false }))
// for createLegacyRoom(code, sanitizeOpts(...), packs, settings) behind a switch. Not wired into V165 yet:
// the core has no per-tick scheduler, so a room made here does not play (see 说明.md).
import { SimCoreAdapter, type SystemsRunner } from './core-port.ts';
import { LegacyRoom, type LegacyRoomOpts } from './legacy/room.ts';
import { contentFrom, defaultMovement, terrainFrom, type Packs } from './load.ts';
import type { BridgeSettings } from './settings.ts';
import type { ArcadeRules } from './arcade.ts';
import type { MovementRegistry } from '../../engine-core/src/movement/port.ts';

export interface RoomDeps { seed?: number; movement?: MovementRegistry; runner?: SystemsRunner; arcade?: ArcadeRules }

export function createLegacyRoom(code: string, opts: LegacyRoomOpts, packs: Packs, settings: BridgeSettings, deps: RoomDeps = {}): LegacyRoom {
  const core = new SimCoreAdapter(
    { mode: opts.mode, objective: opts.objective, teamSize: opts.teamSize, timeLimit: opts.timeLimit },
    settings,
    { content: contentFrom(packs), terrain: terrainFrom(packs, opts.map), movement: deps.movement ?? defaultMovement(), seed: deps.seed ?? 1, runner: deps.runner, arcade: deps.arcade },
  );
  return new LegacyRoom(code, opts, core);
}
