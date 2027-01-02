import type { RadarContact, RadarView } from '../shared/radar';

// How a radar screen looks and behaves on the glass. The rules in src/shared/radar decide what is seen; this file only
// decides when a mark is painted and how it fades. A mark is painted when the beam passes it and then stays where it was,
// so targets step across the screen instead of gliding. Layouts are original drawings in the manner of each generation.

/** early: round tube. us80 / ru80: green tubes. mfd: one-colour multifunction screen. wide: colour screen. */
export type FaceKind = 'early' | 'us80' | 'ru80' | 'mfd' | 'wide';
export interface Face { kind: FaceKind; ink: string; hot: string; glass: string; bezel: string; /** seconds a mark needs to fade away */ glow: number; east: boolean; /** language of the lettering on the glass: the maker's own */ lang: 'ru' | 'zh' | 'en' }

const CHINA = /^(j(10|11|15|16|20|35)[a-z]?|h6[a-z]?)$/, WEST = new Set(['j29f', 'j35f', 'superetendard']); // names that only look Soviet or Chinese: Saab 29 and 35, Super Étendard
const isEast = (id: string) => !WEST.has(id) && /^(mig|su|yak|il|tu|j\d|h6|ye|la|i350)/.test(id);
/** search, track while scan, locked; height and distance units */
const WORDS = { ru: ['ОБЗ', 'СНП', 'АТК', 'Н', 'км'], zh: ['搜索', '跟踪', '锁定', '高', '公里'], en: ['SRCH', 'TWS', 'STT', 'ALT', 'km'] } as const;
const modeText = (f: Face, v: Pick<RadarView, 'tracks'>, locked: unknown) => WORDS[f.lang][locked ? 2 : v.tracks > 4 ? 1 : 0];
const EARLY = new Set(['f101', 'f102', 'f102a', 'f104', 'f104c', 'f105', 'f105d', 'f106', 'f106a', 'f8', 'f8e', 'j35f', 'lightningf6', 'mirage3c', 'f3h2', 'f4d1', 'f89d', 'f94c', 'f86d', 'f3d2', 'f107a']);
const WIDE_INK: Record<string, string> = { f22: '#7fe3a8', f35a: '#79d0ff', f35c: '#79d0ff', su57: '#5fd8e6', su35: '#74e0b0', j20: '#92b6ff', j35: '#92b6ff', j16: '#8fc3ff', j10c: '#8fc3ff', rafale: '#a9d97c', typhoon: '#8ad7f2', kf21: '#79d0ff' };
export function faceOf(id: string, v: Pick<RadarView, 'scan' | 'doppler' | 'tracks'>): Face { return { ...look(id, v), lang: WEST.has(id) ? 'en' : CHINA.test(id) ? 'zh' : isEast(id) ? 'ru' : 'en' }; }
function look(id: string, v: Pick<RadarView, 'scan' | 'doppler' | 'tracks'>): Omit<Face, 'lang'> {
  const east = isEast(id);
  if (v.scan === 2 || id === 'su35' || id === 'typhoon') return { kind: 'wide', ink: WIDE_INK[id] ?? (east ? '#62d2ea' : '#7fdcc4'), hot: '#ffffff', glass: '#04111b', bezel: '#20272d', glow: 6, east };
  if (v.scan === 1 || (v.doppler && v.tracks >= 4)) return { kind: 'mfd', ink: east ? '#a5e88a' : '#6dff8f', hot: '#f2fff0', glass: '#050a07', bezel: east ? '#39433f' : '#25292b', glow: 5, east };
  if (v.doppler) return { kind: east ? 'ru80' : 'us80', ink: '#55f58d', hot: '#deffe8', glass: '#03180d', bezel: east ? '#4d6b69' : '#2c2f30', glow: 4.5, east };
  if (id === 'f4e' || id === 'f5e') return { kind: 'us80', ink: '#79f59a', hot: '#eafff0', glass: '#06180c', bezel: '#2c2f30', glow: 4, east };
  return { kind: 'early', ink: east || !EARLY.has(id) ? '#ffb24a' : '#8bf07a', hot: '#fff3cf', glass: east || !EARLY.has(id) ? '#1d1003' : '#081a06', bezel: east ? '#56706c' : '#303233', glow: 3.6, east };
}

export interface Paint { id: number; az: number; el: number; d: number; closing: number; state: 1 | 2 | 3; t: number; bright: number; trail: { az: number; d: number; t: number }[]; gone: number }

