import './radarScope.css';
import { t } from './i18n';
import type { RadarContact, RadarExtra, RadarView } from '../shared/radar';

// The radar screen. Everything on it comes from the player's own radar data (src/shared/radar, me.rdr and me.rdx in the
// snapshot); it never looks at the real positions of other aircraft. Nose up, own aircraft at the point of the fan.
// Aircraft without a radar, and rooms without radar rules, show nothing at all.

export interface ScopeHooks {
  /** name of an aircraft on the screen */ name?(id: number): string;
  /** a contact was tapped */ pick?(id: number): void;
}
interface Look { ink: string; hot: string; field: string; dash: number[]; lines: number }
/** Each generation has its own screen: old amber tube, green tube, dashed electronic scan, flat digital display. */
const LOOKS: Record<string, Look> = {
  pulse: { ink: '#ffc061', hot: '#fff0c8', field: '#2a1a08', dash: [], lines: 0 },
  doppler: { ink: '#63f2a4', hot: '#e6fff0', field: '#062a1c', dash: [], lines: 2 },
  pesa: { ink: '#6fe9e0', hot: '#eaffff', field: '#07282c', dash: [5, 4], lines: 2 },
  aesa: { ink: '#8cc8ff', hot: '#ffffff', field: '#0a1c36', dash: [1, 4], lines: 4 },
};
const kindOf = (v: RadarView) => (v.scan === 2 ? 'aesa' : v.scan === 1 ? 'pesa' : v.doppler ? 'doppler' : 'pulse');
const WARN = '#ff5a48', JAM = '#ffe45c', RAD = Math.PI / 180;
const km = (m: number) => (m / 1000).toFixed(1) + ' km';

// Only measure the painted boundaries of nearby HUD panels and touch buttons.
const neighbors = '.h-mini, .h-status, .h-weapons, .h-flight, .h-engine, .h-wbar, .h-feed, .h-net, .h-manifest, .h-top, .h-caps';
const gap = 6;
type Rect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
export function place(box: Rect, obstacles: Rect[], w: number, h: number) {
  const xs = [box.right, ...obstacles.map(b => b.left - gap)];
  const ys = [box.bottom, ...obstacles.map(b => b.top - gap)];
  let best, cost = Infinity;
  for (const right of xs) {
    if (right > box.right || right - w < box.left) continue;
    for (const bottom of ys) {
      if (bottom > box.bottom || bottom - h < box.top) continue;
      const score = box.right - right + box.bottom - bottom;
      if (score >= cost || obstacles.some(b =>
        right + gap > b.left && right - w - gap < b.right &&
        bottom + gap > b.top && bottom - h - gap < b.bottom)) continue;
      best = { right: box.right - right, bottom: box.bottom - bottom };
      cost = score;
    }
  }
  return best;
}

/** The middle of the view stays clear: gun sight, lead mark and lock box live there. */
export const sightBox = (b: Rect): Rect => {
  const w = b.right - b.left, h = b.bottom - b.top, x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, rx = Math.min(150, w * .09), ry = Math.min(110, h * .15);
  return { left: x - rx, right: x + rx, top: y - ry, bottom: y + ry };
};
/** Largest first; the last one still shows contacts and the lock. */
export const SIZES: [number, number][] = [[190, 160], [164, 138], [144, 122], [124, 106], [104, 90]];
export const DESKTOP_SIZES: [number, number][] = [[272, 222], [226, 186]];

export class RadarScope {
  private readonly layer = document.createElement('div');
  private readonly panel = document.createElement('section');
  private readonly glass = document.createElement('canvas');
  private readonly toggle = document.createElement('button');
  private readonly observer = new ResizeObserver(() => this.layout());
  private readonly changes = new MutationObserver(() => this.observe());
  private readonly events = new AbortController();
  private obstacles: Element[] = [];
  private active = false;
  private touch = false;
  private folded = false;
  private w = 0; private h = 0;
  private wait = 0; private clock = 0;
  private view: RadarView | null = null;
  private extra: RadarExtra | null = null;
  /** contacts as drawn, for taps */
  private marks: { id: number; x: number; y: number }[] = [];

  constructor(readonly host: HTMLElement, private readonly hooks: ScopeHooks = {}) {
    this.layer.className = 'wop-rs';
    this.layer.hidden = true;
    this.panel.className = 'rs-panel';
    this.glass.className = 'rs-glass';
    this.toggle.className = 'rs-toggle';
    this.toggle.type = 'button';
    this.panel.append(this.glass, this.toggle);
    const { signal } = this.events;
    // taps on the panel never reach the aim surface or the flight controls under it
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click']) this.panel.addEventListener(type, event => event.stopPropagation(), { signal });
    for (const type of ['keydown', 'keyup'] as const) this.panel.addEventListener(type, event => { if ((event as KeyboardEvent).key === ' ' || (event as KeyboardEvent).key === 'Enter') event.stopPropagation(); }, { signal });
    this.toggle.addEventListener('click', () => { this.folded = !this.folded; this.layout(); }, { signal });
    this.glass.addEventListener('pointerdown', event => {
      const r = this.glass.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
      let best = 26, id = -1;
      for (const m of this.marks) { const d = Math.hypot(m.x - x, m.y - y); if (d < best) { best = d; id = m.id; } }
      if (id >= 0) this.hooks.pick?.(id);
    }, { signal });
    this.layer.append(this.panel);
    host.append(this.layer);
  }

