import { finishMirage } from './m2000Finish';
import { finishRafaleM } from './rafaleMFinish';
import { eagleFinish, eagleSeal, eagleSideMark } from './eagleAExterior';
import { finishF5e } from './f5eFinish';
import { finishF35A } from './f35aFinish';
import { finishF4E } from './f4eFinish';
import {ownershipPlate,sovietCabins} from './ownershipPlate';
import {heritageModels,heritageFinish} from './heritageArt';
import {heritageJet} from '../heritageCatalog';
import {t4Art} from './t4Art';
import {rotorCard} from './rotorPaint';
import {heronAftPanels} from './heronAftPanels';
import { eagleExFinish } from './eagleExFinish';
import {heronLowerCasing,heronSaddle} from './heronSculpt';
import {heronBellyFinish} from './heronBellyFinish';
import {heronObserverGlass} from './heronObserverGlass';
import {heavyEast} from './heavyEast';
import {heavyWest} from './heavyWest';
import {b1aFixedArt,b1aGlazing,b1aFinArt,b1aWingArt,b1aNoseEnd,b1aNosePaint,b1aWindowFrame} from './b1aPortrait';
// Procedural fighter aircraft built from per-type airframe specifications: a lofted fuselage from measured
// cross-sections, opaque cheek artwork, airfoil-section wings split into fixed panels
// and hinged control surfaces, all-moving tails and canards, convergent-divergent nozzles, a framed bubble
// canopy with a cockpit inside, retractable landing gear with doors, pylons and stores. +z is forward; the
// aircraft origin sits gearHeight(def) above the ground when the gear is down (1.9 m unless the type says otherwise).
import * as THREE from 'three';
import { VehicleDef } from '../../shared/vehicles';
import { gearHeight } from '../../shared/physics';
import { MAT, M, Part, box, cylX } from './kit';
import {paintTernWheel} from './ternWheelArt';
import { f22Engine, gearLegs, nozzleShell, oldJetShell, pipeRims } from './nozzleShell';
import { airFinish, finArtwork, flatTrim, ringTrim, groupFixedPaint, darkCard } from './airFinish';
import { Brushwork, dot } from './studioBrush';
import { paintCheek } from './airMouthArt';
import { Planform, Station, cutTris, flat, hingeFrame, hub, latheZ, loftBody, pfPoint, ringPoint, rod, sampleStation, st, tyre, wingPatch } from './airkit';
import { skinMaterial } from './skins';
import { legLayout, legDetail, doorDetail, wick } from './airGearDetail';
import { typhoonMainWell } from './typhoonMainWell';
import { AIR_HP } from '../../shared/armory';
import { hazeMaterial } from './haze';
import type { GlowSpec } from './glow';
import type { Seat } from './stores';
import { fitHook } from './practiceCarrierArt';
import {wingArtGroup,wingArtSide} from './wingArtFixture';
import { idleInstruments, PANEL_ID } from './flightPanel';
import { finishGripen, gripenHub } from './gripenFinish';
import { su35WindscreenSeal, su35GlassTint, su35Glaze } from './su35CanopyArt';
import { buildJet as buildNewJetExterior } from '../ext/newjets/buildJet.js';
import {serviceBays,windscreen} from './serviceBays';
import { finishF20 } from './f20Finish';
import { studies } from '../restoredJets';
import { glbJets, glbSeat, glbShell, isGlbJet } from './glbJets';
import { SPECS as NEW_JET_SPECS } from '../ext/newjets/specs.js';
import { SPECS as COLD_WAR_SPECS } from '../ext/coldwar/specs.js';
import { airframeDetailOn, prepareAirframeDetail } from './airframeSkin';
import { f16aExterior } from './f16aExterior';


/** Intake / pod rows: [f, x, y, halfWidth, top, bottom, n]. */
type Row = [number, number, number, number, number, number, number?];
const rows = (r: Row[]): Station[] => r.map(([f, x, y, w, t, b, n]) => ({ f, x, y, w, t, b, n: n ?? 2.6, nb: n ?? 2.6 }));

/** A lifting surface in metres: span stations x0 (root) -> x1 (tip), leading edge le (metres aft of the nose), chords. */
interface Surf { x0: number; x1: number; le0: number; le1: number; c0: number; c1: number; y0?: number; y1?: number; tc?: number; tcTip?: number; kinks?: [number, number, number][] }
interface WingS extends Surf {
  ail?: [number, number, number]; flap?: [number, number, number]; elevon?: [number, number, number][];
  /** outer panel folded up (or down) about the root chord line by this angle (F-4 outer wing) */
  crank?: number;
  /** variable sweep: pivot (x, metres aft of nose) and sweep range in radians, panel built at the minimum sweep */
  swing?: { px: number; pz: number; min: number; max: number };
}
interface FinS { x: number; y: number; le0: number; le1: number; c0: number; c1: number; h: number; cant: number; tc?: number; rud?: [number, number, number]; allMoving?: boolean }
interface StabS extends Surf { pivot?: number }
interface IntakeS { rows: Row[]; rake?: number; fan?: number; cone?: boolean; splitter?: boolean; ramp?: boolean }
interface NozS { x: number; y: number; zf: number; r: number; len: number; kind: 'round' | 'rect' | 'tvc' }
interface CanS { zf0: number; zf1: number; w: number; h: number; bows: number[]; gold?: boolean; seats: number; side?: boolean; ySill?: number; frameless?: boolean }
interface GearS { nose: { zf: number; r: number; twin?: boolean; back?: boolean }; main: { x: number; zf: number; r: number; tandem?: boolean; mode: 'fwd' | 'back' | 'in'; y?: number } }
interface HP { x: number; zf: number; y?: number; kind: 'tip' | 'wing' | 'fus' | 'belly' }
/**
 * A speed-brake panel hinged at its front edge: hinge station zf (m from the nose), length and width (m), and how far
 * it opens (rad). Without `x` it lies on the fuselage skin at `rot` round the body (0 on top, pi underneath, +/-pi/2
 * on the sides; pair adds the mirror image). With `x` it lies on the airframe surface found by a ray at that lateral
 * offset (both sides), on the `face` it is named for: under a wing or an intake duct, or on top of a wing.
 */
interface BrakeS { zf: number; len: number; w: number; rot: number; open: number; pair?: boolean; x?: number; face?: 'up' | 'down' }
export interface AirSpec {
  L: number; body: Station[]; pods?: Row[][]; intakes: IntakeS[]; wings: WingS[]; lex?: Surf; stab?: StabS; canard?: StabS; levcon?: StabS;
  fins: FinS[]; ventral?: FinS; noz: NozS[]; canopy: CanS; gear: GearS; hp: HP[]; probe?: [number, number, number]; irst?: boolean;
  /** nose-tip probe length in metres (0: no nose boom); 0.9 m pitot boom when not given */
  pitot?: number;
  /** speed-brake panels (types that have them; the others split their control surfaces instead) */
  brakes?: BrakeS[];
  stinger?: Station[]; insignia: 'usa' | 'rus' | 'chn' | 'fra' | 'eu' | 'swe'; lowVis?: boolean; stealth?: boolean;
}

/**
 * The spec stretched along its length by f: every station in metres from the nose (leading edges, chords, nozzles,
 * canopy, gear, hardpoints, brakes) and the overall length. Body and intake stations are fractions of the length and
 * follow on their own; spans, heights, radii and nozzle petal lengths are unchanged.
 */
function stretchZ(s: AirSpec, f: number): AirSpec {
  const surf = <T extends Surf | FinS | undefined>(w: T): T => (w ? { ...w, le0: w.le0 * f, le1: w.le1 * f, c0: w.c0 * f, c1: w.c1 * f, ...('kinks' in w && w.kinks ? { kinks: w.kinks.map(([x, le, c]) => [x, le * f, c * f]) } : {}) } : w);
  return {
    ...s, L: s.L * f,
    wings: s.wings.map((w) => ({ ...surf(w), ...(w.swing ? { swing: { ...w.swing, pz: w.swing.pz * f } } : {}) })),
    lex: surf(s.lex), stab: surf(s.stab), canard: surf(s.canard), levcon: surf(s.levcon), fins: s.fins.map(surf), ventral: surf(s.ventral),
    noz: s.noz.map((n) => ({ ...n, zf: n.zf * f })),
    canopy: { ...s.canopy, zf0: s.canopy.zf0 * f, zf1: s.canopy.zf1 * f },
    gear: { nose: { ...s.gear.nose, zf: s.gear.nose.zf * f }, main: { ...s.gear.main, zf: s.gear.main.zf * f } },
    hp: s.hp.map((h) => ({ ...h, zf: h.zf * f })),
    brakes: s.brakes?.map((b) => ({ ...b, zf: b.zf * f, len: b.len * f })),
  };
}

// ---------------------------------------------------------------------------------------------- airframes
// Dimensions follow published three-view drawings of each type (overall length, span, wing sweep, tail
// layout, intake and nozzle positions), simplified to a few cross-sections per airframe.

const F16: AirSpec = {
  L: 15.0, insignia: 'usa',
  body: st([[0, .02, .02, .02, 2, -.05], [.04, .2, .2, .2, 2, -.05], [.1, .36, .34, .36, 2, -.02], [.17, .44, .46, .45, 2.2], [.25, .5, .56, .48, 2.4], [.33, .56, .62, .5, 2.6], [.42, .66, .6, .5, 2.8], [.52, .74, .56, .55, 3], [.65, .72, .52, .58, 2.8], [.78, .66, .5, .6, 2.6], [.9, .58, .46, .55, 2.4], [.97, .52, .43, .5, 2.2], [1, .5, .42, .48, 2.2]]),
  intakes: [{ rows: [[.29, 0, -.92, .5, .3, .34, 3], [.38, 0, -.84, .5, .36, .34, 3], [.5, 0, -.62, .45, .3, .3, 2.8], [.64, 0, -.35, .35, .22, .2, 2.6]], rake: .35, fan: 2.6 }],
  lex: { x0: .45, x1: 1.25, le0: 3.9, le1: 7.3, c0: 4.2, c1: .7, y0: .02, y1: .02, tc: .03, kinks: [[.5, 5.6, 2.6]] },
  wings: [{ x0: .7, x1: 4.7, le0: 7.3, le1: 10.82, c0: 4.57, c1: 1.05, y0: 0, y1: 0, tc: .04, ail: [.12, .62, .72], flap: [.12, .62, .72] }],
  stab: { x0: .7, x1: 2.85, le0: 12.5, le1: 14.2, c0: 2.1, c1: .85, y0: -.05, y1: -.42, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .38, le0: 10.3, le1: 12.9, c0: 3.8, c1: 1.2, h: 2.6, cant: 0, tc: .05, rud: [.08, .82, .68] }],
  ventral: { x: .5, y: -.4, le0: 11.4, le1: 11.9, c0: 1.4, c1: .8, h: .62, cant: .55, tc: .05 },
  noz: [{ x: 0, y: -.02, zf: 15.0, r: .46, len: 1.15, kind: 'round' }],
  canopy: { zf0: 2.9, zf1: 6.2, w: .44, h: .62, bows: [.72], seats: 1, frameless: true },
  gear: { nose: { zf: 4.75, r: .27 }, main: { x: 1.18, zf: 8.8, r: .36, mode: 'fwd' } },
  hp: [{ x: 4.95, zf: 10.6, kind: 'tip' }, { x: 3.9, zf: 9.7, kind: 'wing' }, { x: 2.9, zf: 9.2, kind: 'wing' }, { x: 1.95, zf: 8.8, kind: 'wing' }, { x: 0, zf: 8.4, kind: 'belly' }],
};

const F22: AirSpec = {
  L: 18.9, insignia: 'usa', lowVis: true, stealth: true,
  body: st([[0, .02, .02, .02, 1.6, -.1], [.05, .34, .22, .25, 1.6, -.1], [.12, .58, .42, .4, 1.7, -.05], [.2, .76, .56, .48, 1.8], [.3, 1.05, .62, .55, 2], [.4, 1.7, .6, .6, 2.4], [.5, 1.95, .62, .62, 2.8], [.62, 1.9, .6, .62, 3], [.75, 1.7, .52, .6, 3], [.88, 1.55, .42, .5, 3], [.96, 1.45, .3, .4, 3], [1, 1.4, .25, .35, 3]]),
  intakes: [{ rows: [[.31, 1.48, -.25, .5, .55, .5, 1.7], [.42, 1.42, -.25, .55, .55, .55, 1.9], [.55, 1.22, -.2, .5, .5, .5, 2.1], [.68, .9, -.15, .45, .45, .45, 2.2]], rake: .55, fan: 3.4 }],
  wings: [{ x0: 1.4, x1: 6.78, le0: 7.01, le1: 11.86, c0: 8.16, c1: 1.67, y0: -.05, y1: -.15, tc: .045, ail: [.55, .95, .78], flap: [.08, .52, .78] }],
  stab: { x0: 1.6, x1: 4.3, le0: 15.1, le1: 17.5, c0: 3.1, c1: 1.1, y0: -.08, y1: -.08, tc: .04, pivot: .4 },
  fins: [{ x: 1.65, y: .35, le0: 13.0, le1: 14.3, c0: 3.9, c1: 1.6, h: 2.95, cant: .49, tc: .05, rud: [.1, .75, .72] }],
  noz: [{ x: .64, y: -.05, zf: 18.2, r: .5, len: 1.4, kind: 'rect' }],
  canopy: { zf0: 3.3, zf1: 7.1, w: .5, h: .66, bows: [], gold: true, seats: 1, frameless: true },
  gear: { nose: { zf: 4.4, r: .3 }, main: { x: 1.55, zf: 11.0, r: .42, mode: 'in' } },
  hp: [],
};

const F35: AirSpec = {
  L: 15.7, insignia: 'usa', lowVis: true, stealth: true,
  body: st([[0, .02, .02, .02, 1.7, -.1], [.06, .3, .25, .25, 1.7, -.1], [.14, .52, .45, .38, 1.8, -.05], [.24, .72, .6, .5, 2], [.34, 1.0, .72, .6, 2.2], [.45, 1.45, .76, .68, 2.6], [.58, 1.6, .74, .7, 2.8], [.72, 1.45, .66, .68, 2.6], [.85, 1.0, .56, .6, 2.2], [.95, .72, .5, .52, 2], [1, .64, .48, .5, 2]]),
  intakes: [{ rows: [[.3, 1.02, -.05, .45, .5, .42, 1.7], [.4, 1.02, -.05, .48, .52, .45, 1.9], [.52, .9, -.05, .45, .48, .45, 2.1], [.64, .7, -.05, .4, .42, .4, 2.2]], rake: .4, fan: 3.0 }],
  wings: [{ x0: 1.3, x1: 5.35, le0: 7.165, le1: 9.748, c0: 5.644, c1: 1.411, y0: -.05, y1: -.1, tc: .045, ail: [.5, .95, .72], flap: [.1, .48, .74] }],
  stab: { x0: 1.2, x1: 3.4, le0: 13.0, le1: 14.5, c0: 2.4, c1: .9, y0: -.05, y1: -.05, tc: .04, pivot: .42 },
  fins: [{ x: 1.25, y: .55, le0: 11.2, le1: 12.85, c0: 2.9, c1: 1.3, h: 1.97, cant: .35, tc: .05, rud: [.1, .8, .7] }],
  noz: [{ x: 0, y: -.02, zf: 15.7, r: .55, len: 1.3, kind: 'round' }],
  canopy: { zf0: 2.8, zf1: 6.2, w: .48, h: .62, bows: [], gold: true, seats: 1, frameless: true },
  gear: { nose: { zf: 3.9, r: .28 }, main: { x: 1.4, zf: 8.9, r: .4, mode: 'fwd' } },
  hp: [],
};

const F15: AirSpec = {
  L: 19.4, insignia: 'usa', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.04, .25, .25, .25], [.1, .45, .45, .45], [.18, .58, .58, .55], [.26, .66, .72, .6], [.34, .75, .75, .6, 2.4], [.42, 1.05, .65, .55, 3], [.55, 1.6, .55, .45, 3.4], [.7, 1.7, .5, .45, 3.4], [.85, 1.55, .45, .45, 3], [.95, 1.4, .4, .42, 3], [1, 1.35, .38, .4, 3]]),
  pods: [[[.55, .82, -.4, .6, .4, .55, 2.6], [.75, .82, -.4, .62, .4, .6, 2.6], [.93, .78, -.38, .58, .4, .58, 2.4], [1, .74, -.36, .54, .38, .54, 2.3]]],
  intakes: [{ rows: [[.28, 1.38, -.2, .52, .62, .55, 3.6], [.38, 1.34, -.25, .56, .62, .6, 3.4], [.5, 1.12, -.32, .6, .55, .6, 3.2], [.62, .9, -.38, .62, .45, .6, 3]], rake: .55, fan: 3.6, ramp: true }],
  wings: [{ x0: 1.6, x1: 6.5, le0: 8.147, le1: 13.259, c0: 6.256, c1: 1.144, y0: .05, y1: -.05, tc: .045, ail: [.62, .95, .74], flap: [.06, .6, .76] }],
  stab: { x0: 1.8, x1: 4.3, le0: 15.8, le1: 18.6, c0: 3.0, c1: 1.0, y0: -.15, y1: -.15, tc: .04, pivot: .38 },
  fins: [{ x: 1.55, y: .4, le0: 14.9, le1: 17.0, c0: 3.4, c1: 1.3, h: 3.0, cant: 0, tc: .05, rud: [.1, .6, .7] }],
  noz: [{ x: .74, y: -.36, zf: 19.4, r: .52, len: 1.3, kind: 'round' }],
  canopy: { zf0: 3.6, zf1: 7.8, w: .5, h: .7, bows: [.42], seats: 2 },
  gear: { nose: { zf: 4.9, r: .3 }, main: { x: 1.42, zf: 10.6, r: .44, mode: 'fwd' } },
  hp: [{ x: 3.4, zf: 11.0, kind: 'wing' }, { x: 3.4, zf: 11.0, kind: 'wing' }, { x: 1.45, zf: 9.6, y: -.95, kind: 'fus' }, { x: 1.45, zf: 12.4, y: -.95, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
};

const F18: AirSpec = {
  L: 18.3, insignia: 'usa', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.04, .25, .25, .25], [.1, .42, .45, .42], [.18, .52, .58, .5], [.26, .6, .7, .55], [.34, .68, .7, .58, 2.4], [.45, .95, .6, .6, 2.8], [.58, 1.1, .55, .62, 3], [.72, 1.15, .5, .6, 3], [.86, 1.05, .45, .55, 3], [.96, .95, .4, .5, 2.8], [1, .9, .38, .48, 2.6]]),
  intakes: [{ rows: [[.39, 1.15, -.48, .42, .4, .42, 3.2], [.48, 1.1, -.46, .45, .42, .45, 3], [.6, .95, -.4, .45, .4, .45, 3], [.72, .8, -.35, .42, .38, .42, 2.8]], rake: .3, fan: 3.0 }],
  lex: { x0: .5, x1: 1.65, le0: 4.6, le1: 9.0, c0: 6.0, c1: 1.0, y0: .2, y1: .1, tc: .03, kinks: [[.45, 6.2, 4.4]] },
  wings: [{ x0: 1.3, x1: 6.3, le0: 9.0, le1: 10.8, c0: 5.0, c1: 1.8, y0: .05, y1: .05, tc: .05, ail: [.62, .95, .74], flap: [.08, .6, .74] }],
  stab: { x0: 1.3, x1: 3.5, le0: 14.8, le1: 16.85, c0: 3.0, c1: 1.2, y0: -.05, y1: -.05, tc: .04, pivot: .42 },
  fins: [{ x: 1.15, y: .45, le0: 12.8, le1: 14.8, c0: 3.4, c1: 1.5, h: 2.61, cant: .35, tc: .05, rud: [.08, .55, .72] }],
  noz: [{ x: .58, y: -.08, zf: 18.3, r: .48, len: 1.2, kind: 'round' }],
  canopy: { zf0: 3.4, zf1: 7.0, w: .48, h: .62, bows: [.2, .72], seats: 1 },
  gear: { nose: { zf: 3.9, r: .28, twin: true }, main: { x: 1.65, zf: 10.8, r: .44, mode: 'fwd' } },
  hp: [{ x: 6.55, zf: 10.8, kind: 'tip' }, { x: 5.1, zf: 10.4, kind: 'wing' }, { x: 3.8, zf: 10.0, kind: 'wing' }, { x: 2.4, zf: 9.6, kind: 'wing' }, { x: 1.1, zf: 9.0, y: -.9, kind: 'fus' }, { x: 0, zf: 10.0, kind: 'belly' }],
};

const F14: AirSpec = {
  L: 19.1, insignia: 'usa', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.04, .28, .28, .28], [.1, .48, .48, .46], [.18, .6, .6, .55], [.26, .68, .78, .6], [.34, .8, .78, .62, 2.4], [.42, 1.4, .55, .45, 3.2], [.55, 1.9, .42, .38, 3.6], [.7, 1.8, .4, .38, 3.6], [.85, 1.5, .36, .36, 3.2],
    [.94, .94, .29, .27, 3.5], [.97, .72, .19, .16, 3.8], [1, .53, .05, .05, 4]]),
  pods: [[[.5, 1.3, -.45, .62, .5, .62, 2.8],
    [.64, 1.32, -.44, .64, .64, .64, 2.8], [.75, 1.37, -.42, .68, .88, .64, 3.1],
    [.88, 1.38, -.41, .67, .91, .61, 3], [.95, 1.34, -.42, .64, .84, .58, 2.8],
    [.977, 1.27, -.42, .604, .665, .573, 2.3], [1, 1.25, -.42, .555, .559, .555, 2]]],
  intakes: [{ rows: [[.3, 1.45, -.3, .55, .68, .6, 3.8], [.4, 1.42, -.35, .6, .65, .62, 3.4], [.5, 1.33, -.42, .62, .55, .62, 3]], rake: .7, fan: 3.8, ramp: true }],
  lex: { x0: 1.2, x1: 2.75, le0: 5.0, le1: 8.6, c0: 7.8, c1: 3.6, y0: .12, y1: .12, tc: .05, kinks: [[.6, 6.8, 5.6]] },
  wings: [{ x0: 0, x1: 7.0, le0: 0, le1: 2.55, c0: 3.2, c1: 1.3, y0: 0, y1: .15, tc: .06, flap: [.08, .92, .72], swing: { px: 2.75, pz: 8.6, min: 0.35, max: 1.19 } }],
  stab: { x0: 2.0, x1: 4.9, le0: 15.6, le1: 18.0, c0: 3.0, c1: 1.0, y0: -.2, y1: -.2, tc: .04, pivot: .4 },
  fins: [{ x: 1.62, y: .3, le0: 14.3, le1: 16.9, c0: 3.8, c1: 1.4, h: 2.63, cant: .09, tc: .05, rud: [.1, .7, .7] }],
  ventral: { x: 1.3, y: -.95, le0: 14.6, le1: 15.2, c0: 1.6, c1: .8, h: .6, cant: .2, tc: .05 },
  noz: [{ x: 1.25, y: -.42, zf: 19.1, r: .52, len: 1.2, kind: 'round' }],
  canopy: { zf0: 3.4, zf1: 8.6, w: .5, h: .7, bows: [.2, .5], seats: 2 },
  gear: { nose: { zf: 4.6, r: .3, twin: true }, main: { x: 2.45, zf: 10.6, r: .46, mode: 'fwd', y: -.3 } },
  hp: [{ x: 2.3, zf: 9.0, y: -.55, kind: 'wing' }, { x: .55, zf: 8.4, y: -.55, kind: 'fus' }, { x: .55, zf: 11.6, y: -.55, kind: 'fus' }],
};

const TYPHOON: AirSpec = {
  L: 15.96, insignia: 'eu', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.05, .22, .22, .22], [.12, .38, .4, .38], [.2, .47, .52, .45, 2.2], [.28, .52, .62, .5, 2.4], [.38, .6, .6, .52, 2.6], [.5, .78, .55, .55, 2.8], [.65, .85, .52, .6, 3], [.8, .82, .5, .55, 2.8], [.92, .75, .45, .5, 2.6], [1, .7, .42, .48, 2.6]]),
  intakes: [{ rows: [[.31, 0, -.78, .72, .34, .34, 3.2], [.4, 0, -.74, .72, .38, .36, 3], [.52, 0, -.58, .64, .35, .35, 3], [.66, 0, -.36, .55, .28, .3, 2.8]], rake: -.25, fan: 2.8 }],
  wings: [{ x0: .8, x1: 5.2, le0: 7.176, le1: 13.276, c0: 7.6, c1: 1.299, y0: -.15, y1: -.2, tc: .04, elevon: [[.06, .5, .8], [.5, .94, .8]] }],
  canard: { x0: .45, x1: 2.25, le0: 3.6, le1: 5.1, c0: 1.7, c1: .6, y0: -.15, y1: -.15, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .42, le0: 11.0, le1: 14.4, c0: 4.0, c1: 1.1, h: 2.9, cant: 0, tc: .05, rud: [.08, .7, .72] }],
  noz: [{ x: .42, y: -.05, zf: 15.96, r: .44, len: 1.1, kind: 'round' }],
  canopy: { zf0: 3.0, zf1: 6.2, w: .44, h: .6, bows: [.18], seats: 1 },
  gear: { nose: { zf: 4.1, r: .27 }, main: { x: 1.25, zf: 9.0, r: .38, mode: 'in' } },
  hp: [{ x: 5.4, zf: 13.0, kind: 'tip' }, { x: 3.9, zf: 11.4, kind: 'wing' }, { x: 2.9, zf: 10.6, kind: 'wing' }, { x: 2.0, zf: 9.6, kind: 'wing' }, { x: .72, zf: 9.0, y: -.95, kind: 'fus' }, { x: .72, zf: 11.2, y: -.95, kind: 'fus' }],
};

const RAFALE: AirSpec = {
  L: 15.27, insignia: 'fra', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.05, .22, .22, .22], [.12, .38, .4, .38], [.2, .46, .52, .45, 2.2], [.28, .52, .62, .5, 2.4], [.38, .62, .6, .5, 2.6], [.5, .82, .55, .52, 2.8], [.65, .86, .52, .56, 3], [.8, .8, .5, .54, 2.8], [.92, .74, .45, .5, 2.6], [1, .7, .42, .48, 2.6]]),
  intakes: [{ rows: [[.33, .9, -.42, .36, .36, .4, 2], [.42, .88, -.42, .4, .38, .42, 2.2], [.54, .78, -.38, .4, .36, .4, 2.4], [.66, .62, -.32, .38, .32, .36, 2.4]], rake: .1, fan: 2.8 }],
  wings: [{ x0: .8, x1: 5.0, le0: 7.2, le1: 11.8, c0: 6.6, c1: 1.1, y0: -.12, y1: -.15, tc: .04, elevon: [[.06, .5, .8], [.5, .94, .8]] }],
  canard: { x0: .85, x1: 2.4, le0: 5.5, le1: 6.9, c0: 1.6, c1: .6, y0: .1, y1: .22, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .4, le0: 10.4, le1: 13.2, c0: 3.6, c1: 1.1, h: 2.7, cant: 0, tc: .05, rud: [.08, .7, .72] }],
  noz: [{ x: .45, y: -.05, zf: 15.27, r: .43, len: 1.1, kind: 'round' }],
  canopy: { zf0: 2.8, zf1: 6.0, w: .44, h: .6, bows: [.2], seats: 1 },
  gear: { nose: { zf: 3.8, r: .27, twin: true }, main: { x: 1.3, zf: 8.6, r: .38, mode: 'in' } },
  hp: [{ x: 5.25, zf: 12.0, kind: 'tip' }, { x: 3.9, zf: 10.6, kind: 'wing' }, { x: 2.8, zf: 10.0, kind: 'wing' }, { x: 1.9, zf: 9.4, kind: 'wing' }, { x: .7, zf: 9.0, y: -.85, kind: 'fus' }, { x: 0, zf: 9.6, kind: 'belly' }],
  probe: [.42, .25, 1.6],
};

const GRIPEN: AirSpec = {
  L: 14.1, insignia: 'swe', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.05, .2, .2, .2], [.12, .34, .36, .34], [.2, .42, .5, .42, 2.2], [.28, .48, .58, .46, 2.4], [.38, .55, .55, .48, 2.6], [.5, .66, .52, .5, 2.8], [.65, .66, .5, .52, 2.8], [.8, .6, .48, .5, 2.6], [.92, .54, .44, .46, 2.4], [1, .5, .42, .44, 2.2]]),
  intakes: [{ rows: [[.33, .78, -.1, .34, .4, .36, 2.4], [.42, .76, -.1, .36, .4, .38, 2.4], [.54, .66, -.1, .36, .38, .36, 2.4], [.66, .5, -.08, .32, .34, .32, 2.3]], rake: .2, fan: 2.6 }],
  wings: [{ x0: .7, x1: 4.0, le0: 7.3, le1: 10.41, c0: 4.94, c1: .88, y0: -.12, y1: -.15, tc: .04, elevon: [[.06, .5, .8], [.5, .94, .8]], kinks: [[.35, 8.25, 3.53]] }],
  canard: { x0: .7, x1: 2.0, le0: 5.0, le1: 6.3, c0: 1.5, c1: .6, y0: .05, y1: .12, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .38, le0: 9.8, le1: 12.9, c0: 3.4, c1: 1.0, h: 2.16, cant: 0, tc: .05, rud: [.08, .7, .72] }],
  noz: [{ x: 0, y: -.02, zf: 14.1, r: .44, len: 1.05, kind: 'round' }],
  canopy: { zf0: 2.6, zf1: 5.6, w: .42, h: .58, bows: [.2], seats: 1 },
  gear: { nose: { zf: 3.7, r: .25, twin: true }, main: { x: 1.1, zf: 8.0, r: .34, mode: 'fwd', y: -.406 } },
  hp: [{ x: 4.15, zf: 10.4, kind: 'tip' }, { x: 3.2, zf: 9.6, kind: 'wing' }, { x: 2.2, zf: 9.0, kind: 'wing' }, { x: .5, zf: 8.4, y: -.75, kind: 'fus' }, { x: 0, zf: 8.6, kind: 'belly' }],
};

