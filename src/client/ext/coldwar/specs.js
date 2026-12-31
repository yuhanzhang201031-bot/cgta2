// 钢铁前线 · 冷战美苏机型 + 苏-47 外形数据（30 架）
// Steel Horizon — exterior data for 30 Cold War US/Soviet jets plus the Su-47 and MiG 1.44 prototypes.
//
// Same schema as ext/newjets/specs.js and built by the same builder (ext/newjets/buildJet.js):
// distances along the aircraft (le0, le1, zf, zf0, zf1, pz) are metres from the nose; x is lateral, y vertical
// relative to the fuselage axis. Body stations: [f (fraction of L), half-width, top, bottom, exponent, y, bottom exp].
// `real` = published overall length (as usually quoted, often with the nose probe), span and height, used by the
// preview check. Swing wings: x1/le1 describe the outer panel at minimum sweep relative to its pivot (px, pz).
// The ids match the instrument panels already prepared in galleryCabinColdWar.ts (instruments thread).
// Shapes follow public overall dimensions and general-arrangement drawings at game-art level. All geometry is
// original (written from published dimensions); liveries are original game paint schemes.
import { ki } from '../newjets/buildJet.js';
import { SPECS as NEW_JETS } from '../newjets/specs.js';
import { withKit } from './kit.js';
import { withShape } from './shape.js';

// ---------------------------------------------------------------- shared bits
const METAL = { top: 0xb9bdc0, belly: 0xc4c8ca, glass: 0x22384a };                       // natural metal / silver
const SOV_GREY = { top: 0x9aa3a6, belly: 0xb9c3c8, glass: 0x22384a };
const SOV_CAMO = { top: 0x7c8a6a, camo: [0xa9a089, 0x5f6b52], belly: 0xa9bfcc, glass: 0x23383f };
const SEA = { top: 0x6b6a4a, camo: [0x3f4a33, 0x8a7a58], belly: 0xc8c6b6, glass: 0x24384a };   // Vietnam-era three-tone
const NAVY = { top: 0xa9adae, belly: 0xe6e6e1, glass: 0x24384a };                         // gull grey over white
const ADC = { top: 0xbfc5c7, belly: 0xc9cfd1, glass: 0x24384a, radome: 0x30333a, radomeTo: .08 };
const pitot = (len = .9, y = 0, x = 0) => ({ kind: 'cyl', from: [x, y, .35], to: [x, y, -len], r: .03, r2: .012, mat: 'metal', probe: true });
// boundary-layer fences on the upper surface of the main wing at span fractions `fences` (aligned with the chord)
function withFences(s) {
  const w = s.wings?.[0]; if (!s.fences || !w || w.swing) return s;
  const ex = s.fences.map(f => {
    const x = w.x0 + (w.x1 - w.x0) * f, le = w.le0 + (w.le1 - w.le0) * f, c = w.c0 + (w.c1 - w.c0) * f;
    const y = (w.y0 ?? 0) + ((w.y1 ?? w.y0 ?? 0) - (w.y0 ?? 0)) * f, h = .14 + .1 * (1 - f);
    return { kind: 'box', at: [x, y + c * (w.tc ?? .05) * .5 + h / 2, le + c * .48], size: [.03, h, c * .9], mirror: true, mat: 'paint' };
  });
  return { ...s, extras: [...(s.extras || []), ...ex] };
}
const tank = (x, y, d, len, r) => ({ kind: 'lathe', at: [x, y, d], prof: [[0, .02], [len * .18, r * .85], [len * .4, r], [len * .75, r * .9], [len, .03]], mirror: true });
const spike = (x, y, d, prof) => ({ kind: 'lathe', at: [x, y, d], prof, mat: 'metal', color: 0x8e959a, mirror: x > .01 });
// a plain 'splitter' bullet inside an open nose intake (MiG-15/17, F-86, F-100)
const splitter = (r = .08) => ({ ahead: -.2, cone: [[0, r * .6], [.25, r], [.6, r]], mat: 'dark' });

// ---------------------------------------------------------------- Soviet types
const mig15 = { id: 'mig15', name: 'MiG-15bis Fagot', nameZh: '米格-15bis', L: 10.08, real: { L: 10.08, span: 10.08, h: 3.7 },
  insignia: 'rus', livery: METAL, noseIntake: splitter(.07),
  // jet pipe ends at ~80 % of the length; behind it only a thin fairing runs on under the overhanging rudder
  body: ki([[0, .42, .44, .4, 2], [.06, .52, .55, .5, 2], [.16, .6, .68, .58, 2], [.3, .64, .78, .62, 2.1], [.44, .65, .74, .62, 2.1],
    [.58, .6, .66, .58, 2], [.7, .5, .54, .48, 2], [.79, .4, .42, .38, 2], [.8, .37, .37, .37, 2], [.82, .14, .13, .1, 2, .42],
    [.86, .04, .05, .03, 2, .52], [1, .01, .01, .01, 2, .54]]),
  wings: [{ x0: .55, x1: 5.04, le0: 3.5, le1: 6.6, c0: 2.9, c1: 1.45, y0: -.2, y1: -.36, tc: .1, ail: [.6, .96, .74], flap: [.06, .56, .74], decalAt: .7 }],
  stab: { x0: .12, x1: 1.65, le0: 8.45, le1: 9.2, c0: 1.25, c1: .7, y0: 1.38, y1: 1.38, tc: .06, pivot: .35 },
  fins: [{ x: 0, y: .46, le0: 6.15, le1: 8.9, c0: 2.6, c1: 1.25, h: 1.96, cant: 0, tc: .07, rud: [.06, .98, .7], decalAt: .3, round: .22, roundBias: .55 }],
  noz: [{ x: 0, y: 0, zf: 8.1, r: .35, len: .3, kind: 'round' }],
  canopy: { zf0: 2.1, zf1: 4.15, w: .37, h: .5, bows: [.32], seats: 1, peak: .32, tail: .8 },
  gear: { ground: -1.28, nose: { zf: 1.3, r: .23 }, main: { x: 1.92, zf: 4.75, r: .33 } },
  fences: [.3, .62], extras: [{ kind: 'cyl', from: [4.75, -.33, 6.9], to: [4.75, -.33, 6.2], r: .025, r2: .01, mat: 'metal' }] };

const mig17 = { ...mig15, id: 'mig17', name: 'MiG-17F Fresco', nameZh: '米格-17F', L: 11.26, real: { L: 11.26, span: 9.63, h: 3.8 },
  livery: { ...METAL, top: 0xb2b6b4 }, noseIntake: splitter(.07),
  // deeper belly than the MiG-15 (top line kept, so the cockpit sill stays); jet pipe ends at ~82 %, then only a thin fairing under the rudder (side drawing)
  body: ki([[0, .43, .42, .42, 2], [.05, .52, .56, .64, 2], [.15, .6, .7, .7, 2], [.28, .65, .8, .7, 2.1], [.42, .66, .74, .7, 2.1],
    [.56, .61, .62, .64, 2], [.68, .54, .55, .56, 2], [.77, .45, .45, .42, 2], [.82, .4, .38, .35, 2], [.835, .14, .13, .1, 2, .42],
    [.87, .04, .05, .03, 2, .52], [1, .01, .01, .01, 2, .54]]),
  wings: [{ x0: .55, x1: 4.815, le0: 3.85, le1: 8.1, c0: 3.2, c1: 1.3, y0: -.2, y1: -.36, tc: .09, ail: [.6, .96, .74], flap: [.06, .56, .74], decalAt: .72 }],
  stab: { x0: .12, x1: 1.6, le0: 9.55, le1: 10.4, c0: 1.3, c1: .7, y0: 1.5, y1: 1.5, tc: .06, pivot: .35 },
  fins: [{ x: 0, y: .5, le0: 7.1, le1: 10.1, c0: 3.2, c1: 1.05, h: 2.02, cant: 0, tc: .07, rud: [.06, .98, .72], decalAt: .3, round: .2, roundBias: .55 }],
  noz: [{ x: 0, y: 0, zf: 9.05, r: .37, len: .3, kind: 'round' }],
  canopy: { zf0: 2.35, zf1: 4.4, w: .37, h: .5, bows: [.32], seats: 1, peak: .32, tail: .8 },
  gear: { ground: -1.28, nose: { zf: 2.0, r: .23 }, main: { x: 1.9, zf: 5.4, r: .33 } },
  fences: [.25, .5, .74], extras: [{ kind: 'cyl', from: [4.5, -.34, 8.1], to: [4.5, -.34, 7.4], r: .025, r2: .01, mat: 'metal' }] };

const mig19 = { id: 'mig19', name: 'MiG-19S Farmer', nameZh: '米格-19S', L: 12.54, real: { L: 12.54, span: 9.0, h: 3.89 },
  insignia: 'rus', livery: METAL, noseIntake: { ahead: -.15, cone: [[0, .05], [.3, .1], [.8, .1]], mat: 'dark' },
  body: ki([[0, .44, .5, .44, 2], [.06, .52, .6, .52, 2], [.16, .6, .7, .58, 2.1], [.3, .66, .78, .62, 2.3], [.45, .72, .72, .62, 2.6],
    [.6, .78, .64, .58, 2.8], [.75, .8, .56, .54, 2.8], [.9, .78, .5, .5, 2.6], [1, .74, .46, .46, 2.4]]),
  openTail: true,
  wings: [{ x0: .7, x1: 4.5, le0: 4.4, le1: 9.6, c0: 3.9, c1: 1.2, y0: -.22, y1: -.38, tc: .08, ail: [.62, .96, .74], flap: [.06, .58, .74], decalAt: .7 }],
  stab: { x0: .55, x1: 2.4, le0: 10.5, le1: 11.75, c0: 1.75, c1: .75, y0: -.05, y1: -.12, tc: .05, pivot: .4 },
  fins: [{ x: 0, y: .55, le0: 7.85, le1: 10.75, c0: 3.4, c1: 1.6, h: 1.85, cant: 0, tc: .06, rud: [.06, .9, .72] }],
  ventral: { x: 0, y: -.5, le0: 11.1, le1: 11.6, c0: 1.2, c1: .8, h: .38, cant: 0, tc: .05 },
  noz: [{ x: .37, y: -.03, zf: 12.3, r: .32, len: .4, kind: 'round' }],
  canopy: { zf0: 2.6, zf1: 4.6, w: .38, h: .5, bows: [.32], seats: 1, peak: .32, tail: .8 },
  gear: { ground: -1.24, nose: { zf: 2.2, r: .24 }, main: { x: 2.08, zf: 6.4, r: .33 } },
  fences: [.32], extras: [pitot(.6, .46)] };

