// 飞机分部位损伤：每架飞机的机头、座舱、中段、左右襟翼、左右主翼、左右副翼、机尾、矢量喷口、发动机、弹舱各有自己的
// 结构强度，打到 0 就脱落。这里只有规则和数字，服务器和客户端用同一份；画面在 client/render/airBreak.ts。
//
// 接进对局的地方很少：
//   combat.ts resolveImpact  → airImpact（命中之后，签名没变）
//   match.ts  damageRaw      → airSpread（爆炸、激光、起火这类没有命中点的伤害）
//   match.ts  updateEntity   → stepParts（超过载、起火引爆挂弹）
//   entity.ts physMods、game.ts myMods → jetMods（部位坏掉以后怎么飞，两边必须一样）
import { PART_GEO, type PartGeo } from './airpartsData';
import { airframe, assignStations, type Item } from './armory';
import type { StationKind } from './missiles';
import type { AirMods, Mods, PhysState } from './physics';
import type { VehicleDef } from './vehicles';
import type { Ent } from './entity';
import type { HitInfo, DamageOut } from './combat';
import type { Match } from './match';

export const PARTS = ['nose', 'cockpit', 'mid', 'flapL', 'flapR', 'wingL', 'wingR', 'ailL', 'ailR', 'tail', 'tvc', 'engL', 'engR', 'bay'] as const;
export type PartName = (typeof PARTS)[number];
export const N_PARTS = PARTS.length;
export const PI = Object.fromEntries(PARTS.map((p, i) => [p, i])) as Record<PartName, number>;
export const bit = (p: PartName) => 1 << PI[p];
const { nose, cockpit, mid, flapL, flapR, wingL, wingR, ailL, ailR, tail, tvc, engL, engR, bay } = PI;

/** 每个部位的结构强度，占整机血量的比例。加起来比 1 大：整机血量照旧，部位强度决定先掉哪一块。 */
export const PART_SHARE: Record<PartName, number> = {
  nose: .34, cockpit: .42, mid: .85, flapL: .18, flapR: .18, wingL: .44, wingR: .44, ailL: .15, ailR: .15, tail: .47, tvc: .22, engL: .34, engR: .34, bay: .36,
};
/** 整机血量承受的伤害打几折：部位会让飞机提前失去战斗力，用这一项把总的耐打程度拉回原来附近（见说明.md 的对战数据）。 */
export const BODY_TAKE = .9;

/** 有弹舱的机型（游戏里的对战机型和 armory.ts 的 BAYS 一致，其余只在练习里用到） */
const WITH_BAY = new Set(['f22', 'f35a', 'su57', 'j20', 'j35', 'f117', 'b1a', 'b1b', 'b2', 'b21', 'tu22m', 'h6k', 'h6n', 'yf23', 'yf12', 'f102', 'f106', 'f111', 'f105', 'a10x', 'manta']);
WITH_BAY.delete('a10x');
/** 没有电传限制器的机型：飞控不会替你收杆，机翼伤了还猛拉就会断 */
const NO_LIMITER = new Set(['f4e', 'f14d', 'mig31', 'mig21', 'mig15', 'mig17', 'mig19', 'mig23', 'mig25', 'mig27', 'su7', 'su9', 'su15', 'su17', 'su24', 'su25', 'yak38', 'tu128', 'f86', 'f100', 'f101', 'f102', 'f104', 'f105', 'f106', 'f111', 'f8', 'a4', 'a6', 'a7', 'yf12', 'f5e', 'f20', 'viggen', 'mirage3c', 'meteorf8', 't4', 'h6k', 'h6n', 'tu22m', 'b1a', 'b1b', 'a10', 'av8b', 'f15a', 'f15c', 'mig29']);
/** 机身本身能出不少升力的机型：掉一侧机翼还有机会稳住（真机有过先例的是 F-15） */
const LIFT_BODY = new Set(['f15ex', 'f15a', 'f15c', 'f15e', 'f14d', 'su57', 'su35', 'su27', 'su27ub', 'su30sm', 'su33', 'su34', 'su47', 'j11b', 'j15', 'j16', 'mig29', 'f22', 'j20', 'mig144', 'yf23']);