/** Remembers what the beam last painted. */
export class PaintBook {
  readonly marks = new Map<number, Paint>();
  private last = 0;
  update(v: RadarView, now: number) {
    const F = Math.max(.4, v.framePeriodS), from = Math.min(this.last, v.sweepDeg) - 5, to = Math.max(this.last, v.sweepDeg) + 5;
    this.last = v.sweepDeg;
    const live = new Set<number>();
    for (const q of v.contacts) {
      live.add(q.id);
      const m = this.marks.get(q.id), age = m ? now - m.t : 1e9;
      const beam = v.scan >= 2 || (q.azDeg >= from && q.azDeg <= to);
      // a held target is looked at again several times a second; the others wait for the beam
      const due = q.state === 3 ? age > .2 : q.ageS > .25 ? false : beam ? age > F * .4 && (v.scan < 2 || age > F * (.85 + (q.id % 5) * .06)) : age > F * 2.2;
      if (m && !due) { m.state = q.state; m.gone = 0; continue; }
      if (!m && q.ageS > .6) continue;
      this.paint(q, m, now);
    }
    for (const [id, m] of this.marks) {
      if (live.has(id)) continue;
      m.gone ||= now;
      if (now - m.gone > 1.6) this.marks.delete(id);
    }
  }
  private paint(q: RadarContact, m: Paint | undefined, now: number) {
    if (!m) { this.marks.set(q.id, { id: q.id, az: q.azDeg, el: q.elDeg, d: q.distM, closing: q.closingMs, state: q.state, t: now, bright: 1, trail: [], gone: 0 }); return; }
    const p = m.trail[0];
    if (!p || now - p.t > .8) { m.trail.unshift({ az: m.az, d: m.d, t: m.t }); if (m.trail.length > 3) m.trail.pop(); }
    m.az = q.azDeg; m.el = q.elDeg; m.d = q.distM; m.closing = q.closingMs; m.state = q.state; m.t = now; m.gone = 0;
  }
  clear() { this.marks.clear(); }
}

/** Own height (m), bank (radians, right wing down positive) and a function that gives a mark's height. */
export interface OwnAttitude { bank: number; pitch: number; heading: number; heightOf(az: number, el: number, d: number): number }
export interface FaceInput {
  v: RadarView; face: Face; marks: Paint[]; now: number; own: OwnAttitude; jamAz: number[]; ownJam: boolean;
  w: number; h: number; name(id: number): string;
}
type Ctx = CanvasRenderingContext2D;
const RAD = Math.PI / 180, JAM = '#ffe45c', FOE = '#ff6a55';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const speck = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Draws one screen; returns where each target ended up, for taps. */
/** `bare`: only the picture, for a screen that already has its frame (cockpit board). */
export function drawFace(c: Ctx, p: FaceInput, bare = false): { id: number; x: number; y: number }[] {
  const { w, h, face } = p, tiny = w < 132;
  c.globalAlpha = 1; c.setLineDash([]); c.textBaseline = 'middle';
  if (!bare) { round(c, 0, 0, w, h, 9); c.fillStyle = face.bezel; c.fill();
  c.strokeStyle = '#ffffff26'; c.lineWidth = 1; c.stroke(); }
  const pad = bare ? 0 : face.kind === 'mfd' ? (tiny ? 8 : 14) : face.kind === 'wide' ? 4 : tiny ? 6 : 10;
  const x = pad, y = pad, gw = w - pad * 2, gh = h - pad * 2;
  return face.kind === 'early' ? early(c, p, x, y, gw, gh) : face.kind === 'us80' ? scopeB(c, p, x, y, gw, gh, false)
    : face.kind === 'ru80' ? scopeRu(c, p, x, y, gw, gh) : face.kind === 'mfd' ? mfd(c, p, x, y, gw, gh, pad) : wide(c, p, x, y, gw, gh);
}

function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
/** 1 just painted, 0 gone. Old tubes fall off quickly and leave a long weak tail. */
function glow(p: FaceInput, m: Paint) {
  if (m.state === 3) return 1;
  const k = clamp(1 - (p.now - m.t) / Math.max(p.face.glow, p.v.framePeriodS * 1.7), 0, 1);
  return .16 + .84 * (p.face.kind === 'wide' ? Math.sqrt(k) : k * k);
}
/** A mark the set can no longer see: it blinks as an outline, then goes. */
const lost = (p: FaceInput, m: Paint) => m.gone > 0 || (m.state > 1 && p.now - m.t > Math.max(1.2, p.v.framePeriodS * 1.5));
const blinkOff = (p: FaceInput) => p.now % .4 > .24;
function noise(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number, n: number) {
  const step = Math.floor(p.now * 9); c.fillStyle = p.face.ink;
  // ground clutter grows when the nose is down, more so on sets that cannot look down
  const down = clamp(-p.own.pitch * 2.2, 0, 1) * (p.v.doppler ? .35 : 1.6), total = Math.round(n * (1 + down * 3));
  for (let i = 0; i < total; i++) {
    const a = speck(step * 31 + i * 1.7), b = speck(step * 17 + i * 3.1), low = i >= n;
    c.globalAlpha = .1 + .22 * speck(i + step); c.fillRect(x + a * w, low ? y + h * (.45 + .55 * b) : y + b * h, 1.2, 1.2);
  }
  c.globalAlpha = 1;
}
const kmText = (m: number, dec = 1) => (m / 1000).toFixed(dec);

