import { shapedWorlds } from '../shared/buildingShape';
import { MAPFIT_ROOMS } from '../shared/mapFit';
import { sitIn } from './render/rigJets';
import { DUEL_AIR, isDuelAir, isProp, muzzleOf } from '../shared/duelair';
import { duelMeets, duelStores, duelTrig } from './duelPlay';
import './duelWords';
import { frontRoster } from '../shared/fronts';
import { FRONT_AIRFIELD_HITS, isAirFront } from '../shared/airfront';
import { airFrontGoal } from './airfrontWords';
import { airFrontHangars, airFrontScenery } from './airfrontScenery';
import {gearHeight} from "../shared/physics";
import {lookName, readLook, renderLook} from './formalAirLooks';
import { lookDef } from '../shared/lookFlight';
import {localAircraft as appearanceModels} from './flightRoster';
import {weatherAt,visualWeatherSeed,type VisualWeatherPhase} from './render/weather';
import {pacificCarrier} from './carrierPractice';
import {carrierArt} from './render/practiceCarrierArt';
import { freshButtons, readButtonState } from './buttons';
import { seaFootprint, touchesSea, stopAtSea } from '../shared/physics';
import { rules, dodgeText } from './deck/arcade';
import { FrameBudget } from './render/frameBudget';
import { updateShipLod } from './render/shipLod';
// One running match on the client: builds the 3D world, drives the locally controlled vehicle,
// interpolates everything else from server snapshots, and turns server events into effects and sound.
import * as THREE from 'three';
import { F, MODE_CLASSES, PlayerInfo, RoomOpts } from '../shared/protocol';
import { readEngines, type EngineScene, type EngineState } from './engineHud';
import { decodeExtra, decodeRadar, decodeScreen, nextContact } from '../shared/radar';
import type { RadarExtra, RadarScreen, RadarView, ScanWidth } from '../shared/radar';
import { envForTime } from '../shared/daytime';
import { MAP_BY_ID } from '../shared/maps';
import { VID_LIST } from '../shared/match';
import { clamp, wrapAngle } from '../shared/noise';
import { Body, PhysState, SIM_DT, hullCapsule, isGroundDef, refitGround, separateVehicle, settleGround, aimMounts, airAutopilot, elevLimits, forwardOf, gunDir, gunOrigin, muzzlePos, newInput, newState, shellStep, shellSubsteps, solveShellPitch, stepAir, stepGround, stepShip, turretWorld } from '../shared/physics';
import { ALL_VEHICLES, MissileSpec, ShellSpec, Slot, VEHICLES, VehicleDef, isAir, isNaval, weaponsFor } from '../shared/vehicles';
import { THEME_IDS, skinFromIndex, skinsFor } from '../shared/skins';
import { ownSkin } from './privateSkin';
import { AD_SYSTEMS, WGroup, adFromCode, groupVsAir, shipWeapons, slotGroup } from '../shared/naval';
import { OwnShipFade, shipChase, shipFrame, shipSight } from './shipcam';
import { barrelMuzzle, machAt, mountGeom, mountLoAt, mountWantElev, shellMaxRange } from '../shared/physics';
import { getLang, onLangChange, t, tOr, td } from './i18n';
import { World, buildWorld, zoneRadius } from '../shared/world';
import { audio } from './audio';
import { Hud } from './hud';
import { Input } from './input';
import { Transport, type LocalTransport } from './net';
import { settings } from './settings';
import { PhysicsFlight } from '../shared/flight/v165';
import { cameraHint, type CameraHint } from '../shared/flight/camera';
import { hermite } from '../shared/flight/trajectory';
import { MANEUVER_LABEL } from '../shared/flight/maneuvers';
import { Environment3D } from './render/env';
import { GroundCover } from './render/grass';
import { FX } from './render/fx';
import { RepairCrews } from './render/repairCrew';
import { crewGradeFromFlags } from '../shared/landRepair';
import { NukeFx } from './render/nukefx';
import { DropBox } from './render/dropbox';
import { AIRFIELD_HITS, nukeLeadNeeded } from '../shared/armory';
import {CondensationFX,condensationMesh} from './render/condensation';
import {cockpitEye,cockpitFov,showPilotHead,trimAirCamera} from './airViewArt';
import { VModel, createModel, disposeModel } from './render/models';
import { disposeHazeScreen } from './render/haze';
import { placeLinks, trackPathOf } from './render/models_tank';
import {CabinSwitch} from './cabinSwitch';
import { animateAir } from './render/airanim';
import { flightModel } from './render/stores';
import { MISSILES as MISSILE_ART, MissileFX, createMissileVisual, pumpSkinBakes, setSkinBaking, type MissileVisual } from './ext/missiles/index.js';
import { AIR_STORES, Item, customWeapons, itemsFromCode } from '../shared/armory';
import { LOOK_SHELLS } from '../shared/lookGuns';
import { SkySystem } from './render/sky';
import { GLOW, addNavGlows } from './render/glow';
import { installSoloRelief } from './render/hollows';
import { Terrain } from './render/terrain';
import { installPacificLandscape } from './render/mapPacific';
import { BigTerrain } from './render/big/terrain';
import { BigScenery } from './render/big/scenery';
import { BigWorld } from '../shared/big/bigworld';
import { bigMapBase } from './big/load';
import { Wakes, Water } from './render/water';

export interface CapView { id: string; owner: number; prog: number; contested: boolean; x: number; z: number; r: number; kind: 'land' | 'sea'; name: string }

interface Snap { t: number; x: number; y: number; z: number; q: THREE.Quaternion; spd: number; /** aircraft: world velocity (post-stall flight: not along the nose) */ v?: [number, number, number]; /** aircraft: thrust-vectoring nozzle angles (rad), when the sender flies the post-stall model */ noz?: [number, number]; ty: number; tp: number; ax: number; ay: number; az: number; thr: number; cp: number; cr: number; cy: number; flags: number; hp: number; extra: any }

export interface Remote {
  id: number; vid: string; def: VehicleDef; team: number; owner: number; model: VModel;
  alive: boolean; spotted: boolean; spotCheck: number; hp: number; flags: number; extra: any;
  pos: THREE.Vector3; q: THREE.Quaternion; yaw: number; vel: THREE.Vector3; speed: number; ty: number; tp: number; thr: number; cp: number; cr: number; cy: number;
  /** aircraft: thrust-vectoring nozzle angles (rad) from the post-stall model, when known */
  noz?: [number, number];
  /** The previous life was superseded at the very same local spawn point. Render-only. */
  retiredVisual?: boolean;
  buf: Snap[]; kindLabel: string; deadAt: number; seen: number; lastFire: number;
  gunT: number[]; fxT: number; trailT: number; ship?: PhysState; charred: boolean;
  /** Aircraft-only visual puffs; independent of movement and audio. */
  vapour?: CondensationFX;
  /** ships: equipped weapons (incl. air defence) decoded from the snapshot loadout code, and live AD fire tuples */
  adCode: string; adW: Slot[] | null; adFire: number[]; adT: number[];
  /** heading change rate (rad/s, smoothed) for the track speed difference while turning */
  yawPrev: number; yawRate: number;
  /** aircraft: stores on the pylons as last sent by the server ('id:hung:visible,...') */
  storeCode: string;
}

interface MView { id: number; team: number; spec: MissileSpec | undefined; target: number; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; mesh: THREE.Object3D; buf: { t: number; p: THREE.Vector3; d: THREE.Vector3; s: number; motorTime?:number }[]; trailT: number; age: number; seen: number; flame: THREE.Object3D | null; smoke: number; scale: number; /** detailed model, plume and smoke ribbon (ext/missiles) */ vis?: MissileVisual }

export interface GameHooks {
  onRespawnNeeded(wait: number): void;
  onSpawned(): void;
  onMenu(): void;
  onChat(): void;
  onEnd(result: any): void;
  onRestart(): void;
  onLeave(reason: string): void;
}

const MISSILE_SPECS = new Map<string, MissileSpec>();
for (const v of [...ALL_VEHICLES, ...DUEL_AIR]) for (const ws of [v.weapons, ...(v.loadouts ?? []).map((l) => l.weapons)]) for (const s of ws) {
  if (s.kind === 'missile' || s.kind === 'bomb') MISSILE_SPECS.set(s.missile.id, s.missile);
  if (s.kind === 'torpedo') MISSILE_SPECS.set(s.spec.id, s.spec);
}
for (const sys of Object.values(AD_SYSTEMS)) if (sys.missile) MISSILE_SPECS.set(sys.missile.id, sys.missile);
// armory-only stores (no factory preset carries them, e.g. LRASM and YJ-12) are fired from custom and AI loadouts:
// without them here those missiles flew as a grey placeholder cylinder with no exhaust and no name in the HUD
for (const sp of AIR_STORES) if (!MISSILE_SPECS.has(sp.id)) MISSILE_SPECS.set(sp.id, sp);
const SHELL_SPECS = new Map<string, ShellSpec>(LOOK_SHELLS.map((s) => [s.id, s]));
for (const v of [...ALL_VEHICLES, ...DUEL_AIR]) for (const ws of [v.weapons, ...(v.loadouts ?? []).map((l) => l.weapons)]) for (const s of ws) {
  if (s.kind === 'gun') SHELL_SPECS.set(s.shell.id, s.shell);
  if (s.kind === 'cannon' || s.kind === 'battery') for (const sh of s.shells) SHELL_SPECS.set(sh.id, sh);
}

const DRAG_SCALE = 0.12;
const INTERP = 0.11;
const TELEGRAPH = [-0.4, 0, 0.25, 0.5, 0.75, 1];
const TELEGRAPH_LABEL = ['tg.astern', 'tg.stop', 'tg.q', 'tg.half', 'tg.3q', 'tg.full'];
/** touch speed presets → engine telegraph positions for ships */
const SHIP_PRESET = [0, 1, 3, 5];
const GROUND_PRESET = [-1, 0, 0.5, 1];
/** zoom magnification limits per vehicle kind */
const ZOOM_RANGE = { ship: [2, 16, 6], ground: [1.8, 10, 4.5] } as const;
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const modText = (k: string) => tOr('modn.' + k, k);
const STAB_D = new THREE.Vector3(), STAB_Q = new THREE.Quaternion(), STAB_Y = new THREE.Vector3(0, 1, 0);
const LOD_DIST = { low: 1200, medium: 2500, high: 4500 } as const;
// aircraft drop to their simplified hull sooner: the close model carries cockpit, gear bays, stores and fans
const AIR_LOD = { low: 260, medium: 480, high: 900 } as const;
/** ground vehicles: distance (divided by zoom) beyond which bolts, wheels and stowage give way to the simple far set */
const GROUND_LOD = { low: 120, medium: 220, high: 380 } as const;

/**
 * Blast used by the building collapse for an existing impact event (units: a tank HE shell is 30, radius in m).
 * size: the event's s (0 bullets and small autocannon, 1 tank and other shells, 2 heavy naval shells); 2 and 3 are
 * also used for missile/bomb 'boom' events (sp.dmg <= 500 and > 500). calibre (mm) refines naval shells.
 */
function blastOf(size: number, calibre: number): { energy: number; radius: number } {
  if (calibre > 0) return { energy: Math.max(30, (calibre / 100) ** 2 * 25), radius: 1.5 + calibre / 80 };
  if (size <= 0) return { energy: 3, radius: 0.8 };
  if (size === 1) return { energy: 30, radius: 2.2 };
  return size >= 3 ? { energy: 500, radius: 9 } : { energy: 120, radius: 5 };
}

