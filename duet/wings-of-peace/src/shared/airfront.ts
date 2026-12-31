// Two period air battles for one player against the computer: the Channel in 1940 (Britain and Germany) and Iwo Jima
// in 1945 (the United States and Japan). Written the way kursk.ts is: a local room carries `front`, and the front
// alone decides which aircraft each team may fly, for the player and for the AI pilots. The aircraft themselves, their
// sides, roles and how common they are come from duelair.ts; nothing about them is repeated here.
import { duelInfo, duelSide, type Theatre } from './duelair';
import type { FrontOpts } from './kursk';

export type AirFront = 'britain' | 'iwojima';
interface FrontDef {
  theatre: Theatre;
  /** the map with army 0 at its own end, and the same ground with the ends exchanged for a player of army 1 */
  maps: [string, string];
  nations: [string, string];
  /** most of each army's aircraft that may be bombers at one time (at least one) */
  bombers: [number, number];
  /** how much more often each army's AI pilots choose a bomber than its aircraft weights say */
  raids: [number, number];
}
export const AIR_FRONTS: Record<AirFront, FrontDef> = {
  // the raids come mostly from one side, as they did: Britain has a lone Blenheim and wins by stopping the others
  britain: { theatre: 'britain', maps: ['channel40', 'channel40b'], nations: ['uk', 'germany'], bombers: [0.12, 0.25], raids: [1, 1] },
  iwojima: { theatre: 'pacific', maps: ['iwo45', 'iwo45b'], nations: ['usa', 'japan'], bombers: [0.4, 0.15], raids: [2, 1] },
};
export const isAirFront = (f: unknown): f is AirFront => typeof f === 'string' && Object.hasOwn(AIR_FRONTS, f);
export const airFrontOf = (o: FrontOpts): FrontDef | undefined => (isAirFront(o.front) ? AIR_FRONTS[o.front] : undefined);

/** Which army a team flies for: team 0 (the player's) takes `frontSide`, team 1 the other. */
export const airArmy = (o: FrontOpts, team: number): 0 | 1 => ((o.frontSide === 1 ? 1 - team : team) ? 1 : 0);
export const airNation = (o: FrontOpts, team: number) => airFrontOf(o)?.nations[airArmy(o, team)] ?? '';
/** The map of a front, with the player's army on its own coast. */
export const airFrontMap = (front: AirFront, side: 0 | 1) => AIR_FRONTS[front].maps[side];

/** Attack aircraft and bombers: AI pilots take them up with bombs for the other side's airfield. */
export const isRaider = (id: string) => (duelInfo(id)?.role ?? 'fighter') !== 'fighter';
const side = (f: FrontDef, army: 0 | 1) => duelSide(f.theatre, army).map((v) => v.id);
export const airFrontIds = (o: FrontOpts, team?: number): string[] => {
  const f = airFrontOf(o); if (!f) return [];
  return team === undefined ? [...side(f, 0), ...side(f, 1)] : side(f, airArmy(o, team));
};
export const airFrontAllows = (o: FrontOpts, id: string, team: number) => airFrontIds(o, team).includes(id);

/** The next aircraft of an AI pilot. `flying`: what its team has in the air, so raids stay a part of the force. */
export function airFrontPick(o: FrontOpts, team: number, r: number, flying: string[], teamSize: number): string | null {
  const f = airFrontOf(o); if (!f) return null;
  const room = Math.max(1, Math.round(teamSize * f.bombers[airArmy(o, team)])), full = flying.filter(isRaider).length >= room;
  const list = airFrontIds(o, team).filter((id) => !(full && isRaider(id)));
  const weight = (id: string) => duelInfo(id)!.weight * (isRaider(id) ? f.raids[airArmy(o, team)] : 1);
  let left = r * list.reduce((a, id) => a + weight(id), 0);
  for (const id of list) if ((left -= weight(id)) <= 0) return id;
  return list[0] ?? null;
}
/** Bombing runs that put an airfield out of action here: light bombs, so more of them than in the jet battles. */
export const FRONT_AIRFIELD_HITS = 7;
const MAP_IDS = new Set(Object.values(AIR_FRONTS).flatMap((f) => f.maps));
/** The front maps belong to the fronts: room.ts keeps every other battle, and every online room, off them. */
export const isFrontMap = (id: string) => MAP_IDS.has(id);
