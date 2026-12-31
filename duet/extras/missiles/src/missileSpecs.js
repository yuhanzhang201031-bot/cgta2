// Steel Horizon — per-missile exterior specs (visual only).
// Units: metres. s = distance back from the nose tip. Real overall length L and
// body diameter d come from public reference figures (rounded); where a figure is
// not published the value is an estimate and the entry carries approx:true.
// Nothing here touches guidance, seeker, range or damage: the game keeps using its
// own role stats (Qp / Cr in the bundle). These ids are the game's missile ids.
//
// Surface: { s, root, tip, span, sweep, n=4, roll=45 (deg, 45 = X layout,
//            0 = + layout), t=thickness/chord, hinge=fraction of chord where a
//            control-surface gap is drawn (0 = none), grid=true for lattice fins,
//            fold=true if folded/retracted when carried on a pylon }
// span is the exposed semi-span measured from the body surface outward.

const GREY = 0xc9cbc6, LGREY = 0xd8dad5, WHITE = 0xeceee9, RUS = 0xcfd3cc, OLIVE = 0x5d6450,
  DOLIVE = 0x4c5241, CHN = 0xe3e4df, GGREEN = 0xb7bdb0, DARKG = 0x5b5f60, SAND = 0xc8bf9e;
const YEL = 0xe0aa22, BRN = 0x7b5432, BLU = 0x3f6fae, RED = 0xb0302a;
const nato = (wh, mo, w = .028) => [{ s: wh, w, c: YEL }, { s: mo, w, c: BRN }];

const fin = (s, root, tip, span, sweep, o = {}) => ({ s, root, tip, span, sweep, n: 4, roll: 45, t: .05, hinge: 0, ...o });