// --------------------------------------------------------------------------------------- early round tube
function early(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number) {
  const { v, face, now } = p, r = Math.min(w, h) / 2, cx = x + w / 2, cy = y + h / 2, out: { id: number; x: number; y: number }[] = [];
  // rubber hood and screws
  c.fillStyle = '#0a0b0b'; c.beginPath(); c.arc(cx, cy, r + 2, 0, 7); c.fill();
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { c.fillStyle = '#b7bdb9'; c.beginPath(); c.arc(cx + sx * (w / 2 - 4), cy + sy * (h / 2 - 4), 2.4, 0, 7); c.fill(); c.strokeStyle = '#343b39'; c.beginPath(); c.moveTo(cx + sx * (w / 2 - 4) - 1.7, cy + sy * (h / 2 - 4) - 1); c.lineTo(cx + sx * (w / 2 - 4) + 1.7, cy + sy * (h / 2 - 4) + 1); c.stroke(); }
  const g = c.createRadialGradient(cx, cy, r * .1, cx, cy, r); g.addColorStop(0, face.glass); g.addColorStop(1, '#000');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r - 2, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, r - 2, 0, 7); c.clip();
  noise(c, p, cx - r, cy - r, r * 2, r * 2, 34);
  // B-scope on a round tube: left-right is bearing, up is distance
  const sx = (az: number) => cx + clamp(az / v.halfAzDeg, -1.1, 1.1) * r * .7, sy = (d: number) => cy + r * .72 - clamp(d / v.rangeM, 0, 1.05) * r * 1.42;
  c.strokeStyle = face.ink; c.globalAlpha = .24; c.lineWidth = 1;
  for (const q of [0, .25, .5, .75, 1]) { c.beginPath(); c.moveTo(cx - r * .7, sy(q * v.rangeM)); c.lineTo(cx + r * .7, sy(q * v.rangeM)); c.stroke(); }
  c.beginPath(); c.moveTo(cx, cy - r * .7); c.lineTo(cx, cy + r * .72); c.stroke();
  // the beam: a soft bright column with a tail behind it
  const locked = p.marks.find(m => m.state === 3), bx = sx(v.sweepDeg);
  if (!locked) {
    const wide = r * .3, grd = c.createLinearGradient(bx - wide, 0, bx + wide, 0); grd.addColorStop(0, face.ink + '00'); grd.addColorStop(.5, face.ink + '66'); grd.addColorStop(1, face.ink + '00');
    c.globalAlpha = .8; c.fillStyle = grd; c.fillRect(bx - wide, cy - r, wide * 2, r * 2);
  }
  jam(c, p, az => sx(az), cy - r, r * 2);
  for (const m of p.marks) {
    const k = glow(p, m), mx = sx(m.az), my = sy(m.d); out.push({ id: m.id, x: mx, y: my });
    if (lost(p, m) && blinkOff(p)) continue;
    c.globalAlpha = k; c.strokeStyle = m.state === 3 ? face.hot : face.ink; c.lineCap = 'round'; c.shadowColor = face.ink; c.shadowBlur = 7;
    // echo as a fat smeared bar; a held target gets the two range wings
    c.lineWidth = 3; c.beginPath(); c.moveTo(mx - 6, my); c.quadraticCurveTo(mx, my - 1.6, mx + 6, my); c.stroke();
    if (m.state === 3) { c.lineWidth = 1.5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(mx + s * 10, my); c.lineTo(mx + s * 17, my); c.moveTo(mx + s * 10, my - 4); c.lineTo(mx + s * 10, my + 4); c.stroke(); } }
    else if (m.state === 2) { c.lineWidth = 1.2; c.beginPath(); c.moveTo(mx, my - 5); c.lineTo(mx, my + 5); c.stroke(); }
    c.shadowBlur = 0; c.lineCap = 'butt';
  }
  horizon(c, p, cx, cy, r * .55, face.ink, .5);
  // glass shine and dark rim
  const s = c.createRadialGradient(cx, cy, r * .62, cx, cy, r); s.addColorStop(0, '#0000'); s.addColorStop(1, '#000d'); c.globalAlpha = 1; c.fillStyle = s; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  c.globalAlpha = .1; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx - r * .3, cy - r * .5, r * .5, r * .2, -.5, 0, 7); c.fill();
  c.restore();
  return out;
}