const mig23 = { id: 'mig23', name: 'MiG-23ML Flogger-G', nameZh: '米格-23ML', L: 16.7, real: { L: 16.7, span: 13.97, h: 4.82 },
  insignia: 'rus', livery: SOV_CAMO,
  body: ki([[0, .02, .02, .02, 2, -.05], [.04, .22, .21, .21, 2, -.04], [.1, .37, .37, .36, 2], [.18, .5, .56, .46, 2.2], [.26, .62, .8, .56, 2.4],
    [.36, .7, .8, .6, 2.8], [.48, .78, .72, .62, 3], [.62, .76, .66, .62, 2.8], [.78, .66, .6, .58, 2.4], [.92, .58, .55, .55, 2.2], [1, .55, .52, .52, 2.1]]),
  intakes: [{ rows: [[.22, .82, -.02, .3, .48, .48, 3.4], [.3, .88, -.04, .34, .52, .52, 3.2], [.42, .82, -.06, .32, .5, .5, 2.8], [.52, .7, -.08, .26, .45, .45, 2.4]], rake: .25 }],
  lex: { x0: .7, x1: 2.3, le0: 5.6, le1: 7.6, c0: 4.6, c1: 2.6, y0: .3, y1: .3, tc: .05 },
  wings: [{ x0: 0, x1: 4.75, le0: 0, le1: 1.36, c0: 3.4, c1: 1.45, y0: .32, y1: .22, tc: .07, ail: [.55, .95, .72], flap: [.08, .85, .7],
    swing: { px: 2.24, pz: 8.7, min: 0, max: .98 }, decalAt: .7 }],
  stab: { x0: .7, x1: 3.3, le0: 13.3, le1: 14.8, c0: 2.6, c1: 1.0, y0: -.05, y1: -.15, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .6, le0: 10.0, le1: 15.3, c0: 5.6, c1: 1.1, h: 2.45, cant: 0, tc: .05, rud: [.08, .85, .72] }],
  ventral: { x: 0, y: -.55, le0: 13.4, le1: 14.2, c0: 1.9, c1: 1.2, h: .7, cant: 0, tc: .05 },
  noz: [{ x: 0, y: 0, zf: 16.3, r: .52, len: .6, kind: 'round' }],
  canopy: { zf0: 3.5, zf1: 5.8, w: .4, h: .48, bows: [.3, .62], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.32, nose: { zf: 4.0, r: .28, twin: true }, main: { x: 1.36, zf: 9.4, r: .4, attachY: -.35 } },
  extras: [pitot(1.0, -.02), { kind: 'box', at: [0, .72, 9.0], size: [.4, .2, 3.4], mat: 'paint' }] };

const mig27 = { ...mig23, id: 'mig27', name: 'MiG-27K Flogger-J', nameZh: '米格-27K', L: 17.08, real: { L: 17.08, span: 13.97, h: 5.0 },
  livery: { top: 0x75805a, camo: [0x9e8e64, 0x4f5a3e], belly: 0xa6bccb, glass: 0x23383f },
  // sloping "duckbill" nose with the laser window, fixed intakes, bigger low-pressure tyres
  body: ki([[0, .2, .12, .14, 2, -.4], [.04, .42, .26, .26, 2, -.4], [.1, .54, .42, .4, 2.2, -.28], [.18, .6, .62, .5, 2.3, -.08], [.26, .64, .82, .56, 2.4],
    [.36, .72, .8, .6, 2.8], [.48, .8, .72, .62, 3], [.62, .78, .66, .62, 2.8], [.78, .68, .6, .58, 2.4], [.92, .6, .55, .55, 2.2], [1, .56, .52, .52, 2.1]]),
  intakes: [{ rows: [[.23, .84, -.02, .3, .48, .48, 3.6], [.31, .9, -.04, .34, .52, .52, 3.4], [.43, .84, -.06, .32, .5, .5, 2.8], [.53, .72, -.08, .26, .45, .45, 2.4]], rake: 0 }],
  lex: { ...mig23.lex, le0: 5.8, le1: 7.8 },
  wings: [{ ...mig23.wings[0], swing: { ...mig23.wings[0].swing, pz: 8.95 } }],
  stab: { ...mig23.stab, le0: 13.65, le1: 15.15 },
  fins: [{ ...mig23.fins[0], le0: 10.3, le1: 15.8, c0: 5.6, c1: 1.05, h: 2.82 }],
  ventral: { ...mig23.ventral, le0: 13.7, le1: 14.5 },
  noz: [{ x: 0, y: 0, zf: 16.62, r: .5, len: .55, kind: 'round' }],
  canopy: { ...mig23.canopy, zf0: 3.2, zf1: 5.6, h: .55 },
  gear: { ground: -1.36, nose: { zf: 4.1, r: .32, twin: true }, main: { x: 1.4, zf: 9.7, r: .46, attachY: -.35 } },
  extras: [{ kind: 'sphere', at: [0, -.3, .25], r: .12, scale: [1.3, .7, .5], mat: 'glass', color: 0x3a3020 }, // laser rangefinder window
    { kind: 'box', at: [0, .74, 9.2], size: [.4, .2, 3.4], mat: 'paint' }, pitot(.7, -.38)] };

const mig25 = { id: 'mig25', name: 'MiG-25PD Foxbat-E', nameZh: '米格-25PD', L: 19.75, real: { L: 19.75, span: 14.01, h: 6.1 },
  insignia: 'rus', livery: { top: 0xa3a9ad, belly: 0xb4babd, glass: 0x22384a, radome: 0xdadcd6, radomeTo: .1 },
  body: ki([[0, .02, .02, .02, 2, -.1], [.05, .32, .3, .3, 2, -.08], [.12, .52, .52, .48, 2, -.04], [.2, .62, .74, .54, 2.3], [.3, .7, .9, .58, 2.6],
    [.45, .92, .82, .58, 3], [.6, 1.25, .72, .58, 3.4], [.78, 1.45, .62, .55, 3.4], [.9, 1.45, .58, .55, 3.2], [1, 1.38, .55, .55, 3]]),
  intakes: [{ rows: [[.2, 1.12, .02, .48, .62, .62, 6.5], [.3, 1.2, 0, .55, .66, .66, 6], [.45, 1.2, 0, .56, .64, .64, 5], [.58, 1.06, -.02, .52, .58, .58, 4]], rake: -.55 }],
  pods: [[[.56, 1.04, -.02, .54, .6, .6, 4], [.72, .98, -.03, .6, .62, .62, 3.2], [.9, .9, -.05, .62, .62, .62, 2.6], [.975, .86, -.05, .6, .6, .6, 2.4]]],
  wings: [{ x0: 1.65, x1: 7.0, le0: 8.9, le1: 13.0, c0: 6.0, c1: 1.75, y0: .58, y1: .08, tc: .045, ail: [.6, .97, .74], flap: [.06, .56, .72], decalAt: .62 }],
  stab: { x0: 1.35, x1: 4.2, le0: 15.8, le1: 17.3, c0: 3.2, c1: 1.2, y0: 0, y1: -.1, tc: .04, pivot: .45 },
  fins: [{ x: 1.32, y: .62, le0: 14.0, le1: 17.45, c0: 4.6, c1: 1.6, h: 3.6, cant: .14, tc: .045, rud: [.08, .8, .74] }],
  ventral: { x: 1.2, y: -.55, le0: 15.4, le1: 16.4, c0: 2.4, c1: 1.4, h: .95, cant: .2, tc: .05 },
  noz: [{ x: .86, y: -.05, zf: 19.4, r: .6, len: .55, kind: 'round' }],
  canopy: { zf0: 3.5, zf1: 5.9, w: .38, h: .44, bows: [.34], seats: 1, peak: .28, tail: .9 },
  gear: { ground: -1.94, nose: { zf: 4.8, r: .34, twin: true }, main: { x: 1.92, zf: 11.4, r: .55 } },
  extras: [pitot(1.0, -.08), { kind: 'lathe', at: [6.95, .1, 12.6], prof: [[0, .02], [.3, .1], [1.6, .12], [2.0, .04]], mirror: true }] }; // wingtip pods