export const MISSILES = {
  // ---------------- short-range AAMs ----------------
  aim9x: { name: 'AIM-9X', L: 3.02, d: .127, nose: 'irdome', paint: GREY, bands: nato(.56, 1.3),
    surfaces: [fin(.62, .24, .12, .05, .12, { t: .04 }), fin(2.64, .3, .11, .16, .19, { hinge: .3 })],
    jetVanes: true, raceway: true, seams: [.3, .58, .95, 1.22, 2.5], stencil: 'AIM-9X BLK II', motor: 'reduced' },
  aim9m: { name: 'AIM-9M', L: 2.85, d: .127, nose: 'irdome', paint: GREY, bands: nato(.6, 1.2),
    surfaces: [fin(.32, .3, .03, .16, .27, { hinge: .0, t: .04 }), fin(2.3, .48, .14, .25, .34, { rolleron: true })],
    raceway: true, seams: [.3, .62, .9, 1.15], stencil: 'AIM-9M-8', motor: 'heavy' },
  irist: { name: 'IRIS-T', L: 2.936, d: .127, nose: 'irdome', paint: LGREY, bands: nato(.55, 1.15),
    surfaces: [fin(.95, 1.0, .9, .024, .06, { t: .03 }), fin(2.58, .3, .13, .16, .17, { hinge: .3 })],
    jetVanes: true, seams: [.32, .56, .92, 1.12], stencil: 'IRIS-T', motor: 'reduced' },
  r73: { name: 'R-73', L: 2.9, d: .17, nose: 'irdome', paint: RUS, bands: [],
    surfaces: [fin(.2, .07, .03, .055, .04, { t: .06 }), fin(.33, .21, .05, .17, .15, { hinge: .0 }), fin(2.36, .42, .2, .17, .25, { hinge: .32 })],
    jetVanes: true, seams: [.28, .55, .9, 1.4, 2.25], stencil: 'R-73E 0217', stencilColor: RED, motor: 'heavy' },
  r74: { name: 'R-74M2', L: 2.9, d: .17, nose: 'irdome', paint: RUS, bands: [],
    surfaces: [fin(.2, .07, .03, .05, .04, { t: .06 }), fin(.33, .19, .05, .14, .14), fin(2.4, .38, .2, .13, .2, { hinge: .32, fold: true })],
    jetVanes: true, seams: [.28, .55, .9, 1.4, 2.25], stencil: 'R-74M2', stencilColor: RED, motor: 'reduced' },
  pl10: { name: 'PL-10', L: 3.0, d: .16, nose: 'irdome', paint: CHN, bands: [{ s: .6, w: .03, c: RED }],
    surfaces: [fin(.72, 1.6, 1.45, .03, .08, { t: .03 }), fin(2.58, .34, .13, .13, .22, { hinge: .3 })],
    jetVanes: true, seams: [.3, .6, .95, 2.45], stencil: 'PL-10E', stencilColor: RED, motor: 'reduced' },
  micair: { name: 'MICA IR', L: 3.1, d: .16, nose: 'irdome', paint: LGREY, bands: nato(.58, 1.3),
    surfaces: [fin(.85, 1.65, 1.5, .055, .08, { t: .03 }), fin(2.72, .3, .12, .2, .17, { hinge: .3 })],
    jetVanes: true, seams: [.32, .6, .95, 2.6], stencil: 'MICA IR', motor: 'reduced' },
  magic: { name: 'Magic II', L: 2.75, d: .157, nose: 'irdome', paint: GREY, bands: nato(.6, 1.15),
    surfaces: [fin(.22, .09, .04, .07, .05, { t: .06, roll: 0 }), fin(.34, .22, .05, .16, .17, { roll: 45 }), fin(2.26, .4, .2, .25, .24, { t: .05 })],
    seams: [.3, .6, 1.0], stencil: 'MAGIC 2', motor: 'heavy' },
  // ---------------- medium / long-range AAMs ----------------
  aim120: { name: 'AIM-120D', L: 3.65, d: .178, nose: 'radome', noseCal: 3.4, paint: GREY, radome: 0xbfc1bc, bands: nato(.95, 1.95),
    surfaces: [fin(1.5, .46, .06, .176, .4, { t: .035 }), fin(3.22, .37, .12, .135, .22, { hinge: .28 })],
    raceway: true, seams: [.6, .95, 1.4, 2.05, 3.1], stencil: 'AIM-120D GUIDED MISSILE', motor: 'reduced' },
  meteor: { name: 'Meteor', L: 3.65, d: .178, nose: 'radome', noseCal: 3.2, paint: LGREY, radome: 0xc4c6c0, bands: nato(.92, 2.9),
    surfaces: [fin(3.27, .3, .12, .13, .17, { hinge: .3 })], intake: { kind: 'side2', s: 1.9, len: 1.25 },
    seams: [.57, .92, 1.6, 3.1], stencil: 'METEOR BVRAAM', motor: 'ramjet' },
  r77: { name: 'R-77-1', L: 3.71, d: .2, nose: 'radome', noseCal: 3.0, paint: RUS, radome: 0xc6cac2, bands: [],
    surfaces: [fin(1.6, .5, .32, .08, .14, { t: .04 }), fin(3.45, .1, .1, .25, 0, { grid: true, width: .2, fold: false, roll: 45 })],
    seams: [.6, 1.05, 1.5, 3.3], stencil: 'RVV-SD 170-1', stencilColor: RED, motor: 'heavy' },
  r77m: { name: 'R-77M', L: 3.8, d: .2, nose: 'radome', noseCal: 3.1, paint: RUS, radome: 0xc6cac2, bands: [], approx: true,
    surfaces: [fin(1.65, .5, .32, .07, .14, { t: .04 }), fin(3.48, .3, .14, .15, .17, { hinge: .3, fold: true })],
    seams: [.62, 1.1, 1.6, 3.35], stencil: 'R-77M', stencilColor: RED, motor: 'reduced' },
  pl15: { name: 'PL-15', L: 4.0, d: .203, nose: 'radome', noseCal: 3.3, paint: CHN, radome: 0xd2d3cd, bands: [{ s: 1.0, w: .03, c: RED }],
    surfaces: [fin(1.75, .72, .52, .05, .1, { t: .035 }), fin(3.62, .32, .14, .12, .17, { hinge: .3, fold: true })],
    seams: [.67, 1.0, 1.55, 2.6, 3.5], stencil: 'PL-15E', stencilColor: RED, motor: 'reduced' },
  micaem: { name: 'MICA EM', L: 3.1, d: .16, nose: 'radome', noseCal: 3.0, paint: LGREY, radome: 0xc2c4be, bands: nato(.58, 1.3),
    surfaces: [fin(.85, 1.65, 1.5, .055, .08, { t: .03 }), fin(2.72, .3, .12, .2, .17, { hinge: .3 })],
    jetVanes: true, seams: [.48, .6, .95, 2.6], stencil: 'MICA EM', motor: 'reduced' },
  aim7: { name: 'AIM-7M', L: 3.66, d: .203, nose: 'radome', noseCal: 3.0, paint: WHITE, radome: 0xdcdcd5, bands: nato(1.0, 2.05, .035),
    surfaces: [fin(1.25, .56, .06, .4, .5, { hinge: 0, t: .04 }), fin(3.12, .46, .1, .3, .36)],
    raceway: true, seams: [.6, 1.0, 1.85, 3.05], stencil: 'AIM-7M SPARROW', motor: 'heavy' },
  aim54: { name: 'AIM-54C', L: 3.96, d: .38, nose: 'radome', noseCal: 2.4, paint: WHITE, radome: 0xe6e4da, bands: nato(1.25, 2.1, .04),
    surfaces: [fin(1.15, 1.8, 1.55, .11, .16, { t: .04 }), fin(3.36, .55, .25, .26, .3, { hinge: .28 })],
    raceway: true, seams: [.9, 1.25, 1.95, 3.25], stencil: 'AIM-54C PHOENIX', motor: 'heavy' },
  r37: { name: 'R-37M', L: 4.06, d: .38, nose: 'radome', noseCal: 2.6, paint: RUS, radome: 0xc8ccc4, bands: [],
    surfaces: [fin(1.2, 1.6, 1.4, .08, .12, { t: .04 }), fin(3.6, .4, .2, .17, .18, { hinge: .3, fold: true })],
    seams: [.95, 1.3, 2.0, 3.45], stencil: 'RVV-BD', stencilColor: RED, motor: 'heavy' },

  // ---------------- air-to-ground ----------------
  agm65: { name: 'AGM-65D', L: 2.49, d: .3, nose: 'tv', paint: OLIVE, bands: nato(.6, 1.45, .035),
    surfaces: [fin(.85, 1.2, .1, .21, 1.08, { t: .03 }), fin(2.17, .3, .2, .2, .1, { hinge: .0 })],
    raceway: true, seams: [.4, .8, 1.3, 2.05], stencil: 'AGM-65D MAVERICK', stencilColor: 0xe8e4c8, motor: 'heavy' },
  agm154: { name: 'AGM-154 JSOW', L: 4.1, d: .33, body: 'box', boxH: .9, nose: 'facet', paint: GREY, bands: [{ s: .9, w: .04, c: YEL }],
    surfaces: [fin(1.5, .36, .3, 1.2, .1, { n: 2, roll: 0, t: .03, top: true, fold: true }), fin(3.75, .25, .14, .14, .1, { n: 6, roll: 0 })],
    seams: [.6, 1.4, 2.5, 3.6], stencil: 'AGM-154C', motor: 'none' },
  aasm: { name: 'AASM Hammer', L: 3.1, d: .27, nose: 'tv', paint: GREY, bands: nato(.7, 2.3),
    surfaces: [fin(.42, .16, .06, .11, .08), fin(1.1, 1.0, .85, .12, .1, { t: .03 }), fin(2.78, .28, .2, .19, .06, { hinge: .3 })],
    seams: [.35, .8, 2.2], stencil: 'AASM SBU-38', motor: 'heavy' },
  as30l: { name: 'AS-30L', L: 3.65, d: .34, nose: 'laser', paint: GGREEN, bands: nato(1.1, 2.0, .04),
    surfaces: [fin(1.5, .72, .32, .33, .34, { t: .04 }), fin(3.25, .24, .15, .14, .08)],
    seams: [.5, 1.1, 2.6], stencil: 'AS-30L', motor: 'heavy' },
  kd88: { name: 'KD-88', L: 4.8, d: .38, nose: 'tv', paint: CHN, bands: [], approx: true,
    surfaces: [fin(1.95, .56, .3, .45, .25, { t: .04, fold: true }), fin(4.3, .36, .2, .25, .16, { hinge: .3 })], intake: { kind: 'ventral', s: 3.3, len: .9 },
    seams: [.6, 1.5, 2.9, 4.2], stencil: 'KD-88', stencilColor: RED, motor: 'turbojet' },
  kh29t: { name: 'Kh-29T', L: 3.875, d: .38, nose: 'tv', paint: GGREEN, bands: [],
    surfaces: [fin(.55, .42, .1, .19, .3, { hinge: .3 }), fin(3.15, .62, .3, .36, .3, { hinge: .3 })],
    seams: [.45, .95, 1.6, 3.0], stencil: 'KH-29T', stencilColor: RED, motor: 'heavy' },
  kh31p: { name: 'Kh-31P', L: 4.7, d: .36, nose: 'radome', noseCal: 2.8, paint: RUS, radome: 0xbdc2b9, bands: [],
    surfaces: [fin(2.05, .5, .2, .28, .27), fin(4.27, .4, .15, .22, .2, { hinge: .3 })], intake: { kind: 'side4', s: 2.65, len: 1.3 },
    seams: [1.0, 1.9, 4.1], stencil: 'KH-31P', stencilColor: RED, motor: 'ramjet' },
  kh31a: { name: 'Kh-31A', L: 4.7, d: .36, nose: 'radome', noseCal: 2.8, paint: RUS, radome: 0xbdc2b9, bands: [],
    surfaces: [fin(2.05, .5, .2, .28, .27), fin(4.27, .4, .15, .22, .2, { hinge: .3 })], intake: { kind: 'side4', s: 2.65, len: 1.3 },
    seams: [1.0, 1.9, 4.1], stencil: 'KH-31A', stencilColor: RED, motor: 'ramjet' },
  kh59: { name: 'Kh-59MK2', L: 5.7, d: .5, body: 'box', boxH: .82, nose: 'facet', paint: RUS, bands: [], approx: true,
    surfaces: [fin(2.4, .5, .36, 1.0, .12, { n: 2, roll: 0, t: .04, fold: true }), fin(5.1, .4, .22, .3, .2, { hinge: .3 })], intake: { kind: 'pod', s: 4.0, len: 1.4 },
    seams: [.9, 2.2, 3.8, 5.0], stencil: 'KH-59MK2', stencilColor: RED, motor: 'turbojet' },

  // ---------------- anti-ship ----------------
  agm84: { name: 'AGM-84 Harpoon', L: 3.84, d: .343, nose: 'blunt', paint: GREY, bands: nato(1.05, 2.6, .04),
    surfaces: [fin(1.95, .55, .2, .29, .3, { t: .04 }), fin(3.47, .36, .15, .25, .2, { hinge: .3, roll: 0 })], intake: { kind: 'ventral', s: 2.35, len: .95 },
    seams: [.55, 1.05, 1.9, 3.2], stencil: 'AGM-84D HARPOON', motor: 'turbojet' },
  rgm84: { name: 'RGM-84 Harpoon', L: 4.63, d: .343, nose: 'blunt', paint: GREY, bands: nato(1.05, 2.6, .04),
    surfaces: [fin(1.95, .55, .2, .29, .3, { t: .04 }), fin(3.47, .36, .15, .25, .2, { hinge: .3, roll: 0 })], intake: { kind: 'ventral', s: 2.35, len: .95 },
    booster: { len: .79, d: .343, fins: fin(0, .3, .22, .3, .08, { roll: 0 }) },
    seams: [.55, 1.05, 1.9, 3.2], stencil: 'RGM-84 HARPOON', motor: 'turbojet' },
  exocet: { name: 'AM39 Exocet', L: 4.69, d: .348, nose: 'blunt', paint: LGREY, bands: nato(1.2, 2.4, .04),
    surfaces: [fin(2.55, .82, .25, .38, .5, { t: .04 }), fin(4.2, .4, .15, .3, .25, { hinge: .3, roll: 0 })],
    seams: [.6, 1.2, 2.3, 4.05], stencil: 'AM39 EXOCET', motor: 'heavy' },
  mm40: { name: 'MM40 Exocet', L: 5.8, d: .348, nose: 'blunt', paint: LGREY, bands: nato(1.2, 2.4, .04),
    surfaces: [fin(2.55, .82, .25, .38, .5, { t: .04 }), fin(4.2, .4, .15, .3, .25, { hinge: .3, roll: 0 })],
    booster: { len: 1.1, d: .348, fins: fin(0, .35, .25, .3, .1, { roll: 0 }) },
    seams: [.6, 1.2, 2.3, 4.05], stencil: 'MM40 BLK3', motor: 'heavy' },
  kh35: { name: 'Kh-35U', L: 3.85, d: .42, nose: 'ogive', noseCal: 1.6, paint: RUS, bands: [],
    surfaces: [fin(1.9, .6, .3, .45, .25, { t: .04, fold: true }), fin(3.42, .36, .2, .3, .16, { hinge: .3 })], intake: { kind: 'ventral', s: 2.4, len: .95 },
    seams: [.6, 1.25, 2.2, 3.3], stencil: 'KH-35U', stencilColor: RED, motor: 'turbojet' },
  yj83k: { name: 'YJ-83K', L: 5.3, d: .36, nose: 'ogive', noseCal: 2.0, paint: CHN, bands: [], approx: true,
    surfaces: [fin(2.6, .62, .3, .42, .28, { t: .04 }), fin(4.8, .4, .2, .3, .2, { hinge: .3 })], intake: { kind: 'ventral', s: 3.3, len: 1.0 },
    seams: [.7, 1.6, 3.0, 4.6], stencil: 'YJ-83K', stencilColor: RED, motor: 'turbojet' },
  ssm1b: { name: 'Type 90 SSM-1B', L: 5.08, d: .35, nose: 'ogive', noseCal: 1.8, paint: LGREY, bands: nato(1.2, 2.6, .04),
    surfaces: [fin(2.2, .6, .26, .42, .3, { t: .04 }), fin(3.75, .38, .16, .28, .2, { hinge: .3 })], intake: { kind: 'ventral', s: 2.6, len: .9 },
    booster: { len: .9, d: .35, fins: fin(0, .32, .22, .3, .1) },
    seams: [.6, 1.2, 2.1, 3.6], stencil: 'SSM-1B', motor: 'turbojet' },
  rbs15: { name: 'RBS 15F', L: 4.35, d: .5, nose: 'ogive', noseCal: 1.5, paint: GREY, bands: nato(1.2, 2.4, .045),
    surfaces: [fin(2.05, .8, .35, .45, .38, { t: .04, fold: true }), fin(3.85, .42, .2, .3, .2, { hinge: .3 })], intake: { kind: 'side2', s: 2.6, len: .9 },
    seams: [.8, 1.6, 2.5, 3.7], stencil: 'RBS 15F', motor: 'turbojet' },
  lrasm: { name: 'AGM-158C LRASM', L: 4.27, d: .55, body: 'box', boxH: .8, nose: 'facet', paint: DARKG, bands: [{ s: 1.1, w: .04, c: YEL }],
    surfaces: [fin(1.7, .5, .32, 1.15, .18, { n: 2, roll: 0, t: .035, top: true, fold: true }), fin(3.85, .4, .2, .38, .25, { n: 1, roll: 90, fold: true })], intake: { kind: 'ventralFlush', s: 2.7, len: .8 },
    seams: [.9, 1.9, 3.0, 3.8], stencil: 'AGM-158C', stencilColor: 0x9ea2a0, motor: 'turbojet' },
  yj12: { name: 'YJ-12', L: 6.3, d: .5, nose: 'radome', noseCal: 2.6, paint: CHN, radome: 0xd0d1ca, bands: [], approx: true,
    surfaces: [fin(2.7, .65, .26, .36, .34), fin(5.75, .5, .2, .3, .24, { hinge: .3 })], intake: { kind: 'side4', s: 3.4, len: 1.8 },
    seams: [1.3, 2.5, 5.6], stencil: 'YJ-12', stencilColor: RED, motor: 'ramjet' },
  yj18: { name: 'YJ-18A', L: 8.1, d: .53, nose: 'ogive', noseCal: 2.2, paint: CHN, bands: [], approx: true,
    surfaces: [fin(3.4, .7, .4, .55, .25, { t: .04, fold: true }), fin(6.6, .45, .22, .32, .18, { hinge: .3 })], intake: { kind: 'ventral', s: 4.6, len: 1.1 },
    booster: { len: 1.3, d: .53, fins: fin(0, .4, .28, .38, .12) },
    seams: [1.2, 2.6, 4.2, 6.4], stencil: 'YJ-18A', stencilColor: RED, motor: 'turbojet' },
  p700: { name: 'P-700 Granit', L: 10, d: .85, nose: 'annular', paint: RUS, bands: [],
    surfaces: [fin(5.2, 1.1, .6, .85, .5, { t: .04, fold: true }), fin(8.7, .85, .4, .55, .35, { hinge: .3 })],
    booster: { len: 1.4, d: .85, ring: true },
    seams: [1.5, 3.2, 5.0, 8.5], stencil: 'P-700', stencilColor: RED, motor: 'turbojet' },
  // ---------------- surface-to-air ----------------
  sm2: { name: 'SM-2 MR', L: 4.72, d: .343, nose: 'radome', noseCal: 3.0, paint: WHITE, radome: 0xdedfd8, bands: nato(1.2, 2.3, .04),
    surfaces: [fin(1.55, 1.95, 1.75, .09, .12, { t: .03 }), fin(4.25, .45, .12, .37, .3, { hinge: .25 })],
    raceway: true, seams: [1.0, 1.3, 2.2, 4.1], stencil: 'RIM-66M SM-2', motor: 'heavy' },
  sm2j: { name: 'SM-2 MR', L: 4.72, d: .343, nose: 'radome', noseCal: 3.0, paint: WHITE, radome: 0xdedfd8, bands: nato(1.2, 2.3, .04),
    surfaces: [fin(1.55, 1.95, 1.75, .09, .12, { t: .03 }), fin(4.25, .45, .12, .37, .3, { hinge: .25 })],
    raceway: true, seams: [1.0, 1.3, 2.2, 4.1], stencil: 'RIM-66M SM-2', motor: 'heavy' },
  aster15: { name: 'Aster 15', L: 4.2, d: .18, nose: 'radome', noseCal: 3.2, paint: WHITE, radome: 0xdcdcd4, bands: nato(.8, 1.7),
    surfaces: [fin(.95, 1.25, 1.1, .05, .1, { t: .03 }), fin(2.38, .2, .1, .13, .1, { hinge: .3 })],
    booster: { len: 1.6, d: .32, fins: fin(0, .4, .25, .2, .15) },
    seams: [.6, .8, 1.6, 2.3], stencil: 'ASTER 15', motor: 'reduced' },
  aster30: { name: 'Aster 30', L: 4.9, d: .18, nose: 'radome', noseCal: 3.2, paint: WHITE, radome: 0xdcdcd4, bands: nato(.8, 1.7),
    surfaces: [fin(.95, 1.25, 1.1, .05, .1, { t: .03 }), fin(2.38, .2, .1, .13, .1, { hinge: .3 })],
    booster: { len: 2.3, d: .36, fins: fin(0, .45, .28, .25, .15) },
    seams: [.6, .8, 1.6, 2.3], stencil: 'ASTER 30', motor: 'reduced' },
  hhq9: { name: 'HHQ-9B', L: 6.8, d: .47, nose: 'radome', noseCal: 2.8, paint: CHN, radome: 0xd6d6cf, bands: [], approx: true,
    surfaces: [fin(1.6, .3, .1, .1, .2, { t: .04 }), fin(6.0, .62, .3, .36, .3, { hinge: .3 })],
    seams: [1.3, 2.0, 3.5, 5.8], stencil: 'HHQ-9B', stencilColor: RED, motor: 'heavy' },
  s300f: { name: 'S-300F (5V55RM)', L: 7.25, d: .514, nose: 'radome', noseCal: 2.6, paint: RUS, radome: 0xc8ccc4, bands: [],
    surfaces: [fin(6.45, .75, .35, .4, .3, { hinge: .3, roll: 45 })],
    seams: [1.35, 2.2, 3.7, 6.3], stencil: '5V55RM', stencilColor: RED, motor: 'heavy' },
  essm: { name: 'ESSM', L: 3.66, d: .254, dFwd: .203, nose: 'radome', noseCal: 3.4, paint: WHITE, radome: 0xdcdcd4, bands: nato(.95, 1.8, .03),
    surfaces: [fin(3.3, .32, .15, .2, .16, { hinge: .3 })],
    raceway: true, seams: [.7, 1.0, 1.4, 3.2], stencil: 'RIM-162 ESSM', motor: 'reduced' },
  ram: { name: 'RIM-116 RAM', L: 2.79, d: .127, nose: 'irdome', paint: WHITE, bands: nato(.55, 1.15),
    surfaces: [fin(.42, .12, .05, .07, .06, { n: 2, roll: 0 }), fin(2.62, .15, .1, .1, .04, { roll: 0 })],
    rfHorns: true, seams: [.3, .55, 1.1], stencil: 'RIM-116B', motor: 'heavy' },
  // ---------------- ATGMs ----------------
  kornet: { name: '9M133 Kornet', L: 1.2, d: .152, nose: 'round', paint: OLIVE, bands: [],
    surfaces: [fin(.22, .08, .04, .06, .03, { n: 2, roll: 0 }), fin(1.02, .12, .12, .17, 0, { t: .02, roll: 45 })],
    seams: [.25, .55, .95], stencil: '9M133', stencilColor: 0xe8e4c8, motor: 'heavy' },
  tow2: { name: 'BGM-71 TOW-2A', L: 1.17, d: .152, nose: 'probe', probe: .38, paint: DOLIVE, bands: [{ s: .25, w: .02, c: YEL }],
    surfaces: [fin(.45, .12, .1, .23, .02, { t: .02, roll: 45 }), fin(1.02, .08, .06, .08, .02, { roll: 0 })],
    seams: [.2, .4, .75], stencil: 'BGM-71F', stencilColor: 0xe8e4c8, motor: 'heavy' },
  spike: { name: 'Spike-LR2', L: 1.67, d: .17, nose: 'irdome', paint: SAND, bands: [],
    surfaces: [fin(.7, .17, .13, .14, .04, { t: .03 }), fin(1.5, .1, .07, .1, .03, { hinge: .3 })],
    seams: [.25, .65, 1.3], stencil: 'SPIKE LR2', stencilColor: 0x6a5a3a, motor: 'reduced' },
  // ---------------- guided bombs (no motor, no smoke) ----------------
  gbu12: { name: 'GBU-12', L: 3.27, d: .273, nose: 'laserkit', bomb: true, paint: OLIVE, bands: [{ s: .9, w: .05, c: YEL }],
    surfaces: [fin(.26, .28, .05, .15, .22), fin(2.78, .42, .42, .5, .05, { t: .02, fold: true })],
    seams: [.75, 2.65], stencil: 'GBU-12 PAVEWAY II', stencilColor: 0xe8e4c8, motor: 'none' },
  gbu49: { name: 'GBU-49', L: 3.27, d: .273, nose: 'laserkit', bomb: true, paint: GREY, bands: [{ s: .9, w: .05, c: YEL }],
    surfaces: [fin(.26, .28, .05, .15, .22), fin(2.78, .42, .42, .5, .05, { t: .02, fold: true })],
    seams: [.75, 2.65], stencil: 'GBU-49 EP II', motor: 'none' },
  pavewayiv: { name: 'Paveway IV', L: 3.1, d: .273, nose: 'laserkit', bomb: true, paint: GREY, bands: [{ s: .9, w: .05, c: YEL }],
    surfaces: [fin(.26, .25, .05, .14, .2), fin(2.7, .36, .26, .22, .08, { hinge: .3 })],
    seams: [.75, 2.55], stencil: 'PAVEWAY IV', motor: 'none' },
  gbu31: { name: 'GBU-31 JDAM', L: 3.88, d: .46, nose: 'bomb', bomb: true, paint: OLIVE, bands: [{ s: .45, w: .06, c: YEL }],
    surfaces: [fin(1.25, .95, .85, .05, .05, { t: .03 }), fin(3.3, .48, .3, .36, .2, { hinge: .3 })],
    seams: [1.15, 2.95], stencil: 'GBU-31(V)1/B', stencilColor: 0xe8e4c8, motor: 'none' },
  gbu32: { name: 'GBU-32 JDAM', L: 3.03, d: .36, nose: 'bomb', bomb: true, paint: OLIVE, bands: [{ s: .35, w: .05, c: YEL }],
    surfaces: [fin(.95, .75, .65, .045, .05, { t: .03 }), fin(2.55, .4, .25, .29, .17, { hinge: .3 })],
    seams: [.9, 2.25], stencil: 'GBU-32(V)2/B', stencilColor: 0xe8e4c8, motor: 'none' },
  gbu39: { name: 'GBU-39 SDB', L: 1.8, d: .19, body: 'box', boxH: .95, nose: 'facet', bomb: true, paint: GREY, bands: [{ s: .4, w: .03, c: YEL }],
    surfaces: [fin(.62, .3, .2, .7, .45, { n: 2, roll: 0, t: .03, top: true, fold: true }), fin(1.62, .14, .08, .09, .06, { roll: 45 })],
    seams: [.5, 1.5], stencil: 'GBU-39/B', motor: 'none' },
  kab500: { name: 'KAB-500Kr', L: 3.05, d: .35, nose: 'tv', bomb: true, paint: GGREEN, bands: [],
    surfaces: [fin(.48, .3, .1, .16, .2, { hinge: .3 }), fin(2.5, .52, .32, .3, .2)],
    seams: [.4, 2.3], stencil: 'KAB-500KR', stencilColor: RED, motor: 'none' },
  ls6: { name: 'LS-6', L: 3.8, d: .42, nose: 'bomb', bomb: true, paint: CHN, bands: [{ s: .5, w: .05, c: YEL }], approx: true,
    surfaces: [fin(1.4, .4, .26, 1.0, .5, { n: 2, roll: 0, t: .03, top: true, fold: true }), fin(3.3, .45, .28, .3, .2, { hinge: .3 })],
    seams: [1.2, 3.0], stencil: 'LS-6', stencilColor: RED, motor: 'none' },
  bgl: { name: 'BGL-1000', L: 4.36, d: .4, nose: 'laserkit', bomb: true, paint: GREY, bands: [{ s: 1.0, w: .05, c: YEL }],
    surfaces: [fin(.3, .38, .08, .2, .28), fin(3.75, .5, .4, .45, .1, { t: .025 })],
    seams: [.85, 3.55], stencil: 'BGL-1000', motor: 'none' },
};