// --------------------------------------------------------------------------------------- western green tube
function scopeB(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number, inner: boolean) {
  const { v, face } = p, out: { id: number; x: number; y: number }[] = [], tiny = w < 120;
  c.fillStyle = face.glass; round(c, x, y, w, h, inner ? 2 : 12); c.fill();
  c.save(); round(c, x, y, w, h, inner ? 2 : 12); c.clip();
  if (!inner) noise(c, p, x, y, w, h, 20);
  const l = x + (tiny ? 5 : 8), r = x + w - (tiny ? 16 : 22), t = y + (tiny ? 13 : 16), b = y + h - (tiny ? 12 : 16);
  const sx = (az: number) => l + (clamp(az / v.halfAzDeg, -1.04, 1.04) + 1) / 2 * (r - l), sy = (d: number) => b - clamp(d / v.rangeM, 0, 1.02) * (b - t);
  c.strokeStyle = face.ink; c.lineWidth = 1; c.globalAlpha = .55; c.strokeRect(l, t, r - l, b - t); c.globalAlpha = .2;
  for (const q of [.25, .5, .75]) { c.beginPath(); c.moveTo(l, b - q * (b - t)); c.lineTo(r, b - q * (b - t)); c.stroke(); c.beginPath(); c.moveTo(l + q * (r - l), t); c.lineTo(l + q * (r - l), b); c.stroke(); }
  // beam position: a line on the tube, a caret below and an elevation caret at the left
  const locked = p.marks.find(m => m.state === 3), bx = sx(locked ? locked.az : v.sweepDeg);
  if (!locked) { const dir = c.createLinearGradient(bx - 14, 0, bx + 14, 0); dir.addColorStop(0, face.ink + '00'); dir.addColorStop(.5, face.ink + '40'); dir.addColorStop(1, face.ink + '00'); c.globalAlpha = 1; c.fillStyle = dir; c.fillRect(bx - 14, t, 28, b - t); }
  c.globalAlpha = 1; c.fillStyle = face.ink; tri(c, bx, b + 7, 4, -1);
  const ey = (t + b) / 2 - clamp(((locked?.el ?? Math.sin(p.now * .9) * v.halfElDeg * .5) / Math.max(1, v.halfElDeg)), -1, 1) * (b - t) / 2; c.beginPath(); c.moveTo(l - 5, ey - 3); c.lineTo(l, ey); c.lineTo(l - 5, ey + 3); c.stroke();
  horizon(c, p, (l + r) / 2, (t + b) / 2, (r - l) * .3, face.ink, .7);
  jam(c, p, sx, t, b - t);
  text(c, face, tiny);
  for (const m of p.marks) {
    const k = glow(p, m), mx = sx(m.az), my = sy(m.d), s = tiny ? 2.6 : 3.4; out.push({ id: m.id, x: mx, y: my });
    if (lost(p, m) && blinkOff(p)) continue;
    c.strokeStyle = c.fillStyle = m.state === 3 ? face.hot : face.ink;
    m.trail.forEach((o, i) => { if (m.state !== 1) return; c.globalAlpha = k * .3 / (i + 1); c.fillRect(sx(o.az) - s, sy(o.d) - s * .6, s * 2, s * 1.2); });
    c.globalAlpha = k;
    if (m.state === 1) c.fillRect(mx - s, my - s * .7, s * 2, s * 1.4);
    else if (m.state === 2) { c.strokeRect(mx - s * 1.2, my - s * 1.2, s * 2.4, s * 2.4); vector(c, m, mx, my, s); label(c, p, m, mx, my, r); }
    else { c.lineWidth = 1.5; diamond(c, mx, my, s * 1.6); c.stroke(); c.globalAlpha = .55; c.beginPath(); c.moveTo(mx, t); c.lineTo(mx, my - s * 2.2); c.moveTo(mx, my + s * 2.2); c.lineTo(mx, b); c.stroke(); c.globalAlpha = 1; vector(c, m, mx, my, s); label(c, p, m, mx, my, r); shootCue(c, p, r, t, b, sy); }
  }
  c.globalAlpha = 1; text(c, face, tiny); c.fillStyle = face.ink;
  c.textAlign = 'right'; c.fillText(kmText(v.rangeM, 0), x + w - 3, t + 4); c.fillText(kmText(v.rangeM / 2, 0), x + w - 3, (t + b) / 2);
  c.textAlign = 'left'; c.fillText(locked ? 'STT' : v.tracks > 1 ? 'TWS' : 'SRCH', x + (tiny ? 6 : 10), y + (tiny ? 7 : 8));
  readout(c, p, locked, x + w - (inner ? 10 : 14), y + (tiny ? 7 : 8));
  scan(c, p, x, y, w, h); c.restore();
  return out;
}

// --------------------------------------------------------------------------------------- eastern green tube
function scopeRu(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number) {
  const { v, face } = p, out: { id: number; x: number; y: number }[] = [], tiny = w < 120;
  c.fillStyle = face.glass; round(c, x, y, w, h, 18); c.fill(); c.save(); round(c, x, y, w, h, 18); c.clip(); noise(c, p, x, y, w, h, 18);
  const l = x + (tiny ? 20 : 27), r = x + w - 7, t = y + (tiny ? 15 : 19), b = y + h - (tiny ? 19 : 24), locked = p.marks.find(m => m.state === 3);
  const sx = (az: number) => l + (clamp(az / v.halfAzDeg, -1.03, 1.03) + 1) / 2 * (r - l), sy = (d: number) => b - clamp(d / v.rangeM, 0, 1.02) * (b - t);
  c.strokeStyle = c.fillStyle = face.ink; c.globalAlpha = .9; c.lineWidth = 1.2;
  // range ladder at the left, no grid across the glass
  c.beginPath(); c.moveTo(l - 4, t); c.lineTo(l - 4, b); c.stroke(); text(c, face, tiny); c.textAlign = 'right';
  for (let i = 0; i <= 10; i++) { const yy = b - i / 10 * (b - t), big = i % 5 === 0; c.beginPath(); c.moveTo(l - 4, yy); c.lineTo(l - (big ? 10 : 7), yy); c.stroke(); if (big) c.fillText(kmText(v.rangeM * i / 10, 0), l - 11, yy); }
  // scanned zone: a bar under the picture with the beam running in it
  c.globalAlpha = .5; c.strokeRect(l, b + 6, r - l, 4); c.globalAlpha = 1; const bx = sx(locked ? locked.az : v.sweepDeg); c.fillRect(bx - 5, b + 6, 10, 4);
  c.globalAlpha = .13; c.fillRect(bx - 2, t, 4, b - t); c.globalAlpha = .35; c.setLineDash([1, 5]); c.beginPath(); c.moveTo((l + r) / 2, t); c.lineTo((l + r) / 2, b); c.stroke(); c.setLineDash([]);
  planeMark(c, p, (l + r) / 2, (t + b) / 2, tiny ? 15 : 22, face.ink);
  jam(c, p, sx, t, b - t);
  for (const m of p.marks) {
    const k = glow(p, m), mx = sx(m.az), my = sy(m.d); out.push({ id: m.id, x: mx, y: my });
    if (lost(p, m) && blinkOff(p)) continue;
    c.globalAlpha = k; c.strokeStyle = c.fillStyle = m.state === 3 ? face.hot : face.ink; c.lineWidth = 1.6;
    // echo as short stacked dashes; a tracked one gets corner marks, a held one a ring on the ladder
    for (let i = 0; i < (m.state === 1 ? 1 : 2); i++) { c.beginPath(); c.moveTo(mx - 5, my + i * 3); c.lineTo(mx + 5, my + i * 3); c.stroke(); }
    if (m.state === 2) { c.lineWidth = 1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(mx + s * 5, my - 5); c.lineTo(mx + s * 8, my - 5); c.lineTo(mx + s * 8, my + 8); c.lineTo(mx + s * 5, my + 8); c.stroke(); } }
    if (m.state === 3) { c.beginPath(); c.arc(mx, my + 1.5, 9, 0, 7); c.stroke(); tri(c, l - 5, my, 5, 0); shootCue(c, p, l - 4, t, b, sy); }
  }
  c.globalAlpha = 1; text(c, face, tiny); c.fillStyle = face.ink; c.textAlign = 'left'; c.fillText(WORDS[face.lang][locked ? 2 : 0], x + 9, y + (tiny ? 8 : 10));
  readout(c, p, locked, x + w - 14, y + (tiny ? 8 : 10));
  if (locked) { c.textAlign = 'center'; c.fillStyle = face.hot; c.fillText(WORDS[face.lang][3] + ' ' + kmText(p.own.heightOf(locked.az, locked.el, locked.d)), (l + r) / 2, b + (tiny ? 14 : 17)); }
  scan(c, p, x, y, w, h); c.restore();
  return out;
}

