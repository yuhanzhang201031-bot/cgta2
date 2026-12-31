// Per-class battleship layouts on the shared battleship kit (models_bb.ts). Each layout builds the hull,
// the superstructure levels that carry the secondary mounts, AA tubs and AD slots at the heights the vehicle
// definition fires from, then hands over to finishShip for the guns, AD equipment and assembly.
import * as THREE from 'three';
import { VehicleDef } from '../../shared/vehicles';
import { MAT, box, cylX, cylY, cylZ, tr } from './kit';
import { rod, ShipModel } from './models_naval';
import {
  BMAT, Ctx, boats, block, catapult, conningTower, crane, director, ellipsePts, finishShip, funnel, groundTackle, house, hullAndDeck,
  ladder, lightAA, mast, newCtx, rail, searchlights,
} from './models_bb';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Lowest hull deck height over a z range (a deck house sits on it and its foot is hidden below the deck). */
const deckMin = (c: Ctx, z0: number, z1: number) => { let m = Infinity; for (let k = 0; k <= 6; k++) m = Math.min(m, c.dy(z0 + ((z1 - z0) * k) / 6)); return m; };
/** Deck house from z0 (aft) to z1 (forward), standing on the hull deck, with its roof at `top`. */
function level(c: Ctx, z0: number, z1: number, w: number, top: number, o: NonNullable<Parameters<typeof house>[7]> = {}, x = 0, base?: number) {
  const y = base ?? deckMin(c, z0, z1) - 0.3;
  return house(c, x, y, (z0 + z1) / 2, w, z1 - z0, top - y, o);
}
/** Open bridge wings: cantilevered platforms either side of a bridge level, with rails and a pelorus. */
function wings(c: Ctx, y: number, z: number, x0: number, span: number, d = 2.6) {
  for (const sx of [-1, 1]) {
    c.p.add(c.camo, tr(box(span, 0.25, d), sx * (x0 + span / 2), y - 0.12, z), 0xdddddd);
    c.p.add(c.camo, tr(box(span, 1.0, 0.08), sx * (x0 + span / 2), y + 0.5, z + d / 2), 0xe6e6e6); // bulwark
    rail(c, [[sx * x0, z - d / 2], [sx * (x0 + span), z - d / 2], [sx * (x0 + span), z + d / 2]], y, false);
    c.dp.add(BMAT.fit(), tr(cylY(0.12, 0.18, 1.1, 6), sx * (x0 + span - 0.7), y + 0.55, z + 0.4));
    c.dp.add(BMAT.fit(), tr(box(0.12, 1.2, 0.12), sx * (x0 + span - 0.3), y - 0.7, z - d / 2 + 0.3)); // knee
  }
}
/** A pedestal platform (sky-lookout / AA position) with a rail. */
function platform(c: Ctx, x: number, y0: number, z: number, top: number, r: number) {
  // braced four-leg tower under a round platform: reads as an AA position, not a solid column
  const h = top - y0, a = r * 0.5;
  const legs = [[-a, -a], [a, -a], [a, a], [-a, a]];
  for (const [lx, lz] of legs) rod(c.p, BMAT.fit(), V(x + lx * 1.15, y0, z + lz * 1.15), V(x + lx * 0.8, top - 0.4, z + lz * 0.8), 0.13);
  for (let k = 0; k < 4; k++) {
    const [ax, az] = legs[k], [bx, bz] = legs[(k + 1) % 4];
    for (let lv = 0; lv < Math.max(1, Math.floor(h / 3)); lv++) {
      const ya = y0 + (lv / Math.max(1, Math.floor(h / 3))) * (h - 0.4), yb = ya + Math.min(3, h - 0.4);
      rod(c.dp, BMAT.fit(), V(x + ax, ya, z + az), V(x + bx, yb, z + bz), 0.05);
    }
  }
  if (h > 4) ladder(c, x, y0, top - 0.3, z - a * 1.2);
  c.p.add(c.camo, tr(cylY(r, r * 0.85, 0.45, 18), x, top - 0.22, z), 0xe2e2e2);
  c.p.add(BMAT.fit(), tr(box(r * 1.4, 0.3, r * 1.4), x, top - 0.6, z));
  rail(c, ellipsePts(x, z, r - 0.15, r - 0.15, 14), top, true, 0.95);
  c.supports.push({ x0: x - r * 0.7, x1: x + r * 0.7, z0: z - r * 0.7, z1: z + r * 0.7, y: top });
}
/** Gun-tub ring wall on a deck. */
const tub = (c: Ctx, x: number, y: number, z: number, r: number) => c.p.add(c.camo, tr(cylY(r, r, 1.1, 18, true), x, y + 0.55, z), 0xe8e8e8);
/** Rows of decorative light AA along a deck edge. */
function aaRow(c: Ctx, kind: Parameters<typeof lightAA>[1], xs: number, y: number, zs: number[]) {
  for (const z of zs) for (const sx of [-1, 1]) lightAA(c, kind, sx * xs, y, z, sx * Math.PI / 2);
}
/** Ladders up the faces of a stepped superstructure. */
function ladders(c: Ctx, pts: [number, number, number, number][]) { for (const [x, y0, y1, z] of pts) ladder(c, x, y0, y1, z); }
/** Funnel searchlight platforms on short sponsons. */
function lightSponsons(c: Ctx, y: number, z: number, x: number) { for (const sx of [-1, 1]) { c.p.add(BMAT.fit(), tr(box(1.2, 0.25, 1.2), sx * (x - 0.8), y - 0.1, z)); c.p.add(BMAT.fit(), tr(box(3.4, 0.2, 0.3), sx * (x - 2.9), y - 0.3, z)); searchlights(c, sx * x, y, z, 1.5, 1); } }

