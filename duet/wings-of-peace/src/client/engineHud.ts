import './engineHud.css';
import { t } from './i18n';
import { ENGINE, START_WHY, type EngineWire, type StartWhy } from '../shared/engineOut';

// The engine panel: a choke warning, "engine stopped" with what a start needs, the start itself, and the way home when
// it cannot be started any more. Everything comes from me.eng in the snapshot (shared/engineOut.ts); rooms without that
// rule, and aircraft with every engine running, show nothing.

export interface EngineState { n: number; running: number; dead: number; surge: number; start: number; thrust: number; why: StartWhy; startSpeed: number; glide: number }
export function readEngines(me: any): EngineState | null {
  const w = me?.eng as EngineWire | undefined;
  return Array.isArray(w) && w.length >= 9 ? { n: w[0], running: w[1], dead: w[2], surge: w[3], start: w[4], thrust: w[5], why: START_WHY[w[6]] ?? 'ok', startSpeed: w[7], glide: w[8] } : null;
}
export interface EngineScene {
  /** own speed, m/s */ speed: number; onGround: boolean; touch: boolean;
  /** own airfield: distance in metres and how far to the right of the nose it lies, degrees */
  home: { dist: number; right: number } | null;
}
const kmh = (v: number) => Math.round((v * 3.6) / 5) * 5;

export class EngineHud {
  readonly el = document.createElement('div');
  private last = '';
  constructor(start: () => void) {
    this.el.className = 'h-engine'; this.el.setAttribute('role', 'status');
    // on the panel, not on the key itself: the text is redrawn while a finger may be on it
    this.el.addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest?.('.eg-go')) return; e.preventDefault(); e.stopPropagation(); start(); });
  }
  /** null hides it */
  update(s: EngineState | null, v: EngineScene) {
    const html = s ? this.text(s, v) : '';
    if (html === this.last) return;
    this.last = html;
    const [cls, body] = html ? html.split('\u0001') : ['', ''];
    this.el.className = 'h-engine' + (html ? ' on ' + cls : '');
    this.el.innerHTML = body!;
  }
  private text(s: EngineState, v: EngineScene): string {
    const bar = (p: number) => `<div class="eg-bar"><i style="width:${Math.round(p * 100)}%"></i></div>`;
    const stopped = s.n - s.running - s.dead, count = s.n > 1 ? ` ${s.running}/${s.n}` : '';
    if (s.running === s.n) return s.surge >= ENGINE.surgeWarn * 0.6 ? `bad\u0001<b>${t('eng.choke')}</b>${bar(s.surge)}<span>${t('eng.chokeHint')}</span>` : '';
    const key = v.touch ? '' : 'X · ';
    const go = s.start > 0 ? `<span>${t('eng.starting', { p: Math.round(s.start * 100) })}</span>${bar(s.start)}`
      : stopped > 0 ? `<div class="eg-go${s.why === 'ok' ? '' : ' no'}">${s.why === 'ok' ? key + t('eng.go') : t('eng.why.' + s.why, { v: kmh(s.startSpeed) })}</div>` : '';
    // some still run: one short line, and the start when there is something to start
    if (s.running > 0) return `part\u0001<b>${t(stopped > 0 ? 'eng.some' : 'eng.someDead', { n: s.running, m: s.n })}</b>${go}`;
    const home = v.home && !v.onGround ? `<span>${t('eng.home', { d: (v.home.dist / 1000).toFixed(1), a: Math.abs(v.home.right) < 8 ? t('eng.ahead') : t(v.home.right > 0 ? 'eng.right' : 'eng.left', { n: Math.round(Math.abs(v.home.right) / 5) * 5 }) })}</span>` : '';
    const glide = v.onGround ? '' : `<span>${t('eng.glide', { v: kmh(s.glide) })}</span>`;
    return stopped > 0 ? `\u0001<b>${t('eng.out')}${count}</b>${go}${s.why === 'slow' && !s.start ? `<span>${t('eng.dive')}</span>` : glide}`
      : `bad\u0001<b>${t('eng.dead')}${count}</b><span>${t(v.onGround ? 'eng.deadGround' : 'eng.deadHint')}</span>${glide}${home}`;
  }
}