// --------------------------------------------------------------------------------------- one-colour multifunction screen
function mfd(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number, pad: number) {
  const { face, v } = p;
  // keys around the frame
  for (let i = 0; i < 5; i++) for (const side of [0, 1, 2, 3]) {
    const q = (i + .5) / 5, kw = Math.min(16, w / 9), kh = pad * .55; c.fillStyle = '#0b0d0e'; c.strokeStyle = '#7d868a66'; c.lineWidth = .8;
    const [kx, ky, a, b] = side === 0 ? [x + q * w - kw / 2, pad * .22, kw, kh] : side === 1 ? [x + q * w - kw / 2, y + h + pad * .22, kw, kh] : side === 2 ? [pad * .22, y + q * h - kw / 2, kh, kw] : [x + w + pad * .22, y + q * h - kw / 2, kh, kw];
    round(c, kx, ky, a, b, 1.5); c.fill(); c.stroke();
  }
  if (!face.east) { const out = scopeB(c, p, x, y, w, h, true); return out; }
  // eastern sets show a fan from the nose with labelled arcs
  c.fillStyle = face.glass; c.fillRect(x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const out = fan(c, p, x + 2, y + 14, w - 4, h - 26, face.ink, face.hot);
  const tiny = w < 120, locked = p.marks.find(m => m.state === 3); text(c, face, tiny); c.fillStyle = face.ink; c.globalAlpha = 1; c.textAlign = 'left'; c.fillText(modeText(face, v, locked), x + 4, y + 8);
  readout(c, p, locked, x + w - 10, y + 8); if (!locked) { c.textAlign = 'right'; c.fillText(kmText(v.rangeM, 0), x + w - 10, y + 8); }
  scan(c, p, x, y, w, h); c.restore();
  return out;
}

// --------------------------------------------------------------------------------------- colour screen
function wide(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number) {
  const { face, v } = p, tiny = w < 130, locked = p.marks.find(m => m.state === 3);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#071a27'); g.addColorStop(1, '#030a11'); c.fillStyle = g; round(c, x, y, w, h, 6); c.fill();
  c.save(); round(c, x, y, w, h, 6); c.clip();
  const out = fan(c, p, x + 2, y + 15, w - 4, h - 30, face.ink, face.hot);
  // room left above a flat fan: side view, distance across and height up
  const R = Math.min(h - 33, (w / 2 - 4) / (v.halfAzDeg > 90 ? 1 : Math.sin(v.halfAzDeg * RAD))), free = h - 30 - R - 10;
  if (free > 26 && v.halfAzDeg <= 90) side(c, p, x + (tiny ? 14 : 18), y + (tiny ? 17 : 20), w - (tiny ? 20 : 26), Math.min(48, free - 4));
  text(c, face, tiny); c.globalAlpha = 1; c.fillStyle = '#0d2d3f'; c.fillRect(x, y, w, tiny ? 12 : 14); c.fillStyle = face.ink; c.textAlign = 'left';
  c.fillText(face.lang === 'en' ? locked ? 'TRK' : 'TWS' : WORDS[face.lang][locked ? 2 : 1], x + 5, y + (tiny ? 7 : 8)); c.textAlign = 'center'; c.fillText(headingText(p.own.heading), x + w / 2, y + (tiny ? 7 : 8)); c.textAlign = 'right'; c.fillText(kmText(v.rangeM, 0) + ' ' + WORDS[face.lang][4], x + w - 19, y + (tiny ? 7 : 8));
  if (locked) {
    const n = p.name(locked.id); c.textAlign = 'left'; c.fillStyle = FOE; c.fillText(n, x + 5, y + h - 8, w * .42);
    c.textAlign = 'right'; c.fillStyle = '#fff'; c.fillText(`${kmText(locked.d)}  ${kmText(p.own.heightOf(locked.az, locked.el, locked.d))}▲  ${Math.round(locked.closing)}`, x + w - 5, y + h - 8, w * .55);
  }
  c.restore();
  return out;
}

/** Side view: own aircraft at the left, sea level at the bottom, 15 km at the top, and the slice of sky the beam covers. */
function side(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number) {
  const { v, face } = p, top = 15000, X = (d: number) => x + clamp(d / v.rangeM, 0, 1) * w, Y = (m: number) => y + h - clamp(m / top, 0, 1) * h, me = p.own.heightOf(0, 0, 0);
  c.fillStyle = face.ink; c.strokeStyle = face.ink; c.lineWidth = 1; c.globalAlpha = .07; c.fillRect(x, y, w, h);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.globalAlpha = .12; c.beginPath(); c.moveTo(x, Y(me));
  for (const e of [v.halfElDeg, -v.halfElDeg]) c.lineTo(x + w, y + h - (me + Math.tan((e * RAD) + p.own.pitch) * v.rangeM) / top * h); c.closePath(); c.fill(); c.restore();
  c.globalAlpha = .45; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
  text(c, face, p.w < 170); c.textAlign = 'right'; c.globalAlpha = .7; for (const q of [0, 5, 10, 15]) { c.beginPath(); c.moveTo(x - 2, Y(q * 1000)); c.lineTo(x, Y(q * 1000)); c.stroke(); } c.fillText('15', x - 3, y + 3); c.fillText('0', x - 3, y + h - 2);
  c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(x - 1, Y(me) - 1, 5, 2);
  for (const m of p.marks) { if (m.state === 1 || (lost(p, m) && blinkOff(p))) continue; c.globalAlpha = glow(p, m); c.fillStyle = m.state === 3 ? '#fff' : FOE; c.fillRect(X(m.d) - 1.5, Y(p.own.heightOf(m.az, m.el, m.d)) - 1.5, 3.5, 3.5); }
  c.globalAlpha = 1;
}

/** Fan seen from above: own aircraft at the point, as wide as this radar really looks. */
function fan(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number, ink: string, hot: string) {
  const { v, face } = p, out: { id: number; x: number; y: number }[] = [], colour = face.kind === 'wide', tiny = w < 120;
  const A = Math.min(170, v.halfAzDeg) * RAD, back = Math.max(0, -Math.cos(A)), R = Math.min((h - 3) / (1 + back), (w / 2 - 2) / (A > Math.PI / 2 ? 1 : Math.sin(A)));
  const cx = x + w / 2, cy = y + h - R * back - 2, at = (az: number, d: number): [number, number] => { const q = clamp(d / v.rangeM, 0, 1.02) * R; return [cx + Math.sin(az * RAD) * q, cy - Math.cos(az * RAD) * q]; };
  const sector = (r: number) => { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, -Math.PI / 2 - A, -Math.PI / 2 + A); c.closePath(); };
  c.globalAlpha = colour ? .16 : .07; c.fillStyle = ink; sector(R); c.fill();
  c.strokeStyle = ink; c.lineWidth = 1; c.globalAlpha = .7; sector(R); c.stroke();
  c.globalAlpha = .32; text(c, face, tiny); c.textAlign = 'left'; c.fillStyle = ink;
  for (const q of [1 / 3, 2 / 3]) { c.beginPath(); c.arc(cx, cy, R * q, -Math.PI / 2 - A, -Math.PI / 2 + A); c.stroke(); c.globalAlpha = .75; c.fillText(kmText(v.rangeM * q, 0), cx + 2, cy - R * q - 4); c.globalAlpha = .32; }
  // compass ticks turn with the aircraft
  const hd = p.own.heading / RAD; for (let q = 0; q < 360; q += 10) { let a = ((q - hd + 540) % 360) - 180; if (Math.abs(a) > v.halfAzDeg) continue; a = a * RAD - Math.PI / 2; const len = q % 30 ? 2.5 : 5; c.globalAlpha = .8; c.beginPath(); c.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(cx + Math.cos(a) * (R - len), cy + Math.sin(a) * (R - len)); c.stroke(); }
  // turning beam on a passive array, a faint flicker of short beams on an active one
  c.save(); sector(R); c.clip(); c.fillStyle = ink;
  if (v.scan < 2) { const a = v.sweepDeg * RAD - Math.PI / 2; for (let i = 5; i > 0; i--) { c.globalAlpha = .06; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a - i * .03, a + i * .03); c.fill(); } }
  else { const n = Math.floor(p.now * 14); for (let i = 0; i < 3; i++) { const a = (speck(n + i * 7) * 2 - 1) * A - Math.PI / 2; c.globalAlpha = .07; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a - .05, a + .05); c.fill(); } }
  for (const az of p.jamAz) { const a = az * RAD - Math.PI / 2; c.globalAlpha = .4; c.fillStyle = JAM; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a - .05, a + .05); c.fill(); }
  if (v.weapon && v.weapon.maxM < v.rangeM) { c.globalAlpha = .75; c.strokeStyle = hot; c.setLineDash([2, 4]); c.beginPath(); c.arc(cx, cy, R * v.weapon.maxM / v.rangeM, -Math.PI / 2 - A, -Math.PI / 2 + A); c.stroke(); c.setLineDash([]); }
  c.restore();
  for (const m of p.marks) {
    const k = glow(p, m), [mx, my] = at(m.az, m.d), s = tiny ? 3 : 3.8, col = colour ? FOE : m.state === 3 ? hot : ink; out.push({ id: m.id, x: mx, y: my });
    if (lost(p, m) && blinkOff(p)) continue;
    c.strokeStyle = c.fillStyle = col; c.lineWidth = 1.4;
    m.trail.forEach((o, i) => { const [tx, ty] = at(o.az, o.d); c.globalAlpha = k * .45 / (i + 1); c.beginPath(); c.arc(tx, ty, 1.2, 0, 7); c.fill(); });
    c.globalAlpha = k;
    if (m.state === 1) { c.beginPath(); if (colour) { c.arc(mx, my, s * .9, 0, 7); c.stroke(); } else { c.moveTo(mx - s, my); c.lineTo(mx + s, my); c.stroke(); } continue; }
    // tracked: arrowhead along the way it moves (from the last painted places), else along its closing sign
    const o = m.trail[m.trail.length - 1]; let dir = m.closing >= 0 ? Math.atan2(cy - my, cx - mx) : Math.atan2(my - cy, mx - cx);
    if (o) { const [ox, oy] = at(o.az, o.d); if (Math.hypot(mx - ox, my - oy) > 2) dir = Math.atan2(my - oy, mx - ox); }
    c.beginPath(); c.moveTo(mx + Math.cos(dir) * s * 1.6, my + Math.sin(dir) * s * 1.6); c.lineTo(mx + Math.cos(dir + 2.5) * s * 1.3, my + Math.sin(dir + 2.5) * s * 1.3); c.lineTo(mx + Math.cos(dir - 2.5) * s * 1.3, my + Math.sin(dir - 2.5) * s * 1.3); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(dir) * s * 4, my + Math.sin(dir) * s * 4); c.stroke();
    if (m.state === 3) { c.strokeStyle = colour ? '#fff' : hot; c.strokeRect(mx - s * 2.3, my - s * 2.3, s * 4.6, s * 4.6); c.globalAlpha = .4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(mx, my); c.stroke(); }
    c.globalAlpha = k; label(c, p, m, mx + 3, my, x + w);
  }
  c.globalAlpha = 1; c.strokeStyle = colour ? '#fff' : ink; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx, cy - 6); c.lineTo(cx, cy + 3); c.moveTo(cx - 5, cy - 1); c.lineTo(cx + 5, cy - 1); c.moveTo(cx - 2.5, cy + 3); c.lineTo(cx + 2.5, cy + 3); c.stroke();
  return out;
}