export const geoOf = (def: VehicleDef): PartGeo | undefined => PART_GEO[def.id];
const hasCache = new WeakMap<VehicleDef, boolean[]>();
/** 这型飞机有哪些部位。单发机只有“发动机”（记在 engL），没有襟翼、矢喷、弹舱的机型就没有那一项。 */
export function hasParts(def: VehicleDef): boolean[] {
  let h = hasCache.get(def);
  if (!h) {
    const g = geoOf(def), all = !!g;
    h = PARTS.map((p) => !all ? false : p === 'flapL' || p === 'flapR' ? !!g!.f : p === 'ailL' || p === 'ailR' ? !!g!.a : p === 'tvc' ? !!def.tvc : p === 'engR' ? g!.n > 1 : p === 'tail' ? !!(g!.b & 9) : p === 'bay' ? WITH_BAY.has(def.id) : true);
    hasCache.set(def, h);
  }
  return h;
}
/** 部位的满强度；没有的部位是 0 */
export const partMax = (def: VehicleDef, hp = def.hp) => { const h = hasParts(def); return PARTS.map((p, i) => (h[i] ? hp * PART_SHARE[p] : 0)); };

/** 新飞机或修好以后：所有部位恢复。没有部位数据的（无人机）返回 null，照旧只有一条血。 */
export function freshParts(def: VehicleDef, hp: number): AirParts | null {
  if (!geoOf(def)) return null;
  const max = partMax(def, hp);
  return { hp: max.slice(), max, lost: 0, firePart: mid, tough: 1, n: 1, spot: mid };
}
export interface AirParts {
  hp: number[]; max: number[];
  /** 已经脱落的部位，一位一个 */
  lost: number;
  /** 哪里在烧 */
  firePart: number;
  /** 这架飞机的结构离标准值差多少（每架略有不同，所以超过载是“可能”断） */
  tough: number;
  /** 现在的过载（服务器核对过的） */
  n: number;
  /** 激光或近防炮正照着的部位 */
  spot: number;
  /** 电脑飞机重伤撤退了多少秒 */
  limp?: number;
  /** 联机核对过载用：前一小段时间里的速度 */
  track?: { t: number; vx: number; vy: number; vz: number }[];
}
/** 0 到 1 的完好程度；没有的部位是 -1 */
export const partFrac = (p: AirParts) => p.max.map((m, i) => (m > 0 ? Math.max(0, p.hp[i] / m) : -1));

// ------------------------------------------------------------------------------------------ 坏了以后怎么飞
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 完好程度 → 还剩多少功能：七成以上不受影响，往下逐渐变差，掉了是 0 */
const work = (f: number) => (f < 0 || f >= .7 ? 1 : f <= 0 ? 0 : .5 + f * .5 / .7);
/** 部位还能承受多大过载，占满强度的比例 */
const strength = (f: number) => (f < 0 ? 1 : f <= 0 ? 99 : .3 + .7 * Math.min(1, f));
/** 完好的机体在限制过载的 1.5 倍时断裂（真机的设计惯例） */
export const ULTIMATE = 1.5;
/** 限制器关掉（超机动开关）以后，拉杆最多能拉到限制过载的几倍 */
export const OVERPULL = 1.85;
const G_PARTS: [number, number][] = [[wingL, 1], [wingR, 1], [tail, 1.1], [mid, 1.25]];

/** 现在能安全拉多少 g */
export function safeG(def: VehicleDef, f: number[]): number {
  const gm = def.gmax ?? 9;
  let s = gm;
  for (const [i, k] of G_PARTS) if (f[i] > 0) s = Math.min(s, gm * ULTIMATE * strength(f[i]) * k / 1.2);
  if (f[wingL] === 0 || f[wingR] === 0) s = Math.min(s, 4);
  return Math.max(1.8, s);
}
export const autoLimiter = (def: VehicleDef) => !NO_LIMITER.has(def.id);

