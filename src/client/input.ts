// Keyboard/mouse and touch input collected into one control state that the game reads every frame.
import { ButtonEdges } from './buttons';
import { settings } from './settings';
import { t } from './i18n';

export type VKind = 'air' | 'ground' | 'ship' | 'none';

export interface Controls {
  throttleAxis: number; steer: number; pitch: number; roll: number; yaw: number;
  lookDX: number; lookDY: number; wheel: number;
  fire: boolean; fire2: boolean; zoom: boolean; freeLook: boolean; ab: boolean; brake: boolean;
  /** true while any held touch steering / flight button is down (overrides keyboard axes) */
  touchHeld: boolean;
}

export type Action = 'pst' | 'practiceFlow' | 'practiceTrick' | 'practiceArcade' | 'practiceRunway' | 'practiceApproach' | 'frontView' | 'showSpiral' | 'cycleWeapon' | 'flare' | 'smoke' | 'repair' | 'gear' | 'camera' | 'shell0' | 'shell1' | 'shell2' | 'shellCycle' | 'scoreboard' | 'map' | 'menu' | 'chat' | 'lock' | 'help' | 'abToggle'
  | 'wpn0' | 'wpn1' | 'wpn2' | 'wpn3' | 'wpn4' | 'wpn5' | 'wpn6' | 'wpn7' | 'wpn8' | 'telegraphUp' | 'telegraphDown' | 'fullscreen'
  | 'spd0' | 'spd1' | 'spd2' | 'spd3' | 'zoomToggle' | 'zoomIn' | 'zoomOut' | 'adAuto' | 'adPri' | 'deckSurf' | 'deckSky' | 'radarWidth' | 'radarUp' | 'radarDown' | 'radarAuto';

/** One finger or pen currently pressing a touch control. */
interface Press { pointerType: string; el: HTMLElement | null; id: string | null; hold: boolean; x: number; y: number; origin: HTMLElement }

/** Hold buttons that can take over a finger sliding onto them from a neighbour in the same group. */
const SLIDE_GROUP: Record<string, string> = { left: 'steer', right: 'steer', pup: 'pitch', pdn: 'pitch', rl: 'roll', rr: 'roll', fire: 'fire', fire2: 'fire' };
/** Extra margin (CSS px) a finger may drift outside a hold button before it lets go. */
const SLOP = 14;

/** Ask for the mouse; a browser may say no (no focus, too soon after Esc), which is not an error. */
export function lockPointer(c: HTMLCanvasElement) { try { void Promise.resolve(c.requestPointerLock?.()).catch(() => undefined); } catch { /* refused */ } }