// --------------------------------------------------------------------------------------- small shared marks
function text(c: Ctx, f: Face, tiny: boolean) { c.font = `${f.kind === 'wide' ? 600 : 700} ${tiny ? 8 : 10}px ${f.kind === 'wide' ? 'system-ui, sans-serif' : 'ui-monospace, Consolas, monospace'}`; }
function tri(c: Ctx, x: number, y: number, s: number, dir: number) { c.beginPath(); if (dir) { c.moveTo(x, y - s * .9); c.lineTo(x + s, y + s * .7); c.lineTo(x - s, y + s * .7); } else { c.moveTo(x, y); c.lineTo(x - s, y - s * .8); c.lineTo(x - s, y + s * .8); } c.fill(); }
function diamond(c: Ctx, x: number, y: number, s: number) { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); }
/** Line out of a tracked mark: down while it closes, up while it runs away. */
function vector(c: Ctx, m: Paint, x: number, y: number, s: number) { const d = m.closing >= 0 ? 1 : -1, len = clamp(Math.abs(m.closing) / 60, 2, 10); c.beginPath(); c.moveTo(x, y + d * s * 1.3); c.lineTo(x, y + d * (s * 1.3 + len)); c.stroke(); }
/** Height beside a tracked mark, in the units of that side. */
function label(c: Ctx, p: FaceInput, m: Paint, x: number, y: number, right: number) {
  const hgt = Math.max(0, p.own.heightOf(m.az, m.el, m.d)), s = p.face.east ? kmText(hgt) : String(Math.round(hgt * 3.281 / 1000)).padStart(2, '0'); text(c, p.face, p.w < 170);
  const flip = x + 26 > right; c.textAlign = flip ? 'right' : 'left'; c.fillText(s, x + (flip ? -8 : 8), y - 5);
}
function readout(c: Ctx, p: FaceInput, m: Paint | undefined, x: number, y: number) {
  c.textAlign = 'right'; c.fillStyle = p.ownJam ? JAM : p.face.hot;
  if (m) c.fillText(`${kmText(m.d)} ${m.closing >= 0 ? '+' : ''}${Math.round(m.closing)}`, x, y); else if (p.ownJam) c.fillText('ECM', x, y);
}
/** Bracket on the range ladder: where the selected missile reaches. */
function shootCue(c: Ctx, p: FaceInput, x: number, t: number, b: number, sy: (d: number) => number) {
  const q = p.v.weapon; if (!q) return; const a = clamp(sy(q.maxM), t, b), z = clamp(sy(q.minM), t, b);
  c.globalAlpha = q.inRange && p.now % .5 < .3 ? 1 : .6; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 5, a); c.lineTo(x, a); c.lineTo(x, z); c.lineTo(x - 5, z); c.stroke(); c.globalAlpha = 1;
}
function horizon(c: Ctx, p: FaceInput, x: number, y: number, r: number, ink: string, a: number) {
  c.save(); c.translate(x, y); c.rotate(-p.own.bank); c.translate(0, clamp(p.own.pitch, -.6, .6) * r); c.globalAlpha = a; c.strokeStyle = ink; c.lineWidth = 1;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .3, 0); c.lineTo(s * r, 0); c.lineTo(s * r, 4); c.stroke(); } c.restore();
}
/** Eastern attitude: the little aircraft banks, the horizon stays level. */
function planeMark(c: Ctx, p: FaceInput, x: number, y: number, r: number, ink: string) {
  c.globalAlpha = .55; c.strokeStyle = ink; c.lineWidth = 1; c.save(); c.translate(x, y); c.rotate(p.own.bank); c.beginPath(); c.moveTo(-r, 0); c.lineTo(-3, 0); c.moveTo(3, 0); c.lineTo(r, 0); c.moveTo(0, -3); c.lineTo(0, -8); c.stroke(); c.beginPath(); c.arc(0, 0, 3, 0, 7); c.stroke(); c.restore(); c.globalAlpha = 1;
}
function jam(c: Ctx, p: FaceInput, sx: (az: number) => number, y: number, h: number) { for (const az of p.jamAz) { const x = sx(az); c.fillStyle = JAM; for (let i = 0; i < 9; i++) { c.globalAlpha = .15 + .35 * speck(i + Math.floor(p.now * 12)); c.fillRect(x - 5 + speck(i * 3 + p.now) * 8, y + h * i / 9, 3, h / 9); } } c.globalAlpha = 1; }
function scan(c: Ctx, p: FaceInput, x: number, y: number, w: number, h: number) { if (p.face.kind === 'mfd') return; c.globalAlpha = .13; c.fillStyle = '#000'; for (let i = y; i < y + h; i += 3) c.fillRect(x, i, w, 1); c.globalAlpha = 1; }
const headingText = (r: number) => String(Math.round(((r / RAD) % 360 + 360) % 360) % 360).padStart(3, '0') + '°';