const su7 = { id: 'su7', name: 'Su-7BKL Fitter-A', nameZh: '苏-7BKL', L: 16.8, real: { L: 16.8, span: 9.31, h: 4.99 },
  insignia: 'rus', livery: METAL,
  noseIntake: { ahead: .3, cone: [[0, .01], [.4, .2], [.9, .32], [1.3, .34], [1.6, .3]], mat: 'paint', color: 0x8f989c },
  body: ki([[0, .52, .6, .5, 2, .06], [.05, .58, .7, .58, 2, .06], [.15, .66, .78, .64, 2.1, .03], [.26, .7, .84, .66, 2.3], [.38, .74, .88, .68, 2.4],
    [.5, .76, .84, .7, 2.4], [.62, .76, .78, .7, 2.3], [.75, .74, .74, .7, 2.2], [.88, .7, .7, .68, 2.1], [1, .64, .64, .64, 2]]),
  openTail: true,
  wings: [{ x0: .75, x1: 4.655, le0: 6.5, le1: 13.0, c0: 5.4, c1: 1.3, y0: -.3, y1: -.42, tc: .07, ail: [.58, .95, .74], flap: [.08, .55, .72], decalAt: .64 }],
  stab: { x0: .55, x1: 2.6, le0: 13.5, le1: 14.95, c0: 2.3, c1: .9, y0: -.1, y1: -.18, tc: .045, pivot: .42 },
  fins: [{ x: 0, y: .66, le0: 10.8, le1: 15.4, c0: 4.6, c1: 1.3, h: 2.72, cant: 0, tc: .055, rud: [.06, .8, .72], decalAt: .35 }],
  noz: [{ x: 0, y: 0, zf: 16.55, r: .6, len: .5, kind: 'round' }],
  canopy: { zf0: 4.4, zf1: 6.8, w: .4, h: .5, bows: [.3, .62], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.63, nose: { zf: 4.1, r: .3 }, main: { x: 1.9, zf: 9.8, r: .42 } },
  extras: [{ kind: 'cyl', from: [.32, .44, 1.2], to: [.32, .44, -.6], r: .04, r2: .015, mat: 'metal' },      // air-data boom (right side)
    { kind: 'box', at: [0, .9, 9.2], size: [.32, .16, 5.6], mat: 'paint' }], fences: [.5] };

const su9 = { ...su7, id: 'su9', name: 'Su-9 Fishpot', nameZh: '苏-9', L: 16.77, real: { L: 16.77, span: 8.43, h: 4.88 },
  livery: { ...METAL, top: 0xbcc0c2 },
  noseIntake: { ahead: .35, cone: [[0, .01], [.5, .22], [1.0, .34], [1.4, .34], [1.7, .3]], mat: 'paint', color: 0x8a9296 },
  wings: [{ x0: .75, x1: 4.215, le0: 6.3, le1: 12.3, c0: 7.0, c1: .8, y0: -.3, y1: -.4, tc: .045, ail: [.55, .92, .82], flap: [.08, .5, .8], decalAt: .55 }],
  fins: [{ ...su7.fins[0], h: 2.69 }], gear: { ground: -1.62, nose: { zf: 4.1, r: .3 }, main: { x: 2.2, zf: 10.3, r: .4 } },
  extras: [su7.extras[0], su7.extras[1]], fences: [.45] };

const su15 = { id: 'su15', name: 'Su-15TM Flagon-F', nameZh: '苏-15TM', L: 19.56, real: { L: 19.56, span: 9.43, h: 4.84 },
  insignia: 'rus', livery: { ...SOV_GREY, radome: 0xdcdcd4, radomeTo: .14 },
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .28, .24, .3, 2, -.06], [.12, .48, .42, .5, 2, -.03], [.2, .58, .62, .56, 2.2], [.3, .68, .82, .6, 2.6],
    [.44, .86, .74, .62, 3], [.58, .96, .66, .6, 3.2], [.72, .98, .62, .6, 3.2], [.86, .94, .6, .6, 3], [1, .9, .56, .56, 2.8]]),
  intakes: [{ rows: [[.2, .96, .02, .34, .6, .6, 5.5], [.3, 1.0, 0, .38, .62, .62, 5], [.44, .92, -.02, .36, .6, .6, 4], [.54, .8, -.03, .3, .56, .56, 3]], rake: .3 }],
  wings: [{ x0: 1.15, x1: 4.715, le0: 8.3, le1: 12.6, c0: 6.2, c1: 1.4, y0: -.1, y1: -.25, tc: .045, kinks: [[.42, 11.0, 3.3]], ail: [.55, .95, .74], flap: [.05, .45, .72], decalAt: .72 }],
  stab: { x0: .8, x1: 3.0, le0: 16.2, le1: 17.7, c0: 2.6, c1: 1.0, y0: -.05, y1: -.12, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .62, le0: 13.5, le1: 18.1, c0: 4.5, c1: 1.4, h: 2.72, cant: 0, tc: .05, rud: [.06, .85, .72] }],
  noz: [{ x: .46, y: -.03, zf: 19.2, r: .44, len: .55, kind: 'round' }],
  canopy: { zf0: 4.0, zf1: 6.4, w: .4, h: .5, bows: [.3, .62], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.5, nose: { zf: 4.6, r: .3, twin: true }, main: { x: 2.1, zf: 11.6, r: .42 } },
  extras: [pitot(1.0, -.02)] };

const su17 = { id: 'su17', name: 'Su-17M4 Fitter-K', nameZh: '苏-17M4', L: 18.75, real: { L: 19.02, span: 13.68, h: 5.13 },
  insignia: 'rus', livery: SOV_CAMO,
  noseIntake: { ahead: .5, cone: [[0, .01], [.4, .2], [.9, .32], [1.3, .34], [1.6, .3]], mat: 'paint', color: 0x8a9296 },
  body: ki([[0, .52, .52, .52, 2], [.05, .58, .62, .58, 2], [.15, .66, .76, .64, 2.1], [.26, .72, .92, .66, 2.4], [.38, .76, .98, .7, 2.6],
    [.5, .78, .92, .72, 2.6], [.62, .78, .84, .72, 2.4], [.75, .76, .78, .72, 2.3], [.88, .72, .72, .7, 2.1], [1, .66, .66, .66, 2]]),
  openTail: true,
  lex: { x0: .7, x1: 3.0, le0: 7.6, le1: 12.0, c0: 6.2, c1: 3.2, y0: -.2, y1: -.3, tc: .06 },
  wings: [{ x0: 0, x1: 3.85, le0: 0, le1: 2.22, c0: 3.1, c1: 1.4, y0: -.3, y1: -.42, tc: .07, ail: [.5, .95, .72], flap: [.06, .45, .7],
    swing: { px: 2.99, pz: 13.4, min: 0, max: .576 }, decalAt: .6 }],
  stab: { x0: .6, x1: 2.85, le0: 16.3, le1: 17.6, c0: 2.4, c1: 1.0, y0: -.1, y1: -.18, tc: .045, pivot: .42 },
  fins: [{ x: 0, y: .72, le0: 12.2, le1: 16.9, c0: 4.6, c1: 1.8, h: 2.99, cant: 0, tc: .055, rud: [.06, .8, .72], decalAt: .35 }],
  noz: [{ x: 0, y: 0, zf: 18.45, r: .64, len: .5, kind: 'round' }],
  canopy: { zf0: 4.6, zf1: 7.0, w: .42, h: .55, bows: [.3, .62], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.45, nose: { zf: 4.4, r: .32 }, main: { x: 1.9, zf: 11.4, r: .44 } },
  extras: [{ kind: 'cyl', from: [.34, .42, 1.2], to: [.34, .42, -1.1], r: .04, r2: .015, mat: 'metal' }, { kind: 'cyl', from: [-.34, .42, 1.2], to: [-.34, .42, -.8], r: .03, r2: .012, mat: 'metal' },
    { kind: 'box', at: [0, 1.0, 10.5], size: [.4, .2, 7.0], mat: 'paint' }] };

const su24 = { id: 'su24', name: 'Su-24M Fencer-D', nameZh: '苏-24M', L: 22.67, real: { L: 22.67, span: 17.64, h: 6.19 },
  insignia: 'rus', livery: { top: 0xb6bec0, belly: 0xc3ccd0, glass: 0x23383f, radome: 0xdcd9cc, radomeTo: .08 },
  body: ki([[0, .02, .02, .02, 2, -.05], [.04, .42, .38, .38, 2, -.05], [.1, .7, .66, .6, 2.2], [.18, .92, .9, .66, 2.6], [.27, 1.05, 1.0, .7, 3],
    [.38, 1.22, .9, .74, 3.4], [.52, 1.35, .82, .74, 3.6], [.66, 1.32, .76, .72, 3.6], [.8, 1.2, .7, .7, 3.2], [.92, 1.05, .62, .62, 2.8], [1, .95, .55, .55, 2.6]]),
  intakes: [{ rows: [[.22, 1.3, .1, .4, .62, .6, 6], [.31, 1.38, .08, .44, .66, .62, 6], [.45, 1.3, .04, .42, .62, .6, 5], [.56, 1.15, 0, .36, .58, .56, 4]], rake: -.3 }],
  lex: { x0: 1.1, x1: 3.1, le0: 7.2, le1: 9.6, c0: 6.6, c1: 3.8, y0: .42, y1: .42, tc: .05 },
  wings: [{ x0: 0, x1: 5.8, le0: 0, le1: 1.66, c0: 3.8, c1: 1.55, y0: .5, y1: .38, tc: .07, ail: [.6, .95, .72], flap: [.06, .9, .7],
    swing: { px: 3.02, pz: 11.3, min: 0, max: .925 }, decalAt: .66 }],
  stab: { x0: 1.0, x1: 4.2, le0: 18.3, le1: 20.0, c0: 3.4, c1: 1.4, y0: -.05, y1: -.15, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .78, le0: 14.5, le1: 20.9, c0: 6.6, c1: 1.7, h: 3.54, cant: 0, tc: .05, rud: [.06, .82, .72] }],
  ventral: { x: .8, y: -.62, le0: 18.6, le1: 19.4, c0: 2.2, c1: 1.4, h: .7, cant: .3, tc: .05 },
  noz: [{ x: .76, y: -.05, zf: 22.25, r: .54, len: .6, kind: 'round' }],
  canopy: { zf0: 3.9, zf1: 6.7, w: .82, h: .58, bows: [.5], seats: 2, peak: .3, tail: .8, square: .8 },
  gear: { ground: -1.9, nose: { zf: 5.2, r: .34, twin: true }, main: { x: 1.65, zf: 12.6, r: .45, twin: true, attachY: -.55 } },
  extras: [pitot(1.0, -.04), { kind: 'cyl', from: [.55, .28, 1.6], to: [.55, .28, .2], r: .035, r2: .015, mat: 'metal', mirror: true }] };