// ============================================================================================ Iowa
// Low quarterdeck (about 6 m) and a main deck that rises from abreast turret 2 to a high forecastle (hull sheer in
// the vehicle definition). The superstructure stands on that lower hull as a tall stepped tower: 01 deck house,
// 02 level, then four bridge levels to the fire-control top, so the tower, not the hull, carries the height.
function iowa(c: Ctx) {
  hullAndDeck(c); groundTackle(c, null);
  const O1 = 10.6, O2 = 14.2;
  // 01 level: long, nearly full-width deck house carrying the middle 5"/38 mounts and the 40 mm quads
  level(c, -44, 38, 27, O1, { cf: 5, cb: 3, ports: true });
  // 02 level: forward block (bridge base, 5" mounts 1/2), slim funnel casing amidships, aft block (mounts 5/6)
  level(c, 12, 30, 23, O2, { cf: 3 }, 0, O1 - 0.05);
  level(c, -6, 12, 13, O2, {}, 0, O1 - 0.05);
  level(c, -25.6, -6, 23, O2, { cb: 2 }, 0, O1 - 0.05);
  // stepped bridge tower: 03 and 04 levels, pilot house with wings, navigating bridge, fire-control top
  level(c, 15, 30, 15, 17.4, { cf: 3, ports: true }, 0, O2 - 0.05);
  level(c, 16, 29.8, 13.2, 20.6, { cf: 3, win: true }, 0, 17.35);
  // the pilot-house level stops short of the conning-tower director's rangefinder when it trains abeam
  level(c, 17, 29.6, 12, 23.8, { cf: 2.5, win: true }, 0, 20.55);
  wings(c, 23.8, 28, 6, 3.2);
  level(c, 19, 29, 10, 26.8, { cf: 2, win: true }, 0, 23.75);
  level(c, 25, 31, 5, 29.8, { cf: 1 }, 0, 26.75);
  // armoured conning tower ahead of the bridge, with the forward main-battery director on its roof
  const ct = conningTower(c, 0, O2 - 0.05, 33.5, 3.6, 6.2, true);
  director(c, 0, ct + 0.2, 33.5, 1, 'us');
  // tripod foremast stepped on the navigating bridge, air-search radar on a column above the top platform
  mast(c, 0, 26.8, 21.5, 19, { tripod: true, yards: 2, plat: 2.2, lean: 0.03, radar: true });
  c.bridge = V(0, 25.6, 29.6);
  // two tall raked funnels rising from the 02 level; searchlights round the second
  funnel(c, 0, O2 - 0.05, 7, 6.6, 9.4, 15.6, 0.07);
  funnel(c, 0, O2 - 0.05, -10, 6.6, 9.4, 14.6, 0.07);
  lightSponsons(c, O2 + 7.5, -10, 6.4);
  // mainmast tower behind the second funnel: sky lookout carrying the high 40 mm quad
  level(c, -19.5, -15.5, 4.4, 28.8, { ports: false }, 0, O2 - 0.05);
  mast(c, 0, 28.8, -18.5, 9, { yards: 1, lean: 0.02 });
  // AD slot towers p1/p2 beside the second funnel, aft director, aft tower carrying slot a1
  // (inboard and forward of the aft 5" mounts, so their barrels clear the towers when trained forward)
  for (const sx of [-1, 1]) level(c, -10.8, -7.2, 3.6, 21.8, { ports: false }, sx * 6.6, O2 - 0.05);
  // aft director far enough abaft the mainmast tower that its rangefinder clears the tower when trained fore and aft
  director(c, 0, O2 + 0.3, -23.2, 0.9, 'us');
  level(c, -41, -35, 9, 16.6, { cb: 1.5 }, 0, O1 - 0.05);
  // quad 40 mm tubs on the 01 level (fixed AA mounts), plus 20 mm singles along the main deck
  aaRow(c, 'single20', 13.5, c.dy(55), [55, 60]);
  aaRow(c, 'single20', 13.5, c.dy(-50), [-50, -55]);
  // boats on the 01 roof aft of the middle 5" mounts, stern crane on the low quarterdeck
  boats(c, 10.2, O1, -4.5, 1, 7.5, false);
  boats(c, -10.2, O1, -4.5, 1, 7.5, false);
  crane(c, 0, c.dy(-118), -118, 4.5, 12, Math.PI);
  ladders(c, [[11, O1, O2, 14], [-11, O1, O2, 14], [7, O2, 17.4, 16], [-7, O2, 17.4, 16], [6.2, 17.4, 20.6, 17], [-6.2, 17.4, 20.6, 17], [5.6, 20.6, 23.8, 18], [-5.6, 20.6, 23.8, 18]]);
  return finishShip(c, 'us');
}


