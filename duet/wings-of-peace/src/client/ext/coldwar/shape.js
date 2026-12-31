// 钢铁前线 · 冷战机型第三版外形塑形
// Third shaping pass for the Cold War jets. The first data passes gave each fuselage ~10 stations, so most read as a
// straight tube with a cone. Here each body is resampled to 30 stations and shaped along its length per aircraft:
//   spine   [from, to, dh, ridge]  raise the top behind the cockpit and sharpen it into a dorsal ridge (exponent)
//   hump    [at, len, dh]          local raise (canopy fairing / avionics hump)
//   waist   [at, len, k]           area-rule pinch of the width
//   belly   [from, to, nb]         flatter underside (bottom exponent)
//   chin    [from, to, db]         deeper underside (gun bay, chin)
//   taper   [from, r, y]           boat-tail from `from` (fraction) down to a jet-pipe radius r at the tail
//   swell   [at, len, k]           local swelling (k > 0) or neck (k < 0) of the whole section (engine bay, intake throat)
//   droop   [to, dy]               nose drooped by dy at the tip, fading out by fraction `to`
//   sect    [from, to, n, nb]      cross-section exponents over a range: > 2 flat-sided / boxy, < 2 pointed sides
//   lock    [from, to]             keep the top line (y, t) as it was over this range: the cockpit sill and seat height
// plus per-type replacement parts (fins with dorsal fillets, canopy length/sill, nose probes) in OVERRIDES.
// Pure data in, data out: ext/newjets/buildJet.js is unchanged.
import { station } from '../newjets/buildJet.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (c, h, x) => { const d = Math.abs(x - c) / h; return d >= 1 ? 0 : .5 + .5 * Math.cos(Math.PI * d); };
const plateau = (a, b, x, e = .04) => smooth(a - e, a + e, x) * (1 - smooth(b - e, b + e, x));

function resample(rows, n = 30) {
  const out = [];
  const fs = new Set(rows.map(r => r.f));
  for (let i = 0; i <= n; i++) fs.add(+(i / n).toFixed(4));
  for (const f of [...fs].sort((a, b) => a - b)) { const s = station(rows, f); out.push({ f, w: s.w, t: s.t, b: s.b, n: s.n, y: s.y, nb: s.nb }); }
  return out;
}

export function reshape(body, sh) {
  if (!sh) return body;
  // `lock` keeps the top line of an earlier shaping (`lockRef`, the version the cockpit was fitted to) over the range
  const ref = sh.lock ? (sh.lockRef ? reshape(body, sh.lockRef) : resample(body)) : null;
  let rows = resample(body);
  rows = rows.map(r => {
    const q = { ...r }, f = r.f;
    for (const [c, h, k] of sh.swell || []) { const m = 1 + k * bump(c, h, f); q.w *= m; q.t *= m; q.b *= m; }
    if (sh.droop) q.y += sh.droop[1] * (1 - smooth(0, sh.droop[0], f));
    for (const [a, b, dh, ridge] of sh.spine || []) { const w = plateau(a, b, f, .05); q.t += dh * w; if (ridge) q.n = q.n + (ridge - q.n) * w; }
    for (const [c, h, dh] of sh.hump || []) q.t += dh * bump(c, h, f);
    for (const [c, h, k] of sh.waist || []) q.w *= 1 - k * bump(c, h, f);
    for (const [a, b, n, nb] of sh.sect || []) { const w = plateau(a, b, f, .05); q.n = q.n + (n - q.n) * w; q.nb = q.nb + ((nb ?? n) - q.nb) * w; }
    for (const [a, b, nb] of sh.belly || []) { const w = plateau(a, b, f); q.nb = q.nb + (nb - q.nb) * w; }
    for (const [a, b, db] of sh.chin || []) q.b += db * plateau(a, b, f, .05);
    if (sh.taper) {
      const [a, r, y = 0] = sh.taper, u = smooth(a, 1, f);
      q.w = q.w + (Math.min(q.w, r) - q.w) * u; q.t = q.t + (Math.min(q.t, r) - q.t) * u; q.b = q.b + (Math.min(q.b, r) - q.b) * u;
      q.y = q.y + (y - q.y) * u; q.n = q.n + (2 - q.n) * u; q.nb = q.nb + (2 - q.nb) * u;
    }
    return q;
  });
  if (ref) rows = rows.map((q, i) => { const k = plateau(sh.lock[0], sh.lock[1], q.f, .025), o = ref[i];
    return { ...q, t: q.t + (o.t - q.t) * k, y: q.y + (o.y - q.y) * k }; });
  // `cockpitFrom` [from, to, dz]: the cockpit was moved forward by dz (fraction of length); over [from, to] the top line
  // is raised to the one dz further aft, so the skin around the moved cockpit sits as it did around the old one
  // (canopy sill, rails and cockpit walls keep their heights). Only ever raises the top.
  if (sh.cockpitFrom) { const [a, b, dz] = sh.cockpitFrom, src = rows.map(q => ({ ...q }));
    rows = rows.map(q => { const k = plateau(a, b, q.f, .03); if (k <= 0) return q; const o = station(src, Math.min(1, q.f + dz));
      const top = Math.max(q.y + q.t, o.y + o.t); return { ...q, t: q.t + (top - q.y - q.t) * k }; }); }
  return rows;
}