const yak38 = { id: 'yak38', name: 'Yak-38 Forger-A', nameZh: '雅克-38', L: 16.37, real: { L: 16.37, span: 7.32, h: 4.25 },
  insignia: 'rus', livery: { top: 0x8a9aa6, belly: 0xc9d1d4, glass: 0x22384a, radome: 0x2f3236, radomeTo: .035 },
  body: ki([[0, .1, .1, .1, 2, -.05], [.04, .3, .3, .3, 2, -.04], [.1, .45, .5, .42, 2.2], [.18, .56, .7, .5, 2.4], [.28, .66, .8, .58, 2.8],
    [.4, .82, .76, .62, 3], [.54, .86, .74, .64, 3], [.68, .7, .66, .58, 2.8], [.82, .5, .54, .44, 2.4], [.93, .32, .42, .3, 2.2], [1, .15, .25, .15, 2]]),
  intakes: [{ rows: [[.27, .78, .0, .3, .46, .46, 3.2], [.35, .83, -.02, .33, .5, .5, 3], [.46, .8, -.05, .32, .48, .48, 2.8]], rake: .2 }],
  wings: [{ x0: .85, x1: 3.66, le0: 7.4, le1: 9.5, c0: 3.7, c1: 1.45, y0: .05, y1: -.08, tc: .06, ail: [.6, .95, .74], flap: [.08, .58, .72], decalAt: .62 }],
  stab: { x0: .45, x1: 2.25, le0: 13.65, le1: 14.8, c0: 1.95, c1: .8, y0: .12, y1: .05, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .55, le0: 11.2, le1: 14.3, c0: 3.8, c1: 1.2, h: 2.4, cant: 0, tc: .05, rud: [.06, .85, .72] }],
  ventral: { x: 0, y: -.42, le0: 14.6, le1: 15.1, c0: 1.0, c1: .6, h: .4, cant: 0, tc: .05 },
  noz: [{ x: 1.02, y: -.28, zf: 9.7, r: .4, len: .6, kind: 'swivel', angle: .3, exit: .95 }],
  canopy: { zf0: 2.9, zf1: 5.1, w: .42, h: .5, bows: [.3], seats: 1, peak: .3, tail: .7 },
  gear: { ground: -1.3, nose: { zf: 3.3, r: .28 }, main: { x: 1.42, zf: 9.3, r: .38 } },
  extras: [{ kind: 'box', at: [0, .78, 5.9], size: [.8, .06, 1.5], mat: 'dark', color: 0x2a2e30 },          // lift-jet intake doors
    { kind: 'box', at: [0, .84, 6.1], size: [.82, .03, .9], rot: [-.6, 0, 0], mat: 'paint' }, pitot(.6, -.02)] };

const tu128 = { id: 'tu128', name: 'Tu-128 Fiddler', nameZh: '图-128', L: 30.06, real: { L: 30.06, span: 17.53, h: 7.15 },
  insignia: 'rus', livery: { top: 0xc3c7c9, belly: 0xcdd1d3, glass: 0x22384a, radome: 0x3a3e44, radomeTo: .07 },
  body: ki([[0, .02, .02, .02, 2, -.08], [.04, .5, .5, .5, 2, -.06], [.1, .85, .88, .82, 2], [.18, 1.05, 1.15, .98, 2.2], [.28, 1.15, 1.3, 1.05, 2.4],
    [.42, 1.4, 1.22, 1.08, 2.8], [.56, 1.55, 1.12, 1.05, 3], [.7, 1.5, 1.05, 1.0, 3], [.84, 1.35, .95, .95, 2.8], [.94, 1.22, .85, .85, 2.6], [1, 1.15, .8, .8, 2.4]]),
  intakes: [{ rows: [[.2, 1.3, .1, .45, .72, .72, 4.5], [.3, 1.42, .08, .5, .76, .76, 4.2], [.44, 1.38, .04, .48, .74, .74, 3.6], [.55, 1.25, 0, .42, .7, .7, 3]], rake: .3 }],
  wings: [{ x0: 1.4, x1: 8.765, le0: 12.6, le1: 21.6, c0: 7.4, c1: 2.4, y0: .25, y1: -.2, tc: .06, kinks: [[.3, 15.6, 5.2]], ail: [.6, .96, .72], flap: [.06, .56, .7], decalAt: .7 }],
  stab: { x0: 1.0, x1: 4.1, le0: 25.0, le1: 27.2, c0: 3.6, c1: 1.6, y0: -.1, y1: -.2, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: 1.0, le0: 22.6, le1: 28.5, c0: 5.4, c1: 1.4, h: 3.9, cant: 0, tc: .05, rud: [.08, .85, .72] }],
  ventral: { x: .5, y: -.85, le0: 26.6, le1: 27.4, c0: 2.0, c1: 1.2, h: .7, cant: .4, tc: .05 },
  noz: [{ x: .72, y: -.05, zf: 29.65, r: .6, len: .6, kind: 'round' }],
  canopy: { zf0: 3.7, zf1: 8.2, w: .52, h: .58, bows: [.24, .5, .72], seats: 2, peak: .25, tail: .7 },
  gear: { ground: -2.1, nose: { zf: 5.4, r: .36, twin: true }, main: { x: 4.2, zf: 19.6, r: .48, twin: true, tandem: true, attachY: -.55 } },
  extras: [{ kind: 'lathe', at: [4.2, -.25, 16.4], prof: [[0, .05], [.8, .48], [2.6, .58], [6.5, .55], [8.6, .2]], mirror: true }, // main gear pods
    pitot(1.1, -.05)] };

const mig144 = { id: 'mig144', name: 'MiG 1.44 (prototype)', nameZh: '米格 1.44', L: 19.0, real: { L: 19.0, span: 15.0, h: 4.5 },
  insignia: 'rus', livery: { top: 0x8c949a, camo: [0x6f787f], belly: 0xa4abb0, glass: 0x5a4a2a },
  body: ki([[0, .02, .02, .02, 1.8, -.05], [.05, .34, .28, .26, 1.8, -.05], [.12, .6, .52, .4, 2], [.2, .8, .66, .48, 2.3], [.3, 1.05, .62, .5, 2.8],
    [.42, 1.5, .55, .5, 3.4], [.56, 1.7, .52, .5, 3.6], [.7, 1.62, .48, .48, 3.6], [.84, 1.4, .42, .45, 3.2], [.95, 1.2, .36, .4, 2.8], [1, 1.12, .32, .36, 2.6]]),
  intakes: [{ rows: [[.25, 0, -.74, .9, .36, .3, 6], [.35, 0, -.74, .95, .38, .32, 6], [.5, 0, -.64, .9, .36, .32, 5], [.62, 0, -.5, .75, .3, .3, 4]], rake: .5 }],
  canard: { x0: .85, x1: 2.95, le0: 4.9, le1: 6.5, c0: 2.6, c1: .9, y0: .22, y1: .2, tc: .04 },
  wings: [{ x0: 1.4, x1: 7.5, le0: 7.9, le1: 14.3, c0: 9.6, c1: 1.6, y0: .0, y1: -.1, tc: .04, elevon: [[.12, .55, .84], [.57, .95, .82]], decalAt: .62 }],
  fins: [{ x: 1.35, y: .35, le0: 14.8, le1: 16.8, c0: 3.0, c1: 1.0, h: 2.25, cant: .3, tc: .045, rud: [.1, .85, .72] }],
  ventral: { x: 1.4, y: -.48, le0: 15.6, le1: 16.6, c0: 2.4, c1: 1.3, h: .8, cant: .35, tc: .05 },
  noz: [{ x: .74, y: -.04, zf: 18.7, r: .58, len: .5, kind: 'round' }],
  canopy: { zf0: 3.1, zf1: 6.3, w: .48, h: .58, bows: [.62], seats: 1, frameless: true },
  gear: { ground: -1.57, nose: { zf: 4.6, r: .32, twin: true }, main: { x: 1.9, zf: 11.4, r: .48 } },
  extras: [pitot(.8, -.05)] };

const su47 = { id: 'su47', name: 'Su-47 Berkut', nameZh: '苏-47 金雕', L: 22.6, real: { L: 22.6, span: 15.16, h: 6.3 },
  insignia: 'rus', livery: { top: 0x3d4a5c, camo: [0x2b3644, 0x6b7a8c], belly: 0x8090a0, glass: 0x5a4a2a, radome: 0x2a2f36, radomeTo: .06 },
  body: ki([[0, .02, .02, .02, 2, -.06], [.04, .34, .25, .25, 2, -.06], [.1, .6, .45, .42, 2, -.03], [.18, .76, .62, .5, 2.2], [.26, .9, .72, .5, 2.4],
    [.36, 1.3, .58, .42, 3.4], [.48, 1.62, .52, .36, 3.8], [.62, 1.55, .5, .34, 3.6], [.74, 1.2, .44, .32, 3.2], [.84, .62, .34, .3, 2.4], [.94, .4, .3, .28, 2.2], [1, .24, .2, .2, 2]]),
  intakes: [{ rows: [[.27, 1.05, -.55, .45, .38, .38, 4], [.35, 1.06, -.56, .5, .42, .42, 4], [.48, 1.03, -.5, .52, .45, .45, 3.5]], rake: .4 }],
  pods: [[[.46, 1.03, -.5, .52, .45, .45, 3.5], [.62, 1.0, -.42, .55, .5, .5, 3], [.78, .95, -.35, .55, .5, .5, 2.6], [.9, .92, -.3, .52, .48, .48, 2.4]]],
  lex: { x0: 1.2, x1: 2.2, le0: 6.6, le1: 10.2, c0: 9.0, c1: 5.0, y0: .05, y1: .02, tc: .04 },
  wings: [{ x0: 2.3, x1: 7.58, le0: 13.2, le1: 11.4, c0: 6.4, c1: 1.8, y0: .02, y1: -.08, tc: .045, round: .12, roundBias: .5, ail: [.62, .96, .74], flap: [.06, .58, .72], decalAt: .62 }],
  canard: { x0: 1.3, x1: 3.25, le0: 8.2, le1: 9.7, c0: 2.7, c1: 1.2, y0: .3, y1: .28, tc: .04 },
  stab: { x0: 1.55, x1: 3.95, le0: 19.4, le1: 20.4, c0: 2.6, c1: 1.2, y0: -.2, y1: -.25, tc: .04, pivot: .45 },
  fins: [{ x: 1.45, y: .45, le0: 16.6, le1: 19.3, c0: 3.9, c1: 1.4, h: 3.55, cant: .1, tc: .045, rud: [.1, .85, .72] }],
  noz: [{ x: .92, y: -.3, zf: 20.75, r: .56, len: .7, kind: 'round' }],
  canopy: { zf0: 3.4, zf1: 6.9, w: .5, h: .6, bows: [.34], seats: 1, side: true },
  gear: { ground: -2.3, nose: { zf: 5.6, r: .33, twin: true }, main: { x: 2.2, zf: 12.8, r: .5, attachY: -.55 } },
  extras: [{ kind: 'sphere', at: [.3, .55, 3.25], r: .13, mat: 'glass', color: 0x6a5a3a, near: true }, pitot(.7, -.06)] };

