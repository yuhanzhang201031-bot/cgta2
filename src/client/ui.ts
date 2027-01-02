import { hudLevel, hudLevelName, nextHudLevel } from './hudFocus';
import { sensorsOf } from '../shared/radar/specs';
import { engineRisk } from '../shared/engineOut';
import { isDuelAir } from '../shared/duelair';
import { duelLoadout } from './duelPlay';
import './duelWords';
import {showcaseWords} from './showcaseWords';
import {kurskWords} from './kurskWords';
import {airFrontCard,airFrontPage,airFrontRoom} from './airfrontBrief';
import type {AirFront} from '../shared/airfront';
import {animateAir} from './render/airanim';
import {shelfMarkup,bindShelf} from './missionShelf';
import { menuTitle } from './brand';
import {FORMAL_BASE,extraLook,formalAirframes,lookName,lookWords,readLook,saveLook} from './formalAirLooks';
import {airframeWords,startAirframeInspection} from './airframeInspection';
import {AirSeries,seriesWords} from './localAirSeries';
import {AIR_DUEL_HASH,airDuelWords} from './offlineAirDuel';
import {roadcutWords} from './desertRoadcutState';
import { ENCOUNTER_OPENING_CHOICES, openingPreset } from '../shared/encounterOpening';
import type {PracticeRegion} from './practiceFields';
import {tideWords} from './tideAirWords';
import {defaultServerUrl} from './net';
import {towerTitle,towerBrief} from './metroTowerWords';
import {groundLabel,districtTitle,districtBrief,offlineMissionsLabel} from './groundPractice';
import {localAircraft} from './flightRoster';
import {bindLobbyExhibit,lobbyExhibitIds} from './lobbyExhibit';
import {appearance,identity,sidebar} from './deck/identity';
import {softboxes,hangarLights} from './render/atelier';
import {openAirGroundStudy,airStudyName,airStudyActive} from './render/airGroundStudy';
// Menus and screens: main menu, server browser, room creation, hangar with a 3D preview,
// settings, respawn selection, in-battle menu, chat and the results screen.
import * as THREE from 'three';
import { BIG_MAPS, MAPS, MAP_BY_ID } from '../shared/maps';
import { probeBigMap } from './big/load';
import { Difficulty, MODE_CLASSES, Mode, Objective, RoomInfo, RoomOpts, TimeOfDay } from '../shared/protocol';
import { isWorkboat, offlineHull, roster } from '../shared/fleet';
import { TIMES_OF_DAY } from '../shared/daytime';
import { ALL_VEHICLES, VEHICLES, VClass, VehicleDef, isAir, isNaval, weaponsFor } from '../shared/vehicles';
import { audio } from './audio';
import { helpText } from './hud';
import { PRESETS, Preset, applyPreset, saveSettings, settings, isTouch } from './settings';
import { VModel, createModel, disposeModel } from './render/models';
import { openDock, dockName } from './dock';
import { openDeck, deckName, deckButton } from './deck/editor';
import { openDive, diveName } from './dive/mode';
import { VESSELS } from './render/register';
import { AD_CHOICES, AD_NONE, AD_SYSTEMS, adIncompatibility, adPowerUsed, adSummary, sanitizeAd } from '../shared/naval';
import { LANGS, Lang, getLang, setLang, t, td } from './i18n';
import { sanitizeSkin, skinsFor } from '../shared/skins';
import { isLivery, liveryGroup } from '../shared/liveries';
import { privateReady, privateOn, setPrivateOn, ownSkin, redeem, importBundle } from './privateSkin';
import { drawLiveryArt } from './render/liveryArt';
import { skinSwatch } from './render/skins';
import { TOP_MACH_ALT, atmosphere, gearHeight } from '../shared/physics';
import { AIR_STORES, Item, PLAN_ROLES, Plan, PlanRole, STORE_BY_ID, add as addItem, airframe, armedDef, assignStations, autoPlan, customWeapons, itemsCode, loadCost, lookLoadout, originsOf, planFromItems, planItems, planWhy, presetItems, setStationPlan, stationGroups, validLoadout, validPlan, whyNot } from '../shared/armory';
import { MissileRole, ROLES, StationKind, roleOf, storeInfo } from '../shared/missiles';
import { lookGun } from '../shared/lookGuns';

/** The custom armory loadout saved for an aircraft (validated; its first factory preset if none or invalid). */
export function customFor(def: VehicleDef): Item[] {
  const a = settings.armory[def.id];
  // a station-by-station plan wins; the 3D model then hangs every store where the player put it
  if (a?.plan && validPlan(def, a.plan)) { setStationPlan(def.id, a.plan); return planItems(def, a.plan); }
  const cur = a?.cur as Item[] | undefined;
  return cur && validLoadout(def, cur) ? cur.map((x) => [x[0], x[1]] as Item) : presetItems(def, 0);
}
/** Armory definition of any aircraft the player can pick: a roster jet, or an offline-only airframe. */
export const armoryDef = (id: string): VehicleDef | undefined => armedDef(id) ?? ALL_VEHICLES.find((v) => v.id === id && isAir(v.cls));
/** Loadout choice of an offline-only airframe: a preset index, or -1 for the player's own station plan. */
export const artLoadout = (id: string): number => { const d = armedDef(id), lo = settings.armory[id]?.lo ?? 0; return d && lo < (d.loadouts?.length ?? 0) ? lo : 0; };
/** Stores the player flies an aircraft with: the custom loadout (lineup loadout -1) or a factory preset. */
export const jetItems = (def: VehicleDef, lo: number): Item[] => (lo < 0 ? customFor(def) : presetItems(def, lo));

/** The saved paint scheme for a vehicle (falls back to its factory finish). */
export const skinFor = (def: VehicleDef) => sanitizeSkin(def, settings.skins[def.id]);

/** The saved (and locally validated) air-defence loadout for a ship. */
export function adLoadoutFor(def: VehicleDef): string[] {
  return sanitizeAd(def, settings.adLoadouts[def.id] ?? def.adDefault);
}
const MODERN_AD = new Set(AD_CHOICES);
/** Modern air-defence systems on a WWII hull that it never carried (its default fit counts as historical). */
const fictional = (def: VehicleDef, ids: string[]) => !!def.historic && ids.some((x) => MODERN_AD.has(x) && !(def.adDefault ?? []).includes(x));

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const nation = (n: string) => t('nat.' + n);
const CLASS_ORDER: VClass[] = ['jet', 'tank', 'atgm', 'laser', 'frigate', 'destroyer', 'cruiser', 'battleship'];
const clsLabel = (c: string) => t('cls.' + c);
const vName = (d: VehicleDef) => appearance(d,skinFor(d));
const vRole = (d: VehicleDef) => isNaval(d.cls)?sidebar(d):td(d.role);
/** 'Unbuilt design' tag for paper ships (Montana, H-39) */
const vTag = (d: VehicleDef) => offlineHull(d.id) ? ` <em class="unbuilt">${esc(t('fleet.local'))}</em>` : (d.unbuilt ? ` <em class="unbuilt">${esc(t('hg.unbuilt'))}</em>` : '');
const vDesc = (d: VehicleDef) => isNaval(d.cls)?identity(d):td(d.desc);
const paintNote = (skin:string) => skin==='carrier35'?t('hg.skinNote'):`${t('skind.' + skin)} ${t('hg.skinNote')}`;
/** Language picker used on the main menu and in settings. */
/** Localised map name (falls back to the map's own name). */
const mapName = (id: string) => td(MAP_BY_ID[id]?.name ?? id);
const langSelect = () => `<select id="lang" class="lang">${LANGS.map((l) => `<option value="${l.id}" ${l.id === getLang() ? 'selected' : ''}>${l.label}</option>`).join('')}</select>`;

export interface UiHost {
  startOnline(url: string): void;
  startFlightPractice(region?:PracticeRegion, initialVid?:string): void;
  startRotorPractice(mission?:boolean):void;
  startGroundPractice(district?:boolean):void;
  startMetroTower():Promise<void>;
  startMetroPort():void;
  startDesertRoadcut():void;
  startTideAir():void;
  startOffline(opts: RoomOpts, tutorial: boolean, fleet?: string[], opening?:number, returnToMissions?:boolean): void;
  send(msg: any): void;
  leaveBattle(): void;
  resumeGame(): void;
  spawn(vid: string, loadout: number, at: string, appearanceId?:string): void;
  chat(text: string): void;
  suicide(): void;
  applySettings(): void;
  connectionStatus(): string;
  inGame(): boolean;
  gameMode(): Mode | null;
  /** the tanks of my army in a period battle, else null */
  frontList?(): VehicleDef[] | null;
  /** Nuclear strike status of my team in the current match (null outside a match). */
  nukeStatus?(): { ok: boolean; need: number; lead: number } | null;
}

export function lineupFor(cls: VClass): { vid: string; loadout: number } {
  const l = settings.lineup[cls];
  if (l && ALL_VEHICLES.some((v) => v.id === l.vid)) return l;
  const v = ALL_VEHICLES.find((x) => x.cls === cls)!;
  return { vid: v.id, loadout: 0 };
}

function weaponSummary(def: VehicleDef, loadout: number) {
  const ws = isAir(def.cls) && def.loadouts && loadout < 0 ? customWeapons(def, customFor(def)) : weaponsFor(def, loadout, isNaval(def.cls) ? adLoadoutFor(def) : undefined);
  return ws.map((w) => {
    if (w.kind === 'ad') return `${w.mounts.length}× ${t('ads.' + w.sys)}${fictional(def, [w.sys]) ? ' *' : ''}`;
    if (w.kind === 'torpedo') return `${w.count}× ${td(w.name)}`;
    if (w.kind === 'missile' && (w.salvo ?? 1) > 1) return `${w.count}× ${td(w.name)} (${t('ui.salvo', { n: w.salvo! })})`;
    if (w.kind === 'missile' || w.kind === 'bomb') return `${w.count}× ${td(w.name)}`;
    if (w.kind === 'battery') return `${w.turrets.reduce((a, tt) => a + tt.barrels, 0)}× ${td(w.name)}`;
    if (w.kind === 'gun' && w.auto) return `${td(w.name)} (${t('ui.automatic')})`;
    return td(w.name);
  });
}

function statBars(def: VehicleDef) {
  const air = isAir(def.cls), naval = isNaval(def.cls);
  // jets: the listed top Mach and the same speed in km/h at the altitude it is rated at (TOP_MACH_ALT, 4 km), which is
  // what the HUD reads when the jet gets there in level flight with afterburner
  const speed = Math.round((air && def.mach ? def.mach * atmosphere(TOP_MACH_ALT).a : air ? def.abSpeed ?? def.maxSpeed : def.maxSpeed) * (naval ? 1.944 : 3.6));
  const rows: [string, string, number][] = [];
  rows.push([t('st.speed'), naval ? `${speed} ${t('u.kn')}` : air && def.mach ? `M${def.mach.toFixed(2)} · ${speed} km/h` : `${speed} km/h`, air ? speed / 2600 : naval ? speed / 36 : speed / 100]);
  rows.push([t('st.hp'), String(def.hp), naval ? def.hp / 32000 : air ? def.hp / 330 : def.hp / 1500]);
  if (def.armor) rows.push([naval ? t('st.belt') : t('st.armour'), `${naval ? def.armor.side : def.armor.turretFront} mm`, Math.min(1, (naval ? def.armor.side : def.armor.turretFront) / (naval ? 420 : 900))]);
  if (naval) rows.push([t('st.turn'), `${Math.round(def.turn * 1000)}`, Math.min(1, def.turn / 0.07)]);
  if (air) rows.push([t('st.roll'), `${Math.round((def.rollRate ?? 3) * 57)}°/s`, (def.rollRate ?? 3) / 4.5]);
  if (air && def.radar) rows.push([t('st.radar'), `${(def.radar / 1000).toFixed(1)} km`, def.radar / 12500]);
  const scan = air ? sensorsOf(def.id, def).radar : null; if (scan && scan.tracks) rows.push([t('st.scan'), `±${scan.halfAz}°`, scan.halfAz / 135]);
  const risk = air ? engineRisk(def.id) : null; if (risk) rows.push([t('st.risk'), t('st.risk.' + risk), { none: 0, low: 0.15, mid: 0.45, high: 1 }[risk]]);
  if (def.stealth) rows.push([t('st.stealth'), `${Math.round(def.stealth * 100)}%`, def.stealth]);
  return rows.map(([k, v, f]) => `<div class="stat"><span>${esc(k)}</span><div class="sbar"><i style="width:${Math.min(100, f * 100)}%"></i></div><b>${v}</b></div>`).join('');
}

/** Factory preset buttons plus the custom (armory) loadout and the armory button, for aircraft. */
function loadoutButtons(def: VehicleDef, lo: number, title = true) {
  if (!def.loadouts) return '';
  const air = isAir(def.cls);
  return `<div class="loadouts">${title ? `<b>${esc(t('hg.loadout'))}</b>` : ''}${def.loadouts.map((l, i) => `<button class="lo ${i === lo ? 'on' : ''}" data-i="${i}">${esc(td(l.name))}</button>`).join('')}${air ? `<button class="lo ${lo < 0 ? 'on' : ''}" data-i="-1">${esc(t('ar.custom'))}</button><button class="ar-edit">${esc(t('ar.edit'))}</button>` : ''}</div>`;
}