export class Input {
  keys = new Set<string>();
  c: Controls = { throttleAxis: 0, steer: 0, pitch: 0, roll: 0, yaw: 0, lookDX: 0, lookDY: 0, wheel: 0, fire: false, fire2: false, zoom: false, freeLook: false, ab: false, brake: false, touchHeld: false };
  actions: Action[] = [];
  mouseL = false; mouseR = false;
  locked = false;
  enabled = false;
  touchActive = false;
  private edges = new ButtonEdges();
  pressedBits = 0;
  kind: VKind = 'none';
  scoreboardHeld = false;
  private touchRoot: HTMLElement;
  /**
   * Every pointer pressing a touch control, keyed by pointerId. Hold-button state is derived from this
   * map (a hold button is down while at least one pointer is engaged on it), so releasing one finger never
   * releases a control another finger still holds, and nothing is stored per button that can go stale.
   */
  private presses = new Map<number, Press>();
  /** the finger that is aiming the camera (-1 = none) */
  private look: { id: number; x: number; y: number; surface?: HTMLElement; pointerType?: string } = { id: -1, x: 0, y: 0 };
  private holdEls = new Map<string, HTMLElement>();
  private speedEls: HTMLElement[] = [];
  private zoomEls: HTMLElement[] = [];
  private evadeButton?: HTMLElement;
  private pstButton?: HTMLElement;
  private showButtons: HTMLElement[] = [];
  private showEnabled = false;
  private justLocked = false;
  private practice = false;
  setFlightPractice(on: boolean) {
    if (this.practice === on) return;
    this.releaseAll();
    this.practice = on;
    if (this.touchActive) this.buildTouch();
  }
  showExhibition(on: boolean) {
    if (this.showEnabled === on) return;
    this.showEnabled = on;
    for (const el of this.showButtons) el.hidden = !on;
  }
  exhibitionHeld(kind: 'showSpiral') {
    return this.keys.has('KeyK') || this.held(kind);
  }
  private clearLook() {
    this.c.lookDX = this.c.lookDY = this.c.wheel = 0;
  }
  markEvade(label:string,status:string) {
    const b=this.evadeButton;if(!b||!this.touchActive||this.kind!=='air')return;
    if(b.textContent!==label)b.textContent=label;
    if(b.dataset.phase!==status)b.dataset.phase=status;
    if(b.getAttribute('aria-label')!==label+' · F')b.setAttribute('aria-label',label+' · F');
  }
  private canvas: HTMLCanvasElement;
  onAnyInput: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, touchRoot: HTMLElement) {
    this.canvas = canvas; this.touchRoot = touchRoot;
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
    // losing focus, hiding the page or rotating the device must never leave a key, mouse button or touch control down
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('pagehide', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    // A native aircraft/field selector can take focus without blurring the
    // window. Do not carry a held flight control into that editor or resume
    // it from a repeat keydown after the selector closes.
    document.addEventListener('focusin', e => {
      if (this.practice && editingTarget(e.target)) this.releaseAll();
    });
    window.addEventListener('orientationchange', () => this.releaseAll());
    screen.orientation?.addEventListener?.('change', () => this.releaseAll());
    let width = innerWidth, height = innerHeight;
    window.addEventListener('resize', () => {
      if (this.touchActive) this.fitTouch();
      if ((innerWidth > innerHeight) !== (width > height)) this.releaseAll();
      // Split view and browser bars can shift the pads without an orientation
      // change. Drop stale contacts, not keyboard state or queued commands.
      else if (this.practice && (width !== innerWidth || height !== innerHeight)) this.clearContacts();
      width = innerWidth; height = innerHeight;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.onAnyInput();
      if (!this.enabled) return;
      if (this.practice) return;
      if (!this.locked && !this.touchActive) { lockPointer(canvas); }
      if (e.button === 0) { this.mouseL = true; this.edges.down('left', 1); }
      if (e.button === 2) { this.mouseR = true; if (this.kind === 'air') this.edges.down('right', 2); }
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.practice || !this.enabled || e.button !== 0 || this.look.id >= 0 || this.presses.has(e.pointerId)) return;
      // A captured drag lets the player look around without trapping their cursor;
      // the runway reset / return buttons remain clickable throughout.
      if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
      this.look = { id:e.pointerId, x:e.clientX, y:e.clientY, pointerType:e.pointerType, surface:canvas };
      this.capturePracticePointer(canvas, e.pointerId);
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 2) this.mouseR = false; }, true);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.justLocked = this.locked;
      this.clearLook();
      if (!this.locked) this.cancelMouse();
    });
    window.addEventListener('mousemove', (e) => {
      // a button released outside the window (no mouseup delivered) shows up here as a cleared `buttons` bit
      if (this.mouseL && !(e.buttons & 1)) this.mouseL = false;
      if (this.mouseR && !(e.buttons & 2)) this.mouseR = false;
      if (!this.enabled || !this.locked || this.practice) return;
      // Pointer lock may emit a synthetic jump from the old cursor to screen centre.
      const delta = Math.max(Math.abs(e.movementX), Math.abs(e.movementY));
      const warp = !Number.isFinite(delta) || delta > (this.justLocked ? 80 : 450);
      if (delta > 0) this.justLocked = false;
      if (warp) return;
      this.c.lookDX += e.movementX; this.c.lookDY += e.movementY;
    }, true);
    window.addEventListener('wheel', (e) => { if (this.enabled) this.c.wheel += Math.sign(e.deltaY); }, { passive: true });
    // touch
    touchRoot.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    window.addEventListener('touchstart', () => { if (!this.touchActive) { this.touchActive = true; this.buildTouch(); } this.onAnyInput(); }, { passive: true });
    // Pointer ends are handled once, at the window, in the capture phase: no element can swallow them,
    // and they still arrive when the finger has slid off its button or the button was rebuilt or hidden.
    const end = (e: PointerEvent) => {
      if (e.type === 'pointercancel') {
        if (e.pointerType === 'mouse') this.cancelMouse();
        this.edges.cancel(e.pointerId);
        if (e.pointerId === this.look.id) this.clearLook();
      }
      this.pointerEnd(e.pointerId);
    };
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('lostpointercapture', e => {
      // Normal lostpointercapture follows pointerup. Keep that tap, cancelling
      // only a still-live contact whose capture was unexpectedly revoked.
      if (this.presses.has(e.pointerId)) this.edges.cancel(e.pointerId);
      if (e.pointerId === this.look.id) this.clearLook();
      this.pointerEnd(e.pointerId);
    }, true);
    window.addEventListener('pointermove', (e) => this.pointerMove(e), true);
    // Touch events list the fingers still on the glass. Any pointer we track that is no longer among them
    // lost its pointerup (some mobile browsers drop it during system gestures), so release it here.
    const reconcile = (e: TouchEvent) => this.reconcileTouches(e.touches);
    window.addEventListener('touchend', reconcile, { capture: true, passive: true });
    window.addEventListener('touchcancel', reconcile, { capture: true, passive: true });
  }

  /** Keep the other thumb flying when Home or the camera button ends a drag. */
  cancelPracticeDrag(preservePending=false) {
    const { id, surface } = this.look;
    this.look.id = -1;
    this.look.surface = undefined;
    if(!preservePending)this.clearLook();
    if (id >= 0) this.releaseCapture(surface, id);
  }

  private capturePracticePointer(surface: HTMLElement, id: number) {
    // The device may cancel the contact before the capture call arrives.
    // Window end/move handling remains available if capture is unsupported.
    try { surface.setPointerCapture?.(id); } catch { /* inactive pointer */ }
  }

  private releaseCapture(surface: HTMLElement | undefined, id: number) {
    try { if (surface?.hasPointerCapture?.(id)) surface.releasePointerCapture(id); } catch { /* already released */ }
  }

  private cancelMouse() {
    this.mouseL = this.mouseR = false;
    this.edges.cancel('left'); this.edges.cancel('right');
  }

  private clearContacts() {
    this.cancelPracticeDrag();
    this.clearPresses();
  }

  private clearPresses() {
    const contacts = [...this.presses];
    this.presses.clear();
    for (const [id, p] of contacts) this.releaseCapture(p.origin,id);
    this.refreshHoldClasses();
  }

  /** Drop every held input (keys, mouse buttons, touch controls, the aiming finger). */
  releaseAll() {
    this.edges.clear(); this.pressedBits = 0;
    this.actions = [];
    this.keys.clear(); this.mouseL = this.mouseR = false; this.scoreboardHeld = false;
    this.clearContacts();
    this.c.throttleAxis = 0;
    this.c.zoom = this.c.ab = this.c.brake = this.c.freeLook = false;
    this.c.fire = this.c.fire2 = false; this.c.steer = this.c.roll = this.c.pitch = this.c.yaw = 0; this.c.touchHeld = false;
  }

  /** Number of pointers currently engaged on hold controls (diagnostics and automated checks). */
  heldControls(): string[] { const out: string[] = []; for (const p of this.presses.values()) if (p.id && p.hold) out.push(p.id); return out; }

  private held(id: string) { for (const p of this.presses.values()) if (p.id === id && p.hold) return true; return false; }

  private refreshHoldClasses() { for (const [id, el] of this.holdEls) el.classList.toggle('on', this.held(id)); }

  private pointerEnd(pid: number) {
    if (pid === this.look.id) { this.look.id = -1; this.look.surface = undefined; }
    if (this.presses.delete(pid)) this.refreshHoldClasses();
  }

  private pointerMove(e: PointerEvent) {
    if (e.pointerId === this.look.id) {
      // Desktop can lose pointerup outside the practice canvas. A hover
      // must not steer the camera; keep deliberate earlier deltas and wheel.
      if(this.practice&&(e.pointerType==='mouse'||e.pointerType==='pen')&&!(e.buttons&1)){
        this.cancelPracticeDrag(true);return;
      }
      // drag angle follows the finger: a full-height drag turns the view by about the vertical field of view
      const s = 1.15 * (Math.PI / 180) * settings.fov / Math.max(240, innerHeight) / 0.0022; // sensitivity and zoom are applied by the game
      const dx=e.clientX-this.look.x, dy=e.clientY-this.look.y;
      // Local practice uses captured absolute coordinates. Reject an impossible
      // jump or malformed packet without losing the last valid finger position.
      if(this.practice && (!Number.isFinite(dx)||!Number.isFinite(dy)||
        Math.abs(dx)>Math.max(240,innerWidth)||Math.abs(dy)>Math.max(240,innerHeight))) return;
      this.c.lookDX += dx * s; this.c.lookDY += dy * s;
      this.look.x = e.clientX; this.look.y = e.clientY;
      return;
    }
    const p = this.presses.get(e.pointerId);
    if (!p || !p.hold) return;
    // A hover packet is proof that the mouse/pen's primary contact ended,
    // even when the browser dropped pointerup outside the original surface.
    if (this.practice && (p.pointerType==='mouse'||p.pointerType==='pen') && !(e.buttons&1)) {
      this.edges.cancel(e.pointerId);
      this.pointerEnd(e.pointerId);
      this.releaseCapture(p.origin,e.pointerId);
      return;
    }
    if (this.practice && (!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))) return;
    p.x = e.clientX; p.y = e.clientY;
    // still on (or near) its button?
    if (p.el && inside(p.el, p.x, p.y, SLOP)) return;
    // slid onto a neighbour of the same group (left <-> right, fire <-> salvo): hand the finger over
    const group = SLIDE_GROUP[p.id ?? p.origin.dataset.id ?? ''];
    let next: HTMLElement | null = null;
    if (group) for (const [id, el] of this.holdEls) if (SLIDE_GROUP[id] === group && inside(el, p.x, p.y, 0)) { next = el; break; }
    if (!next && p.origin.isConnected && inside(p.origin, p.x, p.y, SLOP)) next = p.origin; // slid back onto where it started
    const nid = next?.dataset.id ?? null;
    if (nid !== p.id) {
      if (group === 'fire') {
        this.edges.cancel(e.pointerId);
        if (nid === 'fire' || nid === 'fire2') this.edges.down(e.pointerId, nid === 'fire' ? 1 : 2);
      }
      p.el = next; p.id = nid; this.refreshHoldClasses();
    }
  }

  private reconcileTouches(list: TouchList) {
    if (!this.presses.size && this.look.id < 0) return;
    // Touch identifiers differ from pointer IDs. A single remaining finger
    // cannot keep two adjacent pads active. Prefer its original DOM target,
    // then the closest point, never treating a mouse or pen as a finger.
    const pending = new Set<number>();
    const pairs: { pid:number; index:number; cost:number }[] = [];
    const match = (pid:number, x:number, y:number, origin?:HTMLElement) => {
      pending.add(pid);
      for (let index=0; index<list.length; index++) {
        const t = list[index], d = Math.hypot(t.clientX-x,t.clientY-y);
        if (d < 90) pairs.push({pid,index,cost:d + (t.target === origin ? 0 : 90)});
      }
    };
    for (const [pid,p] of this.presses) if (p.pointerType === 'touch') match(pid,p.x,p.y,p.origin);
    const look=this.look;
    if (look.id >= 0 && look.pointerType === 'touch') match(look.id,look.x,look.y,look.surface);
    const used = new Set<number>();
    for (const {pid,index} of pairs.sort((a,b)=>a.cost-b.cost)) {
      if (!used.has(index) && pending.delete(pid)) used.add(index);
    }
    for (const pid of pending) {
      const surface = this.presses.get(pid)?.origin ?? (this.look.id===pid ? this.look.surface : undefined);
      this.edges.cancel(pid);
      this.pointerEnd(pid);
      if(this.practice)this.releaseCapture(surface,pid);
    }
  }

  private key(e: KeyboardEvent, down: boolean) {
    this.onAnyInput();
    const k = e.code;
    // Do not deliver the last mouse movement of a free-look gesture as steering.
    if ((k === 'KeyC' || k === 'AltLeft') && this.keys.has(k) !== down) this.clearLook();
    if (!down) {
      // key releases are always honoured, even while a text field has focus (Enter opens chat while W is held)
      this.keys.delete(k);
      if (k === 'Tab') this.scoreboardHeld = false;
      // macOS drops keyup events for keys released while Cmd is held: forget everything when Cmd goes up
      if (k === 'MetaLeft' || k === 'MetaRight') { this.keys.clear(); this.scoreboardHeld = false; }
      return;
    }
    const target = e.target as HTMLElement | null;
    if (e.defaultPrevented || e.isComposing || editingTarget(target)) return;
    if ((k === 'Space' || k === 'Enter') && target?.closest?.('button, a[href], [role=button]')) return;
    if (e.metaKey) return;
    if (e.repeat || this.keys.has(k)) { if (this.enabled && k === 'Space') e.preventDefault(); return; }
    if (!this.enabled) { if (k === 'Escape') this.actions.push('menu'); return; }
    if (this.practice) {
      const map: Partial<Record<string, Action>> = {
        KeyG: 'gear', KeyV: 'camera', Home: 'frontView',
        Digit1: 'practiceRunway', Digit2: 'practiceApproach', Digit3: 'practiceArcade', KeyJ: 'practiceFlow', KeyK: 'practiceTrick'
      };
      const a = map[k];
      if (a) { this.keys.add(k); this.actions.push(a); e.preventDefault(); }
      else if (['KeyW','KeyS','ArrowUp','ArrowDown','KeyA','KeyD','KeyQ','KeyE','KeyZ','ShiftLeft','ShiftRight'].includes(k)) {
        this.keys.add(k); e.preventDefault();
      }
      return;
    }
    this.keys.add(k);
    if (k === 'Space') this.edges.down('key', 2);
    const air = this.kind === 'air', ship = this.kind === 'ship';
    const map: Record<string, Action> = {
      KeyR: 'cycleWeapon', KeyF: air ? 'flare' : 'smoke', KeyX: 'repair', KeyG: 'gear', KeyV: 'camera',
      KeyM: 'map', Escape: 'menu', Enter: 'chat', KeyT: 'lock', KeyH: 'help', KeyB: 'abToggle', F11: 'fullscreen',
      Equal: 'zoomIn', NumpadAdd: 'zoomIn', Minus: 'zoomOut', NumpadSubtract: 'zoomOut',
    };
    if (ship) {
      // ships: number keys pick a weapon group; Z swaps shells; Q/E control the automatic air defence
      for (let i = 0; i < 9; i++) map['Digit' + (i + 1)] = ('wpn' + i) as Action;
      map.KeyZ = 'shellCycle'; map.KeyQ = 'adAuto'; map.KeyE = 'adPri'; map.KeyY = 'deckSurf'; map.KeyU = 'deckSky';
    } else if (air) {
      map.Home = 'frontView';
      if (k === 'Home') e.preventDefault();
      map.KeyK = 'showSpiral'; map.KeyP = 'pst';
      map.KeyL = 'radarWidth'; map.BracketRight = 'radarUp'; map.BracketLeft = 'radarDown'; map.Backslash = 'radarAuto';
      for (let i = 0; i < 5; i++) map['Digit' + (i + 1)] = ('wpn' + i) as Action;
    } else {
      map.Digit1 = 'shell0'; map.Digit2 = 'shell1'; map.Digit3 = 'shell2'; map.Digit4 = 'wpn0'; map.Digit5 = 'wpn1'; // first three digits are reserved
    }
    if (this.kind === 'ship') { if (k === 'KeyW') this.actions.push('telegraphUp'); if (k === 'KeyS') this.actions.push('telegraphDown'); }
    if (k === 'Tab') { e.preventDefault(); this.scoreboardHeld = true; }
    const a = map[k];
    if (a) { this.actions.push(a); if (k === 'Tab' || k === 'F11') e.preventDefault(); }
    if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
  }

  /** Called once per frame: folds keyboard and touch state into the analog controls. */
  poll() {
    const k = this.keys, c = this.c;
    const ax = (neg: string, pos: string) => (k.has(pos) ? 1 : 0) - (k.has(neg) ? 1 : 0);
    const tx = (neg: string, pos: string) => (this.held(pos) ? 1 : 0) - (this.held(neg) ? 1 : 0);
    c.steer = ax('KeyA', 'KeyD');
    c.throttleAxis = ax('KeyS', 'KeyW');
    c.roll = ax('KeyA', 'KeyD');
    c.yaw = this.kind === 'ship' ? 0 : ax('KeyQ', 'KeyE');
    c.pitch = ax('ArrowDown', 'ArrowUp') * (settings.invertY ? -1 : 1);
    if (this.kind === 'air' && !this.practice && settings.airControl === 'keyboard') c.pitch = ax('KeyS', 'KeyW');
    this.pressedBits = this.edges.read();
    c.fire = !this.practice && (!!(this.pressedBits & 1) || this.mouseL || this.held('fire'));
    c.fire2 = !this.practice && (!!(this.pressedBits & 2) || k.has('Space') || (this.kind === 'air' && this.mouseR) || this.held('fire2'));
    c.zoom = (this.kind === 'ground' || this.kind === 'ship') && (this.mouseR || k.has('ShiftLeft') || k.has('ShiftRight'));
    c.freeLook = k.has('KeyC') || k.has('AltLeft');
    c.ab = this.kind === 'air' && (k.has('ShiftLeft') || k.has('ShiftRight'));
    c.brake = this.kind === 'air' && (k.has('KeyZ') || this.held('brk'));
    // touch: held steering / flight buttons add to the keyboard axes
    const st = tx('left', 'right'), pu = tx('pdn', 'pup'), rl = tx('rl', 'rr');
    // Opposite thumbs mean neutral until both contacts lift.
    const steerHeld = st !== 0 || this.held('left');
    const rollHeld = rl !== 0 || this.held('rl');
    const pitchHeld = pu !== 0 || this.held('pdn');
    c.touchHeld = steerHeld || rollHeld || pitchHeld;
    if (steerHeld) c.steer = c.roll = st;
    if (rollHeld) c.roll = c.steer = rl;
    if (pitchHeld) c.pitch = pu;
  }

  /** Highlight the active speed / throttle preset button (index into the preset row, -1 for none). */
  markSpeed(i: number) { this.speedEls.forEach((b, k) => b.classList.toggle('sel', k === i)); }
  /** Show the zoom state on the touch zoom button and reveal the magnification buttons while zoomed. */
  markZoom(on: boolean) { for (const b of this.zoomEls) b.classList.toggle(b.dataset.id === 'zoom' ? 'sel' : 'show', on); }
  /** Light the post-stall button while the limiter is open. */
  markPst(on: boolean) { this.pstButton?.classList.toggle('sel', on); }

  consumeLook() { const dx = this.c.lookDX, dy = this.c.lookDY, w = this.c.wheel; this.c.lookDX = 0; this.c.lookDY = 0; this.c.wheel = 0; return { dx, dy, w }; }
  takeActions() { const a = this.actions; this.actions = []; return a; }

  /** Switching vehicles (spawn, respawn, vehicle change) starts with nothing held. */
  setKind(kind: VKind) {
    this.kind = kind;
    this.releaseAll();
    if (this.touchActive) this.buildTouch();
  }

  /** Menus, the respawn screen and leaving a match disable input; every held control is released on the way. */
  setEnabled(on: boolean) {
    if (on !== this.enabled) {
      this.enabled = on;
      if (!on) { this.releaseAll(); this.actions = this.actions.filter((a) => a === 'menu'); }
    }
    const disp = on && this.touchActive ? 'block' : 'none';
    if (this.touchRoot.style.display !== disp) this.touchRoot.style.display = disp;
    if (!on && document.pointerLockElement) document.exitPointerLock?.();
  }

  // ------------------------------------------------------------------------- touch overlay
  /**
   * Button-only touch layout (no virtual joystick). Left thumb: speed presets and hold-to-steer
   * buttons (aircraft: throttle presets and pitch/roll buttons). Right thumb: fire, zoom, lock and
   * utilities. Any other finger on empty screen space aims the camera. Every finger is tracked on its
   * own, so steering, aiming, zooming and firing work at the same time and releasing one finger never
   * affects another.
   */
  private fitTouch(){
    let scale=settings.touchScale;
    if(window.innerWidth>540){
      scale=Math.min(scale,Math.max(.68,(window.innerWidth-12)/510),Math.max(.68,(window.innerHeight-102)/258));
    }
    if (this.kind !== 'air' && window.innerWidth > 540) {
      scale = Math.min(scale, Math.max(.7, (window.innerWidth - 203)/520), Math.max(.68,(innerHeight-102)/264));
    }
    if (this.kind === 'air' && window.innerWidth > 540 && window.innerHeight < 541) scale=Math.min(scale,Math.max(.68,(window.innerHeight-145)/240));
    this.touchRoot.style.setProperty('--ts',String(scale));
    this.touchRoot.parentElement?.style.setProperty('--thumb-width',Math.ceil(258*scale)+'px');
  }
  buildTouch() {
    const r = this.touchRoot;
    if (this.practice) this.clearPresses();
    r.innerHTML = '';
    // the old buttons are gone: nothing they held may stay down
    this.presses.clear();
    // Direct links may receive the initial canvas pointerdown before touchstart
    // installs the touch overlay. That drag still belongs to the canvas.
    if (this.look.id < 0 || this.look.surface !== this.canvas) this.cancelPracticeDrag();
    this.edges.clear(); this.pressedBits = 0;
    this.holdEls.clear(); this.speedEls = []; this.zoomEls = []; this.showButtons = []; this.pstButton = undefined;
    r.style.display = this.enabled ? 'block' : 'none';
    this.fitTouch();
    r.dataset.kind = this.kind;
    const kind = this.kind;
    const btn = (id: string, label: string, cls: string, hold: boolean, action?: Action) => {
      const b = document.createElement('div'); b.className = 'tbtn ' + cls; b.textContent = label; b.dataset.id = id;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!this.enabled) return;
        // A single contact owns exactly one control or the view. Secondary
        // mouse/pen buttons must not act as flight inputs.
        if (this.practice && (e.button!==0 || this.presses.has(e.pointerId) || this.look.id===e.pointerId ||
          !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))) return;
        if (id === 'fire' || id === 'fire2') this.edges.down(e.pointerId, id === 'fire' ? 1 : 2);
        this.presses.set(e.pointerId, { pointerType:e.pointerType, el: b, id, hold, x: e.clientX, y: e.clientY, origin: b });
        if (hold) {
          this.refreshHoldClasses();
          if(this.practice)this.capturePracticePointer(b,e.pointerId);
        }
        else { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 140); }
        if (action) this.actions.push(action);
      });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      if (id === 'fire' || id === 'fire2') {
        b.setAttribute('role', 'button'); b.setAttribute('aria-label',label); b.tabIndex=0;
        const tap = () => { if(this.enabled) this.edges.down(id,id === 'fire' ? 1 : 2); };
        b.addEventListener('click', e => { if (e.detail === 0) tap(); });
        b.addEventListener('keydown',e=>{
          if(e.code==='Space'||e.code==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat)tap();}
        });
      }
      if (hold) this.holdEls.set(id, b);
      r.appendChild(b);
      return b;
    };
    // aim surface: the whole screen underneath the buttons
    const lookPad = document.createElement('div'); lookPad.className = 'lookpad'; r.appendChild(lookPad);
    lookPad.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (this.look.id >= 0 && this.look.id !== e.pointerId) return; // one aiming finger at a time
      if(this.practice&&(e.button!==0||this.presses.has(e.pointerId)||this.look.id===e.pointerId||
        !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)))return;
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, pointerType:e.pointerType, surface:lookPad };
      if (this.practice) this.capturePracticePointer(lookPad,e.pointerId);
    });
    // left thumb
    if (kind === 'air') {
      const speeds = [t('tc.idle'), t('tc.50'), this.practice ? '100%' : t('tc.mil')];
      if (!this.practice) speeds.push(t('tc.ab'));
      speeds.forEach((l, i) => this.speedEls.push(btn('spd' + i, l, 'b-spd b-spd' + i, false, ('spd' + i) as Action)));
      btn('pup', '▲', 'b-fly b-pup', true); btn('pdn', '▼', 'b-fly b-pdn', true);
      btn('rl', '⟲', 'b-fly b-rl', true); btn('rr', '⟳', 'b-fly b-rr', true);
      for (const id of ['showSpiral', 'frontView'] as const) {
        if (this.practice && id !== 'frontView') continue;
        const label = t('tc.' + id);
        const b = btn(id, label, 'b-air-extra b-' + id, id !== 'frontView', id);
        b.setAttribute('role', 'button'); b.setAttribute('aria-label', label); b.tabIndex = 0;
        b.addEventListener('click', e => { if (!e.detail && this.enabled && !b.hidden) this.actions.push(id); });
        b.addEventListener('keydown', e => {
          if (e.code !== 'Space' && e.code !== 'Enter') return;
          e.preventDefault(); e.stopPropagation();
          if (!e.repeat && this.enabled && !b.hidden) this.actions.push(id);
        });
        if (id !== 'frontView') { this.showButtons.push(b); b.hidden = !this.showEnabled; }
      }
    } else if (kind !== 'none') {
      [t('tc.rev'), t('tc.stop'), t('tc.half'), t('tc.full')].forEach((l, i) => this.speedEls.push(btn('spd' + i, l, 'b-spd b-spd' + i, false, ('spd' + i) as Action)));
      btn('left', '◀', 'b-steer b-left', true); btn('right', '▶', 'b-steer b-right', true);
    }
    // Practice only needs wheels, brake and the external camera. Do not build any battle controls.
    if (this.practice) {
      btn('gear', t('tc.gear'), 'b-shell', false, 'gear');
      btn('brk', t('tc.brake'), 'b-rep', true);
      btn('cam', t('tc.cam'), 'b-cam', false, 'camera');
      return;
    }
    // right thumb
    btn('fire', kind === 'air' ? t('tc.gun') : t('tc.fire'), 'b-fire', true);
    btn('fire2', kind === 'air' ? t('tc.msl') : kind === 'ship' ? t('tc.salvo') : t('tc.alt'), 'b-fire2', true);
    btn('wpn', t('tc.wpn'), 'b-wpn', false, 'cycleWeapon');
    if (kind !== 'air') {
      this.zoomEls.push(btn('zoom', t('tc.zoom'), 'b-zoom', false, 'zoomToggle'));
      this.zoomEls.push(btn('zin', '+', 'b-zin', false, 'zoomIn'));
      this.zoomEls.push(btn('zout', '−', 'b-zout', false, 'zoomOut'));
    }
    btn('lock', t('tc.lock'), 'b-lock', false, 'lock');
    const cm=btn('cm', kind === 'air' ? t('tc.flare') : t('tc.smoke'), 'b-cm', false, kind === 'air' ? 'flare' : 'smoke');
    this.evadeButton=kind==='air'?cm:undefined;
    if(kind==='air'){
      cm.setAttribute('role','button');cm.setAttribute('aria-label',t('tc.flare')+' · F');cm.tabIndex=0;
      cm.addEventListener('click',e=>{if(e.detail===0&&this.enabled)this.actions.push('flare');});
      cm.addEventListener('keydown',e=>{
        if(e.code==='Space'||e.code==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat&&this.enabled)this.actions.push('flare');}
      });
    }
    if (kind !== 'air') btn('rep', t('tc.repair'), 'b-rep', false, 'repair');
    if (kind === 'ground' || kind === 'ship') btn('shell', t('tc.ammo'), 'b-shell', false, 'shellCycle');
    if (kind === 'air') { btn('gear', t('tc.gear'), 'b-shell', false, 'gear'); btn('brk', t('tc.brake'), 'b-rep', true); this.pstButton = btn('pst', t('tc.pst'), 'b-pst', false, 'pst'); }
    btn('cam', t('tc.cam'), 'b-cam', false, 'camera');
    btn('menu', '☰', 'b-menu', false, 'menu');
    btn('score', t('tc.score'), 'b-score', false, 'scoreboard');
    btn('map', t('tc.map'), 'b-map', false, 'map');
  }
}

function editingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return el?.isContentEditable || el?.tagName==='INPUT' || el?.tagName==='TEXTAREA' || el?.tagName==='SELECT';
}

function inside(el: HTMLElement, x: number, y: number, pad: number) {
  const r = el.getBoundingClientRect();
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}