// ---------------------------------------------------------------- US types
const f86 = { id: 'f86', name: 'F-86F Sabre', nameZh: 'F-86F 佩刀', L: 11.4, real: { L: 11.4, span: 11.31, h: 4.5 },
  insignia: 'usa', livery: { ...METAL, top: 0xc3c6c6, belly: 0xcbcecf }, noseIntake: splitter(.06),
  body: ki([[0, .4, .36, .4, 2, -.04], [.05, .5, .5, .5, 2.1, -.03], [.15, .6, .66, .58, 2.2], [.28, .66, .78, .64, 2.3], [.42, .68, .74, .66, 2.3],
    [.56, .64, .66, .62, 2.2], [.7, .56, .58, .55, 2.1], [.85, .46, .5, .45, 2], [1, .4, .42, .4, 2]]),
  openTail: true,
  wings: [{ x0: .6, x1: 5.655, le0: 3.9, le1: 7.35, c0: 2.95, c1: 1.3, y0: -.4, y1: -.2, tc: .1, ail: [.55, .96, .74], flap: [.06, .52, .74], decalAt: .7 }],
  stab: { x0: .35, x1: 2.6, le0: 9.45, le1: 10.7, c0: 1.6, c1: .8, y0: .4, y1: .5, tc: .06, pivot: .35 },
  fins: [{ x: 0, y: .55, le0: 8.2, le1: 10.2, c0: 2.4, c1: 1.0, h: 2.2, cant: 0, tc: .07, rud: [.06, .95, .72] }],
  noz: [{ x: 0, y: 0, zf: 11.18, r: .38, len: .35, kind: 'round' }],
  canopy: { zf0: 2.5, zf1: 4.8, w: .42, h: .62, bows: [], seats: 1, peak: .4, tail: .7 },
  gear: { ground: -1.75, nose: { zf: 2.2, r: .24 }, main: { x: 2.08, zf: 5.5, r: .37 } },
  extras: [{ kind: 'box', at: [.5, -.1, 2.6], size: [.04, .3, .4], mirror: true, mat: 'dark' }] };     // gun ports

const f100 = { id: 'f100', name: 'F-100D Super Sabre', nameZh: 'F-100D 超级佩刀', L: 15.2, real: { L: 15.2, span: 11.82, h: 4.95 },
  insignia: 'usa', livery: SEA, noseIntake: splitter(.07),
  body: ki([[0, .52, .32, .34, 2.2, -.08], [.05, .58, .44, .44, 2.2, -.06], [.14, .64, .64, .56, 2.3], [.26, .7, .82, .64, 2.4], [.4, .74, .8, .66, 2.5],
    [.54, .76, .74, .68, 2.5], [.68, .72, .68, .66, 2.3], [.82, .64, .62, .6, 2.2], [.94, .56, .56, .55, 2.1], [1, .52, .52, .52, 2]]),
  openTail: true,
  wings: [{ x0: .7, x1: 5.91, le0: 5.8, le1: 10.85, c0: 4.2, c1: 1.4, y0: -.4, y1: -.45, tc: .07, ail: [.42, .7, .74], flap: [.06, .4, .74], decalAt: .7 }],
  stab: { x0: .6, x1: 2.85, le0: 12.95, le1: 14.2, c0: 2.0, c1: .85, y0: -.3, y1: -.35, tc: .045, pivot: .4 },
  fins: [{ x: 0, y: .62, le0: 10.4, le1: 14.2, c0: 3.4, c1: 1.0, h: 2.97, cant: 0, tc: .055, rud: [.06, .7, .74] }],
  noz: [{ x: 0, y: 0, zf: 14.98, r: .5, len: .35, kind: 'round' }],
  canopy: { zf0: 3.4, zf1: 6.0, w: .4, h: .58, bows: [.3], seats: 1, peak: .3, tail: .75 },
  gear: { ground: -1.55, nose: { zf: 3.1, r: .27 }, main: { x: 1.8, zf: 8.8, r: .4 } },
  extras: [{ kind: 'cyl', from: [.6, .1, 3.6], to: [.75, .15, .4], r: .05, r2: .035, mat: 'metal' },     // refuelling probe (right)
    pitot(.6, -.3, 0)] };

const f101 = { id: 'f101', name: 'F-101B Voodoo', nameZh: 'F-101B 巫毒', L: 20.55, real: { L: 20.55, span: 12.09, h: 5.49 },
  insignia: 'usa', livery: ADC,
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .35, .35, .33, 2, -.04], [.12, .58, .6, .54, 2.1], [.22, .7, .82, .62, 2.3], [.34, .82, .82, .66, 2.6],
    [.46, 1.08, .72, .7, 3], [.6, 1.12, .68, .72, 3], [.72, .95, .62, .66, 2.6], [.78, .85, .55, .58, 2.4],
    // engines end at ~80 %; behind them only the raised tail boom that carries the fin (side drawing)
    [.805, .66, .52, .42, 2.3, .25], [.835, .6, .46, .32, 2.2, .6],
    [.88, .45, .46, .26, 2.4, .88], [.94, .38, .4, .22, 2.4, 1.0], [1, .28, .3, .2, 2.2, 1.05]]),
  intakes: [{ rows: [[.4, 1.05, .02, .3, .24, .24, 6], [.46, 1.06, 0, .34, .3, .3, 4.5], [.56, .98, -.02, .32, .32, .32, 3]], rake: -.6 }],
  wings: [{ x0: 1.0, x1: 6.045, le0: 8.9, le1: 12.6, c0: 5.4, c1: 1.6, y0: -.2, y1: -.3, tc: .05, ail: [.6, .96, .74], flap: [.06, .56, .72], decalAt: .7 }],
  stab: { x0: .12, x1: 2.85, le0: 18.2, le1: 19.25, c0: 2.2, c1: 1.0, y0: 3.4, y1: 3.36, tc: .045, pivot: .4 },
  fins: [{ x: 0, y: .5, le0: 14.4, le1: 17.8, c0: 5.0, c1: 2.75, h: 3.06, cant: 0, tc: .05, rud: [.06, .9, .72] }],
  noz: [{ x: .52, y: -.28, zf: 16.3, r: .44, len: .45, kind: 'round' }],
  canopy: { zf0: 3.6, zf1: 7.4, w: .44, h: .55, bows: [.3, .58], seats: 2, peak: .28, tail: .7 },
  gear: { ground: -1.95, nose: { zf: 3.9, r: .3, twin: true }, main: { x: 2.2, zf: 11.6, r: .44 } },
  extras: [pitot(.9, -.04)] };

const f102 = { id: 'f102', name: 'F-102A Delta Dagger', nameZh: 'F-102A 三角剑', L: 20.84, real: { L: 20.84, span: 11.62, h: 6.45 },
  insignia: 'usa', livery: { ...ADC, radome: 0x26292c },
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .3, .3, .3, 2, -.04], [.12, .52, .54, .5, 2], [.2, .64, .72, .58, 2.2], [.3, .74, .84, .64, 2.5],
    [.42, .96, .76, .64, 3], [.54, .92, .7, .62, 2.8], [.66, .96, .68, .64, 2.8], [.8, .94, .64, .62, 2.6], [.92, .8, .6, .58, 2.4], [1, .62, .56, .55, 2.2]]),
  intakes: [{ rows: [[.22, .78, .14, .24, .5, .48, 3.4], [.29, .86, .14, .3, .54, .52, 3.2], [.4, .86, .08, .3, .52, .5, 3], [.5, .74, .02, .26, .48, .46, 2.6]], rake: .2 }],
  wings: [{ x0: .95, x1: 5.81, le0: 8.2, le1: 16.6, c0: 11.0, c1: 1.1, y0: -.25, y1: -.32, tc: .04, elevon: [[.12, .5, .86], [.52, .94, .84]], decalAt: .6 }],
  fins: [{ x: 0, y: .7, le0: 13.2, le1: 18.8, c0: 6.55, c1: 1.05, h: 4.35, cant: 0, tc: .045, rud: [.06, .75, .74], decalAt: .32 }],
  noz: [{ x: 0, y: 0, zf: 20.5, r: .55, len: .5, kind: 'round' }],
  canopy: { zf0: 3.5, zf1: 5.9, w: .42, h: .56, bows: [.3], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.85, nose: { zf: 4.2, r: .3 }, main: { x: 2.0, zf: 12.6, r: .42 } },
  extras: [pitot(.9, -.03)] };