// ------------------------------------------------------------------------------------ 3D preview
export class Preview {
  private readonly rig=hangarLights();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.5, 5000);
  model: THREE.Object3D | null = null;
  vm: VModel | null = null;
  vid = ''; skin = ''; shown = '';
  size = 10;
  t = -2.6;
  auto = true;
  zoom = 1;
  tilt = .28;
  service={gear:true,canopy:false,bay:false};
  updateService?:()=>void;
  inspectionButtons(host:HTMLElement){
    const lang=getLang();
    const items=(['gear','canopy','bay'] as const).map((key,i)=>{
      const button=document.createElement('button');button.type='button';
      button.dataset.service=key;
      button.textContent=(lang==='zh-CN'?['起落架','座舱盖','弹舱']:lang==='ja'?['脚','風防','兵器庫']:['Gear','Canopy','Bay'])[i];
      button.onclick=()=>{
        this.service[key]=!this.service[key];this.auto=false;
        this.tilt=key==='canopy'?.18:-1.14;
        this.zoom=key==='canopy'?1.65:1.85;
        this.t=key==='canopy'?-1.2:-3.48;
        refresh();
      };
      host.appendChild(button);return {button,key};
    });
    const refresh=()=>{
      for(const {button,key} of items){
        const m=this.vm;
        button.hidden=m?.kind!=='air'||!(key==='gear'?m.gearParts.length:key==='bay'?m.bayDoors?.length:m.canopyHinge);
        button.setAttribute('aria-pressed',String(this.service[key]));
      }
    };
    refresh();return {refresh,buttons:items.filter(i=>!i.button.hidden).map(i=>i.button)};
  }
  resetView() { this.auto = true; this.zoom = 1; this.t = -2.6; this.tilt = .28; }
  constructor(renderer: THREE.WebGLRenderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const envScene=softboxes();
    this.scene.environment=pm.fromScene(envScene,.055).texture;
    for(const o of envScene.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]){
      o.geometry.dispose();o.material.dispose();
    }
    pm.dispose();
    this.scene.background = new THREE.Color(0x17202a);
    this.scene.fog = new THREE.Fog(0x17202a, 60, 900);
    this.scene.add(this.rig.sun,this.rig.edge,this.rig.bounce);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x29313a, roughness: 0.89, metalness: 0.08 }));
    floor.receiveShadow = true; this.scene.add(floor);
    const grid = new THREE.PolarGridHelper(380, 16, 12, 64, 0x2c3a48, 0x24303c); (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5; grid.position.y = 0.02; this.scene.add(grid);
  }

  show(vid: string, skin?: string) {
    const training=localAircraft[vid];
    const def = (training??VEHICLES[vid])!;
    const sk = sanitizeSkin(def, skin ?? settings.skins[vid]);
    // the private skin (privateSkin.ts) shows only here and on the player's own aircraft
    const shown = ownSkin(vid, sk) ?? sk;
    if (vid === this.vid && sk === this.skin && shown === this.shown) return;
    this.vid = vid; this.skin = sk; this.shown = shown;
    if (this.model) this.scene.remove(this.model);
    if (this.vm) disposeModel(this.vm);
    const m = createModel(vid, shown, false, !training);
    m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
    if (m.gear) m.gear.visible = true;
    m.flames.forEach((f) => (f.visible = false));
    if (m.turret) m.turret.rotation.y = 0.35;
    if (m.gun) m.gun.rotation.x = -0.06;
    const naval = isNaval(def.cls), air = isAir(def.cls);
    this.size = naval ? (VESSELS[vid]?.length??def.shape.L as number) : def.size;
    m.root.position.y = naval ? def.shape.draft + .45 : air ? gearHeight(def) : 0;
    this.rig.set(naval?'ship':air?'air':'ground',this.size);
    this.model = m.root; this.vm = m;
    this.service={gear:true,canopy:false,bay:false};
    if(!air&&this.tilt<0)this.resetView();
    this.updateService?.();
    // keep the fog well behind large ships so they are not dimmed
    (this.scene.fog as THREE.Fog).near = Math.max(60, this.size * 3); (this.scene.fog as THREE.Fog).far = Math.max(900, this.size * 9);
    if (m.setAd && def.adSlots) m.setAd(adLoadoutFor(def));
    this.scene.add(m.root);
  }
  /** Show a different air-defence fit on the previewed ship. */
  setAd(ids: string[]) { this.vm?.setAd?.(ids); }
  /** Hang a loadout on the previewed aircraft ('id:n,...'). */
  setStores(code: string) { this.vm?.setStores?.(code); }

  render(renderer: THREE.WebGLRenderer, dt: number, x: number, y: number, w: number, h: number) {
    if(this.vm?.kind==='air'){
      animateAir(this.vm,{cp:0,cr:0,cy:0,thr:0,engineOn:false,ab:false,gear:this.service.gear,ground:true,
        speed:0,stall:50,t:this.t,canopyOpen:this.service.canopy,showBay:this.service.bay},dt);
    }
    for(const o of this.scene.children)if(o!==this.model&&(o instanceof THREE.Mesh||o instanceof THREE.LineSegments))o.visible=this.tilt>=0;
    if (this.auto) this.t += dt;
    if (this.model) this.model.rotation.y = this.t * 0.25;
    const S = this.size;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // ships are long and low: frame them closer so turrets and superstructure read clearly
    const def=localAircraft[this.vid]??VEHICLES[this.vid];
    const naval=!!def&&isNaval(def.cls);
    const air = this.vm?.kind === 'air';
    const D = S * (naval ? 1.28 : air ? 1.38 : 1.75) * Math.max(1, (air ? 1.3 : 1.56) / this.camera.aspect) / this.zoom;
    const targetY = S * (naval ? .099 : .07);
    this.camera.position.set(Math.sin(.7)*D*Math.cos(this.tilt), targetY+D*Math.sin(this.tilt), Math.cos(.7)*D*Math.cos(this.tilt));
    this.camera.lookAt(0, targetY, 0);
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
  }
}

// ------------------------------------------------------------------------------------ UI
export class UI {
  root: HTMLElement;
  screen = '';
  rooms: RoomInfo[] = [];
  previewRect: HTMLElement | null = null;
  hangarCls: VClass = 'tank';
  hangarSel = '';
  private endAircraftView: ((focus?:boolean)=>void) | null = null;
  private airSeries: AirSeries | null = null;
  get hasAirSeries(){ return this.airSeries !== null; }
  private respawnTimer = 0;
  private respawnWait = 0;
  private respawnCls: VClass = 'tank';
  private respawnMode: Mode = 'combined';
  private respawnAt = '';
  private toastT = 0;
  private toastEl: HTMLElement;
  private overlayStack: string[] = [];

