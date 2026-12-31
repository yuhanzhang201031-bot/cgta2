// V165 client messages -> new core commands (PLAN.md section 7).
import type { PlayerRT } from '../../../engine-core/src/sim/state.ts';
import type { SpawnAt } from '../../../engine-core/src/rules/spawn.ts';
import type { ActName, BodyReport, Command } from '../commands.ts';
import { F, type LegacyIn } from './protocol.ts';

const SPAWN_AT = new Set(['ground', 'airfield', 'air', 'naval']);
const ACT: Record<string, ActName> = { flare: 'flare', chaff: 'chaff', smoke: 'smoke', repair: 'repair', gear: 'gear', shell: 'shell', adauto: 'adAuto', adpri: 'adPri' };

/** V165 'st' array d[0..17] -> BodyReport. */
export function bodyFromSt(d: number[]): BodyReport | null {
  if (!Array.isArray(d) || d.length < 18 || d.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const fl = d[17] | 0;
  return {
    p: [d[0], d[1], d[2]], q: [d[3], d[4], d[5], d[6]], speed: d[7], ty: d[8], tp: d[9], aim: [d[10], d[11], d[12]],
    thr: d[13], cp: d[14], cr: d[15], cy: d[16],
    gear: !!(fl & F.gear), ab: !!(fl & F.ab), onGround: !!(fl & F.ground), brake: !!(fl & F.brake), crashed: !!(fl & F.crashed),
  };
}

/**
 * Translate one V165 message. V165 has no deck screen: its 'spawn' names a vehicle, which the bridge files into the
 * player's deck and spawns. A deck screen in the client is still needed to show costs before picking.
 */
export function translate(msg: LegacyIn, p: PlayerRT | undefined): Command[] {
  if (!msg || typeof msg !== 'object') return [];
  switch (msg.t) {
    case 'spawn': {
      const at = (SPAWN_AT.has(String(msg.at)) ? msg.at : 'ground') as SpawnAt;
      const slot = { vid: String(msg.vid), loadout: Number(msg.loadout) || 0, custom: Array.isArray(msg.cl) ? (msg.cl as [string, number][]) : null, ad: Array.isArray(msg.ad) ? (msg.ad as string[]) : undefined, skin: typeof msg.skin === 'string' ? msg.skin : undefined, look: typeof msg.look === 'string' ? msg.look : undefined };
      // V165 has no decks: each vehicle it picks becomes a deck slot (newest first, oldest dropped past the deck
      // size). The core carries use counts across deck rewrites, so reuse cost still applies.
      const deck = p?.deck ?? [];
      const i = deck.findIndex((d) => d.vid === slot.vid && d.loadout === slot.loadout && (d.skin ?? 'factory') === (slot.skin ?? 'factory'));
      if (i >= 0 && !slot.custom && !slot.ad) return [{ t: 'spawn', slot: i, at }];
      const rest = deck.filter((_, k) => k !== i).map((d) => ({ vid: d.vid, loadout: d.loadout, custom: d.custom ?? null, ad: d.ad, skin: d.skin, look: d.look }));
      return [{ t: 'deck', slots: [slot, ...rest] }, { t: 'spawn', slot: 0, at }];
    }
    case 'st': {
      const base = { seq: msg.seq ?? 0, trig: msg.trig ?? 0, ws: msg.ws ?? 1, lock: typeof msg.lock === 'number' ? msg.lock : -1, shell: typeof msg.sh === 'number' ? msg.sh : undefined };
      const body = msg.d ? bodyFromSt(msg.d) : null;
      // dead or not spawned: V165 still sends trigger/selection; there is nothing to move
      if (!body) return [{ t: 'input', c: {}, ...base }];
      return [{ t: 'state', body, ...base }];
    }
    case 'act': {
      const a = ACT[String(msg.a)];
      return a ? [{ t: 'act', a, v: msg.v === undefined ? undefined : Number(msg.v) || 0 }] : [];
    }
    case 'chat': return [{ t: 'chat', m: String(msg.m ?? '').slice(0, 140) }];
    case 'suicide': return [{ t: 'suicide' }];
  }
  return [];
}