// ============================================================================================ Yamato
function yamato(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 46);
  // wave-shaped upper deck, 8.57 m of freeboard amidships (hull sheer table in the vehicle definition)
  const O1 = 12.3;
  level(c, -46, 38, 30, O1, { cf: 6, cb: 4 });
  // raised barbette houses for the 15.5 cm triples fore and aft
  level(c, 26.5, 33.5, 7.5, 19.7, { ports: false }, 0, O1 - 0.05);
  level(c, -39.5, -32.5, 7, 14.7, { ports: false }, 0, O1 - 0.05);
  // pagoda tower: stacked bridge levels tapering to the 15 m rangefinder director
  level(c, 12, 26, 14, 16.1, { cf: 3, win: true }, 0, O1 - 0.05);
  level(c, 13, 25, 11.5, 19.9, { cf: 2.5, win: true }, 0, 16.05);
  level(c, 14, 24.5, 9.5, 23.5, { cf: 2, win: true }, 0, 19.85);
  level(c, 24.5, 27.3, 5, 24.5, { ports: false }, 0, 19.85); // forward AA platform (slot f1)
  level(c, 15, 24, 8, 27.1, { cf: 1.8, win: true }, 0, 23.45);
  wings(c, 27.1, 22.5, 4, 2.6);
  level(c, 16, 23, 7, 30.5, { cf: 1.5, win: true }, 0, 27.05);
  director(c, 0, 30.8, 19.5, 1, 'jp');
  // the Type 21 air-search array stands on the director's roof (its column turns with the director)
  c.radarAt = V(0, 36.1, 19.5);
  c.bridge = V(0, 25.9, 23.8);
  for (const sx of [-1, 1]) platform(c, sx * 10, O1 - 0.05, 12, 23.3, 2.2);
  // the big raked funnel with its searchlight platforms, then the aft tower and mainmast
  funnel(c, 0, O1 - 0.05, -1, 9, 12.5, 15, 0.28, 'none');
  lightSponsons(c, O1 + 8, 2.5, 6.5);
  level(c, -17, -11, 5, 29.3, { ports: false }, 0, O1 - 0.05);
  mast(c, 0, 29.3, -14, 8, { yards: 1, lean: 0.02 });
  level(c, -25, -19, 7, 16.5, { ports: false }, 0, O1 - 0.05);
  director(c, 0, 16.8, -22.6, 0.65, 'jp');
  aaRow(c, 'triple25', 13.5, O1, [6, -8]);
  aaRow(c, 'triple25', 14.5, c.dy(-52), [-52]);
  boats(c, 10, O1, -4, 1, 8, false); boats(c, -10, O1, -4, 1, 8, false);
  // aircraft deck at the stern: two catapults and the big crane
  for (const sx of [-1, 1]) catapult(c, sx * 9, c.dy(-104) + 0.3, -104, 19, sx * 0.35);
  crane(c, 0, c.dy(-120), -120, 5, 14, Math.PI);
  ladders(c, [[13.5, c.dy(10), O1, 0], [-13.5, c.dy(10), O1, 0], [6, O1, 16.1, 20], [-6, O1, 16.1, 20]]);
  return finishShip(c, 'jp');
}