const M2000: AirSpec = {
  L: 14.36, insignia: 'fra',
  body: st([[0, .02, .02, .02, 2, -.05], [.05, .2, .2, .2], [.12, .36, .36, .35], [.2, .45, .5, .44, 2.2], [.28, .5, .6, .48, 2.4], [.38, .58, .58, .5, 2.6], [.5, .68, .55, .52, 2.8], [.65, .68, .5, .54, 2.8], [.8, .62, .48, .5, 2.6], [.92, .56, .44, .46, 2.4], [1, .52, .42, .44, 2.2]]),
  intakes: [{ rows: [[.3, .78, -.05, .36, .44, .44, 2], [.4, .78, -.05, .4, .46, .46, 2], [.52, .68, -.05, .4, .44, .44, 2.2], [.64, .5, -.05, .34, .38, .38, 2.3]], rake: 0, fan: 2.6, cone: true }],
  wings: [{ x0: .62, x1: 4.55, le0: 5.28, le1: 11.89, c0: 7.63, c1: .76, y0: -.18, y1: -.22, tc: .04, elevon: [[.05, .48, .84], [.5, .95, .84]] }],
  fins: [{ x: 0, y: .4, le0: 9.3, le1: 13.2, c0: 4.6, c1: 1.0, h: 2.9, cant: 0, tc: .05, rud: [.08, .7, .74] }],
  noz: [{ x: 0, y: -.02, zf: 14.36, r: .48, len: 1.15, kind: 'round' }],
  canopy: { zf0: 2.6, zf1: 5.6, w: .42, h: .6, bows: [.22], seats: 1 },
  gear: { nose: { zf: 3.6, r: .26, twin: true }, main: { x: 1.4, zf: 8.4, r: .36, mode: 'in' } },
  hp: [{ x: 3.4, zf: 10.2, kind: 'wing' }, { x: 2.3, zf: 9.0, kind: 'wing' }, { x: .6, zf: 8.2, y: -.75, kind: 'fus' }, { x: 0, zf: 8.6, kind: 'belly' }],
  probe: [.32, .3, 1.8],
};

const SU57: AirSpec = {
  L: 20.1, insignia: 'rus', lowVis: true, stealth: true,
  body: st([[0, .02, .02, .02, 1.6, -.1], [.04, .3, .2, .22, 1.6, -.1], [.1, .55, .38, .35, 1.7, -.05], [.18, .75, .5, .42, 1.8], [.26, .95, .6, .48, 2], [.36, 1.6, .55, .45, 2.4], [.46, 2.0, .5, .45, 2.8], [.6, 1.9, .45, .42, 3], [.75, 1.6, .4, .4, 3], [.88, 1.15, .32, .35, 2.8], [.96, .7, .25, .3, 2.4], [1, .42, .2, .24, 2]]),
  pods: [[[.38, 1.28, -.48, .58, .45, .55, 3], [.55, 1.3, -.48, .62, .5, .6, 3], [.8, 1.3, -.45, .62, .5, .62, 2.6], [.95, 1.3, -.45, .6, .48, .6, 2.4], [.99, 1.3, -.45, .58, .46, .58, 2.3]]],
  intakes: [{ rows: [[.33, 1.32, -.6, .5, .42, .45, 3.2], [.42, 1.3, -.55, .56, .45, .5, 3], [.52, 1.3, -.5, .6, .48, .55, 3]], rake: .5, fan: 3.4 }],
  levcon: { x0: 1.1, x1: 2.2, le0: 6.0, le1: 9.0, c0: 3.4, c1: .6, y0: -.02, y1: -.02, tc: .03, pivot: .9 },
  wings: [{ x0: 2.0, x1: 7.05, le0: 9.0, le1: 14.6, c0: 7.6, c1: 1.6, y0: -.05, y1: -.12, tc: .045, ail: [.55, .95, .76], flap: [.06, .52, .76] }],
  stab: { x0: 2.0, x1: 4.9, le0: 16.0, le1: 18.6, c0: 3.3, c1: 1.2, y0: -.15, y1: -.15, tc: .04, pivot: .4 },
  fins: [{ x: 2.0, y: .2, le0: 15.6, le1: 17.6, c0: 3.0, c1: 1.4, h: 2.5, cant: .45, tc: .05, allMoving: true }],
  noz: [{ x: 1.3, y: -.45, zf: 20.6, r: .52, len: 1.2, kind: 'tvc' }],
  canopy: { zf0: 3.4, zf1: 7.6, w: .5, h: .64, bows: [.16], seats: 1 },
  gear: { nose: { zf: 5.0, r: .3, twin: true }, main: { x: 1.3, zf: 11.6, r: .46, mode: 'fwd', y: -.9 } },
  hp: [], irst: true,
};

const SU35: AirSpec = {
  L: 21.9, insignia: 'rus',
  body: st([[0, .02, .02, .02, 2, -.05], [.04, .28, .28, .28], [.1, .5, .5, .48], [.17, .6, .62, .55], [.25, .66, .78, .6, 2.2], [.33, .75, .75, .62, 2.4], [.42, 1.0, .6, .5, 2.8], [.55, 1.2, .5, .4, 3.2], [.7, 1.0, .45, .35, 3], [.82, .6, .4, .32, 2.6], [.9, .42, .36, .3, 2.4]]),
  stinger: st([[.88, .45, .36, .3, 2.4], [.95, .34, .3, .26, 2.2], [1, .18, .16, .16, 2]]),
  pods: [[[.38, 1.45, -.58, .58, .52, .55, 3], [.47, 1.45, -.58, .6, .55, .62, 3], [.62, 1.45, -.56, .65, .55, .65, 2.8], [.8, 1.42, -.52, .62, .5, .6, 2.4], [.92, 1.4, -.5, .6, .48, .58, 2.2], [.935, 1.4, -.5, .58, .46, .56, 2.2]]],
  intakes: [{ rows: [[.34, 1.46, -.62, .56, .52, .5, 3.6], [.41, 1.46, -.6, .58, .54, .55, 3.2], [.48, 1.45, -.58, .6, .55, .6, 3]], rake: .3, fan: 4.0, ramp: true }],
  lex: { x0: .6, x1: 2.3, le0: 5.2, le1: 10.0, c0: 9.0, c1: 5.8, y0: .05, y1: .05, tc: .04, kinks: [[.45, 7.2, 7.4]] },
  wings: [{ x0: 2.3, x1: 7.3, le0: 10.0, le1: 14.5, c0: 6.0, c1: 1.6, y0: .05, y1: -.05, tc: .05, ail: [.6, .95, .76], flap: [.05, .58, .76] }],
  stab: { x0: 2.2, x1: 5.0, le0: 17.4, le1: 20.0, c0: 3.2, c1: 1.2, y0: -.45, y1: -.45, tc: .04, pivot: .4 },
  fins: [{ x: 2.05, y: .05, le0: 15.9, le1: 19.0, c0: 3.6, c1: 1.6, h: 3.6, cant: 0, tc: .05, rud: [.15, .7, .72] }],
  ventral: { x: 1.9, y: -.95, le0: 16.4, le1: 17.0, c0: 1.8, c1: 1.0, h: .9, cant: .1, tc: .05 },
  noz: [{ x: 1.4, y: -.5, zf: 20.6, r: .56, len: 1.3, kind: 'tvc' }],
  canopy: { zf0: 4.8, zf1: 8.6, w: .5, h: .72, bows: [.16], seats: 1 },
  gear: { nose: { zf: 5.9, r: .32, twin: true }, main: { x: 2.2, zf: 12.0, r: .5, mode: 'fwd', y: -.6 } },
  hp: [{ x: 7.55, zf: 14.7, kind: 'tip' }, { x: 6.3, zf: 14.0, kind: 'wing' }, { x: 5.1, zf: 13.0, kind: 'wing' }, { x: 3.9, zf: 12.2, kind: 'wing' }, { x: 1.45, zf: 9.8, y: -1.15, kind: 'fus' }, { x: .45, zf: 11.0, y: -.55, kind: 'fus' }, { x: .45, zf: 14.0, y: -.55, kind: 'fus' }],
  irst: true,
};

const MIG31: AirSpec = {
  L: 22.7, insignia: 'rus',
  body: st([[0, .02, .02, .02, 2, -.1], [.04, .25, .25, .25], [.1, .45, .45, .45], [.17, .6, .6, .6], [.24, .68, .78, .65, 2.2], [.32, .75, .85, .68, 2.4], [.38, .9, .75, .6, 3], [.5, 1.4, .7, .6, 3.6], [.75, 1.55, .65, .6, 3.6], [.9, 1.5, .6, .6, 3.4], [.97, 1.45, .55, .55, 3], [1, 1.4, .5, .5, 3]]),
  intakes: [{ rows: [[.317, 1.62, 0, .6, .75, .75, 4.2], [.42, 1.58, 0, .62, .75, .75, 4], [.55, 1.3, 0, .6, .7, .7, 3.6], [.7, 1.05, 0, .55, .6, .6, 3.4]], rake: .55, fan: 4.4, ramp: true }],
  wings: [{ x0: 1.8, x1: 6.73, le0: 11.89, le1: 16.09, c0: 5.98, c1: 2.18, y0: .45, y1: .2, tc: .045, ail: [.6, .95, .74], flap: [.06, .58, .74] }],
  stab: { x0: 1.6, x1: 4.6, le0: 18.6, le1: 21.6, c0: 3.6, c1: 1.2, y0: .05, y1: .05, tc: .04, pivot: .4 },
  fins: [{ x: 1.4, y: .65, le0: 17.2, le1: 20.6, c0: 4.6, c1: 1.8, h: 3.3, cant: .14, tc: .05, rud: [.1, .7, .7] }],
  ventral: { x: 1.2, y: -.6, le0: 18.0, le1: 18.8, c0: 2.4, c1: 1.2, h: .9, cant: .3, tc: .05 },
  noz: [{ x: .78, y: 0, zf: 22.7, r: .68, len: 1.5, kind: 'round' }],
  canopy: { zf0: 4.0, zf1: 10.0, w: .52, h: .7, bows: [.18, .48, .58], seats: 2 },
  gear: { nose: { zf: 6.0, r: .32, twin: true }, main: { x: 1.75, zf: 13.2, r: .48, tandem: true, mode: 'fwd' } },
  hp: [{ x: .8, zf: 11.0, y: -.62, kind: 'fus' }, { x: .8, zf: 15.4, y: -.62, kind: 'fus' }, { x: 3.6, zf: 15.2, y: .1, kind: 'wing' }],
};

// Drawn at 20.4 m before pass 29; en.wikipedia.org "Chengdu J-20" lists 21.2 m (span 13.01 m, height 4.69 m), so the
// airframe is stretched along its length by 21.2 / 20.4 (span and cross-sections unchanged).
const J20: AirSpec = stretchZ({
  L: 20.4, insignia: 'chn', lowVis: true, stealth: true,
  body: st([[0, .02, .02, .02, 1.6, -.1], [.05, .35, .22, .25, 1.6, -.1], [.12, .6, .42, .38, 1.7, -.05], [.2, .8, .55, .45, 1.8], [.3, 1.05, .62, .5, 2], [.4, 1.5, .6, .55, 2.4], [.55, 1.6, .55, .55, 2.8], [.7, 1.5, .5, .55, 3], [.85, 1.35, .42, .5, 3], [.95, 1.2, .32, .4, 2.8], [1, 1.1, .28, .35, 2.6]]),
  intakes: [{ rows: [[.31, 1.4, -.3, .5, .55, .5, 1.7], [.42, 1.35, -.3, .52, .55, .52, 1.8], [.55, 1.15, -.25, .5, .5, .5, 2], [.68, .9, -.2, .45, .45, .45, 2.2]], rake: .5, fan: 3.6 }],
  wings: [{ x0: 1.6, x1: 6.5, le0: 11.17, le1: 16.32, c0: 7.77, c1: 1.38, y0: .02, y1: -.08, tc: .04, ail: [.55, .95, .78], flap: [.08, .52, .78] }],
  canard: { x0: 1.3, x1: 3.4, le0: 6.9, le1: 9.0, c0: 2.4, c1: .8, y0: .1, y1: .45, tc: .04, pivot: .45 },
  fins: [{ x: 1.4, y: .38, le0: 16.8, le1: 18.6, c0: 3.0, c1: 1.2, h: 2.5, cant: .52, tc: .05, allMoving: true }],
  ventral: { x: 1.15, y: -.5, le0: 17.0, le1: 17.6, c0: 1.8, c1: 1.0, h: .8, cant: .55, tc: .05 },
  noz: [{ x: .62, y: -.05, zf: 20.4, r: .52, len: 1.3, kind: 'round' }],
  canopy: { zf0: 3.8, zf1: 8.0, w: .5, h: .64, bows: [], gold: true, seats: 1, frameless: true },
  gear: { nose: { zf: 5.2, r: .3 }, main: { x: 1.65, zf: 13.4, r: .44, mode: 'in' } },
  hp: [],
}, 21.2 / 20.4);

// J-16: Su-30MKK/J-11 airframe on the Su-35 lines, but with the standard 14.7 m wing over the tip launch rails
// (the Su-35's 15.3 m comes from its wingtip pods)
const J16: AirSpec = {
  ...SU35, insignia: 'chn',
  wings: [{ ...SU35.wings[0], x1: 6.95 }],
  // the taller fins of the two-seat Flankers (listed 6.36 m overall against 5.9 m for the Su-35 on the same gear)
  fins: [{ ...SU35.fins[0], h: 4.06 }],
  hp: SU35.hp.map((h) => (h.kind === 'tip' ? { ...h, x: 7.2 } : h)),
  canopy: { zf0: 4.6, zf1: 10.2, w: .52, h: .74, bows: [.14, .52], seats: 2 },
  noz: [{ x: 1.4, y: -.5, zf: 20.6, r: .56, len: 1.3, kind: 'round' }],
  irst: true,
};

