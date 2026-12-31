import { isDuelAir } from '../shared/duelair';
import { duelLoadout, duelMeets } from './duelPlay';
import {frontRoster} from '../shared/fronts';
import {formalAirframes,extraLook,lookName,readLook,FORMAL_BASE} from './formalAirLooks';
import { armedDef } from '../shared/armory';
import {blockedAirframeRoster} from './airframeInspection';
import {airDuelUrl,airDuelWords} from './offlineAirDuel';
import {DesertRoadcut} from './desertRoadcut';
import {ROADCUT_HASH,roadcutUrl} from './desertRoadcutState';
import './desertRoadcut.css';
import {TideAirRally} from './tideAirRally';
import {RALLY_HASH,rallyUrl} from './tideAirState';
import './tideAirRally.css';
import {openAirGroundStudy,airStudyName,airStudyActive} from './render/airGroundStudy';
// Entry point: owns the renderer, the network transport and the current match, and wires the UI to them.
import * as THREE from 'three';
import './style.css';
import './missionArtifacts/twoIslandsPicker.css';
import {showOpening} from './titleScreen';
import './titleScreen.css';
import {HarborTitle} from './harborTitle';
import { openDock, dockActive } from './dock';
import { openDeck, deckActive, deckName } from './deck/editor';
import { diveName, openDive, diveActive } from './dive/mode';
import { MODE_CLASSES, RoomOpts } from '../shared/protocol';
import { ALL_VEHICLES, SHIPS, VEHICLES, isAir } from '../shared/vehicles';
import { lookLoadout } from '../shared/armory';
import { audio } from './audio';
import { barrelMuzzle, mountGeom } from '../shared/physics';
import { Game, GameHooks } from './game';
import { Input, lockPointer } from './input';
import {RotorPractice} from './rotorPractice';
import {ROTOR_MISSION_HASH,rotorMissionUrl} from './rotorMission';
import {GroundPractice,groundLabel} from './groundPractice';
import './groundPractice.css';
import {MetroPortExplore,METRO_PORT_HASH,metroPortUrl} from './metroPortExplore';
import './metroPortExplore.css';
import './metroTowerRoute.css';
import type {MetroTowerRoute} from './metroTowerRoute';
import { FlightPractice } from './flightPractice';
import type {PracticeRegion} from './practiceFields';
import {recordPracticeRoute,type PracticeViewCarry} from './practiceViewCarry';
import { prepareBigMap } from './big/load';
import { MAP_BY_ID } from '../shared/maps';
import { LocalTransport, Transport, WsTransport, defaultServerUrl } from './net';
import { warmModels, modelReady } from './render/models';
import { botClasses } from '../shared/ai';
import { offlineHull } from '../shared/fleet';
import { settings, saveSettings } from './settings';
import { getLang, detectLang, onLangChange, setLang, t as tx, tOr } from './i18n';
import { Preview, UI, UiHost, customFor, jetItems, artLoadout } from './ui';
import { restorePrivate } from './privateSkin';
import { applyTitle, gameName } from './brand';

setLang(detectLang(), false);
applyTitle();onLangChange(applyTitle);
// the plain loading notice in index.html stays up only until the game code is running
document.getElementById?.('boot')?.remove();
const rotateText = () => {
  const r=document.getElementById('rotate');if(!r)return;
  r.textContent=tx('ui.rotate');
  const b=document.createElement('button');b.id='portrait-dive';b.textContent=diveName();
  b.onclick=()=>{if(document.querySelector('#ui .screen.main')&&!(window as any).app?.game)openDive();};r.appendChild(b);
  const c=document.createElement('button');c.id='portrait-loadout';c.textContent=deckName();
  c.onclick=()=>{if(document.querySelector('#ui .screen.main')&&!(window as any).app?.game)(window as any).app?.ui?.showDeck();};r.appendChild(c);
  const d=document.createElement('button');d.id='portrait-airart';d.textContent=airStudyName();
  d.onclick=()=>{if(document.querySelector('#ui .screen.main')&&!(window as any).app?.game)openAirGroundStudy();};r.appendChild(d);
  const duel=document.createElement('button');duel.id='portrait-air-duel';duel.textContent=airDuelWords().title;
  duel.onclick=()=>{if(document.querySelector('#ui .screen.main'))(window as any).app?.ui?.offlineAirDuel();};r.appendChild(duel);
  const ground=document.createElement('button');ground.id='portrait-ground';ground.textContent=groundLabel();
  ground.onclick=()=>{if(document.querySelector('#ui .screen.main'))(window as any).app?.startGroundPractice();};r.appendChild(ground);
  const heli=document.createElement('button');heli.id='portrait-rotor';heli.textContent=tx('fp.rotor');
  heli.onclick=()=>{if(document.querySelector('#ui .screen.main'))(window as any).app?.startRotorPractice();};r.appendChild(heli);
};
rotateText(); onLangChange(rotateText);