  private observe() {
    this.observer.disconnect();
    this.changes.disconnect();
    if (!this.active) return;
    this.obstacles = Array.from(this.host.querySelectorAll(neighbors));
    this.changes.observe(this.host, { childList: true });
    if (this.touch && this.host.parentElement) this.changes.observe(this.host.parentElement, { childList: true });
    const pad = this.touch && this.host.ownerDocument.getElementById('touch');
    if (pad) {
      this.obstacles.push(...pad.querySelectorAll('.tbtn'));
      this.changes.observe(pad, { childList: true, attributes: true, attributeFilter: ['style', 'class', 'data-kind'] });
    }
    this.observer.observe(this.layer);
    for (const item of this.obstacles) this.observer.observe(item);
    this.layout();
  }

  private layout() {
    if (!this.active) return;
    const box = this.layer.getBoundingClientRect();
    const blocks: Rect[] = this.obstacles.map(el => el.getBoundingClientRect()).filter(r =>
      r.width && r.height && r.right > box.left && r.left < box.right && r.top < box.bottom && r.bottom > box.top);
    blocks.push(sightBox(box));
    const sizes = !this.touch && box.height >= 420 ? [...DESKTOP_SIZES, ...SIZES] : SIZES;
    for (const [width, height] of this.folded ? [[44, 44]] : [...sizes, [44, 44]]) {
      const at = place(box, blocks, width, height);
      if (!at) continue;
      const small = width === 44;
      this.panel.hidden = false;
      this.panel.classList.toggle('rs-small', small);
      this.toggle.disabled = small && !this.folded; // no room for the open screen
      Object.assign(this.panel.style, { width: width + 'px', height: height + 'px', right: at.right + 'px', bottom: at.bottom + 'px' });
      this.toggle.setAttribute('aria-expanded', String(!small));
      const label = t(small ? 'rdr.open' : 'rdr.fold');
      this.toggle.title = label; this.toggle.setAttribute('aria-label', label);
      this.w = width; this.h = height;
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      if (this.glass.width !== width * dpr || this.glass.height !== height * dpr) { this.glass.width = width * dpr; this.glass.height = height * dpr; }
      this.wait = 0;
      return;
    }
    this.panel.hidden = true;
  }

  /** Every frame. `view` null: no radar rules here. A view that is not `fitted`: an aircraft without a radar, nothing to show. */
  update(view: RadarView | null, dt: number, touch: boolean, extra: RadarExtra | null = null) {
    if (this.events.signal.aborted) return;
    const active = !!view?.fitted && view.scan !== 3;
    this.view = active ? view : null; this.extra = extra; this.clock += dt;
    if (active !== this.active || touch !== this.touch) {
      this.active = active; this.touch = touch; this.layer.hidden = !active;
      this.observe();
    }
    if (!active || this.panel.hidden || (this.wait -= dt) > 0) return;
    this.wait = 1 / 30;
    this.draw();
  }

