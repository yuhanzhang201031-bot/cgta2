import './radarScope.css';
import { t } from './i18n';
import type { RadarExtra, RadarView } from '../shared/radar';
import { drawFace, drawWarner, faceOf, PaintBook, type OwnAttitude } from './radarFace';

// The radar screen. Everything on it comes from the player's own radar data (src/shared/radar, me.rdr and me.rdx in the
// snapshot); it never looks at the real positions of other aircraft. This file places the panel and writes the two lines of
// text; the picture itself, one kind for each generation of aircraft, is in radarFace.ts.
// Aircraft without a radar, and rooms without radar rules, show nothing at all.

export interface ScopeHooks {
  /** name of an aircraft on the screen */ name?(id: number): string;
  /** a contact was tapped */ pick?(id: number): void;
  /** which aircraft I am flying */ aircraft?(): string;
  /** my own attitude */ own?(): OwnAttitude | null;
}
const WARN = '#ff5a48', JAM = '#ffe45c';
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
/** Largest first; the last one still shows contacts and the lock. The two lines of text sit under the glass. */
export const SIZES: [number, number][] = [[156, 170], [138, 152], [122, 136], [106, 120]];
export const DESKTOP_SIZES: [number, number][] = [[214, 236], [184, 204]];
const FOOT = 27;

export class RadarScope {
  private readonly layer = document.createElement('div');
  private readonly panel = document.createElement('section');
  private readonly glass = document.createElement('canvas');
  private readonly toggle = document.createElement('button');
  private readonly dial = document.createElement('canvas');
  private readonly book = new PaintBook();
  private flown = ''; private dialFits = false;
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
    this.dial.className = 'rs-dial';
    this.layer.append(this.panel, this.dial);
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
    // at most about a sixth of the width on a computer and a fifth on a phone, unless that is too small to read
    const all = !this.touch && box.height >= 420 ? [...DESKTOP_SIZES, ...SIZES] : SIZES, fit = all.filter(([w]) => w <= Math.max(122, box.width * (this.touch ? .2 : .16)));
    const sizes = fit.length ? fit : SIZES.slice(-2);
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
      const ds = this.touch ? 52 : 74, mine = { left: box.right - at.right - width, right: box.right - at.right, top: box.bottom - at.bottom - height, bottom: box.bottom - at.bottom };
      const dt = place(box, [...blocks, mine], ds, ds);
      this.dialFits = !!dt;
      if (dt) { Object.assign(this.dial.style, { width: ds + 'px', height: ds + 'px', right: dt.right + 'px', bottom: dt.bottom + 'px' }); if (this.dial.width !== ds * dpr) this.dial.width = this.dial.height = ds * dpr; }
      return;
    }
    this.panel.hidden = true; this.dialFits = false; this.dial.hidden = true;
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
    if (active && this.docked && this.panel.hidden) this.book.update(view!, this.clock);
    if (!active || this.panel.hidden || (this.wait -= dt) > 0) return;
    this.wait = 1 / 30;
    this.draw();
  }

  /** The cockpit board shows the picture itself: the floating window would only cover the instruments. */
  private docked = false;
  dock(on: boolean) { if (on !== this.docked) { this.docked = on; this.layer.classList.toggle('rs-docked', on); } }
  /** The picture alone, on a cockpit screen. */
  readonly paintBoard = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    const v = this.view; if (!v) return;
    const face = faceOf(this.hooks.aircraft?.() ?? '', v), own = this.hooks.own?.() ?? { bank: 0, pitch: 0, heading: 0, heightOf: () => 0 };
    c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#020604'; c.fillRect(x, y, w, h); c.translate(x, y);
    const k = Math.min(w, h) / 150; c.scale(k, k); // drawn at its usual size, then fitted
    drawFace(c, { v, face, marks: [...this.book.marks.values()].sort((a, b) => a.state - b.state), now: this.clock, own, jamAz: this.extra?.jamAz ?? [], ownJam: !!this.extra?.ownJam, w: w / k, h: h / k, name: q => this.hooks.name?.(q) ?? '' }, true);
  };

  // -------------------------------------------------------------------------------------------- drawing
  private draw() {
    const v = this.view!, c = this.glass.getContext('2d'); if (!c) return;
    const W = this.w, H = this.h, k = this.glass.width / W, id = this.hooks.aircraft?.() ?? '', face = faceOf(id, v), blink = this.clock % .5 < .28;
    if (id !== this.flown) { this.flown = id; this.book.clear(); }
    this.book.update(v, this.clock);
    const warn = Math.max(0, ...v.warnings.map(w => w.kind));
    this.panel.dataset.alert = warn >= 2 && blink ? String(warn) : '';
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = 'round';
    this.marks = [];
    // the warning dial shows on a computer all the time, on a phone only when there is something to say
    this.dial.hidden = !this.dialFits || (this.touch && !warn);
    if (!this.dial.hidden) { const d = this.dial.getContext('2d')!, s = this.dial.clientWidth || 74, q = this.dial.width / s; d.setTransform(q, 0, 0, q, 0, 0); d.clearRect(0, 0, s, s); drawWarner(d, v, face, s, this.clock); }
    if (W === 44) { this.drawFolded(c, v, face, warn, blink); return; }
    const own = this.hooks.own?.() ?? { bank: 0, pitch: 0, heading: 0, heightOf: () => 0 };
    this.marks = drawFace(c, { v, face, marks: [...this.book.marks.values()].sort((a, b) => a.state - b.state), now: this.clock, own, jamAz: this.extra?.jamAz ?? [], ownJam: !!this.extra?.ownJam, w: W, h: H - FOOT, name: q => this.hooks.name?.(q) ?? '' });
    const f = W < 170 ? 10 : 11; c.globalAlpha = 1; c.setLineDash([]); c.textBaseline = 'alphabetic'; c.font = `600 ${f}px system-ui, sans-serif`; c.textAlign = 'center';
    const [a, ac, b, bc] = this.words(v, face, warn);
    c.fillStyle = ac; c.fillText(a, W / 2, H - FOOT + f + 2, W - 8);
    c.fillStyle = bc; c.fillText(b, W / 2, H - 3, W - 8);
  }

  /** Two lines under the fan: what my radar is doing, and the most urgent thing being done to me (else my missile). */
  private words(v: RadarView, look: { ink: string; hot: string }, warn: number): [string, string, string, string] {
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

  private drawFolded(c: CanvasRenderingContext2D, v: RadarView, look: { ink: string; hot: string }, warn: number, blink: boolean) {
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
