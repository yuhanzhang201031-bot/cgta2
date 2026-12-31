// 钢铁前线 · 冷战机型细节件（只加数据，不改构建程序）
// Detail kit for the Cold War jets: everything here becomes ordinary `extras` entries (cyl / box / sphere / lathe)
// that ext/newjets/buildJet.js already knows, so the builder and the model entry points stay unchanged.
// Added from the spec itself: wingtip navigation lights, anti-collision beacons, blade antennas, nose-gear door,
// nozzle flame-holder ring and turbine face, intake splitter plates, wing-root fillets, static dischargers;
// and, from each type's `stores` list, era-typical pylons and drop tanks (empty pylons, no weapons).
import { station } from '../newjets/buildJet.js';

const lerp = (a, b, t) => a + (b - a) * t;
const NAV_RED = 0xff3a2a, NAV_GREEN = 0x3aff6a, BEACON = 0xff2a1a, WHITE = 0xffffff;

/** Body top / bottom height and half-width at distance d (m) from the nose. */
function bodyAt(s, d) {
  const st = station(s.body, Math.min(1, Math.max(0, d / s.L)));
  return { top: st.y + st.t, bot: st.y - st.b, w: st.w, y: st.y };
}
/** Main wing geometry at lateral x (fixed wings only). */
function wingAt(w, x) {
  const f = Math.min(1, Math.max(0, (x - w.x0) / (w.x1 - w.x0)));
  let le = lerp(w.le0, w.le1, f), c = lerp(w.c0, w.c1, f);
  if (w.kinks?.length) { // piecewise leading edge / chord through the kinks
    const t = [[0, w.le0, w.c0], ...w.kinks, [1, w.le1, w.c1]];
    let i = 0; while (i < t.length - 2 && t[i + 1][0] < f) i++;
    const r = t[i], n = t[i + 1], u = (f - r[0]) / Math.max(1e-6, n[0] - r[0]);
    le = lerp(r[1], n[1], u); c = lerp(r[2], n[2], u);
  }
  return { le, c, y: lerp(w.y0 ?? 0, w.y1 ?? w.y0 ?? 0, f), th: .42 * (w.tc ?? .05) * c, f };
}

function navLights(s, out) {
  const w = s.wings?.[0]; if (!w || w.swing) return;
  const a = wingAt(w, w.x1), z = a.le + a.c * .22;
  out.push({ kind: 'sphere', at: [w.x1 + .02, a.y, z], r: .055, scale: [.6, .8, 1.6], mat: 'light', color: NAV_GREEN, near: true });
  out.push({ kind: 'sphere', at: [-(w.x1 + .02), a.y, z], r: .055, scale: [.6, .8, 1.6], mat: 'light', color: NAV_RED, near: true });
  // static dischargers on the trailing edge near the tip
  for (const f of [.9, .97]) {
    const b = wingAt(w, lerp(w.x0, w.x1, f));
    out.push({ kind: 'cyl', from: [lerp(w.x0, w.x1, f), b.y, b.le + b.c - .02], to: [lerp(w.x0, w.x1, f), b.y, b.le + b.c + .16], r: .008, mat: 'dark', mirror: true, near: true, seg: 4 });
  }
}