// --- added types
const J10C: AirSpec = {
  L: 16.9, insignia: 'chn', lowVis: true,
  body: st([[0, .02, .02, .02, 2, -.05], [.05, .25, .25, .25], [.12, .42, .42, .42], [.2, .5, .55, .48, 2.2], [.28, .55, .65, .5, 2.4], [.38, .62, .62, .55, 2.6], [.5, .7, .55, .6, 2.8], [.65, .72, .5, .62, 2.8], [.8, .68, .48, .6, 2.6], [.92, .6, .45, .55, 2.4], [1, .55, .42, .5, 2.2]]),
  intakes: [{ rows: [[.32, 0, -.86, .6, .4, .42, 2.6], [.42, 0, -.8, .62, .45, .42, 2.8], [.55, 0, -.62, .58, .38, .36, 2.8], [.68, 0, -.4, .5, .3, .3, 2.6]], rake: .45, fan: 3.0 }],
  wings: [{ x0: .7, x1: 4.7, le0: 7.73, le1: 12.57, c0: 6.46, c1: .9, y0: -.05, y1: -.12, tc: .04, elevon: [[.06, .5, .8], [.5, .94, .8]], kinks: [[.3, 9.28, 4.67]] }],
  canard: { x0: .65, x1: 2.25, le0: 4.6, le1: 6.0, c0: 1.8, c1: .7, y0: .28, y1: .3, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .4, le0: 11.2, le1: 14.6, c0: 4.4, c1: 1.2, h: 3.0, cant: 0, tc: .05, rud: [.08, .72, .72] }],
  ventral: { x: .55, y: -.45, le0: 13.0, le1: 13.6, c0: 1.6, c1: .8, h: .7, cant: .5, tc: .05 },
  noz: [{ x: 0, y: -.02, zf: 16.9, r: .5, len: 1.2, kind: 'round' }],
  canopy: { zf0: 3.1, zf1: 6.6, w: .44, h: .62, bows: [], seats: 1 },
  gear: { nose: { zf: 6.4, r: .28 }, main: { x: 1.25, zf: 10.2, r: .38, mode: 'fwd' } },
  hp: [{ x: 3.9, zf: 11.2, kind: 'wing' }, { x: 2.9, zf: 10.4, kind: 'wing' }, { x: 2.0, zf: 9.8, kind: 'wing' }, { x: .55, zf: 9.2, y: -1.05, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
};

const SU34: AirSpec = {
  L: 23.34, insignia: 'rus',
  body: st([[0, .02, .02, .02, 2, -.15], [.03, .38, .18, .2, 2.6, -.15], [.08, .62, .3, .35, 3, -.1], [.14, .82, .45, .5, 3.2, -.05], [.2, 1.0, .62, .6, 3.2], [.27, 1.08, .86, .65, 3], [.34, 1.1, .86, .65, 3], [.42, 1.15, .66, .55, 3], [.55, 1.25, .5, .45, 3.2], [.7, 1.0, .45, .38, 3], [.82, .6, .4, .32, 2.6], [.9, .44, .38, .3, 2.4]]),
  stinger: st([[.88, .48, .38, .32, 2.4], [.95, .38, .34, .28, 2.2], [1, .22, .2, .2, 2]]),
  pods: [[[.4, 1.5, -.62, .6, .55, .58, 3], [.5, 1.5, -.62, .63, .58, .65, 3], [.64, 1.5, -.6, .68, .58, .68, 2.8], [.8, 1.47, -.55, .65, .52, .63, 2.4], [.9, 1.45, -.52, .62, .5, .6, 2.2], [.915, 1.45, -.52, .6, .48, .58, 2.2]]],
  intakes: [{ rows: [[.36, 1.5, -.66, .58, .55, .52, 3.6], [.43, 1.5, -.64, .6, .57, .58, 3.2], [.5, 1.5, -.62, .63, .58, .64, 3]], rake: .3, fan: 4.2, ramp: true }],
  lex: { x0: .7, x1: 2.4, le0: 6.6, le1: 10.8, c0: 9.0, c1: 6.0, y0: .05, y1: .05, tc: .04, kinks: [[.45, 8.4, 7.6]] },
  wings: [{ x0: 2.4, x1: 7.0, le0: 10.8, le1: 15.2, c0: 6.0, c1: 1.7, y0: .05, y1: -.05, tc: .05, ail: [.6, .95, .76], flap: [.05, .58, .76] }],
  canard: { x0: 1.0, x1: 3.2, le0: 7.4, le1: 8.9, c0: 2.0, c1: .9, y0: .2, y1: .2, tc: .04, pivot: .45 },
  stab: { x0: 2.3, x1: 5.2, le0: 18.6, le1: 21.2, c0: 3.3, c1: 1.2, y0: -.45, y1: -.45, tc: .04, pivot: .4 },
  fins: [{ x: 2.1, y: .05, le0: 17.0, le1: 20.1, c0: 3.7, c1: 1.6, h: 3.6, cant: 0, tc: .05, rud: [.15, .7, .72] }],
  ventral: { x: 1.95, y: -1.0, le0: 17.6, le1: 18.2, c0: 1.8, c1: 1.0, h: .9, cant: .1, tc: .05 },
  noz: [{ x: 1.45, y: -.52, zf: 21.6, r: .58, len: 1.3, kind: 'round' }],
  canopy: { zf0: 3.9, zf1: 8.4, w: .95, h: .55, bows: [.2, .55], seats: 2, side: true },
  gear: { nose: { zf: 6.4, r: .34, twin: true }, main: { x: 2.25, zf: 13.0, r: .5, tandem: true, mode: 'fwd', y: -.6 } },
  hp: [{ x: 7.2, zf: 15.4, kind: 'tip' }, { x: 6.3, zf: 14.8, kind: 'wing' }, { x: 5.2, zf: 13.8, kind: 'wing' }, { x: 4.0, zf: 13.0, kind: 'wing' }, { x: 1.5, zf: 10.8, y: -1.2, kind: 'fus' }, { x: .45, zf: 12.0, y: -.55, kind: 'fus' }, { x: .45, zf: 15.0, y: -.55, kind: 'fus' }],
};

const F4E: AirSpec = {
  L: 19.2, insignia: 'usa',
  body: st([[0, .02, .02, .02, 2, -.15], [.05, .28, .28, .28, 2, -.12], [.12, .45, .46, .46, 2, -.08], [.2, .55, .6, .55, 2.2], [.28, .6, .75, .6, 2.4], [.38, .66, .74, .6, 2.6], [.48, 1.1, .62, .62, 3], [.6, 1.2, .56, .6, 3], [.75, 1.05, .5, .55, 3], [.86, .78, .46, .5, 2.6], [.94, .55, .5, .42, 2.2], [1, .35, .52, .25, 2]]),
  intakes: [{ rows: [[.31, 1.12, -.15, .42, .62, .62, 3.4], [.42, 1.1, -.15, .46, .62, .62, 3.2], [.55, 1.0, -.15, .48, .56, .58, 3], [.68, .82, -.18, .45, .5, .55, 2.8]], rake: 0, fan: 3.4, splitter: true }],
  wings: [
    { x0: 1.3, x1: 4.0, le0: 8.6, le1: 11.2, c0: 5.6, c1: 3.15, y0: -.38, y1: -.38, tc: .05, flap: [.1, .95, .76] },
    { x0: 0, x1: 1.95, le0: 10.95, le1: 12.8, c0: 3.4, c1: 1.6, y0: 0, y1: 0, tc: .05, ail: [.05, .9, .75], crank: .21 },
  ],
  stab: { x0: .55, x1: 2.9, le0: 16.1, le1: 18.2, c0: 2.6, c1: 1.1, y0: .5, y1: -.5, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .45, le0: 13.6, le1: 17.3, c0: 4.6, c1: 1.6, h: 2.62, cant: 0, tc: .05, rud: [.08, .55, .7] }],
  noz: [{ x: .6, y: -.3, zf: 18.4, r: .48, len: 1.2, kind: 'round' }],
  canopy: { zf0: 3.6, zf1: 9.0, w: .5, h: .66, bows: [.14, .47, .55], seats: 2 },
  gear: { nose: { zf: 4.8, r: .3, twin: true }, main: { x: 2.65, zf: 11.4, r: .48, mode: 'in', y: -.55 } },
  hp: [{ x: 4.5, zf: 11.6, y: -.45, kind: 'wing' }, { x: 2.8, zf: 10.6, y: -.45, kind: 'wing' }, { x: .85, zf: 9.0, y: -.92, kind: 'fus' }, { x: .85, zf: 12.6, y: -.92, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
};

/**
 * Nose-tip probes. Types with flush air data or probes on the sides of the nose have no boom (F-22, F-35, F-15,
 * F/A-18E/F, Typhoon, Rafale, Su-57, J-20; the F-4's pitot is on the fin); the F-14 has only a short angle-of-attack
 * probe on the radome tip. The F-16, Gripen, Mirage 2000, Flankers, Su-34, MiG-31 and J-10C keep the pitot boom.
 */
const PITOT: Record<string, number> = { f22: 0, f35: 0, f15: 0, f18: 0, typhoon: 0, rafale: 0, su57: 0, j20: 0, f4e: 0, f14: 0.3 };
/**
 * Wing areas (pass 31, `scripts/wingarea.ts`): 15 types checked against a published wing area (sources in
 * `scripts/wingarea-ref.json`). Seven wings were refitted with `scripts/wingfit.ts`, keeping the centroid of the
 * wing's area at the same station: the F-22 (78.04 m2; 42 deg leading edge, -17 deg trailing edge), Mirage 2000
 * (41 m2; 58 deg, -3.5 deg) and F-16 (27.9 m2; 40 deg, straight trailing edge) on their published sweeps; the Gripen
 * (25.54 m2), MiG-31 (61.6 m2), J-20 (73 m2) and J-10C (37 m2) by scaling the chords. They had been 8-16% large.
 * Pass 33: the F-15 (56.5 m2; 45 deg leading edge, trailing edge straight across as a cropped delta's) and Typhoon
 * (50 m2; 53 deg, trailing edge kept at its drawn -2.5 deg, no figure found) on their published leading edges, and the
 * F-35A (42.7 m2) by scaling the chords. They had been 6-10% off.
 */
const SPECS: Record<string, AirSpec> = { f16: F16, f22: F22, f35: F35, f15: F15, f18: F18, f14: F14, typhoon: TYPHOON, rafale: RAFALE, gripen: GRIPEN, m2000: M2000, su57: SU57, su35: SU35, mig31: MIG31, j20: J20, j16: J16, j10c: J10C, su34: SU34, f4e: F4E };
for (const [k, v] of Object.entries(PITOT)) SPECS[k].pitot = v;
/**
 * Speed brakes: the dorsal panel behind the cockpit of the F-15, the Flankers (Su-35, J-16, Su-34) and the Typhoon;
 * upper and lower panels between the F-14's engines; split petals beside the F-16's nozzle; side panels on the rear
 * fuselage of the Gripen and the J-10C. Sizes and opening angles are approximate.
 * Surface panels, placed from these descriptions (sizes, exact stations and angles judged by eye):
 * - F-4E: "Underneath the aircraft and close to the rear Sparrow recesses are the speed brakes, installed on the
 *   wings" (Heatblur F-4E manual, flight controls): under each inboard wing, behind the main wheel well.
 * - Mirage 2000: "An airbrake was fitted on top of each wing" (airvectors.net, Dassault Mirage 2000): near the root.
 * - MiG-31: "Airbrakes were fitted under the engine inlets and forward of the main gear doors" (airvectors.net,
 *   MiG-25 / MiG-31 history).
 */
const BRAKES: Record<string, BrakeS[]> = {
  f15: [{ zf: 8.0, len: 2.4, w: 1.4, rot: 0, open: 0.78 }],
  su35: [{ zf: 8.9, len: 2.3, w: 1.3, rot: 0, open: 0.94 }],
  j16: [{ zf: 10.5, len: 2.2, w: 1.3, rot: 0, open: 0.94 }],
  su34: [{ zf: 8.9, len: 2.3, w: 1.3, rot: 0, open: 0.94 }],
  typhoon: [{ zf: 6.4, len: 1.6, w: 1.0, rot: 0, open: 0.9 }],
  f14: [{ zf: 16.5, len: 1.5, w: 1.0, rot: 0, open: 1.0 }, { zf: 16.5, len: 1.5, w: 1.0, rot: Math.PI, open: 1.0 }],
  f16: [{ zf: 13.1, len: 1.3, w: 0.45, rot: Math.PI / 4, open: 1.0, pair: true }, { zf: 13.1, len: 1.3, w: 0.45, rot: 3 * Math.PI / 4, open: 1.0, pair: true }],
  gripen: [{ zf: 10.5, len: 1.0, w: 0.55, rot: Math.PI / 2, open: 0.9, pair: true }],
  j10c: [{ zf: 12.6, len: 1.1, w: 0.55, rot: 2.2, open: 0.9, pair: true }],
  f4e: [{ zf: 12.0, len: 0.95, w: 0.7, rot: 0, open: 0.9, x: 1.75, face: 'down' }],
  m2000: [{ zf: 8.8, len: 0.9, w: 0.5, rot: 0, open: 1.0, x: 1.35, face: 'up' }],
  mig31: [{ zf: 11.0, len: 1.35, w: 0.65, rot: 0, open: 0.8, x: 1.5, face: 'down' }],
};
for (const [k, v] of Object.entries(BRAKES)) SPECS[k].brakes = v;
// Artist's silhouettes, expressed in the existing scene's coordinates. Keep the original
// base definitions so inherited liveries and shared family members do not change.
const shapeStudies:Record<string,AirSpec>={
  f22: {
    ...F22,
    body: F22.body.map(b=>({...b,w:b.w*(b.f>.26&&b.f<.76?1.087:b.f<.18?1.13:1),t:b.t*(b.f>.37?1.18:1)})),
    wings:[{...F22.wings[0],le0:6.68,c0:8.88,c1:1.75,y0:.042}],
    stab:{...F22.stab!,x0:1.245,x1:4.68,le0:14.83,le1:17.51,c0:3.33,c1:1.31,y0:-.034},
    fins:[{...F22.fins[0],x:1.52,y:.17,le0:12.18,le1:14.22,c0:4.56,h:2.88}],
    canopy:{...F22.canopy,zf0:3.15,zf1:6.65,w:.56,h:.72},
  },
  f35:{
    ...F35,
    body:F35.body.map(b=>({...b,w:b.w*(b.f<.31?1.18:b.f<.82?1.10:1.06),t:b.t*(b.f>.32?1.18:1.07),b:b.b*1.12})),
    wings:[{...F35.wings[0],le0:6.62,le1:9.47,c0:6.01,c1:1.74,y0:.09}],
    stab:{...F35.stab!,x0:.82,x1:3.51,le0:12.17,le1:14.18,c0:3.28,c1:1.26,y0:-.01},
    fins:[{...F35.fins[0],x:1.28,y:.28,le0:10.85,le1:12.93,c0:3.76,h:2.17,cant:.40}],
    canopy:{...F35.canopy,zf0:2.58,zf1:6.09,w:.57,h:.69},
  },
  j20:{
    ...J20,
    body:J20.body.map(b=>({...b,w:b.w*(b.f>.44?1.18:b.f>.2?1.09:1.05),t:b.t*(b.f>.36?1.16:1)})),
    wings:[{...J20.wings[0],x0:1.42,le0:10.49,le1:16.65,c0:9.3,c1:1.56,y0:.07}],
    canard:{...J20.canard!,x0:1.05,x1:3.66,le0:6.89,le1:9.06,c0:3.18,c1:.98,y0:.11,y1:.36},
    fins:[{...J20.fins[0],x:1.39,y:.13,le0:16.03,le1:18.33,c0:4.2,h:2.65}],
    canopy:{...J20.canopy,zf0:3.43,zf1:7.47,w:.56,h:.65},
  },
  su35:{
    ...SU35,pitot:0,
    wings:[{...SU35.wings[0],x0:2.13,c0:6.74,le1:14.1,c1:1.83}],
    lex:{...SU35.lex!,x0:.51,x1:2.4,le0:5.64,c0:10.22,c1:6.4,kinks:[[.43,7.85,8.18]]},
    stab:{...SU35.stab!,x0:1.83,le0:16.55,c0:4.17,le1:19.59,c1:1.68,y0:-.34},
    fins:[{...SU35.fins[0],x:1.77,y:-.07,le0:15.07,le1:18.21,c0:4.66,c1:1.64,h:3.64}],
    canopy:{...SU35.canopy,zf0:4.6,zf1:8.29,w:.54,h:.69,bows:[]},
  },
  // Carrier appearance, not J-35A. This gets a fresh shell, wintry deck-grey finish,
  // twin dark tail caps and its own silhouette. It does not add a gameplay entity.
  carrier35: {
    ...F22,insignia:'chn',pitot:0,
    body:st([[0,.025,.025,.02,1.7,-.08],[.075,.485,.32,.3,1.7,-.05],[.16,.70,.52,.48,1.88],[.24,.91,.65,.53,2],
      [.33,1.20,.77,.64],[.45,1.85,.81,.67,2.75],[.6,1.94,.73,.62,2.9],[.75,1.74,.60,.57,2.9],[.92,1.5,.48,.48,2.75],[1,1.28,.42,.40,2.6]]),
    wings:[{...F22.wings[0],x0:1.25,x1:6.34,le0:7.31,le1:11.63,c0:7.23,c1:2.13,y0:.065,y1:.018,tc:.057}],
    stab:{...F22.stab!,x0:1.12,x1:4.04,le0:14.52,le1:16.93,c0:3.74,c1:1.79,y0:.09,y1:.02},
    fins:[{...F22.fins[0],x:1.58,y:.20,le0:13.1,le1:15.19,c0:4.14,c1:1.37,h:2.61,cant:.38}],
    noz:[{...J20.noz[0],zf:F22.L}],
    canopy:{...F22.canopy,zf0:3.05,zf1:6.95,w:.56,h:.67,gold:false},
    gear:{...F22.gear,nose:{...F22.gear.nose,twin:true}},
  },
};
// Two original practice aircraft: a single-fin straight aerotrainer and a
// twin-fin naval trainer. Distinct geometry, not paint variants.
const originalTrainers:Record<string,AirSpec>={
  kestrel: stretchZ({...F16, pitot:0, wings:[{...F16.wings[0],x1:5.03,le1:8.25,c1:1.52,y1:.28}],
    canopy:{...F16.canopy,seats:2,zf1:F16.canopy.zf1+1.24,bows:[.49]},
    fins:[{...F16.fins[0],h:F16.fins[0].h*.90}],noz:F16.noz.map(n=>({...n,r:n.r*.91}))},.88),
  ternjet:stretchZ({...F18,pitot:0, wings:[{...F18.wings[0],x1:6.17,le1:9.4,c1:1.68,y1:.28}],
    fins:F18.fins.map(f=>({...f,cant:.22,h:f.h*.84})),
    canopy:{...F18.canopy,seats:2,zf1:F18.canopy.zf1+1.6,bows:[.52]}},.88),
};
// Exterior art studies only. Reuse families where the real shapes are related,
// but every new ID has a separate shell definition and an empty payload.
const falconEarly:AirSpec={...F16,hp:[],pitot:.74,
  canopy:{...F16.canopy,zf1:6.00,h:.585,bows:[]},
  stab:{...F16.stab!,x1:2.62,c0:1.85,c1:.72},
  fins:[{...F16.fins[0],le0:10.76,c0:3.32,h:2.52}],
  noz:F16.noz.map(n=>({...n,r:.443})),
};
const f16Pair=(s:AirSpec,late:boolean):AirSpec=>({...s,hp:[],pitot:.74,
  body:s.body.map(b=>b.f>.23&&b.f<.53?{...b,t:b.t+(late?.075:.045)}:b),
  canopy:{...s.canopy,zf1:late?7.87:7.58,h:late?.685:.66,frameless:false,seats:2,bows:late?[.17,.48]:[.49]},
});
const eagleSingle=(early:boolean):AirSpec=>({...F15,hp:[],pitot:0,lowVis:!early,
  canopy:{...F15.canopy,seats:1,zf0:3.67,zf1:early?6.93:7.17,h:early?.66:.69,bows:[]},
  fins:[{...F15.fins[0],h:early?2.96:3.05,le1:early?17.32:17.0,c1:early?1.12:1.31}],
  pods:F15.pods!.map(rows=>rows.map(([f,x,y,w,t,b,n])=>[f,x,y,w*(early?.94:.98),t,b,n])),
});
const flankerEarly:AirSpec={...SU35,hp:[],pitot:.78,
  stinger:st([[.87,.44,.35,.29,2.4],[.96,.30,.27,.22,2.3],[1,.13,.14,.14,2]]),
  fins:[{...SU35.fins[0],h:3.42,c0:3.82,c1:1.35,le1:19.05}],
  wings:[{...SU35.wings[0],x1:6.99,le1:14.34,c1:1.4}],
  canopy:{...SU35.canopy,zf0:4.46,zf1:8.37,h:.725},
  noz:SU35.noz.map(n=>({...n,kind:'round',r:.544})),
};
const flankerTwin:AirSpec={...flankerEarly,
  canopy:{...flankerEarly.canopy,zf1:10.06,h:.79,bows:[.16,.50],seats:2},
  fins:[{...flankerEarly.fins[0],h:3.99}],
  body:flankerEarly.body.map(b=>b.f>=.24&&b.f<=.43?{...b,t:b.t*1.11}:b),
};
const foreplane:Surf={x0:.87,x1:2.55,le0:6.69,le1:7.89,c0:2.25,c1:.68,y0:.22,y1:.38,tc:.048};
const seaFlanker=(china:boolean):AirSpec=>({...flankerEarly,insignia:china?'chn':'rus',lowVis:china,pitot:china?.54:.74,
  canard:{...foreplane,x1:china?2.64:2.48,y1:china?.30:.35},
  body:flankerEarly.body.map(b=>b.f>.38&&b.f<.7?{...b,w:b.w*(china?1.07:1.04)}:b),
  wings:[{...flankerEarly.wings[0],x1:china?7.47:7.51,le1:china?14.3:14.56,c0:china?6.64:6.47,c1:china?1.66:1.72}],
  fins:[{...flankerEarly.fins[0],h:china?3.61:3.48,c1:china?1.52:1.39}],
  stab:{...flankerEarly.stab!,x1:china?5.20:5.35,c1:china?1.46:1.36},
  stinger:st([[.86,.44,.33,.29,2.4],[.92,.31,.24,.26,2.3],[.952,.19,.14,.17,2]]),
  gear:{...flankerEarly.gear,nose:{...flankerEarly.gear.nose,twin:true}},
  canopy:{...flankerEarly.canopy,zf0:china?4.42:4.63,zf1:china?8.46:8.29,h:china?.72:.76},
});
/** An original heavy display airframe. Model units and contour ratios are
 * artistic choices; no payload, real specifications, or real performance. */
const swan:AirSpec={
  L:42,insignia:'rus',lowVis:true,pitot:0,
  body:st([[0,.035,.033,.035,2,-.16],[.038,.36,.36,.34,2,-.14],[.088,.83,.74,.75,2,-.11],
    [.14,1.21,1.07,1.08,2.15,0],[.19,1.45,1.26,1.32,2.3,0],
    [.25,1.6,1.42,1.48,2.28,.075],[.33,1.80,1.54,1.56,2.35,.08],
    [.43,2.21,1.61,1.43,2.86,.06],[.54,2.32,1.59,1.32,3.25,.05],
    [.64,2.17,1.48,1.22,3,.015],[.73,1.84,1.22,.96,2.8,0],
    [.83,1.36,.82,.68,2.43,.06],[.91,.78,.48,.4,2.25,.12],
    [.963,.41,.29,.23,2.2,.08],[1,.15,.09,.09,2.25,.03]]),
  pods:[[[.50,4.05,-.63,1.48,.77,.82,3.5],[.56,4.08,-.65,1.58,.91,1.04,3.2],
    [.62,4.08,-.75,1.6,.94,1.02,3],[.71,4.11,-.77,1.62,.91,1,2.92],
    [.79,4.09,-.75,1.59,.87,.92,2.8],[.824,4.05,-.73,1.56,.78,.82,2.62]]],
  intakes:[{rows:[[.405,3.97,-.58,1.39,.79,.75,3.8],[.48,4.01,-.62,1.47,.83,.83,3.6],
    [.57,4.05,-.75,1.57,.98,.99,3.22],[.64,4.08,-.77,1.59,.96,1.01,3]]}],
  lex:{x0:1.49,x1:7.02,le0:10.5,le1:17.42,c0:18.65,c1:8.32,y0:.16,y1:.075,tc:.105,
    kinks:[[.28,12.5,16.46],[.62,14.51,13.92],[.82,16.15,10.84]]},
  wings:[{x0:-.31,x1:14.1,le0:-.73,le1:3.94,c0:8.24,c1:2.11,y0:0,y1:.69,tc:.051,
    ail:[.68,.94,.72],flap:[.11,.62,.74],swing:{px:6.92,pz:18.05,min:.08,max:1.09}}],
  stab:{x0:.80,x1:6.9,le0:32.56,le1:38.9,c0:7.74,c1:1.61,y0:.09,y1:.31,tc:.042,pivot:.45},
  fins:[{x:0,y:.71,le0:29.25,le1:38.35,c0:10.02,c1:1.74,h:6.2,cant:0,tc:.065,rud:[.12,.90,.715]}],
  noz:[{x:3.38,y:-.76,zf:34.28,r:.59,len:1.10,kind:'round'},
    {x:4.74,y:-.76,zf:34.28,r:.59,len:1.10,kind:'round'}],
  canopy:{zf0:6.97,zf1:10.63,w:1.03,h:.52,bows:[.25,.58],seats:2,side:true},
  gear:{nose:{zf:8.45,r:.43,twin:true},main:{x:3.7,zf:23.86,r:.59,tandem:true,mode:'in',y:-.85}},
  hp:[],
};
const transportBody=st([[0,.09,.08,.07,2,.18],[.045,.87,.70,.55,2,.23],[.104,1.5,1.22,1.02,2.3,.11],[.18,1.96,1.75,1.48,2.8,0],[.31,2.05,1.79,1.57,3,0],[.64,2.04,1.78,1.50,3,0],[.77,1.65,1.59,.96,2.4,.25],[.91,.91,.96,.48,2,.55],[1,.14,.15,.13,2,.69]]);
const horizon:AirSpec={
  L:39,insignia:'usa',lowVis:true,pitot:0,
  body:transportBody.map(b=>({...b,w:b.w*.88,t:b.t*.92,b:b.b*.88})),
  wings:[{x0:1.34,x1:17.7,le0:14.2,le1:23.1,c0:8.22,c1:1.74,y0:-.75,y1:.22,tc:.095,ail:[.72,.94,.73],flap:[.1,.69,.74]}],
  stab:{x0:.8,x1:7.2,le0:30.9,le1:35.3,c0:5.9,c1:1.23,y0:.75,y1:1.42,tc:.08},
  fins:[{x:0,y:.98,le0:29.7,le1:35,c0:7.5,c1:1.39,h:5.83,cant:0,rud:[.13,.91,.76]}],
  intakes:[],noz:[],hp:[],canopy:{zf0:3.3,zf1:6.9,w:1.08,h:.48,bows:[.20,.53,.77],seats:2,side:true},
  gear:{nose:{zf:6.41,r:.35,twin:true},main:{x:3.8,zf:20.4,r:.48,tandem:true,mode:'in'}}
};
const heron:AirSpec={
  L:30,insignia:'usa',lowVis:true,pitot:0,body:transportBody,
  wings:[{x0:1.35,x1:15.3,le0:9.4,le1:12.32,c0:7.13,c1:2.68,y0:1.27,y1:.83,tc:.098,ail:[.74,.94,.72],flap:[.09,.69,.73]}],
  stab:{x0:.6,x1:5.65,le0:23.30,le1:25.63,c0:4.85,c1:1.82,y0:1.15,y1:1.17,tc:.108},
  fins:[{x:0,y:1.25,le0:20.9,le1:25.8,c0:7.3,c1:2.15,h:5.37,cant:0,rud:[.09,.91,.71]}],
  intakes:[],noz:[],hp:[],canopy:{zf0:3.02,zf1:6.29,w:1.12,h:.51,bows:[.18,.49,.74],seats:2,side:true},
  gear:{nose:{zf:5.14,r:.29,twin:true},main:{x:2.3,zf:14.5,r:.41,tandem:true,mode:'in'}}
};
// Original tailless survey aircraft; dimensions are art units, not those of any existing aircraft.
const manta:AirSpec={
  L:27,insignia:'usa',lowVis:true,pitot:0,
  body:st([[0,.028,.027,.026,2,.06],[.058,.39,.25,.20,2,0],[.13,1.04,.52,.48,2.8,.01],
    [.22,1.89,.83,.66,3.33,.07],[.36,2.79,1,.77,3.22,.06],[.52,3.54,.87,.69,3.1,0],
    [.65,3.26,.68,.55,3.3,.04],[.795,2.51,.43,.37,3,.1],[.92,1.22,.25,.22,2.5,.05],[1,.10,.05,.05,2,.03]]),
  wings:[{x0:1.22,x1:19.23,le0:2.39,le1:17.78,c0:22.28,c1:1.29,y0:.17,y1:.45,tc:.075,
    kinks:[[.24,6.7,16.22],[.52,11.89,12.69],[.76,15.61,3.67]],elevon:[[.17,.48,.77],[.55,.73,.72],[.77,.96,.65]]}],
  fins:[],noz:[{x:2.31,y:-.06,zf:21.46,r:.38,len:.76,kind:'round'}],
  intakes:[],hp:[],
  canopy:{zf0:5.0,zf1:8.20,w:.86,h:.39,bows:[.3,.65],seats:2,side:true},
  gear:{nose:{zf:6.95,r:.32,twin:true},main:{x:3.2,zf:15.6,r:.47,tandem:true,mode:'in'}}
};
const museumStudies:Record<string,AirSpec>={
  swan,horizon,heron,manta,
  f16a:falconEarly,
  f16b:f16Pair(falconEarly,false),
  f16d:f16Pair(F16,true),
  f15a:eagleSingle(true),
  f15c:eagleSingle(false),
  f15e:{...F15,hp:[],pitot:0,
    pods:[...F15.pods!,[[.42,1.35,-.34,.22,.27,.26,2.1],[.55,1.52,-.39,.32,.38,.41,2.8],[.72,1.52,-.40,.35,.38,.43,2.8],[.86,1.42,-.37,.25,.24,.31,2.3],[.91,1.26,-.36,.09,.11,.12,2]]],
    canopy:{...F15.canopy,zf1:8.12,h:.73,bows:[.39]}},
  su27:flankerEarly,
  su27ub:flankerTwin,
  su30sm:{...flankerTwin,canard:foreplane,pitot:0,probe:[.52,.26,3.7],
    canopy:{...flankerTwin.canopy,zf1:10.35,h:.8,bows:[.18,.53]},wings:[{...flankerTwin.wings[0],le1:14.48,c1:1.52}]},
  su33:seaFlanker(false),
  j11b:{...flankerEarly,insignia:'chn',lowVis:true,pitot:.42,
     canopy:{...flankerEarly.canopy,zf0:4.48,zf1:8.18,h:.69,bows:[.19]},
     fins:[{...flankerEarly.fins[0],h:3.56,le1:19.2,c1:1.46}]},
  j15:seaFlanker(true),
};
// The ten added jets (steel-horizon/new-jets). Their exterior comes from that builder; the game adds its own canopy,
// seat, instrument panel and exhaust (buildNewJet). `raw` is the data as delivered, the rest a game-ready copy: hp
// stays empty (no pylons), and the A-10's pod exhausts, which the data keeps among its extras, become nozzle entries.
const NEW_JET_NOZ: Record<string, NozS[]> = { a10: [{ x: 1.45, y: .92, zf: 13.3, r: .36, len: .2, kind: 'round' }] };
// The 30 Cold War US/Soviet jets and prototypes (steel-horizon/coldwar-jets) use the same builder and path.
const newJets: Record<string, { raw: any; spec: AirSpec }> = Object.fromEntries([...NEW_JET_SPECS, ...COLD_WAR_SPECS, ...studies].map((raw) => [raw.id, { raw,
  spec: { ...raw, hp: [], intakes: raw.intakes ?? [], fins: raw.fins ?? [], noz: NEW_JET_NOZ[raw.id] ?? raw.noz ?? [] } as unknown as AirSpec }]));
export const newJetIds = Object.keys(newJets);
export const airSpec = (kind: string) => newJets[kind] ? newJets[kind].spec : heritageJet(kind) ? heritageModels[kind] : shapeStudies[kind] ?? originalTrainers[kind] ?? museumStudies[kind] ?? heavyEast[kind] ?? heavyWest[kind] ?? SPECS[kind] ?? F16;

// ---------------------------------------------------------------------------------------------- materials

const AMAT = {
  cockpit: () => M('air:cockpit', () => new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.8, metalness: 0.2 })),
  seat: () => M('air:seat', () => new THREE.MeshStandardMaterial({ color: 0x3a3a34, roughness: 0.85, metalness: 0.1 })),
  frame: () => M('air:frame', () => new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.55, metalness: 0.5 })),
  gearLeg: () => M('air:gear', () => new THREE.MeshStandardMaterial({ color: 0xd8dadb, roughness: 0.4, metalness: 0.55 })),
  chrome: () => M('air:chrome', () => new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.12, metalness: 1 })),
  bay: () => M('air:bay', () => new THREE.MeshStandardMaterial({ color: 0xc9ccc8, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide })),
  /** nozzle petals: heat-tinted titanium */
  petal: () => M('air:petal', () => new THREE.MeshStandardMaterial({ color: 0x6d6862, roughness: 0.5, metalness: 0.85, side: THREE.DoubleSide })),
  hot: () => M('air:hot', () => new THREE.MeshStandardMaterial({ color: 0x47403a, roughness: 0.6, metalness: 0.8, side: THREE.DoubleSide })),
  store: () => M('air:store', () => new THREE.MeshStandardMaterial({ color: 0xdcdcd6, roughness: 0.5, metalness: 0.15 })),
  storeDark: () => M('air:storeDark', () => new THREE.MeshStandardMaterial({ color: 0x5a5f55, roughness: 0.6, metalness: 0.25 })),
  tank: () => M('air:tank', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.5, metalness: 0.35 })),
  seeker: () => M('air:seeker', () => new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.08, metalness: 0.9 })),
  band: () => M('air:band', () => new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.6, metalness: 0.2 })),
  screen: () => M('air:screen', idleInstruments),
  hud: () => M('air:hud', () => new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0.18, depthWrite: false })),
  light: (c: number) => M('air:light' + c, () => new THREE.MeshBasicMaterial({ color: c })),
};

/**
 * Painted light only. Six projected rhombi share the existing soft-particle
 * batch. As the view turns down the axis they become concentric arcs instead
 * of a single blown-out white dot. No simulation values are derived here.
 */
