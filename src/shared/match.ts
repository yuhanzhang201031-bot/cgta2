import { KURSK, frontAllows } from './kursk';
import { keepGroundNear } from './big/keepNear';
import { FRONT_AIRFIELD_HITS, isAirFront, isRaider } from './airfront';
import type { EncounterOpening } from './encounterOpening';
import { DUEL_AIR, muzzleOf, type Theatre } from './duelair';
import { duelAllows, duelBotLoad, duelFollow } from './duelMatch';
import { runGunners } from './duelGunners';
import { stopAtSea } from './physics';
import { isWorkboat, offlineHull } from './fleet';
// Authoritative match simulation. Runs inside the Node server for online rooms and inside the
// browser for offline practice, using exactly the same code.
import { Vector3 } from 'three';
import { updateBot, pickBotVehicle } from './ai';
import { PhysicsFlight } from './flight/v165';
import { blastFactor, resolveImpact, segHitEnt, segPointDist2 } from './combat';
import { Ent, Missile, Projectile } from './entity';
import { MAP_BY_ID } from './maps';
import { RNG, clamp, wrapAngle } from './noise';
import { muzzlePos, barrelMuzzle, Body, DRAG_SCALE, gearHeight, SIM_DT, hullCapsule, refitGround, separateVehicle, settleGround, aimMounts, forwardOf, gunDir, mountCanFire, newInput, shellMaxRange, shellStep, shellSubsteps, solveShellPitch, stepVehicle, turretWorld, upOf } from './physics';
const _sh = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
import { F, MODE_CLASSES, PlayerInfo, RoomOpts, SpawnAt } from './protocol';
import { onOwnAirfield } from './landRepair';
import { softKill } from './softKill';
import { AD_SYSTEMS, AdSlot, adCode, sanitizeAd } from './naval';
import { sanitizeSkin, skinIndex, skinsFor } from './skins';
import { onAirfieldBox } from './bombfall';
import { lookDef } from './lookFlight';
import { AIRFIELD_HITS, ART_BASE, LOOK_BASE, NUKE_LOSS_KEEP, armedDef, hasNuke, lookLoadout, mixedLoadout, nukeLeadNeeded, sanitizeLoadout, strikeItems } from './armory';
import { ALL_VEHICLES, DRONE, LASER_SITE, MissileSpec, ShellSpec, Slot, VEHICLES, VehicleDef, isAir, isGround, isNaval, penAids } from './vehicles';
import type { MountRT, WeaponRT } from './entity';
import { MatchRadar } from './radar/matchRadar';
import { AIR_SENSORS } from './radar/specs';
import { pressStart, stepEngines } from './engineOut';
import { AIR_ZONE_CEILING, World, buildWorld, zoneRadius } from './world';

export const TICK_HZ = 40;
export const SNAP_EVERY = 2; // 20 Hz snapshots
export const RIPPLE = 0.28; // seconds between rounds of a missile salvo
const CIWS_SETTLE = 0.7; // seconds for a gun mount's fire control to settle on a new target
const SAM_CHANNELS = 3; // interceptors one missile-defence mount can guide at the same time
// Keep original site IDs. Offline-only choices come after the two reserved IDs.
const catalogIDs = ALL_VEHICLES.map(v => v.id);
export const VID_LIST: string[] = [...catalogIDs.filter(id=>!offlineHull(id)), 'drone', 'laser_site', ...catalogIDs.filter(offlineHull), ...KURSK.map(v => v.id), ...DUEL_AIR.map(v => v.id)];
export const VID_INDEX: Record<string, number> = Object.fromEntries(VID_LIST.map((v, i) => [v, i]));
export { DRAG_SCALE };

const BOT_NAMES = ['Viper', 'Hammer', 'Raven', 'Kodiak', 'Talon', 'Ghost', 'Mako', 'Saber', 'Bishop', 'Orca', 'Lynx', 'Spectre', 'Cobra', 'Falcon', 'Badger', 'Nomad', 'Atlas', 'Jackal', 'Wraith', 'Puma', 'Odin', 'Kestrel', 'Bastion', 'Rook', 'Tempest', 'Hydra', 'Warden', 'Fang', 'Ember', 'Granite', 'Harrier', 'Zephyr'];
const SKILL: Record<string, number> = { easy: 0.25, normal: 0.5, hard: 0.75, ace: 0.95 };
const KILL_VALUE: Record<string, number> = { jet: 6, tank: 5, atgm: 4, laser: 4, frigate: 8, destroyer: 10, cruiser: 13, battleship: 15 };

interface Threat { kind: 'msl' | 'ent'; id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; score: number; m?: Missile; e?: Ent; taken: number }

export interface MatchPlayer {
  id: number; name: string; team: number; bot: boolean; connected: boolean; ent: Ent | null;
  kills: number; deaths: number; assists: number; caps: number; score: number; ping: number;
  respawnAt: number; vid: string; loadout: number; ad: string[]; skill: number; disconnectedAt: number;
  trig: number; ws: number; lastSeq: number;
}

export type Outbox = (pid: number, msg: any) => void;

export interface CapState { id: string; owner: number; prog: number; x: number; z: number; r: number; kind: 'land' | 'sea'; name: string; contested: boolean }
interface Smoke { x: number; y: number; z: number; r: number; until: number }

export class Match {
  w: World;
  t = 0;
  tick = 0;
  ents = new Map<number, Ent>();
  proj: Projectile[] = [];
  miss: Missile[] = [];
  players = new Map<number, MatchPlayer>();
  readonly localFleet = new Map<number, string>(); // assigned only by LocalTransport
  caps: CapState[] = [];
  tickets = [0, 0];
  maxTickets = 0;
  ev: any[] = [];
  state: 'playing' | 'ended' = 'playing';
  endAt = 0;
  rng: RNG;
  smokes: Smoke[] = [];
  nextId = 1;
  nextBotId = -1;
  droneTimer = [20, 30];
  bleedTimer = 0;
  playersDirty = true;
  playersTimer = 0;
  result: any = null;
  allowed: string[];
  /** Optional in-process accessibility setting. Never serialized or installed by a server. */
  localOpening?: EncounterOpening;
  /** Airborne radar (src/shared/radar). Null: the plain lock rules. Turned on per room by room.ts, see radar/switch.ts. */
  radar: MatchRadar | null = null;
  /** Engines can stop in flight and be restarted (engineOut.ts). Turned on per room by room.ts. */
  engines = false;
  /** 地图配合（mapFit.ts）：电脑走隧道和桥、起降、飞机撞楼的修改。离线房间开，联机关 */
  mapFit = false;
  /** Set by a local (in-page) game only: the offline-only airframes may then carry their own armory loadouts. */
  localAirframes = false;
  /** Local air battle (duelMatch.ts): the set of aircraft in use and the side team 0 flies for. */
  theatre: Theatre = 'modern'; homeSide: 0 | 1 = 0;
  /** Airfield strike (local air matches): bombing runs each team's airfield has taken, and the time of the last one. */
  afHits = [0, 0];
  private afLast = [-99, -99];
  /** Team whose airfield is out of action (-1: none yet). */
  private afDown = -1;
  /** Earliest time each team sends its next AI airfield-strike aircraft. */
  strikeNext = [90, 90];
  /** Bombing runs that put an airfield out of action in this battle. */
  get airfieldNeed() { return isAirFront(this.opts.front) ? FRONT_AIRFIELD_HITS : AIRFIELD_HITS; }
  get strikeOn() { return this.localAirframes && this.opts.mode === 'air'; }
  /** Can this team fly a nuclear strike now (a large lead in victory points)? */
  nukeAllowed(team: number) { return this.tickets[team] - this.tickets[1 - team] >= nukeLeadNeeded(this.maxTickets); }

  constructor(public opts: RoomOpts, public out: Outbox, world?: World) {
    this.w = world ?? buildWorld(MAP_BY_ID[opts.map], false);
    // a fixed seed can be set for repeatable benchmarks (dev tools only); matches are seeded from the clock
    const fixed = (globalThis as { __matchSeed?: number }).__matchSeed;
    this.rng = new RNG(typeof fixed === 'number' ? fixed : (Date.now() & 0xffffff) ^ 0x5bd1e995);
    this.allowed = MODE_CLASSES[opts.mode];
    this.reset();
  }

  rnd = () => this.rng.next();

  reset() {
    this.localOpening?.reset();
    this.t = 0; this.tick = 0; this.state = 'playing'; this.result = null;
    this.afHits = [0, 0]; this.afLast = [-99, -99]; this.afDown = -1; this.strikeNext = [90, 90];
    for (const e of this.ents.values()) this.ev.push({ k: 'gone', e: e.id });
    this.ents.clear(); this.proj = []; this.miss = []; this.smokes = [];
    const middle = this.opts.front === 'kursk' ? this.frontZone() : undefined;
    this.caps = this.w.captures.filter((c) => (!middle || (c.kind === 'land' && Math.hypot(c.x - middle.x, c.z - middle.z) < 1500)) && this.opts.objective === 'capture' && (c.kind === 'land' ? this.allowed.some((a) => isGround(a as any)) || this.opts.mode === 'air' : this.allowed.some((a) => isNaval(a as any)))).map((c) => ({ id: c.id, owner: -1, prog: 0, x: c.x, z: c.z, r: c.r, kind: c.kind, name: c.name, contested: false }));
    if (this.opts.mode === 'air' && this.opts.objective === 'capture') {
      // air capture: the zones are captured by flying low through them
      this.caps.forEach((c) => (c.r = zoneRadius(c.r, true)));
    }
    const ts = this.opts.teamSize;
    this.maxTickets = this.opts.objective === 'capture' ? 500 + ts * 60 : 60 + ts * 22;
    this.tickets = [this.maxTickets, this.maxTickets];
    for (const p of this.players.values()) { p.ent = null; p.kills = p.deaths = p.assists = p.caps = p.score = 0; p.respawnAt = p.bot ? this.rng.range(1, 5) : 0; }
    // fixed laser installations
    if (this.opts.mode !== 'naval' && !this.opts.front && this.theatre === 'modern') for (const ls of this.w.laserSites) {
      const e = this.addEnt(LASER_SITE, 'site', ls.team, -1, ls.x, this.w.heightAt(ls.x, ls.z), ls.z, 0);
      e.brain = { kind: 'site' };
    }
    this.playersDirty = true;
  }

  // -------------------------------------------------------------------------------- players
  addPlayer(id: number, name: string, bot = false): MatchPlayer {
    const humans = [0, 0], total = [0, 0];
    for (const p of this.players.values()) { total[p.team]++; if (!p.bot) humans[p.team]++; }
    const team = humans[0] !== humans[1] ? (humans[0] < humans[1] ? 0 : 1) : total[0] <= total[1] ? 0 : 1;
    const p: MatchPlayer = { id, name, team, bot, connected: true, ent: null, kills: 0, deaths: 0, assists: 0, caps: 0, score: 0, ping: 0, respawnAt: 0, vid: '', loadout: 0, ad: [], skill: SKILL[this.opts.difficulty] ?? 0.5, disconnectedAt: 0, trig: 0, ws: 1, lastSeq: 0 };
    this.players.set(id, p);
    if (!bot) { this.event({ k: 'msg', c: 'join', n: name, tm: team, m: `${name} joined ${team === 0 ? 'Blue' : 'Red'} team` }); this.balanceBots(); }
    this.playersDirty = true;
    return p;
  }

