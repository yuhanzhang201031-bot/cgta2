// Typed game events. The simulation appends them during a tick; the room sends them to clients (filtered by what
// each team may know), replays store them, and rule modules listen to them. Positions are [x, y, z] in metres.
// Every event has `k` (kind). V165 event codes in brackets for the legacy bridge.

export type P3 = [number, number, number];
export type Phase = 'lobby' | 'warmup' | 'battle' | 'overtime' | 'ended';
export type HitResult = 'kill' | 'pen' | 'nopen' | 'ricochet' | 'hit' | 'protected' | 'none';
export type RepairJob = 'land' | 'field' | 'damageControl' | 'service';
export type Grade = 'none' | 'minor' | 'medium' | 'major';

export type GameEvent =
  /** [spawn] an entity appeared */
  | { k: 'spawn'; e: number; def: string; team: number; owner: number; kind: 'veh' | 'drone' | 'site'; lo: number; ad?: string[]; cl?: string; skin?: string }
  /** [gone] an entity was removed (wreck cleared, player left) */
  | { k: 'despawn'; e: number }
  /** [shot] a gun or cannon fired a tracked round (aircraft and AA guns are summarised by entity flags instead) */
  | { k: 'shot'; e: number; p: P3; v: P3; sh: string; ty: string; g?: number }
  /** [msl] a missile, bomb or torpedo was launched */
  | { k: 'launch'; m: number; e: number; spec: string; g: string; target: number; ad?: boolean }
  /** [hit] a round or missile struck an entity */
  | { k: 'hit'; tgt: number; by: number; p: P3; r: HitResult; dmg: number; mods?: string[]; part?: string; size: number; surface?: 'deck' | 'belt' | 'super'; l?: P3; ty?: string; sh?: string; blast?: boolean; torp?: boolean }
  /** [imp] a round hit the ground, water or a structure */
  | { k: 'impact'; p: P3; size: number; medium: 'ground' | 'water' | 'building'; sh?: string }
  /** [boom] a missile or vehicle exploded */
  | { k: 'explode'; p: P3; size: number; air: boolean; water?: boolean; m?: number; dead?: number; torp?: boolean }
  /** [ciwskill / laserkill / sammiss] a missile was shot down by air defence, or an interceptor missed */
  | { k: 'intercept'; m: number; by: number; how: 'gun' | 'missile' | 'laser'; miss?: boolean; w?: number }
  /** [flare] countermeasures released; decoyed lists missiles that lost their lock */
  | { k: 'cm'; e: number; what: 'flare' | 'chaff'; decoyed: number[] }
  /** [smoke] smoke screen */
  | { k: 'smoke'; e: number; p: P3; r: number; d: number }
  /** [kill] an entity was destroyed */
  | { k: 'kill'; victim: number; killer: number; vp: number; kp: number; cause: string; assists: number[]; vdef: string; kdef: string; vteam: number; kteam: number }
  /** [cap] a zone changed owner (team -1 = neutralised) */
  | { k: 'cap'; zone: string; team: number }
  /** match phase changed */
  | { k: 'phase'; phase: Phase; until: number }
  /** [rep / lrep / svc] repair or service progress */
  | { k: 'repair'; e: number; job: RepairJob; stage: 'start' | 'upgrade' | 'done' | 'cancel' | 'unavailable'; grade?: Grade; seconds?: number }
  | { k: 'rearm'; e: number }
  /** a structure took damage (integrity 0..1) */
  | { k: 'structure'; s: number; integrity: number; p: P3; by: number }
  /** a structure collapsed: the client runs its physical collapse from this impulse */
  | { k: 'collapse'; s: number; p: P3; dir: P3; energy: number; by: number; strategic?: string }
  /** a team spotted an enemy for the first time in a while */
  | { k: 'spotted'; team: number; e: number; by: number }
  /** [nolock / blk] a weapon did not fire and why */
  | { k: 'blocked'; e: number; w: number; why: string }
  /** [overheat] */
  | { k: 'overheat'; e: number }
  /** requisition points changed */
  | { k: 'rp'; pid: number; delta: number; total: number; why: string }
  /** score changed */
  | { k: 'score'; pid: number; delta: number; why: string }
  /** [msg] system message (join, leave, reconnect...) */
  | { k: 'msg'; code: string; name?: string; team?: number };

export type EventKind = GameEvent['k'];
export type EventOf<K extends EventKind> = Extract<GameEvent, { k: K }>;