/** 部位完好程度 → 飞行模型要用的系数。服务器（电脑对手）和客户端（自己的飞机）都从这里算。 */
export function airMods(def: VehicleDef, f: number[]): AirMods | undefined {
  if (!f.some((v) => v >= 0 && v < .7)) return undefined;
  const g = geoOf(def)!, w = f.map(work), stab = !!(g.b & 1), can = !!(g.b & 2), ele = !!(g.b & 4);
  const lostW = (i: number) => f[i] === 0, L = lostW(wingL), R = lostW(wingR);
  // 发动机：每侧单独出力，全停了还有一点惯性推力，够滑回去
  const twin = f[engR] >= 0, eL = w[engL], eR = twin ? w[engR] : eL;
  const engine = Math.max(twin ? .1 : .15, (eL + eR) / 2);
  const pitchLost = stab ? (can ? .55 : .3) : can || ele ? .8 : .4;
  const roll = clamp(1 - .36 * (1 - w[ailL]) - .36 * (1 - w[ailR]) - (stab ? .16 : 0) * (1 - w[tail]), .15, 1);
  // 左右升力差：正数往右滚
  const side = (l: number, r: number, k: number) => ((1 - w[l]) - (1 - w[r])) * -k;
  const body = LIFT_BODY.has(def.id) ? .45 : 1;
  const wingOff = (R ? 1 : (1 - w[wingR]) * .12) - (L ? 1 : (1 - w[wingL]) * .12);
  const pilot = f[cockpit] >= 0 && f[cockpit] < .4 ? .85 : 1;
  return {
    engine,
    yaw2: twin ? clamp((eL - eR) / 2 * Math.min(1, g.nx / (g.L * .06)), -.5, .5) : 0, // 左边推力大，机头往右偏
    pitch: (pitchLost + (1 - pitchLost) * w[tail]) * pilot, roll: roll * pilot, yaw: .3 + .7 * w[tail],
    lift: (L && R ? .25 : L || R ? .62 : 1) * (1 - .05 * (2 - w[flapL] - w[flapR])),
    roll2: wingOff * body + side(flapL, flapR, .07) + side(ailL, ailR, .08),
    drag: 1 + (L || R ? .35 : 0) + (1 - w[nose]) * .5 + (1 - w[tail]) * .15 + (1 - w[bay]) * .3 + (1 - w[flapL]) * .08 + (1 - w[flapR]) * .08 + (1 - w[mid]) * .2,
    tvc: f[tvc] < 0 ? 1 : f[tvc] === 0 || (eL + eR === 0) ? 0 : w[tvc],
    // 机尾伤了，配平的力气不够，本来就拉不到那么大
    gLim: Math.min(autoLimiter(def) ? safeG(def, f) : 99, (def.gmax ?? 9) * (.3 + .7 * (pitchLost + (1 - pitchLost) * w[tail]))),
  };
}
/** 飞机的 Mods：完好时和原来一样是全 1 */
export function jetMods(def: VehicleDef, f: number[]): Mods {
  const air = airMods(def, f);
  return { engine: air?.engine ?? 1, tracks: 1, turret: 1, control: 1, flood: 0, air };
}
/** 旧字段（发动机、操纵、机翼三项）照样填，旧客户端和降落维修还在用 */
export function syncMods(e: Ent) {
  const p = e.parts; if (!p) return;
  const f = partFrac(p), step = (v: number) => (v < 0 || v >= .7 ? 1 : v <= 0 ? 0 : .5);
  const eng = f[engR] >= 0 ? (f[engL] <= 0 && f[engR] <= 0 ? 0 : Math.min(step(f[engL]), step(f[engR])) < 1 ? .5 : 1) : step(f[engL]);
  e.mods.engine = eng;
  e.mods.control = f[tail] <= 0 ? 0 : Math.min(step(f[tail]), Math.max(.5, step(f[ailL])), Math.max(.5, step(f[ailR])));
  e.mods.wing = Math.min(step(f[wingL]), step(f[wingR]));
}