const f106 = { ...f102, id: 'f106', name: 'F-106A Delta Dart', nameZh: 'F-106A 三角标枪', L: 21.55, real: { L: 21.55, span: 11.67, h: 6.18 },
  livery: { ...ADC, top: 0xbcc2c4 },
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .3, .3, .3, 2, -.04], [.12, .52, .54, .5, 2], [.2, .64, .72, .58, 2.2], [.3, .72, .86, .62, 2.5],
    [.42, .98, .74, .64, 3], [.55, .9, .7, .62, 2.8], [.68, .96, .68, .64, 2.8], [.82, .94, .64, .62, 2.6], [.93, .82, .6, .58, 2.4], [1, .66, .56, .55, 2.2]]),
  intakes: [{ rows: [[.25, .8, .1, .26, .52, .5, 3.4], [.32, .88, .1, .3, .55, .52, 3.2], [.42, .86, .05, .3, .52, .5, 3], [.52, .74, 0, .26, .48, .46, 2.6]], rake: -.25 }],
  wings: [{ ...f102.wings[0], le0: 8.6, le1: 17.0, c0: 11.2 }],
  fins: [{ x: 0, y: .7, le0: 14.2, le1: 19.9, c0: 6.3, c1: 1.65, h: 3.73, cant: 0, tc: .045, rud: [.06, .85, .7], decalAt: .32 }],
  noz: [{ x: 0, y: 0, zf: 21.2, r: .58, len: .5, kind: 'round' }],
  canopy: { zf0: 3.9, zf1: 6.3, w: .42, h: .56, bows: [], seats: 1, peak: .3, tail: .9 },
  gear: { ground: -1.85, nose: { zf: 4.5, r: .3 }, main: { x: 2.1, zf: 13.0, r: .42 } } };

const f104 = { id: 'f104', name: 'F-104G Starfighter', nameZh: 'F-104G 星式', L: 16.66, real: { L: 16.66, span: 6.36, h: 4.09 },
  insignia: 'usa', livery: METAL,
  body: ki([[0, .02, .02, .02, 2, -.04], [.05, .22, .22, .22, 2, -.03], [.12, .38, .38, .36, 2], [.2, .5, .56, .46, 2.1], [.3, .58, .68, .52, 2.2],
    [.42, .62, .64, .56, 2.3], [.56, .64, .6, .58, 2.3], [.7, .62, .58, .56, 2.2], [.84, .58, .55, .54, 2.1], [1, .52, .52, .52, 2]]),
  openTail: true,
  intakes: [{ rows: [[.37, .64, .02, .24, .36, .36, 2.2], [.43, .7, .0, .28, .4, .4, 2.2], [.54, .66, -.02, .26, .38, .38, 2.2], [.62, .58, -.02, .2, .34, .34, 2.2]] }],
  wings: [{ x0: .55, x1: 3.18, le0: 7.6, le1: 8.85, c0: 2.85, c1: 1.15, y0: -.2, y1: -.55, tc: .035, ail: [.45, .9, .74], flap: [.06, .43, .72], decalAt: .55 }],
  stab: { x0: 0, x1: 1.8, le0: 14.45, le1: 15.1, c0: 1.65, c1: .8, y0: 2.86, y1: 2.86, tc: .04, pivot: .3 },
  fins: [{ x: 0, y: .5, le0: 12.4, le1: 14.5, c0: 3.6, c1: 1.6, h: 2.36, cant: 0, tc: .045, rud: [.06, .85, .72] }],
  ventral: { x: 0, y: -.5, le0: 13.4, le1: 14.0, c0: 1.6, c1: 1.0, h: .4, cant: 0, tc: .05 },
  noz: [{ x: 0, y: 0, zf: 16.4, r: .48, len: .4, kind: 'round' }],
  canopy: { zf0: 3.6, zf1: 5.9, w: .38, h: .5, bows: [.3, .6], seats: 1, peak: .3, tail: .85 },
  gear: { ground: -1.2, nose: { zf: 4.2, r: .25 }, main: { x: 1.36, zf: 9.1, r: .38, attachY: -.4 } },
  extras: [spike(.78, .02, 6.15, [[0, .01], [.35, .1], [.75, .15]]), pitot(.8, -.02)] };

const f105 = { id: 'f105', name: 'F-105D Thunderchief', nameZh: 'F-105D 雷公', L: 19.63, real: { L: 19.63, span: 10.65, h: 5.99 },
  insignia: 'usa', livery: SEA,
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .34, .32, .32, 2, -.04], [.12, .56, .56, .52, 2.1], [.2, .68, .76, .6, 2.3], [.3, .74, .9, .64, 2.5],
    [.42, .9, .84, .68, 2.8], [.54, .92, .78, .7, 2.8], [.66, .86, .72, .68, 2.6], [.8, .82, .66, .66, 2.4], [.92, .76, .62, .62, 2.3], [1, .7, .58, .58, 2.2]]),
  intakes: [{ rows: [[.42, .98, -.18, .3, .28, .3, 3], [.47, 1.0, -.18, .32, .32, .32, 3], [.55, .92, -.18, .3, .32, .32, 2.6]], rake: .8 }],
  wings: [{ x0: .95, x1: 5.325, le0: 9.2, le1: 13.5, c0: 4.6, c1: 1.5, y0: -.35, y1: -.45, tc: .05, ail: [.6, .9, .76], flap: [.06, .58, .74], decalAt: .7 }],
  stab: { x0: .7, x1: 3.05, le0: 16.0, le1: 17.6, c0: 2.6, c1: 1.0, y0: -.3, y1: -.38, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .72, le0: 13.8, le1: 17.9, c0: 4.9, c1: 1.6, h: 3.55, cant: 0, tc: .05, rud: [.06, .85, .74] }],
  noz: [{ x: 0, y: 0, zf: 19.3, r: .58, len: .5, kind: 'round' }],
  canopy: { zf0: 3.8, zf1: 6.4, w: .42, h: .58, bows: [.3, .62], seats: 1, peak: .3, tail: .85 },
  gear: { ground: -1.6, nose: { zf: 4.4, r: .3 }, main: { x: 2.65, zf: 11.6, r: .44 } },
  extras: [{ kind: 'box', at: [0, -.78, 10.2], size: [.5, .25, 4.4], mat: 'paint' }, pitot(1.0, -.04), { kind: 'cyl', from: [.0, .5, 3.6], to: [.0, .45, 2.6], r: .05, mat: 'metal' }] };

const f111 = { id: 'f111', name: 'F-111F Aardvark', nameZh: 'F-111F 土豚', L: 22.4, real: { L: 22.4, span: 19.2, h: 5.22 },
  insignia: 'usa', livery: SEA,
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .45, .4, .4, 2, -.05], [.12, .78, .74, .66, 2.2], [.2, .95, .95, .72, 2.6], [.3, 1.0, .98, .78, 3],
    [.42, 1.15, .86, .84, 3.4], [.56, 1.3, .8, .82, 3.6], [.7, 1.32, .74, .78, 3.6], [.84, 1.22, .66, .72, 3.2], [.94, 1.1, .6, .62, 2.8], [1, 1.02, .55, .56, 2.6]]),
  intakes: [{ rows: [[.38, 1.1, -.42, .44, .38, .36, 3.2], [.45, 1.12, -.42, .5, .44, .42, 3], [.58, 1.02, -.38, .48, .44, .44, 2.8]], rake: .4 }],
  lex: { x0: 1.1, x1: 3.0, le0: 8.6, le1: 11.6, c0: 6.4, c1: 4.0, y0: .25, y1: .25, tc: .05 },
  wings: [{ x0: 0, x1: 6.88, le0: 0, le1: 1.97, c0: 4.2, c1: 1.2, y0: .3, y1: .25, tc: .07, ail: [.7, .95, .7], flap: [.06, .95, .7],
    swing: { px: 2.72, pz: 13.5, min: 0, max: .986 }, decalAt: .62 }],
  stab: { x0: 1.0, x1: 4.4, le0: 18.6, le1: 20.6, c0: 3.6, c1: 1.5, y0: -.15, y1: -.25, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .74, le0: 15.6, le1: 20.2, c0: 6.0, c1: 2.0, h: 3.03, cant: 0, tc: .05, rud: [.06, .82, .72] }],
  ventral: { x: .7, y: -.7, le0: 18.8, le1: 19.6, c0: 2.0, c1: 1.4, h: .7, cant: .45, tc: .05 },
  noz: [{ x: .74, y: -.05, zf: 22.05, r: .56, len: .55, kind: 'round' }],
  canopy: { zf0: 3.9, zf1: 6.6, w: .82, h: .6, bows: [.48], seats: 2, peak: .3, tail: .8, square: .8 },
  gear: { ground: -1.45, nose: { zf: 5.0, r: .33, twin: true }, main: { x: .95, zf: 12.4, r: .56, attachY: -.6 } },
  extras: [pitot(1.0, -.05)] };

const f8 = { id: 'f8', name: 'F-8E Crusader', nameZh: 'F-8E 十字军', L: 16.53, real: { L: 16.53, span: 10.87, h: 4.8 },
  insignia: 'usa', livery: { ...NAVY, radome: 0x2d3034, radomeTo: .07 },
  body: ki([[0, .02, .02, .02, 2, .02], [.05, .3, .38, .22, 2, .06], [.12, .5, .66, .44, 2.1, .02], [.2, .62, .8, .56, 2.3], [.3, .7, .86, .62, 2.5],
    [.42, .8, .8, .66, 2.8], [.56, .82, .76, .68, 2.8], [.7, .76, .7, .66, 2.6], [.84, .66, .62, .6, 2.3], [.94, .58, .56, .55, 2.1], [1, .54, .52, .52, 2]]),
  intakes: [{ rows: [[.03, 0, -.3, .44, .26, .3, 2.4], [.12, 0, -.3, .52, .34, .36, 2.4], [.3, 0, -.2, .5, .4, .4, 2.4]], rake: -.3 }],
  wings: [{ x0: .3, x1: 5.435, le0: 6.6, le1: 11.3, c0: 4.6, c1: 1.6, y0: .76, y1: .42, tc: .05, ail: [.36, .68, .76], flap: [.06, .34, .74], decalAt: .74 }],
  stab: { x0: .6, x1: 2.95, le0: 14.0, le1: 15.4, c0: 2.25, c1: .9, y0: -.15, y1: -.25, tc: .04, pivot: .45 },
  fins: [{ x: 0, y: .6, le0: 11.1, le1: 15.25, c0: 3.9, c1: 1.1, h: 3.45, cant: 0, tc: .05, rud: [.06, .82, .72] }],
  ventral: { x: .45, y: -.55, le0: 14.2, le1: 14.9, c0: 1.6, c1: 1.0, h: .45, cant: .5, tc: .05 },
  noz: [{ x: 0, y: 0, zf: 16.28, r: .5, len: .45, kind: 'round' }],
  canopy: { zf0: 3.2, zf1: 5.6, w: .4, h: .52, bows: [.3], seats: 1, peak: .3, tail: .85 },
  gear: { ground: -1.35, nose: { zf: 3.3, r: .26, twin: true }, main: { x: 1.45, zf: 9.0, r: .4, attachY: -.45 } },
  extras: [pitot(.5, 0)] };

