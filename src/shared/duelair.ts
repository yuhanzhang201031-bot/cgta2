// Offline air battle: the aircraft that used to borrow the F-16C slot now have their own handling, hit points and
// weapons. They are known to the simulation (VEHICLES, VID_LIST) but never listed with the network roster, and only a
// local (in-page) air match may use them. All numbers are game numbers, tuned for play.
import type { Hitbox, ShellSpec, Slot, VehicleDef } from './vehicles';
import { missile, type MissileSpec } from './missiles';

/** Which set of aircraft a local air battle is fought with. */
export type Theatre = 'modern' | 'britain' | 'pacific';
export type DuelRole = 'fighter' | 'attacker' | 'bomber';
export interface DuelInfo {
  theatre: Theatre; side: 0 | 1; role: DuelRole; weight: number; prop: boolean;
  /** AI habit on the way in: 'energy' fighters come in with a height advantage */
  style: 'turn' | 'energy';
  /** AI bombing height above the target, m */
  raidAlt: number;
}

// ---------------------------------------------------------------- guns
type Gun = Extract<Slot, { kind: 'gun' }>;
type V3 = [number, number, number];
const sh = (id: string, name: string, type: ShellSpec['type'], vel: number, dmg: number, radius: number, tracer: number, drag = .0016): ShellSpec =>
  ({ id, name, type, vel, pen: dmg, dmg, radius, drag, tracer });
/** One game round stands for a short burst of a battery's many small rounds, so rate x damage is what matters. */
const S = {
  r303: sh('ww_303', '7.7mm', 'bullet', 760, 2.1, 0, 0xffc890), mg17: sh('ww_mg17', '7.92mm', 'bullet', 770, 2.1, 0, 0xd8f0b0),
  mgff: sh('ww_mgff', '20mm', 'HEI', 620, 9.5, 1.2, 0xffe080, .0022), cal50: sh('ww_50', '12.7mm', 'bullet', 880, 3.9, 0, 0xffa060, .0011),
  t97: sh('ww_t97', '7.7mm', 'bullet', 745, 2.1, 0, 0xffc890), t99: sh('ww_t99', '20mm', 'HEI', 700, 9.5, 1.2, 0xffe080, .002),
  m61: sh('ww_tail20', '20mm', 'HEI', 1030, 8, 1.5, 0xffd27a, .0012),
  gsh23: sh('23mmL', '23mm HEI', 'HEI', 930, 10, 1.8, 0xffb060, .0012), gau22: sh('25mm', '25mm PGU', 'HEI', 1040, 11, 2, 0xffd27a, .0012),
};
const pair = (x: number, y: number, z: number): V3[] => [[x, y, z], [-x, y, z]];
/** Fixed guns: they fire along the nose from their own muzzles and converge ahead of the aircraft. */
const gun = (name: string, shell: ShellSpec, rof: number, ammo: number, spread: number, muzzles: V3[]): Gun =>
  ({ kind: 'gun', name, shell, rof, ammo, spread, muzzles });
/** A gunner's mount: fires by itself inside its arc. `yaw` 0 looks ahead, PI astern. */
const turret = (name: string, shell: ShellSpec, rof: number, ammo: number, at: V3, yaw: number, arc: number, lo: number, hi: number, range = 420): Gun =>
  ({ kind: 'gun', name, shell, rof, ammo, spread: .011, auto: 'aa', range, mounts: [at], turret: { yaw, arc, lo, hi } });
const AFT = Math.PI, SIDE = Math.PI / 2;

// ---------------------------------------------------------------- bombs and rockets
const bomb = (id: string, name: string, dmg: number, radius: number, len: number, dia: number): MissileSpec =>
  missile('ironBomb', id, name, { dumb: true, dmg, radius, pen: dmg * .4, env: [len, dia, dia * 1.5], size: len / 2.2, nation: 'neutral' });
const rocket = (id: string, name: string): MissileSpec =>
  // unguided, but a direct hit (or a near burst) counts against aircraft too, so they are of use in an air battle
  missile('rocketPod', id, name, { dumb: true, rounds: 1, targets: 'any', speed: 420, dmg: 95, radius: 11, pen: 90, range: 2500, life: 5, motor: 1.1, env: [1.8, .13, .4], size: .55, nation: 'neutral' });