  constructor(root: HTMLElement, public host: UiHost, public preview: Preview) {
    this.root = root;
    this.toastEl = document.createElement('div'); this.toastEl.className = 'toast'; document.body.appendChild(this.toastEl);
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) audio.click(); audio.unlock(); });
  }

  toast(text: string, ms = 3500) {
    this.toastEl.textContent = text; this.toastEl.classList.add('on');
    clearTimeout(this.toastT); this.toastT = window.setTimeout(() => this.toastEl.classList.remove('on'), ms);
  }

  private set(html: string, cls: string) {
    this.endAircraftView?.(false);this.endAircraftView=null;
    this.root.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    this.root.style.display = 'block';
    // a new page starts at its top; redrawing the same page (a changed setting) keeps the place
    if (cls !== this.screen) this.root.scrollTop = 0;
    this.previewRect = this.root.querySelector('.preview');
    this.preview.resetView();
    if (cls === 'hangar-screen' && this.previewRect) this.orbitTools(this.previewRect);
    this.screen = cls;
  }
  hide() { this.endAircraftView?.(false);this.endAircraftView=null; this.root.innerHTML = ''; this.root.style.display = 'none'; this.previewRect = null; this.screen = ''; clearInterval(this.respawnTimer); }
  private $(sel: string) { return this.root.querySelector(sel) as HTMLElement; }
  private $$(sel: string) { return [...this.root.querySelectorAll(sel)] as HTMLElement[]; }
  private on(sel: string, ev: string, fn: (e: Event, el: HTMLElement) => void) { for (const el of this.$$(sel)) el.addEventListener(ev, (e) => fn(e, el)); }

  // ================================================================== main menu
  mainMenu() {
    this.set(`
      <div class="brand"><span class="sh-menu-credit">WINGS OF PEACE · CGTA WORKSHOP / ${esc((document.title??'').match(/\bV\d+\b/i)?.[0]??'')}</span><h1>${esc(menuTitle()[0])}<span>${esc(menuTitle()[1])}</span></h1><p>${esc(t('mm.tag'))}</p></div>
      <div class="menu-col sh-menu-board">
        <button class="big sh-first" id="b-missions"><span class="sh-first-index" aria-hidden="true">01</span>${esc(offlineMissionsLabel())}<span class="sh-first-arrow" aria-hidden="true">↗</span></button>
        <label class="field"><span>${esc(t('mm.callsign'))}</span><input id="name" maxlength="20" value="${esc(settings.name)}" autocomplete="off"></label>
        <button class="big primary" id="b-online">${esc(t('mm.online'))}</button>
        <div class="row2"><button class="big" id="b-offline">${esc(t('mm.offline'))}</button><button class="big" id="b-flight-practice">${esc(t('fp.title'))}</button></div>
        <div class="row2"><button class="big" id="b-hangar">${esc(t('mm.hangar'))}</button><button class="big" id="b-dock">${dockName()}</button></div>
        <div class="row2" id="cw-menu"><button class="big" id="b-loadout">${deckName()}</button><button class="big" id="b-airart">${airStudyName()}</button></div>
        <div class="row2"><a class="big" href="./exhibits/me262.html" data-historical-exhibit="me262">${getLang()==='zh-CN'?'历史航空展 · Me 262 燕子（仅观赏，不可驾驶）':getLang()==='ja'?'航空展示 · Me 262（観賞のみ・操縦不可）':'Air archive · Me 262 (view only, not flyable)'}</a>
          <a class="big" href="./exhibits/f4c.html" data-historical-exhibit="f4c">${getLang()==='zh-CN'?'历史航空展 · F-4C 鬼怪 II（仅观赏）':getLang()==='ja'?'航空展示 · F-4C（観賞のみ）':'Air archive · F-4C (view only)'}</a></div>
        <a class="big" href="./exhibits/archive.html" data-exhibit-archive>${getLang()==='zh-CN'?'历史装备图鉴 · 飞机与船舶（仅观赏）':getLang()==='ja'?'歴史装備図鑑 · 航空機と船舶（観賞のみ）':'Museum collection · aircraft & ships (view only)'}</a>
        <div class="row2"><button class="big" id="b-tut">${esc(t('mm.tutorial'))}</button><button class="big" id="b-dive">${diveName()}</button></div>
        <div class="row2"><button class="big" id="b-ground-practice">${esc(groundLabel())}</button><button class="big" id="b-rotor-practice">${esc(t('fp.rotor'))}</button></div>
        <div class="row2"><button id="b-settings">${esc(t('mm.settings'))}</button><button id="b-controls">${esc(t('mm.controls'))}</button></div>
        <div class="row2"><button id="b-fs" class="ghost">${esc(t('mm.fullscreen'))}</button><label class="langpick"><span>🌐</span>${langSelect()}</label></div>
      </div>
      <details class="sh-release-note">
        <summary>${getLang()==='zh-CN'?'V158 · 此前更新':getLang()==='ja'?'V158 · 過去の更新':'V158 · Earlier update'}</summary>
        <ul>
          <li>${getLang()==='zh-CN'?'正式离线空战从 18 款增至 40 款。新增 22 款有各自的机身，能在本场亲自操控，共用街机操控规则；不是新增 22 套飞行物理。':getLang()==='ja'?'オフライン空戦で選べる機体を18から40へ。追加22種は個別の外形モデルで同じアーケード操縦を使います。':'Select from 40 airframes in offline air matches, up from 18. The 22 added exteriors use shared arcade handling; they are not 22 separate flight simulations.'}</li>
          <li>${getLang()==='zh-CN'?'港区海堤步道有随身导览图；太平洋码头增添排水沟细节，Manta 训练机换上独立座舱仪表。':getLang()==='ja'?'港の遊歩道に案内図、太平洋の埠頭に排水溝の仕上げを追加。Manta練習機の計器盤も更新。':'Open the guide map on the port quay walk, see new Pacific wharf drainage details, and try the Manta trainer’s updated cockpit panel.'}</li>
        </ul>
      </details>
      <div class="foot">${esc(t('mm.foot'))}</div>
      <button id="b-credits" class="cr-corner">${getLang()==='zh-CN'?'开源与署名':getLang()==='ja'?'オープンソースとクレジット':'Open source & credits'}</button>`, 'main');
    this.bindLang(() => this.mainMenu());
    const nm = this.$('#name') as HTMLInputElement;
    nm.addEventListener('change', () => { settings.name = nm.value.trim().slice(0, 20) || settings.name; saveSettings(); });
    this.on('#b-online', 'click', () => { this.saveName(); this.browser(); });
    this.on('#b-offline', 'click', () => { this.saveName(); this.createRoom(true); });
    this.on('#b-missions','click',()=>this.offlineMissions());
    this.on('#b-ground-practice','click',()=>this.host.startGroundPractice());
    this.on('#b-rotor-practice','click',()=>this.host.startRotorPractice());
    this.on('#b-flight-practice', 'click', () => this.host.startFlightPractice());
    this.on('#b-hangar', 'click', () => this.hangar());
    this.on('#b-dock','click',()=>openDock());
    this.on('#b-loadout','click',()=>this.showDeck());
    this.on('#b-airart','click',()=>openAirGroundStudy());
    this.on('#b-dive','click',()=>openDive());
    this.on('#b-tut', 'click', () => { this.saveName(); this.tutorialMenu(); });
    this.on('#b-settings', 'click', () => this.settingsScreen(() => this.mainMenu()));
    // the credits list is loaded on demand; the button is only on the main menu, so it never covers flight controls
    this.on('#b-credits', 'click', () => { import('./credits/credits').then((m) => m.openCredits()); });
    this.on('#b-controls', 'click', () => this.controls(() => this.mainMenu()));
    this.on('#b-fs', 'click', () => import('./game').then((g) => g.toggleFullscreen()));
  }
  offlineMissions(returned?:string){
    this.airSeries=null;
    const coastTitle=getLang()==='zh-CN'?'双岛海线':getLang()==='ja'?'双島の海岸線':'Two Islands';
    const coastNote=t('islands.brief');
    this.set(`<h2>${esc(offlineMissionsLabel())}</h2>${shelfMarkup()}<div class="cards" id="mission-cards"><button id="b-air-duel" class="card"><b>${esc(airDuelWords().title)}</b><span>${esc(airDuelWords().brief)}</span></button><button id="b-kursk" class="card"><b>${esc(kurskWords().title)}</b><span>${esc(kurskWords().brief)}</span></button>${airFrontCard('b-britain','britain')}${airFrontCard('b-iwojima','iwojima')}<button id="b-showcase" class="card"><b>${esc(showcaseWords().title)}</b><span>${esc(showcaseWords().brief)}</span></button><button id="b-tide-air" class="card"><b>${esc(tideWords().title)}</b><span>${esc(tideWords().brief)}</span></button><button id="b-district-mission" class="card"><b>${esc(districtTitle())}</b><span>${esc(districtBrief())}</span></button><button id="b-tower-mission" class="card"><b>${esc(towerTitle())}</b><span>${esc(towerBrief())}</span></button><button id="b-metro-port" class="card"><b>${esc(t('mp.title'))}</b><span>${esc(t('mp.brief'))}</span></button><button id="b-pacific-landing" class="card"><b>${esc(t('fp.carrierEntry'))}</b><span>${esc(t('fp.carrierEntryBrief'))}</span></button><button id="b-two-islands" class="card"><b>${esc(coastTitle)}</b><span>${esc(coastNote)}</span></button><button id="b-desert-roadcut" class="card"><b>${esc(roadcutWords().title)}</b><span>${esc(roadcutWords().brief)}</span></button><button id="b-rotor-mission" class="card"><b>${esc(t('rotor.missionTitle'))}</b><span>${esc(t('rotor.missionBrief'))}</span></button></div><p id="two-islands-status" aria-live="polite"></p><div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'offline-missions');
    this.on('#b-air-duel','click',()=>this.offlineAirDuel());
    this.on('#b-kursk','click',()=>this.offlineKursk());
    this.on('#b-britain','click',()=>this.offlineAirFront('britain'));
    this.on('#b-iwojima','click',()=>this.offlineAirFront('iwojima'));
    this.on('#b-showcase','click',(_e,el)=>{import('./showcase').then(m=>m.openShowcase(()=>el.focus({preventScroll:true})));});
    this.on('#b-tide-air','click',()=>this.host.startTideAir());
    this.on('#b-rotor-mission','click',()=>this.host.startRotorPractice(true));
    this.on('#b-pacific-landing','click',()=>this.host.startFlightPractice('pacific','j15'));
    this.on('#b-district-mission','click',()=>this.host.startGroundPractice(true));
    this.on('#b-desert-roadcut','click',()=>this.host.startDesertRoadcut());
    this.on('#b-metro-port','click',()=>this.host.startMetroPort());
    this.on('#b-tower-mission','click',()=>void this.host.startMetroTower());
    this.on('#b-two-islands','click',async (_e,el)=>{
      const button=el as HTMLButtonElement, status=this.$('#two-islands-status');
      button.disabled=true;
      try{
        const {openTwoIslands}=await import('./missionArtifacts/twoIslands');
        if(!button.isConnected)return;
        openTwoIslands(button,{
          title:coastTitle,back:t('ui.back'),choose:t('islands.choose'),loading:t('islands.loading'),failed:t('islands.failed'),
          sizes:{'131':{title:t('islands.near'),note:t('islands.nearNote')},'500':{title:t('islands.far'),note:t('islands.farNote')}},
        });
      }
      catch{if(status)status.textContent=getLang()==='zh-CN'?'暂时打不开独立景观，请返回后再试。':
        getLang()==='ja'?'遊覧を開けません。もう一度お試しください。':'The separate landscape could not open. Try again.';}
      finally{button.disabled=false;}
    });
    this.on('#back','click',()=>{this.mainMenu();this.$('#b-missions')?.focus({preventScroll:true});});
    bindShelf(this.root,returned);
  }
  private saveName() { const nm = this.root.querySelector('#name') as HTMLInputElement | null; if (nm) { settings.name = nm.value.trim().slice(0, 20) || settings.name; saveSettings(); } }

  tutorialMenu() {
    this.set(`<h2>${esc(t('tu.title'))}</h2><p class="dim">${esc(t('tu.intro'))}</p>
      <div class="cards">
        <button class="card" data-m="ground"><b>${esc(t('tu.ground'))}</b><span>${esc(t('tu.groundD'))}</span></button>
        <button class="card" data-m="air"><b>${esc(t('tu.air'))}</b><span>${esc(t('tu.airD'))}</span></button>
        <button class="card" data-m="naval"><b>${esc(t('tu.naval'))}</b><span>${esc(t('tu.navalD'))}</span></button>
      </div><div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'tutorial');
    this.on('.card', 'click', (_e, el) => {
      const mode = el.dataset.m as Mode;
      this.host.startOffline({ name: t('tu.title'), map: mode === 'naval' ? 'pacific' : mode === 'air' ? 'desert' : 'desert', mode, objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: 3, bots: true, difficulty: 'easy', timeLimit: 1800 }, true);
    });
    this.on('#back', 'click', () => this.mainMenu());
  }

  // ================================================================== online browser
  browser() {
    const status = this.host.connectionStatus();
    this.set(`<h2>${esc(t('br.title'))}</h2>
      <div class="bar-row"><label class="field grow"><span>${esc(t('br.server'))}</span><input id="srv" placeholder="${esc(defaultServerUrl('')??t('br.endpointHint'))}" value="${esc(settings.server)}"></label><button id="connect">${esc(t(status === 'online' ? 'br.reconnect' : 'br.connect'))}</button><span class="conn ${status}" id="conn">${esc(t('cs.' + status))}</span></div>
      <div class="split">
        <div class="pane"><div class="pane-h"><b>${esc(t('br.public'))}</b><button id="refresh" class="small">${esc(t('br.refresh'))}</button></div><div id="rooms" class="rooms"><div class="dim">${esc(t('cs.connecting'))}</div></div></div>
        <div class="pane narrow"><b>${esc(t('br.joinCode'))}</b><div class="bar-row"><input id="code" maxlength="5" placeholder="ABCDE" class="code"><button id="join" class="primary">${esc(t('br.join'))}</button></div>
          <hr><button id="create" class="big primary">${esc(t('br.create'))}</button><p class="dim small">${esc(t('br.share'))}</p></div>
      </div>
      <details id="practice-exhibit" class="lobby-practice-exhibit">
        <summary>${esc(t('br.exhibit'))}</summary>
        <label class="field"><span>${esc(t('fp.aircraft'))}</span><select id="exhibit-plane">${lobbyExhibitIds.map(id=>`<option value="${id}">${esc(localAircraft[id].name)}</option>`).join('')}</select></label>
        <p class="dim">${esc(t('br.exhibitNote'))}</p>
        <div class="preview small" aria-hidden="true"></div>
      </details>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'browser');
    this.previewRect=null;
    bindLobbyExhibit(this.$('#practice-exhibit') as HTMLDetailsElement,this.$('#exhibit-plane') as HTMLSelectElement,
      this.preview,rect=>{this.previewRect=rect;},()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const doConnect = () => {
      const v=(this.$('#srv') as HTMLInputElement).value.trim(),available=!!defaultServerUrl(v);
      settings.server=v;saveSettings();
      for(const id of ['#refresh','#join','#create']) (this.$(id) as HTMLButtonElement).disabled=!available;
      this.$('#rooms').innerHTML=`<div class="dim" role="status">${esc(t(available?'cs.connecting':'br.notConfigured'))}</div>`;
      this.host.startOnline(v);
    };
    this.on('#connect', 'click', doConnect);
    this.on('#refresh', 'click', () => this.host.send({ t: 'list' }));
    this.on('#join', 'click', () => { const c = (this.$('#code') as HTMLInputElement).value.trim().toUpperCase(); if (c.length === 5) { this.host.send({ t: 'join', code: c }); this.toast(t('br.joining', { c })); } else this.toast(t('br.codeLen')); });
    (this.$('#code') as HTMLInputElement).addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') (this.$('#join') as HTMLButtonElement).click(); });
    this.on('#create', 'click', () => this.createRoom(false));
    this.on('#back', 'click', () => this.mainMenu());
    if (status !== 'online' && status !== 'connecting' && status !== 'reconnecting') doConnect();
    else this.host.send({ t: 'list' });
  }

  setStatus(s: string, detail?: string) {
    const el = this.root.querySelector('#conn');
    if (el) { el.className = 'conn ' + s; el.textContent = detail ? `${t('cs.' + s)}: ${detail}` : t('cs.' + s); }
    if (s === 'online' && this.screen === 'browser') this.host.send({ t: 'list' });
    if (s === 'error' && this.screen === 'browser') { const r = this.root.querySelector('#rooms'); if (r) r.innerHTML = `<div class="err">${esc(t('br.unreachable', { d: detail ? ': ' + detail : '' }))}</div>`; }
  }

  setRooms(list: RoomInfo[]) {
    this.rooms = list;
    const el = this.root.querySelector('#rooms'); if (!el) return;
    if (!list.length) { el.innerHTML = `<div class="dim">${esc(t('br.none'))}</div>`; return; }
    el.innerHTML = `<table><tr><th>${esc(t('br.room'))}</th><th>${esc(t('br.map'))}</th><th>${esc(t('br.mode'))}</th><th>${esc(t('br.players'))}</th><th></th></tr>${list.map((r) => `<tr><td><b>${esc(r.name)}</b><br><span class="dim small">${r.code} · ${esc(t('br.aiDiff', { d: t('diff.' + r.difficulty) }))}${r.tod && r.tod !== 'map' ? ' · ' + esc(t('tod.' + r.tod)) : ''}</span></td><td>${esc(mapName(r.map))}</td><td>${esc(t('mode.' + r.mode))}<br><span class="dim small">${esc(t('obj.' + r.objective))}</span></td><td>${r.players}/${r.maxPlayers}</td><td><button class="small primary" data-code="${r.code}" ${r.players >= r.maxPlayers ? 'disabled' : ''}>${esc(t('br.join'))}</button></td></tr>`).join('')}</table>`;
    el.querySelectorAll('button[data-code]').forEach((b) => b.addEventListener('click', () => { audio.click(); this.host.send({ t: 'join', code: (b as HTMLElement).dataset.code }); }));
  }

  /** A direct mission entrance into the existing LocalTransport team battle. No separate practice/physics implementation. */
  offlineKursk(){
    this.airSeries=null;
    const w=kurskWords();
    const opts=(items:string[],label:(v:string)=>string,current:string)=>items.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(label(v))}</option>`).join('');
    this.set(`<h2>${esc(w.title)}</h2><p class="eyebrow">${esc(w.line)}</p><p>${esc(w.hint)}</p>
      <div class="form"><div class="grid2">
       <label class="field"><span>${esc(w.army)}</span><select id="kursk-army">${opts(['0','1'],v=>w.armies[Number(v)]!,'0')}</select></label>
       <label class="field"><span>${esc(t('br.map'))}</span><select id="kursk-map">${opts(MAPS.map(m=>m.id),mapName,'desert')}</select></label>
       <label class="field"><span>${esc(t('cr.diff'))}</span><select id="kursk-diff">${opts(['easy','normal','hard','ace'],v=>t('diff.'+v),'normal')}</select></label>
       <label class="field"><span>${esc(t('cr.team'))}</span><select id="kursk-team">${opts(['4','6','8','10','12'],v=>t('cr.vs',{n:Number(v)}),'8')}</select></label>
       <label class="field"><span>${esc(t('cr.time'))}</span><select id="kursk-time">${opts(['10','15','20'],v=>t('cr.minutes',{n:Number(v)}),'15')}</select></label>
      </div></div><div class="actions"><button id="kursk-back">${esc(t('ui.back'))}</button><button class="primary big" id="kursk-go">${esc(w.deploy)}</button></div>`, 'air-duel-brief brief-kursk');
    this.on('#kursk-back','click',()=>this.offlineMissions('b-kursk'));
    this.on('#kursk-go','click',(_e,el)=>{
      const get=(id:string)=>(this.$(id) as HTMLSelectElement).value;
      (el as HTMLButtonElement).disabled=true;
      this.host.startOffline({name:'Kursk 1943',map:get('#kursk-map'),mode:'ground',objective:'capture',isPublic:false,maxPlayers:1,teamSize:Number(get('#kursk-team')),
        timeLimit:Number(get('#kursk-time'))*60,difficulty:get('#kursk-diff') as Difficulty,bots:true,front:'kursk',frontSide:get('#kursk-army')==='1'?1:0},false,[],0,true);
    });
    this.$('#kursk-go')?.focus({preventScroll:true});
  }
  offlineAirFront(front:AirFront){
    this.airSeries=null;
    this.set(airFrontPage(front),'air-duel-brief brief-'+front);
    this.on('#front-back','click',()=>this.offlineMissions('b-'+front));
    this.on('#front-go','click',(_e,el)=>{
      (el as HTMLButtonElement).disabled=true;
      this.host.startOffline(airFrontRoom(front,id=>(this.$(id) as HTMLSelectElement).value),false,[],0,true);
    });
    this.$('#front-go')?.focus({preventScroll:true});
  }
  offlineAirDuel(){
    this.airSeries=null;
    const words=airDuelWords(), sw=seriesWords();
    try{history.replaceState(null,'',location.pathname+location.search+AIR_DUEL_HASH);}catch{/* inline local previews */}
    const opts=(items:string[],label:(v:string)=>string,current:string)=>items.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(label(v))}</option>`).join('');
    this.set(`<h2>${esc(words.title)}</h2><p class="eyebrow">${esc(words.line)}</p><p>${esc(words.hint)}</p>
      <div class="form"><div class="grid2">
       <label class="field"><span>${esc(sw.format)}</span><select id="duel-format" aria-describedby="duel-series-rules"><option value="single">${esc(sw.single)}</option><option value="series">${esc(sw.series)}</option></select></label>
       <small class="dim" id="duel-series-rules" hidden>${esc(sw.rules)}</small>
       <label class="field"><span>${esc(t('br.map'))}</span><select id="duel-map">${opts(MAPS.map(m=>m.id),mapName,'pacific')}</select></label>
       <label class="field"><span>${esc(t('cr.diff'))}</span><select id="duel-diff">${opts(['easy','normal','hard','ace'],v=>t('diff.'+v),'normal')}</select></label>
       <label class="field"><span>${esc(t('cr.team'))}</span><select id="duel-team">${opts(['2','4','6','8'],v=>t('cr.vs',{n:Number(v)}),'4')}</select></label>
       <label class="field"><span>${esc(t('cr.time'))}</span><select id="duel-time">${opts(['5','10','15'],v=>t('cr.minutes',{n:Number(v)}),'5')}</select></label>
      </div></div><div class="actions"><button id="duel-back">${esc(t('ui.back'))}</button><button class="primary big" id="duel-go">${esc(words.deploy)}</button></div>`, 'air-duel-brief');
    this.on('#duel-format','change',(_e,el)=>{this.$('#duel-series-rules').hidden=(el as HTMLSelectElement).value!=='series';});
    this.on('#duel-back','click',()=>{
      try{if(location.hash===AIR_DUEL_HASH)history.replaceState(null,'',location.pathname+location.search);}catch{}
      this.offlineMissions('b-air-duel');
    });
    this.on('#duel-go','click',(_e,el)=>{
      const get=(id:string)=>(this.$(id) as HTMLSelectElement).value;
      const map=get('#duel-map'),diff=get('#duel-diff'),team=Number(get('#duel-team')),minutes=Number(get('#duel-time'));
      (el as HTMLButtonElement).disabled=true;
      const matchOpts:RoomOpts={name:words.defaultName,map:MAPS.some(m=>m.id===map)?map:'pacific',mode:'air',objective:'tdm',isPublic:false,maxPlayers:1,
        teamSize:[2,4,6,8].includes(team)?team:4,timeLimit:([5,10,15].includes(minutes)?minutes:5)*60,
        difficulty:(['easy','normal','hard','ace'].includes(diff)?diff:'normal') as Difficulty,bots:true};
      this.airSeries=get('#duel-format')==='series'?new AirSeries(matchOpts):null;
      this.host.startOffline(matchOpts,false,[],0,true);
    });
    this.$('#duel-go')?.focus({preventScroll:true});
  }

  // ================================================================== create room
  /** Streamed maps the connected server can run. */
  serverMaps: string[] = [];
  createRoom(offline: boolean) {
    const opt = (v: string, l: string, sel = false) => `<option value="${v}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
    this.set(`<h2>${esc(t(offline ? 'mm.offline' : 'br.create'))}</h2>
      <div class="form">
        <label class="field"><span>${esc(t('cr.name'))}</span><input id="rn" maxlength="32" value="${esc(t('cr.defaultName', { n: settings.name }))}"></label>
        <div class="maps">${MAPS.map((m, i) => `<button class="mapcard ${i === 0 ? 'on' : ''}" data-map="${m.id}"><b>${esc(mapName(m.id))}</b><span>${esc(td(m.description))}</span><i>${esc(td(m.env.weatherName))}</i></button>`).join('')}</div>
        <div class="grid2">
          <label class="field"><span>${esc(t('br.mode'))}</span><select id="mode">${(['combined', 'air', 'ground', 'naval'] as Mode[]).map((m) => opt(m, t('mode.' + m), m === 'combined')).join('')}</select></label>
          <label class="field"><span>${esc(t('cr.objective'))}</span><select id="obj">${(['capture', 'tdm'] as Objective[]).map((o) => opt(o, t('obj.' + o))).join('')}</select></label>
          <label class="field"><span>${esc(t('cr.diff'))}</span><select id="diff">${(['easy', 'normal', 'hard', 'ace'] as Difficulty[]).map((d) => opt(d, t('diff.' + d), d === 'normal')).join('')}</select></label>
          <label class="field"><span>${esc(t('cr.team'))}</span><select id="ts">${[2, 4, 6, 8, 10, 12].map((n) => opt(String(n), t('cr.vs', { n }), n === (offline ? 6 : 8))).join('')}</select></label>
          <label class="field"><span>${esc(t('tod.label'))}</span><select id="tod">${TIMES_OF_DAY.map((d) => opt(d, t('tod.' + d), d === 'map')).join('')}</select></label>
          <label class="field"><span>${esc(t('cr.time'))}</span><select id="tl">${[5, 10, 15, 20, 30].map((n) => opt(String(n * 60), t('cr.minutes', { n }), n === 15)).join('')}</select></label>
          <label class="field check"><input type="checkbox" id="bots" checked><span>${esc(t('cr.bots'))}</span></label>
          ${offline ? `<label class="field" id="opening-field"><span>${esc(t('opening.title'))}</span>
            <select id="opening" aria-describedby="opening-note">${ENCOUNTER_OPENING_CHOICES.map(n=>opt(String(n),t(n===0?'opening.off':'opening.time',{n}),n===15)).join('')}</select>
            <small id="opening-note" class="dim">${esc(t('opening.note'))}</small></label>` : ''}
          ${offline ? `<label class="field" id="fleet-field" hidden><span>${esc(t('fleet.title'))}</span>
            <select id="fleet">${['auto','coast','survey','mixed','sprint','heavy'].map(k => opt(k, t('fleet.' + k))).join('')}</select></label>` : ''}
          ${offline ? '' : `<label class="field"><span>${esc(t('cr.max'))}</span><select id="mp">${[2, 4, 6, 8, 12, 16].map((n) => opt(String(n), String(n), n === 8)).join('')}</select></label>
          <label class="field check"><input type="checkbox" id="pub" checked><span>${esc(t('cr.public'))}</span></label>`}
        </div>
      </div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button><button id="go" class="primary big">${esc(t(offline ? 'cr.start' : 'cr.createJoin'))}</button></div>`, 'create');
    if (offline) {
      const field = this.$('#fleet-field');
      const opening=this.$('#opening') as HTMLSelectElement;
      const out = document.createElement('div');
      out.className = 'fleet-summary'; out.setAttribute('aria-live', 'polite');
      this.$('.form').appendChild(out);
      const value = (id: string) => (this.$('#' + id) as HTMLSelectElement).value;
      const sync = () => {
        const bots=(this.$('#bots') as HTMLInputElement).checked;
        opening.disabled=!bots;
        field.hidden = value('mode') !== 'naval' || !bots;
        const ids = roster(value('fleet'), +value('ts') - 1);
        out.hidden = field.hidden || !ids.length;
        out.textContent = out.hidden ? '' : t('fleet.crew') + ' · ' + ids.map(id => vName(ALL_VEHICLES.find(v => v.id === id)!)).join(' / ');
      };
      for (const id of ['mode','bots','ts','fleet']) this.$('#' + id).addEventListener('change', sync);
      sync();
    }
    let map = MAPS[0].id;
    const box = this.$('.maps'), credit = document.createElement('small'); credit.className = 'dim'; credit.hidden = true; box.after(credit);
    const pick = (el: HTMLElement, by = '') => { this.$$('.mapcard').forEach((m) => m.classList.remove('on')); el.classList.add('on'); map = el.dataset.map!; credit.hidden = !by; credit.textContent = by; };
    this.on('.mapcard', 'click', (_e, el) => pick(el));
    // streamed maps: only where their tiles are on the host, and online only when the game server has them too
    for (const m of BIG_MAPS) if (offline || this.serverMaps.includes(m.id)) probeBigMap(m.tiles!).then((found) => {
      if (!found || !box.isConnected) return;
      const b = document.createElement('button'); b.className = 'mapcard'; b.dataset.map = m.id;
      b.innerHTML = `<b>${esc(mapName(m.id))}</b><span>${esc(td(m.description))}</span><i>${esc(td(m.env.weatherName))}</i>`;
      b.addEventListener('click', () => pick(b, found.attribution.join(' ')));
      box.appendChild(b);
    });
    this.on('#back', 'click', () => (offline ? this.mainMenu() : this.browser()));
    this.on('#go', 'click', () => {
      const v = (id: string) => (this.$('#' + id) as HTMLInputElement | null)?.value;
      const c = (id: string) => (this.$('#' + id) as HTMLInputElement | null)?.checked;
      const opts: RoomOpts = { name: v('rn') || t('cr.battle'), map, mode: v('mode') as Mode, objective: v('obj') as Objective, difficulty: v('diff') as Difficulty, teamSize: +v('ts')!, timeLimit: +v('tl')!, bots: !!c('bots'), isPublic: offline ? false : !!c('pub'), maxPlayers: offline ? 1 : +(v('mp') ?? 8), tod: (v('tod') ?? 'map') as TimeOfDay };
      if (offline) this.host.startOffline(opts, false, opts.mode === 'naval' && opts.bots ? roster(v('fleet')!, opts.teamSize - 1) : [],opts.bots?openingPreset(v('opening')):0);
      else { this.host.send({ t: 'create', opts }); this.toast(t('cr.creating')); }
    });
  }

  /** Explicit local quick start; this never requests a room from a server. */
  showDeck(id?:string,direct=false){
    const fallback=Object.values(settings.lineup).find(x=>ALL_VEHICLES.some(v=>v.id===x.vid&&isNaval(v.cls)))?.vid;
    openDeck({id:id??fallback,language:direct,play:shipId=>{
      const vessel=ALL_VEHICLES.find(d=>d.id===shipId&&isNaval(d.cls));
      if(!vessel||this.host.inGame())return;
      this.respawnCls=vessel.cls;
      settings.lineup[vessel.cls]={vid:vessel.id,loadout:0};saveSettings();
      this.host.startOffline({name:'Crosswake',map:'pacific',mode:'naval',objective:'capture',isPublic:false,maxPlayers:1,teamSize:6,bots:true,difficulty:'normal',timeLimit:900},false,roster('coast',5));
    }});
  }

  // ================================================================== hangar
  hangar() {
    this.set(`<h2>${esc(t('mm.hangar'))}</h2>
      <div class="hangar">
        <div class="tabs">${CLASS_ORDER.map((c) => `<button class="tab ${c === this.hangarCls ? 'on' : ''}" data-c="${c}">${esc(clsLabel(c))}</button>`).join('')}</div>
        <div class="hbody"><div class="vlist" id="vlist"></div><div class="preview"></div><div class="vinfo" id="vinfo"></div></div>
      </div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'hangar-screen');
    this.on('.tab', 'click', (_e, el) => { this.hangarCls = el.dataset.c as VClass; this.$$('.tab').forEach((t) => t.classList.toggle('on', t === el)); this.fillHangar(); });
    this.on('#back', 'click', () => this.mainMenu());
    this.fillHangar();
  }

  private orbitTools(el: HTMLElement) {
    const view = this.preview;
    const bar = document.createElement('div'); bar.className = 'orbit-tools';
    const add = (label: string, run: () => void, symbol?: string) => {
      const b = document.createElement('button');
      b.textContent = symbol || t(label);
      if (symbol) b.setAttribute('aria-label', t(label));
      b.onclick = () => { run(); refresh(); };
      bar.appendChild(b); return b;
    };
    const toggle = add('hg.stop', () => { view.auto = !view.auto; });
    const less = add('hg.zoomOut', () => { view.zoom = Math.max(.75, view.zoom / 1.35); }, '−');
    const more = add('hg.zoomIn', () => { view.zoom = Math.min(3.2, view.zoom * 1.35); }, '+');
    add('hg.fit', () => view.resetView());
    const refresh = () => {
      toggle.textContent = t(view.auto ? 'hg.stop' : 'hg.turn');
      less.disabled = view.zoom <= .75; more.disabled = view.zoom >= 3.2;
    };
    view.updateService=view.inspectionButtons(bar).refresh;
    bar.addEventListener('click',refresh);
    el.appendChild(bar); refresh();
    let x = 0, y = 0;
    el.onpointerdown = e => {
      if (e.target !== el || !e.isPrimary || e.button !== 0) return;
      el.setPointerCapture(e.pointerId); x=e.clientX; y=e.clientY; view.auto = false; refresh();
    };
    el.onpointermove = e => {
      if (!el.hasPointerCapture(e.pointerId)) return;
      view.t += (e.clientX-x)*.049;
      view.tilt = THREE.MathUtils.clamp(view.tilt+(e.clientY-y)*.006, view.vm?.kind==='air'?-1.45:.06, 1.4);
      x=e.clientX; y=e.clientY;
    };
  }

  private fillHangar() {
    const list = ALL_VEHICLES.filter((v) => v.cls === this.hangarCls);
    const cur = lineupFor(this.hangarCls);
    this.hangarSel = cur.vid;
    const vl = this.$('#vlist');
    vl.innerHTML = list.map((v) => `<button class="vitem ${v.id === cur.vid ? 'on' : ''}" data-v="${v.id}"><b>${esc(vName(v))}${vTag(v)}</b><span>${esc(nation(v.nation))} · ${esc(vRole(v))}</span></button>`).join('');
    vl.querySelectorAll('.vitem').forEach((b) => b.addEventListener('click', () => {
      audio.click();
      const vid = (b as HTMLElement).dataset.v!;
      // re-selecting the same vehicle keeps its loadout (including a custom armory loadout)
      const prev = lineupFor(this.hangarCls);
      settings.lineup[this.hangarCls] = { vid, loadout: prev.vid === vid ? prev.loadout : 0 }; saveSettings();
      vl.querySelectorAll('.vitem').forEach((x) => x.classList.toggle('on', x === b));
      this.hangarSel = vid; this.fillInfo();
    }));
    this.fillInfo();
  }

  /** Redraw the hangar's vehicle panel after a private skin was opened at start-up. */
  privateChanged() { if (this.root.querySelector('.skins')) this.fillInfo(); }
  private fillInfo() {
    const def = ALL_VEHICLES.find((v) => v.id === this.hangarSel)!;
    this.preview.show(def.id);
    const lo = lineupFor(def.cls).loadout;
    if (isAir(def.cls) && def.loadouts) this.preview.setStores(itemsCode(jetItems(def, lo)));
    const vi = this.$('#vinfo');
    vi.innerHTML = `<h3>${esc(vName(def))}${vTag(def)}</h3><div class="dim">${esc(nation(def.nation))} · ${esc(vRole(def))}</div><p class="vehicle-intro">${esc(vDesc(def))}</p>${isNaval(def.cls)&&!isWorkboat(def.id)?deckButton(def.id):''}${statBars(def)}
      ${isNaval(def.cls)?'<button class="dock-detail">'+dockName()+' ↗</button>':''}
      ${isAir(def.cls)||def.cls==='tank'?'<button class="air-detail">'+airStudyName()+' ↗</button>':''}
      ${loadoutButtons(def, lo)}
      ${this.skinPicker(def)}
      <div class="wlist"><b>${esc(t('hg.weapons'))}</b>${weaponSummary(def, lo).map((w) => `<div>${esc(w)}</div>`).join('')}</div>
      ${def.adSlots ? this.adBlurb(def) : ''}`;
    this.bindSkins(vi, def);
    vi.querySelector('.cw-edit')?.addEventListener('click',()=>openDeck({id:def.id,fixed:true,close:()=>this.fillInfo()}));
    vi.querySelector('.air-detail')?.addEventListener('click',()=>openAirGroundStudy({id:def.id,skin:settings.skins[def.id]}));
    vi.querySelector('.dock-detail')?.addEventListener('click',()=>openDock({id:def.id}));
    vi.querySelector('.ad-edit')?.addEventListener('click', () => this.adEditor(def.id, () => this.hangar()));
    vi.querySelector('.ar-edit')?.addEventListener('click', () => { audio.click(); this.armory(def.id, () => this.hangar()); });
    vi.querySelectorAll('.lo').forEach((b) => b.addEventListener('click', () => { audio.click(); settings.lineup[def.cls] = { vid: def.id, loadout: +(b as HTMLElement).dataset.i! }; saveSettings(); this.fillInfo(); }));
  }

  // ================================================================== paint schemes
  /** Paint-scheme buttons with swatches; picking one updates the 3D preview and is saved per vehicle. */
  private skinPicker(def: VehicleDef) {
    const list = skinsFor(def);
    if (list.length < 2) return '';
    const cur = skinFor(def);
    const button = (id: (typeof list)[number]) => `<button class="skin ${id === cur ? 'on' : ''}" data-s="${id}" title="${esc(t('skind.' + id))}"><img alt="" src="${skinSwatch(def, id)}"><span>${esc(t('skin.' + id))}</span></button>`;
    // V166 liveries are listed in groups after the standard schemes and themes
    const groups: [string, typeof list][] = [
      ['', list.filter((id) => !isLivery(id))],
      ['hg.skinReal', list.filter((id) => isLivery(id) && liveryGroup(id) === 'real')],
      ['hg.skinAnime', list.filter((id) => isLivery(id) && liveryGroup(id) === 'anime')],
      ['hg.skinTeam', list.filter((id) => isLivery(id) && (liveryGroup(id) === 'commem' || liveryGroup(id) === 'team'))],
    ];
    const team = list.some((id) => isLivery(id) && liveryGroup(id) === 'team');
    return `<div class="skins"><b>${esc(t('hg.skin'))}</b>${groups.filter(([, ids]) => ids.length).map(([label, ids]) =>
      `${label ? `<div class="skingroup dim small">${esc(t(label))}</div>` : ''}<div class="skinrow">${ids.map(button).join('')}</div>`).join('')}
      ${isAir(def.cls) ? this.privatePicker(def) : ''}
      <div class="dim small skindesc">${esc(paintNote(cur))}</div>${team ? `<label class="skinform small"><input type="checkbox" class="skinform-on" ${settings.formation !== false ? 'checked' : ''}> ${esc(t('hg.formation'))}</label>` : ''}</div>`;
  }
  /** Redeem-code box, and once a code has opened a private skin on this device, its on/off button (aircraft only). */
  private privatePicker(def: VehicleDef) {
    let btn = '';
    if (privateReady()) {
      const c = document.createElement('canvas'); c.width = 96; c.height = 48; const g = c.getContext('2d')!;
      g.fillStyle = '#1d9bd5'; g.fillRect(0, 0, 96, 48); g.save(); g.translate(24, 0); drawLiveryArt('private-fin', g, 48, 48); g.restore();
      btn = `<div class="skingroup dim small">${esc(t('hg.skinPrivate'))}</div><div class="skinrow"><button class="skin skin-private ${privateOn(def.id) ? 'on' : ''}" title="${esc(t('hg.privateNote'))}"><img alt="" src="${c.toDataURL()}"><span>${esc(t('skin.private'))}</span></button></div>
        <div class="dim small">${esc(t('hg.privateNote'))}</div>`;
    }
    return `${btn}<details class="redeem small"><summary>${esc(t('hg.redeem'))}</summary><input class="redeem-code" maxlength="40" autocomplete="off" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX">
      <button class="redeem-go">${esc(t('hg.redeemGo'))}</button> <label class="redeem-file">${esc(t('hg.redeemFile'))}<input type="file" accept=".bin,application/json" hidden></label> <span class="redeem-msg dim"></span></details>`;
  }
  private refreshSkins(el: Element, def: VehicleDef) {
    const box = el.querySelector('.skins'); if (!box) return;
    box.outerHTML = this.skinPicker(def); this.bindSkins(el, def);
    this.preview.show(def.id, settings.skins[def.id]);
  }
  private bindSkins(el: Element, def: VehicleDef) {
    el.querySelector('.skin-private')?.addEventListener('click', (e) => {
      e.stopPropagation(); audio.click();
      setPrivateOn(def.id, !privateOn(def.id)); this.refreshSkins(el, def);
    });
    const msg = (k: string) => { const m = el.querySelector('.redeem-msg'); if (m) m.textContent = t(k); };
    el.querySelector('.redeem-go')?.addEventListener('click', async () => {
      const code = (el.querySelector('.redeem-code') as HTMLInputElement | null)?.value ?? '';
      msg('hg.redeemBusy');
      if (await redeem(code)) { setPrivateOn(def.id, true); this.refreshSkins(el, def); } else msg('hg.redeemNo');
    });
    el.querySelector('.redeem-file input')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
      msg(await importBundle(f) ? 'hg.redeemFileOk' : 'hg.redeemFileBad');
    });
    el.querySelector('.skinform-on')?.addEventListener('change', (e) => { settings.formation = (e.target as HTMLInputElement).checked; saveSettings(); });
    el.querySelectorAll('.skin:not(.skin-private)').forEach((b) => b.addEventListener('click', () => {
      audio.click();
      const id = sanitizeSkin(def, (b as HTMLElement).dataset.s);
      settings.skins[def.id] = id; saveSettings();
      el.querySelectorAll('.skin:not(.skin-private)').forEach((x) => x.classList.toggle('on', x === b));
      const d = el.querySelector('.skindesc'); if (d) d.textContent = paintNote(id);
      const intro = el.querySelector('.vehicle-intro'); if (intro) intro.textContent = vDesc(def);
      // Keep both visible labels in step with a paint that replaces the model.
      // Replace only the text node: a separate heritage badge may follow it.
      for (const node of [el.querySelector('h3'), this.root.querySelector(`[data-v="${def.id}"].on b`)]) {
        if (node?.firstChild?.nodeType === Node.TEXT_NODE) node.firstChild.textContent = extraLook(def.id) ? lookName(def.id) : vName(def);
      }
      this.preview.show(def.id, id);
      const airArt=extraLook(def.id)&&armedDef(def.id);
      if(airArt)this.preview.setStores(itemsCode(jetItems(airArt,artLoadout(def.id))));
    }));
  }

  // ================================================================== ship air-defence loadout
  /** Short air-defence summary with an edit button (hangar and respawn screens). */
  private adBlurb(def: VehicleDef) {
    const ids = adLoadoutFor(def);
    const sum = adSummary(def, ids);
    const modern = fictional(def, ids);
    return `<div class="adblurb"><b>${esc(t('ade.title'))}</b>
      <div class="adbars">${this.adBar(t('ade.vsMissile'), sum.antiMissile, 420)}${this.adBar(t('ade.vsAir'), sum.antiAir, 360)}</div>
      ${modern ? `<div class="fict">${esc(t('ade.fictional'))}</div>` : ''}
      <button class="ad-edit">${esc(t('ade.edit'))}</button></div>`;
  }
  private adBar(label: string, v: number, max: number, base?: number) {
    const f = Math.min(1, v / max), b = base === undefined ? -1 : Math.min(1, base / max);
    const delta = base === undefined ? '' : v > base + 0.5 ? `<em class="up">+${Math.round(((v - base) / Math.max(1, base)) * 100)}%</em>` : v < base - 0.5 ? `<em class="down">${Math.round(((v - base) / Math.max(1, base)) * 100)}%</em>` : '';
    return `<div class="stat"><span>${esc(label)}</span><div class="sbar">${b >= 0 ? `<u style="left:${b * 100}%"></u>` : ''}<i style="width:${f * 100}%"></i></div><b>${Math.round(v)}${delta}</b></div>`;
  }

  /** Air-defence loadout editor: slots, compatible systems with the reason others do not fit, power, presets and the 3D fit. */
  adEditor(vid: string, back: () => void) {
    const def = ALL_VEHICLES.find((v) => v.id === vid)!;
    if (!def.adSlots) { back(); return; }
    let ids = adLoadoutFor(def);
    let focus = ids.find((x) => x !== AD_NONE) ?? 'phalanx';
    const save = () => { settings.adLoadouts[def.id] = ids.slice(); saveSettings(); this.preview.setAd(ids); };
    this.set(`<h2>${esc(t('ade.title'))} · ${esc(vName(def))}</h2>
      <div class="adedit">
        <div class="adleft"><div class="preview"></div><div id="adsum"></div></div>
        <div class="adslots" id="adslots"></div>
        <div class="adinfo" id="adinfo"></div>
      </div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button><button id="reset">${esc(t('ade.reset'))}</button></div>`, 'adedit-screen');
    this.preview.show(def.id);
    this.preview.setAd(ids);
    const slotName = (i: number) => {
      const sl = def.adSlots![i];
      const where = sl.size === 'V' ? t('ade.posVls') : Math.abs(sl.facing) < 0.3 ? t('ade.posFwd') : Math.abs(Math.abs(sl.facing) - Math.PI) < 0.3 ? t('ade.posAft') : sl.facing > 0 ? t('ade.posPort') : t('ade.posStbd');
      return `${where} · ${t('ade.size' + sl.size)}`;
    };
    const draw = () => {
      const base = adSummary(def, def.adDefault ?? []);
      const sum = adSummary(def, ids);
      const used = adPowerUsed(ids), max = def.power ?? 0;
      const modern = fictional(def, ids);
      const fixed = def.weapons.filter((w) => w.kind === 'ad');
      this.$('#adsum').innerHTML = `
        <div class="power"><span>${esc(t('ade.power'))}</span><div class="sbar"><i style="width:${Math.min(100, (used / Math.max(0.1, max)) * 100)}%" class="${used > max ? 'over' : ''}"></i></div><b>${used.toFixed(1)} / ${max.toFixed(1)}</b></div>
        ${this.adBar(t('ade.vsMissile'), sum.antiMissile, 420, base.antiMissile)}${this.adBar(t('ade.vsAir'), sum.antiAir, 360, base.antiAir)}
        ${this.adBar(t('ade.sustained'), sum.sustained, 900, base.sustained)}
        <div class="stat"><span>${esc(t('ade.maxRange'))}</span><b>${(sum.maxRange / 1000).toFixed(1)} km</b></div>
        <div class="stat"><span>${esc(t('ade.interceptors'))}</span><b>${sum.missiles}</b></div>
        ${fixed.length ? `<div class="dim small">${esc(t('ade.fixed'))}: ${fixed.map((w) => `${(w as any).mounts.length}× ${esc(t('ads.' + (w as any).sys))}`).join(t('g.sep'))}</div>` : ''}
        ${modern ? `<div class="fict">${esc(t('ade.fictional'))}</div>` : def.historic ? `<div class="dim small">${esc(t('ade.historicNote'))}</div>` : ''}
        <div class="loadouts"><b>${esc(t('ade.presets'))}</b>${(def.adPresets ?? []).map((pr) => `<button class="lo preset ${pr.sys.join() === ids.join() ? 'on' : ''}" data-p="${pr.id}">${esc(t('adp.' + pr.id))}</button>`).join('')}</div>`;
      this.$('#adslots').innerHTML = def.adSlots!.map((sl, i) => {
        const opts = [AD_NONE, ...AD_CHOICES].map((sys) => {
          const why = adIncompatibility(def, ids, i, sys);
          const fits = sys === AD_NONE || AD_SYSTEMS[sys].fits.includes(sl.size);
          if (!fits) return '';
          const label = sys === AD_NONE ? t('ade.none') : t('ads.' + sys);
          const reason = why ? t('ade.why.' + why, { need: AD_SYSTEMS[sys]?.power ?? 0, free: (max - adPowerUsed(ids.map((x, k) => (k === i ? AD_NONE : x)))).toFixed(1) }) : '';
          return `<button class="adopt ${ids[i] === sys ? 'on' : ''}" data-s="${i}" data-sys="${sys}" ${why ? 'disabled' : ''} title="${esc(reason)}">${esc(label)}${why ? `<small>${esc(reason)}</small>` : ''}</button>`;
        }).join('');
        const blocked = AD_CHOICES.filter((sys) => !AD_SYSTEMS[sys].fits.includes(sl.size)).map((sys) => t('ads.' + sys));
        return `<div class="adslot"><div class="adsh"><b>${esc(sl.id.toUpperCase())}</b><span>${esc(slotName(i))}</span><i>${Math.round((sl.arc * 2 * 180) / Math.PI)}°</i></div>
          <div class="adopts">${opts}</div>
          ${blocked.length ? `<div class="dim small">${esc(t('ade.cannotMount', { list: blocked.join(t('g.sep')) }))}</div>` : ''}</div>`;
      }).join('');
      const sys = AD_SYSTEMS[focus];
      const row = (k: string, v: string) => `<div class="stat"><span>${esc(t(k))}</span><b>${esc(v)}</b></div>`;
      let rows = row('ade.range', `${(sys.range / 1000).toFixed(1)} km${sys.minRange ? ` (${t('ade.minRange')} ${sys.minRange} m)` : ''}`) + row('ade.tracking', `${sys.track > 50 ? t('ade.vlsTrack') : Math.round((sys.track * 180) / Math.PI) + '°/s'}`) + row('ade.accuracy', `${Math.round(sys.accuracy * 100)}%`) + row('ade.powerDraw', String(sys.power));
      if (sys.type === 'gun') rows += row('ade.rof', `${Math.round((sys.rof ?? 0) * 60)} rpm`) + row('ade.magazine', `${sys.mag} · ${t('ade.reloadS', { s: sys.magReload ?? 0 })}`) + row('ade.heat', t((sys.heatRate ?? 0) > 0.2 ? 'ade.heatHigh' : (sys.heatRate ?? 0) > 0.09 ? 'ade.heatMid' : 'ade.heatLow'));
      if (sys.type === 'missile') rows += row('ade.cells', String(sys.cells)) + row('ade.salvoGap', `${sys.gap}s`);
      if (sys.type === 'laser') rows += row('ade.dps', String(sys.dps)) + row('ade.sustainedFire', t('ade.laserSustain'));
      this.$('#adinfo').innerHTML = `<h3>${esc(t('ads.' + focus))}</h3><div class="dim small">${esc(td(sys.name))}</div><p>${esc(t('add.' + focus))}</p>${rows}<p class="dim small">${esc(t('ade.fits'))}: ${sys.fits.map((f) => t('ade.size' + f)).join(t('g.sep'))}</p>`;
      this.$$('.adopt').forEach((b) => {
        b.addEventListener('click', () => { const i = +b.dataset.s!, sysId = b.dataset.sys!; if (adIncompatibility(def, ids, i, sysId)) return; audio.click(); ids = ids.slice(); ids[i] = sysId; if (sysId !== AD_NONE) focus = sysId; save(); draw(); });
        b.addEventListener('pointerenter', () => { const sysId = b.dataset.sys!; if (sysId !== AD_NONE && sysId !== focus) { focus = sysId; draw(); } });
      });
      this.$$('.preset').forEach((b) => b.addEventListener('click', () => { const pr = def.adPresets!.find((x) => x.id === b.dataset.p)!; ids = sanitizeAd(def, pr.sys); audio.click(); save(); draw(); }));
    };
    draw();
    this.on('#back', 'click', () => back());
    this.on('#reset', 'click', () => { ids = (def.adDefault ?? []).slice(); save(); draw(); });
  }

  // ================================================================== aircraft armory
  /**
   * Aircraft armory: any nation's store fits any aircraft that has a suitable station, bay room, payload capacity
   * and guidance support (shared/armory.ts, re-checked by the server). Shows the loadout on the 3D preview, the
   * remaining capacity, stations in use, rounds per store, factory and saved presets, and why a store cannot be added.
   */
  armory(vid: string, back: () => void) {
    const def = armoryDef(vid);
    if (!def || !def.loadouts) { back(); return; }
    const art = !!armedDef(vid), title = art ? lookName(vid) : vName(def);
    const groups = stationGroups(def), af = airframe(def);
    const a0 = settings.armory[def.id];
    let plan: Plan = a0?.plan && validPlan(def, a0.plan) ? a0.plan.slice() : planFromItems(def, customFor(def)) ?? autoPlan(def, 'air');
    let focus = plan.find(Boolean) || AIR_STORES[0].id, open = -1;
    const items = () => planItems(def, plan);
    const saveCur = () => {
      const a = (settings.armory[def.id] ??= {});
      a.plan = plan.slice(); a.cur = items().map((x) => [x[0], x[1]]);
      if (art) a.lo = -1; else settings.lineup[def.cls] = { vid: def.id, loadout: -1 };
      setStationPlan(def.id, plan); saveSettings();
      this.preview.setStores(itemsCode(items()));
    };
    const stName = (k: string) => t('ask.' + k);
    const whyText = (gi: number, id: string) => {
      const w = planWhy(def, plan, gi, id); if (!w) return '';
      const p = { ...(w.p ?? {}) }; if (typeof p.need === 'string') p.need = String(p.need).split(',').map(stName).join(t('g.sep')); if (p.k) p.why = t('arwhy.' + p.k);
      return t('arw.' + w.code, p);
    };
    const roleLabel = (r: MissileRole) => t('arole.' + r);
    const quick = PLAN_ROLES.map((r) => [r, autoPlan(def, r)] as [PlanRole, Plan]).filter(([, p]) => p.some(Boolean));
    // station names: kind plus a number among stations of that kind, outboard first ("Wing pylon 2 ×2")
    const label = (gi: number) => {
      const g = groups[gi], same = groups.filter((x) => x.kind === g.kind), k = same.indexOf(g) + 1;
      return `${stName(g.kind)}${same.length > 1 ? ' ' + k : ''}${g.n > 1 ? ' ×' + g.n : ''}`;
    };
    const ORDER = (Object.keys(ROLES) as MissileRole[]);
    this.set(`<h2>${esc(t('ar.title'))} · ${esc(title)}</h2>
      <div class="adedit armory">
        <div class="adleft"><div class="preview"></div><div id="arsum"></div></div>
        <div class="adslots" id="arcat"></div>
        <div class="adinfo" id="arinfo"></div>
      </div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button><button id="clear">${esc(t('ar.clear'))}</button><button id="reset">${esc(t('ar.restore'))}</button></div>`, 'adedit-screen armory-screen');
    this.preview.show(def.id);
    setStationPlan(def.id, plan);
    this.preview.setStores(itemsCode(items()));
    const drawInfo = () => {
      const sp = STORE_BY_ID.get(focus)!, info = storeInfo(sp), r = roleOf(sp);
      const row = (k: string, v: string) => `<div class="stat"><span>${esc(t(k))}</span><b>${esc(v)}</b></div>`;
      const have = items().find((x) => x[0] === focus)?.[1] ?? 0;
      this.$('#arinfo').innerHTML = `<h3>${esc(td(sp.name))}</h3><div class="dim small">${esc(nation(sp.nation ?? '?'))} · ${esc(roleLabel(r))}</div>
        <p>${esc(t('ard.' + r))}</p>
        ${row('ar.targets', t('artg.' + sp.targets))}${row('ar.guidance', t(sp.dumb ? 'arg.none' : 'arg.' + sp.guidance))}
        ${sp.speed > 0 ? row('ar.speed', `${Math.round(sp.speed * 3.6)} km/h`) : row('ar.speed', t('ar.unpowered'))}${row('ar.range', `${(sp.range / 1000).toFixed(1)} km`)}
        ${row('ar.damage', String(sp.dmg))}${sp.rounds ? row('ar.perPod', String(sp.rounds)) : row('ar.turn', String(sp.turn))}${row('ar.cm', t(sp.soft ? 'arcm.soft' : 'arcm.' + r))}
        ${row('ar.cost', info.cost.toFixed(1))}${row('ar.perStation', String(info.perStation))}
        ${row('ar.size', `${info.env[0].toFixed(1)} m × ${(info.env[1] * 100).toFixed(0)} cm`)}${row('ar.mounts', info.mount.map(stName).join(t('g.sep')))}
        ${have ? `<p class="good small">${esc(t('ar.inLoadout', { n: have }))}</p>` : ''}`;
    };
    const draw = () => {
      const its = items(), used = loadCost(its), cap = af.capacity;
      const slots = customWeapons(def, its), gun = slots.length - its.length;
      const orgs = originsOf(its);
      const saved = (settings.armory[def.id]?.plans ?? []) as (Plan | null)[];
      this.$('#arsum').innerHTML = `
        <div class="power"><span>${esc(t('ar.capacity'))}</span><div class="sbar"><i style="width:${Math.min(100, (used / cap) * 100)}%"></i></div><b>${used.toFixed(1)} / ${cap}</b></div>
        <div class="dim small">${esc(t('ar.left', { n: (cap - used).toFixed(1) }))}</div>
        <div class="arload"><b>${esc(t('ar.loadout'))}</b>${its.length ? its.map(([id, n], i) => {
          const sp = STORE_BY_ID.get(id)!, sl = slots[gun + i] as { count: number };
          return `<div class="arline"><span>${n}× ${esc(td(sp.name))} <em>${esc(nation(sp.nation ?? '?'))}</em></span><span class="dim small">${esc(t(sl.count === 1 ? 'ar.round1' : 'ar.rounds', { n: sl.count }))}</span></div>`;
        }).join('') : `<div class="dim small">${esc(t('ar.empty'))}</div>`}</div>
        ${orgs.length > 1 ? `<div class="mixed">${esc(t('ar.mixed'))}: ${orgs.map((o) => esc(nation(o))).join(' · ')}</div>` : ''}
        <div class="loadouts"><b>${esc(t('ar.saved'))}</b>${[0, 1, 2].map((k) => { const pr = saved[k]; const ok = !!pr && validPlan(def, pr);
          return `<span class="arpre"><button class="lo up ${ok && pr!.join() === plan.join() ? 'on' : ''}" data-k="${k}" ${ok ? '' : 'disabled'}>${esc(t('ar.slot', { n: k + 1 }))}${ok ? '' : ` (${esc(t('ar.emptySlot'))})`}</button><button class="us" data-k="${k}">${esc(t('ar.save'))}</button></span>`; }).join('')}</div>
        <p class="dim small">${esc(t('ar.rule'))}</p>`;
      this.$('#arcat').innerHTML = `
        <div class="loadouts arq"><b>${esc(t('ar.quick'))}</b>${quick.map(([r, p]) => `<button class="lo qp ${p.join() === plan.join() ? 'on' : ''}" data-r="${r}">${esc(t('ar.role.' + r))}</button>`).join('')}</div>
        ${art ? '' : `<div class="loadouts"><b>${esc(t('ar.factory'))}</b>${def.loadouts!.map((l, i) => `<button class="lo fp" data-i="${i}">${esc(td(l.name))}</button>`).join('')}</div>`}
        <div class="arstations"><b>${esc(t('ar.stationsTitle'))}</b>
        ${groups.length ? groups.map((g, gi) => {
          const cur = plan[gi] ? STORE_BY_ID.get(plan[gi]) : undefined;
          const n = cur ? g.n * storeInfo(cur).perStation : 0;
          return `<div class="adslot arst-row ${open === gi ? 'open' : ''}"><button class="adsh arst-head" data-g="${gi}" aria-expanded="${open === gi}"><b>${esc(label(gi))}</b><span>${cur ? `${n}× ${esc(td(cur.name))}` : `<span class="dim">${esc(t('ar.none'))}</span>`}</span></button>
            ${open === gi ? `<div class="adopts"><button class="adopt arpick ${!cur ? 'on' : ''}" data-g="${gi}" data-id=""><span>${esc(t('ar.none'))}</span></button>${ORDER.map((r) => {
              const list = AIR_STORES.filter((sp) => roleOf(sp) === r && storeInfo(sp).mount.length);
              const fit = list.filter((sp) => !planWhy(def, plan, gi, sp.id) || plan[gi] === sp.id);
              if (!fit.length) return '';
              return `<div class="arrole dim small">${esc(roleLabel(r))}</div>` + fit.map((sp) => `<button class="adopt arpick ${plan[gi] === sp.id ? 'on' : ''} ${sp.id === focus ? 'focus' : ''}" data-g="${gi}" data-id="${sp.id}"><span>${esc(td(sp.name))} ×${g.n * storeInfo(sp).perStation} <em>${esc(nation(sp.nation ?? '?'))}</em></span></button>`).join('');
            }).join('')}${(() => { const no = AIR_STORES.filter((sp) => storeInfo(sp).mount.length && planWhy(def, plan, gi, sp.id) && plan[gi] !== sp.id).length; return no ? `<div class="dim small">${esc(t('ar.hidden', { n: no }))}</div>` : ''; })()}</div>` : ''}
          </div>`;
        }).join('') : `<div class="dim small">${esc(t('ar.noStations'))}</div>`}</div>`;
      drawInfo();
      this.$$('.arst-head').forEach((b) => b.addEventListener('click', () => { audio.click(); const gi = +b.dataset.g!; open = open === gi ? -1 : gi; if (plan[gi]) focus = plan[gi]; draw(); }));
      this.$$('.arpick').forEach((b) => {
        b.addEventListener('click', () => {
          const gi = +b.dataset.g!, id = b.dataset.id!;
          if (id && planWhy(def, plan, gi, id)) { this.toast(whyText(gi, id)); return; }
          audio.click(); plan[gi] = id; if (id) focus = id; saveCur(); draw();
        });
        b.addEventListener('pointerenter', () => { const id = b.dataset.id; if (id && id !== focus) { focus = id; drawInfo(); } });
      });
      this.$$('.qp').forEach((b) => b.addEventListener('click', () => { audio.click(); plan = autoPlan(def, b.dataset.r as PlanRole); open = -1; saveCur(); draw(); }));
      this.$$('.fp').forEach((b) => b.addEventListener('click', () => {
        const p = planFromItems(def, presetItems(def, +b.dataset.i!));
        if (!p) { this.toast(t('ar.noMap')); return; }
        audio.click(); plan = p; saveCur(); draw();
      }));
      this.$$('.up').forEach((b) => b.addEventListener('click', () => { const pr = (settings.armory[def.id]?.plans ?? [])[+b.dataset.k!] as Plan | null | undefined; if (!pr || !validPlan(def, pr)) return; audio.click(); plan = pr.slice(); saveCur(); draw(); }));
      this.$$('.us').forEach((b) => b.addEventListener('click', () => { audio.click(); const a = (settings.armory[def.id] ??= {}); const pr = (a.plans ??= [null, null, null]); pr[+b.dataset.k!] = plan.slice(); saveSettings(); this.toast(t('ar.savedTo', { n: +b.dataset.k! + 1 })); draw(); }));
    };
    draw();
    this.on('#back', 'click', () => back());
    this.on('#clear', 'click', () => { audio.click(); plan = groups.map(() => ''); saveCur(); draw(); });
    this.on('#reset', 'click', () => {
      audio.click();
      const a = (settings.armory[def.id] ??= {}); delete a.cur; delete a.plan;
      if (art) a.lo = 0; else settings.lineup[def.cls] = { vid: def.id, loadout: 0 };
      plan = planFromItems(def, presetItems(def, 0)) ?? autoPlan(def, 'air'); setStationPlan(def.id, null); saveSettings();
      this.preview.setStores(itemsCode(presetItems(def, 0))); draw();
    });
  }


  // ================================================================== settings
  settingsScreen(back: () => void) {
    const g = settings.gfx;
    const sel = (id: string, vals: [string, string][], cur: string) => `<select id="${id}">${vals.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const range = (id: string, min: number, max: number, step: number, v: number) => `<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${v}</output>`;
    const f = (k: string, ctl: string) => `<label class="field"><span>${esc(t(k))}</span>${ctl}</label>`;
    const ck = (id: string, on: boolean, k: string) => `<label class="field check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${esc(t(k))}</span></label>`;
    this.set(`<h2>${esc(t('mm.settings'))}</h2>
      <div class="settings">
        <section><h4>${esc(t('se.language'))}</h4>
          <label class="field"><span>🌐 ${esc(t('se.language'))}</span>${langSelect()}</label>
          <p class="dim small">${esc(t('se.langNote'))}</p>
        </section>
        <section><h4>${esc(t('se.graphics'))}</h4>
          ${f('se.preset', sel('preset', [['low', t('q.low')], ['medium', t('q.medium')], ['high', t('q.high')], ['ultra', t('q.ultra')]], g.preset))}
          ${f('se.res', range('rs', 0.5, 1.5, 0.05, g.renderScale))}
          ${f('se.shadows', sel('sh', [['0', t('q.off')], ['1024', t('q.low')], ['2048', t('q.high')], ['4096', t('q.ultra')]], String(g.shadows)))}
          ${f('se.water', sel('wr', [['sky', t('se.waterSky')], ['planar', t('se.waterPlanar')]], g.waterReflections))}
          ${f('se.view', range('vd', 4000, 16000, 500, g.viewDistance))}
          ${f('se.veg', range('td', 0.1, 1, 0.05, g.treeDensity))}
          ${f('se.particles', range('pc', 1000, 12000, 500, g.particles))}
          ${f('se.clouds', range('cl', 0, 1, 0.05, g.clouds))}
          ${f('se.effects', sel('fx', [['low', t('q.low')], ['medium', t('q.medium')], ['high', t('q.high')]], g.effects))}
          ${ck('aa', g.antialias, 'se.msaa')}
          ${ck('dn', g.detailNormals, 'se.normals')}
          ${ck('autoScale', settings.adaptiveScale, 'se.autoScale')}
          ${ck('fps', settings.showFps, 'se.fps')}
        </section>
        <section><h4>${esc(t('se.controls'))}</h4>
          ${f('se.airControl', sel('ac', [['mouse', t('se.acMouse')], ['keyboard', t('se.acKeys')]], settings.airControl))}
          ${f('se.sens', range('sens', 0.2, 3, 0.05, settings.sensitivity))}
          ${ck('inv', settings.invertY, 'se.invert')}
          ${f('se.fov', range('fov', 50, 100, 1, settings.fov))}
          ${f('se.smooth', range('cs', 0, 1, 0.05, settings.camSmooth))}
          ${f('se.chase', range('cd', 0.5, 2.2, 0.05, settings.chaseDist))}
          ${f('se.touchSize', range('tsz', 0.7, 1.5, 0.05, settings.touchScale))}
        </section>
        <section><h4>${esc(t('se.audio'))}</h4>
          ${f('se.master', range('mv', 0, 1, 0.05, settings.masterVol))}
          ${f('se.weapons', range('sv', 0, 1, 0.05, settings.sfxVol))}
          ${f('se.engines', range('ev', 0, 1, 0.05, settings.engineVol))}
          ${f('se.ambience', range('amv', 0, 1, 0.05, settings.ambVol))}
          ${f('se.ui', range('uv', 0, 1, 0.05, settings.uiVol))}
          <p class="dim small">${esc(t('se.note'))}</p>
        </section>
      </div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'settings-screen');
    this.bindLang(() => this.settingsScreen(back));
    this.$$('input[type=range]').forEach((r) => r.addEventListener('input', () => { (r.nextElementSibling as HTMLOutputElement).value = (r as HTMLInputElement).value; }));
    const read = () => {
      const v = (id: string) => (this.$('#' + id) as HTMLInputElement).value, c = (id: string) => (this.$('#' + id) as HTMLInputElement).checked;
      const gfx = settings.gfx;
      gfx.renderScale = +v('rs'); gfx.shadows = +v('sh') as 0; gfx.waterReflections = v('wr') as 'sky'; gfx.viewDistance = +v('vd'); gfx.treeDensity = +v('td'); gfx.particles = +v('pc'); gfx.clouds = +v('cl'); gfx.antialias = c('aa'); gfx.detailNormals = c('dn');
      gfx.effects = v('fx') as 'high';
      settings.adaptiveScale = c('autoScale'); settings.showFps = c('fps'); settings.airControl = v('ac') as 'mouse'; settings.sensitivity = +v('sens'); settings.invertY = c('inv'); settings.fov = +v('fov'); settings.camSmooth = +v('cs'); settings.chaseDist = +v('cd'); settings.touchScale = +v('tsz');
      settings.masterVol = +v('mv'); settings.sfxVol = +v('sv'); settings.engineVol = +v('ev'); settings.ambVol = +v('amv'); settings.uiVol = +v('uv');
      saveSettings(); audio.applyVolumes(); this.host.applySettings();
    };
    this.$$('input, select').forEach((el) => el.addEventListener('change', () => {
      if (el.id === 'lang') return;
      if (el.id === 'preset') { applyPreset((el as HTMLSelectElement).value as Preset); this.settingsScreen(back); this.host.applySettings(); return; }
      read();
    }));
    this.on('#back', 'click', () => back());
    void PRESETS;
  }

  /** Wire the language picker on the current screen; switching redraws the screen in place. */
  private bindLang(rerender: () => void) {
    const s = this.root.querySelector('#lang') as HTMLSelectElement | null;
    s?.addEventListener('change', () => { const held = document.activeElement === s; setLang(s.value as Lang); rerender(); if (held) this.root.querySelector<HTMLElement>('#lang')?.focus(); });
  }

  controls(back: () => void) {
    this.set(`<h2>${esc(t('mm.controls'))}</h2><div class="help-page">${helpText()}<h3>${esc(t('ct.touch'))}</h3>
      <p>${esc(t('ct.touch1'))}</p><p>${esc(t('ct.touch2'))}</p><p>${esc(t('ct.touch3'))}</p><p>${esc(t('ct.touch4'))}</p></div>
      <div class="actions"><button id="back">${esc(t('ui.back'))}</button></div>`, 'controls');
    this.on('#back', 'click', () => back());
  }

  // ================================================================== loading
  loading(text: string) { this.set(`<div class="loading"><div class="spinner"></div><div>${esc(text)}</div></div>`, 'loading-screen'); }

  // ================================================================== respawn
  private frontVid = '';
  private pick(cls: VClass) {
    const list = this.host.frontList?.();
    return list ? { vid: (list.find(v => v.id === this.frontVid) ?? list[0]!).id, loadout: duelLoadout((list.find(v => v.id === this.frontVid) ?? list[0]!).id) } : lineupFor(cls);
  }
  respawn(mode: Mode, wait: number) {
    const front = this.host.frontList?.();
    const classes = (front ? [front[0]?.cls ?? 'tank'] : MODE_CLASSES[mode]) as VClass[];
    if (!classes.includes(this.respawnCls)) this.respawnCls = classes[0];
    this.respawnWait = wait;
    this.respawnMode = mode;
    const inspect = mode==='air' && !front && this.host.connectionStatus()==='local';
    const until = performance.now() + wait * 1000;
    this.set(`<div class="respawn">
      <div class="rhead"><h2>${esc(t('rs.title'))}${this.airSeries?' · '+esc(seriesWords().round.replace('{n}',String(this.airSeries.legs.length+1)))+' / 3':''}</h2><span id="rwait" class="dim"></span>${inspect?'<small class="dim">'+formalAirframes.length+' '+esc(lookWords().count)+'</small>':''}</div>
      <div class="tabs">${classes.map((c) => `<button class="tab ${c === this.respawnCls ? 'on' : ''}" data-c="${c}">${esc(front&&c==='jet'?t('tu.air'):clsLabel(c))}</button>`).join('')}</div>
      <div class="rbody"><div class="vlist" id="rlist"></div><div class="rside">${inspect?'<button id="airframe-inspect" type="button">'+esc(airframeWords().open)+'</button>':''}<div class="preview small"></div><div id="rinfo"></div></div></div>
      <div class="actions"><button id="menu">${esc(t('rs.menu'))}</button><button id="board">${esc(t('rs.board'))}</button><button id="spawn" class="primary big">${esc(t('rs.deploy'))}</button></div></div>`, 'respawn-screen');
    this.on('.tab', 'click', (_e, el) => { this.respawnCls = el.dataset.c as VClass; this.$$('.tab').forEach((t) => t.classList.toggle('on', t === el)); this.fillRespawn(); });
    if(inspect){
      const container=this.root.querySelector<HTMLElement>('.respawn-screen');
      container?.classList.add('air-select-enabled');
      this.on('#airframe-inspect','click',(_,el)=>{
        if(!container)return;this.endAircraftView?.(false);
        const extra=readLook(),vid=extra||lineupFor(this.respawnCls).vid,def=formalAirframes.find(v=>v.id===vid);
        if(!def)return;
        this.endAircraftView=startAirframeInspection(container,el,extra?lookName(extra):vName(def),vid,this.preview,r=>{this.previewRect=r;},this.previewRect,()=>{this.endAircraftView=null;});
      });
    }
    this.on('#menu', 'click', () => this.gameMenu(true));
    this.on('#board', 'click', () => { const b = document.querySelector('.h-board') as HTMLElement | null; if (b) b.style.display = b.style.display === 'block' ? 'none' : 'block'; });
    this.on('#spawn', 'click', () => {
      const l = this.pick(this.respawnCls);
      const at = isAir(this.respawnCls) ? (this.respawnAt || 'air') : isNaval(this.respawnCls) ? 'naval' : 'ground';
      const b = this.$('#spawn') as HTMLButtonElement;
      // A synchronous local host may detach this screen on spawn.
      const art=inspect&&this.respawnCls==='jet'?readLook():'';
      if(art)this.host.spawn(FORMAL_BASE,0,at,art);else this.host.spawn(l.vid, l.loadout, at);
      if (!b.isConnected) return;
      b.disabled = true; b.dataset.busy = '1';
      b.textContent = t('rs.deploying');
    });
    this.fillRespawn();
    clearInterval(this.respawnTimer);
    const tick = () => {
      const left = Math.max(0, (until - performance.now()) / 1000);
      this.respawnWait = left;
      const w = this.root.querySelector('#rwait'); const b = this.root.querySelector('#spawn') as HTMLButtonElement | null;
      if (!w || !b) { clearInterval(this.respawnTimer); return; }
      w.textContent = left > 0 ? t('rs.readyIn', { s: Math.ceil(left) }) : t('rs.ready');
      if (!b.dataset.busy) b.disabled = left > 0;
    };
    tick(); this.respawnTimer = window.setInterval(tick, 250);
  }

  private fillRespawn() {
    const cls = this.respawnCls;
    const front = this.host.frontList?.();
    const formal=!front&&cls==='jet'&&this.respawnMode==='air'&&this.host.connectionStatus()==='local';
    const art=front?(isDuelAir(this.pick(cls).vid)?this.pick(cls).vid:''):formal?readLook():'';
    const list = front ?? (formal?formalAirframes:ALL_VEHICLES.filter((v) => v.cls === cls && (!offlineHull(v.id) || this.host.connectionStatus() === 'local')));
    const cur = art?{vid:art,loadout:0}:this.pick(cls);
    if (!list.some(v => v.id === cur.vid)) {
      settings.lineup[cls] = { vid: list[0].id, loadout: 0 };
      this.fillRespawn(); return;
    }
    const rl = this.$('#rlist');
    rl.innerHTML = list.map((v) => `<button class="vitem ${v.id === cur.vid ? 'on' : ''}" data-v="${v.id}"><b>${esc(extraLook(v.id)?lookName(v.id):vName(v))}${vTag(v)}</b><span>${esc(isDuelAir(v.id)?vRole(VEHICLES[v.id]!):extraLook(v.id)?lookWords().extra:vRole(v))}</span></button>`).join('');
    rl.querySelectorAll('.vitem').forEach((b) => b.addEventListener('click', () => { audio.click(); const vid = (b as HTMLElement).dataset.v!; if(front){this.frontVid=vid;this.fillRespawn();return;} if(formal)saveLook(vid); if(!extraLook(vid)){settings.lineup[cls] = { vid, loadout: cur.vid === vid ? cur.loadout : 0 }; saveSettings();} this.fillRespawn(); }));
    const def = list.find((v) => v.id === cur.vid)!;
    this.preview.show(def.id);
    if(art){
      const ri=this.$('#rinfo');if(!this.respawnAt)this.respawnAt='air';
      const own=isDuelAir(art)?VEHICLES[art]:undefined; // its own flight data and weapons (duelair.ts): presets only
      const ad=own??armedDef(art), lo=own?duelLoadout(art):artLoadout(art);
      // a look without an armory of its own: one fixed load, listed with its gun
      const fixed=ad?null:lookLoadout(art);
      if(ad&&!own)this.preview.setStores(itemsCode(jetItems(ad,lo)));
      else if(fixed)this.preview.setStores(itemsCode(fixed.items));
      const fixedList=fixed?[td((lookGun(art) as {name:string}|undefined)?.name??''),...fixed.items.map(([id,n])=>`${n}× ${td(STORE_BY_ID.get(id)!.name)}`)].filter(Boolean):[];
      ri.innerHTML=`<h3>${esc(lookName(art))}</h3><p class="dim small">${esc(own?td(own.desc):lookWords().note)}</p>${own?statBars(own):''}
        ${own?`<div class="loadouts">${own.loadouts!.map((l,i)=>`<button class="lo ${i===lo?'on':''}" data-i="${i}">${esc(td(l.name))}</button>`).join('')}</div>`:ad?loadoutButtons(ad,lo,false):''}
        ${ad?`<div class="wlist small">${weaponSummary(ad,lo).map((w) => `<div>${esc(w)}</div>`).join('')}</div>`:fixedList.length?`<div class="wlist small">${fixedList.map((w)=>`<div>${esc(w)}</div>`).join('')}</div>`:''}
        ${(()=>{const ns=this.host.nukeStatus?.(),items=ad&&!own?jetItems(ad,lo):[];if(!ns||!items.some(([id])=>id.startsWith('nuke')))return'';return `<p class="small ${ns.ok?'good':'bad'}">${esc(t(ns.ok?'sk.respawnOk':'sk.respawnNo',{need:ns.need,lead:ns.lead}))}</p>`;})()}
        ${this.skinPicker(def)}
        <div class="loadouts"><b>${esc(t('rs.start'))}</b>${['air','airfield'].map(at=>`<button class="at ${this.respawnAt===at?'on':''}" data-at="${at}">${esc(t(at==='air'?'rs.inAir':'rs.runway'))}</button>`).join('')}</div>`;
      this.bindSkins(ri, def);
      ri.querySelectorAll('.lo').forEach((b) => b.addEventListener('click', () => { audio.click(); (settings.armory[art] ??= {}).lo = +(b as HTMLElement).dataset.i!; saveSettings(); this.fillRespawn(); }));
      ri.querySelector('.ar-edit')?.addEventListener('click', () => { audio.click(); const mode = this.host.gameMode(); this.armory(art, () => this.respawn(mode ?? 'air', this.respawnWait)); });
      ri.querySelectorAll('.at').forEach(b=>b.addEventListener('click',()=>{this.respawnAt=(b as HTMLElement).dataset.at!;this.fillRespawn();}));return;
    }
    if (isAir(def.cls) && def.loadouts) this.preview.setStores(itemsCode(jetItems(def, cur.loadout)));
    const ri = this.$('#rinfo');
    const air = isAir(cls);
    if (!this.respawnAt) this.respawnAt = 'air';
    ri.innerHTML = `<h3>${esc(vName(def))}</h3>${isNaval(def.cls)&&!isWorkboat(def.id)&&this.host.connectionStatus()==='local'?deckButton(def.id):''}<p class="dim small vehicle-intro">${esc(vDesc(def))}</p>
      ${loadoutButtons(def, cur.loadout, false)}
      ${this.skinPicker(def)}
      <div class="wlist small">${weaponSummary(def, cur.loadout).map((w) => `<div>${esc(w)}</div>`).join('')}</div>
      ${def.adSlots ? this.adBlurb(def) : ''}
      ${air ? `<div class="loadouts"><b>${esc(t('rs.start'))}</b><button class="at ${this.respawnAt === 'air' ? 'on' : ''}" data-at="air">${esc(t('rs.inAir'))}</button><button class="at ${this.respawnAt === 'airfield' ? 'on' : ''}" data-at="airfield">${esc(t('rs.runway'))}</button></div>` : ''}`;
    ri.querySelectorAll('.lo').forEach((b) => b.addEventListener('click', () => { audio.click(); settings.lineup[cls] = { vid: def.id, loadout: +(b as HTMLElement).dataset.i! }; saveSettings(); this.fillRespawn(); }));
    ri.scrollTop = 0;
    this.bindSkins(ri, def);
    ri.querySelector('.cw-edit')?.addEventListener('click',()=>openDeck({id:def.id,fixed:true,close:()=>{if(this.screen==='respawn-screen')this.fillRespawn();}}));
    ri.querySelector('.ad-edit')?.addEventListener('click', () => { const mode = this.host.gameMode(); this.adEditor(def.id, () => this.respawn(mode ?? 'naval', this.respawnWait)); });
    ri.querySelector('.ar-edit')?.addEventListener('click', () => { audio.click(); const mode = this.host.gameMode(); this.armory(def.id, () => this.respawn(mode ?? 'air', this.respawnWait)); });
    ri.querySelectorAll('.at').forEach((b) => b.addEventListener('click', () => { audio.click(); this.respawnAt = (b as HTMLElement).dataset.at!; this.fillRespawn(); }));
  }

  spawnFailed() { const b = this.root.querySelector('#spawn') as HTMLButtonElement | null; if (b) { b.textContent = t('rs.deploy'); b.disabled = false; delete b.dataset.busy; } }

  // ================================================================== in-game menu & chat
  gameMenu(fromRespawn = false) {
    this.set(`<div class="gmenu"><h2>${esc(t('gm.paused'))}</h2><p class="dim">${esc(t(this.host.connectionStatus() === 'local' ? 'gm.offline' : 'gm.online'))}</p>
      <button class="big primary" id="resume">${esc(t(fromRespawn ? 'ui.back' : 'gm.resume'))}</button>
      ${fromRespawn ? '' : `<button class="big" id="hangar">${esc(t('gm.hangar'))}</button>`}
      <button class="big" id="settings">${esc(t('mm.settings'))}</button><button class="big" id="controls">${esc(t('mm.controls'))}</button><button class="big" id="fs">${esc(t('mm.fullscreen'))}</button><button class="big" id="hudlevel">${esc(hudLevelName(hudLevel()))}</button>
      <label class="field langpick"><span>🌐</span>${langSelect()}</label>
      <button class="big danger" id="leave">${esc(t('gm.leave'))}</button></div>`, 'gmenu-screen');
    this.bindLang(() => this.gameMenu(fromRespawn));
    this.on('#resume', 'click', () => (fromRespawn ? this.respawn(this.respawnMode, this.respawnWait) : this.host.resumeGame()));
    this.on('#hangar', 'click', () => { this.host.suicide(); this.host.resumeGame(); });
    this.on('#settings', 'click', () => this.settingsScreen(() => this.gameMenu(fromRespawn)));
    this.on('#controls', 'click', () => this.controls(() => this.gameMenu(fromRespawn)));
    this.on('#fs', 'click', () => import('./game').then((g) => g.toggleFullscreen()));
    this.on('#hudlevel', 'click', () => { this.$('#hudlevel').textContent = hudLevelName(nextHudLevel()); });
    this.on('#leave', 'click', () => this.host.leaveBattle());
  }

  chat() {
    this.set(`<div class="chatbox"><input id="chat" maxlength="140" placeholder="${esc(t('ch.placeholder'))}" autocomplete="off"></div>`, 'chat-screen');
    const inp = this.$('#chat') as HTMLInputElement;
    inp.focus();
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Enter') { this.host.chat(inp.value); this.host.resumeGame(); }
      if (e.key === 'Escape') this.host.resumeGame();
    });
  }

  // ================================================================== results
  results(r: any, myTeam: number, pid: number) {
    const series=this.airSeries, sw=seriesWords();
    if(series&&!series.add(r.winner,myTeam))return;
    const won = r.winner === myTeam, draw = r.winner === -1;
    const team = (tm: number) => (r.players as any[]).filter((p) => p.team === tm).sort((a, b) => b.score - a.score);
    const rows = (l: any[]) => l.map((p) => `<tr class="${p.id === pid ? 'me' : ''}"><td>${esc(p.name)}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${p.assists}</td><td>${p.caps}</td><td>${p.score}</td></tr>`).join('');
    const head = `<tr><th>${esc(t('sb.player'))}</th><th>${esc(t('sb.k'))}</th><th>${esc(t('sb.d'))}</th><th>${esc(t('sb.a'))}</th><th>${esc(t('sb.caps'))}</th><th>${esc(t('sb.score'))}</th></tr>`;
    const reason = r.rc ? t('rc.' + r.rc, { team: t(r.winner === myTeam ? 'sb.yourTeam' : 'sb.enemyTeam') }) : r.reason;
    const table=`<div class="rteams"><div><h3 class="ally">${esc(t('sb.yourTeam'))}</h3><table>${head}${rows(team(myTeam))}</table></div><div><h3 class="enemy">${esc(t('sb.enemyTeam'))}</h3><table>${head}${rows(team(1 - myTeam))}</table></div></div>`;
    const resultLabel=esc(t(draw ? 'res.draw' : won ? 'res.win' : 'res.lose'));
    const info=`<p class="dim">${esc(reason)} · ${esc(t('res.tickets'))} ${r.tickets[myTeam]} : ${r.tickets[1-myTeam]}</p>`;
    if(series){
      const final=series.done, status=final?(series.wins===series.losses?sw.drawn:series.wins>series.losses?sw.won:sw.lost):sw.round.replace('{n}',String(series.legs.length))+' · '+sw.outcome[series.legs.at(-1)!];
      const legs=series.legs.map((v,i)=>esc(sw.round.replace('{n}',String(i+1)))+' · '+esc(sw.outcome[v])).join('　/　');
      this.set(`<div class="results"><p class="eyebrow">${esc(final?sw.final:sw.series)} · ${esc(mapName(series.options.map))}</p><h1>${esc(status)}</h1>
        <p id="series-score" role="status">${esc(sw.progress)} <b>${series.wins} : ${series.losses}</b></p><p>${legs}</p>
        <div class="actions"><button id="leave">${esc(t('res.leave'))}</button><button id="series-advance" class="primary">${esc(final?sw.again:sw.next)}</button></div>
        <details><summary>${esc(sw.details)} · ${resultLabel}</summary>${info}${table}</details></div>`,'air-series-results');
      this.on('#leave','click',()=>this.host.leaveBattle());
      this.on('#series-advance','click',(_e,el)=>{
        if(this.screen!=='air-series-results'||this.airSeries!==series||(el as HTMLButtonElement).disabled)return;
        (el as HTMLButtonElement).disabled=true;
        if(final)this.airSeries=new AirSeries(series.options);else if(!series.advance())return;
        this.host.startOffline(series.options,false,[],0,true);
      });
      this.$('#series-advance').focus({preventScroll:true});return;
    }
    this.set(`<div class="results"><h1 class="${draw ? '' : won ? 'win' : 'lose'}">${resultLabel}</h1>${info}${table}
      <p class="dim">${esc(t('res.next'))}</p><div class="actions"><button id="leave">${esc(t('res.leave'))}</button><button id="stay" class="primary">${esc(t('res.stay'))}</button></div></div>`, 'results-screen');
    this.on('#leave', 'click', () => this.host.leaveBattle());
    this.on('#stay', 'click', () => this.host.resumeGame());
  }
}

export { isTouch };