// ============================================================================================ Bismarck
function bismarck(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 58);
  // flush deck with 5.7 m of freeboard amidships (hull sheer table in the vehicle definition)
  const O1 = 9.1, O2 = 12.0;
  level(c, -48, 52, 30, O1, { cf: 5, cb: 4 });
  level(c, -36, 45.6, 18, O2, { cf: 3, cb: 2 }, 0, O1 - 0.05);
  // armoured conning tower with the forward command post's rangefinder cupola, far enough ahead of the bridge
  // that the 8.4 m rangefinder clears it trained abeam
  const ct = conningTower(c, 0, O2 - 0.05, 41.4, 3.6, 4.5, true);
  director(c, 0, ct + 0.2, 41.4, 0.8, 'de');
  level(c, 26, 38, 14, 15.6, { cf: 3, win: true }, 0, O2 - 0.05);
  level(c, 28, 37, 11, 19.2, { cf: 2.5, win: true }, 0, 15.55);
  wings(c, 19.2, 34, 5.5, 2.8);
  // tower mast with the foretop rangefinder cupola on its roof and the air-search array above that; the AA
  // position (slot f1) stands on a block ahead of the tower
  level(c, 27, 33, 6, 28.0, { cf: 1.5, ports: false }, 0, 19.15);
  level(c, 33.3, 37.3, 6, 22.2, { ports: false }, 0, 19.15);
  director(c, 0, 28.3, 30, 0.9, 'de');
  c.radarAt = V(0, 28.3 + 4.4 * 0.9 + 0.4, 30);
  // pole mast with signal yards abaft the tower, clear of the foretop rangefinder's sweep
  mast(c, 0, O2 - 0.05, 24.5, 18.6, { yards: 2, lean: 0.03 });
  c.bridge = V(0, 18.2, 36.6);
  for (const sx of [-1, 1]) platform(c, sx * 9, O2 - 0.05, 18, 19.0, 2.2);
  // single large capped funnel with flak platforms abaft it
  funnel(c, 0, O2 - 0.05, 4, 9, 13, 12, 0.02, 'hood');
  for (const sx of [-1, 1]) platform(c, sx * 7, O2 - 0.05, -2, 17.0, 2.0);
  // hangar with the athwartships catapult ahead of it, mainmast on the hangar roof
  level(c, -24, -12, 16, 15.8, { ports: false }, 0, O2 - 0.05);
  for (const sx of [-1, 1]) c.p.add(MAT.dark(), tr(box(0.06, 3, 5), sx * 8.02, O2 + 1.5, -18));
  catapult(c, 0, O2, -7.5, 30, Math.PI / 2);
  mast(c, 0, 15.8, -18, 16, { yards: 2, lean: 0.03 });
  // aft superstructure with the aft director and slot a1
  level(c, -40, -26, 12, 17.0, { cb: 2 }, 0, O2 - 0.05);
  director(c, 0, 17.3, -29.5, 0.8, 'de');
  boats(c, 13.4, O1, -19, 1, 7, false); boats(c, -13.4, O1, -19, 1, 7, false);
  crane(c, 9.5, O2 - 0.05, -27, 4, 10, Math.PI / 2); crane(c, -9.5, O2 - 0.05, -27, 4, 10, -Math.PI / 2);
  aaRow(c, 'single20', 14.5, c.dy(66), [66]);
  ladders(c, [[9.2, O1, O2, 30], [-9.2, O1, O2, 30], [6.5, O2, 15.6, 30], [-6.5, O2, 15.6, 30]]);
  return finishShip(c, 'de');
}

// ============================================================================================ Richelieu
function richelieu(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 52);
  const O1 = 13.8;
  level(c, -46, 36, 26, O1, { cf: 5, cb: 3 });
  // tower bridge: conning tower, stacked bridge levels, superimposed rangefinders
  conningTower(c, 0, O1 - 0.05, 31, 3.2, 4.4, true);
  level(c, 16, 29, 13, 17.4, { cf: 3, win: true }, 0, O1 - 0.05);
  level(c, 17, 28, 10, 21, { cf: 2.5, win: true }, 0, 17.35);
  level(c, 18, 27, 9, 24.6, { cf: 2, win: true }, 0, 20.95);
  wings(c, 24.6, 25, 4.5, 2.4);
  // director house standing on the conning tower's roof, far enough forward that the rangefinder clears the tower
  level(c, 28.3, 31.3, 5, 24.6, { ports: false }, 0, 18.4);
  director(c, 0, 24.9, 29.8, 0.85, 'fr');
  level(c, 19, 26, 7, 27.6, { cf: 1.5, win: true }, 0, 24.55);
  level(c, 21, 26, 5, 30.8, { ports: false }, 0, 27.55);
  c.bridge = V(0, 26.4, 26);
  for (const sx of [-1, 1]) platform(c, sx * 9, O1 - 0.05, 6, 21.8, 2.2);
  // the "mack": funnel uptake raked steeply aft with the mast stepped on its cap
  funnel(c, 0, O1 - 0.05, -6, 8, 10, 14, 0.55, 'hood');
  c.p.add(c.camo, tr(box(6, 0.4, 5), 0, O1 + 14.6, -14.2), 0xdddddd);
  mast(c, 0, O1 + 14.8, -14.5, 10, { yards: 2, lean: 0.02, radar: true });
  // aft superstructure: AA tower and the aft director
  level(c, -44, -24, 13, 19.8, { cb: 2 }, 0, O1 - 0.05);
  level(c, -35.2, -29.2, 5.5, 22.8, { ports: false }, 0, 19.75);
  director(c, 0, 20.1, -25.8, 0.7, 'fr');
  boats(c, 11, O1, -2, 1, 7, false); boats(c, -11, O1, -2, 1, 7, false);
  // quarterdeck hangar, twin catapults and crane
  level(c, -97, -85, 14, c.dy(-90) + 5.5);
  for (const sx of [-1, 1]) catapult(c, sx * 8, c.dy(-106) + 0.3, -106, 20, sx * 0.9);
  crane(c, 0, c.dy(-82), -82, 4, 11, Math.PI);
  aaRow(c, 'single20', 13, c.dy(58), [58]);
  ladders(c, [[6.5, O1, 17.4, 22], [-6.5, O1, 17.4, 22]]);
  return finishShip(c, 'fr');
}

