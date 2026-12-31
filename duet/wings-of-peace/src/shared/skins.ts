// Cosmetic paint schemes. Skins only change how a vehicle looks: the server validates the id and shares it
// with every player, but no combat statistic, armour value or weapon loadout depends on it.
import { VehicleDef, isAir, isGround, isNaval } from './vehicles';

import {kestrelPaints,type KestrelPaint} from './kestrelPaintIds';
import { liveriesFor, type LiveryId } from './liveries';
export type SkinPattern = 'factory' | 'carrier35' | 'woodland' | 'winter' | 'urban' | 'desert' | 'veteran' | 'dazzle' | 'measure21' | 'splinter' | 'lowvis' | 'weathered' | 'aggressor' | 'digital' | 'nightgrey'
  | ThemeId | KestrelPaint | LiveryId;

/** Special themed skins: paint plus numbers, markings and commemorative text (render/decals.ts). */
export type ThemeId = 'anniv' | 'display' | 'ocean' | 'fleet' | 'arctic' | 'dune';
/**
 * Exactly which vehicles each theme was laid out for. A theme is offered only on these vehicles: its markings are
 * placed on each listed model's own fin, fuselage, turret or hull, so it is not automatically fleet-wide.
 */
export const THEMES: Record<ThemeId, { vehicles: string[] }> = {
  // air-force 80th anniversary: midnight blue and gold, '80' tail art, anniversary banner, gold wing chevrons
  anniv: { vehicles: ['f16c', 'f15ex', 'j10c', 'typhoon'] },
  // air display team: red and white, team number on the fin, 'DISPLAY TEAM' on the fuselage, white wing sweeps
  display: { vehicles: ['gripen', 'm2000', 'rafale', 'typhoon'] },
  // ocean patrol: two-tone sea blue, modex numbers on the nose, 'OCEAN PATROL' tail band
  ocean: { vehicles: ['fa18e', 'f14d', 'j16', 'su34'] },
  // naval commemoration: fleet-review grey, bow numbers, commemorative ribbon amidships
  fleet: { vehicles: ['burke', 'type055', 'type45', 'kirov', 'atago', 'fremm'] },
  // winter brigade: whitewash splinter, turret numbers, red snowflake unit sign
  arctic: { vehicles: ['leo2a7', 't90m', 't80bvm', 'strv122', 'type10', 'k2'] },
  // desert patrol: sand and earth bands, turret numbers, yellow unit diamond
  dune: { vehicles: ['m1a2', 'merkava4', 'chally2', 'leclerc', 'ariete', 'type99a', 'm3a3'] },
};
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const isTheme = (id: string): id is ThemeId => id in THEMES;

/** Ids of the skins a vehicle can wear; the first is its standard (factory) finish. */
/** green-finish vehicles get a desert scheme, sand-finish ones a woodland scheme */
const GREEN_GROUND_SKINS: SkinPattern[] = ['factory', 'desert', 'winter', 'urban', 'veteran'];
const SAND_GROUND_SKINS: SkinPattern[] = ['factory', 'woodland', 'winter', 'urban', 'veteran'];
const HISTORIC_SHIP_SKINS: SkinPattern[] = ['factory', 'dazzle', 'measure21', 'weathered'];
const MODERN_SHIP_SKINS: SkinPattern[] = ['factory', 'splinter', 'lowvis', 'weathered'];
const AIR_SKINS: SkinPattern[] = ['factory', 'aggressor', 'digital', 'nightgrey'];

function baseSkins(def: VehicleDef): SkinPattern[] {
  if (isNaval(def.cls)) return def.historic ? HISTORIC_SHIP_SKINS : MODERN_SHIP_SKINS;
  if (isAir(def.cls)) return AIR_SKINS;
  if (isGround(def.cls) && def.maxSpeed > 0) return def.camo === 'desert' || def.camo === 'idf' ? SAND_GROUND_SKINS : GREEN_GROUND_SKINS;
  return ['factory'];
}
/** The standard schemes first (the network sends an index into this list), then the themes made for this vehicle. */
const listCache = new Map<string, SkinPattern[]>();
export function skinsFor(def: VehicleDef): SkinPattern[] {
  let l = listCache.get(def.id);
  if (!l) { l = [...baseSkins(def), ...THEME_IDS.filter((t) => THEMES[t].vehicles.includes(def.id))]; // Append only. The previous palette indices and the network vehicle list stay intact.
    // The retired J-20 appearance occupied the final wire index; old saves decode to factory.
    if(def.id==='kestrel') l.push(...kestrelPaints);
    // V166 liveries (realistic, anime, commemorative, display teams): appended last so every older index stays put.
    l.push(...liveriesFor(def.id, def.cls, def.maxSpeed > 0));
    listCache.set(def.id, l); }
  return l;
}

/** A valid skin id for a vehicle (unknown or missing ids fall back to the factory finish). */
export function sanitizeSkin(def: VehicleDef, id: unknown): SkinPattern {
  const list = skinsFor(def);
  return typeof id === 'string' && (list as string[]).includes(id) ? (id as SkinPattern) : list[0];
}

/** Compact network form: index into the vehicle's skin list. */
export const skinIndex = (def: VehicleDef, id: string) => Math.max(0, (skinsFor(def) as string[]).indexOf(id));
export const skinFromIndex = (def: VehicleDef, i: unknown): SkinPattern => { const list = skinsFor(def); return list[typeof i === 'number' && i >= 0 && i < list.length ? i | 0 : 0]; };