export function flameMaterial() {
  return M('air:flame', () => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAB: { value: 0 }, uThr: { value: 0 } },
      vertexShader: `uniform float uTime, uAB, uThr;
        attribute vec2 aC;
        attribute vec3 aP; // progress, brush size, layer (0 = bloom, 1 = facets)
        varying vec2 vC;
        varying vec3 vCol;
        varying float vA, vLayer, vOblique, vBreath;
        void main(){
          float v = aP.x;
          vLayer = aP.z;
          vC = aC;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 axis = -normalize(modelViewMatrix[2].xyz);
          // View-space slope, including the off-centre perspective of a chase camera.
          vec2 dv = axis.xy + mv.xy * axis.z / max(0.01, -mv.z);
          float slope = length(dv);
          vec2 along = slope > 0.0001 ? dv / slope : vec2(1.0, 0.0);
          vec2 across = vec2(-along.y, along.x);
          float side = smoothstep(0.03, 0.34, slope);
          vOblique = side;
          float ripple = sin(uTime * 19.0 - v * 31.0);
          vBreath = ripple;
          if (vLayer > 0.5) {
            float sz = aP.y * (1.0 + 0.035 * ripple);
            float spread = min(1.0, slope);
            vec2 span = mix(vec2(1.34),vec2(2.04 * spread + 0.18,1.06),side);
            mv.xy += sz * (along * (aC.x * span.x + 0.044 * ripple) + across * aC.y * span.y);
            vA = smoothstep(0.09,0.68,uAB) * (1.0 - 0.81 * v) *
                 mix(0.23,0.26 + 0.42 * spread,side) * (0.94 + 0.06 * ripple);
            vCol = mix(vec3(0.5,0.72,1.0),vec3(1.0,0.5,0.29),smoothstep(0.05,0.56,v));
          } else {
            float reach = mix(0.30 + 0.22 * uThr, 1.0, uAB);
            float fade = 1.0 - smoothstep(reach * 0.21, reach, v);
            float sz = aP.y * (0.72 + 0.14 * uThr + 0.44 * uAB + 0.067 * ripple);
            // Preserve the flattened highlight at rectangular exits, including in tail view.
            vec2 aspect = vec2(length(modelViewMatrix[0].xyz), length(modelViewMatrix[1].xyz));
            vec2 local = vec2(dot(aC,along),dot(aC,across));
            mv.xy += sz * (along * local.x * mix(aspect.x,1.0,side) + across * local.y * aspect.y);
            vA = mix(0.012 + 0.024 * uThr,0.188,uAB) * fade * mix(0.24, 0.33 + 0.67 * min(1.0,slope),side);
            vec3 hot = mix(vec3(0.38,0.48,1.0),vec3(1.0,0.27,0.066),smoothstep(0.01,0.73,v));
            vCol = mix(vec3(0.46,0.53,0.77), hot, uAB);
          }
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec2 vC;
        varying vec3 vCol;
        varying float vA, vLayer, vOblique, vBreath;
        void main(){
          float d = length(vC);
          vec3 color = vCol;
          float a;
          if (vLayer > 0.5) {
            // Soft diamond core plus an independently legible thin rim.
            vec2 q = abs(vC);
            float edge = mix(d, (q.x + q.y) * 0.79 + d * 0.21, vOblique);
            float flow = sin(vC.x * 8.0 - 2.8 * vBreath + vC.y * 0.58);
            float rim = 1.0 - smoothstep(0.0,0.288,abs(edge - 0.664 + flow * 0.041));
            float core = 1.0 - smoothstep(0.024,0.91,edge);
            float beam = mix(1.0,1.0 - smoothstep(0.0,0.72,q.y),vOblique);
            a = vA * (rim * mix(0.50,0.20,vOblique) + core * mix(0.13,0.93,vOblique) + beam*core*.3);
            color = mix(color, vec3(0.93,0.96,1.0),0.46 * core);
          } else {
            a = pow(max(0.0,1.0-d),1.18) * vA;
          }
          if (a < 0.002) discard;
          gl_FragColor = vec4(color, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      // Every sprite is screen-facing and CCW. Only one pass is needed.
      side: THREE.FrontSide,
    });
    m.userData.flame = true;
    return m;
  }) as THREE.ShaderMaterial;
}

/** Sprite strip for a plume of nozzle radius r: N plume sprites over length L plus shock-diamond sprites. */
function flameGeometry(r: number, L: number, offset:number) {
  const pos: number[] = [], C: number[] = [], P: number[] = [], idx: number[] = [];
  const quad = (z: number, v: number, size: number, kind: number) => {
    const b = pos.length / 3;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(0, 0, z); C.push(cx, cy); P.push(v, size, kind); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // dense enough that neighbouring sprites overlap by about three quarters, so the plume reads as one continuous
  // flame from the side instead of a string of beads
  // Wound toward the tail in the shader. This shares the plume pass and pivot.
  quad(.052*r,0,r*.94,2);
  const N = 46;
  for (let i = 0; i < N; i++) {
    const v = i / (N - 1);
    // leaves the nozzle at its radius, necks slightly, then swells and fades
    const w = r * (1.05 - 0.25 * Math.sin(Math.min(1, v / 0.12) * Math.PI / 2) + 0.9 * Math.max(0, v - 0.12));
    quad(-v * L, v, w, 0);
  }
  for (let k = 0; k < 6; k++) {
    const v = 0.070 + k * (0.143 - k * 0.005);
    quad(-v * L, v, r * (0.706 - k * 0.053), 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aSeed',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3).fill(offset*1.73),1));
  g.setIndex(idx);
  // every vertex sits on the axis and the vertex shader spreads the sprites (at most about 2.2 r) on screen: give
  // the plume a bounding sphere that holds them all, with room to spare, so it is culled off screen like any mesh
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -L / 2), L / 2 + 8 * r);
  return g;
}

// ---------------------------------------------------------------------------------------------- builder

export interface AirModel {
  root: THREE.Group; flames: THREE.Object3D[]; gear: THREE.Object3D; canopy: THREE.Object3D; cockpit: THREE.Object3D;
  surfaces: { ailL?: THREE.Object3D; ailR?: THREE.Object3D; stabL?: THREE.Object3D; stabR?: THREE.Object3D; rud?: THREE.Object3D[] };
}

type Ctl = 'spoiler' | 'ail' | 'flap' | 'elevon' | 'stab' | 'canard' | 'rud' | 'fin' | 'levcon' | 'brake';

/** Tag a moving part so the model factory can find it on every clone. */
function tagCs(o: THREE.Object3D, kind: Ctl, side: number) { o.userData.role = `cs:${kind}:${side}`; }

/**
 * Build context. `k` scales every station along the length (positions, chords, the fuselage loft) so that the airframe
 * ends at the published overall length L: the specs put the nozzle at the fuselage end, and round nozzles' petals then
 * hung 0.6-0.9 m beyond it (13 types measured 3.9-6.2% long). Nozzle petal lengths and all radii are not scaled.
 * `Lb` is the scaled fuselage length the body stations (fractions of L) are lofted along.
 */
export interface Ctx { art?:string; s: AirSpec; L: number; Lb: number; k: number; zN: number; paint: THREE.Material; near: THREE.Group; far: THREE.Group; root: THREE.Group; hi: boolean; /** gear height: the wheels' contact patch is at y = -gh */ gh: number }

const zOf = (c: Ctx, zf: number) => c.zN - c.k * zf;
/** Length scale for a spec: the largest k <= 1 for which no nozzle exit and no trailing edge lies aft of L. */
export function lengthScale(s: AirSpec) {
  let k = 1;
  const lim = (scaled: number, fixed = 0) => { if (scaled > 1e-6) k = Math.min(k, (s.L - fixed) / scaled); };
  for (const n of s.noz) if (n.kind !== 'rect') lim(n.zf, 0.62 * n.len);
  for (const w of [...s.wings.filter((x) => !x.swing), s.lex, s.stab, s.canard, s.levcon]) if (w) lim(Math.max(w.le0 + w.c0, w.le1 + w.c1));
  for (const f of [...s.fins, s.ventral]) if (f) lim(Math.max(f.le0 + f.c0, f.le1 + f.c1));
  return k;
}
/**
 * First airframe surface met by a ray (gear, flames, glass and stores excluded): used to seat gear legs, doors,
 * pylons and stabilator spindles on the structure actually built above or beside them, instead of on an estimate
 * of the fuselage section that can leave them hanging in the air.
 */
const _rc = new THREE.Raycaster();
function airframeHit(c: Ctx, origin: THREE.Vector3, dir: THREE.Vector3, far = 20): THREE.Vector3 | null {
  c.root.updateMatrixWorld(true);
  const meshes: THREE.Object3D[] = [];
  c.near.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    for (let q: THREE.Object3D | null = o; q && q !== c.near; q = q.parent) if (q.name === 'gear' || q.userData.noHit) return;
    const mat = m.material as THREE.Material & { transparent?: boolean };
    if (Array.isArray(mat) || mat.transparent || mat.userData?.flame || mat.userData?.glow) return;
    meshes.push(m);
  });
  _rc.set(origin, dir); _rc.near = 0; _rc.far = far;
  const h = _rc.intersectObjects(meshes, false)[0];
  return h ? h.point.clone().applyMatrix4(c.root.matrixWorld.clone().invert()) : null;
}
/** Height of the airframe's underside above (x, z), or null when nothing is built there. */
const undersideAt = (c: Ctx, x: number, z: number) => airframeHit(c, new THREE.Vector3(x, -12, z), new THREE.Vector3(0, 1, 0), 30)?.y ?? null;
/** Surface planform (metres aft of nose -> model z). */
function pf(c: Ctx, w: Surf): Planform {
  return { rootX: w.x0, tipX: w.x1, rootLE: zOf(c, w.le0), tipLE: zOf(c, w.le1), rootC: w.c0 * c.k, tipC: w.c1 * c.k, rootY: w.y0 ?? 0, tipY: w.y1 ?? w.y0 ?? 0, tc: w.tc ?? 0.05, tcTip: w.tcTip, kinks: w.kinks?.map(([s, le, ch]) => [s, zOf(c, le), ch * c.k] as [number, number, number]) };
}

/** Build a lifting surface (both sides) with its hinged control surfaces into `dst` (near) and a plain copy into `far`. */
function surface(c: Ctx, p: Planform, cuts: { kind: Ctl; s0: number; s1: number; cf: number }[], frame: (side: number) => THREE.Object3D, hiN: [number, number]) {
  for (const side of [1, -1]) {
    const mirror = side < 0;
    const fr = frame(side); c.near.add(fr);
    const part = new Part(0.2);
    // fixed panels around the cuts: spanwise strips, each cut strip keeps the part ahead of the hinge
    const sorted = cuts.slice().sort((a, b) => a.s0 - b.s0);
    // Each span strip used to receive a complete wing budget, including slivers
    // one or two percent wide. Preserve the chord resolution and crease points.
    const rowsFor = (a:number,b:number) => c.art && !p.kinks?.length ?
      Math.max(1,Math.ceil((b-a)*hiN[0]*.76)) : hiN[0];
    let s = 0;
    for (const cu of sorted) {
      if (cu.s0 > s + 1e-3) part.add(c.paint, wingPatch(p, s, cu.s0, 0, 1, mirror, rowsFor(s,cu.s0), hiN[1]), 0xffffff);
      part.add(c.paint, wingPatch(p, cu.s0, cu.s1, 0, cu.cf - 0.003, mirror, rowsFor(cu.s0,cu.s1), hiN[1]), 0xffffff);
      // hinged surface: a separate group rotating about the hinge line
      const h = hingeFrame(p, cu.s0, cu.s1, cu.cf, mirror);
      const pivot = new THREE.Group(); h.o.add(pivot); fr.add(h.o);
      const g = wingPatch(p, cu.s0 + 0.001, cu.s1 - 0.001, cu.cf, 1, mirror, Math.max(2, hiN[0] >> 1), 5).applyMatrix4(h.inv);
      const pp = new Part(0.2); pp.add(c.paint, g, 0xffffff); pp.build(pivot);
      tagCs(pivot, cu.kind, side);
      s = cu.s1;
    }
    if (s < 1 - 1e-3) part.add(c.paint, wingPatch(p, s, 1, 0, 1, mirror, rowsFor(s,1), hiN[1]), 0xffffff);
    part.build(fr);
    // far copy: one coarse patch
    const ff = frame(side); c.far.add(ff);
    const fp = new Part(0.2); fp.add(c.paint, wingPatch(p, 0, 1, 0, 1, mirror, 2, 4), 0xffffff); fp.build(ff, false);
  }
}

/** All-moving surface (stabilator, canard, all-moving fin): the whole panel turns about a spanwise pivot. */
function allMoving(c: Ctx, p: Planform, kind: Ctl, pivotC: number, frame: (side: number) => THREE.Object3D) {
  for (const side of [1, -1]) {
    const mirror = side < 0;
    const fr = frame(side); c.near.add(fr);
    const h = hingeFrame(p, 0, 1, pivotC, mirror);
    // the pivot axis runs straight across (perpendicular to the body), not along a swept chord line
    const root = pfPoint(p, 0, pivotC, 0); root.x *= side;
    const fx = new THREE.Group(); fx.position.copy(root);
    const ax = new THREE.Vector3(side, 0, 0), tip = pfPoint(p, 1, pivotC, 0); tip.x *= side; tip.z = root.z;
    const dir = tip.clone().sub(root).normalize();
    if (dir.x * side < 0) dir.negate();
    const X = side > 0 ? dir : dir.clone().negate(); // always +x-ish so rotation.x > 0 lifts the trailing edge
    const Z = new THREE.Vector3().crossVectors(X, new THREE.Vector3(0, 1, 0)).normalize(); if (Z.z < 0) Z.negate();
    const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const mtx = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(root);
    fx.quaternion.setFromRotationMatrix(mtx);
    const pivot = new THREE.Group(); fx.add(pivot); fr.add(fx);
    const pp = new Part(0.2); pp.add(c.paint, wingPatch(p, 0, 1, 0, 1, mirror, 4, 10).applyMatrix4(mtx.clone().invert()), 0xffffff); pp.build(pivot);
    // spindle: where the panel root stands off the body (stabilators beside the engine nacelles or tail booms),
    // a short faired shaft carries it to the structure
    const toBody = airframeHit(c, new THREE.Vector3(root.x, root.y, root.z), new THREE.Vector3(-side, 0, 0), Math.abs(root.x) + 0.5);
    const gap = toBody ? Math.abs(root.x - toBody.x) : 0;
    if (gap > 0.02) {
      const sp = new Part(0.2), rr = Math.min(0.11, p.rootC * 0.04);
      sp.add(c.paint, new THREE.CylinderGeometry(rr, rr * 1.15, gap + 0.12, 10).rotateZ(Math.PI / 2).translate(root.x - side * (gap / 2 + 0.04), root.y, root.z), 0xffffff);
      sp.build(fr);
    }
    tagCs(pivot, kind, side);
    void h; void ax;
    const ff = frame(side); c.far.add(ff);
    const fp = new Part(0.2); fp.add(c.paint, wingPatch(p, 0, 1, 0, 1, mirror, 1, 4), 0xffffff); fp.build(ff, false);
  }
}

/** Graphic trim for the Tomcat. Both shoulders follow the painted loft, so
 * their seams stay on the skin when seen from the side or between the fins. */
function tomcatTail(c: Ctx, hi: Part, lo: Part) {
  const art = new Brushwork(), distant = new Brushwork();
  const pod = rows(F14.pods![0]);
  const ink = 0x36404e, edge = 0xa6adb0;
  const aft = c.zN - c.Lb;
  for (const side of [-1, 1]) {
    const skin = (u: number, a: number) => {
      const p = ringPoint(sampleStation(pod, u), a);
      return dot(side * (p.x + .012 * Math.cos(a)), p.y + .012 * Math.sin(a), c.zN - c.Lb * u);
    };
    // Stagger the dark seams and bright edges as the shoulders round off.
    const seam = (u: number, a: number) => skin(u, side > 0 ? a : 2.37 - a);
    for (const f of [.769, .843, .922, .955]) {
      art.patch(seam, f, -.55, f + .0014, 2.92, ink, 1, 14);
      art.patch(seam, f + .0014, -.55, f + .0025, 2.92, edge, 1, 14);
    }
    for (const a of [.46, 2.17]) {
      art.patch(skin, .738, a, .953, a + side * .026, ink, 12);
      art.patch(skin, .77, a + side * .026, .922, a + side * .045, edge, 9);
    }
    // Two short, offset bands carry the colour break around the underside.
    for (const [u, v, tone, end] of [
      [.968, .973, ink, 0x272a2f], [.973, .98, 0x777776, 0x52545b],
      [.98, .992, 0x646167, 0x777476], [.992, .995, ink, 0x26282f],
      [.995, 1, 0x8d8380, 0x6c696f]
    ]) art.patch((a, f) => skin(f, -side * a), 0, u, Math.PI * 2, v, tone, 28, 1, end);
    // Swept inboard accents frame the central panel without covering it.
    const shoulder = (u: number, v: number) => skin(.787 + .124 * u, 1.89 + side * .34 * (v - .5) + .13 * u);
    art.edge(shoulder, [[0, .5], [.15, .02], [.94, .02], [1, .5], [.94, .98], [.15, .98], [0, .5]], .025, ink, 3);
    for (let i = 0; i < 4; i++) {
      const u = .61 + i * .066;
      art.patch(shoulder, u, .26, u + .033, .83, ink, 1, 2, 0x707e8c);
    }
  }
  // Static exterior only: a rounded shoe blends each painted fin into the
  // shoulder. Sample the actual pod skin instead of laying a horizontal
  // plate between it and the fin. No extra materials, meshes or animation.
  const fin = F14.fins[0];
  const plan: Planform = {rootX:0, tipX:fin.h, rootLE:zOf(c,fin.le0), tipLE:zOf(c,fin.le1),
    rootC:fin.c0*c.k, tipC:fin.c1*c.k, rootY:0, tipY:0, tc:fin.tc};
  for (const side of [-1, 1]) {
    const shoe = (v:number,u:number,lift=0) => {
      const f=(fin.le0-.54+u*(fin.c0+.80))/c.L;
      const p=sampleStation(pod,f);
      const taper=Math.sin(Math.PI*u)**.68;
      const x=side*fin.x+v*(.018+.239*taper);
      const dx=Math.abs(side*x-p.x!)/p.w, n=p.n??2;
      const top=p.y!+p.t*Math.max(0,1-dx**n)**(1/n);
      const bell=(1-v*v)**2;
      return dot(x,top+.013+lift+taper*bell*.237,c.zN-c.Lb*f);
    };
    for (const [b,nz,nv] of [[art,9,6],[distant,3,2]] as const) {
      b.patch(shoe,-1,0,1,1,0x879299,nv,nz,0x7a858b);
    }
    // Rolled edging and offset fasteners, all on the sculpted surface.
    for(const flank of [-1,1]) {
      const lifted=(v:number,u:number)=>shoe(v,u,.0038);
      art.patch(lifted,.89*flank-.027,.12,.89*flank+.027,.89,0x535f69,1,9);
      for(const u of [.20,.39,.59,.79]) {
        const v=.72*flank;
        art.patch(lifted,v-.032,u-.0028,v+.032,u+.0028,0xb7bbbb,1,1,0x65717a);
      }
    }

    // A muted, original harbour pennant. Only the fixed fin carries
    // brushwork: leave a visible gap before the movable panel. The upper
    // stripe survives at distant LOD; tiny stencils only appear up close.
    const R=Math.PI/2-side*fin.cant, cs=Math.cos(R), sn=Math.sin(R);
    for(const face of [-1,1] as const) {
      const onFin=(u:number,v:number,lift=.008) => {
        const q=pfPoint(plan,v,u,face), h=q.y+face*lift;
        return dot(side*fin.x+cs*q.x-sn*h,fin.y+sn*q.x+cs*h,q.z);
      };
      const header=(u:number,v:number)=>onFin(u,.747+.079*u+v*(.202-.074*u));
      for(const b of [art,distant]) {
        b.patch(header,.018,0,.977,1,0x586775,b===art?5:2,1,0x707e89);
        if(b===art)b.patch((u,v)=>onFin(u,.737+.079*u+v*.010),.026,0,.968,1,0xc4c7c3,4);
      }
      if(face===-side) {
        const pennant=(u:number,v:number)=>onFin(.163+u*.46,.428+.17*u+v*(.095-.076*u));
        art.patch(pennant,0,0,1,1,0x657886,6,1,0x98a7ac);
        art.patch((u,v)=>onFin(.176+.372*u,.396+.162*u+v*(.023-.018*u)),0,0,1,1,0xb5bcbc,5);
        // Keep the characters left-to-right on either outboard face.
        const ident=(u:number,v:number)=>onFin(side>0?.175+u*.46:.635-u*.46,.206+.112*v);
        art.label(ident,'014',0,0,1,1,0x596874);
      }
    }
  }
  // The central tail cap used to read like a flat plate from behind.
  // Crown the surface and roll down the shoulders to create a sculpted,
  // painted silhouette; leave the engine and control-surface geometry alone.
  const lip = (u: number, v: number) => {
    const width = .535 - v * (.073 + .067 * v);
    const shoulder = Math.abs(u);
    const y = (.056 - .033 * v) * (1 - .54 * shoulder * shoulder) +
      .046 * (1 - u * u) * Math.sin(Math.PI * v);
    return dot(width * u, y, aft + .055 - v * (.46 - .095 * u * u));
  };
  const lower = (u: number, v: number) => {
    const p = lip(-u, v);
    p.y *= -.78;
    return p;
  };
  for (const [b, nx, nz] of [[art, 8, 5], [distant, 4, 2]] as const) {
    b.patch(lip, -1, 0, 1, 1, 0x909ba5, nx, nz, 0x555e6b);
    b.patch(lower, -1, 0, 1, 1, 0x616d78, nx, nz, ink);
    for (let i = 0; i < nx; i++) {
      const a = -1 + 2 * i / nx, e = -1 + 2 * (i + 1) / nx;
      b.quad(lip(a, 1), lip(e, 1), lower(-e, 1), lower(-a, 1), edge, ink);
    }
    for (let i = 0; i < nz; i++) {
      const a = i / nz, e = (i + 1) / nz;
      for (const side of [-1, 1]) {
        const q = [lip(side, a), lip(side, e), lower(-side, e), lower(-side, a)] as const;
        if (side > 0) b.quad(...q, ink, 0x252f3a);
        else b.quad(q[3], q[2], q[1], q[0], ink, 0x252f3a);
      }
    }
  }
  const raisedCap = (u: number, v: number) => {
    const p = lip(u, v);
    p.y += .002;
    return p;
  };
  // Painted join and highlights follow the crown instead of floating.
  art.patch(raisedCap, -.71, .535, .71, .56, ink, 8);
  for (const side of [-1, 1]) {
    art.patch(raisedCap, .69 * side - .019, .12, .69 * side + .019, .81, edge, 1, 5);
  }
  const panel = (u: number, v: number) => {
    const f = .946 + .053 * v;
    const p = ringPoint(sampleStation(c.s.body, f), Math.PI * .5 - u);
    return dot(p.x, p.y + .014, c.zN - f * c.Lb);
  };
  art.patch(panel, -.77, .68, .77, .716, ink, 12);
  for (const side of [-1, 1]) {
    art.patch(panel, .787 * side - .016, .012, .787 * side + .016, .89, ink, 1, 8);
    art.patch(panel, .96 * side - .08, .18, .96 * side + .08, .62, 0x586572, 2, 5);
  }
  art.bake(hi);
  distant.bake(lo);
}

/** Model paint only: the slightly warm outer collars and dark inner nacelle
 * walls separate the aft volumes instead of blending into a single gray slab.
 * Recolor existing skin vertices, with no new materials or silhouettes. */
function tintTomcatAft(g: THREE.BufferGeometry, c: Ctx, stations: Station[], side: number) {
  const p = g.attributes.position, tint = new Float32Array(3 * p.count).fill(1);
  for (let i = 0; i < p.count; i++) {
    const f = (c.zN - p.getZ(i)) / c.Lb;
    if (f <= .806) continue;
    const r = sampleStation(stations, f);
    const angle = Math.atan2(p.getY(i) - (r.y ?? 0), side * (p.getX(i) - (r.x ?? 0)));
    const inner = Math.max(0, -Math.cos(angle)), belly = Math.max(0, -Math.sin(angle));
    const rear = THREE.MathUtils.smoothstep(f, .806, .919);
    const collar = THREE.MathUtils.smoothstep(f, .898, .969);
    const seam = .5 + .5 * Math.cos(angle * 8 + .65);
    const shadow = rear * (.20 + .29 * inner + .07 * belly + .065 * seam);
    tint[3*i] = 1 - shadow + .10 * collar * (1 - .49 * inner);
    tint[3*i+1] = 1 - shadow - .04 * collar;
    tint[3*i+2] = 1 - shadow - .105 * collar + .055 * rear * inner;
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  return g;
}

function fuselage(c: Ctx, kind:string) {
  const s = c.s, hi = new Part(0.2), lo = new Part(0.2);
  // the cockpit is open in the skin under the canopy so the pilot sees the panel, and the tub shows through the glass
  const cs = s.canopy, cz0 = zOf(c, cs.zf0), cz1 = zOf(c, cs.zf1), cL = cz0 - cz1;
  const sill = (z: number) => { const b = sampleStation(s.body, (c.zN - z) / c.Lb); return (b.y ?? 0) + b.t * 0.78; };
  const ow = (cs.side ? cs.w * 0.92 : cs.w * 0.82);
  // 2D nozzles replace the aft body between their sidewalls: the skin is opened there so the nozzle cavity reads
  const rect = s.noz.filter((n) => n.kind === 'rect').map((n) => ({ x: n.x, w: n.r + 0.09, zh: zOf(c, n.zf) + 0.25 + (kind === 'f22' ? 1.1 : 0.02) })); // the F-22's engine duct needs the room; its decks close the skin
  const inNoz = (x: number, z: number) => rect.some((n) => z < n.zh && Math.abs(Math.abs(x) - n.x) < n.w);
  const b1a=kind==='b1a', from=b1a?b1aNoseEnd:undefined, ring=b1a?32:36;
  const insideGlazing=(x:number,y:number,z:number)=>z<cz0-cL*.2&&z>cz1+cL*.14&&
    Math.abs(x)<ow*(b1a?.51:1)&&y>sill(z)+(b1a?.02:-.12);
  hi.add(c.paint,cutTris(loftBody(s.body,c.Lb,c.zN,ring,b1a?62:72,{from,openNose:b1a,openTail:!!s.stinger}),
    (x,y,z)=>insideGlazing(x,y,z)||inNoz(x,z)),0xffffff);
  const shell=loftBody(s.body,c.Lb,c.zN,12,rect.length?16:c.art||b1a?12:14,{from,openNose:b1a});
  // The coarse aft cap can occlude the graphic trim when viewed from above.
  // Give that cap its own broad recess colour; keep the solid silhouette.
  if (rect.length) {
    const p=shell.attributes.position,tone=new Float32Array(3*p.count).fill(1);
    for(let i=0;i<p.count;i++)if(inNoz(p.getX(i),p.getZ(i))){
      tone[3*i]=.119;tone[3*i+1]=.152;tone[3*i+2]=.192;
    }
    shell.setAttribute('color',new THREE.BufferAttribute(tone,3));
  }
  lo.add(c.paint,shell);
  if (s.stinger) { hi.add(c.paint, loftBody(s.stinger, c.Lb, c.zN, 20, 12, { openNose: true }), 0xffffff); lo.add(c.paint, loftBody(s.stinger, c.Lb, c.zN, 8, 3, { openNose: true }), 0xffffff); }
  // radome: a darker composite cone over the first few percent of the nose
  const nose = s.body.filter((x) => x.f <= 0.12);
  if(b1a){
    const to=b1aNoseEnd;
    hi.add(b1aNosePaint(),loftBody(s.body,c.Lb,c.zN,ring,9,{to,openTail:true}));
    lo.add(b1aNosePaint(),loftBody(s.body,c.Lb,c.zN,12,2,{to,openTail:true}));
  }
  if (kind !== 'f15a' && nose.length >= 2 && !b1a && !kind.startsWith('t4') && !heritageJet(kind)) hi.add(MAT.radome(), loftBody(nose.map((x) => ({ ...x, w: x.w * 1.004, t: x.t * 1.004, b: x.b * 1.004 })), c.Lb, c.zN, 36, 10, { to: 0.075, openTail: true }));
  // engine pods / nacelles (mirrored)
  for (const pr of s.pods ?? []) for (const side of [1, -1]) {
    const stn = rows(pr).map((r) => ({ ...r, x: r.x! * side }));
    const open = kind!=='b1a'&&kind!=='b1b';
    const ends = {openNose:open,openTail:open};
    const nearPod = loftBody(stn, c.Lb, c.zN, c.art?24:28, c.art?22:30, ends);
    const farPod = loftBody(stn, c.Lb, c.zN, 10, 6, ends);
    if (s === F14) {
      hi.add(c.paint, tintTomcatAft(nearPod, c, stn, side));
      lo.add(c.paint, tintTomcatAft(farPod, c, stn, side));
    } else {
      hi.add(c.paint, nearPod, 0xffffff);
      lo.add(c.paint, farPod, 0xffffff);
    }
    if(!open){
      const head=stn[0];
      hi.add(MAT.dark(),new THREE.CircleGeometry(1,18).scale(head.w*.93,head.t*.89,1)
         .translate(head.x!,head.y!,c.zN-c.Lb*head.f+.008));
    }
  }
  if (s === F14) tomcatTail(c, hi, lo);
  // Exterior only. Near and distant views share the same painted contour.
  for (const it of s.intakes) {
    const sides = it.rows[0][1] > 0.01 ? [1, -1] : [0];
    for (const side of sides) {
      const stn = rows(it.rows).map((r) => ({ ...r, x: side ? r.x! * side : 0 }));
      paintCheek(c, kind === 'f15a' ? 'f15' : kind, stn, side, hi, lo);
    }
  }
  hi.build(c.near); lo.build(c.far, false);
}

function wings(c: Ctx) {
  const s = c.s;
  const flat0 = () => new THREE.Group();
  // Kestrel is the only fixture airframe. Group only its main wings, not
  // the fuselage strakes or tail. An explicit name preserves ownership when
  // groupFixedPaint batches the other static paint into the body.
  const mainFrame = s === originalTrainers.kestrel ? (side: number) => {
    const g = new THREE.Group(); g.name = wingArtGroup(wingArtSide(side)); return g;
  } : flat0;
  for (const w of s.wings) {
    const cuts: { kind: Ctl; s0: number; s1: number; cf: number }[] = [];
    if (w.ail && w.ail.length) cuts.push({ kind: 'ail', s0: w.ail[0], s1: w.ail[1], cf: w.ail[2] });
    if (w.flap) cuts.push({ kind: 'flap', s0: w.flap[0], s1: w.flap[1], cf: w.flap[2] });
    for (const e of w.elevon ?? []) cuts.push({ kind: 'elevon', s0: e[0], s1: e[1], cf: e[2] });
    // ailerons and flaps share a span range on some types (flaperons): keep only the aileron there
    const clean = cuts.filter((cu, i) => !cuts.some((o, j) => j !== i && o.kind === 'ail' && cu.kind === 'flap' && o.s0 < cu.s1 && cu.s0 < o.s1 && Math.abs(o.s0 - cu.s0) < 1e-6));
    if (w.swing) {
      // variable-sweep outer panel built in its own frame around the pivot
      const sw = w.swing;
      const pl: Planform = { rootX: 0, tipX: w.x1, rootLE: w.c0 * 0.45 * c.k, tipLE: (w.c0 * 0.45 - w.le1) * c.k, rootC: w.c0 * c.k, tipC: w.c1 * c.k, rootY: 0, tipY: w.y1 ?? 0, tc: w.tc ?? 0.06 };
      const frame = (side: number) => {
        const o = new THREE.Group(); o.position.set(side * sw.px, 0.12, zOf(c, sw.pz));
        // the panel is built at its minimum sweep; the pivot group turns it further back with speed
        const pv = new THREE.Group(); pv.userData.role = 'swing:' + side; pv.userData.min = sw.min; pv.userData.max = sw.max; o.add(pv);
        return o;
      };
      // build through the pivot group so the sweep animation turns everything on the panel
      for (const side of [1, -1]) {
        const mirror = side < 0;
        const outer = frame(side), pv = outer.children[0] as THREE.Group; c.near.add(outer);
        const part = new Part(0.2);
        let sx = 0;
        for (const cu of clean) {
          if (cu.s0 > sx) part.add(c.paint, wingPatch(pl, sx, cu.s0, 0, 1, mirror, 4, 12), 0xffffff);
          part.add(c.paint, wingPatch(pl, cu.s0, cu.s1, 0, cu.cf - 0.003, mirror, 6, 12), 0xffffff);
          const h = hingeFrame(pl, cu.s0, cu.s1, cu.cf, mirror);
          const pivot = new THREE.Group(); h.o.add(pivot); pv.add(h.o);
          const pp = new Part(0.2); pp.add(c.paint, wingPatch(pl, cu.s0 + 0.001, cu.s1 - 0.001, cu.cf, 1, mirror, 4, 5).applyMatrix4(h.inv), 0xffffff); pp.build(pivot);
          tagCs(pivot, cu.kind, side);
          sx = cu.s1;
        }
        if (sx < 1) part.add(c.paint, wingPatch(pl, sx, 1, 0, 1, mirror, 4, 12), 0xffffff);
        if(s===heavyWest.b1a)b1aWingArt(part,pl,side);
        part.build(pv);
        for(const [u,v] of [[.28,.52],[.55,.74]]) {
          const rows=hingeFrame(pl,u,v,.57,mirror),blade=new THREE.Group();
          rows.o.add(blade);pv.add(rows.o);
          const cover=new Part(.2);
          const g=wingPatch(pl,u+.007,v-.007,.565,.698,mirror,2,4).applyMatrix4(rows.inv).translate(0,.018,0);
          cover.add(c.paint,g,0xadb4b8);cover.build(blade);
          blade.userData.spoilerPaintSign=side;
          tagCs(blade,'spoiler',side);
        }
        // pivot fairing
        const pf2 = new Part(0.2); pf2.add(MAT.dark(), new THREE.CylinderGeometry(0.28, 0.28, 0.22, 16)); pf2.build(pv);
        const ff = frame(side); c.far.add(ff);
        const fp = new Part(0.2); fp.add(c.paint, wingPatch(pl, 0, 1, 0, 1, mirror, 2, 4), 0xffffff); fp.build(ff.children[0], false);
        ff.children[0].userData.role = 'swing:' + side;
      }
      continue;
    }
    if (w.crank) {
      // outer panel hinged up about the root chord line of the outer panel (fold joint)
      const inner = s.wings[0];
      const pl: Planform = { rootX: 0, tipX: w.x1, rootLE: zOf(c, w.le0), tipLE: zOf(c, w.le1), rootC: w.c0 * c.k, tipC: w.c1 * c.k, rootY: 0, tipY: 0, tc: w.tc ?? 0.05 };
      const frame = (side: number) => { const o = new THREE.Group(); o.position.set(side * inner.x1, inner.y1 ?? 0, 0); o.rotation.z = side * w.crank!; return o; };
      surface(c, pl, clean, frame, [6, 12]);
      continue;
    }
    surface(c, pf(c, w), clean, mainFrame, [10, 14]);
  }
  if (s.lex) surface(c, pf(c, s.lex), [], flat0, [8, 10]);
  if (s.levcon) allMoving(c, pf(c, s.levcon), 'levcon', s.levcon.pivot ?? 0.9, flat0);
  if (s.stab) allMoving(c, pf(c, s.stab), 'stab', s.stab.pivot ?? 0.42, flat0);
  if (s.canard) allMoving(c, pf(c, s.canard), 'canard', s.canard.pivot ?? 0.45, flat0);
}

function fins(c: Ctx) {
  const s = c.s;
  const list: { f: FinS; ventral: boolean }[] = s.fins.map((f) => ({ f, ventral: false }));
  if (s.ventral) list.push({ f: s.ventral, ventral: true });
  for (const { f, ventral } of list) {
    const p: Planform = { rootX: 0, tipX: f.h, rootLE: zOf(c, f.le0), tipLE: zOf(c, f.le1), rootC: f.c0 * c.k, tipC: f.c1 * c.k, rootY: 0, tipY: 0, tc: f.tc ?? 0.05 };
    const sides = f.x > 0.01 ? [1, -1] : [0];
    for (const side of sides) {
      const frame = () => {
        const o = new THREE.Group(); o.position.set(side * f.x, f.y, 0);
        // span up (or down for ventral fins); lean outward by the cant angle
        o.rotation.z = (ventral ? -Math.PI / 2 : Math.PI / 2) + (side ? -side * f.cant * (ventral ? -1 : 1) : 0);
        return o;
      };
      if (f.allMoving) {
        const fr = frame(); c.near.add(fr);
        const root = pfPoint(p, 0, 0.42, 0), tip = pfPoint(p, 1, 0.42, 0);
        const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
        void tip;
        const mtx = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(root);
        const fx = new THREE.Group(); fx.position.copy(root); fr.add(fx);
        const pivot = new THREE.Group(); fx.add(pivot);
        const pp = new Part(0.2); pp.add(c.paint, wingPatch(p, 0, 1, 0, 1, false, 4, 10).applyMatrix4(mtx.clone().invert()), 0xffffff); pp.build(pivot);
        if(c.art && !ventral)finArtwork(pivot,c.art,side,p,root);
        tagCs(pivot, 'fin', side || 1);
        const ff = frame(); c.far.add(ff); const fp = new Part(0.2); fp.add(c.paint, wingPatch(p, 0, 1, 0, 1, false, 1, 4), 0xffffff); fp.build(ff, false);
        continue;
      }
      const fr = frame(); c.near.add(fr);
      const part = new Part(0.2);
      if (f.rud) {
        const [r0, r1, cf] = f.rud;
        if (r0 > 0) part.add(c.paint, wingPatch(p, 0, r0, 0, 1, false, 2, 12), 0xffffff);
        part.add(c.paint, wingPatch(p, r0, r1, 0, cf - 0.015, false, 6, 12), 0xffffff);
        if (r1 < 1) part.add(c.paint, wingPatch(p, r1, 1, 0, 1, false, 3, 12), 0xffffff);
        const h = hingeFrame(p, r0, r1, cf, false);
        const pivot = new THREE.Group(); h.o.add(pivot); fr.add(h.o);
        const pp = new Part(0.2); pp.add(c.paint, wingPatch(p, r0 + 0.004, r1 - 0.004, cf, 1, false, 4, 5).applyMatrix4(h.inv), 0xffffff); pp.build(pivot);
        tagCs(pivot, 'rud', side || 1);
      } else part.add(c.paint, wingPatch(p, 0, 1, 0, 1, false, 6, 12), 0xffffff);
      // anti-collision light and a dielectric cap at the fin tip
      if (!ventral) { const tp = pfPoint(p, 1, 0.98, 0); part.add(AMAT.light(0xffffff), new THREE.SphereGeometry(0.06, 6, 4).translate(tp.x, tp.y, tp.z)); }
      // static dischargers trailing from the fixed fin tip (above the rudder)
      if (!ventral && (!f.rud || f.rud[1] < 0.93)) for (const sp of [0.985, 0.94]) wick(part, MAT.dark(), pfPoint(p, sp, 1, 0), new THREE.Vector3(1, 0, 0));
      if(!ventral&&s===heavyWest.b1a)b1aFinArt(part,p);
      part.build(fr);
      if(c.art && !ventral)finArtwork(fr,c.art,side,p);
      const ff = frame(); c.far.add(ff); const fp = new Part(0.2); fp.add(c.paint, wingPatch(p, 0, 1, 0, 1, false, 1, 4), 0xffffff); fp.build(ff, false);
    }
  }
}

/**
 * Two-dimensional convergent-divergent thrust-vectoring nozzle (F-22 / F119 pattern), built as separate parts:
 *   fixed shroud: two vertical sidewalls with raked trailing edges and edge rims, fixed upper and lower decks that
 *   fair into the aft fuselage; recessed interior duct with dark walls, flameholder spray bars and the turbine glow;
 *   upper and lower flaps, each its own group hinged on its forward edge (role noz:flapU / noz:flapL), with painted
 *   outer skins, heat-stained inner faces, edge thickness and hinge fairings.
 * The flaps open and close with throttle (exit area) and deflect together for pitch vectoring (+-20 degrees);
 * nothing outside the flaps moves. Returns the z of the flap trailing edges at rest (exhaust attachment).
 */
function f22Nozzle(c: Ctx, n: NozS, x: number, z: number, side: number, engine = false) {
  const W = n.r * 1.0, H = n.r * 0.84, Lf = n.r * 1.9; // half width and half height at the hinges, flap length
  const zh = z + 0.25; // hinge line
  const asm = new THREE.Group(); asm.position.set(x, n.y, zh); asm.name = 'nozzle2d:' + side;
  const fix = new Part(0.2);
  // side-profile (z, y) slab extruded across x between x0 and x1
  const slab = (pts: [number, number][], x0: number, x1: number) => {
    const sh = new THREE.Shape(); pts.forEach(([zz, yy], i) => (i ? sh.lineTo(zz, yy) : sh.moveTo(zz, yy))); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(x1, 0, 0);
    return g;
  };
  const wallT = 0.05, top = H + 0.08, bot = -H - 0.08;
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? W + 0.02 : -W - 0.02 - wallT, x1 = x0 + wallT;
    // sidewall: long top edge, raked trailing edge (the lower flap trails out beyond it)
    const prof: [number, number][] = [[1.6, top * 0.55], [0, top], [-Lf - 0.04, top], [-Lf * 0.5, bot], [1.6, bot * 0.55]];
    fix.add(c.paint, slab(prof, x0, x1), 0xffffff);
    // heat-stained inner face of the wall aft of the hinge and a dark rim along the raked edge
    const xi = sx > 0 ? x0 - 0.008 : x1;
    fix.add(AMAT.hot(), slab([[0, top - 0.02], [-Lf - 0.02, top - 0.02], [-Lf * 0.5 + 0.02, bot + 0.02], [0, bot + 0.02]], xi, xi + 0.008));
    const len = Math.hypot(Lf * 0.5 + 0.04, top - bot), ang = Math.atan2(top - bot, Lf * 0.5 + 0.04);
    fix.add(MAT.dark(), box(wallT + 0.02, 0.035, len).rotateX(ang).translate((x0 + x1) / 2, (top + bot) / 2, (-Lf - 0.04 - Lf * 0.5) / 2));
  }
  // fixed decks over and under the hinges, fairing forward into the aft body
  for (const sy of [1, -1]) {
    const y0 = sy * (H + 0.005), y1 = sy * (H + 0.075);
    const fo = engine ? 0.69 : 0.55, fi = engine ? 0.63 : 0.5; // room for the engine duct
    const prof: [number, number][] = sy > 0 ? [[0, y0], [0, y1], [1.6, sy * H * fo], [1.6, y0 * fi]] : [[0, y1], [0, y0], [1.6, y0 * fi], [1.6, sy * H * fo]];
    fix.add(c.paint, slab(prof, -W - 0.02, W + 0.02), 0xffffff);
    // hinge fairing tube across the nozzle
    fix.add(MAT.dark(), cylX(0.035, W * 2 + 0.02, 10).translate(0, sy * H, 0));
  }
  // the F-22 itself: engine and flap plates come from files; the walls, decks and hinges stay
  if (engine) {
    fix.build(asm);
    const shell = f22Engine(asm, side);
    for (const [sy, m] of [[1, shell.up], [-1, shell.low]] as const) {
      const flap = new THREE.Group(); flap.position.set(0, sy * H, 0); flap.userData.role = (sy > 0 ? 'noz:flapU:' : 'noz:flapL:') + side;
      flap.add(m); asm.add(flap);
    }
    c.near.add(asm);
    return zh - Lf;
  }
  // recessed interior: duct walls running forward from the hinges, end wall with flameholder bars and the turbine glow
  const dl = 1.3;
  fix.add(AMAT.hot(), box(W * 2, 0.012, dl).translate(0, H - 0.01, dl / 2));
  fix.add(AMAT.hot(), box(W * 2, 0.012, dl).translate(0, -H + 0.01, dl / 2));
  for (const sx of [-1, 1]) fix.add(AMAT.hot(), box(0.012, H * 2, dl).translate(sx * (W - 0.005), 0, dl / 2));
  fix.add(MAT.dark(), box(W * 2, H * 2, 0.02).translate(0, 0, dl));
  for (let k = 0; k < 5; k++) fix.add(AMAT.petal(), box(W * 1.9, 0.025, 0.03).translate(0, -H * 0.8 + k * H * 0.4, dl - 0.25));
  for (let k = 0; k < 3; k++) fix.add(AMAT.petal(), box(0.025, H * 1.8, 0.03).translate(-W * 0.5 + k * W * 0.5, 0, dl - 0.27));
  if(c.art){
    // A shallow, dark colour card covers a clip through the old rear surface.
    // Its trim remains entirely on the visual model; there is no new motion.
    fix.add(AMAT.cockpit(), box(2*W,.019+2*H,.035).translate(0,0,.048));
    darkCard(fix,W,H);
    for(const sd of [-1,1]) {
      fix.add(AMAT.hot(),box(.024,H*1.84,.026).translate(sd*W*.903,0,.019));
      fix.add(AMAT.hot(),box(W*1.76,.023,.026).translate(0,sd*H*.836,.019));
    }
  }
  fix.build(asm);
  // The old glow plane was entirely behind an opaque card. Keep the
  // rectangular louvres, with just a glimpse of moving ink through the gaps.
  const face=rotorCard('f22',H*.73,side*.72);
  face.position.z=.005;asm.add(face);
  // flaps: tapered panels (thick at the hinge, thin at the trailing edge), outer skin painted, inner face heat-stained
  for (const sy of [1, -1]) {
    const flap = new THREE.Group(); flap.position.set(0, sy * H, 0); flap.userData.role = (sy > 0 ? 'noz:flapU:' : 'noz:flapL:') + side;
    const fp = new Part(0.2);
    const tH = 0.06, tT = 0.022, xw = W - 0.005;
    const outer: [number, number][] = [[0, 0], [0, sy * tH], [-Lf, sy * tT], [-Lf, 0]];
    const inner: [number, number][] = [[0, 0], [-Lf, 0], [-Lf, -sy * 0.012], [0, -sy * 0.02]];
    const og = slab(outer, -xw, xw), ig = slab(inner, -xw, xw);
    // chamfered outboard corners at the trailing edge
    for (const g of [og, ig]) { const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getZ(i) < -Lf + 0.01 && Math.abs(pp.getX(i)) > xw - 0.01) pp.setZ(i, -Lf + 0.12); g.computeVertexNormals(); }
    fp.add(c.paint, og, 0xffffff);
    fp.add(AMAT.hot(), ig);
    // A small warm edge on the exposed rim gives the hinged mask a readable outline.
    const band=sy*(tT+.012);
    fp.add(AMAT.petal(),box(xw*1.93,.018,.044).translate(0,band,-Lf+.048));
    // panel seams and a darker heat band near the trailing edge on the outer skin
    for (const k of [0.33, 0.66]) fp.add(MAT.dark(), box(0.012, 0.01, Lf * 0.95).translate((k - 0.5) * 2 * xw, sy * (tH + tT) * 0.5 + sy * 0.003, -Lf / 2));
    fp.add(AMAT.petal(), slab([[-Lf * 0.72, sy * (tT + (tH - tT) * 0.28)], [-Lf, sy * tT], [-Lf, sy * (tT + 0.004)], [-Lf * 0.72, sy * (tT + (tH - tT) * 0.28 + 0.004)]], -xw * 0.985, xw * 0.985));
    if(c.art)flatTrim(fp,sy,xw,Lf,tH,tT);
    // A folded, moving side return instead of a paper-thin silhouette.
    for (const sd of [-1,1]) {
      const xx = sd*xw;
      fp.add(AMAT.hot(), slab([[0,0],[-Lf+.125,0],[-Lf+.215,-sy*.126],[-.22,-sy*.206]],xx-.012,xx+.012));
    }
    fp.build(flap);
    asm.add(flap);
  }
  c.near.add(asm);
  return zh - Lf;
}

/** Nozzle fairing, petals (variable area), liner glow and the exhaust plume. Returns the plume groups. */
function nozzles(c: Ctx, portrait: string): THREE.Object3D[] {
  const flames: THREE.Object3D[] = [];
  // These opaque accents have no local animation. Bake all left/right
  // collars together, and all distant silhouettes into a single batch.
  const fair = new Part(.2), lo = new Part(.2);
  for (const n of c.s.noz) {
    const sides = n.x > 0.01 ? [1, -1] : [0];
    for (const side of sides) {
      const x = side * n.x, z = zOf(c, n.zf);
      if (n.kind === 'rect') {
        // F-22 style two-dimensional thrust-vectoring nozzle as articulated structure (see f22Nozzle)
        const exitZ = f22Nozzle(c, n, x, z, side, portrait === 'f22');
        // Match the existing aft silhouette with a dark, non-moving graphic
        // in the distant LOD instead of a square block of bright body paint.
        const trim=new Brushwork();
        const aft=(u:number,v:number,t=0)=>dot(x+u*n.r*(1.33-.1*t),n.y+v*n.r*(.72-.30*t),z+.76+(exitZ-z-.838)*t);
        for(const sgn of [-1,1]){
          trim.quad(aft(-1,sgn),aft(1,sgn),aft(1,sgn,.82),aft(-1,sgn,.82),0x535c66,0x252f39);
          trim.quad(aft(sgn,-1),aft(sgn,1),aft(sgn,1,1),aft(sgn,-1,1),0x3a4652,0x272f37);
          trim.quad(aft(-1,sgn,.82),aft(1,sgn,.82),aft(1,sgn,1),aft(-1,sgn,1),0x6f7880,0x3a424e);
        }
        trim.patch((u,v)=>aft(u,v,1),-1,-1,1,1,0x171e28);
        trim.bake(lo);
        // plume attachment: the exhaust starts just behind the flap trailing edges and is turned with the mean flap angle
        const fl = new THREE.Group(); fl.position.set(x, n.y, exitZ - 0.04); fl.userData.vec2d = true; fl.userData.nozR = n.r * 0.86;
        fl.userData.paintAnchor = { x, y:n.y, z:z+.25, inset:z+.25-exitZ+.04 };
        fl.visible = false;
        const fm = new THREE.Mesh(flameGeometry(n.r * 0.86, n.r * 13,x), flameMaterial()); fm.frustumCulled = false; fm.renderOrder = 6;
        fm.scale.set(1.3, 0.62, 1); // flattened like the rectangular exit
        fl.add(fm); c.root.add(fl); flames.push(fl);
        const hl = n.r * 10, hz = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 2.2, n.r * 0.9, hl, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -hl / 2), hazeMaterial());
        hz.renderOrder = 4; hz.userData.noHit = true; hz.layers.set(2); hz.scale.set(1.25, 0.7, 1);
        const hg = new THREE.Group(); hg.position.copy(fl.position); hg.add(hz); hg.userData.role = 'haze'; hg.visible = false;
        c.root.add(hg);
        continue;
      } else {
        // round: fairing lathe, convergent-divergent petals, afterburner liner
        fair.add(c.paint, latheZ([[0.6, n.r * 1.18], [0, n.r * 1.14], [-n.len * 0.55, n.r * 1.06]], 28).translate(x, n.y, z + n.len * 0.55), 0xffffff);
        const pet = new THREE.Group(); pet.position.set(x, n.y, z); pet.userData.role = (n.kind === 'tvc' ? 'noz:tvc:' : 'noz:cd:') + side;
        const pp = new Part(0.2);
        // One closed, tinted brush shell. A second, overlapping cone used
        // to clip through the coloured liner and obscure the notches.
        ringTrim(pp,portrait,n.r,n.len*.62);
        pp.build(pet); c.near.add(pet);
        nozzleShell(portrait,side,pet,n.r,c.s.noz.indexOf(n));
        // liner and turbine glow
        fair.add(AMAT.hot(), latheZ([[0.5, n.r * 0.98], [-0.05, n.r * 0.96]], 24).translate(x, n.y, z + 0.5));
        if(portrait!=='t4_museum'){
          // Swap the hidden glow disc for animated artwork in the same
          // draw budget. The card inherits its ring's pose, never the hull's.
          const face=rotorCard(portrait,n.r*.752,x*1.47);
          face.position.z=-n.len*.62*.202;pet.add(face);
        }
        // flame holder ring and turbine cone (seen when looking into the nozzle)
        fair.add(MAT.dark(), latheZ([[1.6, 0.03], [1.1, n.r * 0.4], [0.95, n.r * 0.42]], 16).translate(x, n.y, z));
        fair.add(AMAT.hot(), new THREE.TorusGeometry(n.r * 0.6, 0.025, 4, 24).translate(x, n.y, z + 1.1));
      }
      lo.add(MAT.nozzle(), latheZ([[0.6, n.r * 1.15], [-n.len * 0.6, n.r * 1.0]], 10).translate(x, n.y, z + n.len * 0.55));
      // exhaust plume: a soft cone that is drawn whenever the engine runs (longer and brighter in afterburner)
      const fl = new THREE.Group(); fl.position.set(x, n.y, z - n.len * 0.62); fl.userData.nozR = n.r;
      fl.visible = false;
      if (n.kind === 'tvc') fl.userData.paintAnchor = {x, y:n.y, z, inset:n.len*.62};
      const fm = new THREE.Mesh(flameGeometry(n.r, n.r * 13,x), flameMaterial()); fm.frustumCulled = false; fm.renderOrder = 6;
      fl.add(fm);
      c.root.add(fl); flames.push(fl);
      // heat shimmer sleeve: starts just inside the nozzle radius at the exit and widens along the plume. The cylinder's
      // top (first radius) ends up downstream after the rotation, so the wide end is listed first.
      const hl = n.r * 10, hz = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 2.2, n.r * 0.9, hl, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -hl / 2), hazeMaterial());
      hz.renderOrder = 4; hz.userData.noHit = true; hz.layers.set(2);
      const hg = new THREE.Group(); hg.position.copy(fl.position); hg.add(hz); hg.userData.role = 'haze'; hg.visible = false;
      c.root.add(hg);
    }
  }
  fair.build(c.near);lo.build(c.far,false);
  return flames;
}

/** Static trim around the tandem seats. Reuse the fixed colour batch for
 * the little ridged knobs and edge highlights. Nothing here polls the sim. */
function tomcatConsole(cp: Part, x: number, y: number, z: number) {
  const art = new Brushwork();
  const point = (u: number, v: number, d = 0) => dot(x + u, y + .649 + v, z - .032 - d);
  const graphite = 0x182029, silver = 0x9ba6af;
  const knob = (u: number, r: number, phase: number) => {
    const edge = (i: number, radius: number, d: number) => {
      const t = Math.PI * i / 6;
      return point(u + Math.sin(t) * radius, Math.cos(t) * radius, d);
    };
    for (let i = 0; i < 12; i++) {
      const a = edge(i, r, .004), b = edge(i + 1, r, .004);
      const c = edge(i + 1, r * .83, .022), d = edge(i, r * .83, .022);
      art.quad(a, b, c, d, i % 2 ? 0x464f5c : graphite, silver);
      art.tri(d, c, point(u, 0, .022), 0x4c5358, 0x626d76, 0x30373d);
    }
    art.rule((a, b) => point(a, b, .023), u, 0, u + r * .72 * Math.sin(phase), r * .72 * Math.cos(phase), .004, 0xffdda1);
  };
  cp.add(AMAT.cockpit(), box(.607, .073, .067).translate(x, y + .649, z + .002));
  const face = (u: number, v: number) => point(u, v, .002);
  art.patch(face, -.294, -.03, .294, .03, graphite, 1, 1, 0x45515b);
  art.patch(face, -.291, .03, .291, .033, silver);
  for (const side of [-1, 1]) {
    knob(side * .259, .026, side * .63);
    knob(side * .199, .02, -side * .32);
    for (let i = 0; i < 3; i++) {
      const u = side * (.096 + .032 * i);
      cp.add(AMAT.frame(), box(.025, .03, .014).translate(x + u, y + .649, z - .041));
      art.patch((a, b) => point(a, b, .017), u - .007, -.002, u + .007, .002, i === 0 ? 0xffc57c : silver);
    }
    // Fold a narrow padded rail down the outside of the display.
    const rim = (u: number, v: number) => point(side * (.35 + .029 * u), -.041 - .212 * v, .028 * u);
    art.patch(rim, 0, 0, 1, 1, 0x53626c, 1, 1, graphite);
    for (let j = 0; j < 5; j++) art.patch((u, v) => rim(u, v).add(dot(0, 0, -.002)), .28, .16 * j + .08, .71, .16 * j + .108, silver);
  }
  const plaque = (u: number, v: number) => point(u, v, .004);
  art.patch(plaque, -.067, -.021, .067, .021, 0x10171b);
  art.label((u, v) => point(-u, v, .006), 'F-14', -.053, -.014, .106, .028, 0xcbd7dc);
  art.bake(cp);
}

/** Canopy: lofted glass bubble with frame bows, sill rails and a cockpit (seats, coaming, HUD) under it. */
function canopyAndCockpit(c: Ctx, aircraftId:string, fixedCanopy=false, classic=false, fitted?: THREE.Object3D) {
  const s = c.s, cs = s.canopy, prototype=s===heavyWest.b1a, tern=s===originalTrainers.ternjet;
  const su35=c.art==='su35';
  const j20=c.art==='j20';
  const portrait=Object.values(newJets).find(e=>e.spec===s)?.raw;
  const faceted=portrait?.id==='f117';
  const z0 = zOf(c, cs.zf0), z1 = zOf(c, cs.zf1), Lc = z0 - z1;
  const sillAt = (zf: number) => { const b = sampleStation(s.body, zf / c.L); return (b.y ?? 0) + b.t * 0.78; };
  const ySill = cs.ySill ?? sillAt((cs.zf0 + cs.zf1) / 2);
  const can = new THREE.Group(); can.name = 'canopy';
  const forwardHinge=s===airSpec("f35");
  const hingeZ = forwardHinge ? z0-.12 : z1 + 0.15, hingeY = ySill + 0.1;
  const hinge = new THREE.Group(); hinge.position.set(0, hingeY, hingeZ); hinge.userData.role = fixedCanopy ? 'fixedCanopy' : 'canopyHinge';
  if(forwardHinge)hinge.userData.forwardOpen=true;
  if(fitted){
    hinge.userData.slide=[0,hingeY,hingeZ,Lc*.39];
    // Keep the original hinge and seat transforms. Only exchange the exterior skin.
    fitted.position.copy(hinge.position).multiplyScalar(-1);
    fitted.name='fittedGlazing';
    const pane=fitted.getObjectByName('glass') as THREE.Mesh | undefined;
    if(pane){
      pane.material=M('swept-fitted-glass',()=>{
        const m=MAT.glass(false).clone() as THREE.MeshPhysicalMaterial;
        m.color.setHex(0xffffff); m.vertexColors=true; m.opacity=.83;
        m.transparent=true; m.metalness=.32; m.roughness=.115;
        return m;
      });
      pane.renderOrder=2;
    }
    hinge.add(fitted);can.add(hinge);c.near.add(can);
  }else{
  const shape = (u: number) => {
    if(tern){
      // Single rounded roof over the two seats, rather than the generic flat-topped shell.
      const b=Math.max(0,Math.sin(Math.PI*(u+.14*u*(1-u))));
      return {h:.04+1.07*b**.64,w:.43+.57*b**.58};
    }
    if(c.art){
      const v=Math.max(.0001,Math.sin(Math.PI*(u+.16*u*(1-u))));
      return {h:Math.max(.025,Math.pow(v,.74)*(1.06-.14*u)),w:.35+.65*Math.pow(v,.56)};
    }
    if(portrait?.canopy.outline){
      const profile: number[][]=portrait.canopy.outline;
      const i=Math.max(1,profile.findIndex(([x])=>u<=x));
      const [a,b]=profile[i-1], [d,e]=profile[i];
      const q=THREE.MathUtils.lerp(b,e,(u-a)/(d-a));
      return {h:.02+q,w:.21+.79*Math.pow(q,.56)};
    }
    if(portrait){
      const peak=cs.seats===2?.43:portrait.canopy.peak??.375;
      const v=Math.sin(Math.PI*.5*(u<peak?u/peak:(1-u)/(1-peak)));
      const q=Math.pow(Math.max(0,v),u<peak?.92:.77);
      return {h:.02+1.055*q,w:.245+.755*Math.pow(q,.59)};
    }
    // windscreen rises steeply, long top, tapered rear fairing
    const h = u < 0.28 ? Math.sin((u / 0.28) * Math.PI / 2) ** 0.8 : u < 0.62 ? 1 : Math.cos(((u - 0.62) / 0.38) * Math.PI / 2) ** 0.7;
    const w = u < 0.2 ? 0.55 + 0.45 * Math.sin((u / 0.2) * Math.PI / 2) : u < 0.7 ? 1 : 1 - 0.35 * ((u - 0.7) / 0.3);
    return { h: Math.max(0.03, h), w };
  };
  const R = faceted?12:portrait?34:22, A = faceted?6:18;
  const paneCuts=[0,2,4,6,9,12,14,16,18].map(n=>Math.PI*n/A);
  const pos: number[] = [], idx: number[] = [];
  const pt = (u: number, a: number) => {
    const sh = shape(u), sill = sillAt(cs.zf0 + u * (cs.zf1 - cs.zf0));
    const ww = cs.w * sh.w, hh = cs.h * sh.h, e = portrait?.canopy.corner ?? 2 / 2.4;
    const ca = Math.cos(a), sa = Math.sin(a);
    if(faceted){
      const k=Math.min(3,6*a/Math.PI,6-6*a/Math.PI),t=k<1?k:(k-1)/2;
      const x=k<1?1-.33*t:.67*(1-t),y=k<1?.68*t:.68+.32*t,top=Math.min(1,u*3,(1-u)*3);
      const swell=Math.min(1,6*u,6*(1-u));
      const sillY=.575+.095*u+.384*swell;
      return new THREE.Vector3(Math.sign(ca)*cs.w*x*(.22+.56*swell+.22*top),sillY+(cs.h-.141)*top*y,z0-u*Lc);
    }
    if(portrait){
      const st=sampleStation(s.body,(cs.zf0+u*(cs.zf1-cs.zf0))/s.L);
      return new THREE.Vector3(Math.min(ww,st.w*.84)*Math.sign(ca)*Math.abs(ca)**e,sill-.033+hh*Math.abs(sa)**e,z0-u*Lc);
    }
    if(prototype){
      // Plane-like panes on the old clear windscreen, blended at the nacre sill.
      // Facets are for appearance only and leave the existing view/hinge intact.
      const i=Math.max(0,paneCuts.findIndex(k=>a<k)-1);
      const end=a>=Math.PI-1e-10?paneCuts.length-2:i;
      const a0=paneCuts[end],a1=paneCuts[end+1], t=THREE.MathUtils.clamp((a-a0)/(a1-a0),0,1);
      const sx=(d:number)=>Math.sign(Math.cos(d))*Math.abs(Math.cos(d))**e;
      const sy=(d:number)=>Math.sin(d)**e;
      return new THREE.Vector3(ww*THREE.MathUtils.lerp(sx(a0),sx(a1),t),sill-.05+hh*THREE.MathUtils.lerp(sy(a0),sy(a1),t),z0-u*Lc);
    }
    return new THREE.Vector3(ww * Math.sign(ca) * Math.abs(ca) ** e, sill - 0.05 + hh * Math.abs(sa) ** e, z0 - u * Lc);
  };
  for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const v = pt(i / R, (j / A) * Math.PI); pos.push(v.x, v.y, v.z); }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + 1, cc = a + A + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
  // the opening part of the canopy (behind the windscreen) hinges up at its rear when parked
  const glass = new THREE.Mesh(gg.translate(0, -hingeY, -hingeZ), MAT.glass(!!cs.gold)); glass.renderOrder = 2;
  // Denser colour at the sealed edge, clearer overhead. Preserve glass depth and
  // the original canopy animation; use one shared shader for each tint.
  const colours = [];
  for (let i=0; i<pos.length; i+=3) {
    const q = THREE.MathUtils.clamp((pos[i+1] - ySill) / cs.h, 0, 1);
    if(su35)colours.push(...su35GlassTint(q,(z0-pos[i+2])/Lc,Math.abs(pos[i])/cs.w));
    else if(c.art){
      const shoulder = Math.abs(pos[i])/cs.w;
      const f=(z0-pos[i+2])/Lc;
      const glint=Math.exp(-((shoulder-.42)**2)*60-((f-.39)**2)*9);
      const shade=(.17+.33*q+.48*glint)*(.55+.45*Math.sin(Math.PI*f));
      if(j20){
        // Smoke-grey front and a subdued steel-blue reflection on the sunny shoulder.
        // This is paint/glass art for the game, not a claim about the real coating.
        const sheen=(.32+.44*glint)*(.68+.32*Math.sin(Math.PI*f));
        colours.push(sheen*.88,sheen*.94,sheen);
      }else if(cs.gold)colours.push(shade*.95,shade*1.01,shade*(.80+.32*q));
      else colours.push(shade*.77,shade*.93,shade*1.02);
    }else if(tern){
      // Dark blue at the rim and lighter sky on the shoulder; alternate the tone
      // a little across the front and rear panes. No reflected photo or texture.
      const t=(z0-pos[i+2])/Lc, light=(.23+.57*q+.14*Math.exp(-((q-.62)**2)*30))*(t<.30?.86:1);
      colours.push(light*.66,light*.9,light);
    }else if(prototype) colours.push(.37+.56*q,.47+.48*q,.53+.44*q);
    else colours.push(.44+.55*q, .68+.3*q, .78+.22*q);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(colours,3));
  glass.material = M((portrait?'air-lid-'+portrait.id:prototype?'museum-b1a-glazing':tern?'tern-tandem-v1':c.art?'studio-film-'+c.art:'canopy-film-') + !!cs.gold, () => {
    const m = MAT.glass(!!cs.gold).clone() as THREE.MeshPhysicalMaterial;
    m.vertexColors = true; m.opacity = .58; m.roughness = .095;
    if(c.art){m.opacity=.72; m.metalness=.24; m.color.setHex(c.art==='j20'?0x7c9494:c.art==='f35'?0xb9a57c:c.art==='carrier35'?0x668b99:cs.gold?0xbda272:0x60809a);}
    if(j20){m.color.setHex(0x8495a3);m.roughness=.135;m.metalness=.12;m.opacity=.78;}
    if(tern){m.color.setHex(0x698a94);m.metalness=.09;m.roughness=.14;m.opacity=.51;}
    if(prototype){m.color.setHex(0x273644);m.metalness=.12;m.roughness=.105;m.opacity=.64;}
    m.iridescence = prototype?.10:.18; m.iridescenceIOR = 1.32;
    m.iridescenceThicknessRange = [220,435]; m.clearcoatRoughness = .12;
    if(portrait){
      m.color.setHex(faceted?0x635a50:portrait.id==='kf21'?0x887756:0x456079);
      m.roughness=.115;m.opacity=faceted?.94:.83;m.metalness=.32;m.flatShading=faceted;
    }
    if(su35)su35Glaze(m);
    return m;
  });
  hinge.add(glass);
  // frame bows (windscreen arch, intermediate bows) and sill rails
  const fp = new Part(0.2), framePaint=prototype?b1aWindowFrame():AMAT.frame();
  const bow = (u: number, r: number) => {
    const pts: THREE.Vector3[] = []; for (let j = 0; j <= 16; j++) pts.push(pt(u, (j / 16) * Math.PI).sub(new THREE.Vector3(0, hingeY, hingeZ)));
    fp.add(framePaint,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,r,5,false));
  };
  // one-piece bubble canopies have no windscreen arch in front of the pilot
  if(prototype)b1aGlazing(fp,pt,hingeY,hingeZ);
  else if(tern){
    const art=new Brushwork(), origin=new THREE.Vector3(0,hingeY,hingeZ);
    const skin=(u:number,a:number,r:number)=>{
      const v=pt(u,a).sub(origin);
      v.x+=r*Math.cos(a);v.y+=r*Math.sin(a);
      return v;
    };
    // A rolled frame has a dark seal on either edge, not a straight round pipe.
    // Splay the two feet of each arch slightly aft; they travel with the lid.
    for(const [u,half] of [[.26,.017],[.51,.024]]){
      const face=(x:number,t:number)=>{
        const a=.055+t*(Math.PI-.11), toe=Math.abs(Math.cos(a))**2;
        return skin(u+toe*.039+x*half*(1+.32*toe),a,.012+.006*(1-Math.abs(x)));
      };
      for(const [lo,hi,paint] of [[-1,-.72,0x27363c],[-.72,-.53,0xbbcac9],[-.53,.57,0x789297],[.57,.77,0x526a70],[.77,1,0x253539]])
        art.patch(face,lo,0,hi,1,paint,1,20);
    }
    for(const side of [1,-1]){
      const rim=(u:number,h:number)=>{
        const a=.12+h*(.12+.13*(1-Math.sin(Math.PI*u)));
        return skin(u,side>0?a:Math.PI-a,.015);
      };
      art.patch(rim,.015,0,.982,.74,0x3f555b,24);
      art.patch(rim,.015,.74,.982,1,0x97a8a5,24);
    }
    art.bake(fp,true);
  }else if(portrait){
    const seal=M('jet-windscreen',()=>new THREE.MeshStandardMaterial({color:0x273038,metalness:.38,roughness:.41}));
    const frame=(a:THREE.Vector3[])=>{
      const path=new THREE.CurvePath<THREE.Vector3>();
      for(let i=1;i<a.length;i++)path.add(new THREE.LineCurve3(a[i-1],a[i]));
      fp.add(seal,new THREE.TubeGeometry(path,a.length*2,faceted?.032:.018,6,false));
    };
    const origin=new THREE.Vector3(0,hingeY,hingeZ);
    for(const t of faceted?[1/3,2/3]:cs.bows)frame(Array.from({length:A+1},(_,i)=>pt(t+(faceted?0:.027*Math.cos(i*Math.PI/A)**2),i*Math.PI/A).sub(origin)));
    for(const a of faceted?[Math.PI/6,5*Math.PI/6]:[.31,Math.PI-.31])frame(Array.from({length:R+1},(_,i)=>pt(i/R,a).sub(origin)));
    if(portrait.canopy.outline&&!faceted)for(const a of [.98,Math.PI-.98]){
      frame(Array.from({length:10},(_,i)=>pt(.02+(cs.bows[0]-.02)*i/9,a).sub(origin)));
    }
    if(faceted)frame([pt(0,Math.PI/2).sub(origin),pt(1/3,Math.PI/2).sub(origin)]);
  }else if(su35){
    const seal=new Brushwork();
    su35WindscreenSeal(seal,pt,new THREE.Vector3(0,hingeY,hingeZ));
    seal.bake(fp);
  }else {
    // A supplied front arch already defines the windscreen. A second
    // generic hoop just ahead of it crosses the centre of low canopies.
    const eyeU = cs.seats > 1 && !cs.side ? .36 : .5;
    if(!cs.frameless && !cs.bows.some(b=>b<eyeU-.025))bow(.27,.022);
    for(const b of cs.bows)bow(b,.024);
  }
  for (const sx of [1, -1]) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) pts.push(pt(i / 10, sx > 0 ? 0 : Math.PI).sub(new THREE.Vector3(0, hingeY, hingeZ))); fp.add(framePaint,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.03,5,false)); }
  if(s===originalTrainers.kestrel||s===heron){
    // A dark weather seal sits just inside each moving rail and catches grazing light.
    const seal=M('civil-cabin-rubber',()=>new THREE.MeshStandardMaterial({color:0x323f42,roughness:.88}));
    for(const side of [1,-1]){
      const pts=Array.from({length:19},(_,i)=>pt(.045+.91*i/18,side>0?.064:Math.PI-.064).sub(new THREE.Vector3(side*.012,hingeY+.006,hingeZ)));
      fp.add(seal,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),18,.018,6,false));
    }
  }
  // Flush fasteners and pale trim on the moving sill.
  for (const angle of [.105, Math.PI-.105]) {
    const line = Array.from({length:15},(_,i)=>pt(.07+.86*i/14,angle).sub(new THREE.Vector3(0,hingeY,hingeZ)));
    fp.add(AMAT.frame(),new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),16,.011,4,false));
    if(!j20)for (const point of line) fp.add(MAT.steel(),new THREE.SphereGeometry(.017,5,4).translate(point.x,point.y,point.z));
  }
  // Xinhua, air show photography, 2024-11-12 (Lu Hanxin): dark side rail and
  // a pale daylight edge on the canopy rim. Stylised, not measured.
  // https://www.news.cn/photo/20241112/06126eec632c4671849c23297a4ebdd9/c.html
  const j20Rim=(art:Brushwork,origin:THREE.Vector3,coarse=false)=>{
    for(const side of [-1,1]){
      const strip=(u:number,v:number)=>{
        const a=.163+.048*Math.cos(Math.PI*u)**2+.12*v;
        const theta=side>0?a:Math.PI-a, q=pt(u,theta);
        const lift=coarse?.032:.013+.01*Math.sin(Math.PI*v);
        q.x+=lift*Math.cos(theta);q.y+=lift*Math.sin(theta);
        return q.sub(origin);
      };
      if(coarse)art.patch(strip,.033,0,.965,1,0x2e393e,12,1,0x65727a);
      else{
        art.patch(strip,.029,0,.971,.34,0x273036,18,1,0x4c565b);
        art.patch(strip,.033,.34,.965,.71,0x4c565b,18,1,0x87949a);
        art.patch(strip,.036,.71,.962,1,0x87949a,18,1,0x3c4649);
        // An original painted sill study, not a real fastener pattern.
        // Tiny graphite sockets with a sun-facing crescent replace the
        // generic beads. Join them into the existing hinged trim batch.
        const accent=(u:number,v:number,stand:number)=>{
          const q=strip(u,v);
          q.x+=side*stand;q.y+=stand*.19;
          return q;
        };
        for(const [i,u] of [.085,.143,.218,.292,.369,.452,.535,.613,.693,.771,.85,.923].entries()){
          const v=.52+.035*Math.cos(i*.8), ru=.0049,rv=.24;
          const ring=(k:number,r:number,d:number)=>{
            const a=2*Math.PI*k/8;
            return accent(u+ru*r*Math.cos(a),v+rv*r*Math.sin(a),d);
          };
          const centre=accent(u,v,.0072);
          for(let j=0;j<8;j++){
            const paint=j<4?(j===1||j===2?0xadc2c7:0x88999c):0x39434a;
            art.quad(ring(j,1,.004),ring(j+1,1,.004),ring(j+1,.66,.008),ring(j,.66,.008),paint);
            art.tri(ring(j,.66,.008),ring(j+1,.66,.008),centre,0x626e73);
          }
        }
      }
    }
  };
  if(j20){
    const rim=new Brushwork();
    j20Rim(rim,new THREE.Vector3(0,hingeY,hingeZ));
    rim.bake(fp);
  }
  if(c.art){
    bow(.922,.026);
    // The original bubble sat above a visible slit on the forward cheeks.
    // A curved rubber seal now travels with the original canopy hinge.
    for(const side of [1,-1]){
      const v:number[]=[],ix:number[]=[];
      for(let i=0;i<=24;i++){
        const f=.004+.992*i/24;
        const q=pt(f,side===1?.2:Math.PI-.2);
        v.push(q.x, q.y-hingeY, q.z-hingeZ, q.x*.93,q.y-hingeY-.135*Math.sin(f*Math.PI)**.56,q.z-hingeZ);
        const a=i*2;
        if(i<24){if(side>0)ix.push(a,a+3,a+1,a,a+2,a+3);else ix.push(a,a+1,a+3,a,a+3,a+2);}
      }
      const edge=new THREE.BufferGeometry();
      edge.setAttribute('position',new THREE.Float32BufferAttribute(v,3));edge.setIndex(ix);edge.computeVertexNormals();
      fp.add(AMAT.frame(),edge);
    }
    const lamb=new THREE.Vector3(0,hingeY,hingeZ);
    for(const a of [.245,Math.PI-.245]){
      const line=Array.from({length:17},(_,i)=>pt(.028+.942*i/16,a).sub(lamb));
      fp.add(AMAT.frame(),new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),16,.027,5,false));
    }
  }
  if (aircraftId === 'f15a') eagleSeal(fp, pt, hinge.position);
  if(s===MIG31){
    // Render-only tandem canopy edging. MAKS 2013 display photo by Doomych:
    // https://commons.wikimedia.org/wiki/File:MiG-31BM_at_the_MAKS-2013_(03).jpg
    // Use only the warm narrow edge contrasted against grey paint. The
    // existing single game hinge and opaque/clear shell remain unchanged.
    const art=new Brushwork(), origin=new THREE.Vector3(0,hingeY,hingeZ);
    const skin=(u:number,a:number,lift:number)=>{
      const q=pt(u,a);
      q.x+=lift*Math.cos(a);q.y+=lift*Math.sin(a);
      return q.sub(origin);
    };
    for(const [u,half] of [[.18,.009],[.50,.010],[.58,.010]]){
      const frame=(w:number,h:number)=>{
        const angle=.070+h*(Math.PI-.140);
        const foot=Math.abs(Math.cos(angle))**2;
        return skin(u+w*half+foot*.007,angle,.025);
      };
      art.patch(frame,-1,0,-.48,1,0x4a4741,2,20);
      art.patch(frame,-.48,0,.38,1,0x9f715e,2,20,0xad826f);
      art.patch(frame,.38,0,1,1,0x8b9290,2,20,0x737b7c);
    }
    for(const side of [-1,1]){
      const seal=(u:number,w:number)=>{
        const a=.117+w*.092;
        return skin(u,side>0?a:Math.PI-a,.019);
      };
      for(const [a,b] of [[.080,.496],[.584,.911]]){
        art.patch(seal,a,0,b,.40,0x444b4d,18,1);
        art.patch(seal,a,.40,b,.76,0x956f60,18,1,0x8c6356);
        art.patch(seal,a,.76,b,1,0x8e9899,18,1);
      }
    }
    const finish=new THREE.Group();finish.name='mig31bm-practice-canopy-edging';finish.visible=false;
    const accents=new Part(.2);art.bake(accents);accents.build(finish,false);hinge.add(finish);
  }
  fp.build(hinge);
  can.add(hinge);
  c.near.add(can);
  // Resample the same curved sill and shoulder at distance. The original
  // half-sphere missed the sill and rendered yellow when its interior vanished.
  const low=new Part(.2),lid=new Brushwork();
  for(let j=0;j<6;j++){
    const palette=faceted?[0x211f1c,0x443b32,0x5b4e40,0x736754,0x4b4139,0x37322d,0x211f1c]:portrait?.id==='kf21'?[0x332f24,0x5c4f32,0x74644a,0x97866a,0x66543a,0x4a402e,0x24201a]:tern?[0x17282e,0x28434a,0x526e74,0x778e92,0x536b73,0x31464e,0x1b2c33]:prototype?[0x2a323a,0x33414d,0x465965,0x667985,0x44535f,0x35434d,0x28353d]:
      j20?[0x263037,0x3c4b55,0x526471,0x647783,0x4b5a63,0x35424b,0x262f36]:
      cs.gold?[0x172430,0x352e2c,0x60574c,0x827764,0x494441,0x312f30,0x161e2c]:
      [0x141f2b,0x172e41,0x354d62,0x576875,0x354855,0x203544,0x15202b];
    lid.patch((u,v)=>pt(u,v*Math.PI),0,j/6,1,(j+1)/6,palette[j],faceted?6:8,1,palette[j+1]);
  }
  if(tern){
    for(const [u,half] of [[.26,.017],[.51,.024]])
      lid.patch((w,t)=>{const a=t*Math.PI, p=pt(u+Math.cos(a)**2*.039+w*half,a);
        p.x+=.016*Math.cos(a);p.y+=.016*Math.sin(a);return p;},-1,0,1,1,0x82989b,1,10);
  }
  if(faceted||portrait?.canopy.outline){
    for(const u of faceted?[1/3,2/3]:cs.bows){
      lid.patch((w,t)=>{
        const a=t*Math.PI, q=pt(u+w*.011+(faceted?0:.027*Math.cos(a)**2),a);
        q.x+=.017*Math.cos(a);q.y+=.017*Math.sin(a);return q;
      },-1,0,1,1,0x202931,1,6);
    }
  }
  if(j20)j20Rim(lid,new THREE.Vector3(),true);
  if(su35)su35WindscreenSeal(lid,pt,undefined,true);
  lid.bake(low);low.build(c.far,false);
  }
  // cockpit tub: floor, coaming over the instrument panel, seats, HUD combiner
  const cp = new Part(0.2);
  const screen = s === F14 ? M('air:tomcat-screen', () => idleInstruments()) : AMAT.screen();
  const seats = cs.seats, side = !portrait && !!cs.side;
  const seatPos: THREE.Vector3[] = [];
  for (let k = 0; k < seats; k++) {
    // side by side (Su-34): the pilot in the left seat (+x), the weapons officer on the right
    // Side-by-side cabins (bombers, Su-34, T-4) have low glazing: the generic seat put the eye at or above the top of the
    // glass (H-6: 0.39 m over the sill under 0.38 m of glass). Sink the seat so the eye sits at about 60% of the glass.
    // The T-4's fixed glazing was already fitted to the original eye height (t4-phone-check): sinking it put the
    // windscreen frame straight across the forward view, so the T-4 keeps its seat.
    if (side) seatPos.push(new THREE.Vector3((k ? -1 : 1) * cs.w * 0.45, ySill - 0.45 - (fixedCanopy ? 0 : Math.max(0, .388 - .6 * cs.h)), z0 - Lc * 0.5));
    else {
      // The Tomcat's generic raised rear furniture intersects the tapering
      // glass. Recess only that interior art; the front view and hinge stay put.
      const artStep=portrait?.canopy ? .017 : tern ? -.12 : s===F14 ? -.075 : .1;
      // Leave space for the helmet and the front arch on shallow gallery
      // shells. Move the seat artwork and the eye together, only on low lids.
      const inset = !fitted && !prototype && !fixedCanopy ? Math.max(0, (aircraftId === 'f104c' ? .586 : .54) - cs.h) : 0;
      seatPos.push(new THREE.Vector3(0,ySill-(portrait ? .62 : .5)-inset+k*artStep,z0-Lc*(seats>1?.36+k*.30:.50)));
    }
  }
  cp.add(AMAT.cockpit(), box(cs.w * 1.7, 0.05, Lc * 0.9).translate(0, ySill - 0.55, (z0 + z1) / 2));
  // tub side walls and bulkheads close the opening cut into the skin
  const tw = portrait ? cs.w*.69 : side ? cs.w * 0.95 : cs.w * 0.85;
  for (const k of [-1, 1]) cp.add(AMAT.cockpit(), box(0.04, 0.62, Lc * 0.72).translate(k * tw, ySill - 0.26, (z0 + z1) / 2 - Lc * 0.02));
  cp.add(AMAT.cockpit(), box(tw * 2, 0.62, 0.04).translate(0, ySill - 0.26, z1 + Lc * 0.14));
  cp.add(AMAT.cockpit(), box(tw * 2, 0.62, 0.04).translate(0, ySill - 0.26, z0 - Lc * 0.18));
  // The rear headrest reaches the sloping shoulder on these tandem lids.
  // Keep the crew, panel faces, eye and hinges at their existing anchors.
  const shortWindscreen = aircraftId === 'gnatt1' || aircraftId === 'mig15uti';
  const taperedTrainer = shortWindscreen || aircraftId === 'kestrel';
  const pilotHead = new THREE.Group(); pilotHead.userData.role='pilotHead';
  for (const sp of seatPos) {
    const front=sp===seatPos[0];
    const trim=front?new Part(.2):cp;
    cp.add(AMAT.seat(), box(0.5, 0.12, 0.5).translate(sp.x, sp.y, sp.z));
    cp.add(AMAT.seat(), box(0.5, 0.75, 0.14).translate(sp.x, sp.y + 0.38, sp.z - 0.28).rotateX(0));
    // Keep the headrest inside the tapered rear shoulder of narrow lids.
    const compact = !side && !prototype && !fitted && cs.h < .56;
    if (!front && taperedTrainer) {
      cp.add(AMAT.cockpit(), box(.24, .14, .16).translate(sp.x, sp.y + .78, sp.z - .3));
    } else {
      cp.add(AMAT.cockpit(), box(compact ? .26 : .34, compact ? .17 : .26, .2)
        .translate(sp.x, sp.y + (compact ? .81 : .86), sp.z - .3));
    }
    // pilot: helmet and torso (a seated figure, simplified)
    cp.add(AMAT.seat(), new THREE.CylinderGeometry(0.17, 0.2, 0.55, 10).translate(sp.x, sp.y + 0.35, sp.z - 0.1));
    trim.add(MAT.white(), new THREE.SphereGeometry(0.14, 12, 8).scale(1, 1.1, 1.15).translate(sp.x, sp.y + 0.76, sp.z - 0.06));
    trim.add(AMAT.seeker(), new THREE.SphereGeometry(0.1, 10, 6, -0.9, 1.8, 1.0, 1.0).translate(sp.x, sp.y + 0.76, sp.z + 0.02));
    // Seated crew: separate shoulders, bent sleeves, safety straps and helmet pads.
    for (const k of [-1,1]) {
      const pt = (x:number,y:number,z:number) => new THREE.Vector3(sp.x+x*k,sp.y+y,sp.z+z);
      const elbow = pt(.205,.31,.012), wrist = pt(.13,.31,.259);
      cp.add(AMAT.seat(),rod(pt(.155,.54,-.115),elbow,.071,7));
      cp.add(AMAT.seat(),rod(elbow,wrist,.058,7));
      cp.add(AMAT.cockpit(),new THREE.SphereGeometry(.063,8,6).translate(wrist.x,wrist.y,wrist.z));
      cp.add(MAT.canvas(),rod(pt(.108,.594,-.075),pt(.05,.39,.084),.023,5));
      trim.add(AMAT.frame(),cylX(.061,.036,10).translate(sp.x+k*.133,sp.y+.739,sp.z-.064));
    }
    if(front){trim.build(pilotHead);if(prototype)pilotHead.position.y-=.29;c.near.add(pilotHead);}
    // instrument panel and coaming ahead of each seat, side consoles, stick and throttle
    // On the T-4 the wide generic fascias overlapped their neighbors and
    // crossed the fixed sill. A narrower, slightly aft pair clears the view.
    const pw = side ? (fixedCanopy ? .55 : .7) : cs.w * (classic?1.215:1.4);
    // One three-screen glass panel set into a raised coaming. Keep the
    // top below the sight line; +X is the pilot's left, so face back at -Z.
    // Set the console back from the forward skin on a short tandem canopy.
    const advance = classic ? .463 : fixedCanopy ? .555 : seats>1 && !side && Lc<4.6 ? .58 : .61;
    const x = sp.x * .9, z = sp.z + (compact ? Math.min(advance, Lc * .21) : advance);
    cp.add(AMAT.cockpit(), box(pw,.46,.08).translate(x, sp.y+.39, z+.05));
    cp.add(AMAT.frame(), box(pw*.975,.238,.02).translate(x,sp.y+.494,z+.004));
    if (s === F14) tomcatConsole(cp, x, sp.y, z);
    if(sovietCabins.has(aircraftId)){
      const plate=ownershipPlate(Math.min(.405,pw*.79));
      plate.rotation.y=Math.PI; plate.position.set(x,sp.y+.347,z-.009);
      c.near.add(plate);
    }
    cp.add(screen, new THREE.PlaneGeometry(pw*.94,.212).rotateY(Math.PI).translate(x,sp.y+.497,z-.008));
    // Fit the forward overhang to the windscreen without moving the panel.
    const shortLip = front && shortWindscreen;
    const depth = shortLip ? .12 : .34;
    const lipZ = z + (shortLip ? .045 : .155);
    const lipWidth = pw * (shortLip ? .70 : .85);
    const braceZ = z + (shortLip ? .025 : .096);
    cp.add(AMAT.cockpit(), box(lipWidth,.038,depth).translate(x,sp.y+.639,lipZ));
    cp.add(AMAT.frame(), box(lipWidth,.012,.018).translate(x,sp.y+.627,z-.019));
    for (const k of [-1,1]) {
      cp.add(AMAT.cockpit(), box(.072,.036,depth).rotateZ(-k*.52).translate(x+k*(lipWidth*.5+.025),sp.y+.622,lipZ));
      cp.add(AMAT.frame(), box(.055,.009,.025).rotateZ(-k*.52).translate(x+k*(lipWidth*.5+.021),sp.y+.61,z-.016));
      cp.add(AMAT.frame(), box(.013,.202,.025).translate(x+k*pw*.475,sp.y+.489,z-.013));
      cp.add(AMAT.frame(), box(.019,.02,.18).rotateX(.43).translate(x+k*.131,sp.y+.69,braceZ));
    }
    for (const k of [-1, 1]) cp.add(AMAT.cockpit(), box(0.12, 0.08, 0.6).translate(sp.x + k * 0.33, sp.y + 0.2, sp.z + 0.12));
    // stick on the right (-x), throttle on the left (+x)
    cp.add(AMAT.seat(), new THREE.CylinderGeometry(0.02, 0.025, 0.3, 6).translate(sp.x - (side ? 0 : 0.3), sp.y + 0.3, sp.z + 0.12));
    cp.add(AMAT.seat(), box(0.05, 0.1, 0.06).translate(sp.x + 0.33, sp.y + 0.3, sp.z + 0.05));
  }
  // The generic pilot/trim used to poke through this prototype's low
  // glazing. Recess the visible furniture but keep the eye transform
  // and practice input independent of these exterior shapes.
  const tub=prototype?new THREE.Group():c.near;
  if(prototype){
    tub.name='prototype-cabin-art';tub.position.y=-.29;tub.scale.x=.79;c.near.add(tub);
  }
  const genericFrom=tub.children.length;
  cp.build(tub);
  // A generic rectangular tub can poke through the cheek or belly of a
  // narrow shell. Fit its hidden edges to the existing painted section.
  if (!side && !prototype && !fitted && cs.h < .56) {
    for (const node of tub.children.slice(genericFrom)) {
      if (!(node instanceof THREE.Mesh) || node.material === screen) continue;
      const pos = node.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > ySill + .055) continue;
        const b = sampleStation(s.body, (c.zN - pos.getZ(i)) / c.Lb);
        const dy = y - (b.y ?? 0), n = Math.max(1, (dy < 0 ? b.nb : b.n) ?? 2.2);
        const h = Math.min(.94, Math.abs(dy) / (dy < 0 ? b.b : b.t));
        const limit = .95 * b.w * (1 - h ** n) ** (1 / n);
        pos.setX(i, THREE.MathUtils.clamp(pos.getX(i), -limit, limit));
        pos.setY(i, Math.max(y, (b.y ?? 0) - b.b * .94));
      }
      node.geometry.computeBoundingSphere();
    }
  }
  // tagged so the detailed first-person interior (cockpitInterior.ts) can hide them while it is shown
  for(const o of tub.children.slice(genericFrom))if((o as THREE.Mesh).material!==screen)o.userData.genericCabin=true;
  const display = tub.children.find(o => (o as THREE.Mesh).material === screen);
  if (display) display.name = PANEL_ID;
  if(!classic){
    const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.2), AMAT.hud());
    const screenZ = !side && !prototype && !fitted && cs.h < .56 ? Math.min(.65, Lc * .23) : .8;
    const paneZ = taperedTrainer ? Math.min(screenZ, Lc * .18) : screenZ;
    hud.position.set(seatPos[0].x, seatPos[0].y + (prototype?.54:.83), seatPos[0].z + paneZ);
    hud.rotation.x = -0.35; hud.userData.genericCabin=true; c.near.add(hud);
  }
  const cockpit = new THREE.Object3D(); cockpit.position.set(seatPos[0].x, seatPos[0].y + 0.8, seatPos[0].z - 0.045); c.root.add(cockpit);
  // where the opening in the skin is, relative to the seat node, for the detailed interior
  const nx=seatPos[0].x,ny=seatPos[0].y+0.8,nz=seatPos[0].z-0.045,r2=seatPos[1];
  cockpit.userData.cabinFit={wallL:tw-nx,wallR:-tw-nx,sill:ySill-ny,floor:(side?seatPos[0].y-0.075:ySill-0.525)-ny,
    zFront:z0-Lc*0.18-nz,zRear:z1+Lc*0.14-nz,rear:r2&&!side?[r2.x-nx,r2.y-seatPos[0].y,r2.z-seatPos[0].z]:undefined,
    // single-seat entries with side seating (B-1B, B-2, B-21) still have a second pilot to the right in the real aircraft
    other:r2&&side?[r2.x-nx,r2.y-seatPos[0].y,r2.z-seatPos[0].z]:side&&nx>.05?[-2*nx,0,0]:undefined};
  return { can, cockpit };
}

/** Retractable gear: oleo struts, torque links, wheels and tyres, doors. Each leg turns about its own hinge. */
function landingGear(c: Ctx, aircraftId?: string) {
  const s = c.s, g = s.gear;
  const gear = new THREE.Group(); gear.name = 'gear';
  const bodyBottom = (zf: number, x = 0) => { const b = sampleStation(s.body, zf / c.L); const pod = (s.pods ?? []).map((p) => sampleStation(rows(p), zf / c.L)).find((ps) => Math.abs(Math.abs(x) - (ps.x ?? 0)) < ps.w); if (pod) return (pod.y ?? 0) - pod.b * 0.9; return (b.y ?? 0) - b.b * 0.85; };
  const leg = (x: number, zf: number, r: number, twin: boolean, tandem: boolean, axis: THREE.Vector3, angle: number, yTop?: number, nose = false) => {
    const z = zOf(c, zf), under = yTop === undefined ? undersideAt(c, x, z) : null;
    // hinge a few centimetres inside the structure above the leg, so the strut always meets the airframe
    const top = yTop ?? (under !== null ? under + 0.04 : bodyBottom(zf, x));
    const pivot = new THREE.Group(); pivot.position.set(x, top, z);
    const p = new Part(0.2);
    const axle = -c.gh + r - top; // axle height relative to the pivot
    const strutR = nose ? 0.06 : 0.08;
    // finer parts (render/airGearDetail): fork or stub axle, brakes, side brace; they decide where the piston ends
    const shape = { axle, strutR, r, ww: r * 0.6, nose, twin, tandem, side: nose ? 0 : Math.sign(x), sideways: !nose && axis.z !== 0 }, lay = legLayout(shape);
    // main strut (painted) then the chromed oleo piston
    p.add(AMAT.gearLeg(), new THREE.CylinderGeometry(strutR * 1.25, strutR * 1.15, -axle * 0.6, 10).translate(0, axle * 0.3, 0));
    p.add(AMAT.chrome(), new THREE.CylinderGeometry(strutR * 0.8, strutR * 0.8, lay.pistonTop - lay.pistonBottom, 10).translate(0, (lay.pistonTop + lay.pistonBottom) / 2, 0));
    // torque link (scissor)
    const tlo = Math.max(lay.pistonBottom, axle * 0.95), tmid = (axle * 0.58 + tlo) / 2;
    p.add(AMAT.gearLeg(), rod(new THREE.Vector3(0, axle * 0.58, strutR), new THREE.Vector3(0, tmid, strutR + 0.16), 0.022, 5));
    p.add(AMAT.gearLeg(), rod(new THREE.Vector3(0, tmid, strutR + 0.16), new THREE.Vector3(0, tlo, strutR), 0.022, 5));
    // drag brace back to the bay
    p.add(AMAT.gearLeg(), rod(new THREE.Vector3(0, axle * 0.45, 0), new THREE.Vector3(0, -0.02, nose ? -0.7 : axis.x ? 0.2 : 0.75), 0.035, 6)); // a long brace on a leg that folds fore or aft swings up through the wing (Codex P6)
    const wheels: [number, number][] = twin ? [[-0.2, 0], [0.2, 0]] : tandem ? [[0, 0.55], [0, -0.55]] : [[lay.wheelX, 0]];
    if (tandem) p.add(AMAT.gearLeg(), box(0.12, 0.12, 1.3).translate(0, axle, 0));
    for (const [wx, wz] of wheels) {
      const wr = r, ww = r * 0.6;
      if (s === originalTrainers.ternjet) paintTernWheel(p,wr,ww,wx,axle,wz,MAT.rubber(),AMAT.gearLeg());
      else {
        p.add(MAT.rubber(), tyre(wr, ww, 22).translate(wx, axle, wz));
        p.add(AMAT.gearLeg(), hub(wr * 0.62, ww * 0.9, 14).translate(wx, axle, wz));
      }
      if (!twin && !lay.cantilever) p.add(AMAT.gearLeg(), new THREE.CylinderGeometry(0.04, 0.04, ww + 0.1, 8).rotateZ(Math.PI / 2).translate(wx, axle, wz));
    }
    // The Gripen's narrow pocket uses the kit's compact brace under its sill.
    const gripenMain = s === GRIPEN && !nose;
    if (gripenMain) gripenHub(p, lay.wheelX, axle, r);
    legDetail(p, { leg: AMAT.gearLeg(), chrome: AMAT.chrome(), dark: MAT.dark() }, gripenMain ? { ...shape, sideways: true } : shape, wheels);
    if (twin) p.add(AMAT.gearLeg(), new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(Math.PI / 2).translate(0, axle, 0));
    // taxi / landing light on the nose leg
    if (nose) p.add(AMAT.light(0xfff2c0), new THREE.SphereGeometry(0.06, 8, 6).translate(0, axle * 0.4, 0.12));
    p.build(pivot);
    pivot.userData.role = 'gleg'; pivot.userData.ax = axis.toArray(); pivot.userData.ang = angle;
    gear.add(pivot);
    // Keep the same animated silhouette across the LOD boundary. Reuse
    // the leg's hinge and wheel centres, without the near-detail fittings.
    const distant = new THREE.Group(), outline = new Part(.2);
    distant.position.copy(pivot.position);
    distant.userData = { ...pivot.userData };
    outline.add(AMAT.gearLeg(), new THREE.CylinderGeometry(strutR, strutR, -axle, 5).translate(0, axle * .5, 0));
    for (const [wx, wz] of wheels) {
      outline.add(MAT.rubber(), new THREE.CylinderGeometry(r, r, shape.ww, 10).rotateZ(Math.PI / 2).translate(wx, axle, wz));
      if (wx || wz) outline.add(AMAT.gearLeg(), rod(new THREE.Vector3(0, axle, 0), new THREE.Vector3(wx, axle, wz), .045, 4));
    }
    outline.build(distant, false);
    c.far.add(distant);
    if (aircraftId === 'typhoon' && !nose) {
      typhoonMainWell(gear, pivot, c.paint, AMAT.gearLeg(), shape, lay.wheelX);
      return;
    }
    if (gripenMain || c.near.userData.wells?.includes(x)) return;
    // bay doors: hinged along the bay edge, open (vertical) with the gear down
    for (const sd of [1, -1]) {
      const dw = nose ? 0.32 : 0.45, dl = nose ? 1.2 : 1.6;
      // hinge line on the bay edge; where nothing is built out there (a leg under a wing glove edge) step inboard
      const dz = z + (nose ? -0.2 : 0.1);
      let dx = x + sd * dw, dy = undersideAt(c, dx, dz);
      for (let k = 1; k <= 6 && dy === null; k++) { dx = x + sd * dw * (1 - k / 6); dy = undersideAt(c, dx, dz); }
      const door = new THREE.Group(); door.position.set(dx, (dy ?? top) + 0.02, dz);
      const dp = new Part(0.2); dp.add(c.paint, box(0.03, dw * 1.05, dl).translate(0, -dw * 0.5, 0), 0xffffff); dp.add(AMAT.bay(), box(0.01, dw * 0.98, dl * 0.96).translate(-sd * 0.02, -dw * 0.5, 0));
      for(const u of [-.38,-.16,.16,.38])dp.add(AMAT.gearLeg(),box(.025,dw*.84,.029).translate(-sd*.036,-dw*.5,dl*u));
      for(const u of [.12,.86])dp.add(AMAT.gearLeg(),box(.027,.023,dl*.9).translate(-sd*.036,-dw*u,0));
      doorDetail(dp, AMAT.bay(), dw, dl, sd);
      dp.build(door);
      door.userData.role = 'gdoor'; door.userData.flush = true; /* the skin behind it is whole: gone once shut */ door.userData.ax = [0, 0, 1]; door.userData.ang = -sd * Math.PI / 2;
      gear.add(door);
    }
  };
  const n = g.nose, mn = g.main;
  // nose leg folds forward or backward into the nose; main legs fold forward, aft or inward
  leg(0, n.zf, n.r, !!n.twin, false, new THREE.Vector3(1, 0, 0), n.back ? 1.65 : -1.65, undefined, true);
  for (const sd of [1, -1]) {
    const ax = mn.mode === 'in' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const ang = mn.mode === 'in' ? -sd * 1.55 : mn.mode === 'fwd' ? -1.6 : 1.6;
    leg(sd * mn.x, mn.zf, mn.r, false, !!mn.tandem, ax, ang, mn.y);
  }
  c.near.add(gear);
  return gear;
}

// --- stores
/**
 * Attachment points of the hardpoints (shared table in shared/armory.ts, so the armory rules and the model agree):
 * where each pylon meets the wing, glove, intake or belly actually built above it. The innermost wing pylon pair is
 * the heavy 'wingIn' station. Stores are hung per aircraft instance from these seats (render/stores.ts).
 */
function seats(c: Ctx, def: VehicleDef): Seat[] {
  const s = c.s;
  if (s.stealth) return [];
  const hp = AIR_HP[def.shape.kind as string] ?? s.hp;
  const wings = hp.filter((h) => h.kind === 'wing');
  const inner = wings.length ? wings.reduce((a, b) => (b.x < a.x ? b : a)) : null;
  const out: Seat[] = [];
  for (const [hi, h] of hp.entries()) for (const side of h.x > 0.01 ? [1, -1] : [0]) {
    const x = h.x * (side || 1), z = zOf(c, h.zf);
    // y of the surface above the station: wing underside, body underside or the given value
    let y = h.y ?? 0;
    if (h.y === undefined) {
      if (h.kind === 'belly') { const b = sampleStation(s.body, h.zf / c.L); y = (b.y ?? 0) - b.b * 0.92; }
      else {
        const w = s.wings.find((ww) => !ww.swing && !ww.crank && h.x >= ww.x0 && h.x <= ww.x1 + 0.5) ?? s.wings[0];
        const sp = Math.max(0, Math.min(1, (h.x - w.x0) / (w.x1 - w.x0)));
        y = (w.y0 ?? 0) + ((w.y1 ?? w.y0 ?? 0) - (w.y0 ?? 0)) * sp - 0.04;
      }
    }
    // seat the pylon on the surface actually built above the station (wing, glove, intake or belly)
    if (h.kind !== 'fus') { const u = undersideAt(c, x, z); if (u !== null && u > y - 1.2) y = u + 0.03; }
    else {
      // fuselage stations keep their listed height unless that leaves the pylon hanging below the skin: then it is
      // raised onto the surface (the M2000 and F-4E belly stations floated 0.1-0.2 m under the body)
      const u = undersideAt(c, x, z); if (u !== null && u > y + 0.08 && u < y + 0.6) y = u + 0.03;
    }
    out.push({ kind: h === inner ? 'wingIn' : h.kind, x, y, z, side, hp: hi });
  }
  return out;
}

/** National insignia painted on the fuselage sides and the wings (simplified, low-visibility where flown so). */
function insigniaTexture(kind: AirSpec['insignia'], lowVis: boolean) {
  return M(`air:ins:${kind}:${lowVis}`, () => {
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const lv = (c: string) => (lowVis ? 'rgba(60,66,72,0.85)' : c);
    const star = (cx: number, cy: number, R: number, fill: string, stroke?: string, lw = 0) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.38 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
    };
    g.clearRect(0, 0, S, S);
    if (kind === 'usa') {
      if (lowVis) { g.strokeStyle = lv(''); g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 30, 0, Math.PI * 2); g.stroke(); star(64, 64, 28, 'rgba(0,0,0,0)', lv(''), 3); g.strokeRect(6, 56, 26, 16); g.strokeRect(96, 56, 26, 16); }
      else { g.fillStyle = '#1d3f8a'; g.beginPath(); g.arc(64, 64, 32, 0, Math.PI * 2); g.fill(); g.fillRect(4, 54, 120, 20); g.fillStyle = '#fff'; g.fillRect(8, 58, 112, 12); g.fillStyle = '#b5232c'; g.fillRect(8, 62, 112, 4); star(64, 64, 29, '#fff'); }
    } else if (kind === 'rus') {
      star(64, 64, 56, lowVis ? 'rgba(0,0,0,0)' : '#fff', lowVis ? lv('') : undefined, 3); star(64, 64, 46, lowVis ? 'rgba(0,0,0,0)' : '#c8202a', lowVis ? lv('') : '#2a3a6a', lowVis ? 2 : 4);
    } else if (kind === 'chn') {
      g.fillStyle = lv('#c8202a'); g.fillRect(4, 54, 120, 20); g.fillStyle = lowVis ? 'rgba(0,0,0,0)' : '#f2c230'; g.fillRect(6, 57, 116, 14); star(64, 64, 50, lv('#f2c230')); star(64, 64, 42, lv('#c8202a'));
    } else if (kind === 'swe') {
      g.fillStyle = lv('#2a5aa8'); g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill();
      g.fillStyle = lowVis ? 'rgba(150,160,170,0.9)' : '#f2c230'; for (const [cx, cy] of [[64, 42], [46, 76], [82, 76]]) { g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill(); }
    } else {
      // roundel (France, and a generic European roundel for multinational types)
      const cols = kind === 'fra' ? ['#1d3f8a', '#ffffff', '#c8202a'] : ['#1d3f8a', '#ffffff', '#c8202a'];
      if (lowVis) { g.strokeStyle = lv(''); g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(64, 64, 32, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(64, 64, 12, 0, Math.PI * 2); g.stroke(); }
      else cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(64, 64, 54 - i * 18, 0, Math.PI * 2); g.fill(); });
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
  });
}

function markings(c: Ctx) {
  const s = c.s, mat = insigniaTexture(s.insignia, !!s.lowVis);
  const art = new Map<THREE.Object3D, {p: Part; uvs: number[]}>();
  // Projecting the generic paint map over the original UVs used to smear the
  // small insignia. Restore the original UVs after batching by owner.
  const recover = (g: THREE.BufferGeometry, owner = c.near as THREE.Object3D) => {
    let batch = art.get(owner);
    if (!batch) { batch = {p: new Part(0.2), uvs: []}; art.set(owner, batch); }
    const uv = g.attributes.uv, ix = g.index;
    for (let i = 0; i < (ix?.count ?? uv.count); i++) {
      const k = ix ? ix.getX(i) : i; batch.uvs.push(uv.getX(k), uv.getY(k));
    }
    batch.p.add(mat, g);
  };
  // fuselage sides aft of the cockpit
  const f = Math.min(0.62, (s.canopy.zf1 / c.L) + 0.12);
  const b = sampleStation(s.body, f), pt = new THREE.Vector3();
  const size = Math.min(1.2, b.t + b.b) * 0.8;
  for (const sd of [1, -1]) {
    if (s === museumStudies.f15a) { recover(eagleSideMark(c, sd)); continue; }
    ringPoint(b, sd > 0 ? 0.15 : Math.PI - 0.15, pt);
    const g = new THREE.PlaneGeometry(size, size).rotateY(sd * Math.PI / 2).translate(pt.x + sd * 0.025, pt.y, zOf(c, f * c.L));
    recover(g);
  }
  // upper surface of the left wing (port, +x) and lower surface of the right wing, as is common (they were on the
  // opposite wings until pass 32)
  const w = s.wings.find((x) => !x.swing && !x.crank);
  if (w) {
    const pl = pf(c, w);
    for (const [sd, up] of [[1, 1], [-1, -1]] as const) {
      const q = pfPoint(pl, 0.7, 0.35, up as 1 | -1);
      const sz = Math.min(1.4, (w.c0 + (w.c1 - w.c0) * 0.7) * 0.42);
      const g = new THREE.PlaneGeometry(sz, sz).rotateX(up > 0 ? -Math.PI / 2 : Math.PI / 2).translate(q.x * sd, q.y + up * 0.02, q.z);
      recover(g, c.near.getObjectByName(wingArtGroup(wingArtSide(sd))));
    }
  }
  for (const [owner, {p, uvs}] of art) {
    const mark = new THREE.Group(); p.build(mark, false);
    const geo = (mark.children[0] as THREE.Mesh | undefined)?.geometry;
    if (geo && geo.attributes.position.count * 2 === uvs.length) geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs, 2));
    owner.add(mark);
  }
}

/** Distance from the body axis to the skin at station f, in the direction rot round the body (superellipse section). */
function skinR(c: Ctx, f: number, rot: number) {
  const st = sampleStation(c.s.body, f), sx = Math.sin(rot), cy = Math.cos(rot);
  const h = cy >= 0 ? st.t : st.b, n = cy >= 0 ? st.n ?? 2.2 : st.nb ?? st.n ?? 2.2;
  return { r: 1 / Math.pow(Math.pow(Math.abs(sx) / st.w, n) + Math.pow(Math.abs(cy) / h, n), 1 / n), y: st.y ?? 0 };
}

/** Panel, inner face and actuator in a hinge frame whose local y is the outward normal and -z runs aft. */
function brakePanel(c: Ctx, fr: THREE.Object3D, b: BrakeS, len: number, slope: number) {
  const pivot = new THREE.Group(); fr.add(pivot);
  const part = new Part(0.2);
  part.add(c.paint, new THREE.BoxGeometry(b.w, 0.04, len).translate(0, 0.02, -len / 2).rotateX(slope), 0xffffff);
  // inner face and the actuator, seen when it is open
  part.add(MAT.dark(), new THREE.BoxGeometry(b.w * 0.92, 0.02, len * 0.95).translate(0, -0.005, -len / 2).rotateX(slope));
  part.add(MAT.dark(), new THREE.CylinderGeometry(0.03, 0.03, len * 0.45, 6).rotateX(Math.PI / 2).translate(0, -0.03, -len * 0.3).rotateX(slope));
  part.build(pivot);
  tagCs(pivot, 'brake', b.open);
  c.near.add(fr);
}

/**
 * Panel on a wing or duct surface: the hinge line and the trailing edge are seated where rays from above ('up') or
 * below ('down') meet the airframe, so the closed panel lies on the skin whatever the local thickness, dihedral and
 * incidence are; the frame is rolled to the surface's lateral slope across the panel's width.
 */
function surfaceBrake(c: Ctx, b: BrakeS) {
  const up = b.face === 'up' ? 1 : -1, len = b.len * c.k, z0 = zOf(c, b.zf), z1 = zOf(c, b.zf + b.len);
  for (const sd of [1, -1]) {
    const x = sd * b.x!;
    const at = (xx: number, z: number) => airframeHit(c, new THREE.Vector3(xx, up * 12, z), new THREE.Vector3(0, -up, 0), 30)?.y ?? null;
    const y0 = at(x, z0), zm = (z0 + z1) / 2, yi = at(x - b.w / 2, zm), yo = at(x + b.w / 2, zm);
    // trailing edge: where it falls on a hinge gap, the slope is taken from the nearest surface ahead of it
    let y1: number | null = null, zt = z1;
    for (let q = 0; q <= 8 && y1 == null; q++) { zt = z1 + q * len / 16; y1 = at(x, zt); }
    if (y0 == null || y1 == null) continue;
    const roll = yi != null && yo != null ? Math.atan2(yo - yi, b.w) : 0;
    const fr = new THREE.Group();
    fr.position.set(x, y0 + up * 0.015, z0);
    fr.rotation.z = (up > 0 ? 0 : Math.PI) + roll;
    brakePanel(c, fr, b, len, Math.atan2(up * (y1 - y0), z0 - zt));
  }
}

function speedBrakes(c: Ctx) {
  for (const b of c.s.brakes ?? []) if (b.x != null) surfaceBrake(c, b);
  for (const b of c.s.brakes ?? []) if (b.x == null) for (const rot of b.pair ? [b.rot, -b.rot] : [b.rot]) {
    const f0 = b.zf / c.L, f1 = (b.zf + b.len) / c.L;
    const s0 = skinR(c, f0, rot), s1 = skinR(c, f1, rot);
    const len = b.len * c.k, slope = Math.atan2((s1.r - s0.r) + (s1.y - s0.y) * Math.cos(rot), len);
    // frame: origin on the skin at the hinge, local y along the outward normal, local -z toward the tail
    const fr = new THREE.Group();
    fr.position.set(Math.sin(rot) * (s0.r + 0.015), s0.y + Math.cos(rot) * (s0.r + 0.015), zOf(c, b.zf));
    fr.rotation.z = -rot;
    brakePanel(c, fr, b, len, slope);
  }
}

function extras(c: Ctx) {
  const s = c.s, p = new Part(0.2);
  // pitot probe on the nose, refuelling probe, IRST ball, antennae, formation lights
  // (its own node, role 'pitot', so dimension checks can measure the airframe with and without it)
  const pit = new Part(0.2), pg = new THREE.Group(); pg.userData.role = 'pitot';
  const pl = s.pitot ?? 0.9;
  if (pl > 0) { pit.add(AMAT.chrome(), new THREE.CylinderGeometry(0.012, 0.02, pl, 6).rotateX(Math.PI / 2).translate(0, (s.body[0].y ?? 0), c.zN - 0.1 + pl / 2)); pit.build(pg, false); }
  c.near.add(pg);
  // (the spec's probe x is to starboard, which is -x: with the nose toward +z, +x is the aircraft's left)
  if (s.probe) { const [x, y, zf] = s.probe; p.add(c.paint, latheZ([[0.9, 0.03], [0.6, 0.06], [-1.2, 0.08]], 10).translate(-x, y, zOf(c, zf)), 0xffffff); }
  if (s.irst) { const b = sampleStation(s.body, (s.canopy.zf0 - 0.3) / c.L); p.add(AMAT.seeker(), new THREE.SphereGeometry(0.13, 14, 10).translate(0.2, (b.y ?? 0) + b.t * 0.9, zOf(c, s.canopy.zf0 - 0.25))); }
  // UHF blade antenna on the spine and one under the belly
  const sp = sampleStation(s.body, 0.55);
  p.add(MAT.dark(), flat([[0, 0.25], [0, -0.25], [0.3, -0.35], [0.3, -0.1]], 0.02).rotateZ(Math.PI / 2).translate(0, (sp.y ?? 0) + sp.t, zOf(c, 0.55 * c.L)));
  const bellyBlade = flat([[0, 0.2], [0, -0.2], [0.22, -0.28], [0.22, -0.08]], 0.02).rotateZ(-Math.PI / 2);
  const gripen = s === GRIPEN;
  p.add(gripen ? MAT.rubber() : MAT.dark(), bellyBlade.translate(0, (sp.y ?? 0) - sp.b + (gripen ? .046 : 0), zOf(c, 0.4 * c.L)));
  // navigation lights: red on the left (port, +x) wingtip, green on the right (starboard, -x). They were the other way
  // round until pass 32. Their places (with a white tail light and strobes) are kept for the glows drawn at night.
  const w = s.wings[s.wings.length - 1], nav: GlowSpec[] = [];
  if (!w.swing) {
    let q: THREE.Vector3;
    if (w.crank) {
      // the outer panel's tip, turned up with the panel about the fold
      const inner = s.wings[0], t = pfPoint({ rootX: 0, tipX: w.x1, rootLE: zOf(c, w.le0), tipLE: zOf(c, w.le1), rootC: w.c0 * c.k, tipC: w.c1 * c.k, rootY: 0, tipY: 0, tc: w.tc ?? 0.05 }, 1, 0.1, 0);
      q = new THREE.Vector3(inner.x1 + t.x * Math.cos(w.crank) - t.y * Math.sin(w.crank), (inner.y1 ?? 0) + t.x * Math.sin(w.crank) + t.y * Math.cos(w.crank), t.z);
    } else {
      q = pfPoint(pf(c, w), 1, 0.1, 0);
      // static dischargers on the fixed wing tip behind the aileron (or on the tip alone when the aileron runs out to it)
      // (a wing with its own detachable group, like the Kestrel's, carries them in that group)
      const ailEnd = Math.max(w.ail?.[1] ?? 0, w.flap?.[1] ?? 0, ...(w.elevon ?? []).map((e) => e[1]));
      for (const side of [1, -1]) {
        const wp = new Part(0.2);
        for (const sp of ailEnd > 0.985 ? [] : ailEnd < 0.95 ? [0.995, (1 + ailEnd) / 2] : [0.995]) {
          const at = pfPoint(pf(c, w), sp, 1, 0); at.x *= side;
          wick(wp, MAT.dark(), at, new THREE.Vector3(side, 0, 0));
        }
        wp.build(c.near.getObjectByName(wingArtGroup(wingArtSide(side))) ?? c.near, false);
      }
      for (const [side, color] of [[1, 0xff3030], [-1, 0x30ff60]]) {
        const bulb = new THREE.SphereGeometry(0.05, 6, 4).translate(side * (q.x + 0.03), q.y, q.z);
        const owner = c.near.getObjectByName(wingArtGroup(wingArtSide(side)));
        const tips = owner ? new Part(0.2) : p;
        tips.add(AMAT.light(color), bulb);
        if (owner) tips.build(owner, false);
      }
    }
    nav.push({ x: q.x + 0.06, y: q.y, z: q.z, size: 0.9, color: 0xff2a20, intensity: 1.4 }, { x: -q.x - 0.06, y: q.y, z: q.z, size: 0.9, color: 0x30ff70, intensity: 1.2 });
    // white anti-collision strobes just behind the tips, flashing out of step
    nav.push({ x: q.x, y: q.y, z: q.z - 0.4, size: 1.6, color: 0xffffff, intensity: 2, blink: 1.3, phase: 0 }, { x: -q.x, y: q.y, z: q.z - 0.4, size: 1.6, color: 0xffffff, intensity: 2, blink: 1.3, phase: 0.5 });
  }
  const tail = sampleStation(s.body, 0.995);
  nav.push({ x: 0, y: (tail.y ?? 0), z: zOf(c, c.L) - 0.15, size: 0.8, color: 0xfff4e0, intensity: 1.2 });
  c.root.userData.nav = nav;
  p.build(c.near, false);
}

/** A restrained painted surface break on the rear belly of the unarmed
 * practice model. Public 2025 Changchun air-show photo (颐园居) for the
 * low-contrast exterior mood only. The panel shapes are game art, not a
 * copy of hardware, a nozzle shroud, a measured detail or a moving part.
 * https://commons.wikimedia.org/wiki/File:J-20_at_China%27s_Air_Force_Aviation_Open_Day_20250921%E2%80%8C.jpg */
function j20PracticeAftFinish(c:Ctx) {
  const art=new Brushwork();
  for(const side of [-1,1])for(const centre of [.789,.867]){
    const sample=new Map<string,THREE.Vector3>();
    const skin=(u:number,v:number)=>{
      const key=u.toFixed(6)+'/'+v.toFixed(6);
      const cached=sample.get(key);if(cached)return cached.clone();
      const f=centre+(u-.5)*.031, station=sampleStation(c.s.body,f);
      const width=.265+.105*Math.sin(Math.PI*u)**.68;
      const x=side*(.52+.09*(u-.5))+(v-.5)*width,z=zOf(c,c.L*f);
      const near=undersideAt(c,x,z);
      const y=(near??((station.y??0)-station.b))-.013;
      const out=new THREE.Vector3(x,y,z);sample.set(key,out);return out.clone();
    };
    // Slim, contiguous tones replace the original shiny blocks. Edges
    // share the panel grid and do not introduce a new aircraft silhouette.
    art.patch(skin,0,0,1,.058,0x39474f,10,1,0x48565e);
    art.patch(skin,0,.058,1,.120,0x7c898e,10,1,0x69777e);
    art.patch(skin,0,.120,1,.930,0x64727a,10,5,0x707e85);
    art.patch(skin,0,.930,1,1,0x3e4b54,10,1,0x53616a);
  }
  const g=new THREE.Group();g.name='j20-practice-aft-finish';g.visible=false;
  const p=new Part(.2);art.bake(p);p.build(g,false);c.near.add(g);
}

// Sculpted aft underside access covers, kept below the paint mesh; reserved
// centre strip for a hook where used. Cosmetic only.
function tailService(c:Ctx,id:string){
  if(id==='j20')j20PracticeAftFinish(c);
  const p=new Part(.2);
  for(const [i,f] of [.761,.817,.886,.944].entries()){
    if(id==='f22'&&i>1)continue; // these would sit inside its engine duct
    const b=sampleStation(c.s.body,f), z=zOf(c,c.L*f);
    for(const side of [-1,1]){
      const x=side*b.w*(i<2?.34:.28), y=(b.y??0)-b.b*.94;
      p.add(AMAT.frame(),new THREE.BoxGeometry(.27,.036,.40).translate(x,y,z));
      p.add(AMAT.chrome(),new THREE.BoxGeometry(.15,.014,.019).translate(x,y-.024,z+.102));
      p.add(AMAT.chrome(),new THREE.BoxGeometry(.15,.014,.019).translate(x,y-.024,z-.102));
    }
  }
  if(id==='f14d'){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const f=.842+i*.018,b=sampleStation(c.s.body,f);
      p.add(AMAT.hot(),new THREE.BoxGeometry(.22,.032,.064).translate(side*b.w*.48,(b.y??0)-b.b*.9,zOf(c,c.L*f)));
    }
  }
  const g=new THREE.Group();g.name='aft-service-art';p.build(g,false);c.near.add(g);
}

function swanFinish(c:Ctx){
  const art=new Brushwork();
  const point=(f:number,a:number,side:number,d=.012)=>{
    const station=sampleStation(c.s.body,f),p=new THREE.Vector3();
    ringPoint(station,side>0?a:Math.PI-a,p);return dot(p.x+side*d,p.y,zOf(c,f*c.L));
  };
  const ink=0x455868,amber=0xc16c38;
  for(const side of [-1,1]){
    for(let j=0;j<50;j++){
      const f=.126+j*.0052,g=f+.0052;
      art.quad(point(f,.15,side),point(g,.15,side),point(g,.275,side),point(f,.275,side),ink,ink);
      art.quad(point(f,.305,side),point(g,.305,side),point(g,.334,side),point(f,.334,side),amber,amber);
    }
    const f=.31,b=sampleStation(c.s.body,f);
    art.label((u,v)=>dot(side*(b.w+.013),.38+v,zOf(c,f*c.L)+side*u), 'H1',-.67,0,1.31,.49,ink);
    for(const ff of [.155,.194,.267,.331,.382,.52,.63,.705,.786,.881]){
      for(let j=0;j<12;j++){
        const a=-.6+j*.139;
        art.quad(point(ff,a,side),point(ff+.001,a,side),point(ff+.001,a+.057,side),point(ff,a+.057,side),0xb5c1c4,0xc7cdd0);
      }
    }
  }
  const p=new Part(.2);art.bake(p);p.build(c.near,false);
}

function mantaArt(c:Ctx) {
  const p=new Part(.2), wing=pf(c,c.s.wings[0]);
  const amber=M('manta:amber',()=>new THREE.MeshStandardMaterial({color:0xd99852,roughness:.58,metalness:.26}));
  for(const side of [-1,1])for(const [s,t] of [[.58,.23],[.72,.44],[.84,.52]]){
    const a=pfPoint(wing,s,t,1),b=pfPoint(wing,s+.06,t+.03,1);
    a.x*=side;b.x*=side;
    p.add(amber,new THREE.BoxGeometry(.15,.04,a.distanceTo(b)).lookAt(b.clone().sub(a)).translate((a.x+b.x)/2,(a.y+b.y)/2+.017,(a.z+b.z)/2));
  }
  p.build(c.near,false);
}
// Heron's display propeller uses sculpted, swept sections rather than stacked flat cards.
function heronBlade(){
  const sections=[
    [.148,.002,.047,.023,.22],[.27,.002,.060,.032,.38],
    [.48,.032,.082,.031,.31],[.76,.068,.077,.024,.22],
    [.912,.074,.067,.019,.15],[1.02,.071,.048,.013,.09],
    [1.057,.051,.026,.009,.07],
  ];
  const N=6,pos:number[]=[],dark:number[]=[],silver:number[]=[];
  for(const [radius,x,width,depth,lean] of sections)for(let j=0;j<N;j++){
    const a=j*Math.PI*2/N,u=Math.cos(a)*width,v=Math.sin(a)*depth;
    pos.push(x+u*Math.cos(lean)-v*Math.sin(lean),radius,u*Math.sin(lean)+v*Math.cos(lean));
  }
  for(let r=0;r<sections.length-1;r++)for(let j=0;j<N;j++){
    const a=r*N+j,b=r*N+(j+1)%N;
    const ix=r>=4?silver:dark;
    ix.push(a,b+N,b,a,a+N,b+N);
  }
  const end=(sections.length-1)*N;
  for(let i=1;i<N-1;i++){dark.push(0,i,i+1);silver.push(end,end+i+1,end+i);}
  const whole=new THREE.BufferGeometry();
  whole.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  whole.setIndex([...dark,...silver]);whole.computeVertexNormals();
  const strip=whole.clone();whole.setIndex(dark);strip.setIndex(silver);
  return [whole,strip] as const;
}
function heronHatch(p:Part,trim:THREE.Material,bright:THREE.Material,side:number,x:number,y:number,z:number){
  const point=(a:number,d:number)=>{
    // Follow the existing cowling. Embossed paint and catches, no new texture.
    const r=.558+.027*(d+1.42)/1.54;
    return [x+side*r*Math.cos(a),y+r*Math.sin(a),z+d];
  };
  const band=(a:number,b:number,d:number,e:number,mat:THREE.Material)=>{
    const q=new THREE.BufferGeometry();
    const v=[...point(a,d),...point(b,d),...point(b,e),...point(a,e)];
    q.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    q.setIndex(side>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]);q.computeVertexNormals();p.add(mat,q);
  };
  for(const a of [-.48,.47])band(a,a+.026,-1.25,-.28,trim);
  for(const d of [-1.25,-.3])for(let j=0;j<4;j++){
    const a=-.48+.24*j;band(a,a+.24,d,d+.026,trim);
  }
  for(const a of [-.25,.17]){
    band(a,a+.133,-.486,-.318,trim);
    band(a+.033,a+.10,-.458,-.355,bright);
  }
}

function civilHeavyDetails(c:Ctx,id:string) {
  const jet=id==='horizon';
  const p=new Part(.2),far=new Part(.2);
  const light=AMAT.chrome(),dark=AMAT.frame();
  const sculpt=jet?null:heronBlade();
  for(const side of [-1,1])for(const ix of [0,1]){
    const x=side*(jet?(ix?10.55:5.65):(ix?9.40:5.75)),y=jet?(ix?-1.04:-1.52):(ix?.62:.77);
    const front=zOf(c,jet?(ix?18.78:15.72):(ix?8.9:8.03));
    const pod=latheZ([[.72,.40],[.59,.55],[.12,.577],[-1.42,.55],[-2.03,.32],[-2.15,.22]],18).translate(x,y,front);
    p.add(c.paint,pod);far.add(c.paint,pod.clone());
    p.add(dark,new THREE.CircleGeometry(.46,20).translate(x,y,front+.57));
    // A shallow machined rim and staggered service seams, using the existing
    // near-detail material buckets rather than separate draw calls.
    p.add(light,new THREE.RingGeometry(.462,.523,24).translate(x,y,front+.585));
    if(jet)for(const sy of [-1,1]){
      p.add(dark,new THREE.BoxGeometry(.013,.025,.68).translate(x+.523,y+sy*.15,front-.42));
      p.add(dark,new THREE.BoxGeometry(.013,.27,.025).translate(x+.524,y,front-.76));
    }
    if(jet){
      const face=rotorCard('horizon',.393,side*(ix?1.08:.4));
      face.position.set(x,y,front+.602);c.near.add(face);
      const top=.58+(ix?.4:.64);
      p.add(c.paint,new THREE.BoxGeometry(.32,top,1.5).translate(x,y+.50+top/2,front-.7));
    }else{
      heronSaddle(p,far,x,y+.37,front-1.28,c.paint);
      const spinner=new THREE.Group();
      spinner.userData.role='fan';spinner.name='transport-propeller';
      spinner.position.set(x,y,front+.62);
      heronHatch(p,dark,light,side,x,y,front);
      const blade=new Part(.2);
      for(let n=0;n<6;n++){
        const a=n*Math.PI/3;
        blade.add(light,new THREE.CylinderGeometry(.057,.073,.239,7).translate(0,.189,0).rotateZ(a));
        blade.add(dark,sculpt![0].clone().rotateZ(a));blade.add(light,sculpt![1].clone().rotateZ(a));
      }
      blade.add(c.paint,new THREE.SphereGeometry(.23,12,7).scale(1,1,1.65));
      blade.add(light,new THREE.TorusGeometry(.226,.019,7,20).translate(0,0,.034));
      blade.build(spinner,false);c.near.add(spinner);
    }
  }
  if(jet){
    const z=zOf(c,23),y=3.62;
    const cap=latheZ([[.36,.10],[.33,2.24],[.13,3.8],[0,3.98],[-.15,3.8],[-.31,2.14],[-.33,.10]],32).rotateX(-Math.PI/2).translate(0,y,z);
    p.add(dark,cap);far.add(dark,cap.clone());
    p.add(light,new THREE.TorusGeometry(3.975,.028,6,42).rotateX(-Math.PI/2).translate(0,y+.009,z));
    for(const side of [-1,1]){
      const leg=new THREE.BoxGeometry(.24,2.06,.54).rotateZ(side*.36).translate(side*.81,2.52,z-.42);
      p.add(c.paint,leg);far.add(c.paint,leg.clone());
    }
  }else{
    for(const side of [-1,1]){
      heronLowerCasing(p,far,side,zOf(c,17),c.paint,dark);
    }
    heronAftPanels(p,far,c.s.body,c.zN,c.Lb,c.paint,dark,light);
    heronBellyFinish(p,c.s.body,c.zN,c.Lb,c.paint,dark,light);
    heronObserverGlass(p,c.s.body,c.zN,c.Lb,dark,light);
  }
  sculpt?.forEach(g=>g.dispose());
  p.build(c.near,false);far.build(c.far,false);
}

/** Close-range panel artwork for the existing unarmed J-15 (not animated or functional).
 * Reference: the J-15 public deck display, 2025-07-07 China Daily HK photo page.
 * The visual break stays on fixed skin ahead of the existing movable surface. */
function j15WingJoin(c: Ctx) {
  const plan=pf(c,c.s.wings[0]),part=new Part(.2);
  const paint=M('j15:wingJoin',()=>new THREE.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,roughness:.63,metalness:.21,side:THREE.DoubleSide,
  }));
  function panel(wing:number,face:1|-1,lo:number,hi:number,a:number,b:number,steps:number,tint:number,offset:number){
    const pos:number[]=[],idx:number[]=[];
    for(let i=0;i<=steps;i++)for(const u of [lo,hi]){
      const p=pfPoint(plan,u,a+(b-a)*i/steps,face);
      pos.push(p.x*wing,p.y+offset*face,p.z);
    }
    for(let i=0;i<steps;i++){
      const k=i*2;
      if(wing*face>0)idx.push(k,k+1,k+2,k+1,k+3,k+2);
      else idx.push(k,k+2,k+1,k+1,k+2,k+3);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
    part.add(paint,geo,tint);
  }
  for(const wing of [-1,1])for(const face of [-1,1] as const){
    // Two tinted skin margins and one narrow dark joint, with highlights
    // separated as neighbouring bands rather than stacked, z-fighting decals.
    panel(wing,face,.692,.696,.028,.746,16,0x849099,.007);
    panel(wing,face,.696,.700,.028,.746,16,0x48545b,.007);
    panel(wing,face,.700,.704,.028,.746,16,0x67757d,.007);
    if(face===1)for(const pos of [.122,.234,.346,.458,.570,.682])
      for(const span of [.685,.712])
        panel(wing,face,span-.00125,span+.00125,pos-.0025,pos+.0025,1,0xa2aeb4,.0083);
  }
  const layer=new THREE.Group();layer.name='j15:fixed-wing-join';part.build(layer,false);c.near.add(layer);
}

export function buildJet(def: VehicleDef): AirModel {
  if (isGlbJet(def.shape.kind)) return buildGlbJet(def);
  if (newJets[def.shape.kind]) return buildNewJet(def, newJets[def.shape.kind]);
  const s = airSpec(def.shape.kind);
  const root = new THREE.Group();
  const near = new THREE.Group(); near.userData.role = 'lod';
  const far = new THREE.Group(); far.userData.role = 'lodfar'; far.visible = false;
  root.add(near, far);
  const k = lengthScale(s);
  const c: Ctx = { art:shapeStudies[def.shape.kind]?def.shape.kind:undefined, s, L: s.L, Lb: s.L * k, k, zN: s.L / 2, paint: skinMaterial(def, 'factory'), near, far, root, hi: true, gh: gearHeight(def) };
  fuselage(c,def.shape.kind);
  const gearSpec=s.gear;
  const main=gearSpec.main;
  serviceBays(near,def.id,[
    [0,zOf(c,gearSpec.nose.zf)-.15,gearSpec.nose.twin?.36:.29,1.36,-.15,0],
    ...[-1,1].map(sd=>[sd*main.x,zOf(c,main.zf)-.14,def.id==='f35a'?.26:.385,1.61,-.14,0])
  ]);
  if(def.id==='t4')t4Art(c,def.shape.kind==='t4_museum');
  wings(c);
  fins(c);
  const flames = nozzles(c, def.shape.kind);
  const { can, cockpit } = canopyAndCockpit(c,def.id,def.id==='t4',heritageJet(def.id));
  if(['su35','su27','su33','j11b','j15','su30sm','su27ub','j16','f15ex','f15a','f15c','f15e','fa18e','mig29','su57'].includes(def.id)){
    const h=can.children.find(o=>o.userData.role==='canopyHinge') as THREE.Group;
    if(h)windscreen(h,can,zOf(c,s.canopy.zf0+(s.canopy.zf1-s.canopy.zf0)*(def.id==='su57'?.16:.27))-h.position.z);
  }
  const gear = landingGear(c, def.id); gearLegs(def.shape.kind, gear);
  near.name = 'near';
  root.userData.seats = seats(c, def);
  if (def.id === 'gripen') finishGripen(c, gear, can, AMAT.gearLeg(), AMAT.bay());
  if(heritageJet(def.id))heritageFinish(c,def.id,pf(c,s.wings[0]));
  else if(c.art)airFinish(c,pf(c,s.wings[0])); else if(def.id==='swan')swanFinish(c);
  else if (def.id === 'rafale') finishRafaleM(c, def, pf(c, s.wings[0]), can, gear);
  else if(def.id==='b1a')b1aFixedArt(c);else if(def.id!=='t4' && def.id!=='f4e' && def.id!=='m2000')markings(c);
  extras(c);
  speedBrakes(c);
  if(!heritageJet(def.id))tailService(c,def.id);
  if (def.id === 'f15a') eagleFinish(c, pf(c, s.wings[0]));
  if (def.id === 'f16a') f16aExterior(c, pf(c, s.wings[0]), gear, can);
  if(def.id==='horizon'||def.id==='heron')civilHeavyDetails(c,def.id);
  if(def.id==='manta')mantaArt(c);
  if(def.id==='j15')j15WingJoin(c);
  if (def.id === 'f15ex') eagleExFinish(c, pf(c, s.wings[0]), gear);
  if(def.id==='su33'){
    const p=new Part(.2),plan=pf(c,s.wings[0]);
    for(const side of [-1,1]){
      const t=.72;
      for(const offset of [0,.013]){
        const a=pfPoint(plan,t+offset,.16,1),b=pfPoint(plan,t+offset,.66,1);
        a.x*=side;b.x*=side;a.y+=.012;b.y+=.012;
        p.add(AMAT.frame(),new THREE.BoxGeometry(.014,.014,a.distanceTo(b)).lookAt(b.clone().sub(a)).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2));
      }
    }
    p.build(near,false);
  }
  fitHook(root,def.shape.kind==='carrier35'?'j35':def.id,c.L);
  root.userData.air = { L: s.L, k, appearance:c.art||def.shape.kind };
  if (def.id === 'f35a') finishF35A(c, pf(c, s.wings[0]), pf(c, s.stab!));
  groupFixedPaint(c.near,c.paint);groupFixedPaint(c.far,c.paint);
  if (def.id === 'f4e') finishF4E(c, can, insigniaTexture(s.insignia, true));
  if (airframeDetailOn()) prepareAirframeDetail(root, s);
  if (def.id === 'm2000') finishMirage(c, def, pf(c, s.wings[0]), can, gear);
  // compatibility handles for the existing animation code
  const surfaces: AirModel['surfaces'] = { rud: [] };
  root.traverse((o) => {
    const r = o.userData.role as string | undefined; if (!r?.startsWith('cs:')) return;
    const [, k, sd] = r.split(':');
    if (k === 'ail' || k === 'elevon') { if (+sd < 0 && !surfaces.ailL) surfaces.ailL = o; if (+sd > 0 && !surfaces.ailR) surfaces.ailR = o; }
    if (k === 'stab' || (k === 'canard' && !s.stab)) { if (+sd < 0 && !surfaces.stabL) surfaces.stabL = o; if (+sd > 0 && !surfaces.stabR) surfaces.stabR = o; }
    if (k === 'rud' || k === 'fin') surfaces.rud!.push(o);
  });
  return { root, flames, gear, canopy: can, cockpit, surfaces };
}

/**
 * One of the ten added jets: exterior, liveries, control surfaces and gear from the new-jets builder; the game's own
 * canopy (seat node, instrument panel, hinge for the O key) and exhaust plumes on top, so the cockpit panels, canopy
 * and engine effects work the same as on the other aircraft. The exterior's fixed canopy is replaced by the game's.
 */
/** The new-jet exteriors close the fuselage top under the canopy, so the skin rose through the knee area in
 * front of the instrument panel. Open it over the cockpit tub, as the other jets' skins are opened. */
function openNewJetCockpit(root: THREE.Object3D, cockpit: THREE.Object3D, shallow: boolean) {
  const fit = cockpit.userData.cabinFit as { wallL: number; wallR: number; sill: number; floor: number; zRear: number } | undefined;
  if (!fit) return;
  root.updateMatrixWorld(true);
  const toSeat = new THREE.Matrix4().copy(cockpit.matrixWorld).invert(), m = new THREE.Matrix4();
  // Stop the canopy opening above the lower skin on narrow gallery shells.
  const cutBottom = shallow ? Math.max(fit.floor - .05, fit.sill - .23) : fit.floor - .05;
  const inside = (x: number, y: number, z: number) => x > fit.wallR + .01 && x < fit.wallL - .01 && y > cutBottom && z > fit.zRear && (z < .47 ? y < -.05 : z < .58 && y < -.01);
  const inV = (q: THREE.Vector3) => inside(q.x, q.y, q.z);
  // front of the canopy glass in seat space: the coaming stops where the windscreen ends
  let zGlass = -Infinity;
  const glass: THREE.Mesh[] = [];
  root.getObjectByName('canopy')?.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material as THREE.Material).transparent) return;
    glass.push(o);
    const q = o.geometry.attributes.position as THREE.BufferAttribute, w = new THREE.Vector3();
    for (let i = 0; i < q.count; i++) zGlass = Math.max(zGlass, w.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld).applyMatrix4(toSeat).z);
  });
  // a point of skin is under the glass when the canopy is straight above it
  const up = new THREE.Vector3(0, 1, 0).transformDirection(cockpit.matrixWorld), ray = new THREE.Raycaster();
  const underGlass = (q: THREE.Vector3) => {
    ray.set(q.clone().applyMatrix4(cockpit.matrixWorld), up); ray.far = 3;
    // the glass is hit from inside, so both faces count
    const sides = glass.map((g) => (g.material as THREE.Material).side);
    glass.forEach((g) => { (g.material as THREE.Material).side = THREE.DoubleSide; });
    const hit = ray.intersectObjects(glass, false).length > 0;
    glass.forEach((g, i) => { (g.material as THREE.Material).side = sides[i]!; });
    return hit;
  };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.name !== 'paint' || o.parent === cockpit) return;
    const g = o.geometry as THREE.BufferGeometry, p = g.attributes.position; if (!p) return;
    m.multiplyMatrices(toSeat, o.matrixWorld);
    const ix = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i), keep: number[] = [], deck: number[] = [];
    // vertices added where a skin triangle straddles the edge of the tub: every attribute is interpolated
    const names = Object.keys(g.attributes), extra: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, []]));
    let count = p.count;
    const seatP = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m);
    const mid = (a: number, b: number) => {
      for (const n of names) {
        const at = g.attributes[n] as THREE.BufferAttribute, arr = extra[n]!, k = at.itemSize;
        const get = (i: number, c: number) => i < p.count ? at.getComponent(i, c) : arr[(i - p.count) * k + c]!;
        const vals = Array.from({ length: k }, (_, c) => (get(a, c) + get(b, c)) / 2);
        if (n === 'normal') { const l = Math.hypot(...vals) || 1; for (let c = 0; c < k; c++) vals[c]! /= l; }
        arr.push(...vals);
      }
      return count++;
    };
    const pos = (i: number) => i < p.count ? seatP(i) : new THREE.Vector3().fromArray(extra.position!, (i - p.count) * 3).applyMatrix4(m);
    const visit = (a: number, b: number, c: number, level: number) => {
      const t = [pos(a), pos(b), pos(c)], ctr = t[0]!.clone().add(t[1]!).add(t[2]!).multiplyScalar(1 / 3);
      if (inV(ctr)) return;
      const mids = [t[0]!.clone().lerp(t[1]!, .5), t[1]!.clone().lerp(t[2]!, .5), t[2]!.clone().lerp(t[0]!, .5)];
      if (level === 0) {
        // the original rule: a triangle goes if its centre is over the tub, or if any corner reaches well inside it
        // (long skin triangles from the canopy sill otherwise cross in front of the panel)
        if ([...t, ...mids].some((q) => inside(q.x * 1.25, q.y + .04, q.z))) return;
      }
      // a triangle that only partly reaches over the tub is split, so the opening has a clean edge instead of
      // jagged slivers of skin standing inside the cockpit
      const reach = [...t, ...mids].some(inV);
      if (reach && level === 4) return;
      if (reach) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        visit(a, ab, ca, level + 1); visit(ab, b, bc, level + 1); visit(ca, bc, c, level + 1); visit(ab, bc, ca, level + 1);
        return;
      }
      // between the panel and the windscreen the skin is the deck under the glass: it reads as the dark coaming
      if (ctr.x > fit.wallR + .01 && ctr.x < fit.wallL - .01 && ctr.y > fit.sill && ctr.y < .3 && ctr.z >= .47 && ctr.z < zGlass) {
        const cov = t.map(underGlass);
        if (cov.every(Boolean) || (level === 6 && cov.filter(Boolean).length >= 2)) { deck.push(a, b, c); return; }
        // a triangle that runs out from under the windscreen is split so only the covered part turns dark
        if (cov.some(Boolean) && level < 6) {
          const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
          visit(a, ab, ca, level + 1); visit(ab, b, bc, level + 1); visit(ca, bc, c, level + 1); visit(ab, bc, ca, level + 1);
          return;
        }
      }
      keep.push(a, b, c);
    };
    for (let i = 0; i < ix.length; i += 3) visit(ix[i]!, ix[i + 1]!, ix[i + 2]!, 0);
    if (count > p.count || deck.length) {
      for (const n of names) {
        const at = g.attributes[n] as THREE.BufferAttribute, k = at.itemSize, arr = new (at.array.constructor as any)(count * k);
        arr.set(at.array.subarray(0, p.count * k)); arr.set(extra[n]!, p.count * k);
        g.setAttribute(n, new THREE.BufferAttribute(arr, k, at.normalized));
      }
      g.setIndex(keep); g.computeBoundingSphere(); g.computeBoundingBox();
      if (deck.length) {
        const dg = new THREE.BufferGeometry();
        for (const n of names) if (n !== 'color') dg.setAttribute(n, g.attributes[n]!);
        dg.setIndex(deck);
        const dm = new THREE.Mesh(dg, AMAT.cockpit()); dm.name = 'coaming';
        dm.position.copy(o.position); dm.quaternion.copy(o.quaternion); dm.scale.copy(o.scale); o.parent!.add(dm);
      }
    } else if (keep.length < ix.length) g.setIndex(keep);
  });
}
/** A loaded GLB exterior (glbJets.ts) and plume; its moving parts are in rigJets.ts (the F-35C has the game's landing gear). No cockpit view. */
function buildGlbJet(def: VehicleDef): AirModel {
  const j = glbJets[def.shape.kind]!, root = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group();
  near.name = 'near'; near.userData.role = 'lod'; far.name = 'far'; far.userData.role = 'lodfar'; far.visible = false;
  root.add(near, far);
  const h = .4, body = [0, 1].map(f => ({ f, w: .5, t: h, b: h, n: 2, y: j.belly + h })) as Station[];
  const s: AirSpec = { ...F16, L: j.L, body, pods: [], intakes: [], wings: [], lex: undefined, stab: undefined, fins: [], noz: [], hp: [],
    gear: { nose: { ...F16.gear.nose, zf: j.nose.zf, r: j.nose.r, twin: true }, main: { ...F16.gear.main, x: j.main.x, zf: j.main.zf, r: j.main.r, y: j.belly, mode: 'fwd', tandem: j.L > 40 } } };
  near.userData.wells = [0, j.main.x, -j.main.x]; // the doors are part of the shell and stay shut
  const c: Ctx = { s, L: j.L, Lb: j.L, k: 1, zN: j.noseZ ?? j.L / 2, paint: skinMaterial(def, 'factory'), near, far, root, hi: true, gh: gearHeight(def) };
  const gear = def.shape.kind !== 'f35c' ? new THREE.Group() : landingGear(c), flames: THREE.Object3D[] = [];
  glbShell(def.shape.kind, near, far);
  if (def.shape.kind === 'b52h') pipeRims(near);
  if (def.shape.kind === 'f35c') { // the file has a bare hole at the tail: N3 shell round it, turning fan inside
    const pet = new THREE.Group(), pp = new Part(.2); pet.position.set(0, -.69, -5.561); pet.userData.role = 'noz:cd:0';
    ringTrim(pp, 'f35', .69, .8); pp.build(pet); near.add(pet); nozzleShell('f35c', 0, pet, .69);
    const face = rotorCard('f35', .5, 0); face.position.z = -.12; pet.add(face);
  }
  for (const n of j.noz) {
    const fl = new THREE.Group(); fl.position.set(n.x, n.y, zOf(c, n.zf)); fl.visible = false; fl.userData.nozR = n.r;
    const fm = new THREE.Mesh(flameGeometry(n.r, n.r * 13, n.x), flameMaterial()); fm.frustumCulled = false; fm.renderOrder = 6;
    fl.add(fm); root.add(fl); flames.push(fl);
    const hl = n.r * 10, hz = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 2.2, n.r * .9, hl, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -hl / 2), hazeMaterial());
    hz.renderOrder = 4; hz.userData.noHit = true; hz.layers.set(2);
    const hg = new THREE.Group(); hg.position.copy(fl.position); hg.add(hz); hg.userData.role = 'haze'; hg.visible = false; root.add(hg);
  }
  root.userData.seats = []; root.userData.air = { L: j.L, k: 1, appearance: def.shape.kind };
  const canopy = new THREE.Group(); root.add(canopy);
  return { root, flames, gear, canopy, cockpit: glbSeat(def.shape.kind, root) as unknown as THREE.Object3D, surfaces: { rud: [] } };
}
function buildNewJet(def: VehicleDef, nj: { raw: any; spec: AirSpec }): AirModel {
  const ext = buildNewJetExterior(nj.raw.recess?{...nj.raw,parkedWell:true,liveDoors:true}:nj.raw);
  // In the new-jet data `side` marks a side-hinged canopy (MiG-29, Su-25, A-10, Tornado, Viggen); the game
  // reads it as side-by-side seating and sat the pilot off the centre line. All ten seat on the centre line.
  // Two-seat entries with a wide canopy (Su-24, F-111, A-6) do seat their crew side by side.
  // The Strikemaster's canopy is just under that width (.693), and its crew sit side by side too.
  const wide = nj.spec.canopy.seats > 1 && (nj.spec.canopy.w >= .7 || nj.raw.id === 'strike88');
  const root = ext.root, near = ext.near, far = ext.far, s = {...nj.spec, canopy: {...nj.spec.canopy, side: wide}};
  // The standalone builder bakes factory colour into vertices. Mark only its airframe coating.
  root.traverse(node=>{
    if(node instanceof THREE.Mesh && node.material.name==='jet:paint'){
      node.material.userData.skinSlot=true;
      node.material.userData.originalAirPaint=true;
    }
  });
  const fitted: THREE.Object3D | undefined = nj.raw.sabre||nj.raw.mig15 ? near.getObjectByName('canopy') : undefined;
  if(!fitted)for (const g of [near, far]) g.getObjectByName('canopy')?.removeFromParent();
  near.name = 'near'; far.name = 'far'; far.visible = false;
  const k = (root.userData.air?.k as number | undefined) ?? lengthScale(s);
  const c: Ctx = { s, L: s.L, Lb: s.L * k, k, zN: s.L / 2, paint: skinMaterial(def, 'factory'), near, far, root, hi: true, gh: gearHeight(def) };
  const { can, cockpit } = canopyAndCockpit(c, def.id, false, ['he162a2','e2839','e2839late'].includes(nj.raw.id),fitted);
  if(fitted){
    const h=can.children.find(o=>o.userData.role==='canopyHinge') as THREE.Group;
    if(h)windscreen(h,can,zOf(c,s.canopy.zf0+(s.canopy.zf1-s.canopy.zf0)*(s.canopy.bows[0]??.26))-h.position.z);
  }
  if(!fitted) openNewJetCockpit(root, cockpit, !wide && s.canopy.h < .56);
  root.userData.seats = [];
  const flames: THREE.Object3D[] = [], cards: THREE.Mesh[] = [];
  for (const n of s.noz as unknown as { x:number; y:number; zf:number; r:number; len:number; kind:string; h?:number; angle?:number }[]) {
    for (const side of n.x > 0.01 ? [1,-1] : [0]) {
      const x=side*n.x, slot=n.kind==='slot', swivel=n.kind==='swivel';
      // Use the same longitudinal fit and pivot as buildJet. A-10's zf is already the pod lip.
      const pitch=swivel ? -(n.angle??0) : 0;
      const exit=new THREE.Vector3(x,n.y,zOf(c,n.zf+(def.id==='a10'?0:n.len*.62)));
      if(swivel) {
        exit.set(x,n.y,zOf(c,n.zf-.38*n.len));
        exit.y+=k*n.len*Math.sin(pitch);
        exit.z-=k*n.len*Math.cos(pitch);
      }
      if(!swivel) {
        const fl=new THREE.Group(); fl.position.copy(exit); fl.visible=false;
        fl.userData.nozR=slot?(n.h??.1)*1.6:n.r;
        const fm=new THREE.Mesh(flameGeometry(n.r,n.r*13,x),flameMaterial());
        fm.frustumCulled=false; fm.renderOrder=6;
        if(slot) fm.scale.y=(n.h??.1)*.7/n.r;
        fl.add(fm);root.add(fl);flames.push(fl);
      }
      if (n.kind === 'round') {
        // engine-face card seen when looking into the nozzle, as on the other jets (rotorPaint.ts); display only,
        // set a little inside the exit on the near detail level, so the exterior, collision and plume stay as they were
        const face = rotorCard(def.id, n.r * 0.74, (side || 1) * 0.72 + n.x);
        face.position.set(x, n.y, exit.z + Math.min(n.len * 0.3, n.r * 0.9)); cards.push(face);
      }
      const hl=n.r*(slot?3:swivel?5:10);
      const hz=new THREE.Mesh(new THREE.CylinderGeometry(n.r*2.2,n.r*.9,hl,20,1,true).rotateX(-Math.PI/2).translate(0,0,-hl/2),hazeMaterial());
      if(slot) hz.scale.y=(n.h??.1)*.7/n.r;
      hz.renderOrder=4;hz.userData.noHit=true;hz.layers.set(2);
      const hg=new THREE.Group(); hg.position.copy(exit);hg.rotation.x=pitch;hg.add(hz);
      hg.userData.role='haze';hg.visible=false;root.add(hg);
    }
  }
  // Some exteriors close the nozzle with skin (Viggen and others): a card inside would never show. Look from behind
  // down the nozzle axis and, if skin is met before the card, set the card just aft of that surface instead.
  if (cards.length) {
    root.updateMatrixWorld(true);
    const solids: THREE.Mesh[] = []; near.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.noHit) solids.push(o); });
    const ray = new THREE.Raycaster(), from = new THREE.Vector3(), ahead = new THREE.Vector3(0, 0, 1);
    for (const face of cards) {
      // only a little way back: further aft it would be the tail over a belly exhaust (Yak-15), not a cover
      const back = Math.max(1.2, (face.geometry as THREE.CircleGeometry).parameters.radius * 4);
      from.set(face.position.x, face.position.y, face.position.z - back); ray.set(from, ahead); ray.far = back;
      const hit = ray.intersectObjects(solids, false)[0];
      if (hit) face.position.z = Math.min(face.position.z, hit.point.z - 0.02);
      // the tail skin of these two slopes across the opening: set the disc by eye, just inside the shell's lip
      if (def.id === 'mig15') face.position.z = -3.225;
      if (def.id === 'mig17') face.position.z = -3.78;
      near.add(face);
    }
  }
  oldJetShell(def.shape.kind, near); if (ext.gear) gearLegs(def.shape.kind, ext.gear);
  root.userData.air = { ...root.userData.air, L: s.L, k, appearance: def.shape.kind };
  if (airframeDetailOn()) prepareAirframeDetail(root, nj.raw);
  if (def.id === 'f5e') finishF5e(root, near, far, can);
  if (def.id === 'f20') finishF20(near, far, can, AMAT.hud());
  const surfaces: AirModel['surfaces'] = { rud: [] };
  root.traverse((o) => {
    const r = o.userData.role as string | undefined; if (!r?.startsWith('cs:')) return;
    const [, kk, sd] = r.split(':');
    if (kk === 'ail' || kk === 'elevon') { if (+sd < 0 && !surfaces.ailL) surfaces.ailL = o; if (+sd > 0 && !surfaces.ailR) surfaces.ailR = o; }
    if (kk === 'stab' || (kk === 'canard' && !s.stab)) { if (+sd < 0 && !surfaces.stabL) surfaces.stabL = o; if (+sd > 0 && !surfaces.stabR) surfaces.stabR = o; }
    if (kk === 'rud' || kk === 'fin') surfaces.rud!.push(o);
  });
  return { root, flames, gear: ext.gear ?? new THREE.Group(), canopy: can, cockpit, surfaces };
}

/** Small strike drone (flying wing) with a pusher propeller. */
export function buildDrone(): THREE.Group {
  const g = new THREE.Group();
  const p = new Part(0.3);
  const c = MAT.camo('grey').clone(); c.userData.skinSlot=true; c.userData.originalAirPaint=true;
  const pl: Planform = { rootX: 0, tipX: 2.6, rootLE: 1.8, tipLE: -0.6, rootC: 2.4, tipC: 0.6, rootY: 0, tipY: 0.1, tc: 0.1 };
  p.add(c, wingPatch(pl, 0, 1, 0, 1, false, 4, 8), 0xffffff);
  p.add(c, wingPatch(pl, 0, 1, 0, 1, true, 4, 8), 0xffffff);
  p.add(c, loftBody(st([[0, .05, .05, .05], [.15, .3, .3, .25], [.5, .38, .35, .3], [.85, .25, .25, .2], [1, .12, .12, .12]]), 3, 1.6, 14, 12), 0xffffff);
  p.add(MAT.lens(), new THREE.SphereGeometry(0.16, 10, 8).translate(0, -0.25, 1.1));
  for (const sd of [1, -1]) p.add(c, new THREE.BoxGeometry(0.04, 0.6, 0.6).rotateZ(sd * 0.5).translate(sd * 0.9, 0.25, -0.8), 0xffffff);
  p.build(g);
  const prop = new THREE.Mesh(box(1.4, 0.08, 0.05), MAT.dark()); prop.name = 'prop'; prop.position.set(0, 0, -1.6);
  g.add(prop);
  return g;
}