// ---------------------------------------------------------------------------------------------- 打在哪里
/** 机体坐标（+z 机头，+x 左翼，+y 上）里的一点属于哪个部位 */
export function partAt(def: VehicleDef, x: number, y: number, z: number, r = .5): number {
  const g = geoOf(def)!, h = hasParts(def), w = g.w, ax = Math.abs(x), left = x > 0;
  const bodyW = Math.min(1.6, Math.max(.95, w[0]));
  // 平尾：在机尾那一段，而且在机翼后缘后面（三角翼没有平尾，只有垂尾算机尾）
  const teX = clamp((ax - w[0]) / (w[1] - w[0]), 0, 1), te = w[2] + (w[3] - w[2]) * teX - w[4] - (w[5] - w[4]) * teX;
  if (h[tail] && z < g.t && (y > 1 || (g.b & 1 && ax > bodyW + .2 && z < te + .3))) return tail;
  if (ax > bodyW) {
    const s = clamp((ax - w[0]) / (w[1] - w[0]), 0, 1), le = w[2] + (w[3] - w[2]) * s, c = w[4] + (w[5] - w[4]) * s, q = (le - z) / Math.max(.5, c);
    if (g.a && h[ailL] && s >= g.a[0] && s <= g.a[1] && q > g.a[2] - .06) return left ? ailL : ailR;
    if (g.f && h[flapL] && s >= g.f[0] && s <= g.f[1] && q > g.f[2] - .06) return left ? flapL : flapR;
    return left ? wingL : wingR;
  }
  if (z > g.c[0] + .3) return nose;
  if (z >= g.c[1] - .2) return y > -.35 || r < .4 ? cockpit : mid;
  const engZ = Math.min(g.t + 1, g.nz + g.L * .24);
  if (z < engZ) {
    if (h[tvc] && z < g.nz + 1.1 && r < .55) return tvc;
    return h[engR] && !left ? engR : engL;
  }
  if (h[bay] && y < .5 && z < g.c[1] && r < .6) return bay;
  return mid;
}
const NEXT: Record<number, number[]> = {
  [nose]: [cockpit], [cockpit]: [nose, mid], [mid]: [wingL, wingR, cockpit, bay], [flapL]: [wingL, ailL], [flapR]: [wingR, ailR], [wingL]: [ailL, flapL, mid], [wingR]: [ailR, flapR, mid],
  [ailL]: [wingL, flapL], [ailR]: [wingR, flapR], [tail]: [engL, engR, tvc], [tvc]: [engL, engR, tail], [engL]: [mid, tail, engR], [engR]: [mid, tail, engL], [bay]: [mid, wingL, wingR],
};
/** 部位掉了以后，打在那里的伤害算到连着它的部位上 */
const HOLDER: Record<number, number> = { [flapL]: wingL, [flapR]: wingR, [ailL]: wingL, [ailR]: wingR, [wingL]: mid, [wingR]: mid, [tail]: mid, [tvc]: engL, [engL]: mid, [engR]: mid, [bay]: mid, [nose]: cockpit };

/** 脱落以后那块碰撞盒就没了：机翼盒只剩一半，机尾盒消失。返回 null 表示这个盒子不用再测。 */
export function trimBox<B extends { part: string; c: [number, number, number]; s: [number, number, number] }>(lost: number, hb: B): B | null {
  const L = lost & (1 << wingL), R = lost & (1 << wingR);
  if (hb.part === 'tail') return lost & (1 << tail) ? null : hb;
  if (hb.part === 'wing') {
    if (L && R) return null;
    if (!L && !R) return hb;
    const half = hb.s[0] / 2, stub = 1.6; // 翼根还留一截
    return { ...hb, c: [(L ? -1 : 1) * (half - stub) / 2, hb.c[1], hb.c[2]], s: [half + stub, hb.s[1], hb.s[2]] };
  }
  return hb;
}

/** 部位掉血；掉到 0 就脱落，连带它上面的东西。返回这次新掉的部位。 */
function hurt(e: Ent, i: number, d: number): number {
  const p = e.parts!;
  while (p.max[i] <= 0 || p.lost & (1 << i)) { if (i === mid || HOLDER[i] === undefined) return 0; i = HOLDER[i]; }
  p.hp[i] -= d;
  return p.hp[i] <= 0 ? lose(e, i) : 0;
}
function lose(e: Ent, i: number): number {
  const p = e.parts!, before = p.lost;
  const drop = (k: number) => { if (p.max[k] > 0) { p.hp[k] = 0; p.lost |= 1 << k; } };
  drop(i);
  if (i === wingL) { drop(flapL); drop(ailL); dropStores(e, 1); }
  if (i === wingR) { drop(flapR); drop(ailR); dropStores(e, -1); }
  if (i === bay) dropStores(e, 0);
  if ((i === engL || i === engR) && p.max[tvc] > 0 && (p.max[engR] <= 0 || (p.hp[engL] <= 0 && p.hp[engR] <= 0))) drop(tvc);
  if (i === engL || i === engR || i === mid) { e.fire = Math.max(e.fire, 6); p.firePart = i; }
  if (i === nose) e.mods.gun = 0; // 机炮跟着机头没了
  if (i === cockpit || i === mid) e.hp = Math.min(e.hp, 0); // 飞行员没了，或机身断成两截
  return p.lost & ~before;
}

