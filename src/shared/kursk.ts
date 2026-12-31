// Kursk 1943: the eight tanks of ext/ww2tank as an offline battle of their own. They are known to the simulation
// (VEHICLES) but never listed with the modern types, and only a local room may use them (RoomOpts.front).
// Armour is effective thickness and shells are penetration, both in the game's millimetres; rounded for play.
import type { Hitbox, ShellSpec, Slot, VehicleDef } from './vehicles';
import { airFrontAllows, isAirFront, type AirFront } from './airfront';

export type Front = 'kursk' | AirFront;
const shell = (id: string, name: string, type: ShellSpec['type'], vel: number, pen: number, dmg: number, radius = 0): ShellSpec =>
  ({ id, name, type, vel, pen, dmg, radius, drag: .0002, tracer: type === 'HE' ? 0xffa060 : 0xffd9a0 });
const gun = (name: string, vel: number, pen: number, dmg: number, he: number, reload: number, ammo: number): Slot => ({
  kind: 'cannon', name, reload, ammo, spread: .0011,
  shells: [shell('apcbc', 'AP', 'AP', vel, pen, dmg), shell('he', 'HE-FRAG', 'HE', vel * .82, 18, he, 6)],
});
const mg = (): Slot => ({ kind: 'gun', name: 'Coaxial MG', shell: { id: 'mg', name: '7.62mm', type: 'bullet', vel: 820, pen: 8, dmg: 2.5, radius: 0, drag: .0016, tracer: 0xffe0a0 }, rof: 10, ammo: 1500, spread: .005 });
interface Row {
  id: string; name: string; side: 0 | 1; role: string; hp: number; crew: number;
  /** hull length, width, deck height; turret height, width, length */ L: number; W: number; deck: number; tH: number; tW: number; tL: number;
  ring: [number, number, number]; trunnion: [number, number]; barrel: number;
  v: number; rev: number; acc: number; turn: number; trav: number; armor: [number, number, number, number, number]; gun: Slot; weight: number;
}
const row = (r: Row): VehicleDef => {
  const hitboxes: Hitbox[] = [
    { part: 'hull', c: [0, (.35 + r.deck) / 2, 0], s: [r.W, r.deck - .35, r.L] },
    { part: 'turret', c: [r.ring[0], r.deck + r.tH / 2, r.ring[2]], s: [r.tW, r.tH, r.tL] },
  ];
  const [front, side, rear, turretFront, turretSide] = r.armor;
  return { id: r.id, name: r.name, cls: 'tank', nation: r.side ? 'germany' : 'russia', role: r.role, desc: 'Kursk 1943 · offline battle', hp: r.hp, size: r.L, hitboxes,
    smoke: 0, maxSpeed: r.v * 1.2, reverse: r.rev * 1.2, accel: r.acc * 1.2, turn: r.turn, traverse: r.trav, elevate: .3, minElev: -.1, maxElev: .35, crew: r.crew, ammoSafety: .35,
    armor: { front, side, rear, top: 18, turretFront, turretSide }, weapons: [r.gun, mg()], turretPos: r.ring, gunPivot: [0, ...r.trunnion], gunLen: r.barrel,
    shape: { kind: 'ww2tank', L: r.L, W: r.W, H: r.deck, turretZ: r.ring[2], gunLen: r.barrel }, camo: 'grey' } as VehicleDef;
};
const ROWS: Row[] = [
  { id: 'ww2_t34', name: 'T-34/76', side: 0, role: 'Medium tank', hp: 420, crew: 4, L: 6, W: 3, deck: 1.59, tH: .85, tW: 1.7, tL: 2.1, ring: [0, 1.5905, .8], trunnion: [.386, .742], barrel: 2.17, v: 14.5, rev: 3, acc: 3.6, turn: .72, trav: .5, armor: [88, 60, 48, 72, 60], gun: gun('F-34 76mm', 655, 84, 165, 150, 5.2, 77), weight: 5 },
  { id: 'ww2_kv1', name: 'KV-1', side: 0, role: 'Heavy tank', hp: 620, crew: 5, L: 6.7, W: 3.32, deck: 1.83, tH: .95, tW: 1.9, tL: 2.7, ring: [0, 1.8285, .347], trunnion: [.423, 1.035], barrel: 2.03, v: 9.5, rev: 2.5, acc: 2.2, turn: .5, trav: .32, armor: [110, 78, 70, 100, 88], gun: gun('ZIS-5 76mm', 655, 84, 165, 150, 5.8, 90), weight: 1.5 },
  { id: 'ww2_t70', name: 'T-70', side: 0, role: 'Light tank', hp: 230, crew: 2, L: 4.3, W: 2.36, deck: 1.35, tH: .72, tW: 1.2, tL: 1.4, ring: [.274, 1.3525, -.212], trunnion: [.306, .569], barrel: 1.71, v: 13.5, rev: 3, acc: 3.8, turn: .85, trav: .4, armor: [68, 20, 26, 52, 38], gun: gun('20-K 45mm', 760, 66, 95, 60, 3.8, 90), weight: 2 },
  { id: 'ww2_churchill', name: 'Churchill IV', side: 0, role: 'Heavy tank', hp: 640, crew: 5, L: 7.4, W: 3.3, deck: 1.82, tH: .85, tW: 1.95, tL: 2.5, ring: [0, 1.8215, .496], trunnion: [.327, .966], barrel: 2.01, v: 7.2, rev: 2, acc: 1.9, turn: .5, trav: .42, armor: [112, 80, 56, 98, 82], gun: gun('6-pdr 57mm', 850, 104, 130, 70, 4.2, 84), weight: 1 },
  { id: 'ww2_pz3', name: 'Panzer III L', side: 1, role: 'Medium tank', hp: 360, crew: 5, L: 5.6, W: 2.9, deck: 1.67, tH: .85, tW: 1.6, tL: 2.2, ring: [0, 1.6685, .04], trunnion: [.357, .762], barrel: 2.03, v: 11.5, rev: 5, acc: 3.2, turn: .7, trav: .36, armor: [76, 32, 52, 76, 34], gun: gun('KwK 39 50mm', 835, 82, 115, 65, 3.6, 78), weight: 3 },
  { id: 'ww2_pz4', name: 'Panzer IV H', side: 1, role: 'Medium tank', hp: 410, crew: 5, L: 5.9, W: 3.3, deck: 1.75, tH: .85, tW: 1.9, tL: 2.4, ring: [.0665, 1.7505, .25], trunnion: [.315, .78], barrel: 3.05, v: 11, rev: 3.5, acc: 3, turn: .64, trav: .38, armor: [86, 36, 22, 56, 38], gun: gun('KwK 40 75mm', 750, 118, 185, 140, 5, 87), weight: 4 },
  { id: 'ww2_panther', name: 'Panther D', side: 1, role: 'Medium tank', hp: 500, crew: 5, L: 6.95, W: 3.43, deck: 1.87, tH: .95, tW: 1.9, tL: 2.6, ring: [0, 1.8715, .162], trunnion: [.447, .912], barrel: 4.38, v: 13, rev: 3, acc: 2.9, turn: .58, trav: .3, armor: [140, 46, 46, 110, 50], gun: gun('KwK 42 75mm', 925, 158, 195, 140, 6, 79), weight: 1 },
  { id: 'ww2_tiger', name: 'Tiger I E', side: 1, role: 'Heavy tank', hp: 660, crew: 5, L: 6.35, W: 3.58, deck: 1.82, tH: .9, tW: 2.2, tL: 2.7, ring: [0, 1.8235, .3], trunnion: [.385, .7], barrel: 4.29, v: 10, rev: 3.5, acc: 2.3, turn: .5, trav: .24, armor: [106, 82, 82, 118, 82], gun: gun('KwK 36 88mm', 773, 148, 250, 190, 7, 92), weight: 1 },
];
export const KURSK: VehicleDef[] = ROWS.map(row);
const sides = new Map(ROWS.map(r => [r.id, r]));
export const isKursk = (id: string) => sides.has(id);
/** Which army a team is: team 0 plays `home` (0 the Red Army, 1 the Wehrmacht), team 1 the other. */
export interface FrontOpts { front?: Front; frontSide?: 0 | 1 }
export const kurskArmy = (o: FrontOpts, team: number) => (o.frontSide === 1 ? 1 - team : team);
export const kurskSide = (o: FrontOpts, team: number) => KURSK.filter(v => sides.get(v.id)!.side === kurskArmy(o, team));
/** May this vehicle fight for this team in this room? */
export const frontAllows = (o: FrontOpts, id: string, team: number) => isAirFront(o.front) ? airFrontAllows(o, id, team) : o.front ? sides.get(id)?.side === kurskArmy(o, team) : !sides.has(id);
export function kurskPick(o: FrontOpts, team: number, r: number): string {
  const list = ROWS.filter(x => x.side === kurskArmy(o, team)); let left = r * list.reduce((a, x) => a + x.weight, 0);
  for (const x of list) if ((left -= x.weight) <= 0) return x.id;
  return list[0]!.id;
}