export const DUEL_STORES = {
  gp250: bomb('gp250', '250 lb GP', 260, 15, 1.4, .26), gp500: bomb('gp500', '500 lb GP', 430, 20, 1.8, .36), gp1000: bomb('gp1000', '1000 lb GP', 720, 27, 2.1, .48),
  sc50: bomb('sc50', 'SC 50', 130, 10, 1.1, .2), sc250: bomb('sc250', 'SC 250', 300, 17, 1.64, .37), sc500: bomb('sc500', 'SC 500', 470, 21, 2, .47),
  t99b: bomb('t99b', 'Type 99 60 kg', 140, 10, 1.1, .24), t25b: bomb('t25b', 'Type 99 250 kg', 300, 17, 1.7, .3), t50b: bomb('t50b', 'Type 2 500 kg', 470, 21, 2, .36), t80b: bomb('t80b', 'Type 99 800 kg', 660, 25, 2.4, .41),
  hvar: rocket('hvar', 'HVAR 5 in rocket'),
  m117: bomb('m117', 'M117 750 lb', 460, 20, 2.1, .41), mk84x: bomb('mk84x', 'Mk 84 2000 lb', 980, 34, 3.3, .46),
  pl8: missile('srAAM', 'pl8', 'PL-8', { cmResist: .55, turn: .9, range: 3600, nation: 'china' }),
  pl12: missile('mrAAM', 'pl12', 'PL-12', { range: 8200, speed: 750, turn: .5, cmResist: .5, nation: 'china' }),
  r73t: missile('srAAM', 'r73', 'R-73', { cmResist: .55, turn: .9, range: 3800, nation: 'russia' }),
  derby: missile('mrAAM', 'derby', 'Derby', { range: 7200, speed: 720, turn: .56, cmResist: .5, nation: 'israel' }),
  aim9x: missile('srAAM', 'aim9x', 'AIM-9X', { cmResist: .72, turn: .95, range: 3800, nation: 'usa' }),
  aim120: missile('mrAAM', 'aim120', 'AIM-120D', { range: 8500, speed: 760, turn: .5, cmResist: .5, nation: 'usa' }),
  ls6: missile('glideBomb', 'ls6', 'LS-6 glide bomb', { dmg: 500, radius: 24, nation: 'china' }),
  gbu12: missile('glideBomb', 'gbu12', 'GBU-12 Paveway II', { dmg: 420, radius: 20, nation: 'usa' }),
  gbu31: missile('glideBomb', 'gbu31', 'GBU-31 JDAM', { dmg: 640, radius: 28, nation: 'usa' }),
};
const D = DUEL_STORES;
/** Bombs keep falling one after another while the trigger is held (`train`: seconds between them). */
const drop = (m: MissileSpec, n: number, train = .22): Slot => ({ kind: 'bomb', name: m.name, missile: m, count: n, stores: n, train });
const rockets = (n: number): Slot => ({ kind: 'missile', name: D.hvar.name, missile: D.hvar, count: n, salvo: 2, stores: n });
const aam = (m: MissileSpec, n: number): Slot => ({ kind: 'missile', name: m.name, missile: m, count: n, stores: n });

