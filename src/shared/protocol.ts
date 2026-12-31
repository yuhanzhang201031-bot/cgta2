import type { Front } from './kursk';
// Network message shapes shared by client and server.

export type Mode = 'air' | 'ground' | 'naval' | 'combined';
export type Objective = 'tdm' | 'capture';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'ace';
export type SpawnAt = 'ground' | 'airfield' | 'air' | 'naval';
export type TimeOfDay = 'map' | 'dawn' | 'day' | 'dusk' | 'night';

export interface RoomOpts {
  name: string;
  map: string;
  mode: Mode;
  objective: Objective;
  isPublic: boolean;
  maxPlayers: number;   // humans
  teamSize: number;     // per team incl. bots (bots fill empty slots)
  bots: boolean;
  difficulty: Difficulty;
  timeLimit: number;    // seconds
  /** sky and light: 'map' keeps the map's own (optional so older clients still parse) */
  tod?: TimeOfDay;
  /** radar rules: 'real', 'simple' (always sees what is in range and in the open) or 'off'. Left out, a local room has the real ones and an online room none */
  radar?: 'real' | 'simple' | 'off';
  /** a period battle with its own tanks; local rooms only (room.ts drops it anywhere else) */
  front?: Front;
  frontSide?: 0 | 1;
}

export interface RoomInfo { code: string; name: string; map: string; mode: Mode; objective: Objective; players: number; maxPlayers: number; isPublic: boolean; state: string; teamSize: number; difficulty: Difficulty; tod?: TimeOfDay }

export interface PlayerInfo { id: number; name: string; team: number; bot: boolean; kills: number; deaths: number; assists: number; caps: number; score: number; ping: number; ent: number; vid: string; connected: boolean }

export const MODE_CLASSES: Record<Mode, string[]> = {
  air: ['jet'],
  ground: ['tank', 'atgm', 'laser'],
  naval: ['battleship', 'cruiser', 'destroyer', 'frigate'],
  combined: ['jet', 'tank', 'atgm', 'laser', 'battleship', 'cruiser', 'destroyer', 'frigate'],
};

export const MODE_LABEL: Record<Mode, string> = { air: 'Air Battle', ground: 'Ground Battle', naval: 'Naval Battle', combined: 'Combined Arms' };
export const OBJ_LABEL: Record<Objective, string> = { tdm: 'Team Deathmatch', capture: 'Capture Points' };

// Entity snapshot layout (array indices)
export const E = {
  id: 0, vi: 1, team: 2, x: 3, y: 4, z: 5, qx: 6, qy: 7, qz: 8, qw: 9, spd: 10, ty: 11, tp: 12, ax: 13, ay: 14, az: 15,
  thr: 16, cp: 17, cr: 18, cy: 19, flags: 20, hp: 21, extra: 22,
} as const;

export const F = {
  alive: 1, gear: 2, ab: 4, ground: 8, fire: 16, laser: 32, gun0: 64, gun1: 128, protect: 256, flood: 512, ciws: 1024, smoke: 2048, repair: 4096, damaged: 8192, lowHp: 16384,
  // 32768 is the crashed bit of the client's own state message
  brake: 65536,
  // aircraft landing repair grade, with `repair` set (landRepair.ts): neither = minor, repMed = medium, repMaj = major
  repMed: 131072, repMaj: 262144,
} as const;

export const PROTOCOL_VERSION = 3;
