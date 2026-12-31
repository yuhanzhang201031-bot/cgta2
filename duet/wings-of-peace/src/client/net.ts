// Client transports: WebSocket to the real server, or an in-browser room for offline practice.
import { t } from './i18n';
import { PROTOCOL_VERSION, RoomOpts } from '../shared/protocol';
import { Room, sanitizeOpts } from '../shared/room';
import { RoundRules } from './deck/arcade';
import { RoomDeck } from './deck/roomDeck';
import { EncounterOpening, openingPreset } from '../shared/encounterOpening';

export type Status = 'connecting' | 'online' | 'reconnecting' | 'offline' | 'local' | 'error';

export interface Transport {
  send(msg: any): void;
  onMessage: (msg: any) => void;
  onStatus: (s: Status, detail?: string) => void;
  status: Status;
  ping: number;
  close(): void;
  readonly local: boolean;
  openingSeconds?():number;
}

/** Manual server selector wins, then the optional static build default,
 * then the same-origin Node deployment. Never send session state to a new endpoint. */
export function resolveServerUrl(custom:string, configured:string, origin:{protocol:string,host:string}) {
  let u=custom.trim();
  if(u){
    if (!/^wss?:\/\//.test(u)) u = (u.startsWith('localhost') || /^\d/.test(u) ? 'ws://' : 'wss://') + u;
    if (!/\/ws$/.test(u)) u = u.replace(/\/$/, '') + '/ws';
    return u;
  }
  if(configured.trim())try{
    const endpoint=new URL(configured.trim());
    if(endpoint.protocol==='wss:'&&!endpoint.username&&!endpoint.password&&!endpoint.hash&&!endpoint.search){
      const path=endpoint.pathname.replace(/\/$/,'');
      endpoint.pathname=path.endsWith('/ws')?path:path+'/ws';
      return endpoint.href;
    }
  }catch{/* invalid optional configuration leaves the same-origin defaults */}
  // This existing publication is static-only. Never pretend its /ws is a
  // game process; other origins retain the Node same-origin default.
  if(origin.host.toLowerCase()==='steel-horizon.cgtag.chatgpt.site')return null;
  const proto=origin.protocol==='https:'?'wss:':'ws:';
  return `${proto}//${origin.host}/ws`;
}

export function defaultServerUrl(custom:string) {
  const configured=(import.meta as ImportMeta&{env?:{VITE_PUBLIC_MULTIPLAYER_WS?:string}}).env?.VITE_PUBLIC_MULTIPLAYER_WS??'';
  return resolveServerUrl(custom,configured,location);
}

export function endpointTokenKey(address:string):string|null {
  try{
    const endpoint=new URL(address);
    if(endpoint.protocol!=='ws:'&&endpoint.protocol!=='wss:')return null;
    endpoint.hash='';
    return 'steelhorizon.token.v2:'+endpoint.href;
  }catch{return null;}
}

export class WsTransport implements Transport {
  ws: WebSocket | null = null;
  status: Status = 'connecting';
  ping = 0;
  onMessage: (msg: any) => void = () => {};
  onStatus: (s: Status, detail?: string) => void = () => {};
  readonly local = false;
  private closed = false;
  private retries = 0;
  private readonly tokenKey:string|null;
  private pingTimer = 0;
  private queue: any[] = [];
  /** Time the page has been running (ms) since the server was last heard from; see the ping timer. */
  private silent = 0;
  private lastTick = 0;
  token: string | null = null;
  pid = 0;
  /** Room to rejoin after a reconnect (set by the game once joined). */
  room: string | null = null;

  constructor(public url: string, public name: string) {
    this.tokenKey=endpointTokenKey(url);
    try { if(this.tokenKey)this.token=sessionStorage.getItem(this.tokenKey); } catch { /* ignore */ }
    this.connect();
  }

  private setStatus(s: Status, d?: string) { this.status = s; this.onStatus(s, d); }

  private connect() {
    if (this.closed) return;
    this.setStatus(this.retries ? 'reconnecting' : 'connecting');
    let ws: WebSocket;
    try { ws = new WebSocket(this.url); } catch (e) { this.setStatus('error', String(e)); this.retry(); return; }
    this.ws = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, name: this.name, token: this.token }));
    };
    ws.onmessage = (ev) => {
      let m: any;
      try { m = JSON.parse(ev.data); } catch { return; }
      // anything from the server shows the connection is alive, not only the reply to a ping
      this.silent = 0;
      if (m.t === 'welcome') {
        this.token = m.token; this.pid = m.pid;
        try { if(this.tokenKey)sessionStorage.setItem(this.tokenKey,m.token); } catch { /* ignore */ }
        this.retries = 0;
        this.setStatus('online');
        for (const q of this.queue) ws.send(JSON.stringify(q));
        this.queue = [];
      } else if (m.t === 'pong') {
        this.ping = Math.round(performance.now() - m.c);
        return;
      } else if (m.t === 'error' && m.code === 'version') { this.closed = true; this.setStatus('error', t('err.version')); }
      this.onMessage(m);
    };
    ws.onclose = () => this.drop(ws);
    ws.onerror = () => { /* onclose follows */ };
    clearInterval(this.pingTimer);
    this.silent = 0; this.lastTick = 0;
    this.pingTimer = window.setInterval(() => {
      const now = performance.now(), gap = this.lastTick ? now - this.lastTick : 1000;
      this.lastTick = now;
      const cur = this.ws;
      if (!cur) return;
      if (cur.readyState === WebSocket.OPEN && this.status === 'online') cur.send(JSON.stringify({ t: 'ping', c: now, rtt: this.ping }));
      // A socket that has not heard from the server for 8 s of running time (or not been welcomed by then) is given
      // up and a new one opened. Each tick counts at most 2 s: after the page has been blocked (a long frame or
      // shader compile) or throttled (a background tab, whose timers the browser may run once a minute), this tick
      // can run before the replies that arrived meanwhile are read, and measuring the wall-clock gap closed healthy
      // connections (a 9 s stall always did).
      this.silent += Math.min(gap, 2000);
      if (this.silent > 8000) this.drop(cur);
    }, 1000);
  }

  /** The socket is closed or given up: reconnect without waiting for the browser to finish closing it (with a
   *  server that has stopped answering, the closing handshake can take a minute). */
  private drop(ws: WebSocket) {
    if (this.ws !== ws) return;
    this.ws = null;
    try { ws.close(); } catch { /* ignore */ }
    if (this.closed) { this.setStatus('offline'); return; }
    this.retry();
  }

  private retry() {
    this.retries++;
    if (this.retries > 12) { this.setStatus('error', t('err.unreachable')); return; }
    this.setStatus('reconnecting');
    setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** Math.min(this.retries, 4)));
  }

  send(msg: any) {
    if (this.ws?.readyState === WebSocket.OPEN && this.status === 'online') this.ws.send(JSON.stringify(msg));
    else if (msg.t !== 'st' && msg.t !== 'ping') this.queue.push(msg);
  }

  close() { this.closed = true; clearInterval(this.pingTimer); try { this.ws?.close(); } catch { /* ignore */ } }
}

