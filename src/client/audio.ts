// Procedural sound synthesised with WebAudio (no audio files): engines, tracks and ship machinery,
// guns per calibre, naval batteries, close-in weapons, missiles, torpedoes, impacts, explosions,
// ambience and cockpit warnings. One-shots are positioned relative to the camera (stereo pan,
// distance attenuation, air absorption and the speed-of-sound delay) and mixed through separate
// buses (weapons, engines, ambience, interface) into a compressor and a limiter so they never clip.
import { settings } from './settings';

type EngineKind = 'jet' | 'prop' | 'tank' | 'turbine' | 'wheeled' | 'ship' | 'none';
/** A sound source: a distance in metres (centred) or a world position. */
export type Src = number | ArrayLike<number> | { x: number; y: number; z: number };
export type LaunchKind = 'aam' | 'sam' | 'ashm' | 'vls' | 'ad' | 'atgm';

const MAX_VOICES = 32;
// mix levels (pass 28, from dev/audiocheck.ts recordings): the jet's own engine, its wind rush and the nearest other
// aircraft were each about as loud as a battle on their own and buried the cannon and the cockpit warnings
const JET_ENGINE = 0.28, WIND = 0.2, FLYBY = 0.5;

export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode; sfx!: GainNode; eng!: GainNode; ui!: GainNode; amb!: GainNode;
  /** Between the engine bus and the master: dips the engines while our own guns fire, so the shots cut through. */
  private duckG!: GainNode;
  /** Everyone else's weapons and impacts, into the weapons bus: dipped under our own heavy guns. */
  private others!: GainNode;
  noise!: AudioBuffer;
  private engine: { kind: EngineKind; nodes: AudioNode[]; osc?: OscillatorNode; osc2?: OscillatorNode; filt?: BiquadFilterNode; g?: GainNode; ng?: GainNode; lfo?: OscillatorNode;
    extra?: { g: GainNode; f: BiquadFilterNode; gate?: OscillatorNode; whine?: OscillatorNode; wg?: GainNode } } | null = null;
  private tone: { osc: OscillatorNode; g: GainNode } | null = null;
  private laser: { osc: OscillatorNode; osc2: OscillatorNode; g: GainNode } | null = null;
  private wind: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;
  private ambience: { sea: GainNode; seaF: BiquadFilterNode; land: GainNode; nodes: AudioNode[] } | null = null;
  private lastShot = new Map<string, number>();
  private voices = 0;
  // listener (camera) position and right-hand vector for panning
  private lx = 0; private ly = 0; private lz = 0; private rx = 1; private rz = 0;
  private hooked = false;

  constructor() { this.hookUnlock(); }

  /** Browsers only start audio from a user gesture: try on every gesture until it runs, and resume after interruptions. */
  private hookUnlock() {
    if (this.hooked || typeof window === 'undefined') return;
    this.hooked = true;
    const go = () => this.unlock();
    for (const ev of ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click']) window.addEventListener(ev, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.resume(); });
  }

  private resume() { const s = this.ctx?.state as string | undefined; if (s === 'suspended' || s === 'interrupted') this.ctx!.resume().catch(() => {}); }

  unlock() {
    if (this.ctx) { this.resume(); return; }
    const AC = (window.AudioContext || (window as any).webkitAudioContext);
    if (!AC) return;
    const ctx: AudioContext = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    // iOS: a buffer must start inside the gesture for the context to run
    const silent = ctx.createBufferSource(); silent.buffer = ctx.createBuffer(1, 1, 22050); silent.connect(ctx.destination); silent.start(0);
    this.resume();
    // a gentle compressor, then a limiter. The compressor was set to 5:1 from -16 dB: with the make-up gain WebAudio
    // adds (about 8 dB for those settings) it lifted quiet passages and squashed loud ones, so a naval battle kept it
    // 4-5 dB down on average and our own 16-inch salvo was held to 1-4 dB above the battle (dev/audiocheck.ts). Now
    // 2.5:1 from -10 dB (about 4 dB of make-up gain), the mix trimmed up 1 dB, and loud moments left to the limiter.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.005; comp.release.value = 0.25;
    // the limiter from -4 dB (was -2): a 16-inch salvo over a battle reached full scale
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.08;
    comp.connect(limit); limit.connect(ctx.destination);
    const trim = ctx.createGain(); trim.gain.value = 1.12; trim.connect(comp);
    this.master = ctx.createGain(); this.master.connect(trim);
    this.sfx = ctx.createGain(); this.eng = ctx.createGain(); this.ui = ctx.createGain(); this.amb = ctx.createGain();
    this.duckG = ctx.createGain(); this.duckG.connect(this.master);
    for (const b of [this.sfx, this.ui, this.amb]) b.connect(this.master);
    this.eng.connect(this.duckG);
    this.others = ctx.createGain(); this.others.connect(this.sfx);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.2; }
    this.noise = buf;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = settings.masterVol;
    this.sfx.gain.value = settings.sfxVol;
    this.eng.gain.value = settings.engineVol;
    this.ui.gain.value = settings.uiVol;
    this.amb.gain.value = settings.ambVol ?? 0.7;
  }

  /** Camera position and orientation for positional sound (call once per frame). */
  listen(x: number, y: number, z: number, rightX: number, rightZ: number) {
    this.lx = x; this.ly = y; this.lz = z;
    const l = Math.hypot(rightX, rightZ) || 1;
    this.rx = rightX / l; this.rz = rightZ / l;
  }

  /** Distance, stereo pan (-1..1) and arrival delay for a source. */
  private place(src: Src) {
    if (typeof src === 'number') return { dist: src, pan: 0 };
    const p = src as any;
    const x = p.x ?? p[0], y = p.y ?? p[1], z = p.z ?? p[2];
    const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz;
    const dist = Math.hypot(dx, dy, dz);
    const pan = dist < 1 ? 0 : Math.max(-1, Math.min(1, ((dx * this.rx + dz * this.rz) / dist) * 0.85));
    return { dist, pan };
  }

  private noiseSrc(loop = false) { const s = this.ctx!.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }

  /** Output chain for one positioned voice: gain -> panner -> bus. Returns null when over the voice budget; our own
   *  weapons have 12 voices more, so a busy battle cannot silence them. */
  private voice(pan: number, bus: AudioNode, dur: number, own = false): AudioNode | null {
    if (!this.ctx || this.voices >= MAX_VOICES + (own ? 12 : 0)) return null;
    this.voices++;
    const c = this.ctx;
    let out: AudioNode = bus;
    if (pan !== 0 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(bus); out = p; }
    setTimeout(() => { this.voices = Math.max(0, this.voices - 1); }, (dur + 1.4) * 1000);
    return out;
  }

  // --------------------------------------------------------------------------- engines
  setEngine(kind: EngineKind) {
    if (!this.ctx) return;
    if (this.engine?.kind === kind) return;
    this.stopEngine();
    if (kind === 'none') return;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.eng);
    const filt = c.createBiquadFilter(); filt.type = kind === 'jet' ? 'bandpass' : 'lowpass'; filt.Q.value = kind === 'jet' ? 0.7 : 1.2;
    const n = this.noiseSrc(true); const ng = c.createGain(); n.connect(filt); filt.connect(ng); ng.connect(g); n.start();
    const osc = c.createOscillator(); osc.type = kind === 'jet' || kind === 'turbine' ? 'triangle' : 'sawtooth';
    const og = c.createGain(); og.gain.value = kind === 'jet' ? 0.05 : kind === 'ship' ? 0.25 : 0.22;
    const ofilt = c.createBiquadFilter(); ofilt.type = 'lowpass'; ofilt.frequency.value = kind === 'jet' ? 4000 : 380;
    osc.connect(ofilt); ofilt.connect(og); og.connect(g); osc.start();
    const osc2 = c.createOscillator(); osc2.type = 'square'; osc2.connect(ofilt); osc2.start();
    let lfo: OscillatorNode | undefined;
    if (kind === 'tank' || kind === 'wheeled') { lfo = c.createOscillator(); lfo.frequency.value = 9; const lg = c.createGain(); lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain); lfo.start(); }
    const nodes: AudioNode[] = [n, filt, ng, osc, ofilt, og, g, osc2];
    let extra: NonNullable<Audio['engine']>['extra'];
    if (kind === 'tank') {
      // track clatter: band-passed noise chopped by a square gate whose rate follows road speed
      const tn = this.noiseSrc(true), tf = c.createBiquadFilter(), tg = c.createGain(), gate = c.createOscillator(), gg = c.createGain();
      tf.type = 'bandpass'; tf.frequency.value = 1800; tf.Q.value = 1.4; tg.gain.value = 0;
      gate.type = 'square'; gate.frequency.value = 6; gg.gain.value = 0.5;
      const vca = c.createGain(); vca.gain.value = 0.5; gate.connect(gg); gg.connect(vca.gain);
      tn.connect(tf); tf.connect(vca); vca.connect(tg); tg.connect(this.eng); tn.start(); gate.start();
      nodes.push(tn, tf, tg, gate, gg, vca);
      extra = { g: tg, f: tf, gate };
    } else if (kind === 'ship') {
      // machinery: turbine whine plus the bow wave and wake wash that grows with speed
      const wn = this.noiseSrc(true), wf = c.createBiquadFilter(), wg = c.createGain();
      wf.type = 'lowpass'; wf.frequency.value = 500; wg.gain.value = 0; wn.connect(wf); wf.connect(wg); wg.connect(this.eng); wn.start();
      const whine = c.createOscillator(), whg = c.createGain(); whine.type = 'sine'; whine.frequency.value = 420; whg.gain.value = 0; whine.connect(whg); whg.connect(g); whine.start();
      nodes.push(wn, wf, wg, whine, whg);
      extra = { g: wg, f: wf, whine, wg: whg };
    }
    this.engine = { kind, nodes, osc, osc2, filt, g, ng, lfo, extra };
  }

  /** Where the listener is relative to the player's own jet: muffled turbine in the cockpit, full roar outside. */
  private jetView: 'cockpit' | 'outside' = 'outside';
  setJetView(v: 'cockpit' | 'outside') { this.jetView = v; }

  updateEngine(throttle: number, speed: number, ab: boolean, alive: boolean) {
    const e = this.engine; if (!e || !this.ctx) return;
    const t = this.ctx.currentTime, th = Math.max(0, Math.min(1, throttle));
    const sm = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.12);
    if (!alive) { sm(e.g!.gain, 0); if (e.extra) sm(e.extra.g.gain, 0); return; }
    switch (e.kind) {
      case 'jet': {
        // in the cockpit the canopy and helmet cut the roar to a low rumble with the turbine whine on top;
        // outside (chase camera) the exhaust roar and afterburner crackle dominate
        const ck = this.jetView === 'cockpit';
        sm(e.g!.gain, (0.35 + th * 0.4 + (ab ? 0.35 : 0)) * (ck ? 0.6 : 1) * JET_ENGINE);
        sm(e.filt!.frequency, ck ? 220 + th * 420 + (ab ? 200 : 0) : 400 + th * 1600 + (ab ? 900 : 0));
        sm(e.filt!.Q, ck ? 1.4 : 0.7);
        sm(e.osc!.frequency, 900 + th * 2600);
        sm(e.osc2!.frequency, 60 + th * 40);
        sm(e.ng!.gain, (ab ? 1.2 : 0.8) * (ck ? 0.55 : 1));
        break;
      }
      case 'prop': // piston engine: a low drone whose pitch follows the throttle, the propeller's beat an octave below
        sm(e.g!.gain, 0.28 + th * 0.36 + (ab ? 0.06 : 0));
        sm(e.osc!.frequency, 62 + th * 48 + (ab ? 8 : 0) + speed * 0.08);
        sm(e.osc2!.frequency, 31 + th * 24 + speed * 0.04);
        sm(e.filt!.frequency, 260 + th * 640 + speed * 2.4);
        break;
      case 'tank': case 'turbine': case 'wheeled':
        sm(e.g!.gain, 0.3 + th * 0.35);
        sm(e.osc!.frequency, (e.kind === 'turbine' ? 300 : 38) + th * (e.kind === 'turbine' ? 500 : 45) + Math.abs(speed) * 1.2);
        sm(e.osc2!.frequency, 19 + th * 22);
        sm(e.filt!.frequency, 220 + th * 500 + Math.abs(speed) * 20);
        if (e.lfo) sm(e.lfo.frequency, 6 + th * 12);
        if (e.extra) { sm(e.extra.g.gain, Math.min(0.32, Math.abs(speed) * 0.035)); sm(e.extra.gate!.frequency, 3 + Math.abs(speed) * 2.2); sm(e.extra.f.frequency, 1300 + Math.abs(speed) * 60); }
        break;
      case 'ship':
        sm(e.g!.gain, 0.25 + th * 0.25);
        sm(e.osc!.frequency, 32 + th * 20);
        sm(e.osc2!.frequency, 16);
        sm(e.filt!.frequency, 260 + Math.abs(speed) * 25);
        if (e.extra) { sm(e.extra.g.gain, Math.min(0.5, Math.abs(speed) * 0.03)); sm(e.extra.f.frequency, 350 + Math.abs(speed) * 45); sm(e.extra.whine!.frequency, 380 + th * 520); sm(e.extra.wg!.gain, 0.01 + th * 0.025); }
        break;
    }
  }

  stopEngine() {
    if (!this.engine) return;
    for (const n of this.engine.nodes) { try { (n as any).stop?.(); } catch { /* not started */ } n.disconnect(); }
    this.engine.lfo?.stop();
    this.engine = null;
  }

  /** Wind/air rush for aircraft, rising with speed. */
  setWind(speed: number, on: boolean) {
    if (!this.ctx) return;
    if (!this.wind && on) { const src = this.noiseSrc(true), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); f.type = 'highpass'; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.eng); src.start(); this.wind = { src, f, g }; }
    if (!this.wind) return;
    const t = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(on ? Math.min(0.5, speed / 600) * WIND : 0, t, 0.2);
    this.wind.f.frequency.setTargetAtTime(300 + speed * 4, t, 0.2);
  }

  /** Background ambience: sea wash near water, breeze over land (0..1 each). */
  setAmbience(sea: number, land: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.ambience) {
      const sn = this.noiseSrc(true), seaF = c.createBiquadFilter(), seaG = c.createGain(), swell = c.createOscillator(), swG = c.createGain();
      seaF.type = 'lowpass'; seaF.frequency.value = 700; seaG.gain.value = 0;
      swell.frequency.value = 0.13; swG.gain.value = 260; swell.connect(swG); swG.connect(seaF.frequency); swell.start();
      sn.connect(seaF); seaF.connect(seaG); seaG.connect(this.amb); sn.start(0, 0.7);
      const ln = this.noiseSrc(true), lf = c.createBiquadFilter(), lg = c.createGain(); lf.type = 'bandpass'; lf.frequency.value = 520; lf.Q.value = 0.5; lg.gain.value = 0;
      ln.connect(lf); lf.connect(lg); lg.connect(this.amb); ln.start(0, 1.3);
      this.ambience = { sea: seaG, seaF, land: lg, nodes: [sn, seaF, seaG, swell, swG, ln, lf, lg] };
    }
    const t = c.currentTime;
    this.ambience.sea.gain.setTargetAtTime(0.16 * sea, t, 0.6);
    this.ambience.land.gain.setTargetAtTime(0.06 * land, t, 0.6);
  }

  // --------------------------------------------------------------------------- one-shots
  /** Distance attenuation: inverse distance with a reference radius per sound size. */
  private env(dist: number, ref = 220) { return Math.max(0, 1 / (1 + dist / ref)); }

  /** A filtered noise burst, with a falling low tone under it (`low`). `own`: our own weapon (not dipped). */
  private burst(src: Src, o: { dur: number; freq: number; q?: number; type?: BiquadFilterType; gain: number; low?: number; pitchDrop?: number; ref?: number; attack?: number; own?: boolean }, delayed?: { dist: number; pan: number }) {
    if (!this.ctx) return;
    const { dist, pan } = delayed ?? this.place(src);
    const v = o.gain * this.env(dist, o.ref);
    if (v < 0.004) return;
    // sound travels at 343 m/s: a distant battleship's report arrives tens of seconds after its flash. Long delays
    // are scheduled on a timer so they do not hold a voice while the sound is still on its way.
    const delay = Math.min(60, dist / 343);
    if (!delayed && delay > 0.4) { setTimeout(() => this.burst(src, o, { dist, pan }), delay * 1000); return; }
    const c = this.ctx, t = c.currentTime + (delayed ? 0 : delay);
    const out = this.voice(pan, o.own ? this.sfx : this.others, o.dur + (delayed ? 0 : delay), o.own); if (!out) return;
    const s = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = o.type ?? 'lowpass';
    // air absorbs high frequencies with distance
    f.frequency.value = o.freq * Math.max(0.12, 1 - dist / 5000); f.Q.value = o.q ?? 0.8;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.attack ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 1.5, o.dur + 0.1);
    if (o.low) {
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(o.low, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.low * (o.pitchDrop ?? 0.4)), t + o.dur);
      const og = c.createGain(); og.gain.setValueAtTime(v * 0.9, t); og.gain.exponentialRampToValueAtTime(0.0008, t + o.dur * 0.8);
      osc.connect(og); og.connect(out); osc.start(t); osc.stop(t + o.dur);
    }
  }

  /** Low rolling thunder that big guns and explosions leave at long range. */
  private rumble(src: Src, size: number) {
    const { dist } = this.place(src);
    if (dist < 1500) return;
    this.burst(src, { dur: 1.6 + size * 0.8, freq: 160, gain: 0.5 + size * 0.25, ref: 1400, attack: 0.25 });
  }

  /** Dips the engines (ours, the wind and other aircraft) by about 7 dB for a moment, and everyone else's weapons to
   *  `others` (gain): our own weapon is firing. */
  private dips = [{ until: 0, level: 1 }, { until: 0, level: 1 }];
  private duck(hold: number, others = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [[this.duckG.gain, 0.45], [this.others.gain, others]].forEach(([g, v], i) => {
      if ((v as number) >= 1) return;
      // a dip already on keeps the deeper level and the later end
      const d = this.dips[i], on = d.until > t;
      d.level = on ? Math.min(d.level, v as number) : (v as number); d.until = Math.max(on ? d.until : 0, t + hold);
      const p = g as AudioParam; p.cancelScheduledValues(t); p.setTargetAtTime(d.level, t, 0.01); p.setTargetAtTime(1, d.until, 0.3);
    });
  }

  /** Rate-limited gunfire per source so streams of rounds do not overload the mixer; the sound follows the calibre. */
  gun(key: string, cal: number, src: Src, rof: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, last = this.lastShot.get(key) ?? 0;
    if (now - last < Math.max(0.035, 1 / rof)) return;
    this.lastShot.set(key, now);
    const own = key.startsWith('me');
    if (own) this.duck(0.12);
    if (cal < 15) this.burst(src, { dur: 0.05, freq: 3400, type: 'bandpass', q: 0.8, gain: 0.4, low: 220, ref: 160, own });
    else if (cal < 35) this.burst(src, { dur: 0.06 + cal * 0.002, freq: 2600 - cal * 30, type: 'bandpass', q: 0.6, gain: 0.6 + cal * 0.012, low: 120 + 600 / cal, ref: 260, own });
    else this.burst(src, { dur: 0.18 + cal * 0.002, freq: 1100, gain: 0.45 + cal * 0.004, low: 90, pitchDrop: 0.5, ref: 400, own });
  }

  /** Close-in weapon bursts: a tearing buzz whose pitch is the barrel cluster's firing rate. */
  ciws(key: string, sys: string, src: Src) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, last = this.lastShot.get(key) ?? 0;
    if (now - last < 0.11) return;
    this.lastShot.set(key, now);
    const hz = sys === 't1130' ? 165 : sys === 'goalkeeper' ? 70 : 75;
    const { dist, pan } = this.place(src);
    const c = this.ctx, t = c.currentTime + Math.min(3, dist / 343), v = (sys === 'phalanx' ? 0.3 : 0.38) * this.env(dist, 420);
    if (v < 0.004) return;
    const out = this.voice(pan, this.others, 0.2); if (!out) return;
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = 2400 * Math.max(0.15, 1 - dist / 5000);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setValueAtTime(v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.18);
    this.burst(src, { dur: 0.12, freq: 3000, type: 'bandpass', q: 0.7, gain: 0.15, ref: 300 });
  }

  /**
   * Tank and naval guns. `big` 0..3: tank guns ~0.3, secondaries ~1, battleship main batteries 2..3. A distance (a
   * number) is our own gun. A naval gun also has a punch around 85 Hz: its main layer sits below 300 Hz and its low
   * tone under 40 Hz, which small speakers barely play, and our own main battery rose less than 1 dB above the battle.
   * Our own naval guns dip everyone else's weapons for the length of the blast.
   */
  cannon(src: Src, big: number) {
    const own = typeof src === 'number';
    if (own) this.duck(0.15 + big * 0.25, big >= 1 ? 0.5 : 1);
    // naval guns fade faster with distance than before (reference 300 + 300 m per size step, was 500): allied ships a
    // few hundred metres away were nearly as loud as our own guns, and a fleet's fire kept the compressor working
    this.burst(src, { dur: 0.5 + big * 0.5, freq: 900 / (1 + big), gain: 0.9 + big * 0.2, low: 70 / (1 + big * 0.5), pitchDrop: 0.35, ref: 300 + big * (big >= 1 ? 300 : 500), own });
    if (big >= 1) this.burst(src, { dur: 0.35 + big * 0.1, freq: 700, gain: 0.45 + big * 0.15, low: 85, pitchDrop: 0.45, ref: 300 + big * 400, own });
    if (big >= 1.5) this.burst(src, { dur: 0.25, freq: 2200, type: 'bandpass', q: 0.5, gain: 0.35, ref: 600, own }); // muzzle blast crack
    this.rumble(src, big);
  }
  explosion(src: Src, size: number) {
    this.burst(src, { dur: 0.8 + size * 0.6, freq: 700 / (1 + size * 0.4), gain: 0.8 + size * 0.3, low: 55, pitchDrop: 0.3, ref: 250 + size * 300 });
    if (size >= 1) this.rumble(src, size * 0.7);
  }
  impact(src: Src, metal: boolean) { this.burst(src, { dur: metal ? 0.18 : 0.12, freq: metal ? 3200 : 1200, type: metal ? 'bandpass' : 'lowpass', q: metal ? 4 : 0.7, gain: 0.35, ref: 200 }); }
  splash(src: Src, size: number) { this.burst(src, { dur: 0.5 + size * 0.3, freq: 1500, gain: 0.35 + size * 0.1, ref: 250 + size * 200, attack: 0.03 }); }

  /**
   * Sonic boom: the N-wave of a supersonic aircraft's shock cone sweeping over the listener — two sharp cracks a
   * tenth of a second apart and a short rumble. Called when the cone reaches the listener, so no extra delay.
   */
  sonicBoom(dist: number, size: number) {
    const at = { dist, pan: 0 }, gap = 90 + Math.min(80, size * 3);
    this.burst(dist, { dur: 0.1, freq: 2400, gain: 1.1, low: 48, pitchDrop: 0.5, ref: 2500, attack: 0.002 }, at);
    setTimeout(() => this.burst(dist, { dur: 0.12, freq: 2000, gain: 1.0, low: 42, pitchDrop: 0.5, ref: 2500, attack: 0.002 }, at), gap);
    this.burst(dist, { dur: 1.4, freq: 180, gain: 0.45, ref: 4000, attack: 0.05 }, at);
  }

  /** Other aircraft heard from outside: a looping roar for the nearest one, with Doppler pitch and distance. */
  private fly: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode; o: OscillatorNode; og: GainNode } | null = null;
  flyby(dist: number, doppler: number, thr: number, ab: boolean, on: boolean) {
    if (!this.ctx) return;
    if (!this.fly && on) {
      const c = this.ctx, src = this.noiseSrc(true), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
      f.type = 'bandpass'; f.Q.value = 0.6; g.gain.value = 0; o.type = 'triangle'; og.gain.value = 0;
      // an engine sound: on the engine bus (its volume slider, and the dip under our own gunfire)
      src.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(this.eng); src.start(); o.start();
      this.fly = { src, f, g, o, og };
    }
    if (!this.fly) return;
    const t = this.ctx.currentTime, v = on ? (0.55 + thr * 0.35 + (ab ? 0.3 : 0)) * this.env(dist, 450) * FLYBY : 0;
    this.fly.g.gain.setTargetAtTime(v, t, 0.15);
    this.fly.f.frequency.setTargetAtTime((300 + thr * 900 + (ab ? 500 : 0)) * doppler * Math.max(0.2, 1 - dist / 6000), t, 0.1);
    this.fly.o.frequency.setTargetAtTime((700 + thr * 1800) * doppler, t, 0.1);
    this.fly.og.gain.setTargetAtTime(dist < 900 ? 0.04 : 0, t, 0.2);
  }

  /** Missile launches differ by type: canister boosters bang then roar, VLS cells blast upward, small SAMs hiss. */
  /** `own`: we fired it (louder, and the engines dip): an air-to-air missile leaving our own jet was a hiss under the
   *  engine, 1 dB above it. */
  launch(src: Src, kind: LaunchKind | boolean = 'aam', own = false) {
    if (!this.ctx) return;
    const k: LaunchKind = kind === true ? 'ad' : kind === false ? 'aam' : kind;
    const { dist, pan } = this.place(src);
    const c = this.ctx, t = c.currentTime + Math.min(3, dist / 343);
    const big = k === 'ashm' || k === 'vls' ? 1 : 0;
    const v = (k === 'ad' ? 0.4 : k === 'atgm' ? 0.45 : big ? 0.75 : 0.6) * this.env(dist, big ? 600 : 300) * (own ? 1.5 : 1);
    if (v < 0.004) return;
    const dur = big ? 2.6 : k === 'ad' ? 1.4 : 1.8;
    if (own) this.duck(0.7);
    const out = this.voice(pan, own ? this.sfx : this.others, dur, own); if (!out) return;
    const s = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    const f0 = k === 'vls' ? 300 : k === 'ashm' ? 380 : k === 'ad' ? 900 : 500, f1 = k === 'vls' ? 1600 : k === 'ashm' ? 1300 : 2600;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 * Math.max(0.2, 1 - dist / 6000), t + 0.7);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (big ? 0.02 : 0.05)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, 0, dur + 0.1);
    if (big) this.burst(src, { dur: 0.6, freq: 500, gain: 0.7, low: 60, ref: 500, own }); // booster ignition / hatch blast
  }

  /** Torpedo leaving its tube: compressed-air thump and a splash. */
  torpedo(src: Src) {
    this.burst(src, { dur: 0.25, freq: 380, gain: 0.55, low: 95, pitchDrop: 0.6, ref: 260 });
    setTimeout(() => this.splash(src, 0.6), 220);
  }

  click() { this.beep(1400, 0.03, 0.15, 'square'); }
  hit() { this.beep(2200, 0.05, 0.25, 'triangle'); }
  kill() { this.beep(880, 0.09, 0.3, 'triangle'); setTimeout(() => this.beep(1320, 0.14, 0.3, 'triangle'), 90); }
  /** Missile approach warning. */
  warn() { this.beep(620, 0.12, 0.16, 'square', 0.6); }
  /** Torpedo warning: a falling sonar-like ping. */
  torpWarn() { this.sweep(1500, 700, 0.35, 0.16); }
  /** An engine runs down, and one is spun up again. */
  engineStop() { this.sweep(420, 60, 1.4, 0.2); }
  engineStart() { this.sweep(120, 620, 1.6, 0.12); }
  /** Radar lock / laser warning: fast high double chirp. */
  rwr() { this.beep(1900, 0.05, 0.15, 'square', 0.7); setTimeout(() => this.beep(1900, 0.05, 0.15, 'square', 0.7), 70); }
  /** Short low double buzz: the weapon could not fire. */
  /** Radar warning receiver: a new radar is searching. Quieter and lower than the lock tone. */
  radarSearch() { this.beep(1150, 0.04, 0.07, 'sine', 0.5); }
  denied() { this.beep(220, 0.07, 0.12, 'square', 0.7); setTimeout(() => this.beep(180, 0.09, 0.12, 'square', 0.7), 80); }

  /** A tone that falls away over `dur` seconds, or (`hold`, a share of `dur`) stays at full level first: a warning
   *  that decays from its first sample is gone within about 10 ms and is heard as a click under an engine. */
  beep(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', hold = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); if (hold) g.gain.setValueAtTime(vol, t + dur * hold); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(this.ui); o.start(t); o.stop(t + dur + 0.02);
  }
  private sweep(f0: number, f1: number, dur: number, vol: number) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(this.ui); o.start(t); o.stop(t + dur + 0.02);
  }

  /** Continuous cockpit tone: 0 off, 1 searching growl, 2 locked steady tone. */
  setTone(mode: 0 | 1 | 2, pitch = 1000) {
    if (!this.ctx) return;
    if (!this.tone && mode) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; g.gain.value = 0; o.connect(g); g.connect(this.ui); o.start();
      this.tone = { osc: o, g };
    }
    if (!this.tone) return;
    const t = this.ctx.currentTime;
    this.tone.g.gain.setTargetAtTime(mode === 0 ? 0 : mode === 1 ? 0.05 + 0.04 * Math.sin(t * 30) : 0.12, t, 0.03);
    this.tone.osc.frequency.setTargetAtTime(mode === 2 ? pitch * 1.6 : pitch * (0.8 + 0.1 * Math.sin(t * 13)), t, 0.03);
  }

  setLaser(on: boolean, heat: number) {
    if (!this.ctx) return;
    if (!this.laser && on) {
      const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 110; o2.type = 'sine'; o2.frequency.value = 3200; g.gain.value = 0;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      o.connect(f); o2.connect(g); f.connect(g); g.connect(this.sfx); o.start(); o2.start();
      this.laser = { osc: o, osc2: o2, g };
    }
    if (!this.laser) return;
    const t = this.ctx.currentTime;
    this.laser.g.gain.setTargetAtTime(on ? 0.12 : 0, t, 0.05);
    this.laser.osc2.frequency.setTargetAtTime(2800 + heat * 1800, t, 0.1);
  }

  stopAll() {
    this.stopEngine(); this.setTone(0); this.setLaser(false, 0); this.setWind(0, false);
    if (this.ambience) { for (const n of this.ambience.nodes) { try { (n as any).stop?.(); } catch { /* not started */ } n.disconnect(); } this.ambience = null; }
  }
}

export const audio = new Audio();