// Antennas and anti-collision beacons per type, roughly where the real aircraft carry them. Distances are fractions
// of the length; 'm' is a raked whip mast (early jets), 'b' a blade, 'r' a red beacon; t = top, u = underside.
// Early types carried no anti-collision beacon; the prototypes (MiG 1.44, Su-47, YF-12, YF-23) get no fleet aerials.
const AERIALS = {
  mig15: [['m', 'c+.25', 't', .55], ['b', .5, 'u', .22]], mig17: [['m', 'c+.25', 't', .55], ['b', .5, 'u', .22]],
  mig19: [['m', 'c+.3', 't', .5], ['b', .55, 'u', .22]],
  mig23: [['b', .56, 't', .3], ['b', .2, 'u', .2], ['b', .5, 'u', .24]], mig27: [['b', .56, 't', .3], ['b', .5, 'u', .24]],
  mig25: [['b', .48, 't', .32], ['b', .56, 't', .26]], su7: [['b', .58, 't', .26], ['b', .36, 'u', .22]], su9: [['b', .58, 't', .26]],
  su15: [['b', .5, 't', .3], ['b', .42, 'u', .22]], su17: [['b', .62, 't', .28], ['b', .4, 'u', .22], ['r', .46, 'u']],
  su24: [['r', .42, 't'], ['r', .5, 'u'], ['b', .3, 'u', .22], ['b', .6, 't', .3]], yak38: [['b', .6, 't', .28], ['b', .45, 'u', .2]],
  tu128: [['b', .4, 't', .32], ['b', .6, 't', .3], ['b', .5, 'u', .26]],
  mig144: [], su47: [], yf12: [], yf23: [],
  f86: [['b', .45, 'u', .2]], f100: [['b', .5, 'u', .22], ['b', .58, 't', .2]], f101: [['b', .5, 'u', .24], ['b', .62, 't', .24]],
  f102: [['b', .55, 't', .26], ['b', .45, 'u', .22]], f106: [['b', .55, 't', .26], ['b', .45, 'u', .22]],
  f104: [['b', .44, 't', .24], ['b', .38, 'u', .22]], f105: [['b', .5, 't', .28], ['b', .4, 'u', .24]],
  f8: [['b', .52, 't', .26], ['b', .4, 'u', .22]], a4: [['r', .44, 't'], ['r', .5, 'u'], ['b', .4, 'u', .2]],
  f111: [['r', .5, 't'], ['r', .52, 'u'], ['b', .42, 't', .3], ['b', .35, 'u', .24]], a6: [['r', .5, 't'], ['r', .5, 'u'], ['b', .4, 't', .28]],
  a7: [['r', .48, 't'], ['r', .5, 'u'], ['b', .38, 't', .26]], f20: [['r', .55, 't'], ['b', .42, 'u', .2], ['b', .5, 't', .22]],
};
function beaconsAndAntennas(s, out) {
  const can = s.canopy; if (!can) return;
  for (const [kind, at, side, h = .25] of AERIALS[s.id] ?? [['b', .45, 'u', .22]]) {
    const d = typeof at === 'string' ? can.zf1 + parseFloat(at.slice(1)) : s.L * at, b = bodyAt(s, d), up = side === 't';
    if (kind === 'r') out.push({ kind: 'sphere', at: [0, up ? b.top + .01 : b.bot - .005, d], r: .06, scale: [1, .7, 1.4], mat: 'light', color: BEACON, near: true });
    else if (kind === 'm') out.push({ kind: 'cyl', from: [0, b.top - .02, d], to: [0, b.top + h, d + h * .45], r: .022, r2: .01, mat: 'dark' });
    else out.push({ kind: 'box', at: [0, up ? b.top + h * .38 : b.bot - h * .38, d + .05], size: [.025, h, h * .65], rot: [up ? .45 : -.45, 0, 0], mat: 'dark', near: true });
  }
}

function noseGearDoor(s, out) {
  const n = s.gear?.nose; if (!n) return;
  const b = bodyAt(s, n.zf), h = Math.max(.2, (b.bot - (s.gear.ground + n.r * 2)) * .7);
  out.push({ kind: 'box', at: [(n.x ?? 0) + (n.twin ? .34 : .22) + n.r * .3, b.bot - h / 2, n.zf - .1], size: [.025, h, n.r * 2.6], mat: 'paint', near: true });
}

function nozzleInsides(s, out) {
  for (const nz of s.noz || []) {
    if (nz.kind !== 'round') continue;
    for (const sd of nz.x > .01 ? [1, -1] : [1]) {
      const x = sd * nz.x, d = nz.zf + nz.len * .3;
      // flame-holder ring and dark turbine face just inside the nozzle exit
      out.push({ kind: 'lathe', at: [x, nz.y, d - .02], prof: [[0, nz.r * .55], [.03, nz.r * .62], [.06, nz.r * .55]], mat: 'metal', color: 0x4a4038, near: true, seg: 18 });
      out.push({ kind: 'sphere', at: [x, nz.y, d - .1], r: nz.r * .5, scale: [1, 1, .18], mat: 'dark', color: 0x2a2420, near: true });
    }
  }
}

function intakeSplitters(s, out) {
  for (const it of s.intakes || []) {
    const r0 = it.rows[0], [f, x, y, w, t, b] = r0; if (x < .3) continue; // chin / belly intakes have none
    const d = f * s.L, gap = Math.max(.04, (x - w) - bodyAt(s, d).w);
    if (gap < .02) continue;
    out.push({ kind: 'box', at: [x - w - .03, y + (t - b) / 2, d + .25], size: [.025, (t + b) * .9, .9], mat: 'paint', mirror: true, near: true });
  }
}

