// New typed events -> V165 event objects (the `ev` array of a V165 'snap'). Shapes copied from V165 match.ts.
// Events V165 has no code for (collapse, structure, spotted, rp, score, phase, cm decoy lists) are dropped here and
// surfaced to new clients by the core's own net layer later; 'rp' and 'phase' also reach V165 clients via `me`/'end'.
import type { GameEvent } from '../../../engine-core/src/sim/events.ts';
import type { SimState } from '../../../engine-core/src/sim/state.ts';
import { adCode, GRADE_CODE } from './protocol.ts';

type Ev = Record<string, unknown>;

/** Names for kill feed lines: players by id, vehicles by def id. */
function pname(s: SimState, pid: number) { return s.players.get(pid)?.name ?? ''; }
function vname(s: SimState, def: string) { return s.content.def(def)?.name ?? ''; }

const LAND_STAGE: Record<string, string> = { start: 'start', upgrade: 'upgrade', done: 'done', cancel: 'cancel', unavailable: 'noField' };

export function toLegacyEvent(s: SimState, ev: GameEvent): Ev | null {
  switch (ev.k) {
    case 'spawn': return { k: 'spawn', e: ev.e, o: ev.owner, vi: s.content.vidIndex.get(ev.def) ?? -1, team: ev.team, lo: ev.lo, ad: ev.ad?.length ? adCode(ev.ad) : undefined };
    case 'despawn': return { k: 'gone', e: ev.e };
    case 'shot': return { k: 'shot', s: ev.e, p: ev.p, v: ev.v, sh: ev.sh, ty: ev.ty, ...(ev.g !== undefined ? { g: ev.g } : {}) };
    case 'launch': return { k: 'msl', id: ev.m, s: ev.e, sp: ev.spec, g: ev.g, ...(ev.ad ? { ad: 1 } : {}) };
    case 'hit': return {
      k: 'hit', p: ev.p, r: ev.r, s: ev.size, tgt: ev.tgt, by: ev.by, m: ev.mods, d: Math.round(ev.dmg),
      ...(ev.surface ? { su: ev.surface, l: ev.l, sh: ev.sh } : {}), ...(ev.ty ? { ty: ev.ty } : {}), ...(ev.blast ? { blast: 1 } : {}), ...(ev.torp ? { torp: 1 } : {}),
    };
    case 'impact': return { k: 'imp', p: ev.p, s: ev.size, w: ev.medium, ...(ev.sh ? { sh: ev.sh } : {}) };
    case 'explode': return { k: 'boom', p: ev.p, s: ev.size, air: ev.air ? 1 : 0, ...(ev.water ? { w: 1 } : {}), ...(ev.m !== undefined ? { mid: ev.m } : {}), ...(ev.dead !== undefined ? { dead: ev.dead } : {}), ...(ev.torp ? { torp: 1 } : {}) };
    case 'intercept':
      if (ev.miss) return { k: 'sammiss', mid: ev.m, by: ev.by };
      return ev.how === 'laser' ? { k: 'laserkill', mid: ev.m, by: ev.by, ...(ev.w !== undefined ? { w: ev.w } : {}) }
        : { k: 'ciwskill', mid: ev.m, by: ev.by, ...(ev.how === 'missile' ? { sam: 1 } : {}), ...(ev.w !== undefined ? { w: ev.w } : {}) };
    case 'cm': return ev.what === 'flare' ? { k: 'flare', e: ev.e } : null;
    case 'smoke': return { k: 'smoke', p: ev.p, r: ev.r, d: ev.d };
    case 'kill': {
      const ke = ev.killer, kp = ev.kp, vp = ev.vp;
      return { k: 'kill', ke, ve: ev.victim, kn: kp >= 0 ? pname(s, kp) : '', vn: vp >= 0 ? pname(s, vp) : '', kt: ev.kteam, vt: ev.vteam, kv: ev.kdef ? vname(s, ev.kdef) : '', vv: vname(s, ev.vdef), c: ev.cause, kp: Math.max(0, kp), vp: Math.max(0, vp) };
    }
    case 'cap': { const z = s.zones.find((c) => c.id === ev.zone); return { k: 'cap', id: ev.zone, team: ev.team, ...(ev.team >= 0 && z ? { name: z.name } : {}) }; }
    case 'repair':
      if (ev.job === 'service') return ev.stage === 'done' ? { k: 'svc', e: ev.e } : null;
      if (ev.job === 'land') {
        // V165 landRepair events: minor done-at-once reads as 'minor'
        const a = ev.stage === 'done' && ev.grade === 'minor' && ev.seconds === 0 ? 'minor' : LAND_STAGE[ev.stage];
        return { k: 'lrep', e: ev.e, a, g: ev.grade ?? 'none' };
      }
      return ev.stage === 'done' ? { k: 'rep', e: ev.e } : null;
    case 'blocked': return ev.why === 'nolock' ? { k: 'nolock', e: ev.e } : { k: 'blk', e: ev.e, w: ev.w, r: ev.why };
    case 'overheat': return { k: 'overheat', e: ev.e };
    case 'msg': {
      const c = ev.code === 'leave' ? 'left' : ev.code === 'reconnect' ? 'recon' : ev.code === 'disconnect' ? 'lost' : ev.code;
      const n = ev.name ?? '';
      const m = c === 'join' ? `${n} joined ${ev.team === 0 ? 'Blue' : 'Red'} team` : c === 'left' ? `${n} left` : c === 'recon' ? `${n} reconnected` : c === 'lost' ? `${n} lost connection` : n;
      return { k: 'msg', c, n, ...(c === 'join' ? { tm: ev.team } : {}), m };
    }
    default: return null;
  }
}

export { GRADE_CODE };
