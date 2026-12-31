// Offline air battle, the player's side of duelair.ts: which slots the two triggers fire, the number keys, the saved
// loadout of an aircraft and the model list to prepare. Aircraft that are not in duelair.ts are left as they were.
import { DUEL_AIR, duelInfo, gunBits } from '../shared/duelair';
import { VEHICLES, type Slot, type VehicleDef } from '../shared/vehicles';
import { settings } from './settings';

/** Slots the player can select: everything that is hung under the aircraft (guns all fire together). */
export const duelStores = (ws: readonly Slot[]): number[] => ws.flatMap((w, i) => w.kind === 'gun' ? [] : [i]);
/** Trigger bits. FIRE is every fixed gun; an aircraft without any (B-52H, XB-70) drops the selected store instead. */
export function duelTrig(ws: readonly Slot[], sel: number, fire: boolean, fire2: boolean): number {
  const guns = gunBits(ws), store = ws[sel] && ws[sel]!.kind !== 'gun' ? 1 << sel : 0;
  return (fire ? guns || store : 0) | (fire2 ? store : 0);
}
/** Key shown beside a weapon row and whether it is the trigger's own. */
export function duelKey(ws: readonly Slot[], i: number): { key: string; primary: boolean } {
  return ws[i]!.kind === 'gun' ? { key: 'LMB', primary: true } : { key: String(duelStores(ws).indexOf(i) + 1), primary: false };
}
/** The loadout saved for one of these aircraft (they have presets only). */
export function duelLoadout(id: string): number {
  const lo = settings.armory[id]?.lo ?? 0, n = VEHICLES[id]?.loadouts?.length ?? 0;
  return Number.isInteger(lo) && lo >= 0 && lo < n ? lo : 0;
}
/** Aircraft likely to be met when the player takes `id`: their models are prepared before they are needed. */
export function duelMeets(id: string): VehicleDef[] {
  const theatre = duelInfo(id)?.theatre ?? 'modern';
  return DUEL_AIR.filter(v => duelInfo(v.id)!.theatre === theatre);
}