// ---------------------------------------------------------------------------------------------- 弹药
interface Sites { key: unknown; kinds: StationKind[][] }
const sites = new WeakMap<Ent, Sites>();
/** 每个武器槽的每一件挂在哪：先打外面的，所以弹舱里的排在前面、最后才用掉 */
function storeSites(e: Ent): StationKind[][] {
  let s = sites.get(e);
  if (s?.key === e.weapons) return s.kinds;
  const items: Item[] = [], at: number[] = [], kinds: StationKind[][] = e.wpn.map(() => []);
  e.wpn.forEach((w, i) => { const sl = w.slot; if ((sl.kind === 'missile' || sl.kind === 'bomb') && sl.stores) { items.push([sl.missile.id, sl.stores]); at.push(i); } });
  const as = items.length ? assignStations(airframe(e.def), items) : null;
  const inside = (k: StationKind) => (k === 'bay' || k === 'side' ? 0 : 1);
  at.forEach((i, k) => {
    const st = as?.[k] ?? [], n = items[k][1];
    kinds[i] = Array.from({ length: n }, (_, q) => st[Math.floor(q * st.length / n)] ?? 'wing').sort((a, b) => inside(a) - inside(b));
  });
  s = { key: e.weapons, kinds }; sites.set(e, s);
  return kinds;
}
const left = (w: Ent['wpn'][number]) => { const sl = w.slot; return (sl.kind === 'missile' || sl.kind === 'bomb') && sl.stores ? Math.ceil((w.ammo / Math.max(1, sl.count)) * sl.stores - 1e-6) : 0; };
export interface Ammo { bay: number; wing: number; body: number; gun: number; blast: number }
/** 还带着多少会炸的东西，按位置分 */
export function ammoAboard(e: Ent): Ammo {
  const kinds = storeSites(e), a: Ammo = { bay: 0, wing: 0, body: 0, gun: 0, blast: 0 };
  e.wpn.forEach((w, i) => {
    if (w.slot.kind === 'gun') { a.gun = Math.max(a.gun, w.ammo / Math.max(1, w.slot.ammo)); return; }
    const n = left(w); if (!n) return;
    const dmg = (w.slot as { missile?: { dmg: number } }).missile?.dmg ?? 100;
    for (let k = 0; k < n; k++) { const q = kinds[i][k]; if (q === 'bay' || q === 'side') a.bay++; else if (q === 'fus' || q === 'belly') a.body++; else a.wing++; a.blast += Math.min(400, dmg); }
  });
  return a;
}
/** 机翼断了，那一侧挂的弹跟着没了；弹舱掉了，舱里的都没了 */
function dropStores(e: Ent, side: number) {
  const kinds = storeSites(e);
  e.wpn.forEach((w, i) => {
    const n = left(w); if (!n) return;
    const sl = w.slot as { count: number; stores?: number };
    let off = 0;
    for (let k = 0; k < n; k++) { const q = kinds[i][k], inBay = q === 'bay' || q === 'side'; if (side === 0 ? inBay : !inBay && q !== 'fus' && q !== 'belly') off++; }
    if (side !== 0) off = side > 0 ? Math.ceil(off / 2) : Math.floor(off / 2);
    if (!off) return;
    w.ammo = Math.max(0, w.ammo - off * (sl.count / Math.max(1, sl.stores ?? 1)));
    w.ready = Math.min(w.ready, w.ammo);
  });
}
/** 每 100 点伤害引爆一处弹药的机会（满挂时）。弹舱最危险，机翼挂架次之，机头只有炮弹。都是估的。 */
export const COOK = { bay: .4, body: .25, wing: .05, gun: .08, fire: .02 };

