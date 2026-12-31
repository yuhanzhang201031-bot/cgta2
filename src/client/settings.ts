// Persistent player settings and graphics presets.

export type Preset = 'low' | 'medium' | 'high' | 'ultra';

export interface Graphics {
  preset: Preset;
  renderScale: number;      // fraction of device pixel ratio
  antialias: boolean;       // MSAA (applied on reload)
  shadows: 0 | 1024 | 2048 | 4096;
  waterReflections: 'sky' | 'planar';
  viewDistance: number;     // metres
  treeDensity: number;      // 0..1
  particles: number;        // max particles
  clouds: number;           // 0..1 density multiplier
  terrainDetail: 1 | 2;     // finest terrain step (1 = full grid)
  detailNormals: boolean;
  /** effect detail: particle counts, debris, distant smoke and model detail distances */
  effects: 'low' | 'medium' | 'high';
}

export const PRESETS: Record<Preset, Omit<Graphics, 'preset'>> = {
  low: { effects: 'low', renderScale: 0.7, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false },
  medium: { effects: 'medium', renderScale: 0.85, antialias: true, shadows: 1024, waterReflections: 'sky', viewDistance: 8000, treeDensity: 0.6, particles: 3500, clouds: 0.7, terrainDetail: 1, detailNormals: true },
  high: { effects: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true },
  ultra: { effects: 'high', renderScale: 1.25, antialias: true, shadows: 4096, waterReflections: 'planar', viewDistance: 15000, treeDensity: 1, particles: 10000, clouds: 1, terrainDetail: 1, detailNormals: true },
};

export interface Settings {
  name: string;
  server: string;           // empty = same origin
  gfx: Graphics;
  fov: number;
  sensitivity: number;
  invertY: boolean;
  camSmooth: number;
  chaseDist: number;
  airControl: 'mouse' | 'keyboard';
  masterVol: number; sfxVol: number; engineVol: number; uiVol: number; ambVol: number;
  touchScale: number;
  showFps: boolean;
  adaptiveScale: boolean;
  tutorialDone: boolean;
  lineup: Record<string, { vid: string; loadout: number }>;
  /** saved air-defence loadout per ship id (validated again by the server) */
  adLoadouts: Record<string, string[]>;
  /** chosen paint scheme per vehicle id (cosmetic only) */
  skins: Record<string, string>;
  /** fly with display-team wingmen in solo practice when a team livery is chosen (cosmetic) */
  formation: boolean;
  /** solo practice flight model: post-stall physics (default) or the classic arcade model */
  flightModel?: 'physics' | 'classic';
  /** solo practice load for the physics model (fuel and stores mass) */
  practiceLoad?: 'clean' | 'light' | 'half' | 'full';
  /** solo practice: draw the trajectory line */
  flightTrail?: boolean;
  /** solo practice: realistic fuel load and burn, engines stop when empty (off by default; matches are unaffected) */
  practiceFuel?: boolean;
  /** offline: the simple radar, which always sees what is in range and in the open (off by default) */
  simpleRadar?: boolean;
  /**
   * aircraft armory per vehicle id: the custom loadout being flown (lineup loadout -1) and up to three saved presets,
   * each a list of [store id, count]. Validated again on load (client) and on spawn (server).
   */
  armory: Record<string, { cur?: [string, number][]; presets?: ([string, number][] | null)[]; plan?: string[]; plans?: (string[] | null)[]; lo?: number }>;
}

const KEY = 'steelhorizon.settings.v1';

function detectPreset(): Preset {
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
  if (mobile) return 'low';
  const mem = (navigator as any).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (mem <= 4 || cores <= 4) return 'medium';
  return 'high';
}

function defaults(): Settings {
  const preset = detectPreset();
  return {
    name: 'Pilot' + Math.floor(100 + Math.random() * 900), server: '',
    gfx: { preset, ...PRESETS[preset] },
    fov: 70, sensitivity: 1, invertY: false, camSmooth: 0.5, chaseDist: 1,
    airControl: 'mouse', masterVol: 0.8, sfxVol: 0.9, engineVol: 0.6, uiVol: 0.6, ambVol: 0.7, touchScale: 1, showFps: false, adaptiveScale: true, tutorialDone: false,
    lineup: {}, adLoadouts: {}, skins: {}, armory: {}, formation: true,
  };
}

function load(): Settings {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    return { ...d, ...s, gfx: { ...d.gfx, ...(s.gfx ?? {}) }, lineup: { ...(s.lineup ?? {}) }, adLoadouts: { ...(s.adLoadouts ?? {}) }, skins: { ...(s.skins ?? {}) }, armory: { ...(s.armory ?? {}) } };
  } catch { return d; }
}

export const settings: Settings = load();

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage unavailable */ }
}

export function applyPreset(p: Preset) {
  settings.gfx = { preset: p, ...PRESETS[p] };
  saveSettings();
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
