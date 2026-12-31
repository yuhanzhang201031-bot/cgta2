// V165 wire format, copied as data from V165 src/shared/protocol.ts and match.ts (read-only reference). The bridge
// speaks this to unmodified V165 clients. PROTOCOL_VERSION stays 3 so V165 clients connect.
export const PROTOCOL_VERSION = 3;

/** Entity snapshot array layout (V165 E) and the fields appended after `extra`. */
export const E = {
  id: 0, vi: 1, team: 2, x: 3, y: 4, z: 5, qx: 6, qy: 7, qz: 8, qw: 9, spd: 10, ty: 11, tp: 12, ax: 13, ay: 14, az: 15,
  thr: 16, cp: 17, cr: 18, cy: 19, flags: 20, hp: 21, extra: 22, owner: 23, ad: 24, adFire: 25, skin: 26, stores: 27,
} as const;

/** Entity flag bits (V165 F). 32768 is the crashed bit of the client's own 'st' message. */
export const F = {
  alive: 1, gear: 2, ab: 4, ground: 8, fire: 16, laser: 32, gun0: 64, gun1: 128, protect: 256, flood: 512, ciws: 1024, smoke: 2048, repair: 4096, damaged: 8192, lowHp: 16384,
  crashed: 32768, brake: 65536, repMed: 131072, repMaj: 262144,
} as const;

/** V165 ship air-defence choice letters (naval.ts adCode). */
export const AD_CHOICES = ['phalanx', 'goalkeeper', 't1130', 'searam', 'msam', 'laser'];
export const adCode = (ids: string[]) => ids.map((id) => 'abcdefghij'[AD_CHOICES.indexOf(id)] ?? '-').join('');

export const GRADE_CODE = { none: 0, minor: 1, medium: 2, major: 3 } as const;

/** Messages a V165 client sends inside a room. */
export type LegacyIn =
  | { t: 'spawn'; vid: string; loadout?: number; at?: string; ad?: unknown; skin?: unknown; cl?: unknown; look?: unknown }
  | { t: 'st'; d: number[] | null; trig?: number; ws?: number; lock?: number; sh?: number; seq?: number }
  | { t: 'act'; a: string; v?: unknown }
  | { t: 'chat'; m: string }
  | { t: 'suicide' };

/** Messages a V165 client receives from its room (welcome/list/pong belong to the server, not the room). */
export type LegacyOut =
  | { t: 'joined'; code: string; opts: unknown; pid: number; team: number; resumed: boolean; classes: string[]; st: number; players: unknown[]; mt: number; ent: number }
  | { t: 'spawned'; ok: boolean; e: number; vid: unknown; lo: number; cl?: string; ad?: string[]; skin?: string; x?: number; y?: number; z?: number; h?: number; onGround?: boolean; speed?: number; gear?: boolean; wait: number; why?: string; cost?: number }
  | { t: 'snap'; st: number; e: unknown[][]; m: unknown[][]; c: unknown[][]; tk: number[]; tl: number; ev: unknown[]; sm?: unknown[][]; me: Record<string, unknown> }
  | { t: 'players'; list: unknown[]; tk: number[]; mt: number }
  | { t: 'end'; winner: number; tickets: number[]; rc: string; reason: string; players: unknown[] }
  | { t: 'restart' }
  | { t: 'chat'; from: string; team: number; m: string }
  | { t: 'corr'; x: number; y: number; z: number };