function rootFillets(s, out) {
  const w = s.wings?.[0]; if (!w || w.swing || s.facet) return;
  const a = wingAt(w, w.x0);
  // a long low teardrop along the wing root on the top surface
  out.push({ kind: 'lathe', at: [w.x0 - .05, a.y + a.th * .6, a.le - .1], prof: [[0, .02], [a.c * .15, .1], [a.c * .6, .12], [a.c, .02]], scale: [1, .45, 1], mirror: true, seg: 10 });
}

/** Rounded lips on open intake mouths (nose intakes, and side intakes that face forward), so a mouth reads as a
 *  thick-walled inlet rather than a cut tube. Elliptical by scaling a lathe ring. */
function intakeLips(s, out) {
  const ring0 = (x, y, d, rw, rh, mirror) => out.push({ kind: 'lathe', at: [x, y, d], mirror, seg: 28,
    prof: [[.14, .9], [.03, .91], [-.01, .96], [0, 1.0], [.04, 1.04], [.16, 1.03]], scale: [rw, rh, 1] });
  if (s.noseIntake) { const st = station(s.body, 0); ring0(0, st.y, 0, st.w, (st.t + st.b) / 2, false); }
}

/** Side, chin and belly intakes: a rounded lip made from the intake duct itself. A short row just ahead of the mouth,
 *  10 % smaller, turns the duct's front edge inwards, so the mouth reads as a thick rounded lip on its own outline
 *  (no separate parts, nothing to intersect the wall). The builder's raked mouth and dark inlet face still apply. */
export function lipRows(s) {
  if (!s.intakes) return s.intakes;
  return s.intakes.map(it => {
    const [r0, r1] = it.rows, e = .09 / s.L;
    if (!r1 || r1[0] - r0[0] < e * 1.5) return it;
    const [f, x, y, w, t, b, ...rest] = r0;
    return { ...it, rows: [[f, x, y, w * .9, t * .9, b * .9, ...rest], [f + e, x, y, w, t, b, ...rest], ...it.rows.slice(1)] };
  });
}

/** Pylons and tanks from the type's `stores` list: { x, at (fraction of chord or distance), tank: [len, r], center } */
function stores(s, out) {
  const w = s.wings?.[0];
  for (const st of s.stores || []) {
    if (st.center) { // under the fuselage
      const b = bodyAt(s, st.d + st.len * .5), py = b.bot - .14;
      out.push({ kind: 'box', at: [st.x ?? 0, b.bot - .07, st.d + st.len * .5], size: [.1, .16, st.len * .45], mat: 'paint', mirror: (st.x ?? 0) > .01 });
      if (st.r) out.push(tankAt(st.x ?? 0, py - st.r, st.d, st.len, st.r, (st.x ?? 0) > .01));
      continue;
    }
    if (!w || w.swing) continue;
    const a = wingAt(w, st.x), len = st.len ?? a.c * .9, d = a.le + a.c * .5 - len * .45;
    const h = st.h ?? .3, py = a.y - a.th - h;
    out.push({ kind: 'box', at: [st.x, a.y - a.th - h / 2 + .02, a.le + a.c * .48], size: [.09, h + .04, Math.min(a.c * .6, len * .55)], mat: 'paint', mirror: true });
    if (st.r) out.push(tankAt(st.x, py - st.r, d, len, st.r, true));
  }
}
function tankAt(x, y, d, len, r, mirror) {
  return { kind: 'lathe', at: [x, y, d], prof: [[0, .02], [len * .08, r * .55], [len * .25, r * .95], [len * .4, r], [len * .7, r * .96], [len * .9, r * .6], [len, .04]], mirror, seg: 16 };
}

/** Nose probes: on a pointed nose, put the probe on the nose axis (the data's y was a guess) so it meets the tip. */
function snapProbes(s) {
  const st = station(s.body, 0), pointed = st.w < .12 && !s.noseIntake;
  return (s.extras || []).map(e => {
    if (!e.probe || !pointed || Math.abs(e.from[0]) > .01) return e;
    const y = st.y; return { ...e, from: [0, y, e.from[2]], to: [0, y, e.to[2]] };
  });
}

/** The kit for one spec: returns a copy with the extra parts appended. */
export function withKit(s) {
  const ex = [];
  navLights(s, ex); beaconsAndAntennas(s, ex); noseGearDoor(s, ex); nozzleInsides(s, ex); intakeSplitters(s, ex); intakeLips(s, ex); rootFillets(s, ex); stores(s, ex);
  return { ...s, intakes: lipRows(s), extras: [...snapProbes(s), ...ex] };
}