// ============================================================================================ King George V
function kgv(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 52);
  const O1 = 12.4, O2 = 15.8;
  level(c, -34, 36, 27, O1, { cf: 5, cb: 3 });
  level(c, -30, 36, 16, O2, { cf: 3, cb: 2 }, 0, O1 - 0.05);
  conningTower(c, 0, O2 - 0.05, 33.5, 2.6, 4);
  level(c, 21, 31, 13, 19.4, { cf: 3, win: true }, 0, O2 - 0.05);
  level(c, 21.6, 30.5, 10, 23, { cf: 2.5, win: true }, 0, 19.35);
  wings(c, 23, 29, 5, 2.6);
  level(c, 21.8, 29, 8, 26, { cf: 2, win: true }, 0, 22.95);
  // main director between the sky lookout (slot f1) ahead and the tripod foremast, stepped on the 02 deck behind
  // the bridge, so neither is inside the director's sweep
  director(c, 0, 26.3, 23.35, 1, 'uk');
  platform(c, 0, 25.95, 28, 28.8, 1.8);
  mast(c, 0, O2 - 0.05, 20.3, 23.2, { tripod: true, yards: 2, plat: 1.8, lean: 0.04, radar: true });
  c.bridge = V(0, 24.8, 30.4);
  // two upright funnels, pom-pom platforms, hangars either side between the funnels
  funnel(c, 0, O2 - 0.05, 12, 6.2, 8.5, 13, 0.03);
  funnel(c, 0, O2 - 0.05, -10, 6.2, 8.5, 13, 0.03);
  for (const sx of [-1, 1]) platform(c, sx * 6, O2 - 0.05, 8, 19.8, 2.2);
  for (const sx of [-1, 1]) { level(c, -6.5, 2, 5.6, 20.8, { ports: false }, sx * 5.2, O2 - 0.05); c.p.add(MAT.dark(), tr(box(4.6, 3.6, 0.06), sx * 5.2, O2 + 1.8, 2.02)); }
  for (const sx of [-1, 1]) crane(c, sx * 6.5, O2 - 0.05, 5, 4, 10, sx * Math.PI / 2);
  for (const sx of [-1, 1]) platform(c, sx * 6, O2 - 0.05, -24, 17.8, 2.2);
  mast(c, 0, O2 - 0.05, -21.5, 18, { tripod: true, yards: 2, lean: 0.04 });
  // aft superstructure with the aft director and slot a1
  level(c, -41, -31, 9, 18.8, { cb: 2 }, 0);
  director(c, 0, O2 + 0.3, -27.5, 0.8, 'uk');
  boats(c, 5.8, O2 - 0.05, -17, 1, 6.5, false); boats(c, -5.8, O2 - 0.05, -17, 1, 6.5, false);
  aaRow(c, 'single20', 13, c.dy(54), [54]);
  ladders(c, [[8.2, O1, O2, 18], [-8.2, O1, O2, 18], [6.2, O2, 19.4, 24], [-6.2, O2, 19.4, 24]]);
  return finishShip(c, 'uk');
}