/** 打在 i 号部位的 d 点伤害会不会引爆弹药 */
function cookOff(e: Ent, i: number, d: number, rnd: () => number, out: DamageOut | null): number {
  const a = ammoAboard(e), k = d / 100;
  const fill = (n: number, full: number) => Math.min(1, n / full);
  if ((i === bay || i === mid) && (a.bay || a.body)) {
    const chance = k * (i === bay ? COOK.bay * fill(a.bay, 4) : COOK.bay * .4 * fill(a.bay, 4) + COOK.body * fill(a.body, 4));
    if (rnd() < chance) { boom(e, out); return 0; }
  }
  if ((i === wingL || i === wingR) && a.wing && rnd() < k * COOK.wing * fill(a.wing, 4)) {
    // 一枚挂弹炸了：这一侧机翼直接断，机身也受伤，不一定当场坠毁
    e.hp -= e.maxHp * .2; out?.modules.push('cook');
    return lose(e, i);
  }
  if (i === nose && a.gun > .1 && rnd() < k * COOK.gun * a.gun) { out?.modules.push('cook'); e.fire = Math.max(e.fire, 6); e.parts!.firePart = nose; return hurt(e, nose, e.parts!.max[nose] * .6); }
  return 0;
}
/** 弹舱或机腹挂弹殉爆：整架飞机没了 */
function boom(e: Ent, out: DamageOut | null) { e.hp = Math.min(e.hp, 0); e.cooked = true; if (out) { out.ammoRack = true; out.modules.push('cook'); } }

// ---------------------------------------------------------------------------------------------- 伤害入口
/** 命中飞机。gun 打一个点，导弹和高爆弹还会伤到旁边的部位。 */
export function airImpact(e: Ent, hit: HitInfo, d: number, type: string, rnd: () => number, out: DamageOut): DamageOut {
  const p = e.parts!, big = type === 'missile' || type === 'blast' || type === 'HE' || type === 'HESH' || type === 'HEAT' || d > 60;
  out.result = 'hit'; out.dmg = d;
  // 沿着弹道往里走一段，从后面打也能打到机翼和机身中段，不只是最外面那一层
  const deep = big ? 0 : rnd() * Math.min(5, e.def.size * .25), hx = e.def.size / 2;
  const x = hit.lx + hit.dx * deep, y = hit.ly + hit.dy * deep, z = clamp(hit.lz + hit.dz * deep, -hx, hx);
  const i = partAt(e.def, x, y, z, rnd());
  const was = p.hp.slice(), half = (k: number) => p.max[k] > 0 && was[k] > p.max[k] * .5 && p.hp[k] <= p.max[k] * .5;
  let gone = 0;
  e.hp -= d * BODY_TAKE;
  if (big) {
    gone |= hurt(e, i, d * .55);
    const near = NEXT[i].filter((k) => p.max[k] > 0 && !(p.lost & (1 << k)));
    for (const k of near) gone |= hurt(e, k, d * .45 / near.length);
  } else gone |= hurt(e, i, d);
  if ((i === engL || i === engR || i === mid || i === tvc) && rnd() < .05 + d / 400) { e.fire = Math.max(e.fire, 8); p.firePart = i; }
  if (e.hp > 0) gone |= cookOff(e, i, d, rnd, out);
  if (big) for (const k of NEXT[i]) if (e.hp > 0 && p.max[k] > 0) gone |= cookOff(e, k, d * .4, rnd, out);
  for (let k = 0; k < N_PARTS; k++) if (gone & (1 << k)) out.modules.push('x' + PARTS[k]); else if (half(k)) out.modules.push('h' + PARTS[k]);
  syncMods(e);
  return out;
}

/** 没有命中点的伤害：爆炸按爆点方向分给最近的部位，激光烧机身，起火烧着火的地方。整机血量已经扣过。 */
export function airSpread(e: Ent, d: number, cause: string, at: readonly number[] | undefined, rnd: () => number) {
  const p = e.parts!;
  if (cause === 'fire') { hurt(e, p.firePart, d * .5); }
  else if (at) {
    const q = e.s.q, ix = at[0] - e.s.x, iy = at[1] - e.s.y, iz = at[2] - e.s.z;
    // 世界坐标转到机体坐标（四元数的逆）
    const tx = 2 * (-q.y * iz + q.z * iy), ty = 2 * (-q.z * ix + q.x * iz), tz = 2 * (-q.x * iy + q.y * ix);
    const lx = ix + q.w * tx + (-q.y * tz + q.z * ty), ly = iy + q.w * ty + (-q.z * tx + q.x * tz), lz = iz + q.w * tz + (-q.x * ty + q.y * tx);
    const g = geoOf(e.def)!, i = partAt(e.def, clamp(lx, -g.w[1], g.w[1]), clamp(ly, -1, 2), clamp(lz, -g.L / 2, g.L / 2), rnd());
    hurt(e, i, d * .6); for (const k of NEXT[i]) if (p.max[k] > 0) hurt(e, k, d * .4 / NEXT[i].length);
  } else {
    // 激光和近防炮：打在机身上哪里全凭运气，持续照同一处
    if (rnd() < .06 || !(p.max[p.spot] > 0)) p.spot = [mid, wingL, wingR, tail, engL, mid][Math.floor(rnd() * 6)];
    hurt(e, p.spot, d * .8);
  }
  syncMods(e);
}