/** Warning dial: own aircraft in the middle, up is the nose. Old sets only light the quarter the signal comes from. */
export function drawWarner(c: Ctx, v: RadarView, face: Face, s: number, now: number) {
  const r = s / 2, blink = now % .4 < .22, quick = now % .2 < .11; c.globalAlpha = 1; c.setLineDash([]);
  c.fillStyle = face.bezel; c.beginPath(); c.arc(r, r, r - .5, 0, 7); c.fill(); c.fillStyle = '#050a08'; c.beginPath(); c.arc(r, r, r - 4, 0, 7); c.fill();
  const ink = face.kind === 'wide' ? '#7fd7e6' : face.kind === 'early' ? '#ffc15c' : '#6dff8f'; c.strokeStyle = ink; c.globalAlpha = .4; c.lineWidth = 1;
  if (face.kind === 'early' || face.kind === 'ru80') {
    const hits = [0, 0, 0, 0]; for (const w of v.warnings) { const q = ((Math.floor((w.azDeg + 360) / 90)) % 4); hits[q] = Math.max(hits[q], w.kind); }
    hits.forEach((k, i) => { const a = i * Math.PI / 2 - Math.PI / 2; const on = k === 1 ? true : k === 2 ? blink : k === 3 ? quick : false; c.globalAlpha = on ? 1 : .22; c.fillStyle = on ? (k > 1 ? '#ff4b38' : '#ffc15c') : '#59544a'; c.beginPath(); c.arc(r, r, r - 7, a + .14, a + Math.PI / 2 - .14); c.arc(r, r, r * .42, a + Math.PI / 2 - .2, a + .2, true); c.closePath(); c.fill(); });
  } else {
    for (const q of [.45, .85]) { c.beginPath(); c.arc(r, r, (r - 4) * q, 0, 7); c.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(r + Math.cos(a) * (r - 5), r + Math.sin(a) * (r - 5)); c.lineTo(r + Math.cos(a) * (r - 8), r + Math.sin(a) * (r - 8)); c.stroke(); }
    for (const w of v.warnings) {
      const a = w.azDeg * RAD - Math.PI / 2, q = (r - 4) * (w.kind === 1 ? .82 : w.kind === 2 ? .55 : .42), x = r + Math.cos(a) * q, y = r + Math.sin(a) * q;
      if ((w.kind === 2 && !blink) || (w.kind === 3 && !quick)) continue;
      c.globalAlpha = 1; c.strokeStyle = c.fillStyle = w.kind === 1 ? ink : '#ff4b38'; c.lineWidth = 1.5;
      if (w.kind === 3) { c.beginPath(); c.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); c.lineTo(x + Math.cos(a) * 5 - Math.sin(a) * 4, y + Math.sin(a) * 5 + Math.cos(a) * 4); c.lineTo(x + Math.cos(a) * 5 + Math.sin(a) * 4, y + Math.sin(a) * 5 - Math.cos(a) * 4); c.closePath(); c.fill(); }
      else { c.beginPath(); c.moveTo(x - 4, y + 2.5); c.lineTo(x, y - 3); c.lineTo(x + 4, y + 2.5); c.stroke(); if (w.kind === 2) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); } }
    }
  }
  c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r, r - 5); c.lineTo(r, r + 4); c.moveTo(r - 4, r); c.lineTo(r + 4, r); c.stroke();
}