// Smoke / exhaust behaviour per motor type (visual only).
//  density: opacity of fresh smoke; width: fresh trail width in body diameters;
//  grow: how fast the trail spreads (m per sqrt(s)); gain: plume brightness (default 1); life: seconds the trail lingers at
//  high quality; tint: smoke colour; plume: flame colours; diamonds: shock-diamond strength.
export const MOTORS = {
  heavy:    { density: .9,  width: 3.2, grow: 2.2, life: 40, tint: [.93, .93, .92], plume: [0xfff6d8, 0xffb04a], plumeLen: 9,  diamonds: .25, glow: 1.0 },
  reduced:  { density: .42, width: 2.3, grow: 1.6, life: 26, tint: [.82, .83, .84], plume: [0xfffaf0, 0xffc070], plumeLen: 7,  diamonds: .65, glow: .8 },
  ramjet:   { density: .12, width: 1.2, grow: 1.0, life: 14, tint: [.74, .75, .77], plume: [0xdfe8ff, 0x8fb0ff], plumeLen: 3,  diamonds: .8,  glow: .45, gain: .55, boost: 'reduced' },
  turbojet: { density: .07, width: 1.0, grow: .8,  life: 10, tint: [.6, .6, .6],    plume: [0xffe2b0, 0xff9040], plumeLen: .8, diamonds: 0,  glow: .12, gain: .22, boost: 'heavy' },
  none:     { density: 0,   width: 0,   grow: 0,   life: 0,  tint: [0, 0, 0],       plume: null, plumeLen: 0, diamonds: 0, glow: 0 },
};

// The game's role names (Qp in the bundle) for ids this table does not know.
export const ROLE_FALLBACK = {
  srAAM: 'aim9m', mrAAM: 'aim120', lrAAM: 'aim54', lightAShM: 'agm84', heavyAShM: 'lrasm', fastAShM: 'kh31a',
  pgm: 'agm65', sam: 'sm2', glideBomb: 'gbu12', pointDef: 'ram', atgm: 'kornet',
};

export function missileSpec(idOrSpec) {
  if (typeof idOrSpec === 'string') return MISSILES[idOrSpec] ? { id: idOrSpec, ...MISSILES[idOrSpec] } : null;
  const g = idOrSpec || {};
  if (g.id && MISSILES[g.id]) return { id: g.id, ...MISSILES[g.id] };
  const fb = ROLE_FALLBACK[g.role] ?? (g.guidance === 'ir' ? 'aim9m' : g.guidance === 'radar' ? 'aim120' : g.guidance === 'gbu' ? 'gbu12' : 'agm65');
  return { id: fb, ...MISSILES[fb], fallbackFor: g.id };
}
