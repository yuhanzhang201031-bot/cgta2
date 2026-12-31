import { t } from './i18n';
import type { Game } from './game';
import './hudFocus.css';

// Keeps the picture free. Every panel shows itself when it has something new to say and shrinks again afterwards.
// Three levels: 0 everything always, 1 compact (the default), 2 only what is needed to aim and to survive.
export type HudLevel = 0 | 1 | 2;
const KEY = 'steelhorizon.hud.v1';
export function hudLevel(): HudLevel {
  try { const v = localStorage.getItem(KEY); return v === '0' ? 0 : v === '2' ? 2 : 1; } catch { return level; }
}
let level: HudLevel = 1;
export function setHudLevel(v: HudLevel) {
  level = v;
  try { localStorage.setItem(KEY, String(v)); } catch { /* private window: kept for this visit */ }
  document.body.dataset.hud = String(v);
}
export const nextHudLevel = () => { setHudLevel(((hudLevel() + 1) % 3) as HudLevel); return hudLevel(); };
export const hudLevelName = (v: HudLevel) => t(v === 0 ? 'hud.full' : v === 1 ? 'hud.compact' : 'hud.minimal');

const HEAL = .985;
/** Counts down the seconds a panel stays open. */
class Hold { left = 0; private last = ''; private seen = false;
  /** true while open; `what` changing opens it for `secs` (first time: `first`). */
  step(what: string, dt: number, secs: number, first = secs) { if (what !== this.last || !this.seen) { this.left = this.seen ? secs : first; this.last = what; this.seen = true; } else this.left -= dt; return this.left > 0; }
  open(secs: number) { this.left = Math.max(this.left, secs); }
  reset() { this.seen = false; this.left = 0; }
}

export class HudFocus {
  private goal = new Hold(); private hurt = new Hold(); private arms = new Hold(); private link = new Hold();
  private alive = false; private wait = 0;
  constructor(private root: HTMLElement, private p: { status: HTMLElement; weapons: HTMLElement; net: HTMLElement; manifest: HTMLElement; mini: HTMLElement }, private say: (s: string) => void) {
    setHudLevel(hudLevel());
    p.status.addEventListener('pointerdown', e => { if (hudLevel()) { e.stopPropagation(); this.hurt.open(5); } });
    addEventListener('keydown', this.key);
  }
  dispose() { removeEventListener('keydown', this.key); }
  private key = (e: KeyboardEvent) => {
    const at = e.target as HTMLElement | null;
    if (e.code !== 'KeyN' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !this.alive || at?.isContentEditable || at?.closest?.('input,textarea,select,[role=textbox]')) return;
    const v = nextHudLevel(); this.goal.open(4); this.hurt.open(3); this.arms.open(3); this.say(hudLevelName(v));
  };
  /** The line with the objective: whole at first and whenever the score in it changes, otherwise one short line. */
  private strike(el: HTMLElement | null, dt: number) {
    if (!el) return;
    if (!el.dataset.focus) { el.dataset.focus = '1'; el.addEventListener('pointerdown', e => { e.stopPropagation(); this.goal.open(5); }); }
    const open = this.goal.step((el.querySelector('b')?.textContent ?? '') + !!el.querySelector('.ok:not(.drop)'), dt, 4, 6) || !hudLevel();
    el.classList.toggle('short', !open);
  }
  update(g: Game, dt: number, strike: HTMLElement | null) {
    const me = g.me, live = g.inMatch && g.alive && !!me && me.ent >= 0;
    if (live && !this.alive) { this.goal.reset(); this.hurt.reset(); this.arms.reset(); }
    this.alive = live; this.strike(strike, dt);
    if (!live) return;
    const lv = hudLevel(), hp = me.hp / me.mh, broken = Object.values(me.mods ?? {}).some(v => (v as number) < 1);
    const bad = hp < HEAL || broken || !!me.fire || !!me.fd?.some((f: number) => f > .01) || !!me.las;
    const hurt = this.hurt.step(Math.round(hp * 50) + '|' + broken, dt, 5, 3);
    // a damaged machine keeps its panel on screen; a healthy one is a small mark
    this.p.status.classList.toggle('calm', lv > 0 && !hurt && !bad);
    this.p.weapons.classList.toggle('calm', lv > 0 && g.kindKey !== 'ship' && !this.arms.step(g.myVid + '|' + g.ws, dt, 3, 5));
    this.p.net.classList.toggle('calm', lv > 0 && !this.link.step(this.p.net.textContent!.replace(/\d+/g, ''), dt, 8));
    this.wait -= dt; if (this.wait > 0) return; this.wait = .5;
    // the load-out button stands beside the map, never on it
    const m = this.p.manifest, s = m.querySelector('summary'); if (!s || m.hidden || lv === 2) return;
    m.style.right = '';
    if (this.p.mini.classList.contains('big')) return;
    const a = s.getBoundingClientRect(), b = this.p.mini.getBoundingClientRect();
    if (b.width && a.right > b.left - 4 && a.left < b.right && a.bottom > b.top - 4 && a.top < b.bottom) m.style.right = Math.round(this.root.getBoundingClientRect().right - b.left + 8) + 'px';
  }
}