// ============================================================================================ South Dakota
function sodak(c: Ctx) {
  hullAndDeck(c); groundTackle(c, null);
  const O1 = 14.4;
  level(c, -24, 25.5, 27, O1, { cf: 5, cb: 3 });
  conningTower(c, 0, O1 - 0.05, 23, 3.6, 5);
  level(c, 10, 22, 14, 18, { cf: 3, win: true }, 0, O1 - 0.05);
  level(c, 12, 21, 11, 21.6, { cf: 2.5, win: true }, 0, 17.95);
  wings(c, 21.6, 19.5, 5.5, 2.4);
  level(c, 13, 20, 8.5, 24.8, { cf: 2, win: true }, 0, 21.55);
  level(c, 19, 25, 5, 27.8, { ports: false }, 0, 19.55);
  // director between the tower (slot f1 on its roof) and the mast, which steps on the 03 roof abaft the bridge
  director(c, 0, 25.1, 15.3, 0.9, 'us');
  mast(c, 0, 17.95, 11.2, 16.6, { yards: 2, plat: 1.8, lean: 0.02, radar: true });
  c.bridge = V(0, 23.6, 20);
  funnel(c, 0, O1 - 0.05, 0, 8.5, 11, 12, 0.05);
  for (const sx of [-1, 1]) platform(c, sx * 8, O1 - 0.05, 0, 21.8, 2.0);
  level(c, -12, -8, 4, 24.8, { ports: false }, 0, O1 - 0.05);
  mast(c, 0, 24.8, -10, 7, { yards: 1, lean: 0.02 });
  level(c, -33, -14, 11, 17.8, { cb: 2 }, 0);
  director(c, 0, 18.1, -18, 0.8, 'us');
  for (const sx of [-1, 1]) catapult(c, sx * 8, c.dy(-92) + 0.3, -92, 18, sx * 0.8);
  // stern crane with its boom stowed forward over the catapults (pointing aft it hung 6 m past the stern)
  crane(c, 0, c.dy(-99), -99, 4, 12, 0);
  aaRow(c, 'single20', 13, c.dy(44), [44, 48]);
  aaRow(c, 'single20', 13, c.dy(-40), [-40, -44]);
  ladders(c, [[7.2, O1, 18, 12], [-7.2, O1, 18, 12]]);
  return finishShip(c, 'us');
}

// ============================================================================================ Vanguard
function vanguard(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 56);
  const O1 = 12.6, O2 = 16;
  level(c, -34, 38, 27, O1, { cf: 5, cb: 3 });
  level(c, -32, 36, 16, O2, { cf: 3, cb: 2 }, 0, O1 - 0.05);
  conningTower(c, 0, O2 - 0.05, 34, 2.6, 3.8);
  level(c, 20, 32, 13, 19.6, { cf: 3, win: true }, 0, O2 - 0.05);
  level(c, 21, 31, 10.5, 23.2, { cf: 2.5, win: true }, 0, 19.55);
  wings(c, 23.2, 29.5, 5.2, 2.8);
  level(c, 22, 30, 8, 26.4, { cf: 2, win: true }, 0, 23.15);
  director(c, 0, 26.7, 24.25, 1, 'uk');
  platform(c, 0, 26.35, 28.4, 29.8, 1.8);
  mast(c, 0, 23.15, 21, 17, { tripod: true, yards: 2, plat: 1.8, lean: 0.04, radar: true });
  c.bridge = V(0, 25, 30.4);
  funnel(c, 0, O2 - 0.05, 10, 6.4, 8.8, 14, 0.04, 'hood');
  funnel(c, 0, O2 - 0.05, -11, 6.4, 8.8, 14, 0.04, 'hood');
  for (const sx of [-1, 1]) { platform(c, sx * 7, O2 - 0.05, 6, 19.2, 2.0); platform(c, sx * 8, O2 - 0.05, -6, 21.2, 2.2); platform(c, sx * 6.5, O2 - 0.05, -24, 18.2, 2.0); }
  for (const sx of [-1, 1]) crane(c, sx * 7, O2 - 0.05, 1, 4, 10, sx * Math.PI / 2);
  mast(c, 0, O2 - 0.05, -21, 15, { tripod: true, yards: 2, lean: 0.04 });
  level(c, -41, -30, 10, 19.2, { cb: 2 }, 0);
  director(c, 0, 19.5, -32, 0.8, 'uk');
  boats(c, 5.5, O2 - 0.05, -18.5, 1, 6, false); boats(c, -5.5, O2 - 0.05, -18.5, 1, 6, false);
  aaRow(c, 'single20', 13, c.dy(56), [56]);
  aaRow(c, 'twin40', 12.5, c.dy(-42), [-42]);
  ladders(c, [[8.2, O1, O2, 18], [-8.2, O1, O2, 18], [6.2, O2, 19.6, 24], [-6.2, O2, 19.6, 24]]);
  return finishShip(c, 'uk');
}