/** Runs a full Room inside the page. Messages are deep-copied through JSON to behave like the network. */
export class LocalTransport implements Transport {
  status: Status = 'local';
  ping = 0;
  onMessage: (msg: any) => void = () => {};
  onStatus: (s: Status, detail?: string) => void = () => {};
  readonly local = true;
  room: Room;
  readonly deck?: RoomDeck;
  readonly arcade:RoundRules;
  private timer = 0;
  private last = performance.now();
  private inbox: any[] = [];
  pid = 1;

  constructor(opts: RoomOpts, name: string, fleet: string[] = [], opening=0) {
    this.room = new Room('LOCAL', sanitizeOpts({ ...opts, isPublic: false }));
    const duration=openingPreset(opening);
    if(this.room.opts.bots&&duration)this.room.match.localOpening=new EncounterOpening(duration);
    this.room.match.localAirframes=true;
    this.arcade=new RoundRules(this.room.match,this.pid);
    if(opts.mode==='naval'||opts.mode==='combined')this.deck=new RoomDeck(this.room.match,this.pid);
    setTimeout(() => {
      this.onStatus('local');
      this.onMessage({ t: 'welcome', pid: this.pid, token: 'local', name });
      this.room.join(this.pid, name, 'local', (m) => this.inbox.push(m));
      if (opts.mode === 'naval' && opts.bots && fleet.length) {
        const m = this.room.match;
        const team = m.players.get(this.pid)?.team;
        const allies = [...m.players.values()].filter(p => p.bot && p.team === team);
        allies.forEach((p, i) => { if (fleet[i]) m.localFleet.set(p.id, fleet[i]); });
      }
    }, 0);
    this.timer = window.setInterval(() => this.pump(), 1000 / 60);
  }

  openingSeconds(){const opening=this.room.match.localOpening;return opening&&!opening.waiting&&this.room.match.state==='playing'?opening.remaining:0;}

  private pump() {
    const now = performance.now();
    const el = Math.min(0.25, (now - this.last) / 1000); this.last = now;
    this.room.advance(el);
    const box = this.inbox; this.inbox = [];
    for (const m of box) this.onMessage(m);
  }

  send(msg: any) {
    if (msg.t === 'ping' || msg.t === 'list' || msg.t === 'create' || msg.t === 'join') return;
    if (msg.t === 'leave') return;
    this.room.message(this.pid, msg);
  }

  close() { clearInterval(this.timer); }
}

export async function fetchRooms(serverWs: string): Promise<any[]> {
  const http = serverWs.replace(/^ws/, 'http').replace(/\/ws$/, '/api/rooms');
  const r = await fetch(http, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