// ---------------------------------------------------------------- airframes
interface Row {
  id: string; name: string; nation: string; theatre: Theatre; side: 0 | 1; role: DuelRole; weight: number; style?: 'turn' | 'energy'; raidAlt?: number;
  desc: string;
  /** length, span, nose ahead of the origin, fuselage width and height, wing station (z) and mean chord */
  L: number; span: number; noseZ: number; fw: number; fh: number; wz: number; chord: number; wy?: number; gearH: number;
  hp: number; v: number; acc: number; stall: number; pitch: number; roll: number; yaw: number; g: number; ind: number;
  burn?: number;
  /** jets: listed top Mach, thrust-to-weight, dry share, wave drag; `like`: airframe data the flight model reads */
  jet?: { mach?: number; tw?: number; dry?: number; wave?: number; radar?: number; flares?: number; stealth?: number; like?: string };
  guns: Gun[]; fits: { name: string; w: Slot[] }[];
}
const CLEAN = 'Clean', BOMBS = 'Bombs', ROCKETS = 'Rockets';
const ROWS: Row[] = [
  // ------------------------------------------------------------------ Battle of Britain
  { id: 'spitfire', name: 'Spitfire Mk Ia', nation: 'uk', theatre: 'britain', side: 0, role: 'fighter', weight: 5, style: 'turn', desc: 'Tight turns and light controls. Eight rifle-calibre guns: get close and hold the burst.',
    L: 9.12, span: 11.23, noseZ: 3.05, fw: .95, fh: 1.5, wz: -.1, chord: 2.1, gearH: 1.87, hp: 100, v: 150, acc: 5.5, stall: 34, pitch: .82, roll: 2.2, yaw: .3, g: 8, ind: .16,
    guns: [gun('8x Browning .303', S.r303, 56, 1000, .0055, [...pair(2.3, -.35, .9), ...pair(3.1, -.25, .8), ...pair(3.9, -.15, .6)])], fits: [{ name: CLEAN, w: [] }] },
  { id: 'hurricane', name: 'Hurricane Mk I', nation: 'uk', theatre: 'britain', side: 0, role: 'fighter', weight: 5, style: 'turn', desc: 'Slower than the Spitfire but tougher, with a steadier and tighter gun pattern.',
    L: 9.83, span: 12.19, noseZ: 3.44, fw: 1.05, fh: 1.7, wz: -.1, chord: 2.2, gearH: 1.89, hp: 122, v: 142, acc: 4.9, stall: 32, pitch: .78, roll: 1.8, yaw: .3, g: 8, ind: .17,
    guns: [gun('8x Browning .303', S.r303, 56, 1000, .0042, [...pair(2.2, -.4, .9), ...pair(2.5, -.4, .9)])], fits: [{ name: CLEAN, w: [] }] },
  { id: 'defiant', name: 'Defiant Mk I', nation: 'uk', theatre: 'britain', side: 0, role: 'fighter', weight: 1.2, style: 'turn', desc: 'All guns sit in the turret behind the pilot. The gunner fires by himself all round; the pilot can lock the guns forward.',
    L: 10.77, span: 11.99, noseZ: 3.52, fw: 1.1, fh: 1.8, wz: -.1, chord: 2.2, gearH: 2.01, hp: 116, v: 134, acc: 4.3, stall: 34, pitch: .62, roll: 1.5, yaw: .28, g: 7, ind: .2,
    guns: [gun('Turret guns, forward', S.r303, 30, 700, .007, pair(.25, 1.15, -.2)), turret('Gun turret 4x .303', S.r303, 18, 1200, [0, 1.1, -1.4], AFT, Math.PI, -.12, 1.3, 430)], fits: [{ name: CLEAN, w: [] }] },
  { id: 'blenheim', name: 'Blenheim Mk IF', nation: 'uk', theatre: 'britain', side: 0, role: 'attacker', weight: 1.4, style: 'energy', raidAlt: 1500, desc: 'Twin-engined fighter-bomber: a gun pack under the belly, a turret on the back and four bombs.',
    L: 12.15, span: 17.17, noseZ: 4.63, fw: 1.3, fh: 1.7, wz: .2, chord: 2.6, gearH: 2.09, hp: 160, v: 126, acc: 3.8, stall: 35, pitch: .48, roll: 1.05, yaw: .25, g: 5.5, ind: .22,
    guns: [gun('5x Browning .303', S.r303, 36, 900, .005, [...pair(.3, -.85, 1.6), [-2.6, -.2, 1]]), turret('Dorsal turret .303', S.r303, 16, 900, [0, 1.05, -1.5], AFT, 2.4, -.15, 1.2)], fits: [{ name: BOMBS, w: [drop(D.gp250, 4)] }, { name: CLEAN, w: [] }] },
  { id: 'bf109', name: 'Bf 109 E-4', nation: 'germany', theatre: 'britain', side: 1, role: 'fighter', weight: 5, style: 'energy', desc: 'Climbs and dives well. Two 20 mm cannon hit hard but carry little ammunition.',
    L: 8.65, span: 9.87, noseZ: 2.98, fw: .9, fh: 1.45, wz: -.1, chord: 1.9, gearH: 1.98, hp: 96, v: 152, acc: 6, stall: 36, pitch: .74, roll: 2, yaw: .28, g: 8, ind: .19,
    guns: [gun('2x MG 17', S.mg17, 26, 800, .0035, pair(.17, .5, 1.9)), gun('2x MG FF 20 mm', S.mgff, 14, 120, .005, pair(2.2, -.25, .9))], fits: [{ name: CLEAN, w: [] }, { name: BOMBS, w: [drop(D.sc250, 1)] }] },
  { id: 'bf110', name: 'Bf 110 C', nation: 'germany', theatre: 'britain', side: 1, role: 'fighter', weight: 1.8, style: 'energy', raidAlt: 1700, desc: 'Heavy twin-engined fighter: a massed nose battery and a rear gunner, but wide in the turn.',
    L: 12.3, span: 16.25, noseZ: 4.65, fw: 1.1, fh: 1.6, wz: .1, chord: 2.4, gearH: 2.41, hp: 150, v: 146, acc: 4.6, stall: 37, pitch: .52, roll: 1.25, yaw: .26, g: 6.5, ind: .23,
    guns: [gun('4x MG 17', S.mg17, 44, 1400, .0035, [...pair(.2, .35, 4), ...pair(.35, .15, 4)]), gun('2x MG FF 20 mm', S.mgff, 15, 240, .004, pair(.2, -.45, 3.6)), turret('Rear gunner MG 15', S.mg17, 13, 750, [0, .95, -1.6], AFT, 1.1, -.2, 1.1)], fits: [{ name: CLEAN, w: [] }, { name: BOMBS, w: [drop(D.sc250, 2)] }] },
  { id: 'ju87', name: 'Ju 87 B Stuka', nation: 'germany', theatre: 'britain', side: 1, role: 'attacker', weight: 1.4, raidAlt: 1600, desc: 'Dive bomber. Slow and steady, one heavy bomb and four light ones, with a gunner behind.',
    L: 11.11, span: 13.8, noseZ: 3.85, fw: 1.1, fh: 1.9, wz: 0, chord: 2.5, gearH: 2.21, hp: 112, v: 112, acc: 3.5, stall: 32, pitch: .52, roll: 1.15, yaw: .26, g: 6.5, ind: .24,
    guns: [gun('2x MG 17', S.mg17, 22, 900, .005, pair(2.3, -.35, .9)), turret('Rear gunner MG 15', S.mg17, 13, 750, [0, .95, -1.9], AFT, 1.1, -.15, 1.1)], fits: [{ name: BOMBS, w: [drop(D.sc250, 1), drop(D.sc50, 4)] }, { name: CLEAN, w: [] }] },
  { id: 'he111', name: 'He 111 H', nation: 'germany', theatre: 'britain', side: 1, role: 'bomber', weight: 2, raidAlt: 1900, desc: 'Level bomber with eight 250 kg bombs and gunners at the nose, back, belly and sides. It needs an escort.',
    L: 16.94, span: 22.6, noseZ: 6.59, fw: 1.8, fh: 2, wz: .6, chord: 3.8, gearH: 3.11, hp: 255, v: 118, acc: 3, stall: 36, pitch: .3, roll: .75, yaw: .2, g: 3.5, ind: .26,
    guns: [gun('Nose MG 15', S.mg17, 13, 750, .006, [[.3, .2, 6.2]]), turret('Dorsal gunner MG 15', S.mg17, 13, 1000, [0, 1.35, -1.6], AFT, 1.9, -.1, 1.2), turret('Ventral gunner MG 15', S.mg17, 13, 1000, [0, -1.15, -2], AFT, 1, -1.1, .15), turret('Beam gunners MG 15', S.mg17, 11, 1000, [0, .4, -2.6], SIDE, .8, -.5, .7), turret('Beam gunners MG 15', S.mg17, 11, 1000, [0, .4, -2.6], -SIDE, .8, -.5, .7)], fits: [{ name: BOMBS, w: [drop(D.sc250, 8)] }, { name: 'Heavy bombs', w: [drop(D.sc500, 4, .3)] }] },
  // ------------------------------------------------------------------ Pacific
  { id: 'p51d', name: 'P-51D Mustang', nation: 'usa', theatre: 'pacific', side: 0, role: 'fighter', weight: 4, style: 'energy', desc: 'The fastest of the propeller fighters. Keep the speed up and do not follow a Zero round the circle.',
    L: 9.83, span: 11.28, noseZ: 4.91, fw: 1, fh: 1.7, wz: .5, chord: 2.1, gearH: 2.02, hp: 122, v: 172, acc: 6.3, stall: 38, pitch: .7, roll: 2.3, yaw: .28, g: 8, ind: .19,
    guns: [gun('6x M2 .50', S.cal50, 40, 900, .0042, [...pair(2, -.3, 1.6), ...pair(2.3, -.28, 1.6), ...pair(2.6, -.26, 1.5)])], fits: [{ name: CLEAN, w: [] }, { name: ROCKETS, w: [rockets(6)] }, { name: BOMBS, w: [drop(D.gp500, 2)] }] },
  { id: 'f4u1d', name: 'F4U-1D Corsair', nation: 'usa', theatre: 'pacific', side: 0, role: 'fighter', weight: 3.5, style: 'energy', desc: 'Fast, strong and rolls quickly. Carries rockets or two heavy bombs.',
    L: 10.16, span: 12.49, noseZ: 5.08, fw: 1.25, fh: 1.8, wz: .5, chord: 2.4, gearH: 2.36, hp: 146, v: 168, acc: 6.2, stall: 38, pitch: .68, roll: 2.5, yaw: .28, g: 7.5, ind: .2,
    guns: [gun('6x M2 .50', S.cal50, 40, 960, .0045, [...pair(2.5, -.5, 1.4), ...pair(2.8, -.45, 1.4), ...pair(3.1, -.4, 1.3)])], fits: [{ name: CLEAN, w: [] }, { name: ROCKETS, w: [rockets(8)] }, { name: BOMBS, w: [drop(D.gp1000, 2)] }] },
  { id: 'f6f5', name: 'F6F-5 Hellcat', nation: 'usa', theatre: 'pacific', side: 0, role: 'fighter', weight: 4, style: 'energy', desc: 'Rugged and easy to fly, with the same six guns as the Corsair.',
    L: 10.24, span: 13.06, noseZ: 5.12, fw: 1.3, fh: 1.9, wz: .5, chord: 2.6, gearH: 2.24, hp: 158, v: 160, acc: 5.8, stall: 37, pitch: .72, roll: 1.9, yaw: .3, g: 7.5, ind: .18,
    guns: [gun('6x M2 .50', S.cal50, 40, 960, .0044, [...pair(2.4, -.35, 1.5), ...pair(2.7, -.32, 1.5), ...pair(3, -.3, 1.4)])], fits: [{ name: CLEAN, w: [] }, { name: ROCKETS, w: [rockets(6)] }, { name: BOMBS, w: [drop(D.gp1000, 2)] }] },
  { id: 'tbm3', name: 'TBM-3 Avenger', nation: 'usa', theatre: 'pacific', side: 0, role: 'attacker', weight: 2, raidAlt: 1500, desc: 'Big carrier bomber with four bombs, a powered turret and a belly gun.',
    L: 12.48, span: 16.51, noseZ: 6.24, fw: 1.5, fh: 2.4, wz: .7, chord: 2.8, gearH: 2.48, hp: 180, v: 124, acc: 3.7, stall: 34, pitch: .46, roll: 1, yaw: .24, g: 5, ind: .24,
    guns: [gun('2x M2 .50', S.cal50, 15, 500, .005, pair(2.6, -.2, 1.4)), turret('Turret M2 .50', S.cal50, 7, 400, [0, 1.35, -1.2], AFT, 2.5, -.1, 1.3, 480), turret('Ventral gunner .30', S.r303, 12, 500, [0, -.8, -2.6], AFT, .7, -1, .1)], fits: [{ name: BOMBS, w: [drop(D.gp500, 4)] }, { name: ROCKETS, w: [rockets(8)] }] },
  { id: 'a6m5', name: 'A6M5 Zero', nation: 'japan', theatre: 'pacific', side: 1, role: 'fighter', weight: 7, style: 'turn', burn: 1.8, desc: 'Turns inside everything and hits hard, but light, unprotected and quick to burn.',
    L: 9.12, span: 11, noseZ: 4.56, fw: 1, fh: 1.5, wz: .5, chord: 2.1, gearH: 1.8, hp: 70, v: 147, acc: 5.4, stall: 31, pitch: .86, roll: 1.7, yaw: .32, g: 7.5, ind: .145,
    guns: [gun('2x Type 97 7.7 mm', S.t97, 22, 800, .0035, pair(.18, .5, 3.2)), gun('2x Type 99 20 mm', S.t99, 14, 240, .005, pair(2.2, -.25, 1.6))], fits: [{ name: CLEAN, w: [] }, { name: BOMBS, w: [drop(D.t99b, 2)] }] },
  { id: 'd4y2', name: 'D4Y2 Suisei', nation: 'japan', theatre: 'pacific', side: 1, role: 'attacker', weight: 1.8, raidAlt: 1700, burn: 1.5, desc: 'Fast dive bomber that can outrun many fighters once the bombs are gone.',
    L: 10.22, span: 11.5, noseZ: 5.11, fw: 1, fh: 1.6, wz: .5, chord: 2.2, gearH: 2.01, hp: 108, v: 154, acc: 5, stall: 35, pitch: .62, roll: 1.5, yaw: .28, g: 6.5, ind: .21,
    guns: [gun('2x Type 97 7.7 mm', S.t97, 22, 800, .0035, pair(.18, .45, 3.4)), turret('Rear gunner 7.7 mm', S.t97, 12, 600, [0, .85, -1.6], AFT, 1, -.15, 1)], fits: [{ name: BOMBS, w: [drop(D.t50b, 1), drop(D.t99b, 2)] }, { name: CLEAN, w: [] }] },
  { id: 'b6n2', name: 'B6N2 Tenzan', nation: 'japan', theatre: 'pacific', side: 1, role: 'attacker', weight: 1.6, raidAlt: 1500, burn: 1.4, desc: 'Carrier attack bomber with one 800 kg bomb and guns facing aft.',
    L: 10.86, span: 14.89, noseZ: 5.43, fw: 1.2, fh: 1.9, wz: .5, chord: 2.6, gearH: 2.21, hp: 122, v: 130, acc: 3.9, stall: 34, pitch: .46, roll: 1, yaw: .24, g: 5, ind: .24,
    guns: [gun('Wing gun 7.7 mm', S.t97, 12, 500, .005, [[2.4, -.2, 1.5]]), turret('Rear gunner 7.7 mm', S.t97, 13, 700, [0, .95, -2], AFT, 1, -.15, 1), turret('Ventral gunner 7.7 mm', S.t97, 11, 500, [0, -.7, -2.8], AFT, .7, -.9, .1)], fits: [{ name: BOMBS, w: [drop(D.t80b, 1)] }, { name: 'Light bombs', w: [drop(D.t99b, 6)] }] },
  { id: 'g4m2', name: 'G4M2 Betty', nation: 'japan', theatre: 'pacific', side: 1, role: 'bomber', weight: 2, raidAlt: 1900, burn: 2, desc: 'Long-range bomber with 20 mm guns at the tail and on the back. Its unprotected tanks burn easily.',
    L: 19.97, span: 24.88, noseZ: 9.98, fw: 1.9, fh: 2.2, wz: 2, chord: 3.6, gearH: 3.45, hp: 205, v: 126, acc: 3.2, stall: 36, pitch: .3, roll: .8, yaw: .2, g: 3.5, ind: .26,
    guns: [gun('Nose gun 7.7 mm', S.t97, 12, 700, .006, [[0, .1, 9.6]]), turret('Dorsal turret 20 mm', S.t99, 5, 300, [0, 1.4, 1.2], AFT, 2.6, -.05, 1.3, 480), turret('Tail gun 20 mm', S.t99, 5, 400, [0, .3, -9.4], AFT, .75, -.6, .7, 480), turret('Beam gunners 7.7 mm', S.t97, 11, 800, [0, .4, -2.6], SIDE, .8, -.5, .7), turret('Beam gunners 7.7 mm', S.t97, 11, 800, [0, .4, -2.6], -SIDE, .8, -.5, .7)], fits: [{ name: BOMBS, w: [drop(D.t25b, 4)] }, { name: 'Light bombs', w: [drop(D.t99b, 12, .15)] }] },
  // ------------------------------------------------------------------ modern jets on their own numbers
  { id: 'j10a', name: 'J-10A', nation: 'china', theatre: 'modern', side: 0, role: 'fighter', weight: 1, desc: 'The first J-10: a little less thrust and a shorter radar reach than the J-10C, just as quick to turn.',
    L: 16.78, span: 9.75, noseZ: 8.39, fw: 1.7, fh: 2.2, wz: -1.6, chord: 5, gearH: 2.95, hp: 212, v: 248, acc: 24, stall: 51, pitch: .65, roll: 3.8, yaw: .32, g: 9, ind: 1,
    jet: { mach: 1.58, tw: .98, wave: 1, radar: 7200, flares: 28, like: 'j10c' },
    guns: [gun('GSh-23 23mm', S.gsh23, 55, 200, .0055, [[-.4, -1.15, 4.2]])], fits: [{ name: 'Air superiority', w: [aam(D.pl8, 2), aam(D.pl12, 4)] }, { name: 'Strike', w: [aam(D.pl8, 2), aam(D.pl12, 2), drop(D.ls6, 2)] }] },
  { id: 'tejas', name: 'HAL Tejas', nation: 'india', theatre: 'modern', side: 0, role: 'fighter', weight: 1, desc: 'Small tailless delta. Hard to see and nimble, with a light missile load.',
    L: 13.2, span: 8.2, noseZ: 6.6, fw: 1.5, fh: 2, wz: -1.4, chord: 5, gearH: 2.6, hp: 182, v: 240, acc: 23, stall: 49, pitch: .63, roll: 4, yaw: .32, g: 8, ind: 1.1,
    jet: { mach: 1.45, tw: .96, wave: .95, radar: 7000, flares: 26, like: 'gripen' },
    guns: [gun('GSh-23 23mm', S.gsh23, 55, 220, .0055, [[-.4, -.95, 3]])], fits: [{ name: 'Air superiority', w: [aam(D.r73t, 2), aam(D.derby, 4)] }, { name: 'Strike', w: [aam(D.r73t, 2), aam(D.derby, 2), drop(D.gbu12, 2)] }] },
  { id: 'f35c', name: 'F-35C Lightning II', nation: 'usa', theatre: 'modern', side: 0, role: 'fighter', weight: 1, desc: 'Carrier F-35 with a bigger wing: slower to land and to stall than the F-35A, but it pulls fewer g.',
    L: 15.7, span: 13.1, noseZ: 7.85, fw: 2.4, fh: 2.2, wz: -1.6, chord: 4.6, gearH: 2.75, hp: 246, v: 240, acc: 22, stall: 45, pitch: .54, roll: 3, yaw: .31, g: 7.5, ind: .92,
    jet: { mach: 1.4, tw: 1, wave: 1.1, radar: 9500, flares: 30, stealth: .4, like: 'f35a' },
    guns: [gun('GAU-22/A gun pod', S.gau22, 50, 220, .0045, [[0, -1.3, 1.5]])], fits: [{ name: 'Air superiority', w: [aam(D.aim9x, 2), aam(D.aim120, 4)] }, { name: 'Strike', w: [aam(D.aim9x, 2), aam(D.aim120, 2), drop(D.gbu31, 2)] }] },
  { id: 'b52h', name: 'B-52H Stratofortress', nation: 'usa', theatre: 'modern', side: 0, role: 'bomber', weight: 1, raidAlt: 3900, desc: 'Eight engines and a huge bomb load. It turns like a ship: fly high, line up early and trust the tail gun.',
    L: 48.5, span: 56.4, noseZ: 24.25, fw: 3.4, fh: 4, wz: 1, chord: 7.5, wy: 1, gearH: 6.95, hp: 950, v: 212, acc: 4.6, stall: 56, pitch: .16, roll: .42, yaw: .1, g: 2.2, ind: 1.1,
    jet: { wave: 5, flares: 60 },
    guns: [turret('Tail gun 20 mm', S.m61, 20, 1200, [0, .6, -23.6], AFT, .75, -.7, .7, 1300)], fits: [{ name: BOMBS, w: [drop(D.m117, 24, .12)] }, { name: 'Heavy bombs', w: [drop(D.mk84x, 12, .2)] }] },
  { id: 'xb70', name: 'XB-70 Valkyrie', nation: 'usa', theatre: 'modern', side: 0, role: 'bomber', weight: .7, raidAlt: 4300, desc: 'No guns at all. Speed is the defence: cross the target at more than twice the speed of sound and keep going.',
    L: 56.4, span: 32, noseZ: 28.2, fw: 3, fh: 3.6, wz: -10, chord: 17, wy: -.6, gearH: 6, hp: 640, v: 280, acc: 14, stall: 66, pitch: .24, roll: .85, yaw: .12, g: 3, ind: 1.6,
    jet: { mach: 2.25, tw: .5, dry: .5, wave: .6, flares: 50 },
    guns: [], fits: [{ name: 'Heavy bombs', w: [drop(D.mk84x, 10, .16)] }, { name: BOMBS, w: [drop(D.m117, 16, .12)] }] },
];
const boxes = (r: Row): Hitbox[] => {
  const mid = r.noseZ - r.L / 2;
  return [
    { part: 'fuselage', c: [0, .1, mid], s: [r.fw, r.fh, r.L] },
    { part: 'wing', c: [0, r.wy ?? -.2, r.wz], s: [r.span, r.jet ? .6 : .45, r.chord] },
    { part: 'tail', c: [0, r.fh * .45, r.noseZ - r.L * .92], s: [r.span * .34, r.fh * 1.1, r.L * .14] },
  ];
};
const def = (r: Row): VehicleDef => {
  const j = r.jet, prop = !j;
  const loadouts = r.fits.map(f => ({ name: f.name, weapons: [...r.guns, ...f.w] }));
  return { id: r.id, name: r.name, cls: 'jet', nation: r.nation, role: prop ? `Propeller ${r.role}` : r.role === 'bomber' ? 'Heavy bomber' : 'Light multirole', desc: r.desc,
    hp: r.hp, size: r.L, hitboxes: boxes(r), reverse: 0, turn: 0, maxSpeed: r.v, abSpeed: Math.round(r.v * (prop || !j?.mach ? 1.06 : 1.3)), accel: r.acc,
    mach: j?.mach, tw: j?.tw, dry: j?.dry, stall: r.stall, pitchRate: r.pitch, rollRate: r.roll, yawRate: r.yaw, gmax: r.g, induced: r.ind,
    // a steep drag wall below Mach 1 keeps every propeller aircraft subsonic, even in a full-power dive
    wave: j?.wave ?? 7, gearH: r.gearH, radar: j?.radar, flares: j?.flares ?? 0, stealth: j?.stealth, flightData: j?.like, fragile: { module: prop ? .4 : 1, burn: r.burn ?? 1 },
    weapons: loadouts[0]!.weapons, loadouts, shape: { kind: r.id }, camo: 'grey' };
};
export const DUEL_AIR: VehicleDef[] = ROWS.map(def);
const info = new Map<string, DuelInfo>(ROWS.map(r => [r.id, { theatre: r.theatre, side: r.side, role: r.role, weight: r.weight, prop: !r.jet, style: r.style ?? 'energy', raidAlt: r.raidAlt ?? 1700 }]));
export const isDuelAir = (id: string) => info.has(id);
export const duelInfo = (id: string): DuelInfo | undefined => info.get(id);
export const isProp = (id: string) => !!info.get(id)?.prop;
export const duelSide = (t: Theatre, side: 0 | 1, roles?: DuelRole[]): VehicleDef[] =>
  DUEL_AIR.filter(v => { const i = info.get(v.id)!; return i.theatre === t && (t === 'modern' || i.side === side) && (!roles || roles.includes(i.role)); });