// dorsal fillet in front of a fin: a thin wedge (flattened lathe cone) whose top edge rises from `d0` to height h at
// `d1` (the fin's root leading edge); the lower half sits inside the fuselage. Kept as an extra so it carries no fin
// insignia or tip light.
const fillet = (d0, d1, h, y) => ({ kind: 'lathe', at: [0, y, d0], prof: [[0, .01], [(d1 - d0) * .94, h], [d1 - d0 + .3, h]], scale: [.065 / h, 1, 1], seg: 12 });

// four petal airbrakes around the rear fuselage (Su-7 / Su-9 / Su-17): outline panels just proud of the skin
const airbrakes = d => [.62, -.62].map(a => ({ kind: 'box', at: [0, 0, d], size: [.035, .55, 1.0], rot: [0, 0, a], mirror: true, mat: 'paint', color: 0x8d9296, near: true, onSkin: { f: d, a, t: .02 } }));
// small air scoops on the fuselage: [[angle (rad from horizontal), distance from nose], ...]
const scoops = list => list.map(([a, d]) => ({ kind: 'box', at: [0, 0, d], size: [.16, .1, .5], rot: [0, 0, a - Math.PI / 2], mirror: true, mat: 'paint', near: true, onSkin: { f: d, a, t: .04 } }));
// pair of ventral strakes under the rear fuselage
const strake = (d, x) => ({ kind: 'box', at: [x, 0, d], size: [.04, .32, 1.6], rot: [0, 0, .25], mirror: true, mat: 'paint', onSkin: { f: d, a: -1.1, t: .12 } });
// ram-air scoop at the root of the fin (Su-17)
const finScoop = d => ({ kind: 'box', at: [0, 0, d], size: [.3, .22, .9], mat: 'paint', onSkin: { f: d, a: Math.PI / 2, t: .08 } });
// gun blister under the nose (MiG-15 / MiG-17): a flattened teardrop sunk a little into the skin
const blister = (d, a, len, r) => ({ kind: 'sphere', at: [0, 0, d], r, scale: [.8, .55, len / (2 * r)], mirror: true, mat: 'paint', near: true, onSkin: { f: d, a, t: -r * .3 } });
// short gun barrel sticking forward out of the lower nose, from d0 forward to d1
const barrel = (d0, d1, a, r = .04) => ({ kind: 'cyl', from: [0, 0, d0], to: [0, 0, d1], r, r2: r * .85, mat: 'dark', mirror: true, onSkin: { f: d0, a, t: -.03 } });
// hinged airbrake panel on the side of the rear fuselage (MiG-15 / MiG-17 / F-86)
const sideBrake = (d, a, h, len) => ({ kind: 'box', at: [0, 0, d], size: [.03, h, len], rot: [0, 0, a], mirror: true, mat: 'paint', near: true, onSkin: { f: d, a, t: .012 } });
// tail cone between twin jet pipes (Tu-128)
const tailCone = (d, len, r) => ({ kind: 'lathe', at: [0, 0, d], prof: [[0, r], [len * .6, r * .8], [len, .05]], seg: 16 });