  // -------------------------------------------------------------------------------------------- drawing
  private draw() {
    const v = this.view!, c = this.glass.getContext('2d'); if (!c) return;
    const W = this.w, H = this.h, k = this.glass.width / W, look = LOOKS[kindOf(v)], blink = this.clock % .5 < .28;
    this.marks = [];
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    c.lineJoin = 'round'; c.textBaseline = 'alphabetic';
    const warn = Math.max(0, ...v.warnings.map(w => w.kind));
    this.panel.dataset.alert = warn >= 2 && blink ? String(warn) : '';
    if (W === 44) { this.drawFolded(c, v, look, warn, blink); return; }
    const small = W < 170, f = small ? 10 : 12, foot = f * 2 + 9, top = f + 9;
    c.font = `600 ${f}px system-ui, sans-serif`;
    // the fan: as wide as this radar really scans
    const A = Math.min(90, v.halfAzDeg) * RAD, bx = W / 2, by = H - foot - 4;
    const R = Math.min(by - top, (W / 2 - 5) / Math.sin(A));
    const at = (az: number, d: number): [number, number] => { const q = Math.min(1, d / v.rangeM) * R; return [bx + Math.sin(az * RAD) * q, by - Math.cos(az * RAD) * q]; };
    const fan = (r: number) => { c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, r, -Math.PI / 2 - A, -Math.PI / 2 + A); c.closePath(); };
    fan(R); c.fillStyle = look.field; c.fill();
    c.save(); fan(R); c.clip();
    // sweep: a glowing line on the old sets, a jumping beam on a passive array, none on an active one
    if (v.scan < 2) {
      const a = v.sweepDeg * RAD - Math.PI / 2, wide = (v.scan ? 5 : 16) * RAD;
      c.fillStyle = look.ink;
      for (let i = 0; i < 6; i++) { c.globalAlpha = .05; c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, R, a - wide * (i + 1) / 6, a + wide * (i + 1) / 6); c.closePath(); c.fill(); }
      c.globalAlpha = .9; c.strokeStyle = look.ink; c.lineWidth = v.scan ? 1 : 1.6; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a) * R, by + Math.sin(a) * R); c.stroke();
    }
    // somebody is jamming: a bright spoke with a direction but no distance
    for (const az of this.extra?.jamAz ?? []) {
      const a = az * RAD - Math.PI / 2;
      c.globalAlpha = blink ? .5 : .3; c.fillStyle = JAM; c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, R, a - 3.5 * RAD, a + 3.5 * RAD); c.closePath(); c.fill();
      c.globalAlpha = .95; c.strokeStyle = JAM; c.lineWidth = 1.2; c.setLineDash([3, 3]);
      for (const e of [-3.5, 3.5]) { c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + e * RAD) * R, by + Math.sin(a + e * RAD) * R); c.stroke(); }
      c.setLineDash([]);
    }
    c.restore();
    c.globalAlpha = .5; c.strokeStyle = look.ink; c.lineWidth = 1; c.setLineDash(look.dash);
    for (const q of [1 / 3, 2 / 3]) { c.beginPath(); c.arc(bx, by, R * q, -Math.PI / 2 - A, -Math.PI / 2 + A); c.stroke(); }
    for (let i = 1; i <= look.lines; i++) { const a = -A + 2 * A * i / (look.lines + 1) - Math.PI / 2; c.beginPath(); c.moveTo(bx + Math.cos(a) * R / 3, by + Math.sin(a) * R / 3); c.lineTo(bx + Math.cos(a) * R, by + Math.sin(a) * R); c.stroke(); }
    c.setLineDash([]); c.globalAlpha = .9; fan(R); c.stroke();
    // reach of the selected missile
    if (v.weapon && v.weapon.maxM < v.rangeM) { c.globalAlpha = .8; c.strokeStyle = look.hot; c.setLineDash([2, 5]); c.beginPath(); c.arc(bx, by, R * v.weapon.maxM / v.rangeM, -Math.PI / 2 - A, -Math.PI / 2 + A); c.stroke(); c.setLineDash([]); }
    for (const q of [...v.contacts].sort((p, r) => p.state - r.state)) { const [x, y] = at(q.azDeg, q.distM); this.marks.push({ id: q.id, x, y }); this.drawContact(c, q, x, y, look, bx, by, small); }
    this.drawWarnings(c, v, bx, by, blink);
    c.globalAlpha = 1;
    // header: set and range
    c.textAlign = 'left'; c.fillStyle = look.ink; c.fillText(small ? v.name : `${v.name} ${t('rdr.kind.' + kindOf(v))}`, 6, f + 3);
    if (this.extra?.ownJam) { c.fillStyle = JAM; c.fillText('ECM', 6, f * 2 + 5); }
    c.textAlign = 'right'; c.fillStyle = look.ink; c.globalAlpha = .8; c.fillText(km(v.rangeM), W - 24, f + 3);
    // how far this aircraft's radar looks to each side (its fan is drawn just as wide)
    c.fillText(`±${Math.round(v.halfAzDeg)}°`, W - 6, f * 2 + 5); c.globalAlpha = 1;
    c.textAlign = 'center';
    const [a, ac, b, bc] = this.words(v, look, warn);
    c.fillStyle = ac; c.fillText(a, W / 2, H - f - 7, W - 8);
    c.fillStyle = bc; c.fillText(b, W / 2, H - 4, W - 8);
  }

  /** Seen: open circle. Tracked: solid arrow that points the way it closes. Locked: diamond in a box with a line to it. */
  private drawContact(c: CanvasRenderingContext2D, q: RadarContact, x: number, y: number, look: Look, bx: number, by: number, small: boolean) {
    const s = small ? 3.2 : 4;
    c.globalAlpha = q.ageS > .15 ? Math.max(.35, .9 - q.ageS * .2) : 1;
    c.strokeStyle = c.fillStyle = q.state === 3 ? look.hot : look.ink; c.lineWidth = 1.4;
    if (q.state === 1) { c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.stroke(); return; }
    if (q.state === 2) { const d = q.closingMs >= 0 ? 1 : -1; c.beginPath(); c.moveTo(x, y + s * 1.4 * d); c.lineTo(x - s * 1.2, y - s * d); c.lineTo(x + s * 1.2, y - s * d); c.closePath(); c.fill(); return; }
    c.setLineDash([2, 3]); c.beginPath(); c.moveTo(bx, by); c.lineTo(x, y); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(x, y - s * 1.3); c.lineTo(x + s * 1.3, y); c.lineTo(x, y + s * 1.3); c.lineTo(x - s * 1.3, y); c.closePath(); c.fill();
    c.strokeRect(x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
  }

  /** Threat ring round the own aircraft, all the way round: thin tick heard, thick bar locked, arrowhead missile. */
  private drawWarnings(c: CanvasRenderingContext2D, v: RadarView, bx: number, by: number, blink: boolean) {
    c.globalAlpha = 1; c.fillStyle = '#04090e'; c.strokeStyle = '#d8e6ee'; c.lineWidth = 1;
    c.beginPath(); c.arc(bx, by, 5, 0, Math.PI * 2); c.fill(); c.stroke();
    for (const w of v.warnings) {
      const a = w.azDeg * RAD - Math.PI / 2, cx = Math.cos(a), sy = Math.sin(a);
      if (w.kind === 3) {
        if (!blink) continue;
        c.fillStyle = WARN; c.beginPath(); c.moveTo(bx + cx * 7, by + sy * 7); c.lineTo(bx + cx * 17 - sy * 5, by + sy * 17 + cx * 5); c.lineTo(bx + cx * 17 + sy * 5, by + sy * 17 - cx * 5); c.closePath(); c.fill();
      } else { c.strokeStyle = w.kind === 2 ? WARN : '#ffd98a'; c.lineWidth = w.kind === 2 ? 3.5 : 1.2; c.beginPath(); c.moveTo(bx + cx * 7, by + sy * 7); c.lineTo(bx + cx * (w.kind === 2 ? 15 : 12), by + sy * (w.kind === 2 ? 15 : 12)); c.stroke(); }
    }
  }

  /** Two lines under the fan: what my radar is doing, and the most urgent thing being done to me (else my missile). */
  private words(v: RadarView, look: Look, warn: number): [string, string, string, string] {
    const lk = v.contacts.find(q => q.id === v.lockId), name = lk ? this.hooks.name?.(lk.id) ?? '' : '', lost = this.extra?.lost;
    const out = v.weapon && v.weapon.inRange === false ? ' · ' + t('rdr.outRange') : '';
    let a = t(v.contacts.length ? 'rdr.contacts' : 'rdr.search', { n: v.contacts.length }), ac = look.ink;
    if (lk?.state === 3) { a = `${t('rdr.locked')} ${name} ${km(lk.distM)}${lk.ageS > .3 ? ' · ' + t('rdr.coast') : out}`; ac = look.hot; }
    else if (this.extra?.jamAz.length) { a = t('rdr.jammed'); ac = JAM; }
    else if (lost && lost !== 'cmd') { a = t('rdr.lost', { w: t('rdr.why.' + lost) }); ac = JAM; }
    else if (lk && v.lockProgress > 0) { a = t('rdr.locking', { p: Math.round(v.lockProgress * 100) }) + ' ' + name; ac = look.hot; }
    const inbound = v.warnings.filter(w => w.kind === 3).sort((p, q) => (p.distM ?? 0) - (q.distM ?? 0))[0], own = v.missiles[v.missiles.length - 1];
    if (inbound) return [a, ac, t('rdr.w3', { d: km(inbound.distM ?? 0) }), WARN];
    if (warn === 2) return [a, ac, t('rdr.w2'), WARN];
    if (own) return [a, ac, t('rdr.m' + own.state, { s: (own.state === 1 ? own.supportS : own.etaS ?? 0).toFixed(1) }), own.state === 2 || own.state === 4 ? JAM : look.ink];
    if (warn === 1) return [a, ac, t('rdr.w1'), '#ffd98a'];
    return [a, ac, '', look.ink];
  }

  private drawFolded(c: CanvasRenderingContext2D, v: RadarView, look: Look, warn: number, blink: boolean) {
    const locked = v.contacts.some(q => q.state === 3);
    c.strokeStyle = warn >= 2 && blink ? WARN : look.ink; c.fillStyle = look.hot; c.lineWidth = 1.6;
    for (const r of [8, 15, 22]) { c.beginPath(); c.arc(22, 32, r, -Math.PI / 2 - .9, -Math.PI / 2 + .9); c.stroke(); }
    c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(locked ? '◆' : String(v.contacts.length), 22, 40);
  }

  dispose() {
    this.active = false;
    this.observer.disconnect();
    this.changes.disconnect();
    this.events.abort();
    this.layer.remove();
  }
}
