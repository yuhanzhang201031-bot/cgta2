// Store catalogue consistency check (headless). Every missile or bomb id must have exactly one definition, the client's
// missile lookup must know every store the armory can hang, and a factory preset must fly the same stores when it is
// picked in the armory. usage: npx tsx scripts/storecheck.ts
import { AIR_STORES, ARMED_ART, Item, LOOK_BASE, PLAN_ROLES, STORE_BY_ID, armedDef, autoPlan, customWeapons, itemsCode, lookLoadout, mixedLoadout, ownSide, planItems, presetItems, storeOrigins, strikeItems, validLoadout, whyNot } from '../src/shared/armory';
import { lookDef } from '../src/shared/lookFlight';
import { lookGun } from '../src/shared/lookGuns';
import { AIR_SENSORS, GUIDE } from '../src/shared/radar/specs';
import { isDuelAir } from '../src/shared/duelair';
import { extraAirLooks } from '../src/client/formalAirLooks';
import { RNG } from '../src/shared/noise';
import { EXTRA_AIR_STORES, MissileSpec } from '../src/shared/missiles';
import { AD_SYSTEMS } from '../src/shared/naval';
import { AIRCRAFT, ALL_VEHICLES, VEHICLES } from '../src/shared/vehicles';

const KEYS: (keyof MissileSpec)[] = ['name', 'guidance', 'speed', 'turn', 'range', 'dmg', 'radius', 'pen', 'lockTime', 'cone', 'life', 'targets', 'cmResist', 'motor', 'size', 'cost', 'perStation', 'env', 'role', 'aids'];
const sig = (s: MissileSpec) => JSON.stringify(KEYS.map((k) => s[k]));
const fails: string[] = [];
const fail = (m: string) => { fails.push(m); console.log('FAIL ' + m); };

// 1. one definition per id
const defs = new Map<string, Map<string, string[]>>();
const note = (sp: MissileSpec, where: string) => {
  const by = defs.get(sp.id) ?? defs.set(sp.id, new Map()).get(sp.id)!;
  (by.get(sig(sp)) ?? by.set(sig(sp), []).get(sig(sp))!).push(where);
};
for (const v of ALL_VEHICLES) for (const [w, ws] of [['weapons', v.weapons] as const, ...(v.loadouts ?? []).map((l) => [l.name, l.weapons] as const)]) for (const s of ws ?? []) {
  if (s.kind === 'missile' || s.kind === 'bomb') note(s.missile, `${v.id}/${w}`);
  if (s.kind === 'torpedo') note(s.spec, `${v.id}/${w}`);
}
for (const [k, sys] of Object.entries(AD_SYSTEMS)) if (sys.missile) note(sys.missile, 'AD:' + k);
for (const m of EXTRA_AIR_STORES) note(m, 'EXTRA_AIR_STORES');
for (const [id, by] of defs) if (by.size > 1) fail(`'${id}' has ${by.size} different definitions (${[...by.values()].map((w) => w.join(' ')).join(' | ')})`);

// 2. the client's missile lookup (client/game.ts) must know every armory store
const client = new Map<string, MissileSpec>();
for (const v of ALL_VEHICLES) for (const ws of [v.weapons, ...(v.loadouts ?? []).map((l) => l.weapons)]) for (const s of ws) {
  if (s.kind === 'missile' || s.kind === 'bomb') client.set(s.missile.id, s.missile);
  if (s.kind === 'torpedo') client.set(s.spec.id, s.spec);
}
for (const sys of Object.values(AD_SYSTEMS)) if (sys.missile) client.set(sys.missile.id, sys.missile);
for (const sp of AIR_STORES) if (!client.has(sp.id)) client.set(sp.id, sp);
for (const sp of AIR_STORES) {
  if (sig(client.get(sp.id)!) !== sig(sp)) fail(`armory store '${sp.id}' differs from the client's copy`);
  if (!sp.nation) fail(`armory store '${sp.id}' has no origin label`);
  if (![...AIRCRAFT, ...Object.keys(ARMED_ART).map((id) => armedDef(id)!)].some((v) => v.loadouts && !whyNot(v, [], sp.id))) fail(`armory store '${sp.id}' fits no aircraft`);
}