/** Place parts flagged `onSkin` on the fuselage surface: at distance f (m) and angle a around the axis, t m proud. */
export function snapToSkin(s) {
  return (s.extras || []).map(e => {
    if (!e.onSkin) return e;
    const { f, a, t } = e.onSkin, st = station(s.body, Math.min(1, f / s.L));
    const c = Math.cos(a), sn = Math.sin(a), up = sn >= 0, p = 2 / (up ? st.n : st.nb);
    const x = st.w * Math.sign(c) * Math.abs(c) ** p, y = st.y + (up ? st.t : st.b) * Math.sign(sn) * Math.abs(sn) ** p;
    const { onSkin, ...rest } = e, px = x + c * t, py = y + sn * t;
    if (e.kind === 'cyl') return { ...rest, from: [px, py, e.from[2]], to: [e.to[0] + px - e.from[0], e.to[1] + py - e.from[1], e.to[2]] };
    return { ...rest, at: [px, py, e.at[2]] };
  });
}

export const SHAPE = {
  mig15: { cockpitFrom: [.17, .35, .0446], spine: [[.42, .66, .06, 1.8]], hump: [[.3, .12, .05]], chin: [[.04, .44, .13]], waist: [[0, .14, .16]] },
  mig17: { cockpitFrom: [.13, .30, .0755], spine: [[.42, .66, .06, 1.8]], hump: [[.3, .12, .05]], chin: [[.12, .3, .06]], waist: [[0, .14, .14]] },
  mig19: { cockpitFrom: [.12, .28, .0877], spine: [[.36, .72, .1, 1.7]], taper: [.86, .74] },
  mig23: { sect: [[.12, .34, 2.8, 3]], spine: [[.36, .62, .18, 1.6]], belly: [[.3, .8, 3]], taper: [.84, .56] },
  mig27: { sect: [[.12, .34, 2.8, 3]], spine: [[.36, .62, .18, 1.6]], belly: [[.3, .8, 3]], taper: [.84, .56] },
  mig25: { sect: [[.1, .28, 2.7, 3]], spine: [[.3, .62, .1, 2.2]], belly: [[.2, .95, 3.2]] },
  su7: { swell: [[0, .16, -.04], [.66, .12, .05]], spine: [[.44, .72, .28, 1.35]], belly: [[.35, .8, 2.6]], chin: [[.2, .4, .05]], taper: [.7, .56], lock: [.23, .47], lockRef: { spine: [[.36, .68, .16, 1.55]], taper: [.86, .66] } },
  su9: { swell: [[0, .16, -.03], [.66, .12, .04]], spine: [[.42, .7, .2, 1.55]], taper: [.72, .56], lock: [.22, .45], lockRef: { spine: [[.36, .66, .1, 1.8]], taper: [.8, .62] } },
  su15: { sect: [[.12, .32, 2.8, 2.8]], spine: [[.34, .72, .14, 1.6]], waist: [[.6, .14, .05]] },
  su17: { droop: [.2, -.14], swell: [[0, .15, -.16], [.7, .12, .08]], spine: [[.4, .76, .42, 1.3]], hump: [[.6, .12, .1]], belly: [[.35, .8, 2.6]], taper: [.84, .66], lock: [.21, .44], lockRef: { spine: [[.36, .68, .2, 1.5]], taper: [.86, .68] } },
  su24: { sect: [[.1, .28, 3, 3.2]], spine: [[.3, .7, .3, 2.2]], belly: [[.15, .9, 3.4]] },
  yak38: { spine: [[.3, .5, .12, 2.4]], belly: [[.3, .7, 3]] },
  tu128: { spine: [[.3, .76, .2, 1.8]], belly: [[.2, .85, 2.8]], swell: [[.58, .2, .05]], taper: [.86, .95], lock: [.11, .29], lockRef: { spine: [[.3, .72, .12, 2]], taper: [.9, 1.0] } },
  mig144: { spine: [[.28, .5, .1, 1.8]], belly: [[.3, .9, 3.6]] },
  su47: { spine: [[.26, .52, .14, 1.7]], belly: [[.3, .82, 3.4]], hump: [[.2, .06, .04]] },
  f86: { cockpitFrom: [.17, .38, .048], hump: [[.3, .12, .06]], chin: [[.1, .3, .05]], spine: [[.42, .68, .05, 1.9]], taper: [.68, .4, .02] },
  f100: { spine: [[.4, .72, .1, 1.7]], taper: [.86, .54] },
  f101: { spine: [[.36, .7, .12, 1.8]], belly: [[.4, .75, 3]] },
  f102: { sect: [[.1, .28, 2.4, 2.4]], spine: [[.3, .55, .12, 1.7]], waist: [[.56, .13, .2]] },
  f106: { sect: [[.1, .28, 2.4, 2.4]], spine: [[.3, .55, .12, 1.7]], waist: [[.58, .13, .17]] },
  f104: { spine: [[.34, .74, .08, 1.7]], taper: [.86, .52] },
  f105: { sect: [[.12, .32, 2.6, 2.6]], spine: [[.34, .72, .16, 1.6]], waist: [[.52, .14, .07]], belly: [[.4, .8, 3]] },
  f111: { sect: [[.1, .28, 3, 3.2]], spine: [[.3, .7, .14, 2.4]], belly: [[.25, .9, 3.6]] },
  f8: { cockpitFrom: [.12, .27, .0726], spine: [[.34, .7, .12, 1.7]], waist: [[.5, .14, .05]] },
  a4: { hump: [[.47, .1, .12]], spine: [[.38, .66, .06, 1.9]] },
  a6: { spine: [[.34, .6, .08, 2]], belly: [[.1, .5, 2.8]] },
  a7: { sect: [[.12, .34, 2.7, 3]], spine: [[.36, .7, .12, 1.7]], belly: [[.2, .7, 2.8]] },
  yf12: { sect: [[.16, .86, 1.35, 1.6]], belly: [[.15, .9, 3]] },
  yf23: { spine: [[.25, .55, .06, 1.5]] },
  f20: { spine: [[.36, .7, .18, 1.9]] },
};

