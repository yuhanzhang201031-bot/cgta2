// Client -> server commands of the new core (PLAN.md section 5.5). engine-core has no net/ layer yet, so the
// shape is fixed here; when engine-core/src/net/commands.ts lands it should export exactly this union and this
// file becomes a re-export.
import type { Controls } from '../../engine-core/src/movement/port.ts';
import type { SpawnAt } from '../../engine-core/src/rules/spawn.ts';
import type { Item } from '../../engine-core/src/content/schema.ts';

/** A deck slot as the client sends it (untrusted; rules/spawn.ts sanitizeDeck cleans it). */
export interface DeckSlotIn { vid: string; loadout?: number; custom?: Item[] | null; ad?: string[]; skin?: string; look?: string }

/** Body reported by a client that still simulates its own movement (V165 'st'). */
export interface BodyReport {
  p: [number, number, number];
  q: [number, number, number, number];
  speed: number;
  /** turret yaw / gun pitch relative to the hull */
  ty: number; tp: number;
  /** aim point */
  aim: [number, number, number];
  thr: number; cp: number; cr: number; cy: number;
  gear: boolean; ab: boolean; onGround: boolean; brake: boolean;
  /** the client says it crashed (V165 flag 32768) */
  crashed: boolean;
}

export type ActName = 'flare' | 'chaff' | 'smoke' | 'repair' | 'gear' | 'adAuto' | 'adPri' | 'shell';

export type Command =
  | { t: 'deck'; slots: DeckSlotIn[] }
  | { t: 'spawn'; slot: number; at: SpawnAt }
  | { t: 'input'; seq: number; c: Partial<Controls>; trig: number; ws: number; lock: number; shell?: number }
  | { t: 'act'; a: ActName; v?: number }
  | { t: 'chat'; m: string }
  | { t: 'suicide' }
  | { t: 'state'; seq: number; body: BodyReport; trig: number; ws: number; lock: number; shell?: number };

/** Why a spawn was refused (the room turns it into a client message). */
export type SpawnRefusal = 'phase' | 'alive' | 'wait' | 'slot' | 'class' | 'cost';
export type CommandResult =
  | { ok: true; spawned?: number }
  | { ok: false; why: SpawnRefusal | 'noPlayer' | 'noEntity' | 'authority' | 'teleport' | 'bounds' | 'bad' };
