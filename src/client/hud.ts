import { isDuelAir, isProp } from '../shared/duelair';
import { duelKey } from './duelPlay';
import {lookName,extraLook} from './formalAirLooks';
import { HudFocus } from './hudFocus';
import {confirmedManifest,manifestIdentity,snapshotCount} from './manifestView';
import { aircraftStatus } from './air-status';
import { EngineHud } from './engineHud';
import { CODE_GRADE } from '../shared/landRepair';
import { FlightPanel, paintSweep, panelStyle } from './render/flightPanel';
// Heads-up display: DOM panels (tickets, objectives, weapons, status, kill feed, minimap, scoreboard)
// and a 2D overlay canvas for screen-space markers, sights and warnings.
import * as THREE from 'three';
import type { Game } from './game';
import { rules,dodgeText,shiftText } from './deck/arcade';
import { appearance } from './deck/identity';
import {roomDeck} from './deck/roomDeck';
import {tr as cardName} from './deck/labels';
import { DeckHud } from './deck/battle';
import { CLASS_LABEL, VEHICLES, isAir, isNaval } from '../shared/vehicles';
import { F, PlayerInfo } from '../shared/protocol';
import { Surf } from '../shared/world';
import { BigWorld } from '../shared/big/bigworld';
import { MiniTiles } from './big/minimap';
import { AD_SYSTEMS, slotGroup } from '../shared/naval';
import { gearHeight, machAt } from '../shared/physics';
import { getLang, t, td } from './i18n';
import { settings } from './settings';
import { RadarScope } from './radarScope';
import { miniSpanM, scaledView } from '../shared/radar';