// Per-type part replacements (merged over the spec): fin outlines and dorsal fillets, canopy length / sill, probes.
export const OVERRIDES = {
  mig15: { finDecalAt: .64, extrasAdd: [fillet(5.0, 6.25, .3, .48), blister(2.5, -1.15, 1.3, .17), barrel(1.45, .85, -1.05), barrel(1.55, 1.05, -1.3, .035), sideBrake(7.35, 0, .45, .75)], canopy: { zf0: 1.7, zf1: 3.5, w: .39, h: .52, bows: [.7], ySill: .678 } },
  mig17: { finDecalAt: .64, extrasAdd: [fillet(6.6, 8.20, .32, .52), blister(2.6, -1.15, 1.3, .17), barrel(1.5, .9, -1.05), barrel(1.6, 1.1, -1.3, .035), sideBrake(8.35, 0, .45, .75)], canopy: { zf0: 1.45, zf1: 3.4, w: .39, h: .52, bows: [.7], ySill: .695 } },
  mig19: { canopy: { zf0: 1.5, zf1: 3.5, w: .43, bows: [.7], ySill: .667 }, extrasAdd: [fillet(6.75, 8.35, .3, .55)] },
  mig23: { extrasAdd: [fillet(7.0, 11.00, .55, .7)], canopy: { zf0: 3.4, zf1: 6.0, w: .4, h: .42, bows: [.34, .62], ySill: .82 } },
  mig27: { canopy: { ySill: .815 }, extrasAdd: [fillet(7.4, 11.40, .55, .72)] },
  su7: { extrasAdd: [fillet(9.0, 11.60, .35, .75), ...airbrakes(14.0), ...scoops([[.62, 9.4], [.7, 12.2]]), strake(15.2, .5)], canopy: { zf0: 4.3, zf1: 7.0, w: .38, h: .42, bows: [.3, .62], ySill: .737 }, fences: [.38, .72] },
  su9: { extrasAdd: [...airbrakes(13.9)], fences: [], noseIntake: { ahead: .45, cone: [[0, .01], [.45, .24], [1.0, .38], [1.45, .4], [1.8, .34]], mat: 'paint', color: 0x7f878b },
    canopy: { zf0: 4.2, zf1: 6.6, w: .38, h: .46, bows: [.3], ySill: .718 }, stores: [{ x: 2.7, len: 2.6 }] },
  su15: { canopy: { ySill: .758 }, extrasAdd: [fillet(11.2, 13.80, .35, .7)] },
  su17: { extrasAdd: [fillet(9.8, 12.80, .4, .78), ...airbrakes(15.6), ...scoops([[.66, 10.6], [.72, 14.2]]), strake(16.6, .45), finScoop(12.15)], canopy: { zf0: 4.5, zf1: 7.2, w: .4, h: .44, bows: [.3, .62] } },
  su24: { extrasAdd: [fillet(11.0, 15.60, .6, .85)] },
  yak38: { extrasAdd: [fillet(9.4, 11.80, .35, .6)] },
  tu128: { extrasAdd: [fillet(16.0, 22.00, .7, 1.05), tailCone(28.6, 1.4, .42), ...scoops([[.95, 14.0]])], fences: [.34, .6] },
  f86: { extrasAdd: [fillet(7.0, 8.60, .3, .55), sideBrake(7.1, -.35, .48, 1.0)], canopy: { zf0: 1.9, zf1: 4.3, w: .4, h: .62, bows: [], frameless: true, ySill: .744 } },
  f100: { canopy: { zf0: 3.3, zf1: 6.1, w: .4, h: .5, bows: [.36] } },
  f101: { extrasAdd: [fillet(12.2, 14.80, .35, .6)] },
  f102: { canopy: { h: .566 } },
  f106: { canopy: { h: .567 } },
  // F-104: bullet fairing where the T-tail sits on the fin tip
  f104: { extrasAdd: [{ kind: 'lathe', at: [0, 2.86, 14.15], prof: [[0, .02], [.45, .11], [1.7, .12], [2.2, .035]], seg: 14 }], canopy: { zf0: 3.5, zf1: 5.9, w: .36, h: .46, bows: [.32, .62] } },
  f105: { extrasAdd: [fillet(11.3, 14.30, .45, .75)], canopy: { zf0: 3.7, zf1: 6.6, w: .4, h: .48, bows: [.3, .62] } },
  // F-111: quarter-cone spikes in the intakes under the wing glove
  f111: { extrasAdd: [fillet(11.4, 16.40, .7, .78), { kind: 'lathe', at: [.86, -.5, 8.0], prof: [[0, .01], [.45, .16], [.95, .27]], mirror: true, mat: 'metal', color: 0x8e959a, seg: 16 }] },
  f8: { canopy: { zf0: 2.0, zf1: 4.4, ySill: .782 }, extrasAdd: [fillet(9.6, 11.60, .3, .65)] },
  a4: { finDecalAt: .66, canopy: { zf0: 2.4, zf1: 4.5, w: .38, h: .56, bows: [.36] } },
  a7: { extrasAdd: [fillet(7.6, 9.60, .35, .68)] },
  // YF-23: the big all-moving ruddervators are near-parallelograms, LE about 40 deg, canted 50 deg
  // MiG-25: antenna fairings on the fin tips; Su-47: small ventral fins under the tail booms
  // cockpits moved forward to the side drawings (MiG-15/17/19, F-86, F-8) keep their old sill height (ySill pinned), so
  // seat, panel, interior and eye point move as one piece along the fuselage.
  // lower-profile canopies: the glass is made lower (h) and the seat sinks by the same amount (explicit sill below the
  // body's top line), so the cockpit keeps its head room; the opening is unchanged in length and width
  // (F-102 / F-106: glass only; their seat stays put, it had head room to spare and a lower eye met the skin)
  mig25: { canopy: { ySill: .71, h: .373 }, extrasAdd: [{ kind: 'lathe', at: [1.82, 4.16, 17.2], prof: [[0, .02], [.4, .08], [1.6, .09], [2.0, .03]], mirror: true, seg: 12 }] },
  su47: { ventral: { x: 1.45, y: -.5, le0: 18.7, le1: 19.6, c0: 1.8, c1: 1.0, h: .75, cant: .35, tc: .045 } },
  yf23: { fins: [{ x: 1.55, y: .45, le0: 13.5, le1: 16.2, c0: 4.6, c1: 2.2, h: 3.42, cant: .87, tc: .04, allMoving: true }] },
  // YF-12: narrow inward-canted fins with an almost unswept trailing edge
  yf12: { canopy: { ySill: .48, h: .385 }, extrasAdd: [{ ...fillet(22.8, 26.0, .55, 0), onSkin: { f: 26.0, a: -Math.PI / 2, t: 0 } }], fins: [{ x: 3.25, y: .72, le0: 24.2, le1: 26.75, c0: 4.4, c1: 2.2, h: 2.95, cant: -.26, tc: .04, allMoving: true }] },
};