/** tracked vehicles: distance (divided by zoom) within which each road wheel is drawn turning on its own */
const WHEEL_LOD = { low: 45, medium: 70, high: 110 } as const;
/** tracked vehicles: distance (divided by zoom) within which individual track links are drawn; a belt beyond */
const LINK_LOD = { low: 35, medium: 60, high: 100 } as const;
const KICK_V = new THREE.Vector3(), KICK_P = new THREE.Vector3();
/** Calibre (mm) of a naval shell from its blast radius (the vehicle table sets AP at cal/120 and HE at cal/45). */
const navalCal = (s: ShellSpec) => (s.type === 'HE' ? s.radius * 45 : s.radius * 120);
// shell-hole decals: scorched ring with a dark hole (penetrations) or a grey scuff (shatters, HE on armour)
const DECAL_GEO = new THREE.PlaneGeometry(1, 1);
const decalTex = (hole: boolean) => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hole) { grd.addColorStop(0, 'rgba(5,4,3,1)'); grd.addColorStop(0.3, 'rgba(10,8,6,0.95)'); grd.addColorStop(0.55, 'rgba(40,30,22,0.7)'); grd.addColorStop(1, 'rgba(30,26,22,0)'); }
  else { grd.addColorStop(0, 'rgba(40,38,36,0.85)'); grd.addColorStop(0.5, 'rgba(60,56,52,0.5)'); grd.addColorStop(1, 'rgba(60,56,52,0)'); }
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  if (hole) { g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { const a = k * 0.9 + Math.random() * 0.4; g.beginPath(); g.moveTo(32 + Math.cos(a) * 8, 32 + Math.sin(a) * 8); g.lineTo(32 + Math.cos(a) * (14 + Math.random() * 8), 32 + Math.sin(a) * (14 + Math.random() * 8)); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
let decalPen: THREE.Material | null = null, decalScuff: THREE.Material | null = null;
const DECAL_MAT_PEN = () => (decalPen ??= new THREE.MeshBasicMaterial({ map: decalTex(true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
const DECAL_MAT = () => (decalScuff ??= new THREE.MeshBasicMaterial({ map: decalTex(false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));

/** A gun round's calibre in mm, from its name ('7.62mm', '30mm APDS'), for the gun's sound. Reading it from the id
 *  gave 20 mm to every machine gun ('mg', 'hmg') and autocannon ('ac30'). */
function calibre(sh: ShellSpec) { const m = /(\d+(?:\.\d+)?)\s*mm/.exec(sh.name) ?? /^(\d+)/.exec(sh.id); return m ? +m[1] : 20; }

export class Game {
  // scene
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  world: World;
  sky: SkySystem; terrain: Terrain | BigTerrain; scenery?: BigScenery; water: Water; wakes: Wakes; env: Environment3D; grass: GroundCover; fx: FX; mfx: MissileFX; nukes!: NukeFx; drop!: DropBox; hud: Hud;
  /** ground crews around landed jets under repair (landRepair.ts / repairCrew.ts) */
  crews: RepairCrews;
  /** airfield strike: bombing runs each team's airfield has taken (undefined when the objective is off) */
  afHits?: number[];
  private strikeEl: HTMLElement | null = null;
  /** The objective line, for the part of the display that decides how much of it to show. */
  get strikePanel() { return this.strikeEl; }
  // match state
  code: string; opts: RoomOpts; pid: number; team: number;
  players: PlayerInfo[] = []; tickets = [0, 0]; maxTickets = 1; timeLeft = 0;
  caps: CapView[] = [];
  inMatch = true; ended = false; showBoard = false; boardToggle = false;
  fpsShown = 0; dpr = 1;
  // my vehicle
  me: any = null;
  playerAirframe=''; // local renderer choice, never replicated
  myEnt = -1; myVid = ''; myDef: VehicleDef | null = null; loadout = 0;
  /** aircraft custom armory loadout of the current life (null: factory preset) */
  custom: Item[] | null = null;
  alive = false; local: PhysState | null = null; kindKey: 'air' | 'ground' | 'ship' = 'ground';
  weapons: Slot[] = []; ws = 0; shellIdx = 0;
  lockTarget = -1; manualLock = false;
  /** Own radar, once per snapshot. Null where the room has no radar rules (online): everything then works as before. */
  radar: RadarView | null = null; radarExtra: RadarExtra | null = null;
  /** Everything the radar screen may draw, once per snapshot (fields: src/shared/radar/radarScreen.ts). Null where the room has no radar rules. */
  radarScreen: RadarScreen | null = null; private radarScreenAt = 0;
  /** Scan width and antenna height the player chose; kept through a respawn. */
  /** when each radar searching for me was last heard, for the sound */
  private heardAt = new Map<number, number>();
  private radarKnob: { w: ScanWidth; t: number | null } = { w: 2, t: null };
  /** Own engines, once per snapshot. Null where engines cannot stop (online rooms). */
  engines: EngineState | null = null;
  aimDir = new THREE.Vector3(0, 0, 1); aimPoint = new THREE.Vector3(); aimDist = -1;
  torpLead: THREE.Vector3 | null = null;
  leadPoint: THREE.Vector3 | null = null; gunMarker: THREE.Vector3 | null = null; gunOnTarget = false;
  /**
   * Why the gun is not on the reticle: 'traverse' (turret or mounts still turning), 'elev' (outside the gun's
   * elevation limits at this bearing), 'arc' (no mount can bear), 'blocked' (terrain or a building is in the
   * line of fire before the aim point), 'range' (beyond the shell's reach) or '' when the shot will land on the reticle.
   */
  /** angle between where the gun points and where it is asked to point (rad) */
  aimErr = 0;
  aimState: '' | 'traverse' | 'elev' | 'arc' | 'blocked' | 'range' = '';
  /** ships: the selected battery's mounts that can bear / are laid on the target, and where each currently points */
  mountsBearing = 0; mountsReady = 0; mountsTotal = 0; mountMarks: THREE.Vector3[] = [];
  /** camera ray used for aiming this frame (the screen-centre reticle), before camera shake */
  aimOrigin = new THREE.Vector3(); aimRay = new THREE.Vector3(0, 0, 1);
  zoomed = false; camYaw = 0; camPitch = 0; cameraMode = 0;
  freeYaw = 0; freePitch = 0;
  throttle = 0; abLatch = false; telegraph = 1;
  /** ship air-defence loadout of the current vehicle, automatic defence switch and target priority */
  ad: string[] = []; adAuto = true; adPri = 0;
  /** zoom: latched on touch (toggle), magnification adjustable with the wheel or +/- */
  zoomLatch = false; zoomMag = 4.5; private wasZoomed = false;
  /** touch speed preset for ground vehicles (null = keyboard control) */
  groundPreset: number | null = null;
  /** recent "cannot fire" feedback per weapon slot: [time, reason] */
  blk = new Map<number, [number, string]>();
  salvo = false;
  remotes = new Map<number, Remote>();
  missiles = new Map<number, MView>();
  // timing
  photo: { ent?: number; off: [number, number, number]; look?: [number, number, number]; fov?: number; world?: boolean } | null = null;
  private flightShow: { kind: 'showSpiral'; start: number; entity: number } | null = null;
  private flightShowRotation = new THREE.Quaternion();
  /** post-stall physics flight model for our own aircraft (null = classic stepAir) */
  private pf: PhysicsFlight | null = null;
  private pfState: PhysState | null = null;
  private pfSeen = 0;
  private pfHint: CameraHint = { heading: 0, dist: 1, lift: 0, weight: 0 };
  weatherPhase:VisualWeatherPhase='map';
  private readonly weatherSeed:number;
  private readonly weatherJoinedAt:number;
  t = 0; clockOffset = 0; clockInit = false; lastSnapAt = 0;
  private stTimer = 0; private previousButtons = 0; private spotTimer = 0; private lockTimer = 0; private fpsAcc = 0; private fpsN = 0;
  private deathT = -1; private respawnShown = false; private pendingSpawn = false;
  /** Last spawn request, retried when it was refused only because the respawn wait had a moment left. */
  private lastSpawn: Parameters<Game['requestSpawn']> | null = null; private spawnTries = 0; private spawnRetryT = 0; private spawnTimeoutT = 0;
  private shake = 0; private gunLocalT: number[] = []; private lastMws = 0; lastTw = 0; lastRwr = 0; private crashedSent = false;
  private frustum = new THREE.Frustum(); private _m = new THREE.Matrix4();
  private camPos = new THREE.Vector3(); private camLook = new THREE.Vector3(); private camInit = false;
  /** sight/chase transition: the camera glides between the two positions and fields of view instead of jumping */
  private camBlend = 0; private camBlendFrom = new THREE.Vector3(); private camBlendFov = 70; private camBlendPrev = new THREE.Vector3(); private camBlendPrevFov = 70;
  /** player's own ship: parts crossing the aiming area fade out (screen-space dither), the rest stays as drawn */
  private ownFade = new OwnShipFade(); private fadeK = 0;
  /** measured size of our own ship used for the camera framing (read by the camera check script) */
  camFrame: ReturnType<typeof shipFrame> | null = null;
  private charMat = new Map<string, THREE.Material>();
  /**
   * Shader warm-up (see warmStep): what is still to be drawn once while the spawn screen is up, and the models
   * already drawn, kept so their materials hold on to the compiled programs.
   */
  private warmQ: (() => THREE.Object3D)[] = [];
  private warmed: THREE.Object3D[] = [];
  private warmBusy: THREE.Object3D | null = null; private warmReady = false; private warmNext = 0;
  private tutorial: { step: number; t: number } | null = null;
  paused = false;

  /** Live language switching: HUD text and touch labels are rebuilt without leaving the match. */
  private canopySwitch:CabinSwitch;
  private offLang = onLangChange(() => { this.hud?.refreshLang(); if (this.input.touchActive) this.input.buildTouch(); });
  constructor(public renderer: THREE.WebGLRenderer, public transport: Transport, joined: any, public input: Input, hudRoot: HTMLElement, public overlay: HTMLCanvasElement, public hooks: GameHooks, tutorial = false) {
    this.code = joined.code; this.opts = joined.opts; this.pid = joined.pid; this.team = joined.team;
    this.weatherSeed=visualWeatherSeed(this.code+'|'+this.opts.map);
    this.weatherJoinedAt=Number.isFinite(joined.st)?joined.st:0;
    this.players = joined.players ?? []; this.maxTickets = joined.mt || 1;
    const def = MAP_BY_ID[this.opts.map];
    const gfx = settings.gfx;
    this.world = buildWorld(def, true);
    // 离线：自己飞机的碰撞也按画面里楼的形状算，和本机房间里一样（shared/buildingShape.ts）
    if (transport.local && MAPFIT_ROOMS.local) shapedWorlds.add(this.world);
    // air capture widens the zones on the server; draw the rings, beams and map circles at the size that counts
    if (this.opts.mode === 'air' && this.opts.objective === 'capture') for (const c of this.world.captures) c.r = zoneRadius(c.r, true);
    this.camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 1.5, this.world instanceof BigWorld ? 130000 : 90000);
    // layer 2 holds things kept out of the water reflection (the capture zones' walls of light, some particles); the
    // view camera must render it, or the zone walls never show
    this.camera.layers.enable(2);
    this.sky = new SkySystem(this.scene, renderer, envForTime(def.env, this.opts.tod), gfx);
    this.scene.environment = this.sky.envRT?.texture ?? null;
    const home=transport.local?(transport as Partial<LocalTransport>).room?.match.w:undefined;
    installSoloRelief(this.world, home);
    this.terrain = this.world instanceof BigWorld ? new BigTerrain(this.world, gfx, renderer, bigMapBase(def.tiles!)) : new Terrain(this.world, gfx);
    this.scene.add(this.terrain.group);
    this.water = new Water(this.world, this.sky, gfx.waterReflections === 'planar', def.env.rain, gfx.effects);
    if (def.id === 'pacific' && this.terrain instanceof Terrain) void installPacificLandscape(this.terrain, this.water);
    this.wakes = new Wakes(this.world instanceof BigWorld ? undefined : this.water.heightTex);
    this.wakes.setQuality(gfx.effects);
    this.scene.add(this.water.mesh, this.wakes.group);
    if(def.id==='pacific')this.scene.add(carrierArt(pacificCarrier));
    const extra = airFrontScenery(this.world); if (extra) this.scene.add(extra);
    // foam is drawn unlit: at night it takes the moon's dimmer light
    if (this.sky.lightLevel < 1) this.wakes.mat.color.setScalar(this.sky.lightLevel * 2);
    this.env = new Environment3D(this.world, gfx, !!this.sky.env.night,home);
    // historical battles show the two armies only: no pedestrians, cars or trains in the streets
    if (this.opts.front) { const q = this.env.district.traffic; Object.assign(q.limits, { cars: 0, people: 0, parked: 0 }); q.rail = undefined; }
    this.grass = new GroundCover(this.world, gfx, this.scene, this.terrain.colors);
    this.scene.add(this.env.group);
    airFrontHangars(this.world, this.env.group, (b) => this.env.district.blocks.reskin(b));
    if (this.world instanceof BigWorld) { this.scenery = new BigScenery(this.world, gfx, !!this.sky.env.night); this.scene.add(this.scenery.group); }
    this.fx = new FX(this.world, gfx.particles, this.scene);
    this.mfx = new MissileFX(this.scene, { quality: gfx.effects });
    // large missile skins are painted a slice per frame from here on (see pumpSkinBakes in frame())
    setSkinBaking(true);
    this.nukes = new NukeFx(this.scene);
    this.drop = new DropBox(this.world, this.scene);
    this.fx.setLight(this.sky.lightLevel);
    this.scene.add(this.fx.group);
    this.crews = new RepairCrews(settings.gfx.effects ?? 'high');
    this.scene.add(this.crews.group);
    this.caps = this.world.captures.map((c) => ({ id: c.id, owner: -1, prog: 0, contested: false, x: c.x, z: c.z, r: c.r, kind: c.kind, name: c.name }));
    this.hud = new Hud(hudRoot, overlay, this);
    this.canopySwitch=new CabinSwitch(hudRoot);
    renderer.shadowMap.enabled = gfx.shadows > 0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = this.sky.env.night ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = this.sky.env.exposure;
    this.resize();
    // start the camera over our team's spawn area
    const sp = this.world.spawns[this.team];
    const g0 = sp.ground[0] ?? sp.naval[0] ?? sp.air[0] ?? { x: 0, z: 0, heading: 0 };
    this.camPos.set(g0.x - Math.sin(g0.heading) * 60, Math.max(0, this.world.heightAt(g0.x, g0.z)) + 40, g0.z - Math.cos(g0.heading) * 60);
    this.camLook.set(g0.x + Math.sin(g0.heading) * 200, Math.max(0, this.world.heightAt(g0.x, g0.z)) + 10, g0.z + Math.cos(g0.heading) * 200);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.camYaw = g0.heading;
    if (tutorial) this.tutorial = { step: 0, t: 0 };
    if (joined.ent >= 0) { this.myEnt = joined.ent; this.alive = true; }
    this.queueWarm();
    this.hud.message(t('g.joinedMap', { r: this.opts.name, m: td(def.name), team: t(this.team === 0 ? 'g.blue' : 'g.red') }));
  }

  // ======================================================================= lifecycle
  private vw = 0; private vh = 0;
  private renderBudget = new FrameBudget();
  private adaptDrawingSize(dt:number) {
    // The HUD and input stay in native CSS pixels. setPixelRatio resizes the
    // 3-D framebuffer; only dependent render targets need to follow.
    if(!settings.adaptiveScale)return;
    if(!this.renderBudget.sample(dt,this.alive&&!this.paused&&!this.ended&&!document.hidden))return;
    const r=this.renderer;
    const next=Math.min(devicePixelRatio||1,2)*this.renderBudget.scale(settings.gfx.renderScale);
    if(Math.abs(next-r.getPixelRatio())<.001)return;
    r.setPixelRatio(next);
    const size=r.getDrawingBufferSize(new THREE.Vector2());
    this.water.setSize(size.x,size.y);
    this.updateFxScale();
  }
  resize() {
    const r = this.renderer, gfx = settings.gfx;
    this.renderBudget.reset();
    this.vw = innerWidth; this.vh = innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * gfx.renderScale;
    r.setPixelRatio(this.dpr);
    r.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.overlay.width = Math.round(innerWidth * Math.min(window.devicePixelRatio || 1, 2));
    this.overlay.height = Math.round(innerHeight * Math.min(window.devicePixelRatio || 1, 2));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = new THREE.Vector2(); r.getDrawingBufferSize(W);
    this.water.setSize(W.x, W.y);
    this.updateFxScale();
  }

  private updateFxScale() {
    const H = this.renderer.getDrawingBufferSize(new THREE.Vector2()).y;
    const scale = H / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    if (this.scene.fog) this.fx.setFog(this.scene.fog as THREE.FogExp2, scale);
    GLOW.scale.value = scale; GLOW.fog.value = (this.scene.fog as THREE.FogExp2 | null)?.density ?? 0;
  }

  dispose() {
    clearTimeout(this.spawnRetryT); clearTimeout(this.spawnTimeoutT);
    this.offLang();
    this.canopySwitch.dispose();
    this.hud.instruments.dispose(); this.hud.dispose();
    audio.stopAll();
    for (const r of this.remotes.values()) disposeModel(r.model);
    // the warm-up models are freed with the scene's own geometry, materials and textures below
    if (this.warmBusy) this.warmed.push(this.warmBusy);
    for (const o of this.warmed) {
      // the stand-ins' own instance buffers; their small geometries and the materials they share are freed with the
      // scene's below, together with the models and missile bodies they were taken from
      o.traverse((x) => { if ((x as THREE.InstancedMesh).isInstancedMesh) (x as THREE.InstancedMesh).dispose(); });
      const vm = o.userData.vmodel as VModel | undefined;
      if (vm) { disposeModel(vm); this.scene.add(vm.root); }
      if (o.userData.src) this.scene.add(o.userData.src as THREE.Object3D);
      this.scene.add(o);
    }
    this.warmed.length = 0; this.warmQ.length = 0; this.warmBusy = null; this.warmReady = false; this.tinyGeos.clear();
    // the copy of the frame the heat haze bends
    disposeHazeScreen();
    for (const m of this.charMat.values()) m.dispose();
    this.charMat.clear();
    // Release every GPU resource the battle scene still holds. Shared caches (vehicle prototypes, store and missile
    // bodies, skin materials, procedural textures) keep their CPU data and are uploaded again if a later battle uses
    // them, so nothing accumulates from one map to the next.
    const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
    const texOf = (v: unknown) => { const t = v as THREE.Texture; if (t?.isTexture && !(t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) texs.add(t); };
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
      const ms = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of ms) {
        mats.add(m);
        for (const v of Object.values(m)) texOf(v);
        const u = (m as THREE.ShaderMaterial).uniforms;
        if (u) for (const k in u) texOf(u[k]?.value);
      }
      const light = o as THREE.DirectionalLight;
      if (light.isLight && light.shadow?.map) light.shadow.dispose();
    });
    setSkinBaking(false);
    this.crews.dispose();
    this.sky.dispose(); this.terrain.dispose(); this.scenery?.dispose(); this.water.dispose(); this.wakes.dispose(); this.env.dispose(); this.grass.dispose(this.scene); this.fx.dispose(); this.mfx.dispose();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    for (const r of this.remotes.values()) this.scene.remove(r.model.root);
    for (const m of this.missiles.values()) this.scene.remove(m.mesh);
    this.scene.clear();
    this.renderer.setRenderTarget(null);
  }

  // ======================================================================= network
  onMessage(m: any) {
    switch (m.t) {
      case 'snap': this.onSnap(m); break;
      case 'players': this.players = m.list; this.tickets = m.tk; this.maxTickets = m.mt || 1; { const me = this.players.find((p) => p.id === this.pid); if (me) this.team = me.team; } break;
      case 'spawned': this.onSpawned(m); break;
      case 'corr': if (this.local) {
        this.local.x=m.x;this.local.y=m.y;this.local.z=m.z;
        if(this.myDef&&isAir(this.myDef.cls))stopAtSea(this.world,this.local,this.myDef);
      } break;
      case 'chat': this.hud.message(`${m.from}: ${m.m}`); audio.click(); break;
      case 'end': this.ended = true; this.hooks.onEnd(m); break;
      case 'nukeDenied': this.hud.note(t('sk.denied', { need: m.need, lead: m.lead }), 'warn'); audio.warn(); break;
      case 'restart': this.onRestart(); break;
      case 'joined':
        // reconnected to the same room
        this.team = m.team; this.players = m.players ?? this.players;
        if (m.ent >= 0) { this.myEnt = m.ent; } else if (this.alive) { this.alive = false; this.local = null; }
        this.hud.message(t(m.resumed ? 'g.reconnected' : 'g.joined'));
        break;
    }
  }

  private onRestart() {
    this.env.resetEntrances();
    this.env.district.reset();
    this.input.releaseAll();
    this.ended = false; this.alive = false; this.local = null; this.myEnt = -1; this.respawnShown = false; this.pendingSpawn = false;
    for (const r of [...this.remotes.values()]) this.removeRemote(r.id);
    this.hooks.onRestart();
  }

  private serverNow() { return performance.now() / 1000 + this.clockOffset; }

  private onSnap(m: any) {
    const now = performance.now() / 1000;
    const sample = m.st - now;
    if (!this.clockInit || Math.abs(sample - this.clockOffset) > 0.6) { this.clockOffset = sample; this.clockInit = true; }
    else this.clockOffset += (sample - this.clockOffset) * (sample > this.clockOffset ? 0.2 : 0.03);
    this.lastSnapAt = now;
    this.tickets = m.tk; this.timeLeft = m.tl;
    this.afHits = Array.isArray(m.af) ? m.af : undefined;
    // captures
    for (const c of m.c as any[]) {
      const cv = this.caps.find((x) => x.id === c[0]);
      if (cv) { cv.owner = c[1]; cv.prog = c[2]; cv.contested = !!c[3]; }
    }
    if (this.caps.length && (m.c as any[]).length !== this.caps.length) this.caps = this.caps.filter((cv) => (m.c as any[]).some((c) => c[0] === cv.id));
    if (!(m.c as any[]).length && this.caps.length) this.caps = [];
    // entities
    const seen = new Set<number>();
    let replacedLocal=false;
    for (const e of m.e as any[]) {
      seen.add(e[0]);
      let r = this.remotes.get(e[0]);
      // An id can be recycled on a round/rejoin. Wreck materials, wheel
      // poses and the interpolation queue belong only to the previous life.
      if(r){
        const revived=!r.alive&&!!(e[20]&F.alive);
        const frameId=renderLook(this.playerAirframe,this.transport.local,this.opts.mode,this.pid===e[23],VID_LIST[e[1]]??'drone');
        const changed=r.vid!==(VID_LIST[e[1]]??'drone')||r.owner!==e[23]||r.team!==e[2]||(r.model.root.userData.formalAirId??r.vid)!==frameId;
        if(changed||revived||(r.alive&&skinFromIndex(r.def,e[26])!==(r.model.root.userData.simulationSkin??r.model.skin))){
          if((changed||revived)&&r.id===this.myEnt)replacedLocal=true;
          this.removeRemote(r.id);r=undefined;
        }
      }
      if (!r) r = this.addRemote(e);
      const q = new THREE.Quaternion(e[6], e[7], e[8], e[9]);
      const s: Snap = { t: m.st, x: e[3], y: e[4], z: e[5], q, spd: e[10], ty: e[11], tp: e[12], ax: e[13], ay: e[14], az: e[15], thr: e[16], cp: e[17], cr: e[18], cy: e[19], flags: e[20], hp: e[21] / 255, extra: e[22], v: Array.isArray(e[28]) && e[28].length === 3 ? [e[28][0], e[28][1], e[28][2]] : undefined, noz: Array.isArray(e[29]) && e[29].length === 2 ? [e[29][0], e[29][1]] : undefined };
      r.buf.push(s); if (r.buf.length > 12) r.buf.shift();
      r.team = e[2]; r.owner = e[23];
      if (r.ship) {
        const code = typeof e[24] === 'string' ? e[24] : '';
        if (code !== r.adCode) { r.adCode = code; const ids = code ? adFromCode(code) : r.def.adDefault ?? []; r.adW = shipWeapons(r.def, ids); r.model.setAd?.(ids); }
        r.adFire = Array.isArray(e[25]) ? e[25] : [];
      }
      if (r.model.setStores) {
        // stores leave the pylons as they are launched and come back on rearming
        const sc = typeof e[27] === 'string' ? e[27] : '';
        if (sc !== r.storeCode) { r.storeCode = sc; r.model.setStores(sc); }
      }
      const wasAlive = r.alive;
      r.alive = !!(e[20] & F.alive);
      if (wasAlive && !r.alive) this.onRemoteDeath(r);
    }
    for (const id of [...this.remotes.keys()]) if (!seen.has(id)) this.removeRemote(id);
    // missiles
    const mseen = new Set<number>();
    for (const a of m.m as any[]) {
      mseen.add(a[0]);
      let mv = this.missiles.get(a[0]);
      if (!mv) mv = this.addMissile(a);
      mv.buf.push({ t: m.st, p: new THREE.Vector3(a[1], a[2], a[3]), d: new THREE.Vector3(a[4], a[5], a[6]), s: a[7], motorTime:typeof a[11]==="number"?a[11]:undefined });
      if (mv.buf.length > 8) mv.buf.shift();
      mv.target = a[10];
    }
    for (const id of [...this.missiles.keys()]) if (!mseen.has(id)) { const mv = this.missiles.get(id)!; this.scene.remove(mv.mesh); this.mfx.removeMissile(mv); this.missiles.delete(id); }
    // smoke screens joining late
    // private state
    this.me = m.me;
    this.radar = decodeRadar(m.me); this.radarExtra = decodeExtra(m.me); this.radarScreen = decodeScreen(m.me); this.radarScreenAt = this.t; this.engines = readEngines(m.me);
    this.handlePrivate(m.me,replacedLocal);
    for (const ev of m.ev as any[]) this.onEvent(ev);
  }

  private handlePrivate(me: any,replacedLocal=false) {
    if (!me) return;
    if (me.ent >= 0) {
      const different=this.myEnt!==me.ent;
      this.myEnt=me.ent;
      const r = this.remotes.get(me.ent);
      // All entries have been bound now, even when the fresh model precedes its predecessor.
      if (this.transport.local && r?.alive && r.owner === this.pid && r.buf.length === 1) this.clearReusedSpawn(r);
      if(r?.alive&&(!this.alive||!this.local||this.myVid!==r.vid||different||replacedLocal)){
        if(different||replacedLocal)this.local=null;
        this.becomeAlive(r);
      }
      if (r && !r.alive && this.alive) this.onMyDeath();
    } else {
      if (this.alive) this.onMyDeath();
      if (!this.respawnShown && !this.pendingSpawn && (this.deathT < 0 || this.t - this.deathT > 2.5) && !this.ended) {
        this.respawnShown = true; this.hooks.onRespawnNeeded(me.wait ?? 0);
      }
    }
  }

  private becomeAlive(r: Remote) {
    // used after a reconnect (no 'spawned' reply) or when the snapshot arrives first
    if (!this.local || this.myVid !== r.vid) {
      const last = r.buf[r.buf.length - 1];
      this.setupLocal(r.vid, this.loadout, last.x, last.y, last.z, Math.atan2(forwardOf(last.q).x, forwardOf(last.q).z), !!(last.flags & F.ground), last.spd, !!(last.flags & F.gear));
      this.local!.q.copy(last.q);
      if(isAir(r.def.cls))stopAtSea(this.world,this.local!,r.def);
    }
    this.alive = true; this.respawnShown = false; this.pendingSpawn = false; this.deathT = -1;
    this.hooks.onSpawned();
  }

  private onSpawned(m: any) {
    clearTimeout(this.spawnTimeoutT);
    // The local server steps with a capped catch-up, so after frame drops or a background tab its clock can be a
    // little behind the respawn screen's wall-clock countdown and it refuses a spawn the screen already allowed.
    // Retry by itself after the wait it reports (at most five times) instead of making the player press again.
    if (!m.ok && m.wait > 0 && m.wait < 5 && this.lastSpawn && !this.ended && this.spawnTries < 5) {
      const tries = this.spawnTries + 1, args = this.lastSpawn;
      clearTimeout(this.spawnRetryT);
      this.spawnRetryT = window.setTimeout(() => { if (this.ended || this.alive || !this.pendingSpawn) return; this.requestSpawn(...args); this.spawnTries = tries; }, Math.ceil(m.wait * 1000) + 80);
      return;
    }
    this.pendingSpawn = false;
    if (!m.ok) {
      this.respawnShown = false;
      this.hud.note(m.wait > 0 ? t('g.respawnIn', { s: Math.ceil(m.wait) }) : t('g.cannotSpawn'), 'warn');
      return;
    }
    this.myEnt = m.e;
    if (typeof m.lo === 'number') this.loadout = m.lo;
    this.custom = typeof m.cl === 'string' && m.cl ? itemsFromCode(m.cl) : null;
    if (Array.isArray(m.ad)) this.ad = m.ad;
    this.setupLocal(m.vid, this.loadout, m.x, m.y, m.z, m.h, m.onGround, m.speed, m.gear);
    this.alive = true; this.deathT = -1; this.respawnShown = false;
    if (this.radarKnob.w !== 2 || this.radarKnob.t !== null) this.transport.send({ t: 'act', a: 'radar', v: this.radarKnob });
    this.hooks.onSpawned();
  }

  private setupLocal(vid: string, loadout: number, x: number, y: number, z: number, h: number, onGround: boolean, speed: number, gear: boolean) {
    // an offline appearance flies on its own numbers, the same ones the simulation uses (lookFlight.ts)
    const own = renderLook(this.playerAirframe, this.transport.local, this.opts.mode, true, vid), def = own === vid ? VEHICLES[vid] : lookDef(VEHICLES[vid], own);
    this.myVid = vid; this.myDef = def; this.loadout = loadout;
    const s = newState(def, x, y, z, h);
    s.onGround = !!onGround; s.speed = speed ?? 0; s.gear = gear ?? true;
    settleGround(s, def, this.world);
    if(isAir(def.cls))stopAtSea(this.world,s,def);
    this.local = s;
    this.kindKey = isAir(def.cls) ? 'air' : isNaval(def.cls) ? 'ship' : 'ground';
    if (isNaval(def.cls) && this.me?.ent === this.myEnt && Array.isArray(this.me?.adl)) this.ad = this.me.adl;
    if (this.me?.ent === this.myEnt && typeof this.me?.cl === 'string') this.custom = this.me.cl ? itemsFromCode(this.me.cl) : null;
    this.weapons = this.custom && isAir(def.cls) ? customWeapons(def, this.custom) : weaponsFor(def, loadout, isNaval(def.cls) ? this.ad : undefined);
    if (isNaval(def.cls)) this.ws = 0; // ships start with the main battery selected
    else {
      this.ws = this.weapons.findIndex((w, i) => i > 0 && !(w.kind === 'gun' && w.auto) && w.kind !== 'battery');
      if (this.ws < 0) this.ws = this.weapons.length > 1 ? 1 : 0;
      if (isDuelAir(vid)) this.ws = duelStores(this.weapons)[0] ?? 0;
    }
    this.blk.clear();
    this.adAuto = true; this.adPri = 0;
    this.zoomLatch = false; this.groundPreset = null;
    const zr = isNaval(def.cls) ? ZOOM_RANGE.ship : ZOOM_RANGE.ground;
    this.zoomMag = zr[2];
    this.shellIdx = 0;
    this.lockTarget = -1; this.manualLock = false;
    this.camYaw = h; this.camPitch = this.kindKey === 'air' ? 0 : -0.08; this.freeYaw = 0; this.freePitch = 0;
    this.aimDir.set(Math.sin(h), 0, Math.cos(h));
    this.throttle = this.kindKey === 'air' ? (onGround ? 0 : 0.85) : 0;
    this.telegraph = 1; this.abLatch = false; this.zoomed = false; this.crashedSent = false;
    this.flightShow = null;
    this.cameraMode = 0; this.camInit = false;
    this.input.setKind(this.kindKey);
    audio.setEngine(isProp(vid) ? 'prop' : this.kindKey === 'air' ? 'jet' : this.kindKey === 'ship' ? 'ship' : def.shape.wheeled ? 'wheeled' : 'tank');
    if (this.tutorial) { this.tutorial.step = 0; this.tutorial.t = 0; }
  }

  private onMyDeath() {
    this.alive = false; this.local = null; this.deathT = this.t; this.zoomed = false; this.zoomLatch = false;
    this.input.releaseAll();
    this.lockTarget = -1;
    audio.setTone(0); audio.setLaser(false, 0);
    audio.updateEngine(0, 0, false, false);
  }

  requestSpawn(vid: string, loadout: number, at: string, ad?: string[], skin?: string, custom?: Item[] | null, look?: string) {
    clearTimeout(this.spawnRetryT); clearTimeout(this.spawnTimeoutT);
    this.spawnTries = 0; this.lastSpawn = [vid, loadout, at, ad, skin, custom, look];
    this.loadout = loadout;
    if (ad) this.ad = ad.slice();
    this.custom = custom ? custom.map((x) => [x[0], x[1]] as Item) : null;
    this.pendingSpawn = true;
    this.transport.send({ t: 'spawn', vid, loadout, at, ad, skin, cl: custom ?? undefined, look: look || undefined });
    this.spawnTimeoutT = window.setTimeout(() => { if (this.pendingSpawn) { clearTimeout(this.spawnRetryT); this.pendingSpawn = false; this.respawnShown = false; } }, 4000);
  }

  sendChat(text: string) { if (text.trim()) this.transport.send({ t: 'chat', m: text.trim().slice(0, 140) }); }
  suicide() { this.transport.send({ t: 'suicide' }); }

  // ======================================================================= remotes
  private addRemote(e: any): Remote {
    const vid = VID_LIST[e[1]] ?? 'drone';
    const artId=renderLook(this.playerAirframe,this.transport.local,this.opts.mode,this.pid===e[23],vid);
    const def = artId===vid ? VEHICLES[vid] : lookDef(VEHICLES[vid], artId);
    const baseSkin=skinFromIndex(def,e[26]);
    // the private skin (privateSkin.ts) is drawn only on this player's own aircraft, here; the server and the other
    // players keep the ordinary skin (baseSkin)
    const localDrone=vid==='drone'&&this.transport.local;
    const shown=localDrone?settings.skins.drone??baseSkin:this.pid===e[23]?ownSkin(vid,baseSkin):baseSkin;
    const model=artId===vid?createModel(vid,shown,true):createModel(artId,settings.skins[artId],true,false);
    if(artId===vid&&shown!==baseSkin)model.root.userData.simulationSkin=baseSkin;
    if(artId!==vid){
      model.root.userData.formalAirId=artId;
      model.root.userData.simulationSkin=baseSkin;
      // The actor and control state are unchanged. Fit the displayed exterior to its arcade slot.
      model.root.scale.setScalar(gearHeight(def)/gearHeight(appearanceModels[artId]));
    }
    const shadows = settings.gfx.shadows > 0;
    const noCast = (o: THREE.Object3D | null): boolean => !!o && (!!o.userData.noCast || noCast(o.parent));
    model.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && !(mm.material as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) { mm.castShadow = shadows && !(mm.material as THREE.Material).transparent && !noCast(mm); mm.receiveShadow = shadows && !isAir(def.cls); } });
    this.scene.add(model.root);
    if (this.sky.env.night) addNavGlows(model.root, isNaval(def.cls), vid);
    const r: Remote = {
      id: e[0], vid, def, team: e[2], owner: e[23], model, alive: !!(e[20] & F.alive), spotted: false, spotCheck: Math.random() * 0.4, hp: e[21] / 255, flags: e[20], extra: 0,
      pos: new THREE.Vector3(e[3], e[4], e[5]), q: new THREE.Quaternion(e[6], e[7], e[8], e[9]), yaw: 0, vel: new THREE.Vector3(), speed: 0, ty: 0, tp: 0, thr: 0, cp: 0, cr: 0, cy: 0,
      buf: [], kindLabel: vid === 'drone' ? 'AI strike drone' : vid === 'laser_site' ? 'Laser site' : def.name, deadAt: -1, seen: 0, lastFire: -99, gunT: [0, 0, 0], fxT: 0, trailT: 0, charred: false, adCode: '', adW: null, adFire: [], adT: [], yawPrev: NaN, yawRate: 0, storeCode: '\u0000',
    };
    if (isNaval(def.cls)) { r.ship = newState(def, r.pos.x, r.pos.y, r.pos.z, 0); r.adW = shipWeapons(def, undefined); }
    if (!r.alive) { r.deadAt = this.t - 10; this.charModel(r); }
    if(r.alive&&isAir(def.cls)&&vid!=='drone')
      this.env.setFieldAircraft(r.team,artId,this.pid===r.owner);
    this.remotes.set(r.id, r);
    return r;
  }

  private removeRemote(id: number) {
    const r = this.remotes.get(id); if (!r) return;
    this.scene.remove(r.model.root);
    disposeModel(r.model);
    r.vapour?.dispose();
    this.wakes.remove(id);
    this.remotes.delete(id);
    if (this.lockTarget === id) this.lockTarget = -1;
  }

  private onRemoteDeath(r: Remote) {
    r.deadAt = this.t;
    this.charModel(r);
    if (isAir(r.def.cls) && !(r.flags & F.ground)) r.model.root.visible = false;
    if (this.lockTarget === r.id) this.lockTarget = -1;
  }

  private charModel(r: Remote) {
    if (r.charred) return; r.charred = true;
    const md = r.model;
    // a wreck has no exhaust: plumes and heat shimmer off (they are no longer animated once the vehicle is dead)
    md.flames.forEach((f) => (f.visible = false));
    md.hazes.forEach((h) => (h.visible = false));
    // materials owned by this one model (nozzle glow, track belts) are charred in place; shared ones get one cached
    // charred copy each, so the cache never grows with the number of wrecks
    const own = new Set<THREE.Material>([...md.glowMats, ...md.belts, ...(md.runMats ?? [])]);
    const char = (cm: THREE.MeshStandardMaterial, src: THREE.MeshStandardMaterial) => {
      cm.color = new THREE.Color(0x2a2724).multiply(src.color.clone().lerp(new THREE.Color(1, 1, 1), 0.3)); cm.roughness = 0.95; cm.metalness = 0.2;
      cm.emissive.setRGB(0, 0, 0); cm.emissiveIntensity = 0;
    };
    md.root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat || Array.isArray(mat) || !(mat as any).isMeshStandardMaterial || mat.userData.haze) return;
      if (own.has(mat)) { char(mat, mat); return; }
      let c = this.charMat.get(mat.uuid);
      if (!c) { const cm = mat.clone(); char(cm, mat); c = cm; this.charMat.set(mat.uuid, cm); }
      m.material = c;
    });
  }

  private addMissile(a: any): MView {
    const spec = MISSILE_SPECS.get(a[9]);
    // each missile class has its own body, fins and exhaust (render/stores.ts); geometry is shared, nothing to free
    // missiles with a detailed model (ext/missiles) get it, with their own plume and a continuous smoke ribbon;
    // ids it does not know (and torpedoes) keep the catalogue model and the puff trail
    const vis = spec && spec.guidance !== 'torp' && MISSILE_ART[spec.id] ? createMissileVisual(spec, { quality: settings.gfx.effects }) : undefined;
    const fm = vis ?? flightModel(spec);
    this.scene.add(fm.g);
    const mv: MView = { id: a[0], team: a[8], spec, target: a[10], pos: new THREE.Vector3(a[1], a[2], a[3]), dir: new THREE.Vector3(a[4], a[5], a[6]), speed: a[7], mesh: fm.g, buf: [], trailT: 0, age: 0, seen: this.t, flame: fm.flame, smoke: fm.smoke, scale: fm.scale, vis };
    this.missiles.set(mv.id, mv);
    return mv;
  }

  /** Interpolated state at the render time. */
  private sample(r: Remote, rt: number, dt: number) {
    const b = r.buf;
    if (!b.length) return;
    let a = b[0], c = b[b.length - 1], k = 0;
    if (rt <= a.t) { c = a; k = 0; }
    else if (rt >= c.t) { a = c; k = 0; }
    else {
      for (let i = 0; i < b.length - 1; i++) if (b[i].t <= rt && b[i + 1].t >= rt) { a = b[i]; c = b[i + 1]; break; }
      k = (rt - a.t) / Math.max(1e-4, c.t - a.t);
    }
    const prev = r.pos.clone();
    if (a !== c && a.v && c.v && isAir(r.def.cls)) {
      // aircraft with velocity: cubic Hermite follows curved and post-stall paths between snapshots
      const p = hermite({ t: a.t, p: a, v: { x: a.v[0], y: a.v[1], z: a.v[2] }, q: a.q }, { t: c.t, p: c, v: { x: c.v[0], y: c.v[1], z: c.v[2] }, q: c.q }, rt);
      r.pos.set(p.x, p.y, p.z);
    } else r.pos.set(a.x + (c.x - a.x) * k, a.y + (c.y - a.y) * k, a.z + (c.z - a.z) * k);
    r.q.copy(a.q).slerp(c.q, k);
    // extrapolate a little when snapshots are late
    const last = b[b.length - 1];
    if (rt > last.t && r.alive) {
      const ex = Math.min(0.3, rt - last.t);
      if (last.v && isAir(r.def.cls)) r.pos.set(last.x + last.v[0] * ex, last.y + last.v[1] * ex, last.z + last.v[2] * ex);
      else {
        const f = forwardOf(last.q, new THREE.Vector3());
        r.pos.set(last.x + f.x * last.spd * ex, last.y + (isAir(r.def.cls) ? f.y * last.spd * ex : 0), last.z + f.z * last.spd * ex);
      }
    }
    const lerpA = (x: number, y: number) => x + wrapAngle(y - x) * k;
    r.ty = lerpA(a.ty, c.ty); r.tp = a.tp + (c.tp - a.tp) * k;
    r.thr = c.thr; r.cp = a.cp + (c.cp - a.cp) * k; r.cr = a.cr + (c.cr - a.cr) * k; r.cy = c.cy;
    r.noz = c.noz ? [(a.noz?.[0] ?? 0) + (c.noz[0] - (a.noz?.[0] ?? 0)) * k, (a.noz?.[1] ?? 0) + (c.noz[1] - (a.noz?.[1] ?? 0)) * k] : undefined;
    r.flags = c.flags; r.hp = c.hp; r.extra = c.extra; r.speed = c.spd;
    if (dt > 0) r.vel.subVectors(r.pos, prev).divideScalar(dt);
    if (r.vel.lengthSq() > 1e6) r.vel.set(0, 0, 0);
    const f = forwardOf(r.q, new THREE.Vector3());
    r.yaw = Math.atan2(f.x, f.z);
    if (r.ship) { const s = r.ship; s.x = r.pos.x; s.y = r.pos.y; s.z = r.pos.z; s.q.copy(r.q); s.yaw = r.yaw; s.ax = c.ax; s.ay = c.ay; s.az = c.az; }
  }

  // ======================================================================= per frame
  frame(dt: number) {
    this.t += dt;
    // rotation and browser chrome changes can arrive after the resize event: keep projection and overlay in step
    if (innerWidth !== this.vw || innerHeight !== this.vh) this.resize();
    this.adaptDrawingSize(dt);
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fpsShown = settings.showFps ? Math.round(this.fpsN / this.fpsAcc) : 0; this.fpsAcc = 0; this.fpsN = 0; }
    this.input.poll();
    this.handleActions();
    if (this.input.touchActive) { this.input.markSpeed(this.speedPresetIndex()); this.input.markZoom(this.zoomed); this.input.markPst(!!this.pf?.pst); }
    const look = this.input.consumeLook();
    if (!this.paused) this.applyLook(look, dt);
    const cabinArt=this.alive&&this.local?.onGround&&this.local.speed<1&&!this.local.crashed&&this.kindKey==='air'?this.remotes.get(this.myEnt)?.model.canopyHinge:undefined;
    this.canopySwitch.bind(cabinArt,!this.paused&&!this.ended&&!this.photo&&!document.hidden);
    if (this.input.touchActive) this.input.showExhibition(!!(this.transport.local && this.alive && this.kindKey === 'air' && this.local && !this.local.onGround && this.cameraMode !== 1));
    this.showBoard = this.input.scoreboardHeld || this.boardToggle || this.ended;
    if (this.alive && this.local) { const n = Math.min(16, Math.ceil(dt / (1 / 45))); for (let i = 0; i < n && this.local; i++) this.controlLocal(dt / n); }
    const rt = this.serverNow() - INTERP;
    this.updateRemotes(dt, rt);
    this.updateMissiles(dt, rt);
    this.mfx.frame(dt, this.scene);
    // a missile type first carried or fired: paint its near skin over the next frames instead of all in one
    pumpSkinBakes(this.alive ? 2 : 6);
    this.spotTimer -= dt; if (this.spotTimer <= 0) { this.spotTimer = 0.35; this.updateSpotting(); }
    // the camera is placed first so the aim ray is exactly the ray through the reticle this frame
    this.updateCamera(dt);
    if (this.alive && this.local) { this.updateAim(); this.updateLock(dt); }
    this.stTimer -= dt;
    // A quick tap must reach this frame, even with the other button held.
    const buttons = +this.input.c.fire | (+this.input.c.fire2 << 1);
    const fresh = freshButtons(this.previousButtons, buttons, this.input.pressedBits);
    if (this.stTimer <= 0 || fresh) { this.stTimer = 0.05; this.sendState(fresh); }
    this.previousButtons = buttons;
    this.updateWorld(dt);
    this.updateAudio(dt);
    if (this.tutorial) this.updateTutorial(dt);
    if (!this.alive && (this.warmQ.length || this.warmBusy)) this.warmStep();
    this.hud.updateInstruments();
    this.render();
    this.hud.update(dt);
  }

  // ----------------------------------------------------------------------- input
  private resetAirView() {
    this.freeYaw = this.freePitch = 0;
    // End the old look gesture without releasing another finger on a flight control.
    if (this.transport.local && this.opts?.mode === 'air') this.input.cancelPracticeDrag();
    else this.input.consumeLook();
  }

  private handleActions() {
    for (const a of this.input.takeActions()) {
      switch (a) {
        case 'menu': this.hooks.onMenu(); break;
        case 'chat': this.hooks.onChat(); break;
        case 'map': this.hud.toggleMap(); break;
        case 'help': this.hud.toggleHelp(); break;
        case 'scoreboard': this.boardToggle = !this.boardToggle; break;
        case 'fullscreen': toggleFullscreen(); break;
        case 'camera':
          this.cameraMode = (this.cameraMode + 1) % (this.kindKey === 'air' ? 3 : 2);
          if (this.kindKey === 'air') {
            this.camInit = false;
            this.resetAirView();
          }
          break;
      }
      if (!this.alive || !this.local) continue;
      const s = this.local;
      switch (a) {
        case 'frontView':
          if (this.kindKey === 'air') {
            const f = forwardOf(s.q);
            if (Math.hypot(f.x, f.z) > 0.08) this.camYaw = Math.atan2(f.x, f.z);
            this.camPitch = clamp(Math.asin(clamp(f.y, -1, 1)), -1.4, 1.4);
            this.resetAirView();
          }
          break;
        case 'showSpiral':
          if (this.transport.local && !this.paused && this.kindKey === 'air' && this.cameraMode !== 1 && !s.onGround && !this.flightShow) {
            this.flightShow = { kind: a, start: this.t, entity: this.myEnt };
          }
          break;
        case 'cycleWeapon': this.cycleWeapon(); break;
        case 'flare': {
          if (this.paused || this.kindKey !== 'air') break;
          const curr=rules(this.transport)?.display;
          if (curr&&curr.state!=='ready') { this.hud.note(dodgeText(curr),curr.state==='active'?'good':'warn'); break; }
          if (!curr&&this.me?.fl===0) { this.hud.note(t('w.empty'),'warn'); break; }
          // Only the room's accepted event may play an effect. A failed
          // command, empty stock, lag or cooldown cannot fake success.
          this.transport.send({t:'act',a:'flare'});
          break;
        }
        case 'smoke': this.transport.send({ t: 'act', a: 'smoke' }); break;
        case 'repair':
          if (this.kindKey === 'air' && this.engines) { // X starts a stopped engine
            if (this.engines.running === this.engines.n) this.hud.note(t('eng.n.fine')); else if (this.engines.start <= 0) this.transport.send({ t: 'act', a: 'repair' });
            break;
          }
          this.transport.send({ t: 'act', a: 'repair' }); this.hud.note(t(this.kindKey === 'ship' ? 'n.dc' : 'n.crewRepair'), 'info'); break;
        case 'gear': if (this.kindKey === 'air' && !s.onGround) { s.gear = !s.gear; this.transport.send({ t: 'act', a: 'gear' }); this.hud.note(t(s.gear ? 'n.gearDown' : 'n.gearUp')); } break;
        case 'abToggle': this.abLatch = !this.abLatch; break;
        case 'pst':
          if (this.kindKey !== 'air' || this.paused) break;
          if (!this.pf) { this.hud.note(t('n.pstClassic'), 'warn'); break; }
          if (s.onGround) { this.hud.note(t('n.pstGround'), 'warn'); break; }
          this.pf.pst = !this.pf.pst;
          this.hud.note(t(this.pf.pst ? 'n.pstOn' : 'n.pstOff'), this.pf.pst ? 'good' : 'info');
          break;
        case 'lock': this.pickLock(true); break;
        case 'radarWidth': if (this.hasScan()) this.setRadar({ w: ((this.radarScreen!.pattern.width + 2) % 3) as ScanWidth }); break; // wide, mid, narrow
        case 'radarUp': case 'radarDown': if (this.hasScan()) this.setRadar({ t: clamp(Math.round(this.radarScreen!.pattern.tiltDeg / 5) * 5 + (a === 'radarUp' ? 5 : -5), -60, 60) }); break;
        case 'radarAuto': if (this.hasScan()) this.setRadar({ t: null }); break;
        case 'shell0': case 'shell1': case 'shell2': case 'shellCycle': {
          const ci = this.weapons.findIndex((w) => w.kind === 'cannon' || w.kind === 'battery');
          if (ci < 0) break;
          const n = (this.weapons[ci] as any).shells.length;
          const idx = a === 'shellCycle' ? (this.shellIdx + 1) % n : +a.slice(5);
          if (idx >= n) break;
          this.shellIdx = idx;
          this.transport.send({ t: 'act', a: 'shell', v: idx });
          this.hud.note(t('n.loading', { s: (this.weapons[ci] as any).shells[idx].name }));
          break;
        }
        case 'wpn0': case 'wpn1': case 'wpn2': case 'wpn3': case 'wpn4': case 'wpn5': case 'wpn6': case 'wpn7': case 'wpn8': {
          const k = +a.slice(3);
          if (this.kindKey === 'ship') {
            if (!this.weapons[k]) this.hud.buttonReceipt(t('button.none'),true);
            else this.selectWeapon(k);
            break;
          }
          const i = isDuelAir(this.myVid) ? duelStores(this.weapons)[k] ?? -1 : k + 1;
          if (this.weapons[i] && !(this.weapons[i].kind === 'gun' && (this.weapons[i] as any).auto)) { this.ws = i; this.lockTarget = this.manualLock ? this.lockTarget : -1; audio.click(); this.hud.note(t('n.selected', { w: this.weaponLabel(i) })); }
          else this.hud.buttonReceipt(t('button.none'),true);
          break;
        }
        case 'telegraphUp': this.telegraph = Math.min(TELEGRAPH.length - 1, this.telegraph + 1); break;
        case 'telegraphDown': this.telegraph = Math.max(0, this.telegraph - 1); break;
        case 'spd0': case 'spd1': case 'spd2': case 'spd3': {
          const k = +a.slice(3);
          if (this.kindKey === 'ship') this.telegraph = SHIP_PRESET[k];
          else if (this.kindKey === 'ground') this.groundPreset = GROUND_PRESET[k];
          else { this.throttle = [0, 0.5, 1, 1][k]; this.abLatch = k === 3; }
          audio.click();
          break;
        }
        case 'zoomToggle': if (this.kindKey !== 'air') { this.zoomLatch = !this.zoomLatch; audio.click(); } break;
        case 'zoomIn': case 'zoomOut': this.adjustZoom(a === 'zoomIn' ? 1 : -1); break;
        case 'adAuto': this.setAdAuto(!this.adAuto); break;
        case 'adPri': this.setAdPri((this.adPri + 1) % 3); break;
        case 'deckSurf': this.hud.deck.toggle('surf'); break;
        case 'deckSky': this.hud.deck.toggle('sky'); break;
      }
    }
  }

  private cycleWeapon() {
    const n = this.weapons.length;
    if (this.kindKey === 'ship') { this.selectWeapon((this.ws + 1) % n); return; }
    if (isDuelAir(this.myVid)) { // guns fire together, so the key steps through the stores only
      const st = duelStores(this.weapons); if (!st.length) return;
      this.ws = st[(st.indexOf(this.ws) + 1) % st.length]!; audio.click(); this.hud.note(t('n.selected', { w: this.weaponLabel(this.ws) }));
      if (!this.manualLock) this.lockTarget = -1;
      return;
    }
    for (let k = 1; k <= n; k++) {
      const i = (this.ws + k) % n;
      const w = this.weapons[i];
      if (i === 0 || (w.kind === 'gun' && w.auto) || w.kind === 'battery') continue;
      this.ws = i; audio.click();
      this.hud.note(t('n.selected', { w: w.name }));
      if (!this.manualLock) this.lockTarget = -1;
      return;
    }
  }

  /** Ships: select a weapon group (slot index). Changes the aiming mode, targeting rules and what FIRE does. */
  selectWeapon(i: number) {
    if (this.kindKey !== 'ship' || !this.weapons[i] || !this.alive) return;
    if (i === this.ws) return;
    const prev = slotGroup(this.weapons[this.ws]);
    this.ws = i; audio.click();
    const g = slotGroup(this.weapons[i]);
    // a lock only carries over between weapons that engage the same kind of target
    if (groupVsAir(prev) !== groupVsAir(g) || (g === 'main' || g === 'secondary')) { this.lockTarget = -1; this.manualLock = false; }
    this.hud.note(t('n.selected', { w: this.weaponLabel(i) }));
  }

  /** Short display name of a weapon slot. */
  weaponLabel(i: number) {
    const w = this.weapons[i]; if (!w) return '';
    return w.kind === 'ad' ? t('ads.' + w.sys) : td(w.name);
  }

  /** Slots fired together by SALVO: every group that engages the same kind of target as the selected one. */
  salvoSlots(): number[] {
    // unarmed work boats have no weapons at all
    if (!this.weapons[this.ws]) return [];
    const g = slotGroup(this.weapons[this.ws]);
    const air = groupVsAir(g), guns = g === 'main' || g === 'secondary';
    const out: number[] = [];
    this.weapons.forEach((w, i) => {
      const gi = slotGroup(w);
      if (!gi) return;
      if (guns ? (gi === 'main' || gi === 'secondary') : air ? groupVsAir(gi) : (gi === 'ashm' || gi === 'torpedo')) out.push(i);
    });
    return out;
  }

  setAdAuto(on: boolean) { this.adAuto = on; this.transport.send({ t: 'act', a: 'adauto', v: on ? 1 : 0 }); this.hud.note(t(on ? 'n.adOn' : 'n.adOff'), on ? 'good' : 'warn'); audio.click(); }
  setAdPri(p: number) { this.adPri = p; this.transport.send({ t: 'act', a: 'adpri', v: p }); this.hud.note(t('n.adPri', { p: t('adpri.' + p) })); audio.click(); }

  adjustZoom(dir: number) {
    if (this.kindKey === 'air') return;
    const zr = this.kindKey === 'ship' ? ZOOM_RANGE.ship : ZOOM_RANGE.ground;
    this.zoomMag = clamp(this.zoomMag * (dir > 0 ? 1.25 : 0.8), zr[0], zr[1]);
  }

  private applyLook(l: { dx: number; dy: number; w: number }, dt: number) {
    // zoomed: slower look in proportion to magnification so tracking stays steady
    const sens = 0.0022 * settings.sensitivity * (this.zoomed ? 1.35 / this.zoomMag : 1);
    const inv = settings.invertY ? -1 : 1;
    const air = this.kindKey === 'air';
    const follow = air && settings.airControl === 'keyboard';
    // Bound a burst of accumulated events, not normal drags. Never queue excess
    // rotation: on a dropped frame the view must stop when the finger does.
    const limit = air ? clamp(dt * 13, 0.18, 0.45) : Infinity;
    const dx = clamp(l.dx * sens, -limit, limit), dy = clamp(l.dy * sens * inv, -limit, limit);
    if (this.input.c.freeLook || (follow && (dx || dy))) {
      this.freeYaw = clamp(this.freeYaw - dx, -2.6, 2.6);
      this.freePitch = clamp(this.freePitch - dy, -1.2, 1.2);
    } else {
      const decay = air ? Math.exp(-Math.min(dt, 0.05) * 7) : 0.85;
      this.freeYaw *= decay; this.freePitch *= decay;
      if (!follow) {
        this.camYaw = wrapAngle(this.camYaw - dx);
        const maxP = air ? 1.45 : 1.2;
        this.camPitch = clamp(this.camPitch - dy, -maxP, maxP);
      }
    }
    if (l.w && this.zoomed) this.adjustZoom(-l.w);
    else if (l.w) {
      if (this.kindKey === 'air') this.throttle = clamp(this.throttle - l.w * 0.05, 0, 1);
      else settings.chaseDist = clamp(settings.chaseDist + l.w * 0.08, 0.5, 2.2);
    }
  }

  // ----------------------------------------------------------------------- local vehicle
  private controlLocal(dt: number) {
    const s = this.local!, def = this.myDef!, c = this.input.c, inp = newInput();
    const mods = this.myMods();
    // zooming never touches movement: throttle, rudder and tracks keep their settings
    this.zoomed = (c.zoom || this.zoomLatch) && this.kindKey !== 'air';
    if (this.kindKey === 'air') {
      if (c.throttleAxis && settings.airControl !== 'keyboard') this.abLatch = this.abLatch && c.throttleAxis > 0;
      this.throttle = clamp(this.throttle + c.throttleAxis * dt * 0.7 * (settings.airControl === 'keyboard' ? 0 : 1), 0, 1);
      const ab = (c.ab || this.abLatch) && this.throttle > 0.9;
      inp.throttle = this.throttle; inp.ab = ab;
      if (this.engines?.running === 0) { inp.throttle = 0; inp.ab = false; } // the lever stays where it is for the restart
      if (settings.airControl === 'mouse' && !c.freeLook) {
        const ap = airAutopilot(s, this.aimDir);
        inp.pitch = ap.pitch; inp.roll = ap.roll; inp.yaw = ap.yaw;
        if (this.pf && this.pfState === s && !s.onGround) this.pf.calm(inp, dt);
      }
      if (c.pitch) inp.pitch = c.pitch;
      if (c.roll && !(settings.airControl === 'mouse' && this.input.touchActive && false)) inp.roll = c.roll;
      if (c.yaw) inp.yaw = c.yaw;
      // air brake: Z held, or S held with the throttle already closed (mouse flying); on the ground it also brakes the wheels
      inp.brake = c.brake || (settings.airControl !== 'keyboard' && c.throttleAxis < 0 && this.throttle === 0);
      if (s.onGround) { inp.steer = c.steer; inp.brake ||= this.throttle < 0.05; }
      const rolling = s.onGround;
      // physics flight model (angle of attack, post-stall, thrust vectoring) unless the player chose classic
      if (settings.flightModel !== 'classic') {
        if (!this.pf || this.pf.def !== def) { this.pf = new PhysicsFlight(def, 'half'); this.pfSeen = 0; }
        if (this.pfState !== s) { this.pfState = s; this.pf.pst = false; this.pf.release(); this.pfSeen = 0; }
      } else if (this.pf) { this.pf.toClassic(s); this.pf = null; }
      if (this.pf && this.pf.owns(s, inp)) {
        if (s.onGround || s.gear && s.speed < (def.stall ?? 50)) this.pf.pst = false;
        this.pf.step(s, inp, dt, this.world, mods);
        const ev = this.pf.watch.events;
        if (ev.length > this.pfSeen) {
          const li = getLang() === 'zh-CN' ? 0 : getLang() === 'ja' ? 2 : 1;
          this.hud.note(MANEUVER_LABEL[ev[ev.length - 1].name][li], 'good'); this.pfSeen = ev.length;
        }
      } else { this.pf?.release(); s.nzp = undefined; s.nzy = undefined; stepAir(s, inp, def, dt, this.world, mods, this.transport.local); }
      if (!rolling && s.onGround && !s.crashed) {
        this.flightShow = null;
        this.hud.note(t('n.touchDown'), 'good');
      }
      if (s.crashed && !this.crashedSent) { this.crashedSent = true; this.sendState(); }
    } else if (this.kindKey === 'ground') {
      // keyboard drives directly; a touch speed preset is kept until another is chosen
      if (c.throttleAxis) this.groundPreset = null;
      if (this.groundPreset !== null) { inp.throttle = this.groundPreset; inp.brake = this.groundPreset === 0; }
      else { inp.throttle = c.throttleAxis; inp.brake = c.brake; }
      inp.steer = c.steer;
      inp.ax = s.ax; inp.ay = s.ay; inp.az = s.az;
      stepGround(s, inp, def, dt, this.world, mods);
      // other vehicles (and wrecks) are solid: our own vehicle is moved out of them
      if (separateVehicle(s, def, this.groundBodies())) refitGround(s, def, this.world);
    } else {
      inp.throttle = TELEGRAPH[this.telegraph];
      inp.steer = c.steer; inp.ax = s.ax; inp.ay = s.ay; inp.az = s.az;
      s.shellSel = def.weapons.map(() => this.shellIdx);
      stepShip(s, inp, def, dt, this.world, this.t, mods);
    }
    // predicted tracers and gun sound for each of our own guns the triggers fire, so firing feels immediate (the
    // server fires the rounds). Before, only a gun in the first slot had them: a tank's coaxial machine gun (second
    // slot, on the second trigger) fired silently, its tracers seen only by other players.
    const trig = this.trigMask();
    for (let i = 0; i < this.weapons.length; i++) {
      const w = this.weapons[i];
      if (trig & (1 << i) && w.kind === 'gun' && !w.auto && (this.me?.am?.[i] ?? 1) > 0) this.localGun(dt, i);
    }
  }

  private bodies: Body[] = [];
  /** Capsules of every other ground vehicle we can see, for collisions of our own vehicle. */
  private groundBodies(): Body[] {
    const out = this.bodies; out.length = 0;
    // A solo scenery prop: reuse the ordinary movement pass. The empty
    // crossing and its flashing signals do not block player movement.
    const train = this.env.district.traffic.rail?.body;
    if (train && this.local && Math.abs(this.local.z - train.z) < 18 && Math.abs(this.local.x - train.x) < 40) out.push(train);
    for (const r of this.remotes.values()) {
      if (r.id === this.myEnt || !isGroundDef(r.def)) continue;
      const c = hullCapsule(r.def);
      out.push({ x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw, half: c.half, r: c.r, mass: 1 });
    }
    return out;
  }

  private myMods() {
    const m = this.me?.mods ?? {};
    const fl: number[] = this.me?.fd ?? [];
    const avgFlood = fl.length ? (fl[0] + fl[1] + fl[2]) / 3 : 0;
    const cls = this.myDef?.cls;
    return {
      engine: this.engines ? this.engines.thrust : m.engine === undefined ? 1 : m.engine <= 0 ? (cls === 'jet' ? 0.15 : 0) : 0.5 + 0.5 * m.engine,
      tracks: m.tracks ?? 1,
      turret: m.turret === undefined ? 1 : m.turret <= 0 ? 0.25 : 1,
      control: m.control === undefined ? 1 : (m.control <= 0 ? 0.45 : 0.75 + 0.25 * m.control) * (m.wing !== undefined && m.wing <= 0 ? 0.6 : 1),
      flood: avgFlood,
    };
  }

  /** What the engine panel needs besides the engines themselves. */
  engineScene(): EngineScene {
    const s = this.local, af = this.world.airfields.find((a) => a.team === this.team);
    const right = s && af ? wrapAngle(Math.atan2(s.vx, s.vz) - Math.atan2(af.x - s.x, af.z - s.z)) * 180 / Math.PI : 0;
    return { speed: s?.speed ?? 0, onGround: !!s?.onGround, touch: this.input.touchActive, home: s && af ? { dist: Math.hypot(af.x - s.x, af.z - s.z), right } : null };
  }

  /** rounds shown so far: they leave the wing guns in turn */
  private gunShot = 0;
  private localGun(dt: number, gi: number) {
    const w = this.weapons[gi] as Extract<Slot, { kind: 'gun' }>;
    this.gunLocalT[gi] = (this.gunLocalT[gi] ?? 0) - dt;
    if (this.gunLocalT[gi] > 0) return;
    this.gunLocalT[gi] = Math.max(1 / w.rof, 0.045) * 1.6;
    const s = this.local!;
    let o: THREE.Vector3, d: THREE.Vector3, inherit = new THREE.Vector3();
    if (this.kindKey === 'air') { d = forwardOf(s.q, new THREE.Vector3()); o = new THREE.Vector3(s.x, s.y, s.z).addScaledVector(d, this.myDef!.size * 0.45); inherit.set(s.vx, s.vy, s.vz);
      if (w.muzzles) { const z = muzzleOf(w, this.gunShot++, this.myDef!.size); o.set(...z.o).applyQuaternion(s.q).add(new THREE.Vector3(s.x, s.y, s.z)); d.set(...z.d).applyQuaternion(s.q); }
    }
    else { d = gunDir(s, new THREE.Vector3()); o = muzzlePos(s, this.myDef!, new THREE.Vector3()); }
    const sh = w.shell;
    this.fx.tracer(o.x, o.y, o.z, d.x * sh.vel + inherit.x, d.y * sh.vel + inherit.y, d.z * sh.vel + inherit.z, sh.drag * DRAG_SCALE, 2.5, sh.tracer ?? 0xffd080, w.muzzles && calibre(sh) < 15 ? 0.2 : this.kindKey === 'air' ? 0.35 : 0.25);
    if (Math.random() < 0.5) this.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 0.4, false);
    audio.gun(gi ? 'me' + gi : 'me', calibre(sh), 0, w.rof);
    this.shake = Math.max(this.shake, 0.05);
  }

  /** The weapon slots the triggers fire now, one bit per slot (sent to the server with our state). */
  private trigMask() {
    const c = this.input.c;
    let trig = 0;
    if (this.local && this.alive && !this.paused) {
      if (this.kindKey === 'ship') {
        // FIRE uses the selected weapon group; SALVO fires every compatible group together
        if (c.fire) trig |= 1 << this.ws;
        if (c.fire2) for (const i of this.salvoSlots()) trig |= 1 << i;
      } else if (isDuelAir(this.myVid)) trig = duelTrig(this.weapons, this.ws, c.fire, c.fire2);
      else {
        if (c.fire && this.weapons[0]) trig |= 1;
        if (c.fire2 && this.ws > 0) trig |= 1 << this.ws;
      }
    }
    return trig;
  }

  private sendState(fresh = 0) {
    const s = this.local;
    const trig = this.trigMask();
    if (s && this.alive && !this.paused && this.kindKey === 'ship') this.salvo = this.input.c.fire2;
    if (!s || !this.alive) { this.transport.send({ t: 'st', d: null, trig: 0, ws: this.ws }); return; }
    // the missile button with nothing locked starts a radar lock, so a new player needs no other key
    if (fresh & 2 && this.lockTarget < 0 && this.byRadar(this.lockSpec()) && this.radar!.contacts.length) this.pickRadar(true);
    let flags = 0;
    if (s.gear) flags |= F.gear; if (s.ab) flags |= F.ab; if (s.onGround) flags |= F.ground;
    if (s.crashed) flags |= 32768;
    if (s.brk && !s.onGround) flags |= F.brake;
    const r = (v: number, k = 100) => Math.round(v * k) / k;
    const d = [r(s.x), r(s.y), r(s.z), r(s.q.x, 1e4), r(s.q.y, 1e4), r(s.q.z, 1e4), r(s.q.w, 1e4), r(s.speed), r(s.ty, 1e3), r(s.tp, 1e3), r(s.ax, 10), r(s.ay, 10), r(s.az, 10), r(s.thr), r(s.cp), r(s.cr), r(s.cy), flags];
    // aircraft: the velocity vector, since the nose and the flight path differ in post-stall flight (older servers ignore it)
    if (this.kindKey === 'air') { d.push(r(s.vx), r(s.vy), r(s.vz)); if (s.nzp !== undefined) d.push(r(s.nzp, 1e3), r(s.nzy ?? 0, 1e3)); }
    this.transport.send({ t: 'st', d, trig, ws: this.ws, lock: this.lockTarget, sh: this.shellIdx });
    // This is a receipt for a button press, never a prediction of an accepted
    // action. Server-side feedback arrives separately through onEvent.
    if (!this.paused && !s.crashed && (fresh & 2 || (fresh && this.kindKey === 'ship'))) {
      const slots = this.weapons.flatMap((_,i) =>
        (trig & (1 << i)) && (this.kindKey === 'ship' || i > 0) && !(isDuelAir(this.myVid) && this.weapons[i]!.kind === 'gun') ? [i] : []);
      const counts = slots.length ? this.weapons.map((w,i) =>
        w.kind === 'battery' || w.kind === 'laser' || w.kind === 'ad' ? 1 : this.me?.am?.[i] ?? 1) : [];
      const receipt = readButtonState(slots, counts, this.me?.cd);
      this.hud.buttonReceipt(t('button.' + receipt.code, { s: receipt.seconds.toFixed(1) }), receipt.code !== 'submitted');
    }
  }

  // ----------------------------------------------------------------------- aiming
  private viewDir(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
  }

  /** Ray from the camera along the view direction against terrain, water, buildings and vehicles. */
  private castView(origin: THREE.Vector3, dir: THREE.Vector3, maxD: number, step: number): number {
    const w = this.world;
    let best = maxD;
    const ex = origin.x + dir.x * maxD, ey = origin.y + dir.y * maxD, ez = origin.z + dir.z * maxD;
    const f = w.raycast(origin.x, origin.y, origin.z, ex, ey, ez, step);
    if (f >= 0) best = f * maxD;
    if (dir.y < -1e-4 && origin.y > 0) { const tw = -origin.y / dir.y; if (tw < best && w.heightAt(origin.x + dir.x * tw, origin.z + dir.z * tw) < 0) best = tw; }
    const tmp = new THREE.Vector3();
    for (const r of this.remotes.values()) {
      if (!r.alive || r.id === this.myEnt) continue;
      const rad = isNaval(r.def.cls) ? r.def.size * 0.22 : r.def.size * 0.45;
      const cy = isNaval(r.def.cls) ? 8 : isAir(r.def.cls) ? 0 : 1.5;
      tmp.set(r.pos.x - origin.x, r.pos.y + cy - origin.y, r.pos.z - origin.z);
      const along = tmp.dot(dir);
      if (along < 0 || along > best) continue;
      const d2 = tmp.lengthSq() - along * along;
      if (d2 < rad * rad) best = along - Math.sqrt(rad * rad - d2);
    }
    return best;
  }

  private updateAim() {
    const s = this.local!, def = this.myDef!;
    const vd = this.viewDir();
    this.aimState = ''; this.mountMarks.length = 0; this.mountsTotal = 0;
    if (this.kindKey === 'air') {
      if (settings.airControl === 'keyboard') this.aimDir.copy(forwardOf(s.q, new THREE.Vector3()));
      else if (!this.input.c.freeLook) this.aimDir.copy(vd);
      s.ax = s.x + this.aimDir.x * 2000; s.ay = s.y + this.aimDir.y * 2000; s.az = s.z + this.aimDir.z * 2000;
      this.updateLead();
      this.gunMarker = null;
      return;
    }
    if (this.input.c.freeLook) return;
    // the aim ray is the camera ray through the screen-centre reticle (third person and sight alike)
    const ray = this.aimRay.clone();
    const maxD = this.kindKey === 'ship' ? 24000 : 5000;
    const origin = this.aimOrigin.clone();
    const dist = this.castView(origin, ray, maxD, this.kindKey === 'ship' ? 45 : 10);
    this.aimPoint.copy(origin).addScaledVector(ray, dist);
    const hitSomething = dist < maxD - 1;
    const piv = gunOrigin(s, def, new THREE.Vector3());
    this.aimDist = hitSomething ? Math.hypot(this.aimPoint.x - s.x, this.aimPoint.y - s.y, this.aimPoint.z - s.z) : -1;
    this.leadPoint = null;
    if (this.kindKey === 'ship') { this.updateShipAim(s, hitSomething); return; }
    // ground vehicles: the turret is laid on the reticle point with the shell drop compensated, unless a
    // wire-guided missile is in the air (then the sight line itself guides it)
    const primary = this.weapons[0];
    const shell: ShellSpec | null = primary?.kind === 'cannon' ? primary.shells[this.shellIdx] ?? primary.shells[0] : primary?.kind === 'gun' ? primary.shell : null;
    const guiding = [...this.missiles.values()].some((m) => m.spec?.guidance === 'saclos' && m.team === this.team && m.age < 30 && this.isMine(m));
    const wsSlot = this.weapons[this.ws];
    const wireMode = guiding || (this.input.c.fire2 && wsSlot?.kind === 'missile' && wsSlot.missile.guidance === 'saclos');
    const tgtPoint = hitSomething ? this.aimPoint : origin.clone().addScaledVector(ray, 1500);
    const hd = Math.hypot(tgtPoint.x - piv.x, tgtPoint.z - piv.z), dy = tgtPoint.y - piv.y;
    s.ax = tgtPoint.x; s.az = tgtPoint.z; s.ay = tgtPoint.y;
    const gl = def.gunLen ?? 3;
    const ballistic = !!shell && !wireMode && primary.kind !== 'laser';
    if (ballistic) {
      // solve from the muzzle (where the server spawns the shell), not the trunnion
      let p = solveShellPitch(shell!, hd, dy, 0.75, 8);
      if (p !== null) { const p2 = solveShellPitch(shell!, Math.max(1, hd - gl * Math.cos(p)), dy - gl * Math.sin(p), 0.75, 8); if (p2 !== null) p = p2; }
      if (p !== null) s.ay = piv.y + Math.tan(p) * hd;
      else if (hitSomething) this.aimState = 'range';
    }
    // what the turret is asked to do, in hull coordinates, against the elevation limits at that bearing
    const want = new THREE.Vector3(s.ax - piv.x, s.ay - piv.y, s.az - piv.z).normalize();
    const loc = want.clone().applyQuaternion(s.q.clone().invert());
    const wantYaw = Math.atan2(loc.x, loc.z), wantPitch = Math.atan2(loc.y, Math.hypot(loc.x, loc.z));
    const [lo, hi] = elevLimits(def, wantYaw);
    // where the barrel points now: the shell path from the muzzle until it hits something
    const gd = gunDir(s, new THREE.Vector3());
    const mz = piv.clone().addScaledVector(gd, gl);
    const imp = this.predictImpact(mz, gd, ballistic ? shell! : null, ballistic ? 8 : 0, Math.max(60, hd * 1.6 + 200));
    this.gunMarker = imp.point;
    const tol = Math.max(0.002, primary?.kind === 'cannon' || primary?.kind === 'gun' ? primary.spread * 2 : 0.004);
    this.aimErr = Math.acos(clamp(want.dot(gd), -1, 1));
    this.gunOnTarget = this.aimErr < tol;
    const toAim = hitSomething ? mz.distanceTo(this.aimPoint) : Infinity;
    if (wantPitch < lo - 0.003 || wantPitch > hi + 0.003) this.aimState = 'elev';
    else if (this.aimState !== 'range' && !this.gunOnTarget) this.aimState = 'traverse';
    else if (this.aimState !== 'range' && imp.hit && hitSomething && imp.dist < toAim - Math.max(4, toAim * 0.03)) this.aimState = 'blocked';
  }

  /** Ships: aim point, per-mount bearing state for the selected battery and the torpedo lead. */
  private updateShipAim(s: PhysState, hitSomething: boolean) {
    s.ax = this.aimPoint.x; s.ay = hitSomething ? this.aimPoint.y : 0; s.az = this.aimPoint.z;
    const sel = this.weapons[this.ws];
    this.gunMarker = null; this.gunOnTarget = false; this.mountsBearing = 0; this.mountsReady = 0;
    if (sel?.kind === 'battery') {
      const range = Math.hypot(s.ax - s.x, s.az - s.z);
      const cen = new THREE.Vector3(); let nLaid = 0, tof = 0;
      this.impTick++;
      sel.turrets.forEach((m, mi) => {
        const p = new THREE.Vector3(m.x, m.y, m.z).applyQuaternion(s.q);
        const bearing = wrapAngle(Math.atan2(s.ax - (s.x + p.x), s.az - (s.z + p.z)) - s.yaw);
        // a solution below a firing cut-out is not offered: the server holds fire rather than shoot into the ship
        const el = mountWantElev(s, this.myDef!, this.ws, mi, sel.shells[this.shellIdx] ?? sel.shells[0]);
        const cutOff = el !== null && el < mountLoAt(mountGeom(this.myDef!, sel, m).lo, m, wrapAngle(bearing - m.facing)) - 0.0005;
        const can = Math.abs(wrapAngle(bearing - m.facing)) <= m.arc && !cutOff;
        const yaw = s.mounts[this.ws]?.[mi] ?? m.facing;
        const laid = can && Math.abs(wrapAngle(yaw - this.mountWant(s, m))) < 0.035;
        this.mountsTotal++; if (can) this.mountsBearing++; if (laid) this.mountsReady++;
        // where this mount's shells would land if it fired now: its real barrel bearing and elevation, flown
        // through the server's shell integrator (refreshed a couple of mounts per frame)
        if (can) { const imp = this.mountImpact(s, this.ws, mi, sel.shells[this.shellIdx] ?? sel.shells[0]); if (imp) { this.mountMarks.push(imp.p); if (laid) { cen.add(imp.p); nLaid++; tof += imp.t; } } }
      });
      void range;
      this.gunOnTarget = this.mountsReady > 0;
      // the fall-of-shot estimate is the centre of the laid mounts' impacts, not the camera reticle
      if (nLaid) { this.gunMarker = cen.divideScalar(nLaid); this.shellTof = tof / nLaid; } else this.shellTof = 0;
      this.aimState = this.mountsBearing === 0 ? 'arc' : this.mountsReady < this.mountsBearing ? 'traverse' : '';
    }
    // torpedoes: where to point so the fish meets the locked (or nearest) ship on its current course
    this.torpLead = null;
    if (sel?.kind === 'torpedo') {
      const tgt = this.remotes.get(this.lockTarget);
      if (tgt && tgt.alive && isNaval(tgt.def.cls)) {
        const sp = sel.spec.speed;
        let tt = Math.hypot(tgt.pos.x - s.x, tgt.pos.z - s.z) / sp;
        for (let k = 0; k < 3; k++) tt = Math.hypot(tgt.pos.x + tgt.vel.x * tt - s.x, tgt.pos.z + tgt.vel.z * tt - s.z) / sp;
        this.torpLead = new THREE.Vector3(tgt.pos.x + tgt.vel.x * tt, 0, tgt.pos.z + tgt.vel.z * tt);
      }
    }
  }

  /**
   * Where a shot fired now from `o` along `d` would land: the server's own shell integrator stepped against
   * terrain, buildings, water and vehicles (a straight ray for lasers and guided weapons).
   */
  private predictImpact(o: THREE.Vector3, d: THREE.Vector3, shell: ShellSpec | null, maxT: number, maxRange: number): { point: THREE.Vector3; dist: number; hit: boolean } {
    if (!shell || maxT <= 0) {
      const dd = this.castView(o, d, maxRange, 6);
      return { point: o.clone().addScaledVector(d, dd), dist: dd, hit: dd < maxRange - 1 };
    }
    const p = { x: o.x, y: o.y, z: o.z, vx: d.x * shell.vel, vy: d.y * shell.vel, vz: d.z * shell.vel };
    const seg = new THREE.Vector3(), from = new THREE.Vector3();
    for (let t = 0; t < maxT; t += SIM_DT) {
      const sub = shellSubsteps(Math.hypot(p.vx, p.vy, p.vz)), h = SIM_DT / sub;
      for (let k = 0; k < sub; k++) {
        from.set(p.x, p.y, p.z);
        shellStep(p, shell.drag, h);
        seg.set(p.x - from.x, p.y - from.y, p.z - from.z);
        const len = seg.length();
        if (len < 1e-6) continue;
        seg.divideScalar(len);
        const hit = this.castView(from, seg, len, 4);
        if (hit < len - 1e-3 || (p.y < 0 && this.world.heightAt(p.x, p.z) < 0)) {
          const pt = hit < len - 1e-3 ? from.clone().addScaledVector(seg, hit) : new THREE.Vector3(p.x, 0, p.z);
          return { point: pt, dist: pt.distanceTo(o), hit: true };
        }
        if (Math.hypot(p.x - o.x, p.z - o.z) > maxRange) return { point: new THREE.Vector3(p.x, p.y, p.z), dist: maxRange, hit: false };
      }
    }
    return { point: new THREE.Vector3(p.x, p.y, p.z), dist: Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z), hit: false };
  }

  /** Cached per-mount impact prediction for the selected battery (two mounts are re-flown per frame). */
  private mountImp = new Map<string, { p: THREE.Vector3; t: number; tick: number }>();
  private impTick = 0;
  shellTof = 0;
  private mountImpact(s: PhysState, wi: number, mi: number, shell: ShellSpec) {
    const key = wi + ':' + mi + ':' + shell.id;
    const c = this.mountImp.get(key);
    const def = this.myDef; if (!def) return null;
    const slot = def.weapons[wi] as Extract<Slot, { kind: 'battery' }>;
    if (c && (this.impTick + mi) % Math.max(1, Math.ceil(slot.turrets.length / 2)) !== 0) return c;
    const m = slot.turrets[mi], o = new THREE.Vector3(), d = new THREE.Vector3();
    barrelMuzzle(s, def, wi, mi, Math.floor(m.barrels / 2), o, d);
    const p = { x: o.x, y: o.y, z: o.z, vx: d.x * shell.vel, vy: d.y * shell.vel, vz: d.z * shell.vel };
    let t = 0, k = 0;
    while (t < 90) {
      const sub = shellSubsteps(Math.hypot(p.vx, p.vy, p.vz)), h = SIM_DT / sub;
      for (let j = 0; j < sub; j++) shellStep(p, shell.drag, h);
      t += SIM_DT;
      if (p.y < 0 || (++k % 4 === 0 && p.y < this.world.heightAt(p.x, p.z))) break;
    }
    const out = { p: new THREE.Vector3(p.x, Math.max(0, this.world.heightAt(p.x, p.z)), p.z), t, tick: this.impTick };
    this.mountImp.set(key, out);
    return out;
  }

  private mountWant(s: PhysState, m: { x: number; y: number; z: number; facing: number; arc: number }) {
    const p = new THREE.Vector3(m.x, m.y, m.z).applyQuaternion(s.q);
    const a = Math.atan2(s.ax - (s.x + p.x), s.az - (s.z + p.z));
    const rel = wrapAngle(wrapAngle(a - s.yaw) - m.facing);
    return wrapAngle(m.facing + clamp(rel, -m.arc, m.arc));
  }

  private isMine(m: MView) {
    // missiles carry no owner in the snapshot; treat friendly SACLOS missiles that started near us as ours
    if (!this.local) return false;
    const first = m.buf[0]?.p;
    return !!first && Math.hypot(first.x - this.local.x, first.z - this.local.z) < 40;
  }

  private updateLead() {
    const s = this.local!;
    const gun = this.weapons[0];
    this.leadPoint = null;
    if (!gun || gun.kind !== 'gun' || gun.auto) return;
    const f = forwardOf(s.q, new THREE.Vector3());
    let best: Remote | null = null, bestA = 0.35;
    for (const r of this.remotes.values()) {
      if (!r.alive || r.team === this.team || !r.spotted || (!isAir(r.def.cls))) continue;
      const d = new THREE.Vector3(r.pos.x - s.x, r.pos.y - s.y, r.pos.z - s.z);
      const dist = d.length();
      if (dist > 1600) continue;
      const a = Math.acos(clamp(d.dot(f) / dist, -1, 1));
      if (a < bestA) { bestA = a; best = r; }
    }
    if (!best) return;
    const rel = new THREE.Vector3(best.pos.x - s.x, best.pos.y - s.y, best.pos.z - s.z);
    let tt = rel.length() / (gun.shell.vel + s.speed * 0.5);
    for (let i = 0; i < 2; i++) { const p = best.pos.clone().addScaledVector(best.vel, tt); tt = p.distanceTo(new THREE.Vector3(s.x, s.y, s.z)) / (gun.shell.vel + s.speed * 0.5); }
    // relative motion plus gravity drop over the flight time
    this.leadPoint = best.pos.clone().addScaledVector(best.vel, tt).addScaledVector(new THREE.Vector3(s.vx, s.vy, s.vz), -tt * 0).add(new THREE.Vector3(0, 0.5 * 9.81 * tt * tt, 0));
  }

  // ----------------------------------------------------------------------- locking
  private lockSpec(): MissileSpec | null {
    const w = this.weapons[this.ws];
    if (!w) return null;
    if (isDuelAir(this.myVid) && w.kind === 'missile' && w.missile.dumb) return null; // plain rockets: aimed with the gun sight
    if (w.kind === 'missile' || w.kind === 'bomb') return w.missile;
    if (w.kind === 'torpedo') return w.spec;
    if (w.kind === 'ad') {
      // air defence: designate aircraft for manual control (missiles are picked from the crosshair by the ship)
      const sys = AD_SYSTEMS[w.sys];
      return { id: 'ad', name: sys.name, guidance: 'ad', targets: 'air', range: sys.range, cone: 0.5 } as unknown as MissileSpec;
    }
    return null;
  }

  private candidateOk(r: Remote, spec: MissileSpec) {
    if (!r.alive || r.team === this.team || !r.spotted || r.id === this.myEnt) return false;
    const air = isAir(r.def.cls);
    if (spec.targets === 'air') return air;
    if (spec.targets === 'sea') return isNaval(r.def.cls);
    if (spec.targets === 'surface' || spec.targets === 'ground') return !air;
    return true;
  }

  /** Radar missiles of a room with radar rules take their target from the radar's contacts, nothing else. */
  private byRadar(spec: MissileSpec | null) { return !!this.radar && !!spec && spec.guidance === 'radar'; }
  private tried = new Set<number>(); private triedAt = -9;
  private pickRadar(manual: boolean) {
    const v = this.radar!;
    if (!v.fitted) { if (manual) this.hud.note(t('rdr.none')); this.lockTarget = -1; this.manualLock = false; return; }
    // a radar lock is always asked for (lock key, a tap on the scope, or the missile button); it is never taken by itself
    if (!manual) { if (!v.contacts.some((c) => c.id === this.lockTarget)) { this.lockTarget = -1; this.manualLock = false; } return; }
    const list = v.contacts.filter((c) => this.remotes.get(c.id)?.alive && c.id !== this.lockTarget);
    if (this.world instanceof BigWorld) {
      // tens of kilometres of contacts: those the missile can reach first, and pressing again goes round all of them
      if (this.lockTarget < 0 || this.t - this.triedAt > 4) this.tried.clear();
      if (list.every((c) => this.tried.has(c.id))) this.tried.clear();
      const q = nextContact(list, this.lockTarget, v.weapon?.maxM ?? 0, this.tried); list.length = 0;
      if (q) { list.push(q); this.tried.add(q.id); this.triedAt = this.t; }
    } else list.sort((a, b) => Math.hypot(a.azDeg, a.elDeg) - Math.hypot(b.azDeg, b.elDeg));
    if (list[0]) { this.lockTarget = list[0].id; this.manualLock = true; audio.click(); }
    else if (this.lockTarget >= 0) { this.lockTarget = -1; this.manualLock = false; audio.click(); this.hud.note(t('rdr.release')); }
    else this.hud.note(t('rdr.noContact'));
  }
  private hasScan() { const m = this.radarScreen?.mode; return !!m && m !== 'none'; }
  /** Scan width (0 narrow, 1 mid, 2 wide) and antenna height in degrees above the horizon (null: by itself). Radar screen buttons call this too. */
  setRadar(v: { w?: ScanWidth; t?: number | null }) {
    if (!this.hasScan()) return;
    Object.assign(this.radarKnob, v); this.transport.send({ t: 'act', a: 'radar', v: this.radarKnob }); audio.click();
    this.hud.note(v.w !== undefined ? t('rdr.width.' + v.w) : v.t === null ? t('rdr.tiltAuto') : t('rdr.tilt', { n: (v.t! > 0 ? '+' : '') + v.t }));
  }
  /** Where the radar believes this aircraft is now: its last scanned place carried on at its last scanned speed. Null when it is not on the radar. */
  radarMark(id: number, out = new THREE.Vector3()): THREE.Vector3 | null {
    const q = this.radarScreen?.targets.find((c) => c.id === id); if (!q) return null;
    const dt = Math.min(0.25, Math.max(0, this.t - this.radarScreenAt)); return out.set(q.x + q.vx * dt, q.y + q.vy * dt, q.z + q.vz * dt);
  }
  /** A contact was tapped on the radar screen. */
  lockContact(id: number) {
    if (!this.alive || !this.radar?.contacts.some((c) => c.id === id)) return;
    this.lockTarget = id; this.manualLock = true; audio.click();
  }

  private pickLock(manual: boolean) {
    const s = this.local; if (!s) return;
    const spec = this.lockSpec();
    if (this.byRadar(spec)) { this.pickRadar(manual); return; }
    const laser = this.weapons[0]?.kind === 'laser' ? this.weapons[0] : null;
    if (!spec && !laser) { if (manual) this.hud.note(t('n.noLockWpn')); return; }
    const ref = this.kindKey === 'air' && spec && (spec.guidance === 'ir' || spec.guidance === 'radar') ? forwardOf(s.q, new THREE.Vector3()) : this.viewDir();
    const range = spec ? spec.range * 1.05 : (laser as any).range;
    const cone = spec ? (spec.guidance === 'ir' ? 0.32 : spec.guidance === 'radar' ? 1.0 : Math.max(0.1, Math.min(spec.cone, 1.2))) : 0.3;
    let best: Remote | null = null, bestA = manual ? Math.max(cone, 0.5) : cone;
    for (const r of this.remotes.values()) {
      if (spec ? !this.candidateOk(r, spec) : (!r.alive || r.team === this.team || !isAir(r.def.cls) && r.vid !== 'drone')) continue;
      if (manual && r.id === this.lockTarget) continue;
      const d = new THREE.Vector3(r.pos.x - s.x, r.pos.y - s.y, r.pos.z - s.z);
      const dist = d.length();
      if (dist > range) continue;
      const a = Math.acos(clamp(d.dot(ref) / dist, -1, 1));
      if (a < bestA) { bestA = a; best = r; }
    }
    if (best) { this.lockTarget = best.id; this.manualLock = manual; if (manual) audio.click(); }
    else if (manual) { this.lockTarget = -1; this.manualLock = false; this.hud.note(t('n.noTarget')); }
  }

  private updateLock(dt: number) {
    const spec = this.lockSpec();
    const r = this.remotes.get(this.lockTarget);
    if (this.lockTarget >= 0 && (!r || !r.alive || (this.byRadar(spec) ? !this.radar!.contacts.some((c) => c.id === this.lockTarget) : spec && !this.candidateOk(r, spec)))) { this.lockTarget = -1; this.manualLock = false; }
    this.lockTimer -= dt;
    if (this.lockTimer <= 0 && !this.manualLock) { this.lockTimer = 0.25; if (spec && spec.guidance !== 'saclos') this.pickLock(false); else if (this.weapons[0]?.kind !== 'laser') this.lockTarget = -1; }
  }

  // ----------------------------------------------------------------------- spotting
  private updateSpotting() {
    const cam = this.camera.position;
    const me = this.local, seen = new Set(this.radar?.contacts.map((c) => c.id));
    for (const r of this.remotes.values()) {
      if (r.team === this.team) { r.spotted = true; continue; }
      if (!r.alive) { r.spotted = false; continue; }
      if (seen.has(r.id)) { r.spotted = true; continue; } // on the own radar: marked however far it is
      const ox = me ? me.x : cam.x, oy = me ? me.y + 3 : cam.y, oz = me ? me.z : cam.z;
      const d = Math.hypot(r.pos.x - ox, r.pos.y - oy, r.pos.z - oz);
      const air = isAir(r.def.cls), naval = isNaval(r.def.cls);
      const firing = this.t - r.lastFire < 4;
      const maxD = naval ? 16000 : air ? (this.kindKey === 'air' ? 9000 : 6000) : this.kindKey === 'air' ? 3500 : firing ? 3500 : 2200;
      if (d > maxD) { r.spotted = r.id === this.lockTarget && d < maxD * 1.5; continue; }
      if (naval || d < 120) { r.spotted = true; continue; }
      const blocked = this.world.raycast(ox, oy, oz, r.pos.x, r.pos.y + (air ? 0 : 1.8), r.pos.z, 20) >= 0;
      r.spotted = !blocked || (firing && d < 800);
    }
  }

  // ----------------------------------------------------------------------- remote rendering
  private updateRemotes(dt: number, rt: number) {
    const cam = this.camera.position;
    for (const r of this.remotes.values()) {
      const mine = r.id === this.myEnt && this.alive && this.local;
      if (mine) {
        const s = this.local!;
        r.pos.set(s.x, s.y, s.z); r.q.copy(s.q); r.ty = s.ty; r.tp = s.tp; r.thr = s.thr; r.cp = s.cp; r.cr = s.cr; r.cy = s.cy; r.speed = s.speed; r.noz = s.nzp !== undefined ? [s.nzp, s.nzy ?? 0] : undefined;
        r.vel.set(s.vx, s.vy, s.vz); r.yaw = s.yaw;
        const last = r.buf[r.buf.length - 1];
        if (last) { r.flags = (last.flags & ~(F.gear | F.ab | F.ground | F.brake)) | (s.gear ? F.gear : 0) | (s.ab ? F.ab : 0) | (s.onGround ? F.ground : 0) | (s.brk && !s.onGround ? F.brake : 0); r.hp = last.hp; r.extra = last.extra; }
        if (r.ship) { r.ship.mounts = s.mounts; r.ship.mountsP = s.mountsP; r.ship.shellSel = s.shellSel; }
      } else this.sample(r, rt, dt);
      // Never extrapolate a live, interpolated aircraft under the sea between
      // two snapshots. Existing wreck visibility is handled separately.
      if(!mine&&r.alive&&isAir(r.def.cls)&&r.pos.y<40){
        const min=seaFootprint(r.def,r.q);
        if(touchesSea(this.world,r.pos.x,r.pos.y,r.pos.z,min))r.pos.y=min;
      }
      const m = r.model, root = m.root;
      root.position.copy(r.pos);
      root.quaternion.copy(r.q);
      if (m.kind === 'ground') {
        // distant terrain is drawn with a coarser mesh: sit the vehicle on the surface that is actually drawn
        const ph = this.world.heightAt(r.pos.x, r.pos.z);
        if (Math.abs(r.pos.y - ph) < 2.5) root.position.y += this.terrain.renderedHeightAt(r.pos.x, r.pos.z) - ph;
      }
      const dist = cam.distanceTo(r.pos);
      if (!r.alive) { this.deadFx(r, dt, dist); continue; }
      root.visible = true;
      // moving parts
      if (m.turret) m.turret.rotation.y = r.ty;
      if (m.gun) m.gun.rotation.x = -r.tp;
      const air = m.kind === 'air';
      if(air && !mine)showPilotHead(m.pilotHead,false);
      if (air && m.anim) {
        animateAir(m, { canopyOpen:mine?this.canopySwitch.open:undefined, cp: r.cp, cr: r.cr, cy: r.cy, vecP: r.noz?.[0], vecY: r.noz?.[1], engineOn: mine ? !this.local!.crashed && (this.engines ? this.engines.running : this.me?.mods?.engine ?? 1)>0 : !(this.engines && r.thr <= 0 && !(r.flags & F.ground)), thr: r.thr, ab: !!(r.flags & F.ab), gear: !!(r.flags & F.gear), ground: !!(r.flags & F.ground), brk: !!(r.flags & F.brake), speed: r.speed, stall: r.def.stall ?? 50, t: this.t, haze: (settings.gfx.effects ?? 'high') === 'high' && dist < 350 }, dt);
      }
      // fine detail is hidden at range; the distance shrinks on lower effect settings and grows with zoom
      if (m.lod.length) {
        const fx = settings.gfx.effects ?? 'high';
        const zf = this.zoomed && this.kindKey !== 'air' ? this.zoomMag : 1;
        if(m.kind==='ship')updateShipLod(m,fx,dist/zf,!!mine);
        else {
          const d=dist/zf,edge=m.kind==='ground'?GROUND_LOD[fx]:air?AIR_LOD[fx]:LOD_DIST[fx];
          const vis=!!mine||d<edge*(m.lod[0]?.visible===false ? .94 : 1.04);
          for (const o of m.lod) o.visible = vis;
          for (const o of m.lodFar) o.visible = !vis;
          // individual track links only up close; a plain belt in the near detail beyond (phones gain the most)
          if (m.links.length) {
            const on = vis && d < LINK_LOD[fx] * (m.links[0].mesh.visible ? 1.04 : .94);
            for (const lk of m.links) lk.mesh.visible = on;
            for (const o of m.nearBelts) o.visible = !on;
          }
        }
        // turning road wheels only up close; a merged static set beyond
        if (m.wheelSets.length) {
          const turn=!!mine||dist/zf<WHEEL_LOD[fx]*(m.wheelSets[0].visible ? .94 : 1.04);
          if (m.wheelSets[0].visible === turn) { for (const w of m.wheelSets) w.visible = !turn; for (const w of m.wheels) if (w?.parent?.userData.role === 'lod') w.visible = turn; }
        }
      }
      if (m.belts.length || m.runs) {
        // track links scroll with ground speed; the inner track slows (or reverses) in a turn
        if (!Number.isNaN(r.yawPrev) && dt > 0) { let dy = r.yaw - r.yawPrev; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2; r.yawRate += (dy / dt - r.yawRate) * Math.min(1, dt * 10); }
        r.yawPrev = r.yaw;
        const half = (r.def.hitboxes[0]?.s[0] ?? 3.5) * 0.4;
        m.belts.forEach((b, i) => { const v = r.speed - r.yawRate * ((b.userData.side ?? i) ? half : -half); b.map!.offset.x = (b.map!.offset.x + (v * dt) / 0.64) % 1; });
        // wrapped well inside float precision for the shader
        for (const q of m.runs ?? []) q.roll.value = (q.roll.value + (r.speed - r.yawRate * (q.side ? half : -half)) * dt) % 5000;
        // individual links run round the wheels at each side's own speed (only while the near detail shows)
        if (m.links.length) {
          const show = m.lod[0]?.visible !== false && m.links[0].mesh.visible;
          for (const lk of m.links) {
            lk.off += (r.speed - r.yawRate * (lk.side ? half : -half)) * dt;
            const path = trackPathOf(lk.key);
            if (show && path) placeLinks(lk.mesh, path, lk.off);
          }
        }
      }
      // gun recoil: kicked back on firing, eased back into battery
      for (const rc of m.recoil) { if (rc.k <= 0.001) continue; rc.k *= Math.exp(-dt * 3.5); rc.o.position.z = rc.z0 - rc.k; }
      if (m.prop) m.prop.rotation.z += dt * 50;
      if (m.links.length) {
        const half = (r.def.hitboxes[0]?.s[0] ?? 3.5) * 0.4;
        for (const w of m.wheels) if (w) w.rotation.x += ((r.speed - (r.yawRate || 0) * (w.userData.side > 0 ? half : -half)) * dt) / (w.userData.r ?? 0.45);
      } else for (const w of m.wheels) if (w) w.rotation.x += (r.speed * dt) / 0.45;
      for (const rd of m.radars) if (rd) rd.rotation.y += dt * 2.2;
      if (r.ship && m.mounts.length) {
        if (!mine) aimMounts(r.ship, r.def, dt);
        const s = r.ship;
        // main-battery directors train with the lead turret; screws turn with the ship's speed
        if (m.dirs.length) { const t0 = (r.def.weapons[0] as { turrets?: { facing: number }[] }).turrets?.[0]; const yr = s.mounts[0]?.[0] ?? t0?.facing ?? 0; for (const d of m.dirs) d.rotation.y = yr; }
        for (const sc of m.screws) sc.rotation.z += dt * r.speed * 0.9;
        r.def.weapons.forEach((w, wi) => {
          if (w.kind !== 'battery') return;
          w.turrets.forEach((t, mi) => {
            const mt = m.mounts[wi]?.[mi]; if (!mt) return;
            // the gun house is built facing +z and trained to its bearing relative to the hull (which includes its rest facing)
            // (set all three angles: a prototype clone can carry a facing of pi as the equivalent euler (pi, 0, pi))
            if (mt.yaw) mt.yaw.rotation.set(0, s.mounts[wi]?.[mi] ?? t.facing, 0);
            // the same elevation the server fires with (the hull's own pitch is taken out: the guns are stabilised)
            if (mt.pitch) {
              const yr = s.mounts[wi]?.[mi] ?? t.facing, el = s.mountsP?.[wi]?.[mi] ?? 0, wy = s.yaw + yr;
              STAB_D.set(Math.sin(wy) * Math.cos(el), Math.sin(el), Math.cos(wy) * Math.cos(el));
              STAB_Q.setFromAxisAngle(STAB_Y, yr).premultiply(r.q).invert();
              STAB_D.applyQuaternion(STAB_Q);
              mt.pitch.rotation.x = -Math.atan2(STAB_D.y, Math.hypot(STAB_D.x, STAB_D.z));
            }
          });
        });
      }
      this.liveFx(r, dt, dist, !!mine);
      if (isAir(r.def.cls) && r.def.id !== 'drone') {
        // the crew shows while the server flags a repair (or rearming) and the jet sits still on the ground
        const still = r.alive && !!(r.flags & F.ground) && Math.abs(r.speed) < 3;
        this.crews.track(r.id, crewGradeFromFlags(r.flags), still, r.pos, r.yaw, this.world.groundAt(r.pos.x, r.pos.z, r.pos.y),
          { len: r.def.size, span: (r.def as { span?: number }).span ?? r.def.size * 0.7 });
      }
    }
    this.crews.update(dt, cam);
  }

  /**
   * Aircraft heard from where the camera is: a sonic boom when a supersonic aircraft's Mach cone sweeps over the
   * listener (nothing while the listener is still ahead of the cone), and the nearest other jet's roar with Doppler.
   */
  private coneIn = new Map<number, boolean>();
  private airAudio() {
    const cam = this.camera.position, rel = new THREE.Vector3();
    let best: { r: Remote; d: number; vr: number } | null = null;
    for (const r of this.remotes.values()) {
      if (!r.alive || !isAir(r.def.cls) || r.def.id === 'drone') { this.coneIn.delete(r.id); continue; }
      const own = r.id === this.myEnt, M = machAt(r.speed, r.pos.y);
      rel.subVectors(cam, r.pos);
      const d = rel.length(), v = r.vel.length();
      let inside = true;
      if (M >= 1 && v > 1 && d > 1) inside = -rel.dot(r.vel) / (d * v) > Math.cos(Math.asin(1 / M));
      const was = this.coneIn.get(r.id);
      // the boom is heard when the cone arrives: a supersonic aircraft that was ahead of the listener has passed
      if (M >= 1 && inside && was === false && !(own && this.cameraMode === 1) && d < 16000) audio.sonicBoom(d, r.def.size);
      this.coneIn.set(r.id, M < 1 ? true : inside);
      if (!own && (M < 1 || inside) && d < 5000 && (!best || d < best.d)) best = { r, d, vr: d > 1 ? r.vel.dot(rel) / d : 0 };
    }
    if (best) audio.flyby(best.d, clamp(343 / Math.max(80, 343 - best.vr), 0.5, 2.2), best.r.thr, !!(best.r.flags & F.ab), true);
    else audio.flyby(9999, 1, 0, false, false);
  }

  /** Scorched shell hole left on the drawn hull at the struck point (hull coordinates from the server). */
  private shipDecal(tgt: number, l: number[] | undefined, su: string, cal: number, pen: boolean) {
    const r = this.remotes.get(tgt); if (!r || !l) return;
    const root = r.model.root;
    const list: THREE.Object3D[] = (root.userData.decals ??= []);
    const m = new THREE.Mesh(DECAL_GEO, pen ? DECAL_MAT_PEN() : DECAL_MAT());
    const sz = Math.max(1.2, cal / 90) * (pen ? 1.4 : 1);
    m.scale.set(sz, sz, 1);
    if (su === 'deck') { m.rotation.x = -Math.PI / 2; m.position.set(l[0], l[1] + 0.06, l[2]); }
    else { const sx = Math.sign(l[0]) || 1; m.rotation.y = sx * Math.PI / 2; m.position.set(l[0] + sx * 0.08, l[1], l[2]); }
    m.rotateZ(Math.random() * 6.28);
    root.add(m); list.push(m);
    if (list.length > 28) root.remove(list.shift()!);
  }

  /** Recoil the gun nearest the muzzle position (ship mounts) or the main gun (tanks). */
  private kick(r: Remote, p: number[], amt: number, gun?: number) {
    const m = r.model;
    let best: THREE.Object3D | undefined = m.kind === 'ground' ? m.barrel ?? m.gun : undefined;
    // battleships: the barrel that fired runs back by its own recoil stroke
    if (gun !== undefined && m.barrels.size) {
      const wi = Math.floor(gun / 1000), mi = Math.floor((gun % 1000) / 10), b = gun % 10;
      const bar = m.barrels.get(`${wi}:${mi}:${b}`), slot = r.def.weapons[wi];
      if (bar && slot?.kind === 'battery') {
        let rc = m.recoil.find((e) => e.o === bar);
        if (!rc) { rc = { o: bar, z0: bar.position.z, k: 0 }; m.recoil.push(rc); }
        rc.k = mountGeom(r.def, slot, slot.turrets[mi]).recoil;
        return;
      }
    }
    if (m.mounts.length) {
      let bd = Infinity;
      for (const list of m.mounts) for (const mt of list ?? []) {
        if (!mt?.pitch) continue;
        mt.pitch.getWorldPosition(KICK_V);
        const dd = KICK_V.distanceToSquared(KICK_P.set(p[0], p[1], p[2]));
        if (dd < bd) { bd = dd; best = mt.pitch; }
      }
      if (bd > 60 * 60) best = undefined;
    }
    if (!best) return;
    let rc = m.recoil.find((e) => e.o === best);
    if (!rc) { rc = { o: best, z0: best.position.z, k: 0 }; m.recoil.push(rc); }
    rc.k = m.kind === 'ground' ? Math.min(0.45, amt * 0.6) : amt;
  }

  private liveFx(r: Remote, dt: number, dist: number, mine: boolean) {
    const fx = this.fx, p = r.pos, f = r.flags;
    r.fxT -= dt;
    const near = dist < 3500;
    // damage smoke and fire
    const fxLow = settings.gfx.effects === 'low';
    if (r.fxT <= 0 && !(fxLow && dist > 6000)) {
      r.fxT = (dist < 800 ? 0.08 : 0.2) * (fxLow ? 2 : settings.gfx.effects === 'medium' ? 1.4 : 1);
      if (f & F.fire) { fx.fire(p.x, p.y + (isNaval(r.def.cls) ? 10 : 1.5), p.z, isNaval(r.def.cls) ? 6 : 2); fx.smokePuff(p.x, p.y + 2, p.z, isNaval(r.def.cls) ? 8 : 2.5, 0.08, 5, 4); }
      else if (f & F.lowHp) fx.smokePuff(p.x, p.y + 1.5, p.z, isAir(r.def.cls) ? 1.6 : 2.5, 0.12, 4, isAir(r.def.cls) ? 0 : 2.5);
      else if ((f & F.damaged) && Math.random() < 0.4) fx.smokePuff(p.x, p.y + 1.5, p.z, 1.8, 0.35, 3, 2);
      if ((f & F.repair) && Math.random() < 0.3) fx.impact(p.x, p.y + 1.5, p.z, 0, 'metal');
    }
    // A readable condensation effect around the wing roots; not the sound of a boom.
    if (isAir(r.def.cls) && r.def.id !== 'drone') {
      const M=machAt(r.speed,p.y),wet=Math.min(1,this.sky.env.cloudCover*.77+this.sky.env.rain*.56);
      if(M>=.98&&dist<3500)r.vapour??=new CondensationFX();
      r.vapour?.draw(r.model.root,r.def.size,M,p.y,dist,wet,dt,
        r.alive&&p.y>this.world.groundAt(p.x,p.z,p.y)+12,this.t,this.sky.lightLevel);
    }
    // aircraft: contrails at altitude and wingtip vapour under load
    if (isAir(r.def.cls) && near && r.speed > 60) {
      r.trailT -= dt;
      if (r.trailT <= 0) {
        // contrails at altitude are long-lived, so they are laid down as fewer, larger puffs and do not crowd
        // other effects out of the particle pool
        r.trailT = p.y > 2200 ? 0.07 : 0.03;
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(r.q), back = new THREE.Vector3(0, 0, -1).applyQuaternion(r.q);
        const span = r.def.size * 0.32;
        if (p.y > 2200 || Math.abs(r.cp) > 0.75 && r.speed > 150) {
          const life = p.y > 2200 ? 5 : 0.8, sz = p.y > 2200 ? 2.1 : 0.7;
          for (const sgn of [-1, 1]) fx.smokePuff(p.x + right.x * span * sgn + back.x * 3, p.y + right.y * span * sgn + back.y * 3, p.z + right.z * span * sgn + back.z * 3, sz, 0.95, life, 0);
        }
        if (r.flags & F.ab && !isProp(r.vid)) fx.smokePuff(p.x + back.x * r.def.size * 0.6, p.y + back.y * r.def.size * 0.6, p.z + back.z * r.def.size * 0.6, 1.2, 0.55, 0.8, 0);
      }
    }
    // ships: wakes and bow spray
    if (isNaval(r.def.cls) && r.alive && p.y > -3 && dist < (fxLow ? 1250 : 2800)) {
      const L = r.def.shape.L as number, B = r.def.shape.B as number;
      if (Math.abs(r.speed) > 0.6) this.wakes.track(r.id, p.x, p.z, r.yaw, r.speed, B, L, r.def.shape.kind === 'workboat');
      if (r.speed > 4 && dist < 4000 && Math.random() < dt * 8) {
        const fw = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw));
        fx.smokePuff(p.x + fw.x * L * 0.47, 1.5, p.z + fw.z * L * 0.47, 3 + r.speed * 0.2, 0.92, 1.2, 3);
      }
    }
    // ground: dust when moving off-road
    if (r.model.kind === 'ground' && Math.abs(r.speed) > 6 && dist < 1500 && Math.random() < dt * 6) {
      const back = new THREE.Vector3(0, 0, -1).applyQuaternion(r.q);
      fx.dust(p.x + back.x * r.def.size * 0.5, p.y + 0.5, p.z + back.z * r.def.size * 0.5, 1.2, [0.6, 0.55, 0.45]);
    }
    // automatic guns (flags) and point defence
    if (!mine) {
      for (let bit = 0; bit < 2; bit++) {
        if (!(f & (bit ? F.gun1 : F.gun0))) continue;
        const idx = bit === 0 ? 0 : r.def.weapons.findIndex((w, i) => i >= 1 && w.kind === 'gun' && !w.auto);
        const w = (r.def.loadouts?.[0]?.weapons ?? r.def.weapons)[idx] ?? r.def.weapons[idx];
        if (!w || w.kind !== 'gun') continue;
        r.lastFire = this.t;
        r.gunT[bit] -= dt;
        if (r.gunT[bit] > 0) continue;
        r.gunT[bit] = Math.max(1 / w.rof, 0.05) * 1.8;
        let o: THREE.Vector3, d: THREE.Vector3; const inh = new THREE.Vector3();
        if (isAir(r.def.cls)) {
          d = forwardOf(r.q, new THREE.Vector3()); o = p.clone().addScaledVector(d, r.def.size * 0.45); inh.copy(r.vel);
          if (w.muzzles) { const z = muzzleOf(w, this.gunShot++, r.def.size); o.set(...z.o).applyQuaternion(r.q).add(p); d.set(...z.d).applyQuaternion(r.q); }
        }
        else { const st = this.tmpState(r); d = gunDir(st, new THREE.Vector3()); o = muzzlePos(st, r.def, new THREE.Vector3()); }
        if (dist < 6000) fx.tracer(o.x, o.y, o.z, d.x * w.shell.vel + inh.x, d.y * w.shell.vel + inh.y, d.z * w.shell.vel + inh.z, w.shell.drag * DRAG_SCALE, 2.5, w.shell.tracer ?? 0xffd080, w.muzzles && calibre(w.shell) < 15 ? 0.2 : isAir(r.def.cls) ? 0.35 : 0.25);
        if (dist < 1500) fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 0.4, false);
        audio.gun('r' + r.id + bit, calibre(w.shell), o, w.rof);
      }
    }
    // ship air defence: one tuple per firing mount [slot, mount, tx, ty, tz] from the snapshot
    if (r.adW && r.adFire.length) this.adFx(r, dt, dist);
    if ((f & F.laser) && Array.isArray(r.extra)) {
      const st = this.tmpState(r);
      const o = turretWorld(st, r.def, new THREE.Vector3()).add(new THREE.Vector3(0, 0.8, 0));
      const [tx, ty, tz] = r.extra as number[];
      const flick = 0.75 + Math.random() * 0.25;
      fx.beam(o.x, o.y, o.z, tx, ty, tz, 0.4 * flick, 0.75, 1, 0.9, 0.25 + Math.min(1.5, dist * 0.0004));
      fx.beam(o.x, o.y, o.z, tx, ty, tz, 1, 1, 1, 0.6, 0.08 + dist * 0.0001);
      if (Math.random() < dt * 30) fx.impact(tx, ty, tz, 0, 'metal');
      if (mine) audio.setLaser(true, this.me?.las?.[0] ?? 0);
    } else if (mine && !(r.adW && r.adFire.some((_, i) => i % 5 === 0 && r.adW![r.adFire[i]]?.kind === 'ad' && AD_SYSTEMS[(r.adW![r.adFire[i]] as any).sys]?.type === 'laser'))) audio.setLaser(false, 0);
  }

  private adFx(r: Remote, dt: number, dist: number) {
    const fx = this.fx, p = r.pos, A = r.adFire;
    r.lastFire = this.t;
    for (let i = 0; i + 4 < A.length; i += 5) {
      const slot = r.adW![A[i]];
      if (!slot || slot.kind !== 'ad') continue;
      const mt = slot.mounts[A[i + 1]];
      if (!mt) continue;
      const sys = AD_SYSTEMS[slot.sys];
      const tx = A[i + 2], ty = A[i + 3], tz = A[i + 4];
      const o = new THREE.Vector3(mt.x, mt.y + 1.2, mt.z).applyQuaternion(r.q).add(p);
      // train the mount on the 3D model
      const head = r.model.adHeads.get(mt.slot);
      if (head) {
        const local = new THREE.Vector3(tx, ty, tz).sub(p).applyQuaternion(r.q.clone().invert());
        const yaw = Math.atan2(local.x - mt.x, local.z - mt.z);
        head.rotation.y = yaw;
        const pitchObj = head.children.find((c) => c.userData.adPitch);
        if (pitchObj) pitchObj.rotation.x = -Math.atan2(local.y - mt.y, Math.hypot(local.x - mt.x, local.z - mt.z));
      }
      if (sys.type === 'laser') {
        const flick = 0.75 + Math.random() * 0.25;
        fx.beam(o.x, o.y, o.z, tx, ty, tz, 0.4 * flick, 0.75, 1, 0.9, 0.3 + Math.min(1.5, dist * 0.0004));
        fx.beam(o.x, o.y, o.z, tx, ty, tz, 1, 1, 1, 0.6, 0.1 + dist * 0.0001);
        if (Math.random() < dt * 30) fx.impact(tx, ty, tz, 0, 'metal');
        if (r.id === this.myEnt) audio.setLaser(true, 0.5);
        continue;
      }
      if (sys.type !== 'gun') continue;
      const k = A[i] * 8 + A[i + 1];
      r.adT[k] = (r.adT[k] ?? 0) - dt;
      if (r.adT[k] > 0) continue;
      const big = (sys.cal ?? 20) >= 30, ciws = sys.group === 'ciws';
      r.adT[k] = ciws ? 0.035 : 0.12;
      const d = new THREE.Vector3(tx - o.x, ty - o.y, tz - o.z).normalize();
      const v = 1100;
      if (dist < 9000) fx.tracer(o.x, o.y, o.z, d.x * v, d.y * v, d.z * v, 0.001 * DRAG_SCALE, ciws ? 2.2 : 2.6, sys.tracer ?? 0xfff0c0, ciws ? (big ? 0.32 : 0.25) : 0.4);
      if (dist < 1800 && Math.random() < 0.35) fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, ciws ? 0.6 : 0.9, false);
      if (sys.group === 'ciws' && sys.type === 'gun') audio.ciws('ad' + r.id + ':' + k, sys.id, o); else audio.gun('ad' + r.id + ':' + k, sys.cal ?? 20, o, sys.rof ?? 20);
      if (!ciws && Math.random() < 0.25) fx.smokePuff(tx + (Math.random() - 0.5) * 50, ty + (Math.random() - 0.5) * 30, tz + (Math.random() - 0.5) * 50, 3, 0.15, 3, 0);
    }
  }

  private tmpState(r: Remote): PhysState {
    const s = r.ship ?? (r as any)._st ?? ((r as any)._st = newState(r.def, 0, 0, 0, 0));
    s.x = r.pos.x; s.y = r.pos.y; s.z = r.pos.z; s.q.copy(r.q); s.ty = r.ty; s.tp = r.tp;
    return s;
  }

  /**
   * A local runway / berth can be reissued before the last model expires.
   * Check the first authoritative position once. Do not use the moving camera,
   * interpolated poses or the already sinking hull, or hide a passing wreck.
   * Its entry stays in the room/map until the ordinary snapshot removal.
   */
  private clearReusedSpawn(fresh: Remote) {
    const start = fresh.buf[0], kind = fresh.model.kind;
    if (kind !== 'ship' && !(kind === 'air' && (start.flags & F.ground))) return;
    for (const prev of this.remotes.values()) {
      if (prev.alive || prev.retiredVisual || prev.owner !== fresh.owner || prev.team !== fresh.team || prev.model.kind !== kind) continue;
      const end = prev.buf[prev.buf.length - 1];
      if (!end || (kind === 'air' && !(end.flags & F.ground))) continue;
      // Allow a little roll or rounding, not an adjacent slot. Different aircraft sit at different heights.
      if (Math.abs(start.y - end.y) > 3 || Math.hypot(start.x - end.x, start.z - end.z) > 1) continue;
      prev.retiredVisual = true;
      prev.model.root.visible = false;
      this.fx.clearWreck(prev.id);
    }
  }

  private deadFx(r: Remote, dt: number, dist: number) {
    if (r.retiredVisual) return;
    const since = this.t - r.deadAt;
    const root = r.model.root;
    if (isNaval(r.def.cls)) {
      root.position.y = r.pos.y - since * 1.4;
      root.rotateZ(Math.min(0.25, since * 0.01) * dt);
    }
    if (isAir(r.def.cls) && !(r.flags & F.ground)) { root.visible = false; return; }
    r.fxT -= dt;
    if (r.fxT > 0 || dist > 6000 || since > 30) return;
    r.fxT = 0.12;
    const p = root.position;
    const source = this.transport.local && r.owner === this.pid ? r.id : 0;
    if (since < 12) this.fx.fire(p.x, p.y + 1.5 + (isNaval(r.def.cls) ? 8 : 0), p.z, isNaval(r.def.cls) ? 8 : 2.2, source);
    this.fx.smokePuff(p.x, p.y + 2 + (isNaval(r.def.cls) ? 10 : 0), p.z, isNaval(r.def.cls) ? 10 : 3, 0.07, 7, 5, source);
  }

  private updateMissiles(dt: number, rt: number) {
    for (const m of this.missiles.values()) {
      m.age += dt;
      const b = m.buf;
      if (!b.length) continue;
      let a = b[0], c = b[b.length - 1], k = 0;
      if (rt >= c.t) { a = c; const ex = Math.min(0.3, rt - c.t); m.pos.copy(c.p).addScaledVector(c.d, c.s * ex); }
      else if (rt <= a.t) m.pos.copy(a.p);
      else {
        for (let i = 0; i < b.length - 1; i++) if (b[i].t <= rt && b[i + 1].t >= rt) { a = b[i]; c = b[i + 1]; break; }
        k = (rt - a.t) / Math.max(1e-4, c.t - a.t);
        m.pos.lerpVectors(a.p, c.p, k);
      }
      if(a.motorTime!==undefined)m.age=a.motorTime+Math.max(0,Math.min(.3,rt-a.t));
      m.dir.copy(a.d).lerp(c.d, k).normalize();
      m.mesh.position.copy(m.pos);
      m.mesh.lookAt(m.pos.x + m.dir.x, m.pos.y + m.dir.y, m.pos.z + m.dir.z);
      if (m.spec?.guidance === 'torp') {
        // running torpedo: a line of foam on the surface above it
        m.trailT -= dt;
        if (m.trailT <= 0) { m.trailT = 0.12; this.fx.smokePuff(m.pos.x - m.dir.x * 4, 0.4, m.pos.z - m.dir.z * 4, 1.6, 0.95, 4, 0.2); }
        continue;
      }
      if (m.vis) { this.mfx.updateMissile(m, dt, this.camera); continue; }
      const motor = m.spec ? m.age>=0 && m.age < m.spec.motor + 0.3 && m.spec.guidance !== 'gbu' : true;
      if (m.flame) {
        m.flame.visible = motor;
        const z0 = (m.flame.userData.z0 ??= m.flame.scale.z);
        if (motor) m.flame.scale.z = z0 * (0.85 + Math.random() * 0.3);
      }
      m.trailT -= dt;
      // smoke trail by class: thick for solid rockets, faint for ramjets and cruise missiles, none for glide bombs
      if (motor && m.smoke > 0.05 && m.trailT <= 0) {
        m.trailT = 0.025 / Math.max(0.15, m.smoke);
        const s = m.spec?.size ?? 1;
        this.fx.smokePuff(m.pos.x - m.dir.x * 2 * s, m.pos.y - m.dir.y * 2 * s, m.pos.z - m.dir.z * 2 * s, 0.9 * s * (0.6 + 0.4 * m.smoke), 0.85, 3.5, 0.3);
      }
    }
  }

  /**
   * Own-ship fade: in the ship chase views, anything of our own ship drawn inside the aiming circle (screen centre)
   * or round the gun's impact marker is dithered out to a faint ghost. Nothing else of the ship is hidden.
   */
  private updateOwnFade(dt: number) {
    const r = this.myEnt >= 0 ? this.remotes.get(this.myEnt) : undefined;
    const on = this.alive && !!this.local && this.kindKey === 'ship' && !!r && !this.photo;
    if (!on || !r) { if (this.fadeK > 0 || !on) { this.ownFade.detach(); this.fadeK = 0; } return; }
    this.ownFade.attach(r.model);
    this.fadeK += ((this.zoomed ? 0 : 0.82) - this.fadeK) * Math.min(1, dt * 6);
    const u = this.ownFade.u, sz = this.renderer.getDrawingBufferSize(new THREE.Vector2()), rad = sz.y * 0.1;
    u.uFadeK.value = this.fadeK;
    u.uFadeA.value.set(sz.x / 2, sz.y / 2, rad);
    u.uFadeB.value.set(0, 0, 0);
    if (this.gunMarker) {
      const v = this.gunMarker.clone().project(this.camera);
      if (v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2) u.uFadeB.value.set((v.x * 0.5 + 0.5) * sz.x, (v.y * 0.5 + 0.5) * sz.y, rad * 0.8);
    }
  }

  // ----------------------------------------------------------------------- camera
  private updateCamera(dt: number) {
    const cam = this.camera;
    let fov = settings.fov;
    let near = 1.2;
    const k = 1 - Math.exp(-dt * (6 + (1 - settings.camSmooth) * 18));
    const r = this.myEnt >= 0 ? this.remotes.get(this.myEnt) : undefined;
    const inSeat=!!(r?.model.cockpit&&this.alive&&this.local&&this.kindKey==='air'&&this.cameraMode===1&&!this.photo);
    showPilotHead(r?.model.pilotHead,inSeat);
    { const s=this.local,f=inSeat&&s?forwardOf(s.q):undefined; sitIn(r?.model.cockpit,r?.model.parts,inSeat,s&&f?{speed:s.speed,y:s.y,thr:s.thr,pitch:f.y,roll:0}:undefined); }
    if (this.alive && this.local && this.kindKey === 'air' && settings.airControl === 'keyboard') {
      // Direct-key flight used to leave the chase camera fixed to world north.
      // Track the nose without inheriting roll, or flipping at a vertical loop.
      const f = forwardOf(this.local.q);
      if (this.pf && !this.local.onGround) {
        // post-stall: sit behind the flight path, not the nose (which can point straight up)
        const s0 = this.local, hint = cameraHint(s0.q, { x: s0.vx, y: s0.vy, z: s0.vz }, this.pf.out.alpha, this.camYaw, this.pfHint);
        const V = Math.hypot(s0.vx, s0.vy, s0.vz);
        if (hint.weight > 0 && V > 1) { const w = hint.weight; f.set(f.x * (1 - w) + s0.vx / V * w, f.y * (1 - w) + s0.vy / V * w, f.z * (1 - w) + s0.vz / V * w).normalize(); }
      }
      const h = Math.hypot(f.x, f.z);
      const step = Math.min(dt, 0.05) * 4.8;
      if (h > 0.12) {
        const d = wrapAngle(Math.atan2(f.x, f.z) - this.camYaw);
        this.camYaw = wrapAngle(this.camYaw + clamp(d * k, -step, step));
      }
      const pitch = clamp(Math.atan2(f.y, h), -1.36, 1.36);
      this.camPitch += clamp((pitch - this.camPitch) * k, -step, step);
    }
    const vd = this.viewDir();
    if (this.alive && this.local && r) {
      const s = this.local, def = this.myDef!;
      const P = new THREE.Vector3(s.x, s.y, s.z);
      if (this.kindKey === 'air') {
        if (this.cameraMode === 1 && r.model.cockpit) {
          // cockpit: fixed to the airframe, free look with C
          // place the airframe first: its world matrix is otherwise a frame old, which leaves the eye metres behind the seat at speed
          r.model.root.position.copy(P); r.model.root.quaternion.copy(s.q); r.model.root.updateMatrixWorld(true);
          cockpitEye(cam.position,cam.quaternion,r.model.cockpit,s.q,this.freeYaw,this.freePitch);
          near = 0.095; fov = cockpitFov(cam.aspect, settings.fov);
          this.camInit = true;
        } else {
          const D = (this.cameraMode === 2 ? 55 : 22 + def.size * 0.9) * settings.chaseDist;
          // Use the decaying offset *after* release too, not a one-frame snap.
          const dir = this.freeDir(vd);
          const want = P.clone().addScaledVector(dir, -D).add(new THREE.Vector3(0, D * 0.2, 0));
          // never let the chase camera dip into terrain or the sea when the jet is low and fast
          trimAirCamera(want,P,this.world);
          this.camInit = true;
          this.camPos.copy(want); // Rotation is bounded above; do not add translational lag.
          cam.position.copy(this.camPos);
          cam.lookAt(P.x + dir.x * 300, P.y + dir.y * 300 + D * 0.05, P.z + dir.z * 300);
        }
      } else if (this.zoomed) {
        // gunner sight / binoculars
        let sp: THREE.Vector3;
        // ships: an outboard sight beyond the hull on the side facing the target, so our own ship never blocks it
        if (this.kindKey === 'ship') sp = shipSight(new THREE.Vector3(), P, s.yaw, vd, shipFrame(def, r.model));
        else sp = r.model.sight ? r.model.sight.getWorldPosition(new THREE.Vector3()) : turretWorld(s, def, new THREE.Vector3()).add(new THREE.Vector3(0, 0.6, 0));
        cam.position.copy(sp);
        cam.lookAt(sp.x + vd.x, sp.y + vd.y, sp.z + vd.z);
        fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(settings.fov) / 2) / this.zoomMag));
        near = 0.5;
        this.camInit = false;
      } else {
        const ship = this.kindKey === 'ship';
        const dir = this.input.c.freeLook ? this.freeDir(vd) : vd;
        let want: THREE.Vector3;
        if (ship) {
          // framed on this ship's measured size and the screen shape, with the aim ray clear over the superstructure;
          // camera mode 1 is the higher, further chase view
          want = new THREE.Vector3();
          this.camFrame = shipFrame(def, r.model);
          shipChase(want, P, s.yaw, dir, this.camFrame, cam.aspect, settings.fov, settings.chaseDist, this.cameraMode === 1);
        } else {
          const L = def.size, D = ((this.cameraMode === 1 ? 26 : 13) + L * 0.6) * settings.chaseDist;
          want = P.clone().add(new THREE.Vector3(0, 3.2, 0)).addScaledVector(dir, -D);
        }
        const gh = this.world.groundAt(want.x, want.z, want.y) + 1.5;
        if (want.y < gh) want.y = gh;
        if (want.y < 1.5) want.y = 1.5;
        if (!this.camInit) { this.camPos.copy(want); this.camInit = true; }
        this.camPos.lerp(want, k);
        cam.position.copy(this.camPos);
        // look exactly along the aim direction: the screen centre is the aim ray, so the reticle is where the gun aims
        cam.lookAt(this.camPos.x + dir.x * 100, this.camPos.y + dir.y * 100, this.camPos.z + dir.z * 100);
      }
    } else {
      // spectate: orbit the wreck, or slowly look around the spawn
      const target = r && this.deathT >= 0 ? r.model.root.position.clone() : this.camLook.clone();
      const ang = this.t * 0.12;
      const D = r && isNaval(r.def.cls) ? 320 : r && isAir(r.def.cls) ? 120 : 60;
      const want = target.clone().add(new THREE.Vector3(Math.sin(ang) * D, D * 0.45, Math.cos(ang) * D));
      want.y = Math.max(want.y, this.world.heightAt(want.x, want.z) + 8, 4);
      this.camPos.lerp(want, Math.min(1, dt * 1.5));
      cam.position.copy(this.camPos);
      cam.lookAt(target);
    }
    // entering or leaving the sight keeps the aim on the same point (the view origin moves, so re-aim at it)
    if (this.alive && this.local && this.kindKey !== 'air' && this.zoomed !== this.wasZoomed) {
      const d = this.aimPoint.clone().sub(cam.position);
      if (d.lengthSq() > 1) {
        this.camYaw = Math.atan2(d.x, d.z);
        this.camPitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.2, 1.2);
        if (this.zoomed) cam.lookAt(this.aimPoint);
      }
    }
    // glide between the chase view and the sight (or between chase views) instead of cutting
    if (this.alive && this.local && this.kindKey !== 'air' && this.zoomed !== this.wasZoomed) { this.camBlend = 1; this.camBlendFrom.copy(this.camBlendPrev); this.camBlendFov = this.camBlendPrevFov; }
    if (this.camBlend > 0 && this.alive && this.kindKey !== 'air') {
      this.camBlend = Math.max(0, this.camBlend - dt / 0.35);
      const e = this.camBlend * this.camBlend * (3 - 2 * this.camBlend);
      cam.position.lerp(this.camBlendFrom, e);
      fov = fov + (this.camBlendFov - fov) * e;
    } else this.camBlend = 0;
    // Apply after all camera changes, including cockpit and death views.
    if((this.kindKey==='air'&&!inSeat)||!this.alive)cam.position.y=Math.max(3.25,cam.position.y);
    this.camBlendPrev.copy(cam.position); this.camBlendPrevFov = fov;
    this.wasZoomed = this.zoomed;
    this.updateOwnFade(dt);
    cam.updateMatrixWorld();
    this.aimOrigin.copy(cam.position); cam.getWorldDirection(this.aimRay);
    // shake (much less through the sight so tracking stays readable)
    if (this.shake > 0.001) {
      const sk = this.shake * (this.zoomed ? 0.15 : 1);
      cam.position.add(new THREE.Vector3((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk));
      this.shake *= Math.exp(-dt * 8);
    }
    // inspection camera used by the screenshot and check scripts: placed in a vehicle's own frame
    if (this.photo) {
      const pr = this.remotes.get(this.photo.ent ?? this.myEnt);
      if (this.photo.world) {
        // fixed world-space camera (map and road checks)
        cam.position.set(...this.photo.off); cam.up.set(0, 1, 0); cam.lookAt(...(this.photo.look ?? [0, 0, 0]));
        fov = this.photo.fov ?? fov;
      } else if (pr) {
        const o = pr.model.root; o.updateMatrixWorld();
        cam.position.copy(o.localToWorld(new THREE.Vector3(...this.photo.off)));
        cam.up.set(0, 1, 0); cam.lookAt(o.localToWorld(new THREE.Vector3(...(this.photo.look ?? [0, 0, 0]))));
        fov = this.photo.fov ?? fov; near = 0.1;
      }
    }
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== near) {
      cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); this.updateFxScale();
    }
    cam.updateMatrixWorld();
  }

  private freeDir(base: THREE.Vector3) {
    const yaw = Math.atan2(base.x, base.z) + this.freeYaw;
    // Clamp the sum, not just its terms: past either pole lookAt flips 180°.
    const pitch = clamp(Math.asin(clamp(base.y, -1, 1)) + this.freePitch, -1.45, 1.45);
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  // ----------------------------------------------------------------------- world & audio
  private updateWorld(dt: number) {
    const cam = this.camera;
    this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._m);
    if (this.world instanceof BigWorld) this.streamMap(this.world, dt);
    this.terrain.update(cam.position, this.frustum);
    const focus = this.local ? new THREE.Vector3(this.local.x, this.local.y, this.local.z) : cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(80));
    if (this.local && this.kindKey === 'ship') focus.y = 0;
    const zoom = this.zoomed && this.kindKey !== 'air' ? this.zoomMag : 1;
    this.grass.update(this.t, cam.position);
    this.env.update(this.t, cam.position, zoom, this.sky.sun.castShadow ? { focus, dir: this.sky.sunDir, half: this.sky.shadowBox } : undefined);
    this.env.district.update(this.paused?0:dt,cam,this.frustum,this.remotes.values());
    this.env.showCaptures(this.caps);
    for (const c of this.caps) this.env.setCapture(c.id, c.owner, this.team, c.contested, true, this.t);
    const weatherTime=Math.max(0,this.clockInit?this.serverNow():this.weatherJoinedAt+this.t);
    const weather=weatherAt(this.weatherSeed,weatherTime,this.sky.env);
    this.weatherPhase=weather.phase;
    this.sky.setWeather(weather);
    this.water.setWeather(weather,this.sky);
    this.water.update(weatherTime, cam.position);
    this.wakes.update(dt, (x,z) => this.water.heightAt(x,z));
    this.sky.update(dt, cam, focus);
    GLOW.time.value = this.t;
    this.fx.setLevel(settings.gfx.effects ?? 'high');
    this.crews.setQuality(settings.gfx.effects ?? 'high');
    this.fx.update(dt, cam);
    this.nukes.update(dt);
    this.updateStrike(cam);
  }

  /** Nuclear strike allowed for my team now, with the lead needed and the current lead in victory points. */
  nukeStatus() {
    const need = nukeLeadNeeded(this.maxTickets), tk = this.tickets ?? [0, 0], lead = (tk[this.team] ?? 0) - (tk[1 - this.team] ?? 0);
    return { ok: lead >= need, need, lead };
  }

  /** Drop box for the selected bomb, the enemy airfield outline and the strike status line. */
  private updateStrike(cam: THREE.Camera) {
    const on = !!this.afHits && !this.ended;
    this.drop.setTargets(this.team, on);
    const slot = this.weapons?.[this.ws];
    const s = this.local;
    let info: ReturnType<DropBox['update']> = null;
    const left = (this.me as { am?: number[] } | null | undefined)?.am?.[this.ws] ?? 1;
    if (s && this.alive && this.kindKey === 'air' && !s.onGround && slot?.kind === 'bomb' && left > 0) {
      info = this.drop.update(slot.missile, new THREE.Vector3(s.x, s.y, s.z), new THREE.Vector3(s.vx, s.vy, s.vz), this.team, cam.position.distanceTo(new THREE.Vector3(s.x, s.y, s.z)) + Math.hypot(s.vx, s.vz) * 8);
    } else this.drop.hide();
    if (!this.strikeEl) {
      this.strikeEl = document.createElement('div'); this.strikeEl.className = 'strike-hud';
      document.body.append(this.strikeEl);
    }
    const lines: string[] = [];
    if (on) {
      const ns = this.nukeStatus(), front = isAirFront(this.opts.front);
      lines.push(front ? `<b>${airFrontGoal(this.opts, this.team, this.afHits!)}</b>` : `<b>${t('sk.goal', { e: this.afHits![1 - this.team] ?? 0, o: this.afHits![this.team] ?? 0, n: AIRFIELD_HITS })}</b>`);
      if (!front) lines.push(`<span class="${ns.ok ? 'ok' : 'dim'}">${ns.ok ? t('sk.nukeOk', { lead: ns.lead }) : t('sk.nukeNo', { need: ns.need, lead: ns.lead })}</span>`);
    }
    if (info) lines.push(`<span class="drop ${info.onTarget ? 'ok' : 'warn'}">${t(slot?.kind === 'bomb' && slot.missile.nuke ? 'sk.dropNuke' : 'sk.drop', { s: info.t.toFixed(1), km: (info.dist / 1000).toFixed(1) })}${info.onTarget ? ' · ' + t('sk.onTarget') : ''}</span>`);
    const html = lines.join('<br>').replace(/(（[^）]*）|\s\([^)]*\))(?=<\/b>)/, '<i class="aside">$1</i>');
    if (this.strikeEl.innerHTML !== html) this.strikeEl.innerHTML = html;
    this.strikeEl.style.display = lines.length && !document.querySelector('.respawn-screen, .gmenu-screen') ? 'block' : 'none';
  }

  private streamT = 0;
  /** Streamed map: keep the ground loaded round the camera, ahead of our own vehicle and under every vehicle we can see. */
  private streamMap(w: BigWorld, dt: number) {
    this.scenery?.update(this.t, this.camera.position);
    this.streamT -= dt;
    if (this.streamT > 0) return;
    this.streamT = 0.25;
    const c = this.camera.position, s = this.local, low = settings.gfx.effects === 'low';
    const pts = [{ x: c.x, z: c.z, r: low ? 2600 : 6400 }];
    // at 600 m/s a tile goes by in five seconds: ask for what lies ahead
    if (s) pts.push({ x: s.x, z: s.z, r: 1600 }, { x: s.x + s.vx * 6, z: s.z + s.vz * 6, r: 1600 });
    for (const r of this.remotes.values()) if (r.alive && !isAir(r.def.cls) && Math.hypot(r.pos.x - c.x, r.pos.z - c.z) < 12000) pts.push({ x: r.pos.x, z: r.pos.z, r: 60 });
    // solo match: the simulation runs here too, so the ground under every tank and low aircraft in it has to be loaded
    const m = this.transport.local ? (this.transport as Partial<LocalTransport>).room?.match : undefined;
    if (m) for (const e of m.ents.values()) if (e.alive && e.kind === 'veh' && (!isAir(e.def.cls) || e.s.y < 900)) pts.push({ x: e.s.x, z: e.s.z, r: 250 });
    w.store.focus(pts);
  }

  private updateAudio(dt: number) {
    void dt;
    const s = this.local;
    audio.setJetView(this.cameraMode === 1 && this.kindKey === 'air' && this.alive ? 'cockpit' : 'outside');
    this.airAudio();
    audio.updateEngine(s ? (this.kindKey === 'ground' ? Math.abs(s.thr) : s.thr) : 0, s ? Math.abs(s.speed) : 0, !!s?.ab, this.alive && !!s && !(this.kindKey === 'air' && this.engines?.running === 0));
    audio.setWind(s && this.kindKey === 'air' ? s.speed : 0, !!s && this.kindKey === 'air');
    // seeker tones
    const spec = this.alive ? this.lockSpec() : null;
    const lk = this.me?.lk;
    if (spec && spec.guidance !== 'saclos' && spec.guidance !== 'gbu' && spec.guidance !== 'torp' && (spec.guidance as string) !== 'ad' && this.lockTarget >= 0) audio.setTone(lk && lk[1] >= 1 ? 2 : 1, spec.guidance === 'ir' ? 1100 : 800);
    else audio.setTone(0);
    // incoming missile / torpedo / radar warnings, each with its own sound
    if (this.me?.mws && this.t - this.lastMws > 0.45) { this.lastMws = this.t; audio.warn(); }
    if (this.me?.tw && this.t - this.lastTw > 1.6) { this.lastTw = this.t; audio.torpWarn(); }
    if ((this.me?.rwr || this.me?.lw) && this.t - this.lastRwr > 2.5) { this.lastRwr = this.t; audio.rwr(); }
    // somebody new is searching for me: one soft tick, once per source every eight seconds, never over a louder warning
    if (this.alive) for (const w of this.radarScreen?.warnings ?? []) if (w.kind === 'search') {
      const at = this.heardAt.get(w.id) ?? -99; if (this.t - at > 8 && !this.me?.rwr && !this.me?.mws) audio.radarSearch(); this.heardAt.set(w.id, this.t);
    }
    // listener and ambience follow the camera
    const cam = this.camera, e = cam.matrixWorld.elements;
    audio.listen(cam.position.x, cam.position.y, cam.position.z, e[0], e[2]);
    const ground = this.world.heightAt(cam.position.x, cam.position.z), agl = cam.position.y - Math.max(0, ground);
    const low = Math.max(0, 1 - agl / 700);
    audio.setAmbience(ground < 0 ? low : low * 0.25, ground >= 0 ? low : 0);
  }

  /**
   * Shader warm-up. three.js compiles a shader program the first time a material is drawn in a given pass (the
   * screen, the water reflection, the shadow map), and the frame waits until the driver has finished it. Measured
   * on the test machine: a 0.7 s freeze about 15 s into a tank battle (the shadow-map form of the track belts),
   * 1 to 2 s freezes in the first seconds after a jet or a destroyer spawned (cockpit, canopy glass, stores, mast
   * rigging and the detailed near parts, each once for the screen and once for the reflection), and again at the
   * first shell-hole decal on a ship or the first vapour cone on a jet.
   * So while the spawn screen is up, every vehicle type this battle can field is prepared in turn. Each of its parts
   * is stood in for by a three-point mesh with the part's own material, attribute layout and shadow flags (see
   * standIns), so the programs come out the same without uploading the full model. Its screen and reflection forms
   * are compiled with compileAsync (in the background where the browser offers parallel shader compiling, as most
   * do), then it is drawn once through the real passes, which adds the shadow-map forms, before the frame itself is
   * drawn over it (it never reaches the screen). A step at most every 0.1 s keeps the menu responsive where
   * compiling blocks (software GL). The player's own lineup goes first, in the skin they picked, then stand-ins for
   * the map's own objects, then the other vehicle types. Missile bodies, shell-hole decals and the vapour cone make
   * one last step.
   */
  private queueWarm() {
    const classes = MODE_CLASSES[this.opts.mode] ?? [];
    const mine = this.opts.front ? [] : classes.map((c) => settings.lineup[c]?.vid).filter((v): v is string => !!v && !!VEHICLES[v] && classes.includes(VEHICLES[v].cls));
    // strike drones fly in ground and combined battles, laser sites stand on the maps of every mode but naval
    const extra = [...(this.opts.mode === 'ground' || this.opts.mode === 'combined' ? ['drone'] : []), ...(this.opts.mode !== 'naval' && this.world.laserSites.length ? ['laser_site'] : [])];
    const rest = (this.opts.front ? frontRoster(this.opts) : ALL_VEHICLES.filter((v) => classes.includes(v.cls))).map((v) => v.id).concat(extra).filter((v) => VEHICLES[v]);
    const hazeOn = (settings.gfx.effects ?? 'high') === 'high';
    const vehicle = (vid: string, skin: string | undefined, own: boolean) => () => {
      const m = createModel(vid, skin, true);
      m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && !(mm.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) mm.castShadow = !(mm.material as THREE.Material).transparent; });
      // the player's own ship is drawn with the see-through patch round the reticle (its own program variants;
      // the copies are let go when the fade detaches, and the programs stay cached for the real ship)
      if (own && isNaval(VEHICLES[vid].cls)) this.ownFade.attach(m);
      // the heat haze shows only on High effects
      const g = this.standIns(m.root, hazeOn ? undefined : (x) => !!((x as THREE.Mesh).material as THREE.Material | undefined)?.userData?.haze);
      g.userData.vmodel = m;
      return g;
    };
    for (const vid of new Set(mine)) this.warmQ.push(vehicle(vid, ownSkin(vid, settings.skins[vid]), true));
    // offline-only aircraft: the player's saved pick and those it will meet
    if (this.transport.local && this.opts.mode === 'air' && !this.opts.front) for (const v of duelMeets(readLook())) this.warmQ.push(vehicle(v.id, undefined, false));
    // the map's own objects, so a bridge, lamp row or crane first seen mid-battle, or first inside the shadow range,
    // is ready too (seen once on a low pass in an air battle: 0.75 s for the shadow form of a roadside object); not
    // the water, which samples the reflection the reflection pass would be drawing into
    this.warmQ.push(() => this.standIns(this.scene, (x) => x === this.water.mesh));
    // the others in their standard finish, and one of them in a special theme for the theme decals (every theme's
    // decals use the same kind of material)
    const theme = (vid: string) => skinsFor(VEHICLES[vid]).find((k) => (THEME_IDS as string[]).includes(k));
    const themed = rest.find((v) => !mine.includes(v) && theme(v));
    for (const vid of new Set(rest)) if (!mine.includes(vid)) this.warmQ.push(vehicle(vid, vid === themed ? theme(vid) : undefined, false));
    this.warmQ.push(() => {
      const src = new THREE.Group();
      for (const sp of MISSILE_SPECS.values()) src.add(flightModel(sp).g);
      src.add(new THREE.Mesh(DECAL_GEO, DECAL_MAT()), new THREE.Mesh(DECAL_GEO, DECAL_MAT_PEN()), condensationMesh(10));
      const g = this.standIns(src);
      g.userData.src = src;
      return g;
    });
  }

  /**
   * Warm-up stand-ins: one small object per material and kind of object under `root` (mesh, line or points; plain
   * or instanced, with or without per-instance colour; casting a shadow or not; and the vertex attributes its
   * geometry carries, which also select program variants), drawn with the real material on a three-vertex
   * geometry of the same layout. The programs come out exactly as for the real objects without uploading or drawing
   * their geometry (every vehicle type of a mode at full detail was 6,000 extra geometries on the GPU). Geometry
   * with morph targets or instanced or interleaved attributes is used as it is. Hidden parts are included.
   */
  private tinyGeos = new Map<string, THREE.BufferGeometry>();
  private standIns(root: THREE.Object3D, skip?: (o: THREE.Object3D) => boolean): THREE.Group {
    const g = new THREE.Group(), seen = new Set<string>();
    root.traverse((o) => {
      const m = o as THREE.Mesh, line = o as THREE.Line, pts = o as THREE.Points, im = o as THREE.InstancedMesh;
      if (!(m.isMesh || line.isLine || pts.isPoints) || !m.material || skip?.(o) || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
      // nothing to draw (a map object whose merged geometry came out empty)
      if (!m.geometry.attributes.position) return;
      const geo = m.geometry, attrs = Object.entries(geo.attributes);
      const real = !!geo.morphAttributes.position || !!geo.morphAttributes.normal || !!geo.morphAttributes.color || (geo as THREE.InstancedBufferGeometry).isInstancedBufferGeometry
        || attrs.some(([, a]) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute);
      const layout = real ? geo.uuid : attrs.map(([n, a]) => `${n}:${a.itemSize}:${a.normalized ? 1 : 0}:${(a as THREE.BufferAttribute).array.constructor.name}`).sort().join(',');
      const kind = im.isInstancedMesh ? (im.instanceColor ? 'ic' : 'i') : (line as THREE.LineSegments).isLineSegments ? 'ls' : (line as THREE.LineLoop).isLineLoop ? 'll' : line.isLine ? 'l' : pts.isPoints ? 'p' : 'm';
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const k = `${mats.map((x) => x.uuid).join('+')}|${kind}|${m.castShadow ? 1 : 0}|${layout}|${o.layers.mask}`;
      if (seen.has(k)) return; seen.add(k);
      let tiny = real ? geo : this.tinyGeos.get(layout);
      if (!tiny) {
        tiny = new THREE.BufferGeometry();
        for (const [n, a] of attrs) { const arr = (a as THREE.BufferAttribute).array; tiny.setAttribute(n, new THREE.BufferAttribute(new (arr.constructor as Float32ArrayConstructor)(3 * a.itemSize), a.itemSize, a.normalized)); }
        this.tinyGeos.set(layout, tiny);
      }
      // a multi-material mesh keeps one draw group per material
      if (!real && mats.length > 1 && tiny.groups.length !== mats.length) { tiny = tiny.clone(); mats.forEach((_, i) => tiny!.addGroup(0, 3, i)); }
      let p: THREE.Object3D;
      if (kind === 'i' || kind === 'ic') {
        const q = new THREE.InstancedMesh(tiny, m.material, 1); q.setMatrixAt(0, new THREE.Matrix4());
        if (kind === 'ic') q.setColorAt(0, new THREE.Color(1, 1, 1));
        p = q;
      } else if (kind === 'ls') p = new THREE.LineSegments(tiny, m.material);
      else if (kind === 'll') p = new THREE.LineLoop(tiny, m.material);
      else if (kind === 'l') p = new THREE.Line(tiny, m.material);
      else if (kind === 'p') p = new THREE.Points(tiny, m.material);
      else p = new THREE.Mesh(tiny, m.material);
      p.castShadow = m.castShadow; p.receiveShadow = m.receiveShadow; p.layers.mask = o.layers.mask; p.onBeforeRender = o.onBeforeRender; p.onAfterRender = o.onAfterRender;
      g.add(p);
    });
    return g;
  }

  private warmStep() {
    const r = this.renderer;
    if (this.warmBusy && this.warmReady) {
      const o = this.warmBusy; this.warmBusy = null; this.warmReady = false;
      this.scene.add(o); this.render(); this.scene.remove(o);
      this.ownFade.detach();
      this.warmed.push(o); this.warmNext = this.t + 0.1;
      return;
    }
    if (this.warmBusy || this.t < this.warmNext || !this.warmQ.length) return;
    const o = this.warmQ.shift()!();
    // every part shown (far and near forms, plumes, gear, all air-defence variants) and drawn wherever it is
    o.traverse((x) => { x.visible = true; x.frustumCulled = false; });
    o.position.copy(this.camera.position); o.updateMatrixWorld(true);
    this.warmBusy = o; this.warmReady = false;
    // without parallel compiling (asking three for it then only logs a warning) the programs are created now and
    // the driver finishes them while the next frame is prepared
    const par = r.extensions.has('KHR_parallel_shader_compile');
    const compile = () => (par ? r.compileAsync(o, this.camera, this.scene) : (r.compile(o, this.camera, this.scene), Promise.resolve()));
    const jobs = [compile()];
    // the forms for drawing into the water reflection
    const target = this.water.rt;
    if (target) { const prev = r.getRenderTarget(); r.setRenderTarget(target); jobs.push(compile()); r.setRenderTarget(prev); }
    void Promise.all(jobs).then(() => { if (this.warmBusy === o) this.warmReady = true; });
  }

  private render() {
    const r = this.renderer;
    r.toneMappingExposure = this.sky.env.exposure;
    // (the vehicle preview on the respawn screen draws with the daytime curve in between)
    r.toneMapping = this.sky.env.night ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
    r.setViewport(0, 0, innerWidth, innerHeight);
    // the reflection pass reuses the frame's shadow map, so it waits for the first one: on the opening frame every lit
    // draw in it failed (about 200 GL errors per battle: a shadow sampler with no shadow map bound yet)
    const shadowsReady = !this.sky.sun.castShadow || !r.shadowMap.enabled || !!this.sky.sun.shadow.map;
    if (settings.gfx.waterReflections === 'planar' && this.camera.position.y < 4000 && shadowsReady) this.water.renderMirror(r, this.scene, this.camera, (on) => this.mirrorDetail(on));
    // Exhibition pose exists only for this final draw. No dynamics or shared state.
    const show = this.flightShow;
    if (show) {
      const period = 1.25;
      let u = (this.t - show.start) / period;
      // Tap: one complete move. Hold: keep dancing at the seamless neutral
      // crossing. Releasing finishes the current move without snapping.
      if (u >= 1 && this.input.exhibitionHeld(show.kind)) {
        show.start += Math.floor(u) * period;
        u -= Math.floor(u);
      }
      const own = this.remotes.get(show.entity);
      if (show.entity !== this.myEnt || !this.alive || !this.local || this.local.onGround || !own?.alive || this.cameraMode === 1 || u >= 1) {
        this.flightShow = null;
      } else {
        const root = own.model.root, saved = this.flightShowRotation.copy(root.quaternion);
        root.rotateZ(2 * Math.PI * u * u * (3 - 2 * u));
        try { r.render(this.scene, this.camera); }
        finally { root.quaternion.copy(saved); root.updateMatrixWorld(true); }
        return;
      }
    }
    r.render(this.scene, this.camera);
  }

  /**
   * The water reflection is drawn at half size through moving ripples, so other vehicles go into it in their
   * distant form: fine detail off, simple far parts on, ships as their merged stand-in; terrain wholly under water
   * is left out. Every change is undone straight after the reflection pass. The player's own vehicle keeps its
   * detail (its reflection is right below).
   */
  private mirrorSaved: [THREE.Object3D, boolean][] = [];
  private mirrorDetail(on: boolean) {
    const S = this.mirrorSaved;
    this.terrain.mirrorPass(on);
    if (!on) { for (const [o, v] of S) o.visible = v; S.length = 0; return; }
    const set = (o: THREE.Object3D, v: boolean) => { if (o.visible !== v) { S.push([o, o.visible]); o.visible = v; } };
    for (const r of this.remotes.values()) {
      const m = r.model;
      if (!m.root.visible || (r.id === this.myEnt && this.alive)) continue;
      if (m.horizon && (m.horizon.proxy.visible || m.far?.on)) {
        set(m.horizon.proxy,true);set(m.horizon.detail,false);continue;
      }
      for (const o of m.lod) set(o, false);
      for (const o of m.lodFar) set(o, true);
      if (m.far && !m.far.on) {
        set(m.far.body, true);
        for (const t of m.far.turrets) {
          set(t.f, true);
          const mt = m.mounts[t.wi]?.[t.mi]; if (mt?.yaw) t.f.rotation.copy(mt.yaw.rotation); if (mt?.pitch && t.p) t.p.rotation.copy(mt.pitch.rotation);
        }
        for (const o of m.far.hide) set(o, false);
      }
    }
  }

  // ======================================================================= events
  private distTo(p: number[]) { return this.camera.position.distanceTo(new THREE.Vector3(p[0], p[1], p[2])); }

  private onEvent(ev: any) {
    const fx = this.fx;
    switch (ev.k) {
      case 'msg': this.hud.message(ev.c ? t('msg.' + ev.c, { n: ev.n, team: t(ev.tm === 0 ? 'g.blue' : 'g.red') }) : ev.m); break;
      case 'gone': break;
      case 'gnr': { // an aircraft's gunner (duelGunners.ts)
        const [x, y, z] = ev.p, [vx, vy, vz] = ev.v, sh = SHELL_SPECS.get(ev.sh), r = this.remotes.get(ev.s), d = this.distTo(ev.p), v = Math.hypot(vx, vy, vz) || 1;
        if (r) r.lastFire = this.t;
        if (d < 6000) fx.tracer(x, y, z, vx, vy, vz, (sh?.drag ?? .001) * DRAG_SCALE, 1.6, sh?.tracer ?? 0xffd080, 0.2);
        if (d < 1500) fx.muzzle(x, y, z, vx / v, vy / v, vz / v, 0.3, false);
        audio.gun('gnr' + ev.s, sh ? calibre(sh) : 7.7, ev.p, 14);
        break;
      }
      case 'shot': {
        const [x, y, z] = ev.p, [vx, vy, vz] = ev.v;
        const sh = SHELL_SPECS.get(ev.sh);
        const sp = Math.hypot(vx, vy, vz) || 1;
        const d = this.distTo(ev.p);
        const r = this.remotes.get(ev.s);
        if (r) { r.lastFire = this.t; if (d < 4000) this.kick(r, ev.p, sh ? Math.min(1.6, 0.25 + sh.dmg / 2000) : 0.25, ev.g); }
        const big = sh ? Math.min(2, sh.dmg / 900) : 0.3;
        const naval = r ? isNaval(r.def.cls) : false;
        if (naval && sh) {
          // naval guns: per-barrel flash and cordite cloud, then a restrained streak flown with the server's integrator
          const cal = navalCal(sh);
          fx.shell(x, y, z, vx, vy, vz, sh.drag * DRAG_SCALE, cal);
          if (d < 14000) { if (cal >= 120) fx.navalMuzzle(x, y, z, vx / sp, vy / sp, vz / sp, cal); else fx.muzzle(x, y, z, vx / sp, vy / sp, vz / sp, 1.5 + cal / 60, false); }
        } else {
          fx.tracer(x, y, z, vx, vy, vz, (sh?.drag ?? 0.0002) * DRAG_SCALE, naval ? 40 : 7, sh?.tracer ?? 0xffc080, naval ? 0.9 + big : 0.35, naval);
          if (r?.def.cls === 'tank') {
            if (d < 4400) fx.tankFlash(x, y, z, vx / sp, vy / sp, vz / sp, d < 620, ev.s === this.myEnt);
          } else if (d < 9000) fx.muzzle(x, y, z, vx / sp, vy / sp, vz / sp, naval ? 2 + big * 3 : 1.5, !naval);
        }
        // several barrels fire in the same tick: one report per mount is enough for the mixer
        if (!(naval && ev.g !== undefined && ev.g % 10 > 0)) audio.cannon(ev.s === this.myEnt ? Math.min(d, 30) : ev.p, naval ? 1 + big : 0.3);
        if (ev.s === this.myEnt) this.shake = Math.max(this.shake, naval ? 0.6 : 0.35);
        break;
      }
      case 'imp': {
        const [x, y, z] = ev.p;
        // Local-only scenery. This is a visual cue, with no data returned
        // to the match event or to any vehicle.
        const nsh = ev.sh ? SHELL_SPECS.get(ev.sh) : undefined;
        if(ev.w==='building'){const bl=blastOf(ev.s,nsh?navalCal(nsh):0);this.env.district.blocks.cue(x,y,z,bl.energy,bl.radius);}
        else if(ev.w==='ground')this.env.district.traffic.clearSpace(x,z,18);
        if (nsh) {
          // heavy naval shell: the streak ends here, with a water column, dirt fountain or masonry burst sized by calibre
          fx.endShell(x, y, z);
          const cal = navalCal(nsh);
          if (ev.w === 'water') fx.shellSplash(x, z, cal, nsh.type === 'HE'); else fx.shellGround(x, y, z, cal, ev.w === 'building');
        } else fx.impact(x, y, z, ev.s, ev.w);
        const d = this.distTo(ev.p);
        if (ev.w === 'water') { if (ev.s >= 1) fx.waterPlume(x, z, ev.s); audio.splash(ev.p, ev.s); }
        else { audio.impact(ev.p, false); if (ev.s >= 1) { audio.explosion(ev.p, ev.s * 0.5); if (ev.w === 'ground') fx.scorch(x, z, 2 + ev.s * 2); } }
        break;
      }
      case 'hit': {
        const [x, y, z] = ev.p;
        const hsh = ev.su && ev.sh ? SHELL_SPECS.get(ev.sh) : undefined;
        if (ev.su && hsh) {
          // a shell on a ship: the effect follows the damage model's verdict and the surface that was struck
          const v = fx.endShell(x, y, z), cal = navalCal(hsh);
          fx.shipHit(x, y, z, ev.r, ev.su, cal, hsh.type === 'HE');
          if (ev.r === 'ricochet' && v) {
            // skip off the plate: mirror the incoming direction about the struck face and lose most of the speed
            const tgt = this.remotes.get(ev.tgt), n = new THREE.Vector3(ev.su === 'deck' ? 0 : Math.sign(ev.l?.[0] ?? 1), ev.su === 'deck' ? 1 : 0, 0);
            if (tgt) n.applyQuaternion(tgt.q);
            const vin = new THREE.Vector3(v[0], v[1], v[2]), vout = vin.sub(n.multiplyScalar(2 * vin.dot(n))).multiplyScalar(0.45);
            fx.tracer(x, y, z, vout.x, vout.y, vout.z, hsh.drag * DRAG_SCALE, 4, 0xffd8a8, 0.2, true);
          }
          if ((ev.r === 'pen' || hsh.type === 'HE' || ev.r === 'nopen') && ev.su !== 'super') this.shipDecal(ev.tgt, ev.l, ev.su, cal, ev.r === 'pen');
        } else fx.impact(x, y, z, ev.s ?? 0, 'metal');
        if (ev.r === 'pen' || ev.s) audio.explosion(ev.p, 0.3); else audio.impact(ev.p, true);
        if (ev.by === this.myEnt && this.myEnt >= 0) {
          this.hud.hitMarker(ev.r);
          audio.hit();
          if (!ev.blast) {
            const mods = (ev.m ?? []).map(modText).join(t('g.sep'));
            this.hud.note(`${tOr('hit.' + ev.r, t('hit.hit'))}${mods ? ' · ' + esc(mods) : ''}${ev.d ? ' · ' + t('hit.dmg', { d: ev.d }) : ''}`, ev.r === 'pen' ? 'good' : ev.r === 'ricochet' || ev.r === 'nopen' ? 'warn' : 'info');
          }
        }
        if (ev.tgt === this.myEnt && this.myEnt >= 0 && this.alive) {
          this.shake = Math.max(this.shake, ev.r === 'pen' ? 0.8 : 0.3);
          const mods = (ev.m ?? []).map(modText);
          if (mods.length) this.hud.note(t('n.damaged', { m: esc(mods.join(t('g.sep'))) }), 'bad');
          audio.impact(0, true);
        }
        break;
      }
      case 'nuke': {
        const [x, y, z] = ev.p, R = ev.r ?? 1200;
        this.nukes.add(x, y, z, R, Math.max(0, this.world.heightAt(x, z)));
        fx.explosion(x, y, z, 6, { air: true, big: true });
        if (ev.mid !== undefined) { const mv = this.missiles.get(ev.mid); if (mv) { this.scene.remove(mv.mesh); this.missiles.delete(ev.mid); } }
        const d = this.distTo(ev.p);
        // the flash arrives at once; the sound and the shock wave arrive at the speed of sound
        nukeFlash(Math.max(0.25, 1 - d / 15000));
        setTimeout(() => { audio.explosion(ev.p, 9); audio.explosion(ev.p, 6); this.shake = Math.max(this.shake, Math.max(0.3, 2.5 * (1 - d / 12000))); }, Math.min(8000, (d / 340) * 1000));
        this.hud.note(t('n.nuke'), 'warn');
        break;
      }
      case 'boom': {
        const [x, y, z] = ev.p;
        const size = ev.s ?? 1;
        // a missile or bomb that came down in a town lot: same local destruction cue as a shell (vehicle wrecks excluded)
        if (!ev.air && !ev.w && !ev.dead && !ev.torp) { const bl = blastOf(size >= 2 ? 3 : 2, 0); this.env.district.blocks.cue(x, y, z, bl.energy, bl.radius); }
        fx.explosion(x, y, z, size, { air: !!ev.air, water: !!ev.w, big: size >= 2 });
        if (!ev.air && !ev.w && size >= 1) fx.scorch(x, z, 3 + size * 3);
        const d = this.distTo(ev.p);
        audio.explosion(ev.p, size);
        if (d < 200) this.shake = Math.max(this.shake, (1 - d / 200) * 1.2);
        if (ev.mid !== undefined) { const mv = this.missiles.get(ev.mid); if (mv) { this.scene.remove(mv.mesh); this.mfx.removeMissile(mv); this.missiles.delete(ev.mid); } }
        break;
      }
      case 'msl': {
        const r = this.remotes.get(ev.s);
        if(r?.model.bayDoors?.length||r?.model.parts)r.model.bayHold=1.25;
        if (r) {
          r.lastFire = this.t;
          const d = this.camera.position.distanceTo(r.pos);
          const torp = ev.g === 'torp';
          if (torp) { audio.torpedo(ev.p ?? r.pos); if (ev.p) fx.waterPlume(ev.p[0], ev.p[1], 0.4); }
          else { const sp = MISSILE_SPECS.get(ev.sp); audio.launch(r.pos, ev.ad ? 'ad' : sp?.guidance === 'ashm' ? (r.def.weapons.some((w) => w.kind === 'missile' && (w as any).vls && (w as any).missile.id === ev.sp) ? 'vls' : 'ashm') : sp?.guidance === 'sam' ? 'vls' : sp?.guidance === 'saclos' || sp?.guidance === 'lockon' ? 'atgm' : 'aam', ev.s === this.myEnt && !ev.ad); if(!isAir(r.def.cls))fx.smokePuff(r.pos.x, r.pos.y + 2, r.pos.z, 2.5, 0.85, 2.5, 1); }
          if (ev.s === this.myEnt && !ev.ad) { const sp = MISSILE_SPECS.get(ev.sp); this.hud.note(t(torp ? 'n.torpAway' : 'n.mslAway', { w: td(sp?.name ?? '') }), 'good'); }
        }
        break;
      }
      case 'flare': {
        const r = this.remotes.get(ev.e);
        if (ev.e===this.myEnt) {
          const s=this.local;
          if(s&&this.kindKey==='air'&&this.alive){
            fx.flare(s.x,s.y-1,s.z,s.vx,s.vy,s.vz);
            const state=rules(this.transport)?.display;
            this.hud.note(state?dodgeText(state):t('tc.flare'),'good');
          }
        } else if (r) fx.flare(r.pos.x, r.pos.y - 1, r.pos.z, r.vel.x, r.vel.y, r.vel.z);
        break;
      }
      case 'smoke': fx.smokeScreen(ev.p[0], ev.p[1], ev.p[2], ev.r, ev.d); break;
      case 'kill': {
        // offline airframes fly on a shared slot: name the one that was really flown
        const kv = ev.kl ? lookName(ev.kl) : td(ev.kv ?? ''), vv = ev.vl ? lookName(ev.vl) : td(ev.vv ?? '');
        const killer = ev.kn ? `${esc(ev.kn)} <i>${esc(kv)}</i>` : '';
        const ck = ev.c === 'crash' ? 'crash' : ev.c === 'flooding' ? 'sank' : ev.c === 'out of bounds' ? 'oob' : ev.c === 'self' ? 'self' : '';
        const cause = ck ? t('kc.' + ck) : '';
        const text = killer && ev.ke !== ev.ve && ev.c !== 'crash' ? `${killer} <b>✕</b> ${esc(ev.vn)} <i>${esc(vv)}</i>` : `${esc(ev.vn)} <i>${esc(vv)}</i> ${cause || t('kc.destroyed')}`;
        const mine = ev.kp === this.pid || ev.vp === this.pid;
        this.hud.kill(text, mine, ev.kt >= 0 ? ev.kt : 1 - ev.vt);
        if (ev.kp === this.pid && ev.vp !== this.pid) { audio.kill(); this.hud.hitMarker('kill'); this.hud.centerMsg(`<b>${esc(t('k.destroyed'))}</b> ${esc(ev.vn)} · ${esc(vv)}`, 2.5); }
        if (ev.vp === this.pid) this.hud.centerMsg(ev.kn && ev.kp !== this.pid ? t('k.by', { n: `<b>${esc(ev.kn)}</b>`, v: esc(kv) }) : t('ky.' + (ck || 'destroyed')), 4);
        break;
      }
      case 'cap': {
        const c = this.caps.find((x) => x.id === ev.id);
        if (ev.team === -1) this.hud.message(t('cap.neutral', { p: ev.id }));
        else { this.hud.message(t(ev.team === this.team ? 'cap.ours' : 'cap.theirs', { p: ev.id }) + (c ? ' · ' + td(c.name) : '')); if (ev.team === this.team) audio.kill(); }
        break;
      }
      case 'rep': if (ev.e === this.myEnt) this.hud.note(t('n.repaired'), 'good'); break;
      case 'svc': if (ev.e === this.myEnt) this.hud.note(t('n.rearmed'), 'good'); break;
      case 'lrep': if (ev.e === this.myEnt) {
        // landing repair: start / grade raised / done / cancelled / minor (no wait)
        if (ev.a === 'start' || ev.a === 'upgrade') this.hud.note(t('lr.start', { g: t('lr.g.' + ev.g), s: ev.g === 'major' ? 10 : 5 }), 'info');
        else if (ev.a === 'done') { this.hud.note(t('lr.done'), 'good'); audio.kill(); }
        else if (ev.a === 'minor') this.hud.note(t('lr.minor'), 'good');
        else if (ev.a === 'cancel') this.hud.note(t('lr.cancel'), 'warn');
        else if (ev.a === 'noField') this.hud.note(t('lr.noField'), 'warn');
      } break;
      case 'eng': if (ev.e === this.myEnt) {
        // own engines (shared/engineOut.ts)
        if (ev.a === 'surge') { this.hud.note(t('eng.n.surge'), 'warn'); audio.warn(); }
        else if (ev.a === 'stop') { this.hud.note(t(ev.why === 'surge' ? 'eng.n.choked' : ev.why === 'dead' ? 'eng.n.broke' : 'eng.n.hit'), 'bad'); audio.engineStop(); }
        else if (ev.a === 'start') { this.hud.note(t('eng.n.start'), 'info'); audio.engineStart(); }
        else if (ev.a === 'run') this.hud.note(t('eng.n.run'), 'good');
        else if (ev.a === 'fail') { this.hud.note(t('eng.n.fail.' + ev.why), 'warn'); audio.denied(); }
        else if (ev.a === 'no') { this.hud.note(t('eng.why.' + ev.why, { v: Math.round((this.engines?.startSpeed ?? 0) * 0.72) * 5 }), 'warn'); audio.denied(); }
      } break;
      case 'nolock': if (ev.e === this.myEnt) { this.hud.note(t(this.byRadar(this.lockSpec()) ? 'rdr.needLock' : 'n.nolock'), 'warn'); audio.warn(); } break;
      case 'afhit': {
        const mine = ev.team === this.team;
        this.hud.note(t(mine ? 'sk.ourHit' : 'sk.theirHit', { n: ev.n, max: isAirFront(this.opts.front) ? FRONT_AIRFIELD_HITS : AIRFIELD_HITS }), mine ? 'warn' : 'good');
        if (!ev.nuke && ev.p) { fx.explosion(ev.p[0], Math.max(0, this.world.heightAt(ev.p[0], ev.p[2])) + 2, ev.p[2], 3, { big: true }); fx.scorch(ev.p[0], ev.p[2], 30); }
        break;
      }
      case 'raid': if (ev.team === this.team) { this.hud.note(t('sk.raidUs'), 'warn'); audio.warn(); } else this.hud.note(t('sk.raidThem'), 'good'); break;
      case 'nukeAway': if (ev.team === this.team) this.hud.note(t(ev.e === this.myEnt ? 'sk.away' : 'sk.allyAway'), 'good'); else { this.hud.note(t('sk.enemyAway'), 'warn'); audio.warn(); } break;
      case 'nukeLost': this.hud.note(t(ev.team === this.team ? 'sk.lostOurs' : 'sk.lostTheirs', { n: ev.lost }), ev.team === this.team ? 'warn' : 'good'); break;
      case 'blk': if (ev.e === this.myEnt) {
        // the server explains why the weapon did not fire
        this.blk.set(ev.w, [this.t, ev.r]);
        this.hud.note(t('blk.' + ev.r, { w: this.weaponLabel(ev.w) }), 'warn');
        audio.denied();
      } break;
      case 'overheat': if (ev.e === this.myEnt) this.hud.note(t('n.overheat'), 'bad'); break;
      case 'soft': {
        // smoke at the target rolled against a strike missile (shared/softKill.ts): the decoy lights up beside the ship
        if (ev.ok && ev.p) fx.flare(ev.p[0], ev.p[1] + 45, ev.p[2], 0, 12, 0);
        if (ev.by === this.myEnt) this.hud.note(t(ev.ok ? 'n.softYes' : 'n.softNo'), ev.ok ? 'good' : 'warn');
        else if (ev.ok && ev.s === this.myEnt) this.hud.note(t('n.softLost', { w: td(this.missiles.get(ev.mid)?.spec?.name ?? '') }), 'warn');
        break;
      }
      case 'laserkill': case 'ciwskill': {
        const mv = this.missiles.get(ev.mid);
        if (mv) { fx.explosion(mv.pos.x, mv.pos.y, mv.pos.z, 0.5, { air: true }); audio.explosion(mv.pos, 0.4); if (ev.by === this.myEnt) this.hud.note(t('n.intercepted'), 'good'); }
        break;
      }
    }
  }

  // ======================================================================= helpers for HUD
  get myEntRemote() { return this.remotes.get(this.myEnt); }
  primaryReload(): number {
    const w = this.weapons[0];
    const cd = this.me?.cd?.[0] ?? 0;
    if (!w || cd <= 0) return 1;
    const full = w.kind === 'cannon' ? w.reload : w.kind === 'battery' ? w.reload : 1;
    return clamp(1 - cd / full, 0, 1);
  }
  /** Effective range of the selected weapon (ships), used for the in-range indicator. */
  selectedRange(): number {
    const w = this.weapons[this.ws];
    if (!w) return 0;
    if (w.kind === 'battery') return shellMaxRange(w.shells[this.shellIdx] ?? w.shells[0]) * 0.98;
    if (w.kind === 'missile' || w.kind === 'bomb') return w.missile.range;
    if (w.kind === 'torpedo') return w.spec.range;
    if (w.kind === 'ad') return AD_SYSTEMS[w.sys].range;
    return 0;
  }
  /** Distance used for the range check: the locked target if the weapon locks, otherwise the aim point. */
  selectedTargetDist(): number {
    const s = this.local; if (!s) return -1;
    const r = this.lockTarget >= 0 ? this.remotes.get(this.lockTarget) : undefined;
    const w = this.weapons[this.ws];
    if (r && r.alive && w && w.kind !== 'battery') return Math.hypot(r.pos.x - s.x, r.pos.y - s.y, r.pos.z - s.z);
    return this.aimDist;
  }
  currentShellName(): string {
    const w = this.weapons.find((x) => x.kind === 'cannon' || x.kind === 'battery') as any;
    return w ? td(w.shells[this.shellIdx]?.name ?? '') : '';
  }
  telegraphLabel() { return t(TELEGRAPH_LABEL[this.telegraph]); }
  /** Index of the highlighted touch speed preset, or -1. */
  speedPresetIndex(): number {
    if (!this.alive || !this.local) return -1;
    if (this.kindKey === 'ship') return SHIP_PRESET.indexOf(this.telegraph);
    if (this.kindKey === 'ground') return this.groundPreset === null ? -1 : GROUND_PRESET.indexOf(this.groundPreset);
    if (this.abLatch && this.throttle > 0.9) return 3;
    return this.throttle < 0.03 ? 0 : Math.abs(this.throttle - 0.5) < 0.03 ? 1 : this.throttle > 0.97 ? 2 : -1;
  }

  // ======================================================================= tutorial
  private updateTutorial(dt: number) {
    const tu = this.tutorial!;
    if (!this.alive || !this.local) return;
    tu.t += dt;
    const touch = this.input.touchActive;
    const T = (k: string) => t(touch ? k + '.t' : k);
    const steps: Record<string, [string, () => boolean][]> = {
      ground: [
        [T('tut.g1'), () => Math.abs(this.local!.speed) > 4],
        [T('tut.g2'), () => tu.t > 6],
        [T('tut.g3'), () => this.zoomed],
        [T('tut.g4'), () => (this.me?.cd?.[0] ?? 0) > 0],
        [T('tut.g5'), () => this.shellIdx !== 0],
        [T('tut.g6'), () => tu.t > 10],
      ],
      air: [
        [T('tut.a1'), () => this.local!.thr > 0.9],
        [T('tut.a2'), () => tu.t > 8],
        [T('tut.a3'), () => !this.local!.gear],
        [T('tut.a4'), () => tu.t > 10],
        [T('tut.a5'), () => tu.t > 12],
        [T('tut.a6'), () => tu.t > 10],
      ],
      ship: [
        [T('tut.s1'), () => this.telegraph >= 3],
        [T('tut.s2'), () => tu.t > 8],
        [T('tut.s3'), () => this.zoomed],
        [T('tut.s4'), () => this.ws !== 0 || tu.t > 14],
        [T('tut.s5'), () => tu.t > 12],
        [T('tut.s6'), () => tu.t > 10],
      ],
    };
    const list = steps[this.kindKey];
    if (tu.step >= list.length) return;
    const [text, done] = list[tu.step];
    this.hud.centerMsg(`<div class="tut">${text}</div>`, 0.3);
    if (done()) { tu.step++; tu.t = 0; audio.click(); }
  }
}

export function toggleFullscreen() {
  const d = document as any;
  if (!document.fullscreenElement && !d.webkitFullscreenElement) {
    const el = document.documentElement as any;
    (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.())?.then?.(() => (screen.orientation as any)?.lock?.('landscape').catch(() => {}))?.catch?.(() => {});
  } else (document.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
}

/** Full-screen white flash of a nuclear burst, fading over about two seconds. */
function nukeFlash(k: number) {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;inset:0;background:#fff;opacity:${k.toFixed(2)};pointer-events:none;z-index:50;transition:opacity 2.2s ease-out`;
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '0'; }));
  setTimeout(() => el.remove(), 2600);
}