/** A weighted pick for AI pilots; r is 0..1. */
export function duelPick(t: Theatre, side: 0 | 1, r: number, roles?: DuelRole[]): string {
  const list = duelSide(t, side, roles); let left = r * list.reduce((a, v) => a + info.get(v.id)!.weight, 0);
  for (const v of list) if ((left -= info.get(v.id)!.weight) <= 0) return v.id;
  return list[0]!.id;
}
/** Index of the first loadout with bombs, or -1. */
export const bombLoadout = (d: VehicleDef) => (d.loadouts ?? []).findIndex(l => l.weapons.some(w => w.kind === 'bomb'));
/** Trigger bits of every gun the pilot fires (all fixed guns together; gunners fire by themselves). */
export const gunBits = (weapons: readonly Slot[]) => weapons.reduce((a, w, i) => (w.kind === 'gun' && !w.auto ? a | (1 << i) : a), 0);

/** Distance at which wing guns cross the line of the nose, m. */
export const CONVERGE = 280;
/** Muzzle (body axes) and direction of the n-th round of a fixed gun. */
export function muzzleOf(slot: Gun, n: number, size: number): { o: V3; d: V3 } {
  const m = slot.muzzles?.length ? slot.muzzles[n % slot.muzzles.length]! : null;
  if (!m) return { o: [0, .4, size * .45], d: [0, 0, 1] };
  const l = Math.hypot(m[0], m[1], CONVERGE);
  return { o: m, d: [-m[0] / l, -m[1] / l, CONVERGE / l] };
}