const a4 = { id: 'a4', name: 'A-4E Skyhawk', nameZh: 'A-4E 天鹰', L: 12.22, real: { L: 12.22, span: 8.38, h: 4.57 },
  insignia: 'usa', livery: NAVY,
  body: ki([[0, .02, .02, .02, 2, -.05], [.05, .24, .22, .22, 2, -.04], [.12, .4, .42, .38, 2.1], [.2, .5, .62, .48, 2.3], [.3, .58, .78, .54, 2.5],
    [.42, .7, .74, .6, 2.8], [.54, .72, .7, .62, 2.8], [.68, .58, .6, .52, 2.4], [.82, .44, .5, .4, 2.2], [.94, .34, .4, .3, 2.1], [1, .3, .34, .28, 2]]),
  intakes: [{ rows: [[.28, .64, .16, .22, .34, .34, 2.6], [.35, .7, .15, .25, .38, .38, 2.6], [.46, .66, .1, .24, .36, .36, 2.4]], rake: .2 }],
  wings: [{ x0: .62, x1: 4.19, le0: 4.6, le1: 7.0, c0: 4.4, c1: 1.0, y0: -.42, y1: -.5, tc: .055, ail: [.55, .92, .78], flap: [.06, .52, .76], decalAt: .62 }],
  stab: { x0: .12, x1: 1.75, le0: 10.25, le1: 11.0, c0: 1.4, c1: .7, y0: 1.32, y1: 1.32, tc: .045, pivot: .35 },
  fins: [{ x: 0, y: .55, le0: 8.25, le1: 11.55, c0: 3.8, c1: 0.8, h: 2.7, cant: 0, tc: .05, rud: [.06, .9, .72] }],
  noz: [{ x: 0, y: -.02, zf: 11.95, r: .32, len: .4, kind: 'round' }],
  canopy: { zf0: 2.5, zf1: 4.6, w: .38, h: .55, bows: [.32], seats: 1, peak: .32, tail: .8 },
  gear: { ground: -1.72, nose: { zf: 2.4, r: .24 }, main: { x: 1.16, zf: 6.4, r: .34, attachY: -.55 } },
  extras: [{ kind: 'cyl', from: [.42, .1, 3.2], to: [.42, .2, -.4], r: .05, r2: .035, mat: 'metal' },     // fixed refuelling probe (right)
    { kind: 'box', at: [0, .75, 5.8], size: [.3, .3, 2.2], mat: 'paint' }] };                            // avionics hump

const a6 = { id: 'a6', name: 'A-6E Intruder', nameZh: 'A-6E 入侵者', L: 16.69, real: { L: 16.69, span: 16.15, h: 4.93 },
  insignia: 'usa', livery: { ...NAVY, radome: 0x2f3236, radomeTo: .1 },
  body: ki([[0, .02, .02, .02, 2, -.1], [.04, .52, .5, .5, 2, -.08], [.1, .86, .82, .8, 2.1, -.04], [.18, 1.02, 1.0, .9, 2.4], [.28, 1.1, 1.0, .92, 2.6],
    [.4, 1.12, .9, .9, 2.8], [.52, 1.0, .78, .82, 2.6], [.64, .78, .62, .62, 2.4], [.76, .56, .5, .44, 2.2], [.88, .4, .42, .32, 2.1], [1, .25, .3, .2, 2]]),
  intakes: [{ rows: [[.17, 1.05, .02, .28, .44, .44, 3], [.23, 1.1, .02, .3, .48, .48, 3], [.32, 1.02, 0, .28, .45, .45, 2.6]], rake: .2 }],
  wings: [{ x0: 1.0, x1: 8.075, le0: 5.8, le1: 9.1, c0: 4.3, c1: 1.6, y0: -.1, y1: -.05, tc: .07, ail: [.84, .97, .74], flap: [.06, .8, .74], decalAt: .7 }],
  stab: { x0: .5, x1: 3.3, le0: 13.8, le1: 15.3, c0: 2.3, c1: 1.0, y0: .25, y1: .2, tc: .045, pivot: .45 },
  fins: [{ x: 0, y: .62, le0: 12.3, le1: 14.6, c0: 3.8, c1: 1.4, h: 2.5, cant: 0, tc: .05, rud: [.06, .9, .72] }],
  noz: [{ x: .92, y: -.36, zf: 9.7, r: .34, len: .5, kind: 'round' }],
  canopy: { zf0: 2.1, zf1: 5.1, w: .88, h: .62, bows: [.3], seats: 2, peak: .3, tail: .7, square: .85 },
  gear: { ground: -1.25, nose: { zf: 2.8, r: .3, twin: true }, main: { x: 1.65, zf: 7.9, r: .45, attachY: -.5 } },
  extras: [{ kind: 'cyl', from: [0, .98, 3.0], to: [0, 1.0, .4], r: .055, r2: .04, mat: 'metal' }] };     // refuelling probe

const a7 = { id: 'a7', name: 'A-7E Corsair II', nameZh: 'A-7E 海盗II', L: 14.06, real: { L: 14.06, span: 11.8, h: 4.9 },
  insignia: 'usa', livery: { ...NAVY, radome: 0x2f3236, radomeTo: .06 },
  body: ki([[0, .02, .02, .02, 2, .06], [.05, .32, .3, .22, 2, .12], [.12, .56, .58, .46, 2.1, .06], [.2, .7, .8, .6, 2.3], [.3, .8, .92, .68, 2.6],
    [.42, .9, .86, .74, 2.8], [.56, .9, .8, .74, 2.8], [.7, .8, .72, .68, 2.6], [.84, .66, .64, .6, 2.3], [.94, .58, .56, .55, 2.1], [1, .54, .52, .52, 2]]),
  intakes: [{ rows: [[.03, 0, -.34, .6, .4, .34, 2.6], [.1, 0, -.34, .66, .46, .4, 2.6], [.26, 0, -.2, .62, .48, .45, 2.5]], rake: -.35 }],
  wings: [{ x0: .3, x1: 5.9, le0: 4.9, le1: 8.8, c0: 4.1, c1: 1.5, y0: .78, y1: .45, tc: .07, ail: [.55, .85, .76], flap: [.06, .5, .74], decalAt: .72 }],
  stab: { x0: .55, x1: 2.85, le0: 11.5, le1: 12.85, c0: 2.25, c1: .9, y0: .05, y1: -.05, tc: .045, pivot: .45 },
  fins: [{ x: 0, y: .65, le0: 9.0, le1: 13.0, c0: 4.3, c1: 1.0, h: 3.12, cant: 0, tc: .05, rud: [.06, .82, .72] }],
  noz: [{ x: 0, y: 0, zf: 13.8, r: .52, len: .4, kind: 'round' }],
  canopy: { zf0: 2.3, zf1: 4.6, w: .42, h: .56, bows: [.3], seats: 1, peak: .3, tail: .8 },
  gear: { ground: -1.35, nose: { zf: 2.4, r: .26, twin: true }, main: { x: 1.2, zf: 7.4, r: .4, attachY: -.5 } },
  extras: [pitot(.5, 0)] };

const yf12 = { id: 'yf12', name: 'YF-12A', nameZh: 'YF-12A', L: 30.97, real: { L: 30.97, span: 16.95, h: 5.64 },
  insignia: 'usa', livery: { top: 0x23252a, belly: 0x1f2125, glass: 0x26343e, frame: 0x23252a },
  body: ki([[0, .02, .02, .02, 2, -.05], [.06, .36, .36, .36, 2, -.04], [.12, .58, .54, .5, 2], [.2, 1.05, .6, .5, 1.6], [.3, 1.5, .64, .5, 1.5],
    [.45, 1.7, .6, .5, 1.6], [.6, 1.62, .55, .46, 1.7], [.75, 1.32, .48, .42, 1.8], [.9, .85, .38, .36, 2], [1, .45, .28, .28, 2]]),
  pods: [[[.38, 3.25, 0, .58, .58, .58, 2], [.5, 3.25, 0, .76, .76, .76, 2], [.7, 3.25, 0, .8, .8, .8, 2], [.88, 3.25, 0, .76, .76, .76, 2], [.97, 3.25, 0, .72, .72, .72, 2]]],
  lex: { x0: 1.2, x1: 2.75, le0: 7.2, le1: 13.0, c0: 10.0, c1: 5.0, y0: 0, y1: 0, tc: .02 },
  wings: [{ x0: 1.5, x1: 8.475, le0: 14.2, le1: 26.4, c0: 14.6, c1: 1.3, y0: -.05, y1: -.15, tc: .03, elevon: [[.08, .3, .85], [.52, .92, .84]], decalAt: .7 }],
  fins: [{ x: 3.25, y: .72, le0: 24.4, le1: 27.0, c0: 4.2, c1: 2.4, h: 2.42, cant: -.26, tc: .04, allMoving: true }],
  ventral: { x: 3.25, y: -.75, le0: 25.4, le1: 26.6, c0: 2.6, c1: 1.6, h: 1.0, cant: 0, tc: .04 },
  noz: [{ x: 3.25, y: 0, zf: 30.6, r: .72, len: .55, kind: 'round' }],
  canopy: { zf0: 5.0, zf1: 8.6, w: .42, h: .38, bows: [.3, .55, .7], seats: 2, peak: .3, tail: .6 },
  gear: { ground: -2.6, nose: { zf: 7.4, r: .36, twin: true }, main: { x: 2.1, zf: 19.6, r: .5, twin: true, attachY: -.35 } },
  extras: [spike(3.25, 0, 10.4, [[0, .01], [.8, .18], [1.6, .36], [2.2, .5], [2.6, .56]]), // nacelle spikes
    { kind: 'sphere', at: [1.05, .05, 5.8], r: .14, scale: [.6, 1, 1], mat: 'glass', color: 0x2a2a20, mirror: true, near: true }] };   // IR sensor windows