class App implements UiHost, GameHooks {
  renderer: THREE.WebGLRenderer;
  canvas = document.getElementById('view') as HTMLCanvasElement;
  overlay = document.getElementById('overlay') as HTMLCanvasElement;
  hudRoot = document.getElementById('hud') as HTMLElement;
  input: Input;
  ui: UI;
  preview: Preview;
  transport: Transport | null = null;
  online: WsTransport | null = null;
  game: Game | null = null;
  private practice: FlightPractice | null = null;
  private rotor: RotorPractice | null = null;
  private rotorMission=false;
  private ground: GroundPractice | null = null;
  private tower: MetroTowerRoute | null = null;
  private towerOpening = false;
  private metroPort:MetroPortExplore|DesertRoadcut|null=null;
  private roadcut=false;
  private tideAir:TideAirRally|null=null;
  tutorial = false;
  /** handles for diagnostics and automated checks */
  readonly settings = settings;
  readonly audio = audio;
  private last = performance.now();
  private menuOpen = false;
  private harbor:HarborTitle|null=null;
  private harborFailed=false;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: settings.gfx.antialias, powerPreference: 'high-performance', stencil: false });
    // reading every program's log back stalls the page (Codex T6: a quarter to a third of the loading samples); open the page with ?shaderlog to see them
    this.renderer.debug.checkShaderErrors = location.search.includes("shaderlog");
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.input = new Input(this.canvas, document.getElementById('touch') as HTMLElement);
    this.input.onAnyInput = () => audio.unlock();
    this.preview = new Preview(this.renderer);
    this.ui = new UI(document.getElementById('ui') as HTMLElement, this, this.preview);
    // a private skin redeemed earlier on this device is opened again (privateSkin.ts); the hangar redraws when it is
    void restorePrivate().then(() => this.ui.privateChanged());
    this.resize();
    addEventListener('resize', () => this.resize());
    screen.orientation?.addEventListener?.('change', () => this.resize());
    document.addEventListener('pointerlockchange', () => {
      // losing pointer lock with Esc on desktop opens the pause menu
      if (!document.pointerLockElement && this.game && !this.menuOpen && !this.ui.screen && !this.input.touchActive) this.onMenu();
    });
    // invites: ?room=CODE joins directly
    const code = new URLSearchParams(location.search).get('room');
    this.ui.mainMenu();
    if (code && /^[A-Z0-9]{5}$/i.test(code)) {
      this.pendingJoin=code.toUpperCase();
      if(defaultServerUrl(settings.server))this.startOnline(settings.server);
      else this.ui.browser();
    }
    requestAnimationFrame(() => this.loop());
    // Only warm the saved lineup while the menu is idle, at most one per
    // callback. No whole-roster blocking callback during the first battle.
    const queue=Array.from(new Set(Object.values(settings.lineup).map(x=>x.vid))).filter(id=>VEHICLES[id]);
    const idle=()=>{
      if(this.game||this.practice||this.rotor||this.ground||this.tower||this.metroPort||this.tideAir||this.ui.screen!=='main'||!queue.length)return;
      if(!document.hidden&&!dockActive()&&!diveActive()&&!deckActive()&&!airStudyActive()){
        const vid=queue.shift()!;
        if(!modelReady(vid))warmModels([vid]);
      }
      if(queue.length)setTimeout(schedule,220);
    };
    const schedule=()=>{
      if(typeof requestIdleCallback==='function')requestIdleCallback(idle);
      else setTimeout(idle,140);
    };
    if(queue.length)setTimeout(schedule,850);
  }
  private pendingJoin = '';

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (this.game) this.game.resize();
    else { this.renderer.setPixelRatio((this.practice||this.rotor||this.ground||this.tower||this.metroPort||this.tideAir)?dpr*settings.gfx.renderScale:dpr); this.renderer.setSize(innerWidth, innerHeight, false); this.practice?.resize(); this.rotor?.resize(); this.ground?.resize();this.tower?.resize();this.metroPort?.resize();this.tideAir?.resize(); }
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    // frames up to 0.35 s long run at full length, so the game keeps real time down to about 3 frames a second
    // (the local vehicle is stepped in pieces of at most 1/45 s); a longer gap, such as a background tab, is cut short
    const dt = Math.min(0.35, (now - this.last) / 1000);
    this.last = now;
    if(this.tideAir){
      try{this.tideAir.frame(dt);}catch(error){console.error('Tide Run',error);this.stopTideAir();this.ui.toast(tx('fp.unavailable'));}
      return;
    }
    if(this.metroPort){
      try{this.metroPort.frame(dt);}catch(error){console.error('Metro port',error);this.stopMetroPort();this.ui.toast(tx('gp.unavailable'));}
      return;
    }
    if(this.tower){
      try{this.tower.frame(dt);}catch(error){console.error('Tower route',error);this.stopMetroTower();this.ui.toast(tx('gp.unavailable'));}
      return;
    }
    if(this.ground){
      try{this.ground.frame(dt);}catch(error){console.error('Field relay',error);this.stopGroundPractice();this.ui.toast(tx('gp.unavailable'));}
      return;
    }
    if(this.rotor){
      try{this.rotor.frame(dt);}catch(error){console.error('Rotor practice',error);this.stopRotorPractice();this.ui.toast(tx('fp.unavailable'));}
      return;
    }
    if (this.practice) {
      try { this.practice.frame(dt); }
      catch (error) { console.error('Flight practice',error); this.stopPractice(); this.ui.toast(tx('fp.unavailable')); }
      return;
    }
    if(!this.game && (dockActive()||diveActive()||deckActive()||airStudyActive()||this.ui.screen==='loading-screen'))return;
    if (this.game) {
      this.game.paused = this.menuOpen;
      this.input.setEnabled(!this.menuOpen && !this.ui.screen);
      this.game.frame(dt);
      this.renderPreviewIfAny(dt);
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearColor(0x0b1118);
      this.renderer.clear();
      if(this.ui.screen==='main'&&!this.harborFailed){
        try{
          this.harbor??=new HarborTitle();
          this.harbor.render(this.renderer,dt,innerWidth,innerHeight);
          return;
        }catch(error){this.harborFailed=true;console.warn('Title harbor unavailable',error);}
      }
      this.renderPreviewIfAny(dt, true);
    }
  }

  private renderPreviewIfAny(dt: number, background = false) {
    const el = this.ui.previewRect;
    if (!el && !background) return;
    let x = 0, y = 0, w = innerWidth, h = innerHeight;
    if (el) { const r = el.getBoundingClientRect(); x = r.left; y = innerHeight - r.bottom; w = r.width; h = r.height; }
    else if (!this.preview.vid) this.preview.show('sh_tico');
    if (w < 4 || h < 4) return;
    this.renderer.toneMappingExposure = 1;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.preview.render(this.renderer, dt, x, y, w, h);
  }

  startFlightPractice(region:PracticeRegion='isles',initialVid?:string,initialView?:PracticeViewCarry) {
    if (this.practice || this.rotor || this.ground || this.tower || this.towerOpening || this.metroPort || this.tideAir || this.game) return;
    this.closeGame();
    this.online?.close(); this.online = null; this.pendingJoin = '';
    this.ui.hide();
    try { this.practice = new FlightPractice(this.renderer,this.input,this.canvas,() => this.stopPractice(),region,(next,vid,view)=>{
      this.stopPractice(true);
      this.startFlightPractice(next,vid,view);
    },initialVid,initialView,recordPracticeRoute); this.resize(); }
    catch (error) { console.error('Flight practice',error); this.stopPractice(); this.ui.toast(tx('fp.unavailable')); }
  }

  startTideAir(){
    if(this.game||this.practice||this.rotor||this.ground||this.tower||this.towerOpening||this.metroPort||this.tideAir||
      (this.ui.screen!=='offline-missions'&&this.ui.screen!=='main'))return;
    this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';
    this.input.releaseAll();this.input.setEnabled(false);this.ui.hide();
    try{
      this.tideAir=new TideAirRally(this.renderer,this.canvas,()=>this.stopTideAir());
      try{history.replaceState(null,'',location.pathname+location.search+RALLY_HASH);}catch{}
      this.resize();
    }catch(error){console.error('Tide Run',error);this.stopTideAir();this.ui.toast(tx('fp.unavailable'));}
  }
  private stopTideAir(){
    this.tideAir?.dispose();this.tideAir=null;this.ui.offlineMissions();this.resize();
    if(location.hash===RALLY_HASH)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    document.getElementById('b-tide-air')?.focus({preventScroll:true});
  }
  startDesertRoadcut(){
    if(this.game||this.practice||this.rotor||this.ground||this.tower||this.towerOpening||this.metroPort||this.tideAir||(this.ui.screen!=='offline-missions'&&this.ui.screen!=='main'))return;
    this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';
    this.input.releaseAll();this.input.setEnabled(false);this.ui.hide();this.roadcut=true;
    try{
      this.metroPort=new DesertRoadcut(this.renderer,this.canvas,()=>this.stopMetroPort());
      try{history.replaceState(null,'',location.pathname+location.search+ROADCUT_HASH);}catch{}
      this.resize();
    }catch(error){console.error('Desert roadcut',error);this.stopMetroPort();this.ui.toast(tx('gp.unavailable'));}
  }
  startMetroPort(){
    if(this.game||this.practice||this.rotor||this.ground||this.tower||this.towerOpening||this.metroPort||this.tideAir||
      (this.ui.screen!=='offline-missions'&&this.ui.screen!=='main'))return;
    this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';
    this.input.releaseAll();this.input.setEnabled(false);this.ui.hide();
    try{
      this.metroPort=new MetroPortExplore(this.renderer,this.canvas,()=>this.stopMetroPort());
      try{history.replaceState(null,'',location.pathname+location.search+METRO_PORT_HASH);}catch{/* local files */}
      this.resize();
    }catch(error){console.error('Metro port',error);this.stopMetroPort();this.ui.toast(tx('gp.unavailable'));}
  }
  private stopMetroPort(){
    this.metroPort?.dispose();this.metroPort=null;this.ui.offlineMissions();this.resize();
    const road=this.roadcut;this.roadcut=false;
    if(location.hash===METRO_PORT_HASH||location.hash===ROADCUT_HASH)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    document.getElementById(road?'b-desert-roadcut':'b-metro-port')?.focus({preventScroll:true});
  }
  private returnToMissions=false;
  startGroundPractice(district=false){
    if(this.ground||this.rotor||this.practice||this.tower||this.towerOpening||this.metroPort||this.tideAir||this.game||(this.ui.screen!=='main'&&!(district&&this.ui.screen==='offline-missions')))return;
    this.returnToMissions=district;
    this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';
    this.input.setEnabled(false);this.ui.hide();
    try{
      this.ground=new GroundPractice(this.renderer,this.canvas,()=>this.stopGroundPractice(),district);
      document.body.classList.add('ground-practice-open');this.resize();
    }catch(error){console.error('Field relay',error);this.stopGroundPractice();this.ui.toast(tx('gp.unavailable'));}
  }
  private stopGroundPractice(){
    this.ground?.dispose();this.ground=null;document.body.classList.remove('ground-practice-open');
    if(this.returnToMissions)this.ui.offlineMissions('b-district-mission');else this.ui.mainMenu();this.resize();
    if(location.hash==='#ground-practice'||location.hash==='#offline-missions/district')try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    document.getElementById(this.returnToMissions?'b-district-mission':'b-ground-practice')?.focus({preventScroll:true});this.returnToMissions=false;
  }

  async startMetroTower(){
    const screen=this.ui.screen;
    if(this.towerOpening||this.tower||this.metroPort||this.tideAir||this.ground||this.rotor||this.practice||this.game||(screen!=='main'&&screen!=='offline-missions'))return;
    this.towerOpening=true;
    try{
      const {MetroTowerRoute}=await import('./metroTowerRoute');
      if(this.ui.screen!==screen||this.metroPort||this.tideAir||this.game||this.ground||this.rotor||this.practice)return;
      this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';this.ui.hide();
      this.tower=new MetroTowerRoute(this.renderer,()=>this.stopMetroTower());this.resize();
    }catch(error){console.error('Tower route',error);this.stopMetroTower();this.ui.toast(tx('gp.unavailable'));}
    finally{this.towerOpening=false;}
  }
  private stopMetroTower(){
    this.tower?.dispose();this.tower=null;document.getElementById('metro-tower-route')?.remove();this.ui.offlineMissions();this.resize();
    if(location.hash==='#offline-missions/tideglass')try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    document.getElementById('b-tower-mission')?.focus({preventScroll:true});
  }

  startRotorPractice(mission=false){
    if(this.game||this.practice||this.rotor||this.ground||this.tower||this.towerOpening||this.metroPort||this.tideAir||
      (this.ui.screen!=='main'&&!(mission&&this.ui.screen==='offline-missions')))return;
    this.rotorMission=mission;
    this.closeGame();this.online?.close();this.online=null;this.pendingJoin='';
    this.input.releaseAll();this.input.setEnabled(false);this.ui.hide();
    try{
      this.rotor=new RotorPractice(this.renderer,this.canvas,()=>this.stopRotorPractice(),mission);
      if(mission)try{history.replaceState(null,'',location.pathname+location.search+ROTOR_MISSION_HASH);}catch{/* local files */}
      document.body.classList.add('rotor-practice-open');
      this.resize();
    }catch(error){console.error('Rotor practice',error);this.stopRotorPractice();this.ui.toast(tx('fp.unavailable'));}
  }
  private stopRotorPractice(){
    this.rotor?.dispose();this.rotor=null;document.body.classList.remove('rotor-practice-open');
    const mission=this.rotorMission;this.rotorMission=false;
    if(mission)this.ui.offlineMissions();else this.ui.mainMenu();
    this.resize();
    if(location.hash==='#rotor-practice'||location.hash===ROTOR_MISSION_HASH)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    document.getElementById(mission?'b-rotor-mission':'b-rotor-practice')?.focus({preventScroll:true});
  }

  private stopPractice(changingRegion=false) {
    this.practice?.dispose();
    this.practice = null;
    // No transient title screen, focus jump or empty route between neighboring practice maps.
    if(changingRegion)return;
    this.ui.mainMenu();
    this.resize();
    if(location.hash.startsWith('#flight-practice'))try{history.replaceState(history.state,'',location.pathname+location.search);}catch{/* embedded preview */}
    document.getElementById('b-flight-practice')?.focus({preventScroll:true});
  }

  // ------------------------------------------------------------------ transports
  startOnline(server: string) {
    const url = defaultServerUrl(server);
    if (this.online) this.online.close();
    this.online=null;
    if(!url){this.ui.setStatus('offline',tx('br.notConfigured'));return;}
    const t = new WsTransport(url, settings.name);
    this.online = t;
    t.onMessage = (m) => this.onMessage(t, m);
    t.onStatus = (s, d) => {
      this.ui.setStatus(s, d);
      if (s === 'online' && this.pendingJoin) { t.send({ t: 'join', code: this.pendingJoin }); this.pendingJoin = ''; }
      if (s === 'error' && this.game && this.transport === t) { this.endGame(); this.ui.mainMenu(); this.ui.toast(d ?? tx('err.lost')); }
    };
  }

  private battleFromMissions=false;
  startOffline(opts: RoomOpts, tutorial: boolean, fleet?: string[], opening?:number, returnToMissions=false) {
    this.closeGame();
    this.battleFromMissions=returnToMissions;
    if(returnToMissions){this.online?.close();this.online=null;this.pendingJoin='';}
    this.tutorial = tutorial;
    this.ui.loading(tx('ld.building'));
    const start=()=>this.withMap(opts.map,()=>{
      const t = new LocalTransport({ ...opts, radar: opts.radar ?? (settings.simpleRadar ? 'simple' : 'real') }, settings.name, fleet, opening);
      this.transport = t;
      t.onMessage = (m) => this.onMessage(t, m);
    });
    if(!opts.bots){setTimeout(start,50);return;}
    // The AI roster changes during an offline match: every respawn picks a type of its classes at random, and the
    // first appearance of a type built its model on the spot (0.1 to 0.4 s of frozen frame per type, for the whole
    // match). Prepare those prototypes before the room clock starts, one per frame, so the progress display stays
    // live. Ships as before; the other classes within a time cap (the rest is built while the spawn screen shows).
    const picks=opts.front?[]:Object.values(settings.lineup).map(v=>v.vid);
    const ships=new Set(SHIPS.map(v=>v.id));
    const classes=botClasses(opts.mode);
    const byClass=(c:string)=>ALL_VEHICLES.filter(v=>v.cls===c&&!offlineHull(v.id)).map(v=>v.id);
    const naval=opts.mode==='naval';
    const work=Array.from(new Set(naval?[...picks,...(fleet??[]),...ships].filter(v=>ships.has(v)):[...(opts.mode==='air'&&!opts.front?duelMeets(readLook()).map(v=>v.id):[]),...picks.filter(v=>VEHICLES[v]&&classes.includes(VEHICLES[v].cls)),...(opts.front?frontRoster(opts).map(v=>v.id):classes.flatMap(byClass))])).filter(v=>VEHICLES[v]&&!modelReady(v));
    if(!work.length){setTimeout(start,50);return;}
    const lang=getLang();
    const prefix=naval?(lang==='zh-CN'?'准备舰船模型':lang==='ja'?'艦艇モデルを準備中':'Preparing ship models'):(lang==='zh-CN'?'准备模型':lang==='ja'?'モデルを準備中':'Preparing models');
    let i=0;const began=performance.now(),cap=naval?Infinity:4000;
    const status=document.querySelector<HTMLElement>('#ui .loading > div:last-child');
    const step=()=>{
      if(i>=work.length||performance.now()-began>cap){start();return;}
      if(status)status.textContent=prefix+'  '+(i+1)+' / '+work.length;
      warmModels([work[i++]]);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  send(msg: any) { (this.online ?? this.transport)?.send(msg); }

  connectionStatus() { return this.transport?.local ? 'local' : this.online?.status ?? 'offline'; }
  nukeStatus() { return this.game && !this.game.ended ? this.game.nukeStatus() : null; }
  inGame() { return !!this.game; }
  gameMode() { return this.game?.opts.mode ?? null; }
  frontList() { const g = this.game; return g?.opts.front ? frontRoster(g.opts, g.team) : null; }

  private onMessage(t: Transport, m: any) {
    if (this.practice || this.ground || this.metroPort || this.tower || this.tideAir) return;
    switch (m.t) {
      case 'welcome': if (!t.local) this.ui.serverMaps = Array.isArray(m.maps) ? m.maps.map(String) : []; return;
      case 'rooms': this.ui.setRooms(m.list); return;
      case 'error': this.ui.toast(m.code ? tOr('err.' + m.code, m.m ?? tx('err.generic'), { c: m.c ?? '' }) : m.m ?? tx('err.generic')); if (!this.game && this.ui.screen === 'loading-screen') this.ui.browser(); return;
      case 'left': return;
      case 'joined':
        if (this.game && this.game.code === m.code && this.transport === t) { this.game.onMessage(m); return; }
        this.closeGame(t);
        this.transport = t;
        if (!t.local) (t as WsTransport).room = m.code;
        this.ui.loading(tx('ld.loading', { n: m.opts.name }));
        // let the loading screen paint before the heavy world build
        setTimeout(() => this.withMap(m.opts.map, () => { if (this.transport === t) this.beginGame(t, m); }, () => { if (!t.local) t.send({ t: 'leave' }); }), 30);
        return;
    }
    if (this.game && this.transport === t) this.game.onMessage(m);
  }

  private mapJob = 0;
  /** A streamed map needs its first tiles before a match can be built on it; the others go straight on. */
  private withMap(id: string, go: () => void, failed?: () => void) {
    const def = MAP_BY_ID[id], job = ++this.mapJob;
    if (!def?.tiles) { go(); return; }
    const line = document.querySelector<HTMLElement>('#ui .loading > div:last-child');
    const show = (f: number) => { if (line && job === this.mapJob) line.textContent = tx('ld.map', { p: Math.round(f * 100) }); };
    show(0);
    prepareBigMap(def.tiles, show).then(() => { if (job === this.mapJob) go(); }, (e) => {
      if (job !== this.mapJob) return;
      console.error(e); failed?.();
      this.ui.toast(tx('err.map')); this.ui.mainMenu();
    });
  }

  private beginGame(t: Transport, joined: any) {
    try {
      this.game = new Game(this.renderer, t, joined, this.input, this.hudRoot, this.overlay, this, this.tutorial);
    } catch (e) {
      console.error(e);
      this.ui.toast(tx('err.start', { e: (e as Error).message }));
      if(this.battleFromMissions){this.leaveBattle();}else this.ui.mainMenu();
      return;
    }
    document.body.classList.toggle('offline-air-open', this.battleFromMissions && t.local && this.game.opts.mode === 'air');
    this.hudRoot.style.display = 'block';
    this.overlay.style.display = 'block';
    if (t.local === false && joined.code) history.replaceState(null, '', `?room=${joined.code}`);
    if (joined.ent >= 0) this.ui.hide();
    else this.onRespawnNeeded(0);
  }

  private closeGame(keep?: Transport) {
    this.mapJob++; // a map still loading belongs to a match nobody is waiting for
    document.body.classList.remove('offline-air-open');
    if (this.game) { this.game.dispose(); this.game = null; }
    if (this.transport?.local && this.transport !== keep) this.transport.close();
    this.transport = null;
    this.hudRoot.innerHTML = ''; this.hudRoot.style.display = 'none';
    this.overlay.style.display = 'none';
    this.input.setEnabled(false);
    this.menuOpen = false;
    this.resize();
  }

  private endGame() { this.closeGame(); history.replaceState(null, '', location.pathname); }

  leaveBattle() {
    if (this.transport && !this.transport.local) this.transport.send({ t: 'leave' });
    const wasOnline = this.transport && !this.transport.local;
    this.endGame();
    const missions=this.battleFromMissions;this.battleFromMissions=false;
    if (wasOnline) this.ui.browser(); else if(missions)this.ui.offlineMissions();else this.ui.mainMenu();
  }

  // ------------------------------------------------------------------ game hooks
  onRespawnNeeded(wait: number) {
    if (!this.game) return;
    this.menuOpen = false;
    this.ui.respawn(this.game.opts.mode, wait);
  }
  onSpawned() {
    this.menuOpen = false; this.ui.hide();
    if (!this.input.touchActive) lockPointer(this.canvas);
  }
  onMenu() { if (!this.game) return; this.menuOpen = true; this.ui.gameMenu(!this.game.alive); }
  onChat() { if (!this.game) return; this.menuOpen = true; document.exitPointerLock?.(); this.ui.chat(); }
  onEnd(result: any) {
    if(!this.game)return;
    const {team,pid}=this.game;
    this.menuOpen=true; document.exitPointerLock?.();
    // For the optional local series, shut down the completed room before its built-in rematch timer.
    // Each subsequent match starts only when the player explicitly continues.
    if(this.battleFromMissions&&this.transport?.local&&this.ui.hasAirSeries)this.closeGame();
    this.ui.results(result,team,pid);
  }
  onRestart() { this.menuOpen = false; }
  onLeave(reason: string) { this.ui.toast(reason); this.leaveBattle(); }

  resumeGame() {
    if (!this.game) return;
    this.menuOpen = false;
    if (!this.game.alive) { this.onRespawnNeeded(this.game.me?.wait ?? 0); return; }
    this.ui.hide();
    if (!this.input.touchActive) lockPointer(this.canvas);
  }
  spawn(vid: string, loadout: number, at: string, appearanceId?:string) {
    const look=extraLook(appearanceId);
    // aircraft with their own flight data and weapons (duelair.ts) go up as themselves, the rest on the F-16C slot
    if (vid === FORMAL_BASE && isDuelAir(look)) { if (this.game) this.game.playerAirframe = ''; this.game?.requestSpawn(look, duelLoadout(look), at, undefined, settings.skins[look]); return; }
    if(this.game)this.game.playerAirframe=look;
    // aircraft: lineup loadout -1 flies the custom armory loadout (checked again by the server)
    const def = VEHICLES[vid];
    // an offline-only airframe flies the F-16C slot with its own stores (its preset or the player's station plan)
    const art = armedDef(extraLook(appearanceId));
    if (art && vid === FORMAL_BASE) { this.game?.requestSpawn(vid, 0, at, settings.adLoadouts[vid], settings.skins[vid], jetItems(art, artLoadout(art.id)), art.id); return; }
    const custom = loadout < 0 && def?.loadouts && isAir(def.cls) ? customFor(def) : null;
    // an offline appearance carries its own nation's stores (no AIM-120 under a Su-27S), checked again by the server
    const lookStores = look ? lookLoadout(look) : null;
    this.game?.requestSpawn(vid, Math.max(0, loadout), at, settings.adLoadouts[vid], settings.skins[vid], lookStores ? lookStores.items : custom, look || undefined);
  }
  chat(text: string) { this.game?.sendChat(text); }
  suicide() { this.game?.suicide(); }
  applySettings() {
    saveSettings();
    if (this.game) { this.game.camera.fov = settings.fov; this.game.resize(); }
    else this.resize();
  }
}

// mobile: ask for landscape
addEventListener('touchstart', () => document.body.classList.add('touch'), { passive: true, once: true });
const portraitCheck = () => document.body.classList.toggle('portrait', innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches);
addEventListener('resize', portraitCheck); portraitCheck();

// A CPU gallery is still useful on file viewers and managed browsers with
// WebGL disabled. Do not treat this as a successful start of the 3-D game.
const duelId=airDuelUrl(location.hash,location.search);
const tideAirId=rallyUrl(location.hash,location.search);
const roadcutId=roadcutUrl(location.hash,location.search);
const metroPortId=metroPortUrl(location.hash,location.search);
const towerId=location.hash==='#offline-missions/tideglass';
const districtId=location.hash==='#offline-missions/district';
const groundId=districtId||location.hash==='#ground-practice';
const larkHoverId=rotorMissionUrl(location.hash,location.search);
const rotorId=larkHoverId||location.hash==='#rotor-practice';
const dockId=location.hash.match(/^#dock(?:\/([a-z_0-9]+))?$/);
const diveId=location.hash.match(/^#dive(?:\/([a-z_0-9]+))?$/);
const deckId=location.hash.match(/^#loadout(?:\/([a-z_0-9]+))?$/);
const practiceId=location.hash.match(/^#flight-practice(?:\/(isles|pacific|mist|snow)(?:\/([a-z0-9_]+))?)?$/);
const artId=location.hash.match(/^#hangar(?:\/([a-z_0-9]+)(?:\/([a-z_0-9-]+))?)?$/);
function launch(){
  if(dockId||diveId||deckId||artId)try{history.replaceState(null,'',location.pathname+location.search);}catch{/* file preview */}
  const canvas=document.getElementById('view') as HTMLCanvasElement;
  let webgl:WebGL2RenderingContext|null=null;
  try{
    webgl=canvas.getContext('webgl2',{alpha:true,antialias:settings.gfx.antialias,powerPreference:'high-performance',stencil:false});
  }catch{/* CPU gallery below */}
  if(!webgl&&duelId){blockedAirframeRoster(document.getElementById('ui')!,formalAirframes.map(v=>extraLook(v.id)?lookName(v.id):v.name));return;}
  if(!webgl){openDock({blocked:true,id:dockId?.[1]??deckId?.[1],notice:groundId||towerId||metroPortId||roadcutId?'gp.unavailable':(practiceId||rotorId||tideAirId||duelId)?'fp.unavailable':undefined});return;}
  try {
    (window as any).app = new App();
    (window as any).app.audio = audio;
    if(duelId)(window as any).app.ui.offlineAirDuel();
    if(tideAirId)(window as any).app.startTideAir();
    if(roadcutId)(window as any).app.startDesertRoadcut();
    if(metroPortId)(window as any).app.startMetroPort();
    if(towerId && !new URLSearchParams(location.search).get('room'))void (window as any).app.startMetroTower();
    if(groundId && !new URLSearchParams(location.search).get('room'))(window as any).app.startGroundPractice(districtId);
    if(rotorId && !new URLSearchParams(location.search).get('room'))(window as any).app.startRotorPractice(larkHoverId);
    if(practiceId && !new URLSearchParams(location.search).get('room'))(window as any).app.startFlightPractice((practiceId[1] || 'isles') as PracticeRegion,practiceId[2]);
    if ((import.meta as any).env?.DEV) Object.assign(window as any, { THREE, PHYS: { barrelMuzzle, mountGeom } });
  } catch (e) {
    console.error('Game startup failed',e);
    const ui=document.getElementById('ui')!;
    ui.style.display='block';
    ui.innerHTML='<div class="screen fatal"><h2>'+gameName()+'</h2><p></p><button>Ship gallery</button></div>';
    ui.querySelector('p')!.textContent=String((e as Error).message??e);
    ui.querySelector('button')!.onclick=()=>openDock();
  }
}
if(diveId)openDive({id:diveId[1],close:launch});
else if(artId)openAirGroundStudy({id:artId[1],skin:artId[2],close:launch});
else if(dockId)openDock({id:dockId[1],close:launch});
else showOpening(getLang(),()=>{
  launch();
  if(deckId&&!new URLSearchParams(location.search).get('room')){
    const app=(window as any).app as App|undefined;
    if(app instanceof App)app.ui.showDeck(deckId[1],true);
    else openDeck({id:deckId[1],language:true});
  }
});
void MODE_CLASSES;

