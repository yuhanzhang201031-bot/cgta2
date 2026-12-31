// Engine performance helpers (plain JS, see enginePerf.js). Only the parts the game uses are typed.
export function spoolStep(ac: string | object, spool: number, throttle: number, dt: number): number;
export function abStep(ac: string | object, abT: number, want: number, dt: number): number;
export function atmosphere(alt: number): { p: number; [k: string]: number };
export const STALL: Record<string, number>;