const yf23 = { id: 'yf23', name: 'YF-23 Black Widow II', nameZh: 'YF-23 黑寡妇II', L: 20.6, real: { L: 20.6, span: 13.3, h: 4.3 },
  insignia: 'usa', lowVis: true, livery: { top: 0x6e7478, camo: [0x5d6367], belly: 0x7d8387, glass: 0x5a4a2a },
  body: ki([[0, .02, .02, .02, 1.6, -.05], [.05, .38, .24, .22, 1.5, -.04], [.12, .66, .44, .34, 1.6], [.2, .82, .6, .4, 1.8], [.3, .9, .62, .42, 2],
    [.42, .95, .55, .42, 2.2], [.56, .9, .5, .4, 2.2], [.7, .8, .45, .38, 2.1], [.84, .62, .38, .32, 2], [.95, .4, .3, .26, 2], [1, .28, .24, .22, 2]]),
  intakes: [{ rows: [[.32, 1.45, -.45, .55, .32, .26, 1.8], [.42, 1.48, -.42, .6, .4, .32, 2], [.55, 1.45, -.36, .6, .45, .36, 2.2]], rake: .6 }],
  pods: [[[.54, 1.45, -.36, .6, .45, .36, 2.2], [.7, 1.42, -.28, .62, .46, .38, 2.2], [.85, 1.36, -.22, .6, .42, .36, 2.1], [.95, 1.3, -.18, .56, .36, .3, 2]]],
  wings: [{ x0: 1.8, x1: 6.65, le0: 8.4, le1: 12.5, c0: 9.6, c1: 1.3, y0: .05, y1: -.05, tc: .035, ail: [.62, .96, .8], flap: [.08, .58, .78], decalAt: .6 }],
  fins: [{ x: 1.55, y: .45, le0: 13.9, le1: 16.4, c0: 4.4, c1: 1.6, h: 3.42, cant: .87, tc: .04, allMoving: true }],
  noz: [{ x: 1.3, y: .08, zf: 19.6, r: .55, h: .12, len: .6, kind: 'slot' }],
  canopy: { zf0: 3.1, zf1: 6.8, w: .5, h: .58, bows: [.66], seats: 1, frameless: true },
  gear: { ground: -1.62, nose: { zf: 4.6, r: .3 }, main: { x: 1.9, zf: 11.6, r: .44 } },
  extras: [] };

const f5e = NEW_JETS.find(s => s.id === 'f5e');
const f20 = { ...f5e, id: 'f20', name: 'F-20 Tigershark', nameZh: 'F-20 虎鲨', L: 14.19, real: { L: 14.19, span: 8.53, h: 4.22 },
  livery: { top: 0x8b949b, camo: [0x737d85, 0xa6aeb4], belly: 0xbfc6cb, radome: 0x2b2d30, radomeTo: .08, glass: 0x22384a },
  lex: { x0: .55, x1: 1.12, le0: 3.6, le1: 6.6, c0: 4.6, c1: 1.6, y0: -.05, y1: -.08, tc: .03 },
  wings: [{ ...f5e.wings[0], x1: 4.1 }],
  extras: [{ kind: 'box', at: [4.2, -.35, 9.0], size: [.12, .14, 2.0], mirror: true, mat: 'paint' }, { kind: 'box', at: [0, .62, 9.0], size: [.12, .16, 1.6], mat: 'paint' }, f5e.extras.find(x => x.kind === 'cyl')],
  fins: [{ ...f5e.fins[0], le1: 11.95, h: 2.39, c1: .85 }],
  noz: [{ x: 0, y: -.04, zf: 14.0, r: .45, len: .5, kind: 'round' }],
  canopy: { ...f5e.canopy, h: .56, bows: [] },
  gear: { ground: -1.5, nose: { zf: 3.9, r: .27 }, main: { x: 1.9, zf: 9.0, r: .4 } } };


// Era-typical pylons and drop tanks per type (empty pylons, tanks only, no weapons). x: lateral position on the
// main wing; center: under the fuselage at distance d from the nose; len/r: tank length and radius (no r = pylon only).
const STORES = {
  mig15: [{ x: 2.4, len: 2.2, r: .2, h: .12 }], mig17: [{ x: 2.3, len: 2.4, r: .21, h: .12 }], mig19: [{ x: 2.0, len: 3.2, r: .24, h: .2 }],
  mig23: [{ center: true, d: 7.4, len: 4.2, r: .34 }], mig27: [{ center: true, d: 7.6, len: 4.2, r: .34 }, { center: true, x: .78, d: 6.0, len: 1.8 }],
  su7: [{ center: true, x: .45, d: 7.0, len: 4.6, r: .3 }], su9: [],
  su15: [{ center: true, x: .5, d: 9.0, len: 4.8, r: .3 }], su17: [{ center: true, x: .5, d: 9.4, len: 4.4, r: .32 }],
  su24: [{ center: true, x: .62, d: 9.0, len: 2.2 }, { center: true, d: 10.6, len: 4.6, r: .38 }], yak38: [{ x: 2.1, len: 1.6 }],
  tu128: [{ x: 3.0, len: 2.4 }, { x: 5.6, len: 2.0 }],
  f86: [{ x: 2.7, len: 3.0, r: .3, h: .18 }], f100: [{ x: 2.6, len: 4.6, r: .4 }, { x: 4.0, len: 2.0 }], f102: [{ x: 2.6, len: 4.2, r: .36 }],
  f104: [{ x: 1.85, len: 3.6, r: .3, h: .22 }], f105: [{ center: true, d: 8.8, len: 6.0, r: .45 }, { x: 2.4, len: 5.0, r: .4 }, { x: 3.8, len: 2.4 }],
  f106: [{ x: 2.7, len: 4.6, r: .38 }], a4: [{ center: true, d: 4.2, len: 4.0, r: .33 }, { x: 1.9, len: 2.0 }, { x: 3.1, len: 1.8 }],
  a6: [{ x: 2.4, len: 4.8, r: .38 }, { x: 4.2, len: 2.4 }, { center: true, d: 6.0, len: 2.4 }],
  a7: [{ x: 2.6, len: 4.6, r: .38 }, { x: 3.6, len: 2.2 }, { x: 4.6, len: 2.0 }], f20: [{ center: true, d: 6.4, len: 3.8, r: .3 }, { x: 2.2, len: 2.0 }],
};
const withStores = s => ({ ...s, stores: [...(STORES[s.id] ?? []), ...(s.stores ?? [])] });

// Fuselage depth against published fuselage heights: the first pass came out 10-40% too shallow for most types (thin
// "stick" side views). Factor on the top/bottom of every body station (and on intakes / engine pods where given);
// lateral shape, positions, fins and overall height are unchanged. Canopies grow 12% with it. A third factor deepens
// only the belly (checked against side drawings, step 5), so the cockpit sill does not move.
const DEPTH = {
  mig15: [1.05], mig17: [1.05], mig19: [1.1], mig23: [1.3, 1.15], mig25: [1.3, 1.2], mig27: [1.28, 1.15], su7: [1.05], su9: [1.05],
  su15: [1.22, 1.1], su17: [1.05], su24: [1.28, 1.1], yak38: [1.25, 1.1], tu128: [1.12, 1.05], mig144: [1.4, 1.15], su47: [1.42, 1.3],
  f86: [1.15], f100: [1.15], f101: [1.25, 1.1, 1.32], f102: [1.2, 1.1, 1.3], f106: [1.2, 1.1, 1.18], f104: [1.18, 1.1], f105: [1.3, 1.1], f111: [1.25, 1.15],
  f8: [1.2, 1.1], a4: [1.15, 1.1], a6: [1.06], a7: [1.15, 1.1, 1.3], yf12: [1.2, 1.1], yf23: [1.32, 1.2], f20: [1.08],
};
const deepen = (rows, k, kbot = 1) => rows.map(r => Array.isArray(r) ? r : ({ ...r, t: r.t * k, b: r.b * k * kbot }));
function withDepth(s) {
  const [kb, kt = 1, kbot = 1] = DEPTH[s.id] ?? [1];
  const tube = rows => rows.map(r => { const q = [...r]; q[4] *= kt; q[5] *= kt; return q; });
  return { ...s, body: deepen(s.body, kb, kbot),
    intakes: s.intakes?.map(it => ({ ...it, rows: tube(it.rows) })),
    pods: s.pods?.map(p => Array.isArray(p) ? tube(p) : { ...p, rows: tube(p.rows) }),
    canopy: s.canopy && { ...s.canopy, h: s.canopy.h * 1.12, w: s.canopy.w * 1.06 } };
}

export const SPECS = [mig15, mig17, mig19, mig23, mig25, mig27, su7, su9, su15, su17, su24, yak38, tu128, mig144, su47,
  f86, f100, f101, f102, f104, f105, f106, f111, f8, a4, a6, a7, yf12, yf23, f20].map(withDepth).map(withShape).map(withFences).map(withStores).map(withKit);