// ============================================================================================ Littorio
function littorio(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 50);
  const O1 = 13.4, O2 = 17.2;
  level(c, -46, 34, 26, O1, { cf: 5, cb: 3 });
  level(c, -38, 32, 13, O2, { cf: 3, cb: 2 }, 0, O1 - 0.05);
  // the cylindrical command tower with its bridge wrapped round the front and stacked directors
  level(c, 18, 33, 12, 20.8, { cf: 3.5, win: true }, 0, O2 - 0.05);
  wings(c, 20.8, 30, 6, 2.4);
  c.p.add(c.camo, tr(cylY(3.0, 3.4, 31.2 - 20.75, 24), 0, 20.75 + (31.2 - 20.75) / 2, 24), 0xffffff);
  for (const y of [24.4, 28]) { c.p.add(c.camo, tr(cylY(3.7, 3.7, 0.3, 24), 0, y, 24), 0xdddddd); rail(c, ellipsePts(0, 24, 3.55, 3.55, 16), y + 0.15, true, 0.9); }
  c.p.add(MAT.lens(), tr(cylY(3.42, 3.42, 0.8, 24, true), 0, 22.2, 24));
  c.p.add(c.camo, tr(cylY(3.6, 3.6, 0.35, 24), 0, 31.0, 24), 0xdddddd);
  // director forward of the command tower, clear of it and its galleries when the rangefinders train abeam
  level(c, 29, 33, 5, 24.6, { ports: false }, 0, 20.75);
  director(c, 0, 24.9, 31, 0.9, 'it');
  mast(c, 0, 20.75, 18.5, 14, { yards: 2, plat: 1.6, lean: 0.03, radar: true });
  c.bridge = V(0, 22.2, 27.5);
  funnel(c, 0, O2 - 0.05, 7, 6.5, 8, 9, 0.06, 'hood');
  funnel(c, 0, O2 - 0.05, -8, 6.5, 8, 9, 0.06, 'hood');
  for (const sx of [-1, 1]) platform(c, sx * 7.5, O2 - 0.05, 0, 21.8, 2.0);
  mast(c, 0, O2 - 0.05, -16, 16, { tripod: true, yards: 2, lean: 0.03 });
  director(c, 0, O2 + 0.3, -27, 0.75, 'it');
  level(c, -36.5, -31.5, 5, 22.2, { ports: false }, 0, O2 - 0.05);
  level(c, -43, -38, 7, 18.8, { ports: false }, 0, O1 - 0.05);
  for (const sx of [-1, 1]) for (const z of [16.8, -17]) boats(c, sx * 11, O1, z, 1, 7, false);
  catapult(c, 0, c.dy(-98) + 0.3, -98, 20, 0);
  for (const sx of [-1, 1]) crane(c, sx * 8, c.dy(-110), -110, 4, 10, Math.PI);
  aaRow(c, 'twin40', 13, c.dy(52), [52]);
  ladders(c, [[6.7, O1, O2, 14], [-6.7, O1, O2, 14]]);
  return finishShip(c, 'it');
}

// ============================================================================================ Montana (unbuilt)
function montana(c: Ctx) {
  hullAndDeck(c); groundTackle(c, null);
  const O1 = 14.6, O2 = 18;
  level(c, -44, 50, 30, O1, { cf: 6, cb: 3 });
  level(c, 26, 44, 25, O2, { cf: 3 }, 0, O1 - 0.05);
  level(c, -18, 26, 15, O2, {}, 0, O1 - 0.05);
  level(c, -30, -18, 25, O2, { cb: 2 }, 0, O1 - 0.05);
  const ct = conningTower(c, 0, O2 - 0.05, 46.5, 3.6, 5, true);
  director(c, 0, ct + 0.2, 46.5, 1, 'us');
  level(c, 30, 44, 15, 21.2, { cf: 3, win: true }, 0, O2 - 0.05);
  level(c, 31, 42.6, 12, 24.4, { cf: 2.5, win: true }, 0, 21.15);
  wings(c, 24.4, 41, 6, 3.2);
  level(c, 32, 42, 10, 27.4, { cf: 2, win: true }, 0, 24.35);
  level(c, 35.5, 40.5, 5, 30.2, { cf: 1 }, 0, 27.35);
  mast(c, 0, 27.4, 33.5, 18, { tripod: true, yards: 2, plat: 2.2, lean: 0.03, radar: true });
  c.bridge = V(0, 26.2, 41.6);
  funnel(c, 0, O2 - 0.05, 14, 6.8, 9.5, 13, 0.07);
  funnel(c, 0, O2 - 0.05, -10, 6.8, 9.5, 12, 0.07);
  lightSponsons(c, O2 + 6.5, -10, 6.6);
  for (const sx of [-1, 1]) platform(c, sx * 7.5, O2 - 0.05, -2, 24.8, 2.2);
  level(c, -22, -18, 4.4, 28.8, { ports: false }, 0, O2 - 0.05);
  mast(c, 0, 28.8, -20.5, 9, { yards: 1, lean: 0.02 });
  director(c, 0, O2 + 0.3, -26, 0.9, 'us');
  level(c, -41, -35, 9, 20.4, { cb: 1.5 }, 0, O1 - 0.05);
  boats(c, 13.5, O1, -4, 1, 6, false); boats(c, -13.5, O1, -4, 1, 6, false);
  crane(c, 0, c.dy(-125), -125, 4.5, 12, Math.PI);
  aaRow(c, 'single20', 15, c.dy(74), [74, 78]);
  aaRow(c, 'single20', 15, c.dy(-66), [-66, -70]);
  ladders(c, [[12.4, O1, O2, 28], [-12.4, O1, O2, 28], [7.4, O2, 21.2, 32], [-7.4, O2, 21.2, 32]]);
  return finishShip(c, 'us');
}

