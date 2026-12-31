// Recognises supermaneuvers from the flight state history (for the HUD caption, scoring, replays and tests).
// It only watches; it never moves the aircraft.

import { DEG } from './vec.ts';
import type { Telemetry } from './body.ts';

export type ManeuverName = 'cobra' | 'bell' | 'herbst' | 'kulbit' | 'leaf' | 'spin' | 'hover';
export interface ManeuverEvent { name: ManeuverName; t: number; peakAlpha: number; duration: number }

interface Sample { t: number; alpha: number; track: number; gamma: number; V: number; pitchRate: number; yawRate: number; y: number }

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Feed one sample per frame; `current` names the manoeuvre in progress, `events` lists completed ones. */
export class ManeuverWatch {
  current: ManeuverName | null = null;
  readonly events: ManeuverEvent[] = [];
  private hist: Sample[] = [];
  private t = 0;
  // episode = a stretch of post-stall flight (|α| above the stall AoA)
  private ep: { t0: number; peak: number; track0: number; gamma0: number; pitchTurn: number; maxTurn: number; minV: number;
    yawFlips: number; lastYawSign: number; tailSlide: boolean; y0: number; spinT: number } | null = null;

  reset() { this.current = null; this.events.length = 0; this.hist.length = 0; this.ep = null; this.t = 0; }

  update(o: Telemetry, rates: { pitch: number; yaw: number }, y: number, dt: number, aStall = 28 * DEG) {
    this.t += dt;
    const s: Sample = { t: this.t, alpha: o.alpha, track: o.track, gamma: o.gamma, V: o.V, pitchRate: rates.pitch, yawRate: rates.yaw, y };
    this.hist.push(s); if (this.hist.length > 900) this.hist.shift();
    const aa = Math.abs(o.alpha);
    if (!this.ep && aa > aStall + 8 * DEG) {
      this.ep = { t0: this.t, peak: aa, track0: o.track, gamma0: o.gamma, pitchTurn: 0, maxTurn: 0, minV: o.V, yawFlips: 0, lastYawSign: 0, tailSlide: false, y0: y, spinT: 0 };
    }
    const e = this.ep;
    if (!e) { this.current = null; return null; }
    e.peak = Math.max(e.peak, aa);
    e.pitchTurn += rates.pitch * dt;
    const turn = Math.abs(wrap(o.track - e.track0));
    if (o.V > 8) e.maxTurn = Math.max(e.maxTurn, turn);
    e.minV = Math.min(e.minV, o.V);
    if (aa > 110 * DEG && o.V < 25) e.tailSlide = true;
    const ys = Math.abs(rates.yaw) > 12 * DEG ? Math.sign(rates.yaw) : 0;
    if (ys && e.lastYawSign && ys !== e.lastYawSign) e.yawFlips++;
    if (ys) e.lastYawSign = ys;
    e.spinT = Math.abs(rates.yaw) > 55 * DEG && aa > aStall ? e.spinT + dt : Math.max(0, e.spinT - dt);
    this.current = this.classify(e, false);
    // episode ends once AoA is back under the stall for a moment
    if (aa < aStall && this.t - e.t0 > 0.3) {
      const name = this.classify(e, true);
      this.ep = null; this.current = null;
      if (name) { const ev = { name, t: this.t, peakAlpha: e.peak, duration: this.t - e.t0 }; this.events.push(ev); return ev; }
    }
    return null;
  }

  private classify(e: NonNullable<ManeuverWatch['ep']>, done: boolean): ManeuverName | null {
    const dur = this.t - e.t0;
    if (e.spinT > 1.5) return 'spin';
    if (Math.abs(e.pitchTurn) > 300 * DEG) return 'kulbit';
    if (e.tailSlide) return 'bell';
    if (e.peak > 50 * DEG && e.maxTurn > 120 * DEG && dur < 12) return 'herbst';
    if (e.yawFlips >= 2 && dur > 2.5 && e.peak < 80 * DEG) return 'leaf';
    if (e.peak > 65 * DEG && e.maxTurn < 35 * DEG && (!done || dur < 9)) return 'cobra';
    return null;
  }
}

/** Display names (zh / en / ja). */
export const MANEUVER_LABEL: Record<ManeuverName, [string, string, string]> = {
  cobra: ['眼镜蛇', 'Cobra', 'コブラ'],
  bell: ['钟形机动', 'Bell', 'ベル'],
  herbst: ['赫布斯特机动', 'Herbst turn', 'ヘルプスト機動'],
  kulbit: ['筋斗（Kulbit）', 'Kulbit', 'クルビット'],
  leaf: ['落叶飘', 'Falling leaf', '木の葉落とし'],
  spin: ['尾旋', 'Spin', 'スピン'],
  hover: ['悬停', 'Hover', 'ホバー'],
};