const el = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Hud {
  root: HTMLElement;
  readonly deck:DeckHud;
  ctx: CanvasRenderingContext2D;
  top = el('div', 'h-top'); caps = el('div', 'h-caps'); feed = el('div', 'h-feed'); msgs = el('div', 'h-msgs'); net = el('div', 'h-net');
  weapons = el('div', 'h-weapons'); status = el('div', 'h-status'); center = el('div', 'h-center'); warn = el('div', 'h-warn'); flight = el('div', 'h-flight');
  /** landing repair countdown ring (landRepair.ts) */
  repair = el('div', 'h-repair'); private lastRepair = '';
  board = el('div', 'h-board'); help = el('div', 'h-help'); notes = el('div', 'h-notes');
  /** ship weapon-group bar: one button per group plus air-defence mode buttons (clickable and touchable) */
  wbar = el('div', 'h-wbar');
  readonly manifest = el('details','h-manifest') as HTMLDetailsElement;
  private manifestTitle=el('summary');
  private manifestBody=el('div','manifest-body');
  private manifestName=el('b','manifest-name');
  private manifestList=el('ol','manifest-list');
  private manifestNote=el('p','manifest-note');
  private practiceDeck=el('div','manifest-deck');
  private practiceDeckKey='';
  private manifestKey='';
  private manifestSlots:NonNullable<ReturnType<typeof confirmedManifest>>['slots']=[];
  private manifestRows:{root:HTMLLIElement;count:HTMLElement}[]=[];
  private wbarKey = ''; private wbarBtns: { root: HTMLElement; ammo: HTMLElement; st: HTMLElement; bar: HTMLElement; heat: HTMLElement }[] = [];
  private wbarAuto: HTMLElement | null = null; private wbarPri: HTMLElement | null = null;
  mini: HTMLCanvasElement; miniCtx: CanvasRenderingContext2D; miniBg: HTMLCanvasElement; bigMap = false;
  readonly instruments = new FlightPanel();
  private reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  private hitT = 0; private hitKind = ''; private feedItems: { e: HTMLElement; t: number }[] = []; private centerT = 0;
  private lastWeapons = ''; private lastStatus = ''; private lastTop = ''; private lastCaps = '';
  helpOn = false;
  /** Own radar screen; shows nothing where there is no radar. */
  readonly scope: RadarScope;
  private engine: EngineHud;
  private focus: HudFocus;

  constructor(root: HTMLElement, public overlay: HTMLCanvasElement, public game: Game) {
    this.root = root;
    root.innerHTML = '';
    this.ctx = overlay.getContext('2d')!;
    this.mini = document.createElement('canvas'); this.mini.className = 'h-mini'; this.mini.width = this.mini.height = 220;
    this.miniCtx = this.mini.getContext('2d')!;
    this.miniBg = this.renderMiniBg();
    this.deck = new DeckHud(game);root.appendChild(this.deck.panel);
    for (const e of [this.top, this.caps, this.feed, this.msgs, this.net, this.weapons, this.status, this.repair, this.center, this.warn, this.flight, this.board, this.help, this.notes, this.mini, this.wbar]) root.appendChild(e);
    this.manifestBody.append(this.manifestName,this.manifestList,this.manifestNote,this.practiceDeck);
    this.manifest.append(this.manifestTitle,this.manifestBody);
    this.manifest.hidden=true;root.append(this.manifest);
    this.scope = new RadarScope(root, { name: (id) => this.shortName(id), pick: (id) => game.lockContact(id),
      aircraft: () => { const r = game.remotes.get(game.myEnt); return String(r?.model.root.userData.formalAirId ?? game.myVid); },
      own: () => this.ownAttitude() });
    this.engine = new EngineHud(() => game.input.actions.push('repair')); root.append(this.engine.el);
    this.manifest.addEventListener('pointerdown',e=>e.stopPropagation());
    this.focus = new HudFocus(root, { status: this.status, weapons: this.weapons, net: this.net, manifest: this.manifest, mini: this.mini }, (s) => this.note(s));
    // weapon bar: selecting by tap/click; pointer events stop here so they never reach the aim surface
    this.wbar.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('[data-i],[data-act]') as HTMLElement | null;
      e.preventDefault(); e.stopPropagation();
      if (!b) return;
      if (b.dataset.i !== undefined) this.game.selectWeapon(+b.dataset.i);
      else if (b.dataset.act === 'auto') this.game.setAdAuto(!this.game.adAuto);
      else if (b.dataset.act === 'pri') this.game.setAdPri((this.game.adPri + 1) % 3);
    });
    this.board.style.display = 'none';
    this.help.style.display = 'none';
    this.help.innerHTML = helpText();
    this.mini.addEventListener('click', () => this.toggleMap());
  }

  /** Bank, pitch and heading of the own aircraft, and the height a radar mark must be at. */
  private ownAttitude() {
    const root = this.game.remotes.get(this.game.myEnt)?.model.root; if (!root) return null;
    const q = root.quaternion, f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), side = new THREE.Vector3(-1, 0, 0).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), y = root.position.y, at = new THREE.Vector3();
    return { pitch: Math.asin(Math.max(-1, Math.min(1, f.y))), bank: Math.atan2(-side.y, up.y), heading: Math.atan2(f.x, f.z),
      heightOf: (az: number, el: number, d: number) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return y + at.set(-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).applyQuaternion(q).y * d; } };
  }
  private shortName(id: number) {
    const r = this.game.remotes.get(id); if (!r) return '';
    const look = extraLook(r.model.root?.userData?.formalAirId);
    return look ? lookName(look) : td(r.def.name);
  }
  dispose() { this.scope.dispose(); this.focus.dispose(); }

  /** Language switched: rebuild every cached text block on the next frame. */
  refreshLang() {
    this.lastWeapons = this.lastStatus = this.lastTop = this.lastCaps = '';
    if (this.wbarKey) { this.wbar.innerHTML = ''; this.wbarKey = ''; this.wbarBtns = []; }
    this.help.innerHTML = helpText();
  }
  toggleMap() { this.bigMap = !this.bigMap; this.mini.classList.toggle('big', this.bigMap); this.mini.width = this.mini.height = this.bigMap ? 640 : 220; }
  toggleHelp() { this.helpOn = !this.helpOn; if (this.helpOn) this.help.innerHTML = helpText(); this.help.style.display = this.helpOn ? 'block' : 'none'; }

  private miniTiles?: MiniTiles;
  private renderMiniBg() {
    if (this.game.world instanceof BigWorld) return document.createElement('canvas'); // drawn from the aerial tiles instead
    const w = this.game.world, HALF = w.half, S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d')!, img = g.createImageData(S, S);
    const pal = w.def.palette;
    const col = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const surfCol: Record<number, number[]> = { [Surf.Grass]: col(pal.grass), [Surf.Sand]: col(pal.sand), [Surf.Rock]: col(pal.rock), [Surf.Snow]: col(pal.snow), [Surf.Road]: [90, 90, 90], [Surf.Urban]: [120, 118, 112], [Surf.Runway]: [70, 72, 74], [Surf.Forest]: col(pal.forest), [Surf.Dirt]: col(pal.dirt), [Surf.Seabed]: col(pal.waterDeep) };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const wx = (x / S) * 2 * HALF - HALF, wz = (y / S) * 2 * HALF - HALF;
      const h = w.heightAt(wx, wz);
      let c3 = h < 0 ? col(h < -15 ? pal.waterDeep : pal.water) : surfCol[w.surfAt(wx, wz)] ?? [100, 120, 80];
      const shade = h < 0 ? 1 : 0.75 + Math.max(-0.25, Math.min(0.35, (w.heightAt(wx - 20, wz - 20) - h) * 0.03 + h * 0.0006));
      const i = (y * S + x) * 4; img.data[i] = c3[0] * shade; img.data[i + 1] = c3[1] * shade; img.data[i + 2] = c3[2] * shade; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(40,40,40,0.8)';
    for (const b of w.buildings) { const x = ((b.x + HALF) / (2 * HALF)) * S, y = ((b.z + HALF) / (2 * HALF)) * S; g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4); }
    return c;
  }

  // ------------------------------------------------------------------------- notifications
  kill(text: string, mine: boolean, team: number) {
    const e = el('div', 'feed-item' + (mine ? ' mine' : '') + (team === this.game.team ? ' ally' : ' enemy'), text);
    this.feed.prepend(e); this.feedItems.push({ e, t: 7 });
    while (this.feed.children.length > 7) this.feed.lastElementChild?.remove();
  }
  message(text: string) {
    const e = el('div', 'msg-item', esc(text)); this.msgs.appendChild(e);
    setTimeout(() => e.remove(), 6000);
    while (this.msgs.children.length > 5) this.msgs.firstElementChild?.remove();
  }
  // Keep a short-lived, non-stacking input receipt. A specific game event
  // replaces it immediately; do not push out a warning with every tap.
  buttonReceipt(text: string, warn = false) {
    this.notes.querySelector('.input-receipt')?.remove();
    if (this.notes.children.length >= 4) return;
    const e = el('div','note input-receipt' + (warn?' warn':''),text);
    e.setAttribute('role','status'); this.notes.appendChild(e);
    setTimeout(() => e.remove(),warn ? 1550 : 840);
  }
  note(text: string, kind = '') {
    this.notes.querySelector('.input-receipt')?.remove();
    const e = el('div', 'note ' + kind, text); this.notes.appendChild(e);
    setTimeout(() => e.classList.add('fade'), 2200); setTimeout(() => e.remove(), 3000);
    while (this.notes.children.length > 4) this.notes.firstElementChild?.remove();
  }
  centerMsg(html: string, dur = 3) { this.center.innerHTML = html; this.center.style.opacity = '1'; this.centerT = dur; }
  hitMarker(kind: string) { this.hitT = 0.35; this.hitKind = kind; }

  // ------------------------------------------------------------------------- per frame
  updateInstruments() {
    const g = this.game;
    const r = g.kindKey === 'air' && g.inMatch && g.alive && g.cameraMode === 1 ? g.remotes.get(g.myEnt) : undefined;
    this.flight.classList.toggle('in-cockpit', !!(r?.model.cockpit && g.local));
    if (!r?.model.cockpit || !g.local || r.model.cockpit.userData.rigSeat) { this.instruments.hide(); this.scope.dock(false); return; }
    this.instruments.interiorDetail=settings.gfx.effects==='low'?1:0;
    this.instruments.groundY=Math.max(0,g.world.groundAt(g.local.x,g.local.z,g.local.y))+gearHeight(VEHICLES[g.myVid]);
    // Real-type cockpit (interior, instruments, HUD) in every match, online and offline: only the own seat, display only.
    this.instruments.show(r.model.root, panelStyle(r.model.cockpit.userData.seatAs||g.myVid,r.model.skin), g.local, g.t, this.reducedMotion?.matches,undefined,
      {id:r.model.cockpit.userData.seatAs||r.model.root.userData.formalAirId||g.myVid,seat:r.model.cockpit,hinge:r.model.canopyHinge},this.scope.paintBoard);
    this.scope.dock(this.instruments.hasRadar&&!!g.radar?.fitted);
  }

  update(dt: number) {
    const g = this.game;
    this.hitT -= dt;
    if (this.centerT > 0) { this.centerT -= dt; if (this.centerT <= 0) this.center.style.opacity = '0'; }
    for (const f of this.feedItems) { f.t -= dt; if (f.t < 0) f.e.remove(); }
    this.feedItems = this.feedItems.filter((f) => f.t >= 0);
    this.updateTop();
    this.updateNet();
    this.updateWeapons();
    this.updateManifest();
    this.deck.update();
    this.updateStatus();
    this.updateRepair();
    this.focus.update(g, dt, g.strikePanel);
    this.drawOverlay();
    this.drawMini();
    const big = g.world instanceof BigWorld; // the 200 km map: the scope changes scale, see scaledView
    this.scope.update(g.inMatch && g.alive && g.kindKey === 'air' ? (big && g.radar ? scaledView(g.radar, g.radarScreen) : g.radar) : null, dt, g.input.touchActive, g.radarExtra);
    this.engine.update(g.inMatch && g.alive && g.kindKey === 'air' ? g.engines : null, g.engineScene());
    this.board.style.display = g.showBoard ? 'block' : 'none';
    if (g.showBoard) this.updateBoard();
  }

  private updateTop() {
    const g = this.game, mt = g.maxTickets || 1;
    const me = g.team, en = 1 - me;
    const opening=g.transport.openingSeconds?.()??0, openingText=opening?t('opening.hud',{n:opening}):'';
    const key = `${g.tickets[0]}|${g.tickets[1]}|${g.timeLeft}|${me}|${t('mode.' + g.opts.mode)}|${t('weather.'+g.weatherPhase)}|${openingText}`;
    if (key !== this.lastTop) {
      this.lastTop = key;
      this.top.innerHTML = `<div class="tk ally"><div class="bar"><i style="width:${(g.tickets[me] / mt) * 100}%"></i></div><b>${g.tickets[me] ?? 0}</b></div>
        <div class="tmid"><div class="mode">${esc(t('mode.' + g.opts.mode))} · ${esc(t('obj.' + g.opts.objective))}</div><div class="time">${fmtTime(g.timeLeft)}</div><div class="weather-chip" data-front="${g.weatherPhase}">${esc(t('weather.'+g.weatherPhase))}</div>${openingText?`<div class="weather-chip opening-chip">${esc(openingText)}</div>`:''}</div>
        <div class="tk enemy"><b>${g.tickets[en] ?? 0}</b><div class="bar"><i style="width:${(g.tickets[en] / mt) * 100}%"></i></div></div>`;
    }
    const ck = g.caps.map((c) => `${c.id}${c.owner}${Math.round(c.prog * 20)}${c.contested}`).join();
    if (ck !== this.lastCaps) {
      this.lastCaps = ck;
      this.caps.innerHTML = g.caps.map((c) => {
        const cls = c.owner < 0 ? 'neutral' : c.owner === me ? 'ally' : 'enemy';
        const p = Math.abs(c.prog), toward = c.prog === 0 ? '' : (c.prog > 0 ? 1 : 0) === me ? 'ally' : 'enemy';
        return `<div class="cap ${cls} ${c.contested ? 'contested' : ''}"><span>${c.id}</span><i class="${toward}" style="height:${p * 100}%"></i></div>`;
      }).join('');
    }
  }

  private updateNet() {
    const g = this.game, tr = g.transport;
    const s = tr.local ? t('net.offline') : tr.status === 'online' ? t('net.online', { ms: tr.ping }) : t('cs.' + tr.status);
    const fps = g.fpsShown ? ` · ${g.fpsShown} fps` : '';
    const txt = `<span class="dot ${tr.local ? 'local' : tr.status}"></span>${esc(s)}${tr.local ? '' : ' · ' + esc(t('net.room', { c: g.code }))}${fps}`;
    if (this.net.innerHTML !== txt) this.net.innerHTML = txt;
  }

  private updateManifest() {
    const g=this.game, d=g.myDef, m=g.me;
    const active=g.inMatch&&g.alive&&d&&m&&m.ent===g.myEnt&&(g.kindKey==='ship'||g.kindKey==='air');
    if(!active){
      if(!this.manifest.hidden)this.manifest.hidden=true;
      this.manifest.open=false;this.manifestKey='';return;
    }
    if(this.manifest.hidden)this.manifest.hidden=false;
    const key=d.id+'|'+getLang()+'|'+manifestIdentity(m);
    if(key!==this.manifestKey){
      this.manifestKey=key;
      const rows=confirmedManifest(d,m);
      this.manifestSlots=rows?.slots??[];
      this.manifestRows=[];
      this.manifestTitle.textContent=t('mw.title')+(rows?' · '+rows.slots.length:'');
      const designation=rows?.title?td(rows.title):rows?t('mw.'+rows.variant):t('mw.pending');
      this.manifestName.textContent=td(d.name)+' · '+designation;
      this.manifestList.replaceChildren();
      for(const w of this.manifestSlots){
        const root=document.createElement('li'),index=el('span','mi'),label=el('span','mn'),count=el('b','mc');
        index.textContent=String(w.index+1);
        label.textContent=w.sys?t('ads.'+w.sys):td(w.name);
        root.append(index,label,count);this.manifestList.append(root);
        this.manifestRows.push({root,count});
      }
    }
    // Collapsed panel exposes only the slot count. Opening it intentionally
    // does not call a control or reconfigure a slot.
    if(!this.manifest.open)return;
    const hand=g.kindKey==='ship'?roomDeck(g.transport)?.own:undefined;
    const localDeck=hand?.l.id===g.myVid?hand:undefined;
    const deckKey=localDeck?JSON.stringify([getLang(),...localDeck.slots.map(s=>[s.item.id,s.count])]):'';
    if(deckKey!==this.practiceDeckKey){
      this.practiceDeckKey=deckKey;this.practiceDeck.replaceChildren();
      if(localDeck){
        const title=el('b','manifest-name'),list=el('ol','manifest-list');
        title.textContent=t('mw.solo');
        for(const [i,s] of localDeck.slots.entries()){
          const row=el('li'),n=el('span','mi'),label=el('span','mn'),v=el('b','mc');
          n.textContent=String(i+1);label.textContent=cardName(s.item.title);v.textContent=String(s.count);
          row.append(n,label,v);list.append(row);
        }
        const note=el('p','manifest-note');note.textContent=t('mw.soloHint');
        this.practiceDeck.append(title,list,note);
      }
    }
    let mismatch=false;
    for(const [i,w] of this.manifestSlots.entries()){
      const row=this.manifestRows[i], bar=g.weapons[i];
      const aligned=bar?.kind===w.kind&&bar.name===w.name;
      mismatch ||= !aligned;
      const selected=aligned&&i===g.ws;
      if(row.root.classList.contains('picked')!==selected)row.root.classList.toggle('picked',selected);
      const count=w.countable?snapshotCount(m,i):'—';
      if(row.count.textContent!==count)row.count.textContent=count;
    }
    const note=t(!this.manifestSlots.length?'mw.pending':mismatch?'mw.mismatch':'mw.source');
    if(this.manifestNote.textContent!==note)this.manifestNote.textContent=note;
  }

  private updateWeapons() {
    const g = this.game, me = g.me, def = g.myDef;
    if (!def || !me || me.ent < 0 || !g.alive) { if (this.lastWeapons) { this.weapons.innerHTML = ''; this.lastWeapons = ''; } if (this.wbarKey) { this.wbar.innerHTML = ''; this.wbarKey = ''; this.wbarBtns = []; } return; }
    const ws = g.weapons;
    this.weapons.classList.toggle('ship', g.kindKey === 'ship');
    if (g.kindKey === 'ship') { this.updateWeaponBar(); const html = `<div class="w"><span class="k">Z</span><span class="n">${esc(t('w.shell'))}</span><span class="a">${esc(g.currentShellName())}</span><span></span></div><div class="cm">${esc(t('w.smoke', { n: me.sk ?? 0 }))}</div>`; if (html !== this.lastWeapons) { this.weapons.innerHTML = html; this.lastWeapons = html; } return; }
    if (this.wbarKey) { this.wbar.innerHTML = ''; this.wbarKey = ''; this.wbarBtns = []; }
    const rows = ws.map((w, i) => {
      if ((w.kind === 'gun' && w.auto)) return `<div class="w auto"><span class="n">${esc(td(w.name))}</span><span class="a">${esc(t('w.auto'))}</span></div>`;
      const ammo = me.am?.[i] ?? 0, cd = me.cd?.[i] ?? 0, rd = me.rd?.[i] ?? 0;
      const dk = isDuelAir(g.myVid) ? duelKey(ws, i) : null;
      const sel = dk?.primary ?? i === 0 ? 'primary' : i === g.ws ? 'sel' : '';
      let a = w.kind === 'battery' ? '∞' : w.kind === 'laser' ? '' : String(ammo);
      if (w.kind === 'missile' && (w.ready ?? w.count) < w.count) a = `${rd}/${ammo}`;
      let extra = '';
      if (w.kind === 'cannon' || w.kind === 'battery') extra = `<div class="shells">${w.shells.map((s, k) => `<span class="${(me.sh?.[i] ?? 0) === k ? 'on' : ''}">${k + 1} ${esc(t('sh.' + s.type))}</span>`).join('')}</div>`;
      if (w.kind === 'battery' && me.mn?.[i]) { const mn = me.mn[i] as number[]; extra += `<div class="mounts">${mn.map((m) => `<i style="--p:${m > 0 ? 1 - m / w.reload : 1}"></i>`).join('')}</div>`; }
      const reload = cd > 0.05 ? `<span class="rl">${cd.toFixed(1)}s</span>` : '';
      const key = dk ? dk.key : i === 0 ? 'LMB' : g.kindKey === 'air' ? String(i) : '';
      return `<div class="w ${sel}"><span class="k">${key}</span><span class="n">${esc(td(w.name))}</span><span class="a">${a}</span>${reload}${extra}</div>`;
    }).join('');
    const step=g.kindKey==='air'?rules(g.transport)?.display:undefined;
    if(g.kindKey==='air')g.input.markEvade(step?dodgeText(step,true):t('tc.flare'),step?.state??'');
    const cm=step?`<div class="cm ev-status" data-phase="${step.state}"><kbd>F</kbd> ${esc(dodgeText(step))}${step.state==='active'||step.state==='rest'?'　×'+step.count:''}</div>`:
      `<div class="cm">${esc(g.kindKey==='air'?t('w.flares',{n:me.fl??0}):t('w.smoke',{n:me.sk??0}))}</div>`;
    const html=rows+(isProp(g.myVid)?'':cm); // propeller aircraft carry no flares
    if (html !== this.lastWeapons) { this.weapons.innerHTML = html; this.lastWeapons = html; }
  }

  /** Ship weapon groups: ammunition, reload, heat and availability per group; the selected group is highlighted. */
  private updateWeaponBar() {
    const g = this.game, me = g.me, ws = g.weapons;
    const key = g.myVid + '|' + ws.map((w) => w.name).join(',') + '|' + g.input.touchActive + '|' + getLang();
    if (key !== this.wbarKey) {
      this.wbarKey = key;
      this.wbar.innerHTML = '';
      this.wbarBtns = ws.map((w, i) => {
        const grp = slotGroup(w) ?? 'main';
        const b = el('div', 'wb g-' + grp);
        b.dataset.i = String(i);
        const short = w.kind === 'ad' ? t('ads.' + w.sys) : td(w.name);
        b.innerHTML = `<span class="wk">${i + 1}</span><span class="wg">${esc(t('grp.' + grp))}</span><span class="wn">${esc(short)}</span><span class="wa"></span><span class="ws"></span><i class="wr"><b></b></i><i class="wh"><b></b></i>`;
        this.wbar.appendChild(b);
        return { root: b, ammo: b.querySelector('.wa') as HTMLElement, st: b.querySelector('.ws') as HTMLElement, bar: b.querySelector('.wr b') as HTMLElement, heat: b.querySelector('.wh b') as HTMLElement };
      });
      const hasAd = ws.some((w) => w.kind === 'ad');
      this.wbarAuto = this.wbarPri = null;
      if (hasAd) {
        const ctl = el('div', 'wb-ctl');
        this.wbarAuto = el('div', 'wbc'); this.wbarAuto.dataset.act = 'auto';
        this.wbarPri = el('div', 'wbc'); this.wbarPri.dataset.act = 'pri';
        ctl.append(this.wbarAuto, this.wbarPri);
        this.wbar.appendChild(ctl);
      }
    }
    const salvo = g.salvo ? new Set(g.salvoSlots()) : null;
    ws.forEach((w, i) => {
      const B = this.wbarBtns[i]; if (!B) return;
      const ammo = me.am?.[i] ?? 0, cd = me.cd?.[i] ?? 0, rd = me.rd?.[i] ?? 0;
      let a = '', st = '', prog = 1, heat = -1, state = 'ok';
      if (w.kind === 'battery') {
        const mn = (me.mn?.[i] || []) as number[];
        const ready = mn.filter((x) => x <= 0.05).length;
        a = `${ready}/${mn.length || w.turrets.length}`;
        prog = mn.length ? mn.reduce((s, x) => s + (x > 0 ? 1 - x / w.reload : 1), 0) / mn.length : 1;
        if (!ready) { st = `${Math.max(...mn).toFixed(1)}s`; state = 'rl'; }
      } else if (w.kind === 'missile' || w.kind === 'torpedo') {
        const full = w.kind === 'missile' ? (w.ready ?? w.count) : w.ready;
        a = full < (w.kind === 'missile' ? w.count : w.count) ? `${rd}/${ammo}` : String(ammo);
        if (ammo <= 0) { st = t('w.empty'); state = 'out'; prog = 0; }
        else if (cd > 0.05) { st = `${cd.toFixed(1)}s`; state = 'rl'; prog = rd > 0 ? 1 : clamp01(1 - cd / Math.max(1, w.reload ?? 1)); }
      } else if (w.kind === 'ad') {
        const sys = AD_SYSTEMS[w.sys];
        const ad = me.ad?.[i] as number[] | 0;
        if (ad) {
          const [h, over, mag, rl, pw, firing] = ad;
          if (sys.type === 'laser') { a = `${Math.round(pw * 100)}%`; prog = pw; }
          else if (sys.type === 'missile') { a = String(ammo); prog = mag; }
          else { a = `${Math.round(mag * 100)}%`; prog = mag; }
          heat = sys.type === 'missile' ? -1 : h;
          if (over) { st = t('w.overheat'); state = 'out'; }
          else if (ammo <= 0 && sys.type !== 'laser') { st = t('w.empty'); state = 'out'; }
          else if (rl > 0.05) { st = `${rl.toFixed(1)}s`; state = 'rl'; }
          else if (firing) { st = t('w.firing'); state = 'fire'; }
          else {
            const pause = g.adAuto?rules(g.transport)?.wait(i):0;
            if(pause){st=shiftText(pause);state='rl';}
            else st=g.adAuto?t('w.auto'):t('w.hold');
          }
        }
      }
      const blk = g.blk.get(i);
      const flash = blk && g.t - blk[0] < 1.2;
      if (flash) st = t('blks.' + blk![1]);
      B.ammo.textContent = a;
      if (B.st.textContent !== st) B.st.textContent = st;
      B.bar.style.width = `${Math.round(clamp01(prog) * 100)}%`;
      B.heat.style.width = heat < 0 ? '0' : `${Math.round(heat * 100)}%`;
      B.root.className = `wb g-${slotGroup(w) ?? 'main'} s-${state}${i === g.ws ? ' sel' : ''}${flash ? ' blk' : ''}${salvo?.has(i) ? ' salvo' : ''}`;
    });
    if (this.wbarAuto) {
      const txt = `${t('w.adAuto')}: ${t(g.adAuto ? 'w.on' : 'w.off')}`;
      if (this.wbarAuto.textContent !== txt) this.wbarAuto.textContent = txt;
      this.wbarAuto.classList.toggle('off', !g.adAuto);
      const p = `${t('w.adPri')}: ${t('adpri.' + g.adPri)}`;
      if (this.wbarPri!.textContent !== p) this.wbarPri!.textContent = p;
    }
  }

  /** Countdown ring while the ground crew repairs the player's landed jet (snapshot me.lr = [grade, left, total, phase]). */
  private updateRepair() {
    const g = this.game, me = g.me;
    const lr = me && me.ent >= 0 && g.alive && Array.isArray(me.lr) ? (me.lr as number[]) : null;
    let html = '';
    if (lr && lr[3] === 1) {
      const [code, left, total] = lr, p = total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 1, C = 2 * Math.PI * 26;
      html = `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg g${code}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/></svg>`
        + `<div class="txt"><b>${esc(t('lr.left', { s: left.toFixed(1) }))}</b><span>${esc(t('lr.g.' + CODE_GRADE[code]))} · ${esc(t('lr.working'))}</span><i>${esc(t('lr.hint'))}</i></div>`;
    } else if (lr && lr[3] === 2) html = `<div class="txt"><span>${esc(t('lr.minor'))}</span></div>`;
    if (html !== this.lastRepair) {
      this.repair.innerHTML = html; this.repair.classList.toggle('on', !!html); this.lastRepair = html;
      this.repair.setAttribute('role', 'status');
    }
  }

  private updateStatus() {
    const g = this.game, me = g.me, def = g.myDef;
    if (!def || !me || me.ent < 0 || !g.alive) { if (this.lastStatus) { this.status.innerHTML = ''; this.lastStatus = ''; } this.flight.innerHTML = ''; return; }
    const hp = Math.max(0, me.hp / me.mh);
    const mods = Object.entries(me.mods ?? {}).map(([k, v]) => `<span class="mod ${(v as number) <= 0 ? 'dead' : (v as number) < 1 ? 'hurt' : ''}">${modLabel(k)}</span>`).join('');
    let extra = '';
    if (me.mc > 1 && me.mc < 100) extra += `<div class="row">${esc(t('st.crew', { n: me.crew, m: me.mc }))}</div>`;
    if (me.fd?.some((f: number) => f > 0.01)) extra += `<div class="row flood">${esc(t('st.flooding'))} ${me.fd.map((f: number) => Math.round(f * 100) + '%').join(' · ')}</div>`;
    if (me.fire) extra += `<div class="row fire">${esc(t('st.fire'))}</div>`;
    if (me.las) extra += `<div class="row"><span>${esc(t('st.heat'))}</span><div class="mbar heat"><i style="width:${me.las[0] * 100}%"></i></div></div><div class="row"><span>${esc(t('st.power'))}</span><div class="mbar power"><i style="width:${me.las[1] * 100}%"></i></div></div>${me.las[2] ? `<div class="row fire">${esc(t('st.overheated'))}</div>` : ''}`;
    if (me.rep) extra += `<div class="row rep">${esc(t('st.repairing', { s: me.rep.toFixed(0) }))}</div>`;
    else if (me.rcd) extra += `<div class="row dim">${esc(t('st.repairIn', { s: me.rcd.toFixed(0) }))}</div>`;
    if (me.svc > 0) extra += `<div class="row rep">${esc(t('st.rearming', { p: Math.round(me.svc * 100) }))}</div>`;
    if (me.prot&&rules(g.transport)?.display?.state!=='active') extra += `<div class="row dim">${esc(t('st.prot'))}</div>`;
    if (me.oob) extra += `<div class="row fire">${esc(t('st.oob', { s: me.oob }))}</div>`;
    const status = g.kindKey === 'air'
      ? aircraftStatus(g.engines ? { ...me.mods, engine: g.engines.running === 0 ? 0 : Math.min(me.mods?.engine ?? 1, g.engines.running < g.engines.n ? 0.5 : 1) } : me.mods, hp, getLang())
      : `<div class="hp"><i style="width:${hp * 100}%" class="${hp < 0.3 ? 'low' : ''}"></i><b>${Math.round(me.hp)}</b></div><div class="mods">${mods}</div>`;
    const current=g.remotes.get(me.ent)?.model, look=extraLook(current?.root?.userData?.formalAirId);
    const html = `<div class="vname">${esc(look?lookName(look):appearance(def,current?.skin))}</div>${status}${extra}`;
    if (html !== this.lastStatus) { this.status.innerHTML = html; this.lastStatus = html; }
    // flight / drive readouts
    const s = g.local;
    if (!s) return;
    if (g.kindKey === 'air') {
      const agl = s.y - Math.max(0, g.world.heightAt(s.x, s.z));
      const mach = s.mach ?? machAt(s.speed, s.y);
      this.flight.innerHTML = `<div class="fl"><b>${Math.round(s.speed * 3.6)}</b><span>km/h</span></div><div class="fl mach${mach >= 1 ? ' sup' : ''}"><b>${mach.toFixed(2)}</b><span>${esc(t('fl.mach'))}</span></div><div class="fl"><b>${Math.round(s.y)}</b><span>${esc(t('fl.alt'))}</span></div><div class="fl"><b>${Math.round(s.thr * 100)}%${s.ab ? ' AB' : ''}</b><span>${esc(t('fl.thr'))}</span></div><div class="fl"><b>${esc(t(s.gear ? 'fl.down' : 'fl.up'))}</b><span>${esc(t('fl.gear'))}</span></div>${s.brk && !s.onGround ? `<div class="fl brk"><b>${esc(t('fl.brkOut'))}</b><span>${esc(t('fl.brk'))}</span></div>` : ''}${agl < 150 && s.vy < -15 && !s.onGround ? `<div class="fl warnf">${esc(t('fl.pullUp'))}</div>` : ''}${s.speed < (def.stall ?? 50) * 0.95 && !s.onGround ? `<div class="fl warnf">${esc(t('fl.stall'))}</div>` : ''}`;
    } else if (g.kindKey === 'ship') {
      this.flight.innerHTML = `<div class="fl"><b>${Math.round(s.speed * 1.944)}</b><span>${esc(t('u.kn'))}</span></div><div class="fl"><b>${g.telegraphLabel()}</b><span>${esc(t('fl.engine'))}</span></div><div class="fl"><b>${Math.round(((g.camYaw * 180) / Math.PI + 360) % 360)}°</b><span>${esc(t('fl.aim'))}</span></div><div class="fl"><b>${g.aimDist > 0 ? (g.aimDist / 1000).toFixed(1) + ' km' : '—'}</b><span>${esc(t('fl.range'))}</span></div>`;
    } else {
      this.flight.innerHTML = `<div class="fl"><b>${Math.round(Math.abs(s.speed) * 3.6)}</b><span>km/h</span></div><div class="fl"><b>${g.aimDist > 0 ? Math.round(g.aimDist) + ' m' : '—'}</b><span>${esc(t('fl.range'))}</span></div>`;
    }
  }

  private lastBoard = '';
  private updateBoard() {
    const g = this.game;
    const team = (tm: number) => g.players.filter((p) => p.team === tm).sort((a, b) => b.score - a.score);
    const title = (p: PlayerInfo) => {
      const def = p.vid && VEHICLES[p.vid];
      if (!def) return '';
      const r = g.remotes.get(p.ent);
      const look=extraLook(r?.model.root?.userData?.formalAirId);
      return esc(look?lookName(look):appearance(def, r?.vid === p.vid ? r.model.skin : undefined));
    };
    const rows = (list: PlayerInfo[]) => list.map((p) => `<tr class="${p.id === g.pid ? 'me' : ''} ${p.connected ? '' : 'dc'}"><td>${esc(p.name)}</td><td>${title(p)}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${p.assists}</td><td>${p.caps}</td><td>${p.score}</td><td>${p.bot ? esc(t('sb.ai')) : p.ping}</td></tr>`).join('');
    const head = `<tr>${['player', 'vehicle', 'k', 'd', 'a', 'caps', 'score', 'ping'].map((k) => `<th>${esc(t('sb.' + k))}</th>`).join('')}</tr>`;
    const me = g.team;
    const scores = `<div class="bt ally"><h3>${esc(t('sb.yourTeam'))} · ${g.tickets[me] ?? 0}</h3><table>${head}${rows(team(me))}</table></div><div class="bt enemy"><h3>${esc(t('sb.enemyTeam'))} · ${g.tickets[1 - me] ?? 0}</h3><table>${head}${rows(team(1 - me))}</table></div>`;
    const board=scores+(g.opts.mode==='air'?'<p class="manifest-note">'+esc(t('mw.crashRule'))+'</p>':'');
    if (this.lastBoard !== board) {
      this.lastBoard = board;
      this.board.innerHTML = board;
    }
    this.deck.showManifest(this.board);
  }

  // ------------------------------------------------------------------------- overlay canvas
  private _v = new THREE.Vector3();
  private project(x: number, y: number, z: number): [number, number, boolean] {
    const g = this.game, v = this._v.set(x, y, z).project(g.camera);
    const W = this.overlay.width, H = this.overlay.height;
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1];
  }

  private drawOverlay() {
    const g = this.game, c = this.ctx, W = this.overlay.width, H = this.overlay.height, dpr = g.dpr;
    c.clearRect(0, 0, W, H);
    if (!g.inMatch) return;
    c.lineWidth = 1.5 * dpr; c.font = `${12 * dpr}px system-ui, sans-serif`; c.textAlign = 'center';
    const cx = W / 2, cy = H / 2;
    // capture point markers
    for (const cp of g.caps) {
      const y = cp.kind === 'sea' ? 20 : g.world.heightAt(cp.x, cp.z) + 25;
      const [x, yy, ok] = this.project(cp.x, y, cp.z);
      if (!ok) continue;
      const col = cp.owner < 0 ? '#e8e8e8' : cp.owner === g.team ? '#58a8ff' : '#ff5a4a';
      c.strokeStyle = col; c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath(); c.arc(x, yy, 11 * dpr, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = col; c.font = `bold ${13 * dpr}px system-ui`; c.fillText(cp.id, x, yy + 4.5 * dpr);
      const d = g.camera.position.distanceTo(this._v.set(cp.x, y, cp.z));
      c.font = `${10 * dpr}px system-ui`; c.fillText(d > 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm', x, yy + 24 * dpr);
    }
    // vehicle markers
    // nearest (and the locked target) first; a label that would overlap one already drawn is left out
    const placed: number[][] = [];
    const camP = g.camera.position;
    const order = [...g.remotes.values()].sort((a, b) => (a.id === g.lockTarget ? -1 : b.id === g.lockTarget ? 1 : camP.distanceToSquared(a.pos) - camP.distanceToSquared(b.pos)));
    for (const r of order) {
      if (!r.alive || r.id === g.myEnt) continue;
      const enemy = r.team !== g.team;
      if (enemy && !r.spotted) continue;
      const off = isNaval(r.def.cls) ? (r.def.cls === 'battleship' || r.def.cls === 'cruiser' ? 32 : 24) : r.def.cls === 'jet' ? 4 : 5;
      const [x, y, ok] = this.project(r.pos.x, r.pos.y + off, r.pos.z);
      if (!ok) continue;
      const d = g.camera.position.distanceTo(r.pos);
      c.fillStyle = enemy ? '#ff4a3a' : '#5ab0ff'; c.strokeStyle = 'rgba(0,0,0,0.6)';
      const s = 5 * dpr;
      c.beginPath(); c.moveTo(x - s, y - s * 1.6); c.lineTo(x + s, y - s * 1.6); c.lineTo(x, y - s * 0.2); c.closePath(); c.fill(); c.stroke();
      let near = Math.hypot(x - cx, y - cy) < 160 * dpr || d < 600;
      const name = near ? `${g.players.find((p) => p.id === r.owner && p.ent === r.id)?.name ?? td(r.kindLabel)} · ${appearance(r.def,r.model.skin)}` : '';
      if (near) {
        c.font = `${11 * dpr}px system-ui`;
        const hw = c.measureText(name).width / 2 + 4 * dpr, top = y - s * 2.2 - 16 * dpr, bot = y + 14 * dpr;
        if (placed.some(([l, t2, rr, b]) => x - hw < rr && x + hw > l && top < b && bot > t2)) near = false;
        else placed.push([x - hw, top, x + hw, bot]);
      }
      if (near) {
        c.fillText(name, x, y - s * 2.2);
        c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillText(d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m', x, y + 12 * dpr);
        // health bar
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x - 18 * dpr, y - s * 2.2 - 14 * dpr, 36 * dpr, 3 * dpr);
        c.fillStyle = enemy ? '#ff6a5a' : '#6ac0ff'; c.fillRect(x - 18 * dpr, y - s * 2.2 - 14 * dpr, 36 * dpr * r.hp, 3 * dpr);
      }
    }
    // missiles incoming
    for (const m of g.missiles.values()) {
      if (m.target !== g.myEnt || g.myEnt < 0) continue;
      if (g.radar && !g.me?.mws) continue; // no warning receiver on this aircraft
      const [x, y, ok] = this.project(m.pos.x, m.pos.y, m.pos.z);
      c.strokeStyle = '#ff3030';
      if (ok && x > 0 && x < W && y > 0 && y < H) { c.beginPath(); c.arc(x, y, 9 * dpr, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#ff3030'; c.fillText('MSL', x, y - 14 * dpr); }
      else {
        const a = Math.atan2((y - cy) * (ok ? 1 : -1), (x - cx) * (ok ? 1 : -1));
        const ex = cx + Math.cos(a) * Math.min(W, H) * 0.38, ey = cy + Math.sin(a) * Math.min(W, H) * 0.38;
        c.fillStyle = '#ff3030'; c.save(); c.translate(ex, ey); c.rotate(a); c.beginPath(); c.moveTo(14 * dpr, 0); c.lineTo(-6 * dpr, -8 * dpr); c.lineTo(-6 * dpr, 8 * dpr); c.closePath(); c.fill(); c.restore();
      }
    }
    const def = g.myDef;
    if (!def || !g.alive || !g.local) { this.drawHit(cx, cy); return; }
    const s = g.local;
    // lock box
    const lt = g.lockTarget >= 0 ? g.remotes.get(g.lockTarget) : undefined;
    if (lt && lt.alive) {
      const [x, y, ok] = this.project(lt.pos.x, lt.pos.y + 2, lt.pos.z);
      if (ok) {
        const p = g.me?.lk?.[1] ?? 0, locked = p >= 1;
        c.strokeStyle = locked ? '#ff4040' : '#ffd040'; c.lineWidth = 2 * dpr;
        const r = (locked ? 16 : 26 - p * 10) * dpr;
        c.strokeRect(x - r, y - r, r * 2, r * 2);
        if (locked) { c.fillStyle = '#ff4040'; c.fillText(t('hud.lock'), x, y + r + 14 * dpr); }
        else if (g.radar?.weapon?.inRange === false && g.radar.contacts.some((q) => q.id === lt.id && q.state === 3)) { c.fillStyle = '#ffd040'; c.fillText(t('rdr.outRange'), x, y + r + 14 * dpr); }
        c.lineWidth = 1.5 * dpr;
      }
    }
    if (g.kindKey === 'air') {
      // boresight (where the nose points) and the mouse-aim circle
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(s.q);
      const [bx, by, bok] = this.project(s.x + f.x * 1500, s.y + f.y * 1500, s.z + f.z * 1500);
      c.strokeStyle = '#a8ffb0';
      if (bok) { c.beginPath(); c.moveTo(bx - 14 * dpr, by); c.lineTo(bx - 5 * dpr, by + 6 * dpr); c.lineTo(bx, by); c.lineTo(bx + 5 * dpr, by + 6 * dpr); c.lineTo(bx + 14 * dpr, by); c.stroke(); }
      const [ax, ay, aok] = this.project(s.x + g.aimDir.x * 1500, s.y + g.aimDir.y * 1500, s.z + g.aimDir.z * 1500);
      if (aok) { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(ax, ay, 9 * dpr, 0, Math.PI * 2); c.stroke(); }
      // gun lead indicator for the target closest to the nose
      const lead = g.leadPoint;
      if (lead) { const [lx, ly, lok] = this.project(lead.x, lead.y, lead.z); if (lok) { c.strokeStyle = '#ffe070'; c.beginPath(); c.arc(lx, ly, 6 * dpr, 0, Math.PI * 2); c.moveTo(lx - 10 * dpr, ly); c.lineTo(lx - 6 * dpr, ly); c.moveTo(lx + 6 * dpr, ly); c.lineTo(lx + 10 * dpr, ly); c.stroke(); } }
      // the screen-space ladder only where the cockpit has no real HUD of its own (it would float beside the 3D one)
      if (g.cameraMode === 1 && !this.instruments.hasHud && !isProp(g.myVid)) this.drawHudGlass(c, W, H, dpr, s);
    } else {
      if (g.kindKey === 'ship') this.drawShipAim(c, W, H, dpr);
      if (g.zoomed) this.drawSight(c, W, H, dpr, g.kindKey === 'ship');
      else { c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.moveTo(cx - 12 * dpr, cy); c.lineTo(cx - 4 * dpr, cy); c.moveTo(cx + 4 * dpr, cy); c.lineTo(cx + 12 * dpr, cy); c.moveTo(cx, cy + 4 * dpr); c.lineTo(cx, cy + 12 * dpr); c.stroke(); }
      this.drawGunMarker(c, cx, cy, dpr);
      if (g.me?.las) { const L = g.me.las; c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(cx + 30 * dpr, cy - 25 * dpr, 6 * dpr, 50 * dpr); c.fillStyle = L[2] ? '#ff3030' : '#ffb040'; c.fillRect(cx + 30 * dpr, cy + 25 * dpr - 50 * dpr * L[0], 6 * dpr, 50 * dpr * L[0]); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(cx + 40 * dpr, cy - 25 * dpr, 6 * dpr, 50 * dpr); c.fillStyle = '#60c0ff'; c.fillRect(cx + 40 * dpr, cy + 25 * dpr - 50 * dpr * L[1], 6 * dpr, 50 * dpr * L[1]); }
    }
    // warnings
    const warn: string[] = [];
    if (g.me?.mws) warn.push(t('warn.missile'));
    if (g.me?.tw) warn.push(t('warn.torpedo'));
    if (g.me?.rwr) warn.push(t('warn.radar'));
    if (g.me?.lw) warn.push(t('warn.laser'));
    const wh = warn.map((w) => `<span>${w}</span>`).join('');
    if (this.warn.innerHTML !== wh) this.warn.innerHTML = wh;
    this.drawHit(cx, cy);
  }

  /**
   * Where the weapon will actually hit: the predicted shell impact of the barrel as it points now (tanks), or
   * where each mount of the selected battery is trained (ships). When that differs from the reticle a line
   * joins them, and a label says why: turret still turning, outside elevation limits or firing arc, line of fire
   * blocked, or out of range.
   */
  private drawGunMarker(c: CanvasRenderingContext2D, cx: number, cy: number, d: number) {
    const g = this.game, st = g.aimState;
    const bad = st === 'elev' || st === 'blocked' || st === 'arc' || st === 'range';
    const col = bad ? 'rgba(255,96,80,0.95)' : st === 'traverse' ? 'rgba(255,200,120,0.95)' : 'rgba(160,255,160,0.95)';
    c.lineWidth = 2 * d;
    if (g.kindKey === 'ship') {
      // one tick per mount that can bear, at the point its guns are trained on
      c.strokeStyle = col;
      for (const m of g.mountMarks) {
        const [x, y, ok] = this.project(m.x, m.y, m.z); if (!ok) continue;
        c.beginPath(); c.moveTo(x, y - 9 * d); c.lineTo(x, y - 3 * d); c.moveTo(x - 4 * d, y - 6 * d); c.lineTo(x + 4 * d, y - 6 * d); c.stroke();
      }
      // fall-of-shot estimate of the laid guns (a diamond), joined to the camera reticle when they differ,
      // with the shell's time of flight
      const gm = g.gunMarker;
      if (gm) {
        const [gx, gy, gok] = this.project(gm.x, gm.y, gm.z);
        if (gok) {
          if (Math.hypot(gx - cx, gy - cy) > 8 * d) { c.strokeStyle = col.replace('0.95', '0.5'); c.setLineDash([4 * d, 4 * d]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(gx, gy); c.stroke(); c.setLineDash([]); }
          c.strokeStyle = col; c.beginPath(); c.moveTo(gx, gy - 7 * d); c.lineTo(gx + 7 * d, gy); c.lineTo(gx, gy + 7 * d); c.lineTo(gx - 7 * d, gy); c.closePath(); c.stroke();
          if (g.shellTof > 0) { c.font = `${11 * d}px system-ui, sans-serif`; c.textAlign = 'left'; c.fillStyle = col; c.fillText(`${g.shellTof.toFixed(1)} s`, gx + 10 * d, gy + 4 * d); }
          const rl = g.primaryReload();
          if (rl < 1) { c.strokeStyle = '#ffcf40'; c.beginPath(); c.arc(gx, gy, 12 * d, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rl); c.stroke(); }
        }
      }
    } else {
      const gm = g.gunMarker;
      if (gm) {
        const [gx, gy, gok] = this.project(gm.x, gm.y, gm.z);
        if (gok) {
          const off = Math.hypot(gx - cx, gy - cy);
          if (off > 7 * d) { c.strokeStyle = col.replace('0.95', '0.55'); c.setLineDash([4 * d, 4 * d]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(gx, gy); c.stroke(); c.setLineDash([]); }
          c.strokeStyle = col; c.beginPath(); c.arc(gx, gy, 7 * d, 0, Math.PI * 2); c.stroke();
          const rl = g.primaryReload();
          if (rl < 1) { c.strokeStyle = '#ffcf40'; c.beginPath(); c.arc(gx, gy, 12 * d, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rl); c.stroke(); }
        }
      }
    }
    c.lineWidth = 1.5 * d;
    if (!st) return;
    const label = st === 'traverse' && g.kindKey === 'ship' ? `${t('aim.traverse')} ${g.mountsReady}/${g.mountsBearing}` : t('aim.' + st);
    c.font = `bold ${12 * d}px system-ui, sans-serif`; c.textAlign = 'center';
    const y = cy - (g.zoomed ? 44 : 30) * d, w = c.measureText(label).width + 14 * d;
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(cx - w / 2, y - 13 * d, w, 18 * d);
    c.fillStyle = col; c.fillText(label, cx, y);
  }

  private drawHit(cx: number, cy: number) {
    if (this.hitT <= 0) return;
    const c = this.ctx, d = this.game.dpr;
    c.strokeStyle = this.hitKind === 'pen' || this.hitKind === 'hit' ? '#ff5050' : this.hitKind === 'kill' ? '#ffd000' : '#d0d0d0';
    c.lineWidth = 2.5 * d;
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.moveTo(cx + sx * 6 * d, cy + sy * 6 * d); c.lineTo(cx + sx * 14 * d, cy + sy * 14 * d); }
    c.stroke();
  }

  private drawSight(c: CanvasRenderingContext2D, W: number, H: number, d: number, ship: boolean) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
    c.fillStyle = 'rgba(0,0,0,0.88)';
    c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, Math.PI * 2, true); c.fill();
    c.strokeStyle = ship ? 'rgba(220,240,255,0.8)' : 'rgba(20,20,20,0.95)'; c.lineWidth = 1.5 * d;
    c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx - 20 * d, cy); c.moveTo(cx + 20 * d, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy + 20 * d); c.lineTo(cx, cy + R); c.stroke();
    c.beginPath(); c.moveTo(cx, cy - 6 * d); c.lineTo(cx - 6 * d, cy + 4 * d); c.lineTo(cx + 6 * d, cy + 4 * d); c.closePath(); c.stroke();
    // the turret is laid on the ranged point automatically, so the centre chevron is the point of impact;
    // plain ticks below it are only a holdover reference, not range marks
    c.fillStyle = ship ? 'rgba(220,240,255,0.85)' : 'rgba(20,20,20,0.9)';
    for (let i = 1; i <= 4; i++) { const y = cy + i * 22 * d; c.fillRect(cx - (i % 2 ? 5 : 9) * d, y, (i % 2 ? 10 : 18) * d, 1.5 * d); }
    c.fillStyle = 'rgba(255,220,120,0.95)'; c.font = `${14 * d}px monospace`;
    const g = this.game;
    c.fillText(g.aimDist > 0 ? `${Math.round(g.aimDist)} m` : '----', cx, cy + R - 30 * d);
    const sel = g.weapons[g.ws];
    const sh = ship && sel && sel.kind !== 'battery' ? (sel.kind === 'ad' ? t('ads.' + sel.sys) : td(sel.name)) : g.currentShellName();
    if (sh) c.fillText(sh, cx, cy - R + 40 * d);
    c.textAlign = 'left'; c.fillText(`×${g.zoomMag.toFixed(1)}`, cx + R * 0.62, cy + R * 0.62); c.textAlign = 'center';
  }

  /** Ship aiming aids for the selected weapon group: range check, torpedo track and lead, air-defence threats. */
  private drawShipAim(c: CanvasRenderingContext2D, W: number, H: number, d: number) {
    const g = this.game, s = g.local!, sel = g.weapons[g.ws];
    if (!sel) return;
    const cx = W / 2, cy = H / 2;
    const max = g.selectedRange(), dist = g.selectedTargetDist();
    const inRange = dist > 0 && dist <= max;
    // range readout under the crosshair
    c.font = `bold ${12 * d}px system-ui, sans-serif`; c.textAlign = 'center';
    const txt = dist > 0 ? `${(dist / 1000).toFixed(1)} / ${(max / 1000).toFixed(1)} km` : `${t('hud.max')} ${(max / 1000).toFixed(1)} km`;
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(cx - 62 * d, cy + 22 * d, 124 * d, 18 * d);
    c.fillStyle = dist <= 0 ? '#d8e0e8' : inRange ? '#8ef0a0' : '#ff7060';
    c.fillText(dist > 0 && !inRange ? t('hud.outOfRange') : txt, cx, cy + 35 * d);
    if (sel.kind === 'torpedo') {
      // straight-running track toward the aim point, and the lead marker for a locked ship
      const bx = Math.atan2(s.ax - s.x, s.az - s.z);
      c.strokeStyle = 'rgba(140,220,255,0.75)'; c.setLineDash([8 * d, 6 * d]); c.lineWidth = 2 * d;
      c.beginPath();
      let first = true;
      for (let k = 0; k <= 12; k++) {
        const r = (sel.spec.range * k) / 12;
        const [x, y, ok] = this.project(s.x + Math.sin(bx) * r, 0.5, s.z + Math.cos(bx) * r);
        if (!ok) { first = true; continue; }
        if (first) { c.moveTo(x, y); first = false; } else c.lineTo(x, y);
      }
      c.stroke(); c.setLineDash([]);
      const L = g.torpLead;
      if (L) {
        const [x, y, ok] = this.project(L.x, 1, L.z);
        if (ok) { c.strokeStyle = '#8cdcff'; c.beginPath(); c.moveTo(x, y - 9 * d); c.lineTo(x + 9 * d, y); c.lineTo(x, y + 9 * d); c.lineTo(x - 9 * d, y); c.closePath(); c.stroke(); c.fillStyle = '#8cdcff'; c.fillText(t('hud.torpLead'), x, y - 14 * d); }
      }
    }
    if (sel.kind === 'ad') {
      // threats the air defence can engage: incoming missiles and aircraft inside this system's range
      const sys = AD_SYSTEMS[sel.sys];
      c.lineWidth = 1.5 * d;
      const mark = (x: number, y: number, z: number, col: string) => {
        const [px, py, ok] = this.project(x, y, z); if (!ok) return;
        const inR = Math.hypot(x - s.x, y - s.y, z - s.z) <= sys.range;
        c.strokeStyle = inR ? col : 'rgba(200,200,200,0.5)';
        const r = 10 * d;
        c.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.moveTo(px + sx * r, py + sy * r * 0.4); c.lineTo(px + sx * r, py + sy * r); c.lineTo(px + sx * r * 0.4, py + sy * r); }
        c.stroke();
      };
      for (const m of g.missiles.values()) if (m.team !== g.team && m.spec?.guidance !== 'torp') mark(m.pos.x, m.pos.y, m.pos.z, '#ff6040');
      for (const r of g.remotes.values()) if (r.alive && r.team !== g.team && r.spotted && (isAir(r.def.cls) || r.vid === 'drone')) mark(r.pos.x, r.pos.y, r.pos.z, '#ffb040');
      c.fillStyle = g.input.c.fire ? '#ffd060' : 'rgba(220,230,240,0.85)';
      c.fillText(g.input.c.fire ? t('hud.adManual') : g.adAuto ? t('hud.adAuto') : t('hud.adHold'), cx, cy + 54 * d);
    }
  }

  private drawHudGlass(c: CanvasRenderingContext2D, W: number, H: number, d: number, s: { pitch: number; roll: number; speed: number; y: number }) {
    // pitch ladder in the cockpit HUD
    const cx = W / 2, cy = H * 0.45;
    c.save(); c.translate(cx, cy); c.rotate(-s.roll);
    c.strokeStyle = 'rgba(120,255,150,0.85)'; c.fillStyle = 'rgba(120,255,150,0.85)'; c.lineWidth = 1.2 * d; c.font = `${10 * d}px monospace`;
    const pxPerDeg = 6 * d;
    for (let a = -40; a <= 40; a += 10) {
      const y = (s.pitch * 180 / Math.PI - a) * pxPerDeg;
      if (Math.abs(y) > H * 0.3) continue;
      c.beginPath(); c.moveTo(-70 * d, y); c.lineTo(-25 * d, y); c.moveTo(25 * d, y); c.lineTo(70 * d, y); c.stroke();
      if (a) { c.fillText(String(a), -82 * d, y + 3 * d); c.fillText(String(a), 82 * d, y + 3 * d); }
    }
    c.restore();
  }

  private drawMini() {
    const g = this.game, c = this.miniCtx, S = this.mini.width, HALF = g.world.half;
    c.clearRect(0, 0, S, S);
    // the small map is centred on the player and shows ~3.5 km; the big map shows everything
    const big = this.bigMap;
    const focus = g.local ? g.local : { x: g.camera.position.x, z: g.camera.position.z };
    // on the 200 km map the big map is everything for pilots, and the 48 km round the player for the others
    const wide = g.world instanceof BigWorld, all = big && (!wide || g.kindKey === 'air');
    const span = all ? HALF * 2 : big ? 48000 : g.kindKey === 'air' ? (wide ? miniSpanM(g.alive ? g.radarScreen : null) : 9000) : g.kindKey === 'ship' ? (wide ? 32000 : 9000) : 3600; // ships see other ships up to 16 km away
    const ox = all ? -HALF : focus.x - span / 2, oz = all ? -HALF : focus.z - span / 2;
    const k = S / span;
    const toS = (x: number, z: number): [number, number] => [(x - ox) * k, (z - oz) * k];
    // background
    const bgK = 512 / (HALF * 2);
    c.globalAlpha = 0.92;
    if (g.world instanceof BigWorld) (this.miniTiles ??= new MiniTiles(g.world)).draw(c, ox, oz, span, S);
    else c.drawImage(this.miniBg, (ox + HALF) * bgK, (oz + HALF) * bgK, span * bgK, span * bgK, 0, 0, S, S);
    c.globalAlpha = 1;
    // Decorative backlight only. The large map and all symbols are untouched.
    if (!big && g.kindKey === 'air' && g.inMatch && g.alive && g.local) {
      const style = panelStyle(g.myVid,g.remotes.get(g.myEnt)?.model.skin);
      const rs = wide ? g.radarScreen : null, R = rs ? rs.set.rangeScaleM * k : 0;
      if (rs && R > 0) {
        // the 200 km map: not a decoration but what the radar really looks at now, from the nose out to its range
        const a = Math.PI / 2 - g.local.yaw, D = Math.PI / 180, mid = a + rs.pattern.centerAzDeg * D, h = rs.pattern.halfAzDeg * D, beam = a + rs.antenna.azDeg * D;
        c.save(); c.translate(S/2,S/2); c.strokeStyle = c.fillStyle = style.ink; c.lineWidth = Math.max(1, S/220);
        c.beginPath(); c.moveTo(0,0); c.arc(0,0,R,mid-h,mid+h); c.closePath(); c.globalAlpha = .1; c.fill(); c.globalAlpha = .55; c.stroke();
        c.globalAlpha = .3; c.beginPath(); c.arc(0,0,R/2,mid-h,mid+h); c.stroke();
        if (rs.mode !== 'off') { c.globalAlpha = .6; c.beginPath(); c.moveTo(0,0); c.lineTo(Math.cos(beam)*R, Math.sin(beam)*R); c.stroke(); }
        c.globalAlpha = .95; c.font = `600 ${Math.round(S/20)}px system-ui`; c.textAlign = 'left'; c.fillText(Math.round(rs.set.rangeScaleM/1000) + ' km', -S/2 + S/40, -S/2 + S/14);
        c.restore();
      } else {
        c.save(); c.translate(S/2,S/2); c.scale(S/220,S/220);
        paintSweep(c, style, this.reducedMotion?.matches ? .52 : g.t, true);
        c.restore();
      }
    }
    // airfields and service points
    for (const sv of g.world.service) { const [x, y] = toS(sv.x, sv.z); c.strokeStyle = sv.team === g.team ? '#58a8ff' : '#ff5a4a'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, Math.max(2, sv.r * k), 0, Math.PI * 2); c.stroke(); }
    for (const cp of g.caps) {
      const [x, y] = toS(cp.x, cp.z);
      c.fillStyle = cp.owner < 0 ? 'rgba(230,230,230,0.5)' : cp.owner === g.team ? 'rgba(88,168,255,0.55)' : 'rgba(255,90,74,0.55)';
      c.beginPath(); c.arc(x, y, Math.max(6, cp.r * k), 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.font = `bold ${big ? 16 : 11}px system-ui`; c.textAlign = 'center'; c.fillText(cp.id, x, y + 4);
    }
    for (const r of g.remotes.values()) {
      if (!r.alive) continue;
      const enemy = r.team !== g.team;
      if (enemy && !r.spotted) continue;
      if (r.id === g.myEnt) continue;
      const [x, y] = toS(r.pos.x, r.pos.z);
      if (x < -5 || y < -5 || x > S + 5 || y > S + 5) continue;
      c.fillStyle = enemy ? '#ff4a3a' : '#5ab0ff';
      c.save(); c.translate(x, y); c.rotate(-r.yaw + Math.PI);
      const sz = isAir(r.def.cls) ? 5 : isNaval(r.def.cls) ? 6 : 4;
      c.beginPath(); c.moveTo(0, -sz); c.lineTo(sz * 0.7, sz); c.lineTo(-sz * 0.7, sz); c.closePath(); c.fill(); c.restore();
    }
    if (g.local && g.alive) {
      const [x, y] = toS(g.local.x, g.local.z);
      c.save(); c.translate(x, y); c.rotate(-g.local.yaw + Math.PI);
      c.fillStyle = '#ffe14a'; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6); c.closePath(); c.fill(); c.stroke(); c.restore();
      // view cone
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(g.camYaw - 0.5) * 40, y + Math.cos(g.camYaw - 0.5) * 40); c.moveTo(x, y); c.lineTo(x + Math.sin(g.camYaw + 0.5) * 40, y + Math.cos(g.camYaw + 0.5) * 40); c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, S - 1, S - 1);
    // map border
    const [bx0, by0] = toS(-HALF, -HALF), [bx1, by1] = toS(HALF, HALF);
    c.strokeStyle = 'rgba(255,60,60,0.6)'; c.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
  }
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function modLabel(k: string) {
  return t('mod.' + k);
}

export function helpText() {
  const sec = (k: string) => `<div><h4>${t('help.' + k + '.h')}</h4><p>${t('help.' + k)}</p></div>`;
  return `<h3>${t('mm.controls')}</h3><div class="cols">${['all', 'air', 'ground', 'naval'].map(sec).join('')}</div>`;
}

export { CLASS_LABEL, F };