// ============================================================================================ H-39 (unbuilt)
function h39(c: Ctx) {
  hullAndDeck(c); groundTackle(c, 62);
  const O1 = 13.4, O2 = 17;
  level(c, -50, 58, 32, O1, { cf: 6, cb: 4 });
  level(c, -40, 44, 19, O2, { cf: 3, cb: 2 }, 0, O1 - 0.05);
  const ct = conningTower(c, 0, O2 - 0.05, 48, 3.4, 4.4, true);
  director(c, 0, ct + 0.2, 48, 0.8, 'de');
  level(c, 34, 46, 15, 20.6, { cf: 3, win: true }, 0, O2 - 0.05);
  level(c, 36, 43.6, 12, 24.2, { cf: 2.5, win: true }, 0, 20.55);
  wings(c, 24.2, 43, 6, 2.8);
  // as on Bismarck: foretop cupola and air-search array on the tower, AA position (slot f1) on the block ahead
  level(c, 31, 37, 6, 33.8, { cf: 1.5, ports: false }, 0, 24.15);
  level(c, 38, 42, 6, 27.4, { ports: false }, 0, 24.15);
  director(c, 0, 34.1, 34, 0.9, 'de');
  c.radarAt = V(0, 34.1 + 4.4 * 0.9 + 0.4, 34);
  mast(c, 0, O2 - 0.05, 28.4, 22, { yards: 2, lean: 0.03 });
  c.bridge = V(0, 23.2, 43.2);
  for (const sx of [-1, 1]) platform(c, sx * 9, O2 - 0.05, 24, 23.8, 2.2);
  funnel(c, 0, O2 - 0.05, 6, 9.5, 14, 13, 0.03, 'hood');
  for (const sx of [-1, 1]) { platform(c, sx * 7, O2 - 0.05, -4, 22, 2.0); crane(c, sx * 8, O2 - 0.05, 12, 4.5, 11, sx * Math.PI / 2); }
  level(c, -30, -16, 16, 21, { ports: false }, 0, O2 - 0.05);
  for (const sx of [-1, 1]) c.p.add(MAT.dark(), tr(box(0.06, 3, 5), sx * 8.02, O2 + 1.5, -23));
  catapult(c, 0, O2, -9, 30, Math.PI / 2);
  mast(c, 0, 21, -23, 15, { yards: 2, lean: 0.03 });
  level(c, -43, -31, 12, 22, { cb: 2 }, 0, O1 - 0.05);
  director(c, 0, 22.3, -34.5, 0.8, 'de');
  boats(c, 6.5, O2 - 0.05, 30, 1, 6, false); boats(c, -6.5, O2 - 0.05, 30, 1, 6, false);
  aaRow(c, 'single20', 15.5, c.dy(76), [76]);
  ladders(c, [[9.7, O1, O2, 36], [-9.7, O1, O2, 36], [7.6, O2, 20.6, 38], [-7.6, O2, 20.6, 38]]);
  return finishShip(c, 'de');
}

const LAYOUTS: Record<string, (c: Ctx) => ShipModel> = { iowa, yamato, bismarck, richelieu, kgv, sodak, vanguard, littorio, montana, h39 };

export function hasBattleshipLayout(def: VehicleDef) { return def.cls === 'battleship' && !!LAYOUTS[def.shape.kind as string]; }
export function buildBattleship(def: VehicleDef): ShipModel { return LAYOUTS[def.shape.kind as string](newCtx(def)); }

void block; void cylX; void cylZ; void rod; void tub; void BMAT;