/** Dorsal spine fairing that runs from the rear of the canopy, at canopy height, down to the body top at `to` (m).
 *  A flattened lathe, so the canopy itself (and the cockpit fitted to it) stays as it is. */
function spineFairing(s, o) {
  const c = s.canopy, d0 = c.zf0 + (c.zf1 - c.zf0) * (o.from ?? .72), st0 = station(s.body, d0 / s.L), st1 = station(s.body, o.to / s.L);
  const sill = st0.y + st0.t * .78, top = sill - .05 + c.h * (o.k ?? .78), base = st0.y + st0.t * .55;
  const h0 = top - base, h1 = Math.max(.05, st1.y + st1.t - base + .02), L = o.to - d0;
  return { kind: 'lathe', at: [0, base, d0], seg: 18, scale: [(o.w ?? .32) / h0, 1, 1],
    prof: [[0, h0 * .3], [.25, h0 * .97], [L * .3, h0 * .93], [L * .7, (h0 + h1) * .5], [L, h1], [L + .4, .02]] };
}

export function withShape(s) {
  const sh = SHAPE[s.id], o = OVERRIDES[s.id] ?? {};
  const { extrasAdd, ...rest } = o;
  const out = { ...s, ...rest, body: reshape(s.body, sh) };
  if (o.canopy) out.canopy = { ...s.canopy, ...o.canopy };
  if (o.finDecalAt) out.fins = (out.fins ?? []).map((f, i) => i ? f : { ...f, decalAt: o.finDecalAt });
  delete out.finDecalAt;
  if (extrasAdd) out.extras = [...(s.extras ?? []), ...extrasAdd];
  if (o.spineFairing) out.extras = [...(out.extras ?? []), spineFairing(out, o.spineFairing)];
  delete out.spineFairing;
  out.extras = snapToSkin(out);
  return out;
}