// 3. a factory preset picked in the armory flies the same stores, rounds and salvos
for (const v of AIRCRAFT) (v.loadouts ?? []).forEach((l, i) => {
  const items = presetItems(v, i);
  if (!validLoadout(v, items)) fail(`${v.id} preset '${l.name}' is not a valid armory loadout (${itemsCode(items)})`);
  const custom = customWeapons(v, items);
  for (const s of l.weapons) if (s.kind === 'missile' || s.kind === 'bomb') {
    const c = custom.find((x) => (x.kind === 'missile' || x.kind === 'bomb') && x.missile.id === s.missile.id) as typeof s | undefined;
    if (!c) { fail(`${v.id}/${l.name}: '${s.missile.id}' missing via the armory`); continue; }
    if (sig(c.missile) !== sig(s.missile)) fail(`${v.id}/${l.name}: '${s.missile.id}' is ${s.missile.name} in the preset but ${c.missile.name} via the armory`);
    if (c.count !== s.count || ((c as any).salvo ?? 1) !== ((s as any).salvo ?? 1)) fail(`${v.id}/${l.name}: '${s.missile.id}' rounds or salvo differ via the armory`);
  }
});

// 4. what an aircraft starts with uses its own side's stores: factory presets, AI loadouts over many seeds and the
// offline appearances on the F-16C slot. The armory still lets a player mix origins.
for (const v of AIRCRAFT) (v.loadouts ?? []).forEach((l, i) => {
  const bad = presetItems(v, i).filter(([id]) => !ownSide(v, STORE_BY_ID.get(id)!));
  if (bad.length) fail(`${v.id} preset '${l.name}' carries foreign stores: ${itemsCode(bad)}`);
});
for (const v of AIRCRAFT) {
  if (!v.loadouts) continue;
  const rng = new RNG(1234), ok = storeOrigins(v);
  let made = 0;
  for (let k = 0; k < 400; k++) {
    const items = mixedLoadout(v, () => rng.next());
    if (!items) continue; made++;
    const bad = items.filter(([id]) => !ok.includes(STORE_BY_ID.get(id)?.nation ?? ''));
    if (bad.length) { fail(`${v.id} AI loadout carries foreign stores: ${itemsCode(bad)}`); break; }
  }
  if (!made) fail(`${v.id}: no AI loadout could be built`);
}
// every appearance the player can pick, except those with their own weapons (duelair.ts)
for (const look of extraAirLooks.filter((id) => !isDuelAir(id))) {
  const l = lookLoadout(look);
  if (!l) { fail(`no loadout for appearance ${look}`); continue; }
  if (!validLoadout(VEHICLES[LOOK_BASE], l.items)) fail(`appearance ${look} loadout ${itemsCode(l.items)} is not valid on ${LOOK_BASE}`);
  const bad = l.items.filter(([id]) => STORE_BY_ID.get(id)!.nation !== 'neutral' && !ownSide(VEHICLES[LOOK_BASE], STORE_BY_ID.get(id)!, l.nation));
  // its own gun, for the simulation and the client alike, and a radar for the missiles that need one
  const gun = lookDef(VEHICLES[LOOK_BASE], look).weapons.filter((s) => s.kind === 'gun');
  if (gun.length !== 1 || gun[0] !== lookGun(look)) fail(`appearance ${look} has no gun entry in lookGuns.ts`);
  const radar = AIR_SENSORS[look]?.tier;
  if (l.items.some(([id]) => STORE_BY_ID.get(id)!.guidance === 'radar') && (!radar || radar === 'none' || radar === 'gunsight')) fail(`appearance ${look} carries radar missiles without a radar`);
  for (const [id] of l.items) if (STORE_BY_ID.get(id)!.guidance === 'radar' && !GUIDE[id]) fail(`${id} has no guidance entry in radar/specs.ts`);
  if (bad.length) fail(`appearance ${look} (${l.nation}) starts with foreign stores: ${itemsCode(bad)}`);
}
// the presets of the offline airframes, the one-tap loads and the AI's airfield strike load: own side only, and valid
for (const d of [...AIRCRAFT, ...Object.keys(ARMED_ART).map((id) => armedDef(id)!)]) {
  const sets: [string, Item[] | null][] = [['airfield strike', strikeItems(d)], ...PLAN_ROLES.map((r) => [`one-tap ${r}`, planItems(d, autoPlan(d, r))] as [string, Item[]])];
  if (ARMED_ART[d.id]) { if (!d.loadouts!.length) fail(`${d.id} has no preset`); d.loadouts!.forEach((l, i) => sets.push([l.name, presetItems(d, i)])); }
  for (const [name, items] of sets) {
    if (!items) continue;
    if (!validLoadout(d, items)) fail(`${d.id} ${name} is not valid: ${itemsCode(items)}`);
    const bad = items.filter(([id]) => !ownSide(d, STORE_BY_ID.get(id)!));
    if (bad.length) fail(`${d.id} ${name} carries foreign stores: ${itemsCode(bad)}`);
  }
}
if (whyNot(VEHICLES.su35, [], 'aim120')) fail('the armory no longer lets a player hang an AIM-120 on the Su-35S');

console.log(`${defs.size} missile ids, ${AIR_STORES.length} armory stores: ${fails.length ? fails.length + ' failure(s)' : 'all checks passed'}`);
if (fails.length) process.exit(1);