// ---------------------------------------------------------------------------------------------- 每步
/**
 * 过载和起火。n 是现在的过载。超过某个部位现在能承受的，那个部位就开始裂，拉得越狠裂得越快；松杆就停。
 * 返回新掉的部位。
 */
export function stepParts(e: Ent, n: number, dt: number, rnd: () => number): number {
  const p = e.parts!;
  if (p.tough === 1) p.tough = .96 + rnd() * .1;
  p.n = n;
  let gone = 0;
  const gm = e.def.gmax ?? 9, an = Math.abs(n);
  if (!e.s.onGround && an > gm * .4) for (const [i, k] of G_PARTS) {
    if (p.max[i] <= 0 || p.hp[i] <= 0) continue;
    const over = an / (gm * ULTIMATE * strength(p.hp[i] / p.max[i]) * k * p.tough);
    if (over > 1) gone |= hurt(e, i, p.max[i] * dt * (.5 + 3 * (over - 1)));
  }
  if (e.fire > 0 && e.hp > 0) { const a = ammoAboard(e); if ((a.bay || a.body) && rnd() < COOK.fire * dt * Math.min(1, (a.bay * 2 + a.body) / 4)) boom(e, null); }
  if (gone) syncMods(e);
  return gone;
}

/**
 * 联机：玩家的飞机在自己的电脑上飞，服务器用收到的速度自己算一遍过载，再和玩家报上来的数核对，少报也没用。
 * 旧客户端不报过载，就不算超过载。
 */
export function claimG(e: Ent, t: number, claimed: unknown): number {
  const p = e.parts!, s: PhysState = e.s, tr = (p.track ??= []);
  tr.push({ t, vx: s.vx, vy: s.vy, vz: s.vz });
  while (tr.length > 2 && t - tr[1].t >= .35) tr.shift();
  const a = tr[0], dt = t - a.t;
  if (typeof claimed !== 'number' || !isFinite(claimed) || dt < .25) return 1;
  const ax = (s.vx - a.vx) / dt, ay = (s.vy - a.vy) / dt + 9.81, az = (s.vz - a.vz) / dt, est = Math.hypot(ax, ay, az) / 9.81;
  return clamp(Math.abs(claimed), est * .7 - .5, est * 1.3 + 1);
}

/** 快照里自己飞机的部位状态：都完好就是 0，不占带宽；否则每个部位 0 到 100，没有的部位 -1 */
export const partsWire = (p: AirParts | null): number[] | 0 => {
  if (!p || p.hp.every((h, i) => h >= p.max[i] - 1e-6)) return 0;
  return partFrac(p).map((v) => (v < 0 ? -1 : v <= 0 ? 0 : Math.max(1, Math.round(v * 100))));
};
/** 反过来：快照的 pt → 完好程度。旧服务器没有这一项，返回 null，照旧用三个老字段。 */
export function partsFromWire(def: VehicleDef, pt: unknown): number[] | null {
  if (pt === undefined || !geoOf(def)) return null;
  if (Array.isArray(pt) && pt.length === N_PARTS) return pt.map((v) => (v < 0 ? -1 : v / 100));
  return hasParts(def).map((h) => (h ? 1 : -1));
}

/** 飞机每步：过载、起火引爆。match.updateEntity 里只调这一句。n 是这一步的过载。 */
export function airTick(m: Match, e: Ent, n: number, dt: number) {
  const gone = stepParts(e, n, dt, m.rnd);
  if (gone) m.event({ k: 'part', e: e.id, m: PARTS.filter((_, i) => gone & (1 << i)).map((p) => 'x' + p) });
  if (e.cooked) m.kill(e, e.lastDamager, 'ammo detonation');
}
/** 殉爆时炸到旁边的飞机（敌我都算） */
export const COOK_BLAST = { radius: 45, dmg: 90 };
/** 掉了部位以后坠毁，算在打伤它的人头上，时限放宽到这么多秒（完好的飞机仍是 25 秒） */
export const CREDIT_S = 90;
