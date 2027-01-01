// The gun of every offline airframe that flies the F-16C slot. They all used to fire the F-16C's M61A2; each now has the
// gun it was really built with, or none (an empty gun slot, so slot 0 is the gun on every aircraft). A battery of several
// guns is one slot. One game round stands for more than one real round on the fast guns (the M61 fires 60 a second here,
// 100 in life), so rates of fire are about 0.6 of the real ones and damage follows the calibre. Game numbers throughout.
import type { ShellSpec, Slot } from './vehicles';

const sh = (id: string, name: string, type: ShellSpec['type'], vel: number, dmg: number, radius: number, tracer: number, drag = 0.0014): ShellSpec =>
  ({ id, name, type, vel, pen: Math.round(dmg * 1.3), dmg, radius, drag, tracer });
const US = 0xffd27a, RU = 0xffb060, EU = 0xffc36a;
const S = {
  mg: sh('lk_mg', '7.62mm', 'bullet', 840, 2, 0, US), cal50: sh('lk_50', '12.7mm', 'bullet', 880, 3.9, 0, 0xffa060),
  m20: sh('lk_m20', '20mm HEI', 'HEI', 1010, 9, 1.5, US), h20: sh('lk_h20', '20mm HEI', 'HEI', 850, 9, 1.4, EU), g25: sh('lk_g25', '25mm HEI', 'HEI', 1040, 11, 2, US),
  g27: sh('lk_g27', '27mm HE', 'HEI', 1020, 13, 2, EU), a30: sh('lk_a30', '30mm HE', 'HEI', 800, 15, 2.5, EU), k30: sh('lk_k30', '30mm API', 'HEI', 1000, 17, 2, US), mk108: sh('lk_mk108', '30mm HE', 'HEI', 540, 19, 2.6, EU, 0.0022),
  r23: sh('lk_r23', '23mm HEI', 'HEI', 690, 10, 1.8, RU, 0.0018), l23: sh('lk_l23', '23mm HEI', 'HEI', 930, 10, 1.8, RU), n30: sh('lk_n30', '30mm HE', 'HEI', 780, 17, 2.5, RU), s30: sh('lk_s30', '30mm OFZ', 'HEI', 880, 16, 2.5, RU),
  n37: sh('lk_n37', '37mm / 23mm HE', 'HEI', 690, 15, 2.4, RU, 0.0018), m37: sh('lk_m37', '37mm HE', 'HEI', 610, 12, 2.4, US, 0.0018),
};
type Gun = [name: string, shell: ShellSpec, rof: number, ammo: number, spread?: number];
const M61 = (n: number, name = 'M61A1 20mm'): Gun => [name, S.m20, 60, n];
const GUNS: [Gun, string][] = [
  // Soviet and Russian
  [['GSh-30-1 30mm', S.s30, 25, 150], 'su27 su27ub su30sm su33 mig29 mig144 su47 j11b j15 j35'],
  [['GSh-30-2 30mm', S.s30, 32, 250], 'su25'], [['GSh-6-30 30mm', S.s30, 50, 260, 0.007], 'mig27'], [['GSh-6-23 23mm', S.l23, 80, 400, 0.006], 'su24'],
  [['GSh-23L 23mm', S.l23, 34, 200], 'mig21 mig23 mig23ml'], [['UPK-23-250 23mm pod', S.l23, 34, 250, 0.006], 'yak38 su15 su15tm'],
  [['2x NR-30 30mm', S.n30, 18, 160, 0.005], 'su17 su17m4 su7 su7b'], [['3x NR-30 30mm', S.n30, 27, 200, 0.005], 'mig19 mig19s'],
  [['N-37 + 2x NR-23', S.n37, 20, 200, 0.006], 'mig15 mig15bis mig17 mig17f la168 la176 i350'], [['N-37 + 2x NS-23', S.n37, 15, 200, 0.006], 'mig9'],
  [['12.7mm UBK-E', S.cal50, 10, 150], 'mig15uti'], [['2x NS-23 23mm', S.r23, 11, 120, 0.006], 'yak15 yak17 yak19'],
  [['2x NR-23 23mm', S.r23, 17, 180, 0.005], 'yak23 il28'], [['3x NR-23 23mm', S.r23, 25, 225, 0.005], 'la15 yak25p47'], [['AM-23 23mm', S.r23, 13, 100], 'tu16'],
  // American
  [M61(511), 'f16a f16b f16d'], [M61(940), 'f15a f15c'], [M61(510), 'f15e'], [M61(725), 'f104 f104c'], [M61(1028), 'f105 f105d'], [M61(1000), 'a7 a7e'], [M61(2000), 'f111'],
  [M61(480, 'M61A2 20mm'), 'yf23 kf21'], [M61(750, 'JM61A1 20mm'), 'mitsuf1'], [['GAU-8/A 30mm', S.k30, 40, 1174, 0.004], 'a10'], [['GAU-12/U 25mm pod', S.g25, 38, 300], 'av8b'],
  [['4x M39 20mm', S.m20, 60, 800, 0.005], 'f100 f100d f107a'], [['2x M39A2 20mm', S.m20, 32, 560, 0.005], 'f5e f20'],
  [['4x Mk 12 20mm', S.m20, 40, 500, 0.006], 'f8 f8e f11f1 f4d1 f3h2'], [['2x Mk 12 20mm', S.m20, 20, 200, 0.006], 'a4 a4e'],
  [['4x M3 20mm', S.h20, 32, 760, 0.005], 'f9f2 f2h2 f9f8 f3d2'], [['6x M3 .50', S.cal50, 72, 1800, 0.005], 'f86 f86f30 f86f40 f80c f84g f84f fj1'],
  [['2x M3 .50', S.cal50, 24, 600, 0.005], 't33a'], [['37mm M4 + 3x .50', S.m37, 14, 300, 0.006], 'p59a'],
  // European and Japanese
  [['2x BK-27 27mm', S.g27, 34, 360], 'tornado'], [['BK-27 27mm pod', S.g27, 17, 150], 'alphajeta'], [['4x ADEN 30mm', S.a30, 50, 600, 0.005], 'hunterf6'], [['4x m/49 20mm', S.h20, 30, 720, 0.005], 'a32a'],
  [['2x ADEN 30mm', S.a30, 25, 300, 0.005], 'jaguargr1 lightningf6 swiftfr5'], [['ADEN 30mm', S.a30, 13, 90], 'j35f'], [['ADEN 30mm pod', S.a30, 13, 150], 'hawkt1 viggen'],
  [['2x DEFA 30mm', S.a30, 26, 250, 0.005], 'mirage3c miragef1c superetendard smb2 mystere4a g91r3 amxa1a'], [['4x Hispano 20mm', S.h20, 30, 720, 0.005], 'meteorf8 j29f md450'],
  [['2x 7.62mm FN', S.mg, 20, 1100, 0.005], 'strike88'], [['4x MK 108 30mm', S.mk108, 24, 360, 0.007], 'me262a'], [['2x MG 151/20 20mm', S.h20, 14, 240, 0.005], 'he162a2'],
  // no forward gun: interceptors built for missiles only, bombers, trainers and research aircraft
  [['No gun', S.m20, 1, 0], 'tu128 su9 su9fishpot su11c ye152a mig25 mig25p yak30 tu22b tu22m t4 h6k h6n f117 b1b b2 b21 yf12 f101 f102 f102a f106 f106a f86d f89d f94c rf86f40 a6 bellx5 t38a '
    + 'canberrab2 e2839 e2839late gnatt1 mb326 l29 l39c ar234b2 kikka'],
];
const byId = new Map<string, Slot>();
for (const [[name, shell, rof, ammo, spread = 0.0045], ids] of GUNS) for (const id of ids.split(' ')) byId.set(id, { kind: 'gun', name, shell, rof, ammo, spread });
/** The gun slot of an offline airframe, or undefined for one that is not in the table. */
export const lookGun = (id: string): Slot | undefined => byId.get(id);
/** Every shell these guns fire: the client looks shells up by id. */
export const LOOK_SHELLS: ShellSpec[] = Object.values(S);
/** Put the airframe's own gun in place of the slot's, in the weapon list and in every preset. */
export function withLookGun<T extends { weapons: Slot[]; loadouts?: { name: string; weapons: Slot[] }[] }>(def: T, id: string): T {
  const gun = lookGun(id); if (!gun) return def;
  const swap = (ws: Slot[]) => [gun, ...ws.filter((s) => s.kind !== 'gun')];
  return { ...def, weapons: swap(def.weapons), loadouts: def.loadouts?.map((l) => ({ ...l, weapons: swap(l.weapons) })) };
}