  removePlayer(id: number) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.ent) this.despawn(p.ent);
    this.players.delete(id);
    if (!p.bot) { this.event({ k: 'msg', c: 'left', n: p.name, m: `${p.name} left` }); this.balanceBots(); }
    this.playersDirty = true;
  }

  setConnected(id: number, c: boolean) {
    const p = this.players.get(id); if (!p) return;
    p.connected = c; p.disconnectedAt = c ? 0 : this.t; p.trig = 0;
    if (p.ent) p.ent.inp = newInput();
    this.event({ k: 'msg', c: c ? 'recon' : 'lost', n: p.name, m: c ? `${p.name} reconnected` : `${p.name} lost connection` });
    this.playersDirty = true;
  }

  balanceBots() {
    if (!this.opts.bots) { for (const p of [...this.players.values()]) if (p.bot) this.removePlayer(p.id); return; }
    for (let team = 0; team < 2; team++) {
      const list = [...this.players.values()].filter((p) => p.team === team);
      const humans = list.filter((p) => !p.bot).length;
      const bots = list.filter((p) => p.bot);
      const want = Math.max(0, this.opts.teamSize - humans);
      for (let i = bots.length; i < want; i++) {
        const used = new Set([...this.players.values()].map((p) => p.name));
        const nm = BOT_NAMES.find((n) => !used.has('[AI] ' + n)) ?? 'Bot' + i;
        const bp = this.addPlayer(this.nextBotId--, '[AI] ' + nm, true);
        bp.team = team;
        bp.respawnAt = this.t + this.rng.range(0.5, 4);
      }
      for (let i = want; i < bots.length; i++) this.removePlayer(bots[i].id);
    }
  }

  playerInfo(): PlayerInfo[] {
    return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, kills: p.kills, deaths: p.deaths, assists: p.assists, caps: p.caps, score: p.score, ping: p.ping, ent: p.ent?.alive ? p.ent.id : -1, vid: p.vid, connected: p.connected }));
  }

  /** Optional arcade rules are installed only by a local client, never the network server. */
  localArcadeEvent?: (e:any)=>void;
  /** Optional, injected by a local game only. Never serialized. */
  localArcade?: {press(e:Ent,a:string):boolean;grace(e:Ent):number;passive(e:Ent,i:number):boolean};
  event(e: any) { this.localArcadeEvent?.(e); this.ev.push(e); }

  // -------------------------------------------------------------------------------- entities
  addEnt(def: VehicleDef, kind: Ent['kind'], team: number, owner: number, x: number, y: number, z: number, heading: number, loadout = 0, ad: string[] = []): Ent {
    const e = new Ent(this.nextId++, def, kind, team, owner, x, y, z, heading, loadout, ad);
    e.spawnTime = this.t;
    this.ents.set(e.id, e);
    this.event({ k: 'spawn', e: e.id, o: owner, vi: VID_INDEX[def.id], team, lo: loadout, ad: ad.length ? adCode(ad) : undefined });
    return e;
  }

  despawn(e: Ent) {
    this.ents.delete(e.id);
    this.event({ k: 'gone', e: e.id });
    const p = this.players.get(e.owner);
    if (p && p.ent === e) p.ent = null;
  }

  canSpawn(p: MatchPlayer) { return !p.ent && this.t >= p.respawnAt && this.state === 'playing'; }

  spawnPlayer(p: MatchPlayer, vid: string, loadout: number, at: SpawnAt, rawAd?: unknown, rawSkin?: unknown, rawCustom?: unknown, rawLook?: unknown): Ent | null {
    const def = VEHICLES[vid];
    if (!def || (isWorkboat(vid) && (!this.localArcade || p.bot)) || !this.allowed.includes(def.cls) || !frontAllows(this.opts, vid, p.team) || !duelAllows(this, vid) || !this.canSpawn(p)) return null;
    if (!Number.isInteger(loadout) || loadout < 0 || loadout >= Math.max(1, def.loadouts?.length ?? 1)) loadout = 0;
    // ship air-defence loadouts are validated here: unknown systems, wrong slot sizes and power overloads fall back
    const ad = isNaval(def.cls) ? sanitizeAd(def, rawAd) : [];
    const sp = this.w.spawns[p.team];
    let x = 0, y = 0, z = 0, heading = 0, air = false;
    if (isAir(def.cls)) {
      const af = this.w.airfields[sp.airfield];
      if (at === 'airfield' && af) {
        const busy = [...this.ents.values()].filter((e) => e.alive && isAir(e.def.cls) && e.s.onGround && Math.hypot(e.s.x - af.x, e.s.z - af.z) < af.length).length;
        const back = af.length * 0.42 - (busy % 4) * 60;
        const side = ((busy % 2) - 0.5) * 18;
        x = af.x - Math.sin(af.heading) * back + Math.cos(af.heading) * side;
        z = af.z - Math.cos(af.heading) * back - Math.sin(af.heading) * side;
        y = af.y + gearHeight(def); heading = af.heading;
      } else {
        const a = sp.air[this.rng.int(0, sp.air.length - 1)];
        x = a.x + this.rng.range(-200, 200); z = a.z + this.rng.range(-200, 200);
        y = Math.max(a.y ?? 1500, this.w.heightAt(x, z) + 400); heading = a.heading; air = true;
      }
    } else if (isGround(def.cls)) {
      const g = this.frontSpot(def, p.team) ?? this.groundSpawnSpot(def, sp.ground);
      x = g.x; z = g.z; heading = g.heading;
      y = this.w.groundAt(x, z);
    } else {
      const n = sp.naval[this.rng.int(0, sp.naval.length - 1)];
      x = n.x; z = n.z; heading = n.heading;
      // another ship on the spot: try nearby spots that keep the whole hull in deep water and well inside the map
      // (the offsets used to put ships past the map edge, where they could not move at all)
      for (let k = 0; k < 12; k++) {
        const clash = [...this.ents.values()].some((e) => e.alive && isNaval(e.def.cls) && Math.hypot(e.s.x - x, e.s.z - z) < 260);
        if (!clash) break;
        const tx = n.x + this.rng.range(-500, 500), tz = n.z + this.rng.range(-500, 500);
        if (this.shipSpotClear(def, tx, tz, heading)) { x = tx; z = tz; }
      }
      y = 0;
    }
    // an offline appearance flies on its own numbers (lookFlight.ts); the slot, weapons and hit points stay the F-16C's
    const flown = this.localAirframes && this.opts.mode === 'air' && def.id === LOOK_BASE ? lookDef(def, rawLook) : def;
    const e = this.addEnt(flown, 'veh', p.team, p.id, x, y, z, heading, loadout, ad);
    e.skin = sanitizeSkin(def, rawSkin);
    // aircraft custom armory loadouts are re-checked here (stations, bays, capacity, guidance); invalid ones fall back to the preset
    // an offline-only airframe on the shared F-16C slot: with the station-by-station armory it carries the loadout the
    // player built, checked against that airframe's own stations, bays and capacity (local games only); otherwise it
    // starts with its own nation's dogfight missiles (lookLoadout)
    const art = this.localAirframes && !p.bot && vid === ART_BASE && rawCustom !== undefined && typeof rawLook === 'string' ? armedDef(rawLook) : undefined;
    const look = !art && def.id === LOOK_BASE ? lookLoadout(rawLook) : null;
    if (look) { const items = (rawCustom !== undefined ? sanitizeLoadout(def, rawCustom) : null) ?? look.items; e.setCustom(items); }
    else if (rawCustom !== undefined && isAir(def.cls)) {
      let items = sanitizeLoadout(art ?? def, rawCustom);
      // the nuclear weapon needs a large lead; without it the aircraft goes up without it
      if (items && hasNuke(items) && !this.nukeAllowed(p.team)) {
        items = items.filter(([id]) => !id.startsWith('nuke'));
        this.out(p.id, { t: 'nukeDenied', need: nukeLeadNeeded(this.maxTickets), lead: this.tickets[p.team] - this.tickets[1 - p.team] });
      }
      if (items) { e.setCustom(items); e.nukeAboard = hasNuke(items); }
    }
    if (isGround(def.cls)) settleGround(e.s, def, this.w);
    if (isAir(def.cls)) {
      if (air) { e.s.speed = Math.max((flown.maxSpeed ?? 250) * 0.75, flown === def ? 0 : (flown.stall ?? 50) * 1.7); e.s.gear = false; e.s.thr = 0.85; e.s.onGround = false; }
      else { e.s.onGround = true; e.s.gear = true; }
    }
    e.protectUntil = this.t + (isAir(def.cls) ? 4 : 8);
    // offline appearances share the F-16C slot; the radar goes by the airframe that is really flown
    if (this.localAirframes && def.id === LOOK_BASE && typeof rawLook === 'string' && Object.hasOwn(AIR_SENSORS, rawLook)) e.look = rawLook;
    p.ent = e; p.vid = vid; p.loadout = loadout; p.ad = ad;
    if(!p.bot)this.localOpening?.noteDeployment();
    duelFollow(this, p, vid);
    this.playersDirty = true;
    return e;
  }

  /** Is a ground vehicle's footprint at (x, z, heading) clear of buildings, boulders, water, steep ground and other vehicles? */
  groundSpotClear(def: VehicleDef, x: number, z: number, heading: number): boolean {
    if (!this.w.inBounds(x, z, 40)) return false;
    const { half, r } = hullCapsule(def);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    let lo = Infinity, hi = -Infinity;
    for (const k of [-1, 0, 1]) {
      const px = x + fx * half * k, pz = z + fz * half * k, h = this.w.groundAt(px, pz);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      if (h < -1 || !this.w.circleClear(px, h + 0.3, pz, r + 1)) return false;
    }
    if (hi - lo > half * 0.9 + 1) return false;
    for (const e of this.ents.values()) {
      if (!isGround(e.def.cls) && !(isAir(e.def.cls) && e.s.onGround)) continue;
      const o = hullCapsule(e.def);
      if (Math.hypot(e.s.x - x, e.s.z - z) < half + r + o.half + o.r + 2) return false;
    }
    return true;
  }

  /** Is there room for a ship's hull at (x, z, heading): inside the map with turning room, and deep water under it? */
  shipSpotClear(def: VehicleDef, x: number, z: number, heading: number): boolean {
    const L = def.shape.L as number, B = def.shape.B as number, draft = def.shape.draft as number;
    if (!this.w.inBounds(x, z, 250 + L / 2)) return false;
    const fx = Math.sin(heading), fz = Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    for (const [lx, lz] of [[0, 0.6], [0, -0.6], [0.8, 0], [-0.8, 0]]) {
      const px = x + rx * lx * B + fx * lz * L, pz = z + rz * lx * B + fz * lz * L;
      if (this.w.heightAt(px, pz) > -(draft + 4) || this.w.pierAt(px, pz, 10)) return false;
    }
    return true;
  }

  /** A free spawn slot, or the nearest clear spot around the slots (never inside terrain, objects or vehicles). */
  /** Period battle: the land zone nearest the middle of the two armies, and tanks starting about 700 m short of it. */
  private frontZone() {
    const [a, b] = this.w.spawns.map(s => s.ground[0]!), land = this.w.captures.filter(c => c.kind === 'land');
    const d = (c: { x: number; z: number }) => Math.max(Math.hypot(c.x - a!.x, c.z - a!.z), Math.hypot(c.x - b!.x, c.z - b!.z));
    return land.sort((p, q) => d(p) - d(q))[0];
  }
  private frontSpot(def: VehicleDef, team: number) {
    if (!this.opts.front) return null;
    const c = this.frontZone(); if (!c) return null;
    const home = this.w.spawns[team].ground[0]!, to = Math.atan2(home.x - c.x, home.z - c.z);
    for (let i = 0; i < 60; i++) {
      const ang = to + this.rng.range(-.55, .55) * (1 + i / 40), r = this.rng.range(600, 850);
      const x = c.x + Math.sin(ang) * r, z = c.z + Math.cos(ang) * r, y = this.w.groundAt(x, z), heading = Math.atan2(c.x - x, c.z - z);
      if (y < 2 || [[8, 0], [-8, 0], [0, 8], [0, -8]].some(([dx, dz]) => Math.abs(this.w.groundAt(x + dx!, z + dz!) - y) > 2.6)) continue;
      if ([...this.ents.values()].some(e => e.alive && e.team !== team && Math.hypot(e.s.x - x, e.s.z - z) < 380)) continue;
      if (this.groundSpotClear(def, x, z, heading)) return { x, z, heading };
    }
    return null;
  }
  groundSpawnSpot(def: VehicleDef, slots: { x: number; z: number; heading: number }[]) {
    const order = slots.map((g) => ({ g, k: this.rng.next() })).sort((a, b) => a.k - b.k).map((o) => o.g);
    for (const g of order) if (this.groundSpotClear(def, g.x, g.z, g.heading)) return g;
    for (let ring = 1; ring <= 12; ring++) for (const g of order) for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2 + ring * 0.37, d = ring * 11;
      const x = g.x + Math.cos(ang) * d, z = g.z + Math.sin(ang) * d;
      if (this.groundSpotClear(def, x, z, g.heading)) return { x, z, heading: g.heading };
    }
    return order[0];
  }

  /**
   * Ground vehicles cannot drive through each other. The server resolves contacts for the vehicles it
   * simulates (bots); human players resolve their own vehicle against everything they see on their client.
   */
  /** Bot aircraft fly the post-stall flight model, as players' aircraft do by default; 'classic' keeps stepAir. */
  botFlight: 'physics' | 'classic' = 'physics';
  private stepBot(e: Ent, dt: number) {
    if (e.eng?.out) { e.inp.throttle = 0; e.inp.ab = false; }
    if (this.botFlight === 'physics' && e.kind === 'veh' && isAir(e.def.cls)) {
      const pf: PhysicsFlight = e.flight ?? (e.flight = new PhysicsFlight(e.def, 'half'));
      if (pf.owns(e.s, e.inp)) {
        e.s.ax = e.inp.ax; e.s.ay = e.inp.ay; e.s.az = e.inp.az;
        pf.step(e.s, e.inp, dt, this.w, e.physMods());
        return;
      }
      // taxi and slow ground roll: stepAir, and a fresh hand-over when the aircraft next flies
      pf.pst = false; pf.release(); e.s.nzp = undefined; e.s.nzy = undefined;
    }
    stepVehicle(e.s, e.inp, e.def, dt, this.w, this.t, e.physMods());
  }
  separateGround() {
    const bodies: (Body & { e: Ent })[] = [];
    for (const e of this.ents.values()) {
      if (!isGround(e.def.cls)) continue;
      const c = hullCapsule(e.def);
      bodies.push({ e, x: e.s.x, y: e.s.y, z: e.s.z, yaw: e.s.yaw, half: c.half, r: c.r, mass: 1 });
    }
    if (bodies.length < 2) return;
    for (const b of bodies) {
      const e = b.e;
      if (!e.alive || e.def.maxSpeed <= 0) continue;
      const p = this.players.get(e.owner);
      if (p && !p.bot && e.kind === 'veh') continue;
      const others = bodies.filter((o) => o !== b);
      for (const o of others) o.mass = this.players.get(o.e.owner)?.bot && o.e.alive && o.e.def.maxSpeed > 0 ? 0.5 : 1;
      // half the overlap against another bot (it takes the other half), all of it against players and wrecks
      let moved = false;
      for (const o of others) if (separateVehicle(e.s, e.def, [o], o.mass)) moved = true;
      if (moved) { refitGround(e.s, e.def, this.w); b.x = e.s.x; b.z = e.s.z; }
    }
  }

  // -------------------------------------------------------------------------------- messages
  onMessage(pid: number, msg: any) {
    const p = this.players.get(pid);
    if (!p) return;
    switch (msg.t) {
      case 'spawn': {
        const e = this.spawnPlayer(p, String(msg.vid), Number(msg.loadout) || 0, msg.at as SpawnAt, msg.ad, msg.skin, msg.cl, msg.look);
        this.out(pid, { t: 'spawned', ok: !!e, e: e?.id ?? -1, vid: msg.vid, lo: e?.loadout ?? 0, cl: e?.customCode || undefined, ad: e?.ad, skin: e?.skin, x: e?.s.x, y: e?.s.y, z: e?.s.z, h: e?.s.yaw, onGround: e?.s.onGround, speed: e?.s.speed, gear: e?.s.gear, wait: Math.max(0, p.respawnAt - this.t) });
        break;
      }
      case 'st': this.applyState(p, msg); break;
      case 'act': this.action(p, msg.a, msg.v); break;
      case 'chat': this.out(-1, { t: 'chat', from: p.name, team: p.team, m: String(msg.m).slice(0, 140) }); break;
      case 'suicide': if (p.ent && p.ent.alive) this.kill(p.ent, -1, 'self'); break;
    }
  }

  applyState(p: MatchPlayer, m: any) {
    const e = p.ent;
    p.trig = m.trig | 0; p.ws = m.ws | 0;
    if (!e || !e.alive || !Array.isArray(m.d)) return;
    const d = m.d as number[];
    if (d.length < 18 || d.some((v) => typeof v !== 'number' || !isFinite(v))) return;
    const s = e.s;
    const dtSince = Math.max(0.02, this.t - (e.lastState || this.t - 0.05));
    const moved = Math.hypot(d[0] - s.x, d[2] - s.z);
    const maxV = (e.def.abSpeed ?? e.def.maxSpeed) * 1.5 + 40;
    if (moved > maxV * dtSince + 60 && this.t - e.spawnTime > 1) {
      // reject teleport; tell the client where the server thinks it is
      this.out(p.id, { t: 'corr', x: s.x, y: s.y, z: s.z });
      return;
    }
    if (!this.w.inBounds(d[0], d[2], -1500)) return;
    e.lastState = this.t;
    s.x = d[0]; s.y = d[1]; s.z = d[2];
    s.q.set(d[3], d[4], d[5], d[6]).normalize();
    s.speed = clamp(d[7], -50, maxV);
    s.ty = d[8]; s.tp = clamp(d[9], -0.5, 1.6);
    s.ax = d[10]; s.ay = d[11]; s.az = d[12];
    s.thr = d[13]; s.cp = d[14]; s.cr = d[15]; s.cy = d[16];
    const fl = d[17] | 0;
    s.gear = !!(fl & F.gear); s.ab = !!(fl & F.ab); s.onGround = !!(fl & F.ground); s.brk = !!(fl & F.brake);
    const fwd = forwardOf(s.q, new Vector3());
    if (isAir(e.def.cls) && d.length >= 21) {
      // post-stall flight: the client sends its velocity vector, which can point far from the nose (cobra, bell).
      // Same speed cap as above; older clients without it keep the nose-times-speed estimate below.
      const vx = d[18], vy = d[19], vz = d[20], v = Math.hypot(vx, vy, vz), k = v > maxV ? maxV / v : 1;
      s.vx = vx * k; s.vy = vy * k; s.vz = vz * k; s.speed = Math.min(v, maxV);
      // and its thrust-vectoring nozzle angles, for the art only (no effect on the server's flight rules)
      if (d.length >= 23 && isFinite(d[21]) && isFinite(d[22])) { s.nzp = clamp(d[21], -0.6, 0.6); s.nzy = clamp(d[22], -0.6, 0.6); }
      else { s.nzp = undefined; s.nzy = undefined; }
    } else { s.vx = fwd.x * s.speed; s.vz = fwd.z * s.speed; s.vy = isAir(e.def.cls) ? fwd.y * s.speed : 0; }
    s.yaw = Math.atan2(fwd.x, fwd.z);
    e.lockTarget = typeof m.lock === 'number' ? m.lock : -1;
    if (typeof m.sh === 'number') { const w = e.wpn.find((w) => w.slot.kind === 'cannon'); if (w) w.shell = clamp(m.sh | 0, 0, 2); }
    // Keep state updates from pre-fix clients above water as well. One
    // existing crash event, even if the state already carries a crash flag.
    if (isAir(e.def.cls) && (stopAtSea(this.w,s,e.def)||(fl & 32768))) this.kill(e, -1, 'crash');
  }

  action(p: MatchPlayer, a: string, v: any) {
    const e = p.ent;
    if (!e || !e.alive) return;
    this.entAction(e, a, v);
  }

  entAction(e: Ent, a: string, v?: any) {
    if (this.localArcade?.press(e,a)) return;
    if (a === 'radar') { this.radar?.control(e, v); return; }
    if (a === 'flare' && e.flares > 0 && isAir(e.def.cls)) {
      e.flares -= 2;
      this.event({ k: 'flare', e: e.id });
      for (const m of this.miss) {
        if (m.target !== e.id || m.lost) continue;
        const g = m.spec.guidance;
        if (g === 'ir' && this.rnd() > m.spec.cmResist) { m.lost = true; m.decoyed = true; }
        if ((g === 'radar' || g === 'sam')) {
          // chaff works far better when the target is notching (beaming the missile)
          const tv = e.vel(new Vector3());
          const los = new Vector3(e.s.x - m.x, e.s.y - m.y, e.s.z - m.z).normalize();
          const radial = Math.abs(tv.dot(los)) / Math.max(1, tv.length());
          const notch = radial < 0.35 ? 1 : 0.3;
          if (this.rnd() > m.spec.cmResist + (1 - notch) * 0.4) { m.lost = true; m.decoyed = true; }
        }
      }
    } else if (a === 'smoke' && e.smoke > 0 && !isAir(e.def.cls)) {
      e.smoke--;
      const f = forwardOf(e.s.q, new Vector3());
      const r = isNaval(e.def.cls) ? 120 : 22;
      const dist = isNaval(e.def.cls) ? 0 : 18;
      const sm = { x: e.s.x + f.x * dist, y: e.s.y + r * 0.4, z: e.s.z + f.z * dist, r, until: this.t + (isNaval(e.def.cls) ? 45 : 25) };
      this.smokes.push(sm);
      e.smokeUntil = sm.until;
      this.event({ k: 'smoke', p: [sm.x, sm.y, sm.z], r, d: sm.until - this.t });
    } else if (a === 'repair') {
      if (isAir(e.def.cls) && pressStart(this, e)) return; // the same key starts a stopped engine
      if (this.t < e.repairCooldown || e.repairing) return;
      const c = e.def.cls;
      if (isNaval(c)) { e.repairing = true; e.repairUntil = this.t + 10; e.repairCooldown = this.t + 45; }
      else if (isGround(c)) {
        const broken = Object.entries(e.mods).some(([, v]) => v <= 0) || e.hp < e.maxHp * 0.95;
        if (!broken) return;
        e.repairing = true; e.repairUntil = this.t + (e.crew < e.maxCrew ? 14 : 10); e.repairCooldown = this.t + 20;
      }
    } else if (a === 'gear' && isAir(e.def.cls)) {
      e.s.gear = !e.s.gear;
    } else if (a === 'shell') {
      // ships load the same shell type in every battery; tanks have one cannon
      for (const w of e.wpn) if (w.slot.kind === 'cannon' || w.slot.kind === 'battery') w.shell = clamp(Number(v) | 0, 0, w.slot.shells.length - 1);
      // the guns are laid for the loaded shell's ballistics
      e.s.shellSel = e.wpn.map((w) => w.shell ?? 0);
    } else if (a === 'adauto') {
      e.adAuto = !!v;
    } else if (a === 'adpri') {
      e.adPri = clamp(Number(v) | 0, 0, 2);
    }
  }

  // -------------------------------------------------------------------------------- main tick
  step(dt: number) {
    this.tick++;
    if(this.state==='playing'&&this.localOpening?.waiting){
      // Keep snapshots/roster available while the player is picking a vehicle.
      if(this.tick % SNAP_EVERY === 0)this.flush();
      return;
    }
    this.t += dt;
    keepGroundNear(this); // 大地图（服务器）：只当场读单位身边的地块，见 big/keepNear.ts
    if (this.state === 'ended') {
      if (this.t > this.endAt) { this.reset(); this.out(-1, { t: 'restart' }); }
      this.flush(); return;
    }
    const holdNPC=this.localOpening?.holdStep(dt)??false;
    // Delay the whole NPC arrival schedule. Preserve its existing spacing.
    for (const p of this.players.values()) {
      if (holdNPC && p.bot && !p.ent) p.respawnAt += dt;
      if (!holdNPC && p.bot && !p.ent && this.t >= p.respawnAt) {
        const vid = this.localFleet.get(p.id) ?? pickBotVehicle(this, p);
        if (vid) {
          const def = VEHICLES[vid];
          const at: SpawnAt = isAir(def.cls) ? (this.rng.chance(0.15) ? 'airfield' : 'air') : isNaval(def.cls) ? 'naval' : 'ground';
          const pre = def.adPresets?.length ? def.adPresets[this.rng.int(0, def.adPresets.length - 1)].sys : undefined;
          const skins = skinsFor(def);
          // some AI pilots fly a mixed-nationality armory loadout (the same rules as players' custom loadouts)
          // airfield strike: each team sends one bomber at a time at the other side's airfield
          const strikeLoad = this.strikeOn && !this.opts.front && isAir(def.cls) && this.t >= this.strikeNext[p.team] && ![...this.ents.values()].some((o) => o.alive && o.striker && o.team === p.team) ? strikeItems(def) : null;
          const mixed = strikeLoad ?? (def.loadouts && isAir(def.cls) && this.rng.chance(0.35) ? mixedLoadout(def, () => this.rng.next()) : null);
          const duel = duelBotLoad(this, p, vid); // offline-only aircraft: their own presets, bombers against the airfield
          const e = duel ? this.spawnPlayer(p, vid, duel.loadout, duel.air ? 'air' : at, pre)
            : this.spawnPlayer(p, vid, def.loadouts ? this.rng.int(0, def.loadouts.length - 1) : 0, strikeLoad ? 'air' : at, pre, skins[(p.id * 7 + p.deaths) % skins.length], mixed ?? undefined);
          if (e) e.brain = null;
          // period air battle: every bomber goes for the other side's airfield
          if (e && isAirFront(this.opts.front) && isRaider(vid)) e.striker = true;
          else if (e && (strikeLoad || duel?.striker)) { e.striker = true; this.strikeNext[p.team] = this.t + 9999; }
        } else p.respawnAt = this.t + 5;
      }
      // humans who stayed disconnected too long lose their vehicle
      if (!p.bot && !p.connected && p.ent && this.t - p.disconnectedAt > 60) { this.despawn(p.ent); }
    }
    if(!holdNPC)this.spawnDrones(dt);
    // entities
    for (const e of this.ents.values()) {
      if (!e.alive) { if (this.t - e.destroyedAt > 8) this.despawn(e); continue; }
      const p = this.players.get(e.owner);
      const botControlled = (p && p.bot) || e.kind !== 'veh';
      if (botControlled) {
        if(holdNPC)continue;
        updateBot(this, e, p ?? null, dt);
        this.stepBot(e, dt);
        if (e.s.crashed) { this.kill(e, -1, 'crash'); continue; }
      } else if (p) {
        if (isNaval(e.def.cls)) aimMounts(e.s, e.def, dt, e.physMods());
        if (!p.connected) e.s.speed *= 0.99;
      }
      this.updateEntity(e, p ?? null, dt);
    }
    this.separateGround();
    this.radar?.step();
    this.stepProjectiles(dt);
    this.stepMissiles(dt);
    this.smokes = this.smokes.filter((s) => s.until > this.t);
    if(!holdNPC){this.stepCaptures(dt);this.checkEnd();}
    this.playersTimer -= dt;
    if (this.playersDirty || this.playersTimer <= 0) { this.out(-1, { t: 'players', list: this.playerInfo(), tk: this.tickets, mt: this.maxTickets }); this.playersDirty = false; this.playersTimer = 2; }
    if (this.tick % SNAP_EVERY === 0) this.flush();
  }

  updateEntity(e: Ent, p: MatchPlayer | null, dt: number) {
    const s = e.s;
    const trig = p && !p.bot ? (p.connected ? p.trig : 0) : e.brain?.trig ?? 0;
    e.gunFiring = 0;
    e.autoTarget = null;
    // warnings decay
    e.rwr = Math.max(0, e.rwr - dt); e.mws = Math.max(0, e.mws - dt); e.laserWarn = Math.max(0, e.laserWarn - dt); e.tws = Math.max(0, e.tws - dt);
    // weapons
    this.updateLock(e, p, dt);
    e.wpn.forEach((w, i) => {
      const held = !!(trig & (1 << i));
      w.wasHeld = w.held; w.held = held;
      this.fireSlot(e, i, held, !w.wasHeld && held, dt);
    });
    if (isAir(e.def.cls)) { runGunners(this, e, dt); stepEngines(this, e, dt); }
    if (trig) e.protectUntil = Math.max(this.localArcade?.grace(e) ?? 0, Math.min(e.protectUntil, this.t));
    this.autoDefense(e, dt);
    // laser cooling
    if (e.laser && !e.laser.firing) {
      const ls = e.weapons.find((w) => w.kind === 'laser') as any;
      e.laser.heat = Math.max(0, e.laser.heat - ls.coolRate * dt);
      e.laser.power = Math.min(1, e.laser.power + ls.recharge * dt);
      if (e.laser.overheated && e.laser.heat < 0.35) e.laser.overheated = false;
    }
    if (e.laser) e.laser.firing = false;
    // fires / flooding
    if (e.fire > 0) {
      e.fire -= dt;
      const rate = isNaval(e.def.cls) ? e.maxHp * 0.004 : isAir(e.def.cls) ? 6 : e.maxHp * 0.012;
      this.damageRaw(e, rate * dt, e.lastDamager, 'fire');
      if (!e.alive) return;
    }
    if (e.flood.length) {
      for (let i = 0; i < 3; i++) e.flood[i] = clamp(e.flood[i] + e.breach[i] * dt - (e.repairing ? 0.01 * dt : 0), 0, 1);
      const avg = (e.flood[0] + e.flood[1] + e.flood[2]) / 3;
      if (avg > 0.72 || e.flood.some((f) => f >= 1)) { this.kill(e, e.lastDamager, 'flooding'); return; }
    }
    // repairs
    if (e.repairing) {
      if (isGround(e.def.cls) && Math.abs(s.speed) > 3) { e.repairing = false; }
      else if (this.t >= e.repairUntil) {
        e.repairing = false;
        if (isNaval(e.def.cls)) { e.fire = 0; e.breach = [0, 0, 0]; e.flood = e.flood.map((f) => f * 0.4); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08); for (const k in e.mods) if (e.mods[k] <= 0) e.mods[k] = 0.5; }
        else { for (const k in e.mods) if (e.mods[k] <= 0) e.mods[k] = 0.6; e.fire = 0; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12); if (e.crew < e.maxCrew && e.crew > 1) e.crew++; }
        this.event({ k: 'rep', e: e.id });
      }
    }
    // aircraft: ground crew repairs a damaged jet once it has landed and stopped on its own team's airfield
    // (landing elsewhere stays allowed, but there is no repair there)
    if (isAir(e.def.cls) && e.kind === 'veh') {
      const atAirfield = s.onGround && onOwnAirfield(this.w.airfields, e.team, s.x, s.z);
      const ev = e.landRepair.update({ damage: e, onGround: s.onGround, crashed: s.crashed, alive: e.alive, speed: s.speed, throttle: s.thr, dt, atAirfield });
      if (ev && ev.type !== 'crewEnd') this.event({ k: 'lrep', e: e.id, a: ev.type, g: ev.grade });
    }
    // service points (repair & rearm)
    let inService = false;
    for (const sv of this.w.service) {
      if (sv.team !== e.team) continue;
      const d = Math.hypot(s.x - sv.x, s.z - sv.z);
      if (d > sv.r) continue;
      if (sv.kind === 'air' && isAir(e.def.cls) && s.onGround && s.speed < 14) inService = true;
      if (sv.kind === 'ground' && isGround(e.def.cls) && Math.abs(s.speed) < 2.5) inService = true;
      if (sv.kind === 'naval' && isNaval(e.def.cls) && Math.abs(s.speed) < 5) inService = true;
    }
    if (inService) {
      e.serviceProgress += dt / (isNaval(e.def.cls) ? 20 : isAir(e.def.cls) ? 10 : 8);
      if (e.serviceProgress >= 1) {
        e.serviceProgress = 0;
        e.hp = e.maxHp; e.resetModules(); e.rearm(true);
        this.event({ k: 'svc', e: e.id });
      }
    } else e.serviceProgress = Math.max(0, e.serviceProgress - dt * 0.5);
    // bounds for aircraft
    if (isAir(e.def.cls) && e.kind === 'veh') {
      if (!this.w.inBounds(s.x, s.z, -400)) { e.brain = e.brain ?? {}; (e as any).oob = ((e as any).oob ?? 0) + dt; if ((e as any).oob > 12) this.kill(e, -1, 'out of bounds'); }
      else (e as any).oob = 0;
    }
    if (e.hp <= 0 && e.alive) this.kill(e, e.lastDamager, 'destroyed');
  }

  // -------------------------------------------------------------------------------- weapons
  updateLock(e: Ent, p: MatchPlayer | null, dt: number) {
    const ws = p && !p.bot ? p.ws : e.brain?.ws ?? 1;
    const w = e.wpn[ws];
    const tgt = this.ents.get(e.lockTarget);
    if (!w || (w.slot.kind !== 'missile' && w.slot.kind !== 'bomb' && w.slot.kind !== 'laser') || !tgt || !tgt.alive || tgt.team === e.team) { e.lockProgress = Math.max(0, e.lockProgress - dt * 3); if (!tgt || !tgt.alive) e.lockProgress = 0; return; }
    if (w.slot.kind === 'laser') { e.lockProgress = 1; return; }
    const spec = (w.slot as any).missile as MissileSpec;
    // with the radar on, a radar missile's lock is the aircraft's own radar lock
    if (this.radar && spec.guidance === 'radar' && isAir(e.def.cls)) { e.lockProgress = this.radar.lockFor(e, tgt, spec.range); return; }
    const ok = this.lockConditions(e, tgt, spec);
    if (ok) {
      e.lockProgress = Math.min(1, e.lockProgress + dt / Math.max(0.05, spec.lockTime));
      if ((spec.guidance === 'radar' || spec.guidance === 'sam' || spec.guidance === 'ashm') && e.lockProgress > 0.3) tgt.rwr = Math.max(tgt.rwr, 1.2);
      if (spec.guidance === 'lockon' && e.lockProgress > 0.5) tgt.laserWarn = Math.max(tgt.laserWarn, 0.5);
    } else e.lockProgress = Math.max(0, e.lockProgress - dt * (spec.guidance === 'lockon' ? 2.5 : 1.5));
  }

  lockConditions(e: Ent, tgt: Ent, spec: MissileSpec): boolean {
    const g = spec.guidance;
    const tc = tgt.def.cls;
    const tAir = isAir(tc) || tgt.kind === 'drone';
    if ((spec.targets === 'air') !== tAir && spec.targets !== 'any') { if (!(spec.targets === 'surface' && !tAir) && !(spec.targets === 'sea' && isNaval(tc))) return false; }
    if (spec.targets === 'sea' && !isNaval(tc)) return false;
    const dx = tgt.s.x - e.s.x, dy = tgt.s.y - e.s.y, dz = tgt.s.z - e.s.z;
    const dist = Math.hypot(dx, dy, dz);
    let range = spec.range;
    if (g === 'radar' && e.def.radar) range = Math.min(range, e.def.radar * (1 - (tgt.def.stealth ?? 0)));
    if (dist > range) return false;
    // reference direction: aircraft nose, or aim direction for vehicles/ships
    let ref: Vector3;
    if (isAir(e.def.cls) && (g === 'ir' || g === 'radar')) ref = forwardOf(e.s.q, new Vector3());
    else ref = new Vector3(e.s.ax - e.s.x, e.s.ay - e.s.y, e.s.az - e.s.z).normalize();
    const cosA = (dx * ref.x + dy * ref.y + dz * ref.z) / Math.max(1, dist);
    const ang = Math.acos(clamp(cosA, -1, 1));
    let cone = spec.cone;
    if (g === 'ir') cone = 0.32;
    if (g === 'radar') cone = 1.0;
    if (ang > cone) return false;
    if (g === 'ir') {
      // IR seekers like hot rear aspect targets; head-on locks only inside 60% range
      const tf = forwardOf(tgt.s.q, new Vector3());
      const aspect = (tf.x * dx + tf.y * dy + tf.z * dz) / Math.max(1, dist); // >0 means we see its tail
      if (aspect < 0 && dist > range * 0.6 && !tgt.s.ab) return false;
    }
    if (this.losBlocked(e.s.x, e.s.y + 2, e.s.z, tgt.s.x, tgt.s.y + 1, tgt.s.z)) return false;
    return true;
  }

  losBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, smoke = true): boolean {
    if (this.w.raycast(ax, ay, az, bx, by, bz, 18) >= 0) return true;
    if (smoke) for (const s of this.smokes) if (segPointDist2(ax, ay, az, bx, by, bz, s.x, s.y, s.z) < s.r * s.r * 0.7) return true;
    return false;
  }

  fireSlot(e: Ent, i: number, held: boolean, edge: boolean, dt: number) {
    const w = e.wpn[i];
    const slot = w.slot;
    const s = e.s;
    if (w.reloadUntil && this.t >= w.reloadUntil) {
      w.reloadUntil = 0;
      if (slot.kind === 'missile') w.ready = Math.min(w.ammo, slot.ready ?? slot.count);
      if (slot.kind === 'torpedo') w.ready = Math.min(w.ammo, slot.ready);
    }
    // a salvo keeps rippling out of the launcher after the trigger pull, one round every RIPPLE seconds
    if (w.rip && slot.kind === 'missile' && this.t >= w.rip.at) {
      const rt = w.rip.tgt >= 0 ? this.ents.get(w.rip.tgt) : undefined;
      if (w.ready <= 0 || w.ammo <= 0 || w.reloadUntil || (e.mods.launcher ?? 1) <= 0 || (w.rip.tgt >= 0 && (!rt || !rt.alive))) w.rip = undefined;
      else {
        this.launchMissile(e, slot.missile, w.rip.tgt, false, slot);
        w.ammo--; w.ready--; w.rip.n--; w.rip.at = this.t + RIPPLE;
        if (w.ready <= 0 && w.ammo > 0 && slot.reload) w.reloadUntil = this.t + slot.reload;
        if (w.rip.n <= 0) w.rip = undefined;
      }
    }
    switch (slot.kind) {
      case 'gun': {
        if (slot.auto) return;
        if (!held || w.ammo <= 0 || (e.mods.gun !== undefined && e.mods.gun <= 0 && i === 0)) { w.acc = 0; return; }
        w.acc += slot.rof * dt;
        e.gunFiring |= 1 << Math.min(i, 1);
        let n = 0;
        while (w.acc >= 1 && w.ammo > 0 && n < 6) {
          w.acc -= 1; w.ammo--; n++;
          let o: Vector3, d: Vector3;
          if (isAir(e.def.cls)) {
            const f = forwardOf(s.q, new Vector3());
            const up = upOf(s.q, new Vector3());
            o = e.pos().addScaledVector(f, e.def.size * 0.45).addScaledVector(up, 0.4);
            d = f;
            if (slot.muzzles) { const z = muzzleOf(slot, w.ammo, e.def.size); o = new Vector3(...z.o).applyQuaternion(s.q).add(e.pos()); d = new Vector3(...z.d).applyQuaternion(s.q); }
          } else {
            o = muzzlePos(s, e.def);
            d = gunDir(s);
          }
          this.spawnProjectile(e, o, d, slot.shell, slot.spread, s, false, i === 0 ? 1 : 1);
        }
        return;
      }
      case 'cannon': {
        if (!held || this.t < w.nextFire || w.ammo <= 0) return;
        if ((e.mods.gun ?? 1) <= 0) return;
        const shell = slot.shells[w.shell] ?? slot.shells[0];
        const o = muzzlePos(s, e.def), d = gunDir(s);
        this.spawnProjectile(e, o, d, shell, slot.spread, null, false, 1, true);
        w.ammo--;
        const crewPenalty = e.crew < e.maxCrew ? 1.35 : 1;
        w.nextFire = this.t + slot.reload * crewPenalty;
        return;
      }
      case 'battery': {
        if (!held) return;
        const shell = slot.shells[w.shell] ?? slot.shells[0];
        if (Math.hypot(s.ax - s.x, s.az - s.z) > shellMaxRange(shell) * 0.98) { this.blocked(e, i, 'range'); return; }
        if (!slot.turrets.some((m) => Math.abs(wrapAngle(Math.atan2(s.ax - s.x, s.az - s.z) - s.yaw - m.facing)) <= m.arc + 0.05)) { this.blocked(e, i, 'arc'); return; }
        slot.turrets.forEach((m, mi) => {
          if (this.t < w.mountNext[mi]) return;
          if (!mountCanFire(s, e.def, i, mi)) return;
          if ((e.mods.turret ?? 1) <= 0 && mi === 0) return;
          // every barrel fires from its own muzzle along the direction it is pointing now
          for (let b = 0; b < m.barrels; b++) {
            const d = new Vector3(), o = barrelMuzzle(s, e.def, i, mi, b, new Vector3(), d);
            this.spawnProjectile(e, o, d, shell, slot.spread, null, true, 1, true, i * 1000 + mi * 10 + b);
          }
          w.mountNext[mi] = this.t + slot.reload * (e.mods.turret !== undefined && e.mods.turret <= 0 ? 1.5 : 1) + this.rng.range(0, 0.3);
        });
        return;
      }
      case 'missile':
      case 'bomb': {
        if (!edge && !(held && slot.kind === 'bomb' && slot.train && w.ammo > 0)) return;
        if (w.ammo <= 0) { this.blocked(e, i, 'ammo'); return; }
        if (slot.kind === 'missile' && (w.ready <= 0 || w.reloadUntil)) { this.blocked(e, i, 'reload'); return; }
        if (this.t < w.nextFire) return;
        if ((e.mods.launcher ?? 1) <= 0) return;
        const spec = slot.missile;
        const g = spec.guidance;
        let target = -1;
        const tgt = this.ents.get(e.lockTarget);
        const needsLock = g === 'radar' || g === 'agm' || g === 'ashm' || g === 'sam' || g === 'lockon';
        if (tgt && tgt.alive && e.lockProgress >= 1) target = tgt.id;
        else if (g === 'ir' && tgt && tgt.alive && e.lockProgress >= 0.999) target = tgt.id;
        if (needsLock && target < 0 && !(isAir(e.def.cls) && slot.kind==='missile')) { this.event({ k: 'nolock', e: e.id }); return; }
        if (target >= 0 && isNaval(e.def.cls)) {
          const tt = this.ents.get(target)!;
          if (Math.hypot(tt.s.x - e.s.x, tt.s.y - e.s.y, tt.s.z - e.s.z) > spec.range) { this.blocked(e, i, 'range'); return; }
        }
        if (g === 'gbu' && tgt && tgt.alive && this.lockConditions(e, tgt, spec)) target = tgt.id;
        // unguided rockets and iron bombs never take a target
        if (spec.dumb || g === 'none') target = -1;
        this.launchMissile(e, spec, target, slot.kind === 'bomb', slot.kind === 'missile' ? slot : undefined);
        w.ammo--; if (slot.kind === 'missile') w.ready--;
        w.nextFire = this.t + (slot.kind === 'bomb' ? slot.train ?? 0.4 : isNaval(e.def.cls) ? 1.2 : 0.8);
        if (slot.kind === 'missile' && (slot.salvo ?? 1) > 1 && w.ready > 0) {
          w.rip = { n: slot.salvo! - 1, at: this.t + RIPPLE, tgt: target };
          w.nextFire += (slot.salvo! - 1) * RIPPLE;
        }
        if (slot.kind === 'missile' && w.ready <= 0 && w.ammo > 0 && slot.reload) w.reloadUntil = this.t + slot.reload;
        return;
      }
      case 'laser': {
        const L = e.laser!;
        if (!held || L.overheated || L.power < 0.03) return;
        this.fireLaser(e, slot, dt);
        return;
      }
      case 'torpedo': {
        if (!edge) return;
        if (w.ammo <= 0) { this.blocked(e, i, 'ammo'); return; }
        if (w.ready <= 0 || w.reloadUntil) { this.blocked(e, i, 'reload'); return; }
        if (this.t < w.nextFire) return;
        const bearing = Math.atan2(s.ax - s.x, s.az - s.z);
        let tube = -1, best = 9;
        slot.tubes.forEach((tb, k) => { const rel = Math.abs(wrapAngle(bearing - s.yaw - tb.facing)); if (rel <= tb.arc && rel < best) { best = rel; tube = k; } });
        if (tube < 0) { this.blocked(e, i, 'arc'); return; }
        const tb = slot.tubes[tube];
        const o = new Vector3(tb.x, tb.y, tb.z).applyQuaternion(s.q).add(e.pos());
        const tgt = this.ents.get(e.lockTarget);
        const target = tgt && tgt.alive && tgt.team !== e.team && isNaval(tgt.def.cls) ? tgt.id : -1;
        const m: Missile = { id: this.nextId++, spec: slot.spec, shooter: e.id, team: e.team, x: o.x, y: -2.5, z: o.z, dx: Math.sin(bearing), dy: 0, dz: Math.cos(bearing), speed: slot.spec.speed * 0.6, target, age: 0, hp: 999, px: s.ax, py: 0, pz: s.az, lost: false, decoyed: false, phase: 0, tm: -1, run: 0 };
        this.miss.push(m);
        this.event({ k: 'msl', id: m.id, s: e.id, sp: slot.spec.id, g: 'torp', p: [r2(o.x), r2(o.z)] });
        w.ammo--; w.ready--;
        w.nextFire = this.t + 0.9;
        if (w.ready <= 0 && w.ammo > 0) w.reloadUntil = this.t + slot.reload;
        return;
      }
      case 'ad': return; // handled by airDefense(), which also reads `held` for manual control
    }
  }

  /** Tell the firing player why a weapon did not fire (rate-limited per weapon). */
  blocked(e: Ent, i: number, r: string) {
    const w = e.wpn[i];
    if (!w || this.t - w.blkT < 0.9) return;
    w.blkT = this.t;
    const p = this.players.get(e.owner);
    if (p && !p.bot) this.event({ k: 'blk', e: e.id, w: i, r });
  }

  /** Elevation that lands a shell at a given horizontal distance (same integrator as stepProjectiles). */
  solvePitch(shell: ShellSpec, dist: number, dy: number): number | null { return solveShellPitch(shell, dist, dy, 0.75, 70); }

  spawnProjectile(e: Ent, o: Vector3, d: Vector3, shell: ShellSpec, spread: number, inherit: { vx: number; vy: number; vz: number } | null, fromShip: boolean, mul = 1, evented = false, gun = -1) {
    const sx = (this.rnd() - 0.5) * 2 * spread, sy = (this.rnd() - 0.5) * 2 * spread;
    const dir = d.clone().add(new Vector3(sx, sy, (this.rnd() - 0.5) * spread)).normalize();
    const pr: Projectile = {
      id: this.nextId++, shooter: e.id, team: e.team, x: o.x, y: o.y, z: o.z,
      vx: dir.x * shell.vel + (inherit?.vx ?? 0), vy: dir.y * shell.vel + (inherit?.vy ?? 0), vz: dir.z * shell.vel + (inherit?.vz ?? 0),
      shell, life: fromShip ? 40 : 7, mul, fromShip,
    };
    this.proj.push(pr);
    if (evented) this.event({ k: 'shot', s: e.id, p: [r2(o.x), r2(o.y), r2(o.z)], v: [r2(pr.vx), r2(pr.vy), r2(pr.vz)], sh: shell.id, ty: shell.type, ...(gun >= 0 ? { g: gun } : {}) });
  }

  stepProjectiles(dt: number) {
    const keep: Projectile[] = [];
    for (const p of this.proj) {
      p.life -= dt;
      const sp = Math.hypot(p.vx, p.vy, p.vz);
      const sub = dt === SIM_DT ? shellSubsteps(sp) : Math.max(1, Math.ceil((sp * dt) / 45));
      const h = dt / sub;
      let alive = p.life > 0;
      for (let k = 0; k < sub && alive; k++) {
        const v = Math.hypot(p.vx, p.vy, p.vz);
        _sh.x = p.x; _sh.y = p.y; _sh.z = p.z; _sh.vx = p.vx; _sh.vy = p.vy; _sh.vz = p.vz;
        shellStep(_sh, p.shell.drag, h);
        p.vx = _sh.vx; p.vy = _sh.vy; p.vz = _sh.vz;
        const nx = _sh.x, ny = _sh.y, nz = _sh.z;
        // entities
        let best: { e: Ent; hit: ReturnType<typeof segHitEnt> } | null = null;
        for (const e of this.ents.values()) {
          if (!e.alive || e.id === p.shooter || e.team === p.team) continue;
          const hit = segHitEnt(e, p.x, p.y, p.z, nx, ny, nz, isAir(e.def.cls) ? 0.8 : 0);
          if (hit && (!best || hit.t < best.hit!.t)) best = { e, hit };
        }
        // world
        const wt = this.w.raycast(p.x, p.y, p.z, nx, ny, nz, 8);
        const water = ny < 0 && this.w.heightAt(nx, nz) < 0;
        if (best && (wt < 0 || best.hit!.t <= wt)) {
          const hp = new Vector3(p.x + (nx - p.x) * best.hit!.t, p.y + (ny - p.y) * best.hit!.t, p.z + (nz - p.z) * best.hit!.t);
          this.projectileHit(p, best.e, best.hit!, hp, v);
          alive = false;
        } else if (wt >= 0) {
          const hx = p.x + (nx - p.x) * wt, hy = p.y + (ny - p.y) * wt, hz = p.z + (nz - p.z) * wt;
          this.explodeAt(p, hx, hy, hz, this.w.pointInBuilding(hx, hy + 0.5, hz) ? 'building' : 'ground');
          alive = false;
        } else if (water) {
          const f = p.y / Math.max(1e-6, p.y - ny);
          this.explodeAt(p, p.x + (nx - p.x) * f, 0, p.z + (nz - p.z) * f, 'water');
          alive = false;
        } else { p.x = nx; p.y = ny; p.z = nz; }
      }
      if (alive) keep.push(p);
    }
    this.proj = keep;
  }

  projectileHit(p: Projectile, e: Ent, hit: NonNullable<ReturnType<typeof segHitEnt>>, at: Vector3, v: number) {
    const sh = p.shell;
    // kinetic penetration falls off with velocity loss
    const penMul = sh.type === 'APFSDS' || sh.type === 'APDS' || sh.type === 'AP' || sh.type === 'bullet' ? clamp(v / sh.vel, 0.4, 1) ** 1.3 : 1;
    if (this.t < e.protectUntil) { this.event({ k: 'hit', p: v3(at), r: 'protected', s: 0, tgt: e.id, by: p.shooter }); return; }
    const res = resolveImpact(e, hit, sh.pen * penMul, sh.dmg, sh.type, this.rnd, p.mul);
    const big = sh.type === 'AP' || sh.type === 'HE' && p.fromShip ? 2 : sh.type === 'bullet' || sh.type === 'HEI' || sh.type === 'APDS' ? 0 : 1;
    // ships: which surface took it (deck, belt or superstructure) and where in hull coordinates, so the client
    // can show the matching effect and leave a damage mark on the drawn hull
    const navalHit = isNaval(e.def.cls) ? { su: hit.part === 'superstructure' || hit.part === 'gunhouse' ? 'super' : hit.ny > 0.5 ? 'deck' : 'belt', l: [r2(hit.lx), r2(hit.ly), r2(hit.lz)], ty: sh.type, sh: sh.id } : { ty: sh.type };
    this.event({ k: 'hit', p: v3(at), r: res.result, s: big, tgt: e.id, by: p.shooter, m: res.modules, d: Math.round(res.dmg), ...navalHit });
    this.noteDamage(e, p.shooter, res.dmg);
    if (sh.radius > 2 && (sh.type === 'HE' || sh.type === 'HESH' || sh.type === 'HEI')) this.splash(at.x, at.y, at.z, sh.radius, sh.dmg * 0.4, sh.pen * 0.4, p.shooter, p.team, e.id);
    if (res.ammoRack) this.kill(e, p.shooter, 'ammo detonation');
    else if (e.hp <= 0) this.kill(e, p.shooter, 'destroyed');
  }

  explodeAt(p: Projectile, x: number, y: number, z: number, surface: string) {
    const sh = p.shell;
    const size = p.fromShip ? (sh.type === 'AP' || sh.type === 'HE' ? 2 : 1) : sh.type === 'bullet' || sh.type === 'HEI' || sh.type === 'APDS' ? 0 : 1;
    if (size > 0 || this.rnd() < 0.15) this.event({ k: 'imp', p: [r2(x), r2(y), r2(z)], s: size, w: surface, ...(p.fromShip ? { sh: sh.id } : {}) });
    if (sh.radius > 0.5) this.splash(x, y, z, sh.radius, sh.dmg * 0.6, sh.pen * 0.35, p.shooter, p.team, -1);
  }

  splash(x: number, y: number, z: number, radius: number, dmg: number, pen: number, shooter: number, team: number, skip: number) {
    for (const e of this.ents.values()) {
      if (!e.alive || e.id === skip || e.team === team) continue;
      const d = Math.hypot(e.s.x - x, e.s.y - y, e.s.z - z) - e.def.size * 0.35;
      const f = blastFactor(Math.max(0, d), radius);
      if (f <= 0) continue;
      if (this.t < e.protectUntil) continue;
      let dealt = dmg * f;
      if (isGround(e.def.cls) || e.kind === 'site') {
        // blasts only hurt armoured vehicles if they overmatch the top armour
        const top = e.def.armor?.top ?? 20;
        dealt = pen * (0.5 + f) > top ? dealt * 0.6 : dealt * 0.05;
        if (pen * f > top && this.rnd() < 0.3) { e.mods.tracks = 0; }
      } else if (isNaval(e.def.cls)) dealt *= 0.5;
      if (dealt < 0.5) continue;
      this.damageRaw(e, dealt, shooter, 'blast');
      this.event({ k: 'hit', p: [r2(e.s.x), r2(e.s.y + 2), r2(e.s.z)], r: 'hit', s: 0, tgt: e.id, by: shooter, d: Math.round(dealt), blast: 1 });
    }
  }

  /**
   * Nuclear detonation (game rules): a fireball and blast out to the weapon's radius that hurts every side, the
   * launcher and its own team included, and destroys missiles in flight inside it.
   */
  nukeBlast(x: number, y: number, z: number, m: Missile) {
    const sp = m.spec, R = sp.radius;
    this.event({ k: 'nuke', p: [r2(x), r2(y), r2(z)], r: R, s: m.shooter, mid: m.id });
    for (const e of [...this.ents.values()]) {
      if (!e.alive || this.t < e.protectUntil) continue;
      const d = Math.max(0, Math.hypot(e.s.x - x, e.s.y - y, e.s.z - z) - e.def.size * 0.35);
      if (d >= R) continue;
      const f = 1 - Math.pow(d / R, 1.5);
      let dealt = sp.dmg * f;
      // armoured vehicles are sealed against the blast and fallout (NBC protection): most of them survive
      if (isGround(e.def.cls) || e.kind === 'site') dealt *= 0.3;
      else if (isNaval(e.def.cls)) dealt *= 0.7;
      if (dealt < 1) continue;
      this.damageRaw(e, dealt, m.shooter, sp.name);
      this.event({ k: 'hit', p: [r2(e.s.x), r2(e.s.y + 2), r2(e.s.z)], r: 'hit', s: 0, tgt: e.id, by: m.shooter, d: Math.round(dealt), blast: 1 });
    }
    for (const o of this.miss) if (o !== m && o.hp > 0 && Math.hypot(o.x - x, o.y - y, o.z - z) < R) o.hp = 0;
    this.airfieldHit(x, z, m.team, R);
  }

  /**
   * A bomb (or a nuclear burst of radius nuke) landing on the other team's airfield: runway, apron and hangars.
   * Bombs within 4 s of each other are one run; two runs, or one nuclear burst over it, put it out of action and
   * end the match for the attacker.
   */
  airfieldHit(x: number, z: number, team: number, nuke = 0) {
    if (!this.strikeOn || this.state !== 'playing' || this.afDown >= 0) return;
    for (const af of this.w.airfields) {
      if (af.team === team) continue;
      const dx = x - af.x, dz = z - af.z, ux = Math.sin(af.heading), uz = Math.cos(af.heading);
      const along = dx * ux + dz * uz, across = dx * uz - dz * ux;
      // runway plus the apron and hangars on its right (across from -80 to +300 m)
      const inside = nuke > 0 ? Math.hypot(Math.max(0, Math.abs(along) - af.length / 2), Math.max(0, Math.abs(across - 110) - 190)) < nuke * 0.6
        : onAirfieldBox(af, x, z);
      if (!inside) continue;
      if (!nuke && this.t - this.afLast[af.team] < 4) return;
      this.afLast[af.team] = this.t;
      this.afHits[af.team] = nuke ? this.airfieldNeed : this.afHits[af.team] + 1;
      this.event({ k: 'afhit', team: af.team, n: this.afHits[af.team], nuke: nuke ? 1 : 0, p: [r2(x), 0, r2(z)] });
      if (this.afHits[af.team] >= this.airfieldNeed) {
        this.afDown = af.team;
        this.state = 'ended'; this.endAt = this.t + 20;
        this.result = { winner: 1 - af.team, tickets: this.tickets.slice(), rc: 'airfield', reason: 'Airfield destroyed', players: this.playerInfo() };
        this.out(-1, { t: 'end', ...this.result });
      }
      return;
    }
  }

  damageRaw(e: Ent, dmg: number, by: number, cause: string) {
    if (!e.alive) return;
    e.hp -= dmg;
    if (e.comp.length) { const i = this.rng.int(0, 2); e.comp[i] -= dmg; }
    this.noteDamage(e, by, dmg);
    if (e.hp <= 0) this.kill(e, by, cause);
  }

  noteDamage(e: Ent, by: number, dmg: number) {
    if (by < 0 || dmg <= 0) return;
    const shooter = this.ents.get(by);
    if (!shooter || shooter.team === e.team) return;
    e.lastDamager = by; e.lastDamageTime = this.t;
    e.damagers.set(by, (e.damagers.get(by) ?? 0) + dmg);
  }

  // -------------------------------------------------------------------------------- missiles
  launchMissile(e: Ent, spec: MissileSpec, target: number, drop: boolean, slot?: Extract<Slot, { kind: 'missile' }>) {
    if (spec.nuke) { e.nukeAboard = false; this.event({ k: 'nukeAway', e: e.id, team: e.team }); }
    const s = e.s;
    let o: Vector3, d: Vector3, speed: number;
    if (isAir(e.def.cls)) {
      const f = forwardOf(s.q, new Vector3()), up = upOf(s.q, new Vector3());
      o = e.pos().addScaledVector(up, -1.4);
      d = f;
      speed = s.speed + (drop || (!spec.dumb && spec.motor>0) ? 0 : 15);
    } else if (isNaval(e.def.cls)) {
      const at = slot?.at ?? [0, e.def.shape.H + 2, e.def.size * 0.25];
      o = e.pos().add(new Vector3(at[0], at[1] + 1.5, at[2]).applyQuaternion(s.q));
      if (slot?.vls) d = new Vector3(0, 1, 0);
      else {
        // canister launchers fire angled out over the side toward the target
        const tgt = this.ents.get(target);
        const b = tgt ? Math.atan2(tgt.s.x - o.x, tgt.s.z - o.z) : s.yaw;
        d = new Vector3(Math.sin(b) * 0.85, 0.5, Math.cos(b) * 0.85).normalize();
      }
      speed = 60;
    } else {
      o = turretWorld(s, e.def);
      d = gunDir(s);
      const right = new Vector3(Math.cos(s.yaw + s.ty), 0, -Math.sin(s.yaw + s.ty));
      o.addScaledVector(right, (this.rnd() < 0.5 ? -1 : 1) * 1.1).add(new Vector3(0, 0.6, 0));
      if (spec.guidance === 'lockon') d.y += 0.25; // soft launch upward for top attack
      d.normalize();
      speed = 60;
    }
    const tgt = this.ents.get(target);
    const m: Missile = { id: this.nextId++, spec, shooter: e.id, team: e.team, x: o.x, y: o.y, z: o.z, dx: d.x, dy: d.y, dz: d.z, speed, target, age: 0, hp: spec.size * 20 * (penAids(spec)?.hard ?? 1), px: s.ax, py: s.ay, pz: s.az, lost: false, decoyed: false, phase: d.y > 0.9 ? 1 : 0, tm: -1, run: 0 };
    if (isAir(e.def.cls) && !drop && !spec.dumb && spec.motor>0 && spec.guidance!=='torp' && spec.guidance!=='gbu') {
      // The snapshot carries signed motor time. Separation follows aircraft attitude even in a bank.
      m.age=-.34;
      m.separation=upOf(s.q,new Vector3()).multiplyScalar(-5);
      m.separation.y-=s.sink||0;
    }
    if (spec.guidance === 'gbu') { m.dx = s.vx; m.dy = s.vy; m.dz = s.vz; m.speed = Math.max(1, Math.hypot(s.vx, s.vy, s.vz)); const l = m.speed; m.dx /= l; m.dy /= l; m.dz /= l; }
    this.miss.push(m);
    this.event({ k: 'msl', id: m.id, s: e.id, sp: spec.id, g: spec.guidance });
    if (tgt && spec.guidance !== 'gbu' && spec.guidance !== 'saclos') tgt.mws = Math.max(tgt.mws, 2);
  }

  stepMissiles(dt: number) {
    const keep: Missile[] = [];
    for (const m of this.miss) {
      m.age += dt;
      const sp = m.spec;
      if (sp.guidance === 'torp') { if (this.stepTorpedo(m, dt)) keep.push(m); continue; }
      if (m.hp <= 0) { this.event({ k: 'boom', p: [r2(m.x), r2(m.y), r2(m.z)], s: 0, air: 1, mid: m.id }); continue; }
      if(m.separation){
        const v=m.separation,h=Math.min(dt,Math.max(0,dt-m.age));
        m.x+=(m.dx*m.speed+v.x)*h;
        m.y+=(m.dy*m.speed+v.y-4.905*h)*h;
        m.z+=(m.dz*m.speed+v.z)*h;
        v.y-=9.81*h;
        if(m.y<=Math.max(0,this.w.heightAt(m.x,m.z)))continue;
        if(m.age>=-1e-8){m.age=0;m.separation=undefined;}
        keep.push(m);continue;
      }
      const shooter = this.ents.get(m.shooter);
      let tgt = m.lost ? undefined : this.ents.get(m.target);
      if (tgt && !tgt.alive) tgt = undefined;
      // interceptors chasing a missile
      let tmm: Missile | undefined;
      if (m.tm >= 0) {
        tmm = this.miss.find((x) => x.id === m.tm && x.hp > 0);
        if (!tmm) { m.tm = -1; m.lost = true; }
      }
      const aids = penAids(sp);
      if (sp.soft && tgt && softKill(this, m, tgt)) tgt = undefined;
      const tdist = tgt && !tmm ? Math.hypot(tgt.s.x - m.x, tgt.s.y - m.y, tgt.s.z - m.z) : 1e9;
      if (aids && tgt && tdist < aids.sprintAt) m.sprint = true;
      // speed model
      if (m.sprint && aids) {
        // terminal sprint: the boost stage kicks in for the last few kilometres, even after the cruise motor is out
        const top = clamp(sp.speed * aids.sprint, sp.speed, 950);
        m.speed = Math.min(top, m.speed + 220 * dt);
      } else if (sp.guidance === 'gbu') {
        m.speed = Math.max(60, m.speed + (-m.dy * 9.81 - m.speed * m.speed * 0.00002) * dt);
      } else if (m.age < sp.motor) {
        // the motor accelerates the missile up to its rated speed; a missile launched faster than that (from a fast
        // jet) keeps the speed it inherited while the motor burns instead of being cut to the rated figure
        if (m.speed < sp.speed) m.speed = Math.min(sp.speed, m.speed + sp.speed * 1.4 * dt);
      }
      else m.speed = Math.max(0, m.speed - (m.speed * 0.05 + m.dy * 9.81) * dt);
      // guidance target point
      let gx: number | null = null, gy = 0, gz = 0;
      if (sp.guidance === 'saclos') {
        if (shooter && shooter.alive && (shooter.mods.launcher ?? 1) > 0) {
          const o = turretWorld(shooter.s, shooter.def);
          const dir = new Vector3(shooter.s.ax - o.x, shooter.s.ay - o.y, shooter.s.az - o.z).normalize();
          const along = Math.hypot(m.x - o.x, m.y - o.y, m.z - o.z) + 60;
          gx = o.x + dir.x * along; gy = o.y + dir.y * along; gz = o.z + dir.z * along;
        }
      } else if (tmm) {
        const dist = Math.hypot(tmm.x - m.x, tmm.y - m.y, tmm.z - m.z);
        const tgo = clamp(dist / Math.max(150, m.speed + tmm.speed), 0, 4);
        gx = tmm.x + tmm.dx * tmm.speed * tgo; gy = tmm.y + tmm.dy * tmm.speed * tgo; gz = tmm.z + tmm.dz * tmm.speed * tgo;
        if (m.phase === 1 && m.age < 0.8) { gx = m.x; gy = m.y + 200; gz = m.z; }
        // proximity fuse on the closest approach during this step: interceptor and target close at up to ~1.8 km/s,
        // tens of metres per step, so checking only the distance at the start of the step let interceptors fly
        // straight through their fuse radius between two steps (and made the result depend on the step rate)
        // both measured from the start of the step: a target updated earlier in this step is taken back to where it
        // was, and its real displacement (weave included) is used instead of a prediction
        const moved = tmm.upd === this.tick;
        const t0x = moved ? tmm.ox! : tmm.x, t0y = moved ? tmm.oy! : tmm.y, t0z = moved ? tmm.oz! : tmm.z;
        const tvx = moved ? (tmm.x - t0x) / dt : tmm.dx * tmm.speed, tvy = moved ? (tmm.y - t0y) / dt : tmm.dy * tmm.speed, tvz = moved ? (tmm.z - t0z) / dt : tmm.dz * tmm.speed;
        const rx = t0x - m.x, ry = t0y - m.y, rz = t0z - m.z;
        const vx = tvx - m.dx * m.speed, vy = tvy - m.dy * m.speed, vz = tvz - m.dz * m.speed;
        const vv = vx * vx + vy * vy + vz * vz;
        const tca = vv > 1e-6 ? clamp(-(rx * vx + ry * vy + rz * vz) / vv, 0, dt) : 0;
        const closest = Math.hypot(rx + vx * tca, ry + vy * tca, rz + vz * tca);
        if (closest < sp.radius * 1.1) {
          // proximity fuse: a hit kills the incoming missile, but evasive weaving and onboard jamming lower the odds
          const ta = penAids(tmm.spec);
          const pk = ta ? 0.9 * (1 - 0.5 * (tmm.ev ?? 0)) * (1 - ta.ecm) * (shooter?.adSat ?? 1) : 1;
          if (this.rnd() < pk) {
            tmm.hp = 0;
            this.event({ k: 'ciwskill', mid: tmm.id, by: m.shooter, sam: 1 });
          } else this.event({ k: 'sammiss', mid: tmm.id, by: m.shooter });
          this.event({ k: 'boom', p: [r2(m.x), r2(m.y), r2(m.z)], s: 0, air: 1, mid: m.id });
          continue;
        }
      } else if (tgt) {
        const tv = tgt.vel(new Vector3());
        const dist = Math.hypot(tgt.s.x - m.x, tgt.s.y - m.y, tgt.s.z - m.z);
        const tgo = clamp(dist / Math.max(100, m.speed), 0, 6);
        gx = tgt.s.x + tv.x * tgo; gy = tgt.s.y + tv.y * tgo + (isAir(tgt.def.cls) ? 0 : 1.5); gz = tgt.s.z + tv.z * tgo;
        if (sp.guidance === 'ashm' && dist > 1500) {
          // terrain following looks one and two seconds ahead so the missile climbs over islands in time
          const la = m.speed, gh = Math.max(this.w.heightAt(m.x, m.z), this.w.heightAt(m.x + m.dx * la, m.z + m.dz * la), this.w.heightAt(m.x + m.dx * la * 2, m.z + m.dz * la * 2));
          const cruise = Math.max(aids?.skim ?? 10, gh + (aids?.skim ?? 10) + 4);
          const alt = m.y - cruise;
          if (alt > 30) {
            // high after launch (VLS or from an aircraft): dive down toward sea-skimming height first
            const hd = Math.hypot(gx - m.x, gz - m.z) || 1, ahead = Math.max(300, alt * 1.5);
            gx = m.x + (gx - m.x) / hd * ahead; gz = m.z + (gz - m.z) / hd * ahead;
          }
          gy = cruise;
        }
        if (sp.guidance === 'lockon' && dist > 250) gy = Math.max(gy + Math.min(160, dist * 0.18), this.w.heightAt(m.x, m.z) + 60);
        if (sp.guidance === 'sam' && m.phase === 1 && m.age < 1.2) { gx = m.x; gy = m.y + 200; gz = m.z; }
        // laser / CIWS-killable radar missiles drift when the shooter's radar is destroyed
      } else if (m.bait) [gx, gy, gz] = m.bait;
      else if (sp.guidance === 'gbu' && !sp.dumb) { gx = m.px; gy = m.py; gz = m.pz; }
      if (gx !== null) {
        const want = new Vector3(gx - m.x, gy - m.y, gz - m.z).normalize();
        const cur = new Vector3(m.dx, m.dy, m.dz);
        const ang = Math.acos(clamp(cur.dot(want), -1, 1));
        // anti-ship missiles pitch over hard after launch to get down to sea-skimming height quickly
        const settle = sp.guidance === 'ashm' && !m.sprint && m.y - Math.max(0, this.w.heightAt(m.x, m.z)) > 20 ? 3 : 1;
        const turn = sp.turn * settle * clamp(m.speed / Math.max(200, sp.speed * 0.6), 0.25, 1.2) * dt;
        if (ang > 1e-4) {
          const f = Math.min(1, turn / ang);
          cur.lerp(want, f).normalize();
          m.dx = cur.x; m.dy = cur.y; m.dz = cur.z;
        }
        // seeker gimbal limit: beyond ~80 degrees off-boresight the lock is lost
        if ((tgt || tmm) && ang > 1.4 && m.age > 1.5 && sp.guidance !== 'sam') m.lost = true;
      }
      if (sp.guidance === 'gbu' && gx === null) { m.dy -= 9.81 * dt / Math.max(60, m.speed); const l = Math.hypot(m.dx, m.dy, m.dz); m.dx /= l; m.dy /= l; m.dz /= l; }
      let nx = m.x + m.dx * m.speed * dt, ny = m.y + m.dy * m.speed * dt, nz = m.z + m.dz * m.speed * dt;
      // terminal weave: a sideways (and for anti-ship missiles slightly vertical) snaking run that fades out in the
      // last few hundred metres so the missile still lands on the target
      m.ev = 0;
      if (aids && m.sprint && aids.weave > 0 && tgt) {
        const fade = clamp((tdist - 150) / 450, 0, 1);
        // evasion credit against defences follows the weave actually flown (a barely weaving sprinter gets little)
        m.ev = fade * clamp(aids.weave / 26, 0, 1);
        const w = 2.4, ph = m.age * w + m.id * 1.7;
        const lat = aids.weave * w * Math.cos(ph) * fade * dt;
        const hl = Math.hypot(m.dx, m.dz) || 1;
        nx += (m.dz / hl) * lat; nz += (-m.dx / hl) * lat;
        if (sp.guidance === 'ashm') ny = Math.max(ny + aids.weave * 0.15 * w * Math.cos(ph * 1.3) * fade * dt, this.w.heightAt(nx, nz) + 2.5, 2.5);
      }
      let boom = false;
      // nuclear weapons air-burst about 400 m above the ground (or on impact if they meet anything first)
      if (sp.nuke && m.hp > 0) {
        const gh0 = Math.max(0, this.w.heightAt(nx, nz));
        const near = [...this.ents.values()].some((e) => e.alive && e.id !== m.shooter && Math.hypot(e.s.x - nx, e.s.y - ny, e.s.z - nz) < 60);
        if ((m.age > 2 && ny - gh0 < 420) || ny <= gh0 + 5 || near) { this.nukeBlast(nx, Math.max(ny, gh0 + 30), nz, m); continue; }
      }
      // proximity / impact with entities
      for (const e of this.ents.values()) {
        if (!e.alive || e.team === m.team) continue;
        const airT = isAir(e.def.cls) || e.kind === 'drone';
        if (airT && sp.targets !== 'air' && sp.targets !== 'any') continue;
        const prox = airT && sp.targets === 'air' ? sp.radius * 0.7 : 0.5;
        const hit = segHitEnt(e, m.x, m.y, m.z, nx, ny, nz, prox);
        if (hit) {
          const at = new Vector3(m.x + (nx - m.x) * hit.t, m.y + (ny - m.y) * hit.t, m.z + (nz - m.z) * hit.t);
          if (this.t >= e.protectUntil) {
            const top = sp.guidance === 'lockon' ? { ...hit, nx: 0, ny: 1, nz: 0, dx: 0, dy: -1, dz: 0 } : hit;
            const res = resolveImpact(e, top, sp.pen, sp.dmg, 'missile', this.rnd);
            // where engines can stop, a missile that does not bring the aircraft down has always found an engine
            if (this.engines && isAir(e.def.cls) && !res.modules.includes('engine')) { e.engineHits++; res.modules.push('engine'); }
            this.noteDamage(e, m.shooter, res.dmg);
            this.event({ k: 'hit', p: v3(at), r: res.result, s: 1, tgt: e.id, by: m.shooter, m: res.modules, d: Math.round(res.dmg) });
            if (res.ammoRack || e.hp <= 0) this.kill(e, m.shooter, sp.name);
          }
          this.event({ k: 'boom', p: v3(at), s: sp.dmg > 500 ? 2 : 1, air: airT ? 1 : 0, mid: m.id });
          this.splash(at.x, at.y, at.z, sp.radius, sp.dmg * 0.35, sp.pen * 0.1, m.shooter, m.team, e.id);
          if (sp.guidance === 'gbu') this.airfieldHit(at.x, at.z, m.team);
          boom = true; break;
        }
      }
      if (!boom) {
        const gh = this.w.heightAt(nx, nz);
        const groundHit = ny < Math.max(gh, sp.guidance === 'ashm' ? -1 : 0) || (ny < 0 && gh < 0) || this.w.pointInBuilding(nx, ny, nz);
        if (groundHit) {
          this.event({ k: 'boom', p: [r2(nx), r2(Math.max(ny, gh, 0)), r2(nz)], s: sp.dmg > 500 ? 2 : 1, w: gh < 0 && ny <= 0.5 ? 1 : 0, mid: m.id });
          this.splash(nx, Math.max(ny, gh), nz, sp.radius, sp.dmg * 0.7, sp.pen * 0.2, m.shooter, m.team, -1);
          if (sp.guidance === 'gbu') this.airfieldHit(nx, nz, m.team);
          boom = true;
        }
      }
      // an interceptor whose target is gone self-destructs instead of flying on into the sky
      if (!boom && (m.age > sp.life || (m.speed < 90 && m.age > sp.motor && sp.guidance !== 'gbu') || m.hp <= 0 || (sp.guidance === 'sam' && m.lost && m.tm < 0 && m.target < 0))) {
        this.event({ k: 'boom', p: [r2(nx), r2(ny), r2(nz)], s: 0, air: 1, mid: m.id });
        boom = true;
      }
      if (boom) continue;
      m.upd = this.tick; m.ox = m.x; m.oy = m.y; m.oz = m.z;
      m.x = nx; m.y = ny; m.z = nz;
      if (tgt && sp.guidance !== 'gbu' && sp.guidance !== 'saclos') tgt.mws = Math.max(tgt.mws, 0.4);
      keep.push(m);
    }
    this.miss = keep;
  }

  /** Torpedoes run just under the surface; after arming, the acoustic seeker turns them toward the nearest enemy ship in its cone. */
  stepTorpedo(m: Missile, dt: number): boolean {
    const sp = m.spec;
    m.speed = Math.min(sp.speed, m.speed + sp.speed * 0.5 * dt);
    const step = m.speed * dt;
    m.run += step;
    if (m.run > 450) {
      let tgt = this.ents.get(m.target);
      const inCone = (t: Ent) => {
        const dx = t.s.x - m.x, dz = t.s.z - m.z, d = Math.hypot(dx, dz);
        return d < 2600 && (dx * m.dx + dz * m.dz) / Math.max(1, d) > Math.cos(sp.cone);
      };
      if (!tgt || !tgt.alive || !inCone(tgt)) {
        tgt = undefined;
        let bd = 1e9;
        for (const t of this.ents.values()) {
          if (!t.alive || t.team === m.team || !isNaval(t.def.cls) || !inCone(t)) continue;
          const d = Math.hypot(t.s.x - m.x, t.s.z - m.z);
          if (d < bd) { bd = d; tgt = t; }
        }
      }
      if (tgt) {
        const d = Math.hypot(tgt.s.x - m.x, tgt.s.z - m.z);
        const tgo = d / Math.max(10, m.speed);
        const gx = tgt.s.x + tgt.s.vx * tgo, gz = tgt.s.z + tgt.s.vz * tgo;
        const want = Math.atan2(gx - m.x, gz - m.z), cur = Math.atan2(m.dx, m.dz);
        const a = cur + clamp(wrapAngle(want - cur), -sp.turn * dt, sp.turn * dt);
        m.dx = Math.sin(a); m.dz = Math.cos(a);
        m.target = tgt.id;
        tgt.tws = Math.max(tgt.tws, 1);
      }
    }
    const nx = m.x + m.dx * step, nz = m.z + m.dz * step, ny = -2.5;
    for (const e of this.ents.values()) {
      if (!e.alive || e.team === m.team || !isNaval(e.def.cls)) continue;
      const hit = segHitEnt(e, m.x, ny, m.z, nx, ny, nz, 1.5);
      if (!hit) continue;
      const at = new Vector3(m.x + (nx - m.x) * hit.t, 0, m.z + (nz - m.z) * hit.t);
      if (this.t >= e.protectUntil) {
        const res = resolveImpact(e, hit, sp.pen, sp.dmg, 'torpedo', this.rnd);
        this.noteDamage(e, m.shooter, res.dmg);
        this.event({ k: 'hit', p: v3(at), r: res.result, s: 2, tgt: e.id, by: m.shooter, m: res.modules, d: Math.round(res.dmg), torp: 1 });
        if (res.ammoRack || e.hp <= 0) this.kill(e, m.shooter, sp.name);
      }
      this.event({ k: 'boom', p: v3(at), s: 2, w: 1, mid: m.id, torp: 1 });
      return false;
    }
    if (this.w.heightAt(nx, nz) > -4 || m.run > sp.range || !this.w.inBounds(nx, nz, 0)) {
      this.event({ k: 'boom', p: [r2(nx), 0, r2(nz)], s: 1, w: 1, mid: m.id, torp: 1 });
      return false;
    }
    m.x = nx; m.y = ny; m.z = nz;
    return true;
  }

  // -------------------------------------------------------------------------------- lasers & point defence
  fireLaser(e: Ent, slot: Extract<VehicleDef['weapons'][number], { kind: 'laser' }>, dt: number) {
    const L = e.laser!;
    L.firing = true;
    L.heat += slot.heatRate * dt;
    L.power = Math.max(0, L.power - slot.drain * dt);
    if (L.heat >= 1) { L.heat = 1; L.overheated = true; this.event({ k: 'overheat', e: e.id }); }
    const o = turretWorld(e.s, e.def).add(new Vector3(0, 0.8, 0));
    let dir = new Vector3(e.s.ax - o.x, e.s.ay - o.y, e.s.az - o.z).normalize();
    // tracking assist: snap to the selected target or a missile close to the beam axis
    let best: { kind: 'ent' | 'msl'; id: number; x: number; y: number; z: number; d: number } | null = null;
    const consider = (kind: 'ent' | 'msl', id: number, x: number, y: number, z: number) => {
      const vx = x - o.x, vy = y - o.y, vz = z - o.z, d = Math.hypot(vx, vy, vz);
      if (d > slot.range * 1.15 || d < 5) return;
      const ang = Math.acos(clamp((vx * dir.x + vy * dir.y + vz * dir.z) / d, -1, 1));
      const tol = kind === 'msl' ? 0.09 : id === e.lockTarget ? 0.12 : 0.035;
      if (ang < tol && (!best || d < best.d)) best = { kind, id, x, y, z, d };
    };
    // torpedoes run under water, out of a beam's reach (threatsFor leaves them out for ships too)
    for (const m of this.miss) if (m.team !== e.team && m.spec.guidance !== 'torp') consider('msl', m.id, m.x, m.y, m.z);
    for (const t of this.ents.values()) if (t.alive && t.team !== e.team && (isAir(t.def.cls) || t.kind === 'drone')) consider('ent', t.id, t.s.x, t.s.y, t.s.z);
    let end = o.clone().addScaledVector(dir, slot.range);
    const prevTarget = L.target;
    L.target = -1;
    const b = best as { kind: 'ent' | 'msl'; id: number; x: number; y: number; z: number; d: number } | null;
    if (b) { end.set(b.x, b.y, b.z); dir = end.clone().sub(o).normalize(); }
    // obstruction
    const t = this.w.raycast(o.x, o.y, o.z, end.x, end.y, end.z, 20);
    if (t >= 0) { end = o.clone().lerp(end, t); L.tx = end.x; L.ty = end.y; L.tz = end.z; L.onTarget = 0; return; }
    L.tx = end.x; L.ty = end.y; L.tz = end.z;
    if (!b) { L.onTarget = 0; return; }
    // effectiveness
    let eff = this.w.def.env.laserWeather;
    for (const s of this.smokes) if (segPointDist2(o.x, o.y, o.z, end.x, end.y, end.z, s.x, s.y, s.z) < s.r * s.r) eff *= 0.15;
    const frac = b.d / slot.range;
    eff *= frac > 1 ? 0 : 1 - frac * frac * 0.65;
    if (b.id !== prevTarget) L.onTarget = 0;
    L.target = b.id;
    L.onTarget += dt;
    const dwell = 1 + Math.min(1, L.onTarget / 2.5); // heating a spot builds up damage
    const dmg = slot.dps * eff * dwell * dt;
    if (b.kind === 'msl') {
      const m = this.miss.find((mm) => mm.id === b.id);
      if (m) { m.hp -= dmg * 1.6; if (m.hp <= 0) this.event({ k: 'laserkill', mid: m.id, by: e.id }); }
    } else {
      const tg = this.ents.get(b.id);
      if (tg) {
        tg.laserWarn = Math.max(tg.laserWarn, 0.6);
        if (this.t >= tg.protectUntil) {
          const mult = tg.kind === 'drone' ? 2.5 : 1;
          this.damageRaw(tg, dmg * mult, e.id, 'laser');
          if (tg.alive && this.rnd() < dt * 0.15) { tg.mods.control = Math.max(0, (tg.mods.control ?? 1) - 0.5); }
        }
      }
    }
  }

  /** Incoming threats a ship's air defence can engage, scored by its priority setting. */
  threatsFor(e: Ent): Threat[] {
    const out: Threat[] = [];
    const pri = e.adPri;
    for (const m of this.miss) {
      if (m.team === e.team || m.hp <= 0 || m.spec.guidance === 'torp') continue;
      // anti-ship and anti-surface weapons, or anything homing on this ship
      if (m.spec.targets === 'air' && m.target !== e.id) continue;
      const dx = m.x - e.s.x, dy = m.y - e.s.y, dz = m.z - e.s.z, d = Math.hypot(dx, dy, dz);
      if (d > 11000) continue;
      // sea skimmers stay under the radar horizon until they are about 5 km out
      if (d > 5000 && m.spec.guidance === 'ashm' && m.y - Math.max(0, this.w.heightAt(m.x, m.z)) < 45) continue;
      const closing = -(dx * m.dx + dy * m.dy + dz * m.dz) / Math.max(1, d);
      const score = 120 + (m.target === e.id ? 60 : 0) + closing * 30 - d / 120 + (pri === 1 ? 200 : pri === 2 ? -120 : 0);
      out.push({ kind: 'msl', id: m.id, x: m.x, y: m.y, z: m.z, vx: m.dx * m.speed, vy: m.dy * m.speed, vz: m.dz * m.speed, score, m, taken: 0 });
    }
    for (const t of this.ents.values()) {
      if (!t.alive || t.team === e.team || !(isAir(t.def.cls) || t.kind === 'drone')) continue;
      const d = Math.hypot(t.s.x - e.s.x, t.s.y - e.s.y, t.s.z - e.s.z);
      if (d > 11000) continue;
      const score = 70 - d / 160 + (pri === 2 ? 200 : 0);
      out.push({ kind: 'ent', id: t.id, x: t.s.x, y: t.s.y, z: t.s.z, vx: t.s.vx, vy: t.s.vy, vz: t.s.vz, score, e: t, taken: 0 });
    }
    out.sort((a, b2) => b2.score - a.score);
    return out;
  }

  /** Air-defence systems on ships: automatic engagement and manual control, per mount. */
  autoDefense(e: Ent, dt: number) {
    e.adFire.length = 0;
    if (!isNaval(e.def.cls)) return;
    // many strike missiles inbound at once split the fire-control radars and crews
    let inbound = 0;
    for (const m of this.miss) if (m.target === e.id && m.team !== e.team && penAids(m.spec) && Math.hypot(m.x - e.s.x, m.z - e.s.z) < 6000) inbound++;
    e.adSat = Math.max(0.7, 1 / (1 + 0.07 * Math.max(0, inbound - 1)));
    let threats: Threat[] | null = null;
    const p = this.players.get(e.owner);
    const human = !!p && !p.bot;
    e.wpn.forEach((w, i) => {
      if (w.slot.kind !== 'ad') return;
      const slot = w.slot;
      const sys = AD_SYSTEMS[slot.sys];
      // cooling, recharging and magazine reloads run all the time
      for (const mr of w.mt) {
        mr.firing = false;
        mr.heat = Math.max(0, mr.heat - (sys.coolRate ?? 0.1) * dt);
        if (mr.over && mr.heat < 0.35) mr.over = false;
        if (sys.type === 'laser') mr.power = Math.min(1, mr.power + (sys.recharge ?? 0.05) * dt);
        if (mr.reloadUntil && this.t >= mr.reloadUntil) { mr.reloadUntil = 0; mr.mag = Math.min(sys.mag ?? 0, Math.floor(w.ammo / Math.max(1, w.mt.length))); }
      }
      const manual = human && w.held;
      // Shared passive-action budget only in a solo game. Cooldowns above
      // keep advancing while a button is off duty.
      const auto = !manual && (e.adAuto || !human) && (this.localArcade?.passive(e,i) ?? true);
      if (!manual && !auto) { for (const mr of w.mt) mr.tgt = -1; return; }
      threats ??= this.threatsFor(e);
      let manualTgt: Threat | null = null;
      let aimDir: Vector3 | null = null;
      if (manual) {
        aimDir = new Vector3(e.s.ax - e.s.x, e.s.ay - (e.s.y + 15), e.s.az - e.s.z).normalize();
        manualTgt = this.manualThreat(e, threats, aimDir, sys.range);
        if (!manualTgt && sys.type === 'missile') this.blocked(e, i, 'notgt');
      }
      slot.mounts.forEach((mt, k) => this.runMount(e, w, i, sys, mt, w.mt[k], k, dt, manual ? (manualTgt ? [manualTgt] : []) : threats!, manual, aimDir));
    });
  }

  /** Manual designation: the locked aircraft, or the threat closest to the crosshair. */
  manualThreat(e: Ent, threats: Threat[], dir: Vector3, range: number): Threat | null {
    const lk = threats.find((t) => t.kind === 'ent' && t.id === e.lockTarget);
    if (lk) return lk;
    let best: Threat | null = null, bestA = 0.14;
    for (const t of threats) {
      const dx = t.x - e.s.x, dy = t.y - (e.s.y + 15), dz = t.z - e.s.z, d = Math.hypot(dx, dy, dz);
      if (d > range * 1.05) continue;
      const a = Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / Math.max(1, d), -1, 1));
      if (a < bestA) { bestA = a; best = t; }
    }
    return best;
  }

  runMount(e: Ent, w: WeaponRT, si: number, sys: typeof AD_SYSTEMS[string], mt: AdSlot['mounts'][number], mr: MountRT, k: number, dt: number, threats: Threat[], manual: boolean, aimDir: Vector3 | null) {
    const s = e.s;
    const P = new Vector3(mt.x, mt.y, mt.z).applyQuaternion(s.q).add(e.pos());
    const inArc = (x: number, z: number) => Math.abs(wrapAngle(Math.atan2(x - P.x, z - P.z) - s.yaw - mt.facing)) <= mt.arc;
    // choose a target: in range, inside this mount's firing arc, not blocked by terrain or buildings
    let tgt: Threat | null = null;
    for (const t of threats) {
      const d = Math.hypot(t.x - P.x, t.y - P.y, t.z - P.z);
      if (d > sys.range || d < sys.minRange) continue;
      if (!inArc(t.x, t.z)) continue;
      if (sys.type === 'missile') {
        // do not waste interceptors on a threat that already has one on the way from this ship
        const chasing = this.miss.filter((m) => m.shooter === e.id && (t.kind === 'msl' ? m.tm === t.id : m.target === t.id)).length;
        if (chasing >= (t.kind === 'msl' ? 1 : 2)) continue;
        // guidance channels: each launcher can only steer a few interceptors at once, so a big salvo saturates it
        if (t.kind === 'msl' && this.miss.filter((m) => m.shooter === e.id && m.tm >= 0 && m.spec === sys.missile).length >= SAM_CHANNELS * w.mt.length) break;
      }
      if (this.losBlocked(P.x, P.y, P.z, t.x, t.y, t.z, false)) continue;
      // spread mounts over several threats: each mount already on a threat lowers its appeal
      const eff = t.score - t.taken * 25 - (mr.tgt === (t.kind === 'msl' ? -1000 - t.id : t.id) ? -15 : 0);
      if (!tgt || eff > tgt.score - tgt.taken * 25) tgt = t;
    }
    let tx: number, ty: number, tz: number;
    if (tgt) {
      tgt.taken++; tx = tgt.x; ty = tgt.y; tz = tgt.z;
      // switching to a new target restarts fire-control settling (saturation: a mount cannot jump between threats for free)
      const id = tgt.kind === 'msl' ? -1000 - tgt.id : tgt.id;
      if (mr.tgt !== id) mr.dwell = 0;
      mr.tgt = id;
    }
    else if (manual && aimDir && sys.type !== 'missile') {
      // free fire along the crosshair when nothing is designated
      tx = P.x + aimDir.x * sys.range; ty = P.y + aimDir.y * sys.range; tz = P.z + aimDir.z * sys.range;
      if (!inArc(tx, tz)) { this.blocked(e, si, 'arc'); return; }
      mr.tgt = -1;
    } else { mr.tgt = -1; mr.dwell = 0; return; }
    // slew the mount
    const want = wrapAngle(Math.atan2(tx - P.x, tz - P.z) - s.yaw);
    const tr = sys.track * dt * ((e.mods.radar ?? 1) <= 0 ? 0.5 : 1);
    const err = wrapAngle(want - mr.yaw);
    mr.yaw = wrapAngle(mr.yaw + clamp(err, -tr, tr));
    if (Math.abs(wrapAngle(want - mr.yaw)) > (sys.type === 'missile' ? 0.35 : 0.07)) return;
    const d = Math.hypot(tx - P.x, ty - P.y, tz - P.z);
    if (sys.type === 'gun') {
      if (mr.over) { if (manual) this.blocked(e, si, 'heat'); return; }
      if (mr.mag <= 0 || w.ammo <= 0) {
        if (!mr.reloadUntil && w.ammo > 0) mr.reloadUntil = this.t + (sys.magReload ?? 20);
        if (manual) this.blocked(e, si, w.ammo > 0 ? 'reload' : 'ammo');
        return;
      }
      const rounds = Math.min(mr.mag, (sys.rof ?? 50) * dt);
      mr.mag -= rounds; w.ammo -= rounds;
      mr.heat += (sys.heatRate ?? 0.1) * dt;
      if (mr.heat >= 1) { mr.heat = 1; mr.over = true; }
      mr.firing = true; mr.tx = tx; mr.ty = ty; mr.tz = tz;
      e.adFire.push(si, k, r1(tx), r1(ty), r1(tz));
      if (!tgt) {
        // visible stream of rounds that can still hit an aircraft flying through it
        mr.nextShot -= dt;
        if (mr.nextShot <= 0) {
          mr.nextShot = 0.06;
          const dir = new Vector3(tx - P.x, ty - P.y, tz - P.z).normalize();
          const shell: ShellSpec = { id: 'ad' + sys.id, name: sys.name, type: 'HEI', vel: 1100, pen: 20, dmg: (sys.dmg ?? 1) * 2.2, radius: 1.5, drag: 0.001, tracer: sys.tracer };
          this.spawnProjectile(e, P.clone().addScaledVector(dir, 3), dir, shell, 0.006, null, false, (sys.rof ?? 50) * 0.06 * 0.25);
        }
        return;
      }
      const rangeF = clamp(1.15 - d / sys.range, 0.15, 1);
      const spd = Math.hypot(tgt.vx, tgt.vy, tgt.vz);
      const pHit = sys.accuracy * rangeF * (tgt.kind === 'msl' ? clamp(1.25 - spd / 1400, 0.45, 1) : clamp(1.4 - spd / 320, 0.3, 1) * sys.vsAir);
      const ta = tgt.m ? penAids(tgt.m.spec) : null;
      mr.dwell += dt;
      const settle = clamp(mr.dwell / CIWS_SETTLE, 0.25, 1);
      const dmg = rounds * (sys.dmg ?? 1) * pHit * settle * (ta ? (1 - 0.25 * (tgt.m!.ev ?? 0)) * (1 - 0.4 * ta.ecm) : 1);
      if (tgt.m) { tgt.m.hp -= dmg; if (tgt.m.hp <= 0 && tgt.m.hp + dmg > 0) this.event({ k: 'ciwskill', mid: tgt.m.id, by: e.id, w: si }); }
      else if (tgt.e && this.t >= tgt.e.protectUntil) this.damageRaw(tgt.e, dmg * 0.55, e.id, 'flak');
    } else if (sys.type === 'missile') {
      if (!tgt) return;
      if (this.t < mr.nextShot) return;
      if (mr.mag <= 0 || w.ammo <= 0) { if (manual) this.blocked(e, si, 'ammo'); return; }
      const spec = sys.missile!;
      const vls = sys.track > 50;
      const dir = vls ? new Vector3(0, 1, 0) : new Vector3(tx - P.x, ty - P.y + d * 0.15, tz - P.z).normalize();
      const m: Missile = { id: this.nextId++, spec, shooter: e.id, team: e.team, x: P.x, y: P.y + 1.5, z: P.z, dx: dir.x, dy: dir.y, dz: dir.z, speed: 80, target: tgt.kind === 'ent' ? tgt.id : -1, age: 0, hp: spec.size * 20, px: tx, py: ty, pz: tz, lost: false, decoyed: false, phase: vls ? 1 : 0, tm: tgt.kind === 'msl' ? tgt.id : -1, run: 0 };
      this.miss.push(m);
      this.event({ k: 'msl', id: m.id, s: e.id, sp: spec.id, g: 'sam', ad: 1 });
      if (tgt.e) { tgt.e.mws = Math.max(tgt.e.mws, 2); }
      mr.mag--; w.ammo--;
      mr.nextShot = this.t + (sys.gap ?? 0.8);
      mr.firing = true;
    } else {
      // laser: heat and power limited, weaker in smoke, haze and at long range
      if (mr.over || mr.power < 0.03) { if (manual) this.blocked(e, si, mr.over ? 'heat' : 'power'); return; }
      mr.heat += (sys.heatRate ?? 0.12) * dt; mr.power = Math.max(0, mr.power - (sys.drain ?? 0.1) * dt - (sys.recharge ?? 0.05) * dt);
      if (mr.heat >= 1) { mr.heat = 1; mr.over = true; this.blocked(e, si, 'heat'); }
      mr.firing = true; mr.tx = tx; mr.ty = ty; mr.tz = tz;
      e.adFire.push(si, k, r1(tx), r1(ty), r1(tz));
      if (!tgt) { mr.dwell = 0; return; }
      let eff = this.w.def.env.laserWeather;
      for (const sm of this.smokes) if (segPointDist2(P.x, P.y, P.z, tx, ty, tz, sm.x, sm.y, sm.z) < sm.r * sm.r) eff *= 0.15;
      const frac = d / sys.range;
      eff *= 1 - frac * frac * 0.65;
      mr.dwell += dt;
      const dmg = (sys.dps ?? 30) * eff * (1 + Math.min(1, mr.dwell / 2.5)) * dt;
      if (tgt.m) { const ld = dmg * 1.6 * (1 - 0.5 * (penAids(tgt.m.spec)?.ecm ?? 0)); tgt.m.hp -= ld; if (tgt.m.hp <= 0 && tgt.m.hp + ld > 0) this.event({ k: 'laserkill', mid: tgt.m.id, by: e.id, w: si }); }
      else if (tgt.e && this.t >= tgt.e.protectUntil) { tgt.e.laserWarn = Math.max(tgt.e.laserWarn, 0.6); this.damageRaw(tgt.e, dmg * (tgt.e.kind === 'drone' ? 2.5 : 1), e.id, 'laser'); }
    }
  }

  // -------------------------------------------------------------------------------- drones
  spawnDrones(dt: number) {
    if ((this.opts.mode !== 'combined' && this.opts.mode !== 'ground') || this.opts.front) return;
    for (let team = 0; team < 2; team++) {
      this.droneTimer[team] -= dt;
      if (this.droneTimer[team] > 0) continue;
      this.droneTimer[team] = 45;
      const count = [...this.ents.values()].filter((e) => e.kind === 'drone' && e.team === team && e.alive).length;
      if (count >= 2) continue;
      const sp = this.w.spawns[team].ground[0];
      if (!sp) continue;
      const e = this.addEnt(DRONE, 'drone', team, -1, sp.x, this.w.heightAt(sp.x, sp.z) + 250, sp.z, sp.heading);
      e.s.speed = 50; e.s.gear = false; e.s.thr = 0.9;
      e.brain = { kind: 'drone' };
    }
  }

  // -------------------------------------------------------------------------------- kills & scoring
  kill(e: Ent, by: number, cause: string) {
    if (!e.alive) return;
    e.alive = false; e.destroyedAt = this.t; e.hp = 0;
    e.s.speed = isAir(e.def.cls) ? e.s.speed : 0;
    let killerEnt = by >= 0 ? this.ents.get(by) : undefined;
    if ((!killerEnt || killerEnt.team === e.team) && e.lastDamager >= 0 && this.t - e.lastDamageTime < 25) killerEnt = this.ents.get(e.lastDamager);
    const victimP = this.players.get(e.owner);
    const killerP = killerEnt ? this.players.get(killerEnt.owner) : undefined;
    if (victimP && victimP.ent === e) {
      victimP.deaths++; victimP.respawnAt = this.t + (victimP.bot ? this.rng.range(6, 12) : 5);
      victimP.ent = null;
    }
    if (killerP && killerEnt && killerEnt.team !== e.team && e.kind !== 'drone') { killerP.kills++; killerP.score += 100 + (KILL_VALUE[e.def.cls] ?? 3) * 10; }
    else if (killerP && e.kind === 'drone') killerP.score += 30;
    for (const [id] of e.damagers) {
      if (killerEnt && id === killerEnt.id) continue;
      const a = this.ents.get(id); const ap = a ? this.players.get(a.owner) : undefined;
      if (ap && a!.team !== e.team) { ap.assists++; ap.score += 40; }
    }
    const val = e.kind === 'veh' ? KILL_VALUE[e.def.cls] ?? 3 : e.kind === 'site' ? 5 : 0;
    if (val) this.tickets[e.team] = Math.max(0, this.tickets[e.team] - val);
    if (e.striker) { e.striker = false; this.strikeNext[e.team] = this.t + this.rng.range(90, 140); }
    // a nuclear strike aircraft lost with its weapon still aboard costs its team most of its victory points
    if (e.nukeAboard) {
      e.nukeAboard = false;
      const before = this.tickets[e.team];
      this.tickets[e.team] = Math.floor(before * NUKE_LOSS_KEEP);
      this.event({ k: 'nukeLost', team: e.team, lost: before - this.tickets[e.team] });
    }
    const kname = killerEnt ? this.players.get(killerEnt.owner)?.name ?? (killerEnt.kind === 'site' ? 'Laser site' : killerEnt.kind === 'drone' ? 'Drone' : '?') : '';
    const vname = victimP?.name ?? (e.kind === 'site' ? (e.team === 0 ? 'Blue' : 'Red') + ' laser site' : e.kind === 'drone' ? 'Drone' : '?');
    this.event({ k: 'kill', ke: killerEnt?.id ?? -1, ve: e.id, kn: kname, vn: vname, kt: killerEnt?.team ?? -1, vt: e.team, kv: killerEnt?.def.name ?? '', vv: e.def.name, c: cause, kp: killerP?.id ?? 0, vp: victimP?.id ?? 0, ...(killerEnt?.look ? { kl: killerEnt.look } : {}), ...(e.look ? { vl: e.look } : {}) });
    // going back to the hangar by choice is not a loss to show: no explosion
    if (cause !== 'self') this.event({ k: 'boom', p: v3(e.pos()), s: isNaval(e.def.cls) ? 3 : 2, air: isAir(e.def.cls) && !e.s.onGround ? 1 : 0, dead: e.id });
    this.playersDirty = true;
  }

  stepCaptures(dt: number) {
    if (!this.caps.length) return;
    for (const c of this.caps) {
      const n = [0, 0];
      for (const e of this.ents.values()) {
        if (!e.alive || e.kind !== 'veh') continue;
        const ok = c.kind === 'sea' ? isNaval(e.def.cls) : this.opts.mode === 'air' ? isAir(e.def.cls) && e.s.y - this.w.heightAt(e.s.x, e.s.z) < AIR_ZONE_CEILING : isGround(e.def.cls);
        if (!ok) continue;
        if (Math.hypot(e.s.x - c.x, e.s.z - c.z) < c.r) n[e.team]++;
      }
      c.contested = n[0] > 0 && n[1] > 0;
      const diff = n[1] - n[0];
      if (diff === 0) continue;
      const rate = (c.kind === 'sea' ? 0.04 : 0.08) * Math.min(3, Math.abs(diff)) * dt * Math.sign(diff);
      const before = c.prog;
      c.prog = clamp(c.prog + rate, -1, 1);
      if (Math.sign(before) !== Math.sign(c.prog) && before !== 0 && c.owner !== -1) { c.owner = -1; this.event({ k: 'cap', id: c.id, team: -1 }); }
      const newOwner = c.prog <= -1 ? 0 : c.prog >= 1 ? 1 : c.owner;
      if (newOwner !== c.owner && (c.prog <= -1 || c.prog >= 1)) {
        c.owner = newOwner;
        this.event({ k: 'cap', id: c.id, team: newOwner, name: c.name });
        for (const e of this.ents.values()) {
          if (e.alive && e.team === newOwner && Math.hypot(e.s.x - c.x, e.s.z - c.z) < c.r) { const p = this.players.get(e.owner); if (p) { p.caps++; p.score += 80; } }
        }
        this.playersDirty = true;
      }
    }
    this.bleedTimer += dt;
    if (this.bleedTimer >= 3) {
      this.bleedTimer = 0;
      const own = [0, 0];
      for (const c of this.caps) if (c.owner >= 0) own[c.owner]++;
      if (own[0] > own[1]) this.tickets[1] = Math.max(0, this.tickets[1] - (own[0] - own[1]) * 2);
      if (own[1] > own[0]) this.tickets[0] = Math.max(0, this.tickets[0] - (own[1] - own[0]) * 2);
    }
  }

  checkEnd() {
    const timeUp = this.t >= this.opts.timeLimit;
    if (this.tickets[0] > 0 && this.tickets[1] > 0 && !timeUp) return;
    const winner = this.tickets[0] === this.tickets[1] ? -1 : this.tickets[0] > this.tickets[1] ? 0 : 1;
    this.state = 'ended'; this.endAt = this.t + 20;
    this.result = { winner, tickets: this.tickets.slice(), rc: timeUp ? 'time' : 'tickets', reason: timeUp ? 'Time limit reached' : 'Tickets depleted', players: this.playerInfo() };
    this.out(-1, { t: 'end', ...this.result });
  }

  // -------------------------------------------------------------------------------- snapshots
  flush() {
    const ents: any[] = [];
    for (const e of this.ents.values()) {
      const s = e.s;
      let flags = 0;
      if (e.alive) flags |= F.alive;
      if (s.gear) flags |= F.gear; if (s.ab) flags |= F.ab; if (s.onGround) flags |= F.ground; if (s.brk && !s.onGround) flags |= F.brake;
      if (e.fire > 0) flags |= F.fire;
      if (e.laser?.firing) flags |= F.laser;
      if (e.gunFiring & 1) flags |= F.gun0; if (e.gunFiring & 2) flags |= F.gun1; if (e.adFire.length) flags |= F.ciws;
      if (this.t < e.protectUntil) flags |= F.protect;
      if (e.flood.some((f) => f > 0.02)) flags |= F.flood;
      if (e.repairing || e.serviceProgress > 0) flags |= F.repair;
      flags |= e.landRepair.flags();
      if (e.hp < e.maxHp * 0.5) flags |= F.damaged;
      if (e.hp < e.maxHp * 0.25) flags |= F.lowHp;
      const extra = e.laser?.firing ? [r2(e.laser.tx), r2(e.laser.ty), r2(e.laser.tz)] : e.autoTarget ? e.autoTarget.map(r2) : 0;
      ents.push([e.id, VID_INDEX[e.def.id], e.team, r2(s.x), r2(s.y), r2(s.z), r4(s.q.x), r4(s.q.y), r4(s.q.z), r4(s.q.w), r2(s.speed), r3(s.ty), r3(s.tp), r1(s.ax), r1(s.ay), r1(s.az), r2(s.thr), r2(s.cp), r2(s.cr), r2(s.cy), flags, Math.round(clamp(e.hp / e.maxHp, 0, 1) * 255), extra, e.owner, e.ad.length ? adCode(e.ad) : 0, e.adFire.length ? e.adFire.slice() : 0, skinIndex(e.def, e.skin), e.storeCode(), isAir(e.def.cls) ? [r1(s.vx), r1(s.vy), r1(s.vz)] : 0, isAir(e.def.cls) && e.def.tvc && s.nzp !== undefined ? [r3(s.nzp), r3(s.nzy ?? 0)] : 0]);
    }
    const ms = this.miss.map((m) => [m.id, r2(m.x), r2(m.y), r2(m.z), r3(m.dx), r3(m.dy), r3(m.dz), r1(m.speed), m.team, m.spec.id, m.target, r3(m.age)]);
    const caps = this.caps.map((c) => [c.id, c.owner, r2(c.prog), c.contested ? 1 : 0]);
    const ev = this.ev; this.ev = [];
    const smokes = this.smokes.map((s) => [r1(s.x), r1(s.y), r1(s.z), s.r, r1(s.until - this.t)]);
    for (const p of this.players.values()) {
      if (p.bot || !p.connected) continue;
      this.out(p.id, { t: 'snap', st: r2(this.t), e: ents, m: ms, c: caps, tk: this.tickets, af: this.strikeOn ? this.afHits : undefined, tl: Math.max(0, Math.round(this.opts.timeLimit - this.t)), ev, sm: this.tick % 20 === 0 ? smokes : undefined, me: this.privateFor(p) });
    }
  }

  privateFor(p: MatchPlayer) {
    const e = p.ent;
    if (!e) return { ent: -1, wait: r1(Math.max(0, p.respawnAt - this.t)) };
    const warner = !this.radar || this.radar.hasWarner(e), sense = this.radar?.me(e, p.ws);
    return {
      ...(sense ? { rdr: sense.rdr, rdx: this.radar!.extra(e), rds: sense.rds } : {}), ...(e.eng ? { eng: e.eng.wire(e, this.t) } : {}),
      ent: e.id, hp: Math.round(e.hp), mh: e.maxHp, mods: e.mods, crew: e.crew, mc: e.maxCrew,
      am: e.wpn.map((w) => Math.floor(w.ammo)), rd: e.wpn.map((w) => w.ready), cd: e.wpn.map((w) => r1(Math.max(0, w.nextFire - this.t, w.reloadUntil ? w.reloadUntil - this.t : 0))),
      mn: e.wpn.map((w) => (w.mountNext.length ? w.mountNext.map((x) => r1(Math.max(0, x - this.t))) : 0)),
      sh: e.wpn.map((w) => w.shell), lk: [e.lockTarget, r2(e.lockProgress)], rwr: e.rwr > 0 && warner ? 1 : 0, mws: e.mws > 0 && warner ? 1 : 0, lw: e.laserWarn > 0 ? 1 : 0,
      las: e.laser ? [r2(e.laser.heat), r2(e.laser.power), e.laser.overheated ? 1 : 0, e.laser.target] : 0,
      svc: r2(e.serviceProgress), rep: e.repairing ? r1(e.repairUntil - this.t) : 0, rcd: r1(Math.max(0, e.repairCooldown - this.t)), fl: e.flares, sk: e.smoke, lr: e.landRepair.hud(),
      fd: e.flood.map(r2), cp: e.comp.map((c) => Math.round(c)), fire: e.fire > 0 ? 1 : 0, prot: this.t < e.protectUntil ? 1 : 0, oob: (e as any).oob ? r1(12 - (e as any).oob) : 0,
      // air-defence mounts per weapon: [max heat, overheated mounts, magazine fraction, longest reload, lowest power, firing mounts]
      ad: e.wpn.map((w) => {
        if (!w.mt.length) return 0;
        const sys = AD_SYSTEMS[(w.slot as AdSlot).sys];
        const per = sys.type === 'gun' ? sys.mag ?? 1 : sys.type === 'missile' ? sys.cells ?? 1 : 1;
        let heat = 0, over = 0, mag = 0, rl = 0, pw = 1, firing = 0;
        for (const m of w.mt) { heat = Math.max(heat, m.heat); over += m.over ? 1 : 0; mag += m.mag / per; rl = Math.max(rl, m.reloadUntil ? m.reloadUntil - this.t : 0); pw = Math.min(pw, m.power); firing += m.firing ? 1 : 0; }
        return [r2(heat), over, r2(mag / w.mt.length), r1(rl), r2(pw), firing];
      }),
      aa: [e.adAuto ? 1 : 0, e.adPri], tw: e.tws > 0 ? 1 : 0, lo: e.loadout, adl: e.ad, cl: e.customCode,
    };
  }
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r4 = (v: number) => Math.round(v * 10000) / 10000;
const v3 = (v: Vector3) => [r2(v.x), r2(v.y), r2(v.z)];
export { wrapAngle };
