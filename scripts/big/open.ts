// Shared by the big map checks: opens the tiles from MAPS_DIR (default ./maps).
import { openBigMap } from '../../src/server/bigmaps';
import { BIG_MAPS } from '../../src/shared/maps';
import { buildWorld } from '../../src/shared/world';
import { BigWorld } from '../../src/shared/big/bigworld';
export const MAPS_DIR = process.env.MAPS_DIR ?? 'maps';
export const def = BIG_MAPS[0];
export function openWorld(tiles = 200) {
  const s = openBigMap(def.tiles!, MAPS_DIR, tiles);
  if (!s) { console.log(`no map data in ${MAPS_DIR}/${def.tiles}; set MAPS_DIR`); process.exit(2); }
  return buildWorld(def, false) as BigWorld;
}
