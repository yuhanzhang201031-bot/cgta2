import type { AirHistory, Era, Generation, RadarData, Sourced } from './types';
// 机型历史数据：游戏里的 81 架真实飞机，加上歼-10A、光辉、B-52H、XB-70、F-35C。
// 只放公开的总体参数，格式在 types.ts。雷达规则（radar.ts）从这里读雷达和反射面积，挂载规则（fits.ts）读 aams。
//
// 来源怎么写：
// - 带网址的数，是查过那个网页的：重量、油量、马赫数、过载在 12 月 19 日做发动机数据时查的（见 client/ext/engines/engineData.js），
//   雷达的几个在 12 月 26 日查的。
// - est: true 的数没有逐个核对到网页，src 写了是按什么估的。反射面积官方没公布，全部是估计。
// - 雷达的 detectKm.v 是 null：没查到公开距离，radar.ts 的 estimateKm 用扫描方式、功率、体制、口径、散热、雷达罩六项估算。
const WIKI = 'https://en.wikipedia.org/wiki/';
const COMMON = '常见公开资料里的数，没有逐项核对原件';
const est = (v: number, src = COMMON): Sourced => ({ v, src, est: true });
const eraOf = (y: number): Era => (y < 1925 ? '1910-1925' : y < 1940 ? '1925-1940' : y < 1955 ? '1940-1955' : y < 1970 ? '1955-1970' : y < 1985 ? '1970-1985' : '1985-');

const GLASS = '玻璃钢', FSS = '频率选择（隐身）', CONE = '玻璃钢进气锥';
const FLANKER = 'https://ausairpower.net/APA-Flanker-Radars.html', HUSH = 'https://hushkit.net/2016/04/24/top-ten-fighter-radars/';
/** 名字、扫描方式、多普勒、天线口径、峰值功率、散热、雷达罩、水平扫描总角度、探测距离（null 就用六项估算）、对多大目标、距离的来源 */
const rd = (name: string, scan: RadarData['scan'], doppler: boolean, ant: number, kw: number, cooling: RadarData['cooling'], radome: string, az: number, km: number | null, rcs: number | null, src = ''): RadarData => ({
  name, scan, doppler, cooling, radome, antennaM: est(ant), peakKW: est(kw), azimuthDeg: est(az), detectRcsM2: km === null ? null : rcs,
  detectKm: km === null ? { v: null, src: '没有查到公开距离，由 radar.ts 按六项估算' } : src ? { v: km, src } : est(km),
});
const M = 'mechanical', P = 'pesa', A = 'aesa', G = 'ranging';
const R = {
  // 美国
  apg30: rd('AN/APG-30', G, false, 0.2, 10, 'air', GLASS, 12, 3, 5), mg10: rd('Hughes MG-10', M, false, 0.58, 250, 'air', GLASS, 120, 35, 5), mg13: rd('Hughes MG-13', M, false, 0.7, 250, 'air', GLASS, 120, 45, 5),
  ma1: rd('Hughes MA-1', M, false, 0.6, 250, 'liquid', GLASS, 120, 50, 5), nasarr: rd('F15A NASARR', M, false, 0.61, 200, 'air', GLASS, 90, 32, 5), r14: rd('R-14A NASARR', M, false, 0.61, 200, 'air', GLASS, 90, 32, 5),
  apq94: rd('AN/APQ-94', M, false, 0.61, 200, 'air', GLASS, 120, 35, 5), apq120: rd('AN/APQ-120', M, false, 0.65, 165, 'liquid', GLASS, 120, 60, 5), apq159: rd('AN/APQ-159', M, false, 0.35, 80, 'air', GLASS, 90, 30, 5),
  apq161: rd('AN/APQ-161', M, false, 0.7, 60, 'air', GLASS, 90, null, null), asg18: rd('AN/ASG-18', M, true, 1.02, 10, 'liquid', GLASS, 140, 160, 10),
  apg66: rd('AN/APG-66', M, true, 0.6, 16, 'air', GLASS, 120, 60, 5, ''), apg67: rd('AN/APG-67', M, true, 0.55, 14, 'air', GLASS, 120, 72, 5),
  apg68: rd('AN/APG-68', M, true, 0.6, 17.5, 'air', GLASS, 120, 80, 5, 'https://www.wikiwand.com/en/articles/APG-68'), apg63: rd('AN/APG-63', M, true, 0.91, 5.2, 'liquid', GLASS, 120, 120, 5), apg63v1: rd('AN/APG-63(V)1', M, true, 0.91, 7, 'liquid', GLASS, 120, 140, 5),
  apg70: rd('AN/APG-70', M, true, 0.91, 7, 'liquid', GLASS, 120, 140, 5), apg71: rd('AN/APG-71', M, true, 0.91, 10, 'liquid', GLASS, 130, 200, 5), apg79: rd('AN/APG-79', A, true, 0.7, 14, 'liquid', FSS, 120, 200, 5),
  apg82: rd('AN/APG-82(V)1', A, true, 0.91, 22, 'liquid', GLASS, 120, 250, 5), apg81: rd('AN/APG-81', A, true, 0.7, 16, 'liquid', FSS, 120, 150, 1), apg77: rd('AN/APG-77', A, true, 0.9, 20, 'liquid', FSS, 120, 210, 1),
  apg53: rd('AN/APG-53A', G, false, 0.35, 50, 'air', GLASS, 30, 5, 5),
  // 欧洲、以色列
  cyrano: rd('Cyrano II', M, false, 0.45, 200, 'air', GLASS, 120, 25, 5), rdy: rd('RDY', M, true, 0.65, 8, 'air', GLASS, 120, 120, 5), rbe2: rd('RBE2-AA', A, true, 0.55, 10, 'liquid', GLASS, 140, 160, 5),
  captor: rd('Captor-M', M, true, 0.7, 9, 'liquid', GLASS, 140, 160, 5, HUSH), ps05: rd('PS-05/A', M, true, 0.6, 8, 'liquid', GLASS, 120, 100, 5), ps37: rd('PS-37/A', M, false, 0.7, 200, 'air', GLASS, 120, null, null),
  gmr: rd('Tornado GMR', M, false, 0.75, 60, 'liquid', GLASS, 120, null, null), elm2032: rd('EL/M-2032', M, true, 0.55, 6, 'air', GLASS, 120, 90, 5),
  // 苏联、俄罗斯
  srd: rd('SRD-5M', G, false, 0.2, 7, 'air', CONE, 18, 3, 5), rp9: rd('RP-9U', M, false, 0.45, 100, 'air', CONE, 60, 15, 5), rp22: rd('RP-22 Sapfir-21', M, false, 0.55, 100, 'air', CONE, 60, 22, 5),
  taifun: rd('Taifun-M', M, false, 0.85, 200, 'air', GLASS, 120, 40, 5), smerch: rd('RP-S Smerch', M, false, 1.0, 500, 'liquid', GLASS, 120, 45, 10), n003: rd('Sapfir-23ML (N003)', M, true, 0.8, 60, 'liquid', GLASS, 120, 65, 5, 'https://en.wikipedia.org/wiki/RP-23_Sapfir'),
  n005: rd('Sapfir-25 (N005)', M, true, 1.0, 100, 'liquid', GLASS, 112, 80, 10), gmr2: rd('Orion-A', M, false, 0.9, 100, 'liquid', GLASS, 90, null, null), n019: rd('N019 Rubin', M, true, 0.67, 5, 'liquid', GLASS, 130, 70, 3),
  n001: rd('N001 Mech', M, true, 1.07, 4, 'liquid', GLASS, 120, 90, 3, FLANKER), n011m: rd('N011M Bars', P, true, 0.9, 5, 'liquid', GLASS, 140, 140, 5, FLANKER), n035: rd('N035 Irbis', P, true, 0.9, 20, 'liquid', GLASS, 180, 350, 3, FLANKER),
  v004: rd('V004', P, true, 0.95, 15, 'liquid', GLASS, 120, 120, 3), zaslonm: rd('Zaslon-M', P, true, 1.4, 10, 'liquid', GLASS, 140, 280, 16), n036: rd('N036 Byelka', A, true, 0.9, 18, 'liquid', FSS, 180, null, null),
  n014: rd('N014', P, true, 0.9, 10, 'liquid', GLASS, 130, null, null), n011plan: rd('N011（计划）', P, true, 0.96, 8, 'liquid', GLASS, 140, null, null),
  // 中国、韩国
  klj3: rd('1473 型（KLJ-3）', M, true, 0.6, 6, 'liquid', GLASS, 120, null, null), klj1474: rd('1474 型', M, true, 0.95, 8, 'liquid', GLASS, 120, null, null), klj7a: rd('KLJ-7A', A, true, 0.6, 10, 'liquid', GLASS, 120, 170, 5),
  j16aesa: rd('歼-16 有源相控阵', A, true, 0.9, 18, 'liquid', GLASS, 120, null, null), klj5: rd('1475 型（KLJ-5）', A, true, 0.9, 20, 'liquid', FSS, 140, null, null), j35aesa: rd('歼-35 有源相控阵', A, true, 0.7, 15, 'liquid', FSS, 140, null, null),
  kf21aesa: rd('KF-21 有源相控阵', A, true, 0.7, 14, 'liquid', GLASS, 140, null, null),
};

/**
 * 一行一架：id、英文名、中文名、国家、首飞、服役、状态（s 服役，p 原型）、代次、[空重, 最大起飞重量, 油量, 最大马赫, 过载]、
 * 这五个数哪些有来源（s）哪些是估计（e）、维基条目、升限、不开加力的马赫数、雷达、有没有红外搜索、装数据链的年份、
 * 反射面积 [收起, 弹舱打开, 外挂]（没有弹舱的只写一个）、减速伞、着舰钩、用过的空空导弹、说明
 */
function a(id: string, name: string, nameZh: string, nation: string, firstFlight: number, inService: number | null, st: 's' | 'p', gen: Generation, n: number[], from: string, page: string,
  ceiling: number, dry: number, radar: RadarData | null, irst: number, datalinkYear: number | null, rcs: (number | null)[], chute: number, hook: number, aams: string, note?: string): AirHistory {
  const w = (i: number): Sourced => (from[i] === 's' && page ? { v: n[i], src: WIKI + page } : est(n[i], page ? `按 ${WIKI + page} 里相近型号估` : COMMON));
  const sig = (v: number | null | undefined) => (v === null || v === undefined ? null : est(v, '官方没有公布，按公开文章里常见的量级估'));
  return {
    id, name, nameZh, nation, firstFlight, inService, status: st === 's' ? 'service' : 'prototype', era: eraOf(inService ?? firstFlight), gen,
    emptyKg: w(0), maxTakeoffKg: w(1), fuelKg: w(2), maxMach: w(3), gLimit: w(4), ceilingM: est(ceiling), dryMach: est(dry), radar, irst: !!irst, datalinkYear,
    rcs: { clean: sig(rcs[0])!, bayOpen: sig(rcs[1]), external: sig(rcs[2]) }, dragChute: !!chute, carrierHook: !!hook, aams: aams ? aams.split(' ') : [], note,
  };
}

export const AIR_HISTORY: AirHistory[] = [
 a('f22', 'F-22 Raptor', 'F-22 猛禽', 'usa', 1997, 2005, 's', 5, [19700, 38000, 8200, 2.25, 9], 'sssss', 'Lockheed_Martin_F-22_Raptor', 19800, 1.7, R.apg77, 0, 2005, [0.0005, 0.05, 0.8], 0, 0, 'aim9m aim9x aim120c aim120'),
 a('f35a', 'F-35A Lightning II', 'F-35A 闪电II', 'usa', 2006, 2016, 's', 5, [13290, 31751, 8278, 1.6, 9], 'eeeee', '', 15240, 1.05, R.apg81, 1, 2016, [0.003, 0.08, 1], 0, 0, 'aim9x aim120c aim120'),
 a('f15ex', 'F-15EX Eagle II', 'F-15EX 鹰II', 'usa', 2021, 2021, 's', 4.5, [16103, 36741, 6150, 2.5, 9], 'sssss', 'Boeing_F-15EX_Eagle_II', 18290, 1.1, R.apg82, 1, 2021, [15], 0, 0, 'aim9x aim120c aim120'),
 a('f16c', 'F-16C Fighting Falcon (Block 50)', 'F-16C 战隼', 'usa', 1984, 1984, 's', 4, [8936, 16875, 3175, 2, 9], 'sssss', 'General_Dynamics_F-16_Fighting_Falcon', 15240, 1.05, R.apg68, 0, 1996, [3], 0, 0, 'aim9l aim9m aim9x aim120a aim120c aim120', '游戏里按 Block 50 算；早期批次只有 AIM-9'),
 a('fa18e', 'F/A-18E Super Hornet', 'F/A-18E 超级大黄蜂', 'usa', 1995, 1999, 's', 4.5, [14552, 29937, 6668, 1.8, 7.5], 'sssss', 'Boeing_F/A-18E/F_Super_Hornet', 15940, 1.0, R.apg79, 0, 1999, [1], 0, 1, 'aim9m aim9x aim120c aim120 aim174', '早期批次用机械扫描的 APG-73'),
 a('f14d', 'F-14D Tomcat', 'F-14D 雄猫', 'usa', 1990, 1991, 's', 4, [18951, 33725, 7350, 2.34, 7.5], 'sssss', 'Grumman_F-14_Tomcat', 16150, 1.05, R.apg71, 1, 1991, [12], 0, 1, 'aim9m aim7 aim54'),
 a('typhoon', 'Eurofighter Typhoon', '欧洲战斗机 台风', 'europe', 1994, 2003, 's', 4.5, [10995, 23000, 4996, 2, 9], 'eeeee', '', 16760, 1.2, R.captor, 1, 2003, [0.8], 0, 0, 'irist asraam aim9l aim120a aim120c meteor'),
 a('rafale', 'Rafale M', '阵风 M', 'france', 1991, 2001, 's', 4.5, [10600, 24500, 4700, 1.8, 9], 'ssses', 'Dassault_Rafale', 15240, 1.15, R.rbe2, 1, 2004, [0.7], 0, 1, 'magic micair micaem meteor'),
 a('gripen', 'JAS 39C Gripen', 'JAS 39 鹰狮', 'sweden', 1988, 1996, 's', 4, [6800, 14000, 2340, 2, 9], 'sssss', 'Saab_JAS_39_Gripen', 15240, 1.1, R.ps05, 0, 1997, [1.2], 0, 0, 'aim9l irist aim120a aim120c meteor', '按 C 型'),
 a('m2000', 'Mirage 2000-5', '幻影 2000-5', 'france', 1990, 1997, 's', 4, [7500, 17000, 3160, 2.2, 9], 'ssese', 'Dassault_Mirage_2000', 17060, 1.05, R.rdy, 0, 1997, [2], 1, 0, 'magic s530d micaem micair'),
 a('su57', 'Su-57', '苏-57', 'russia', 2010, 2020, 's', 5, [18500, 34000, 9700, 2, 9], 'sssss', 'Sukhoi_Su-57', 20000, 1.3, R.n036, 1, 2020, [0.2, 0.6, 2], 1, 0, 'r73 r74 r77 r77m r37'),
 a('su35', 'Su-35S', '苏-35S', 'russia', 2008, 2014, 's', 4.5, [19000, 34500, 11500, 2.25, 9], 'sssss', 'Sukhoi_Su-35', 18000, 1.1, R.n035, 1, 2014, [5], 1, 0, 'r73 r74 r27r r27t r27er r27et r77 r77m r37'),
 a('mig31', 'MiG-31BM', '米格-31BM', 'russia', 2005, 2011, 's', 4, [21820, 46200, 16130, 2.83, 5], 'sssss', 'Mikoyan_MiG-31', 20600, 1.0, R.zaslonm, 1, 1981, [15], 1, 0, 'r60m r73 r40t r33 r77 r37', '原型 1975 年首飞，BM 是现代化改型'),
 a('j20', 'J-20', '歼-20', 'china', 2011, 2017, 's', 5, [17000, 37000, 12000, 2, 9], 'sssss', 'Chengdu_J-20', 20000, 1.3, R.klj5, 1, 2017, [0.05, 0.3, 1.2], 0, 0, 'pl10 pl15'),
 a('j16', 'J-16', '歼-16', 'china', 2011, 2015, 's', 4.5, [18700, 35000, 9800, 2, 9], 'ssess', 'Shenyang_J-16', 17300, 1.05, R.j16aesa, 1, 2015, [6], 1, 0, 'pl8 pl10 pl12 pl15 pl17'),
 a('j10c', 'J-10C', '歼-10C', 'china', 2013, 2018, 's', 4.5, [9750, 19277, 4950, 1.8, 9], 'eeese', 'Chengdu_J-10', 18000, 1.05, R.klj7a, 1, 2018, [1.5], 1, 0, 'pl8 pl10 pl15', '按手写计划不用 PL-12；维基百科说真机也能挂'),
 a('su34', 'Su-34', '苏-34', 'russia', 1990, 2014, 's', 4.5, [22500, 45100, 12100, 1.8, 7], 'sssse', 'Sukhoi_Su-34', 15000, 1.0, R.v004, 0, 2014, [8], 1, 0, 'r73 r27r r27er r77'),
 a('f4e', 'F-4E Phantom II', 'F-4E 鬼怪II', 'usa', 1967, 1967, 's', 3, [13757, 28030, 5879, 2.23, 7.33], 'sssee', 'McDonnell_Douglas_F-4_Phantom_II', 18300, 0.95, R.apq120, 0, null, [8], 1, 0, 'aim9b aim9j aim9p aim9l aim7e aim7f aim7'),
 a('t4', 'Sukhoi T-4', '苏霍伊 T-4', 'russia', 1972, null, 'p', null, [55600, 135000, 57000, 1.3, 3], 'ssese', 'Sukhoi_T-4', 20000, 1.0, null, 0, null, [20], 1, 0, '', '只飞过 10 次的原型机，载弹能力没有测过；1974 年停飞，1975 年取消'),
 a('h6k', 'H-6K', '轰-6K', 'china', 2007, 2009, 's', null, [37200, 95000, 34000, 0.86, 2.5], 'sseee', 'Xian_H-6', 13000, 0.8, null, 0, 2009, [60], 1, 0, '', '导航和对地雷达不算空战雷达'),
 a('h6n', 'H-6N', '轰-6N', 'china', 2016, 2019, 's', null, [38000, 95000, 34000, 0.86, 2.5], 'eseee', 'Xian_H-6', 13000, 0.8, null, 0, 2019, [60], 1, 0, ''),
 a('tu22m', 'Tu-22M3', '图-22M3', 'russia', 1977, 1983, 's', null, [58000, 126000, 54000, 1.88, 2.5], 'sssse', 'Tupolev_Tu-22M', 13300, 0.95, null, 0, null, [40], 1, 0, '', '尾炮瞄准雷达不算'),
 a('b1a', 'B-1A Lancer', 'B-1A', 'usa', 1974, null, 'p', null, [79800, 179170, 88000, 2.22, 3], 'eeeee', 'Rockwell_B-1_Lancer', 18000, 0.95, null, 0, null, [10], 0, 0, '', '只造了 4 架，1977 年取消，后来改成 B-1B'),
 a('b1b', 'B-1B Lancer', 'B-1B 枪骑兵', 'usa', 1983, 1986, 's', null, [87090, 216364, 120000, 1.25, 3], 'ssese', 'Rockwell_B-1_Lancer', 18000, 0.95, null, 0, 2006, [1.5, 4, null], 0, 0, ''),
 a('b2', 'B-2 Spirit', 'B-2 幽灵', 'usa', 1989, 1997, 's', null, [71700, 170600, 75750, 0.95, 2.5], 'sssse', 'Northrop_B-2_Spirit', 15200, 0.95, null, 0, 1997, [0.0005, 0.1, null], 0, 0, ''),
 a('b21', 'B-21 Raider', 'B-21 突袭者', 'usa', 2023, null, 'p', null, [31751, 81647, 40000, 0.85, 2.5], 'eeeee', 'Northrop_Grumman_B-21_Raider', 15200, 0.85, null, 0, 2023, [0.0003, 0.08, null], 0, 0, '', '还在试飞，数据多是估计'),
 a('meteorf8', 'Gloster Meteor F.8', '流星 F.8', 'uk', 1948, 1950, 's', 1, [4846, 7121, 1180, 0.82, 6], 'sseee', 'Gloster_Meteor', 13100, 0.82, null, 0, null, [6], 0, 0, ''),
 a('mirage3c', 'Mirage IIIC', '幻影 IIIC', 'france', 1960, 1961, 's', 2, [6575, 12700, 2550, 2, 7], 'eeeee', 'Dassault_Mirage_III', 17000, 0.95, R.cyrano, 0, null, [3], 1, 0, 'aim9b r530 magic1'),
 a('j35', 'J-35', '歼-35', 'china', 2012, 2025, 's', 5, [13000, 28000, 6500, 1.8, 9], 'esess', 'Shenyang_J-35', 16000, 1.0, R.j35aesa, 1, 2025, [0.03, 0.2, 1], 0, 1, 'pl10 pl15'),
 a('f16a', 'F-16A Fighting Falcon', 'F-16A 战隼', 'usa', 1976, 1979, 's', 4, [7070, 15000, 3160, 2, 9], 'eeess', 'General_Dynamics_F-16_Fighting_Falcon', 15240, 1.0, R.apg66, 0, null, [4], 0, 0, 'aim9j aim9p aim9l aim9m'),
 a('f16b', 'F-16B Fighting Falcon', 'F-16B 战隼', 'usa', 1977, 1979, 's', 4, [7430, 15000, 2700, 2, 9], 'eeeee', '', 15240, 1.0, R.apg66, 0, null, [4], 0, 0, 'aim9j aim9p aim9l aim9m'),
 a('f16d', 'F-16D Fighting Falcon (Block 50)', 'F-16D 战隼', 'usa', 1984, 1984, 's', 4, [9200, 16875, 2700, 2, 9], 'eeeee', '', 15240, 1.0, R.apg68, 0, 1996, [3], 0, 0, 'aim9l aim9m aim9x aim120a aim120c aim120'),
 a('f15a', 'F-15A Eagle', 'F-15A 鹰', 'usa', 1972, 1976, 's', 4, [12700, 25400, 5260, 2.5, 7.33], 'eeeee', '', 18300, 1.05, R.apg63, 0, 1981, [20], 0, 0, 'aim9j aim9p aim9l aim7e aim7f'),
 a('f15c', 'F-15C Eagle', 'F-15C 鹰', 'usa', 1979, 1979, 's', 4, [13154, 30844, 6103, 2.5, 9], 'sssss', 'McDonnell_Douglas_F-15_Eagle', 18300, 1.05, R.apg63v1, 0, 1995, [20], 0, 0, 'aim9l aim9m aim9x aim7f aim7 aim120a aim120c aim120'),
 a('f15e', 'F-15E Strike Eagle', 'F-15E 攻击鹰', 'usa', 1986, 1988, 's', 4.5, [15694, 36741, 5858, 2.5, 9], 'sssss', 'McDonnell_Douglas_F-15E_Strike_Eagle', 18290, 1.0, R.apg70, 0, 1995, [18], 0, 0, 'aim9l aim9m aim9x aim7 aim120a aim120c aim120'),
 a('su27', 'Su-27S', '苏-27S', 'russia', 1977, 1985, 's', 4, [16380, 33000, 9400, 2.35, 9], 'sssss', 'Sukhoi_Su-27', 18500, 1.05, R.n001, 1, 1985, [15], 1, 0, 'r73 r27r r27t r27er r27et'),
 a('su27ub', 'Su-27UB', '苏-27UB', 'russia', 1985, 1986, 's', 4, [17500, 30500, 9400, 2, 9], 'eeeee', '', 17250, 1.05, R.n001, 1, 1985, [15], 1, 0, 'r73 r27r r27t r27er r27et'),
 a('su30sm', 'Su-30SM', '苏-30SM', 'russia', 2012, 2013, 's', 4.5, [18400, 38800, 9640, 2, 9], 'sssss', 'Sukhoi_Su-30MKI', 17300, 1.05, R.n011m, 1, 2013, [8], 1, 0, 'r73 r74 r27r r27t r27er r27et r77'),
 a('su33', 'Su-33', '苏-33', 'russia', 1987, 1998, 's', 4, [18400, 33000, 9500, 2.17, 8], 'sssss', 'Sukhoi_Su-33', 17000, 1.0, R.n001, 1, 1998, [12], 1, 1, 'r73 r27r r27t r27er r27et'),
 a('j11b', 'J-11B', '歼-11B', 'china', 2004, 2007, 's', 4, [16800, 33000, 9400, 2.35, 9], 'essss', 'Shenyang_J-11', 18500, 1.05, R.klj1474, 1, 2007, [12], 1, 0, 'pl8 pl12'),
 a('j15', 'J-15', '歼-15', 'china', 2009, 2013, 's', 4, [17500, 33000, 9800, 2.17, 8], 'sssss', 'Shenyang_J-15', 17500, 1.0, R.klj1474, 1, 2013, [10], 1, 1, 'pl8 pl12'),
 a('mig29', 'MiG-29 (9.12)', '米格-29', 'russia', 1977, 1983, 's', 4, [10900, 18500, 3500, 2.25, 9], 'eeeee', '', 18000, 1.05, R.n019, 1, 1983, [5], 1, 0, 'r60m r73 r27r r27t'),
 a('mig21', 'MiG-21bis', '米格-21bis', 'russia', 1971, 1972, 's', 3, [5350, 9800, 2280, 2.05, 8.5], 'esese', 'Mikoyan-Gurevich_MiG-21', 17500, 0.95, R.rp22, 0, null, [3], 1, 0, 'r3s r3r r13m r60 r60m'),
 a('su25', 'Su-25', '苏-25', 'russia', 1975, 1981, 's', null, [9800, 19300, 2500, 0.79, 6.5], 'ssess', 'Sukhoi_Su-25', 7000, 0.79, null, 0, null, [8], 1, 0, 'r60 r60m'),
 a('a10', 'A-10C Thunderbolt II', 'A-10C 雷电II', 'usa', 2005, 2007, 's', null, [11321, 20865, 4990, 0.58, 7.33], 'sssse', 'Fairchild_Republic_A-10_Thunderbolt_II', 13700, 0.58, null, 0, 2007, [10], 0, 0, 'aim9l aim9m', 'A 型 1972 年首飞、1977 年服役'),
 a('av8b', 'AV-8B Harrier II', 'AV-8B 鹞II', 'usa', 1978, 1985, 's', null, [6340, 14100, 3519, 0.9, 8], 'ssese', 'McDonnell_Douglas_AV-8B_Harrier_II', 15000, 0.9, null, 0, null, [3], 0, 0, 'aim9l aim9m', '基本型没有空战雷达，AV-8B+ 才有 APG-65'),
 a('tornado', 'Tornado IDS', '狂风 IDS', 'europe', 1974, 1980, 's', null, [13890, 27215, 6350, 2.2, 7.5], 'sssse', 'Panavia_Tornado', 15240, 0.95, R.gmr, 0, null, [8], 0, 0, 'aim9l aim9m', '雷达主要看地面和做地形跟随'),
 a('f117', 'F-117A Nighthawk', 'F-117A 夜鹰', 'usa', 1981, 1983, 's', null, [13381, 23814, 5500, 0.92, 6], 'ssese', 'Lockheed_F-117_Nighthawk', 13700, 0.92, null, 0, null, [0.003, 0.05, null], 1, 0, '', '真机没有雷达，也不带空空弹'),
 a('f5e', 'F-5E Tiger II', 'F-5E 虎II', 'usa', 1972, 1973, 's', 3, [4410, 11214, 2010, 1.6, 7.33], 'eseee', 'Northrop_F-5', 15800, 0.98, R.apq159, 0, null, [2], 1, 0, 'aim9b aim9j aim9p'),
 a('viggen', 'Saab AJ 37 Viggen', '萨博 AJ 37 雷式', 'sweden', 1967, 1971, 's', 3, [9500, 19274, 4000, 2.1, 7], 'ssese', 'Saab_37_Viggen', 18000, 0.97, R.ps37, 0, 1971, [6], 0, 0, 'aim9b aim9j aim9l', '雷达主要用来对海对地'),
 a('kf21', 'KF-21 Boramae', 'KF-21 猎鹰', 'korea', 2022, 2026, 's', 4.5, [11800, 25400, 5400, 1.8, 9], 'sssse', 'KAI_KF-21_Boramae', 16700, 1.05, R.kf21aesa, 1, 2026, [0.5], 0, 0, 'irist meteor'),
 a('mig15', 'MiG-15bis', '米格-15bis', 'russia', 1949, 1950, 's', 1, [3681, 6105, 1170, 0.92, 8], 'ssese', 'Mikoyan-Gurevich_MiG-15', 15500, 0.92, null, 0, null, [3], 0, 0, ''),
 a('mig17', 'MiG-17F', '米格-17F', 'russia', 1951, 1952, 's', 1, [3930, 6069, 1170, 1, 8], 'ssese', 'Mikoyan-Gurevich_MiG-17', 16600, 0.98, R.srd, 0, null, [3], 0, 0, ''),
 a('mig19', 'MiG-19S', '米格-19S', 'russia', 1954, 1955, 's', 2, [5447, 8832, 1800, 1.35, 8], 'ssese', 'Mikoyan-Gurevich_MiG-19', 17500, 0.98, R.srd, 0, null, [4], 1, 0, '', 'S 型只有机炮，PM 型才挂 K-5'),
 a('mig23', 'MiG-23ML', '米格-23ML', 'russia', 1974, 1974, 's', 3, [10200, 17800, 4300, 2.35, 8.5], 'ssess', 'Mikoyan-Gurevich_MiG-23', 18500, 0.98, R.n003, 1, 1974, [5], 1, 0, 'r60 r60m r23r r23t r24r r24t'),
 a('mig25', 'MiG-25PD', '米格-25PD', 'russia', 1978, 1979, 's', 3, [20000, 36720, 14570, 2.83, 4.5], 'sssss', 'Mikoyan-Gurevich_MiG-25', 20700, 0.98, R.n005, 1, 1979, [15], 1, 0, 'r60 r60m r40r r40t'),
 a('mig27', 'MiG-27K', '米格-27K', 'russia', 1974, 1977, 's', null, [11908, 20670, 4560, 1.7, 7], 'ssese', 'Mikoyan_MiG-27', 14000, 0.95, null, 0, null, [6], 1, 0, 'r3s r60 r60m', '没有空战雷达，只有激光测距'),
 a('su7', 'Su-7BKL', '苏-7BKL', 'russia', 1955, 1965, 's', 2, [8937, 15210, 2940, 1.6, 7], 'ssese', 'Sukhoi_Su-7', 17600, 0.95, R.srd, 0, null, [6], 1, 0, 'r3s'),
 a('su9', 'Su-9', '苏-9', 'russia', 1956, 1959, 's', 2, [8620, 13500, 3200, 1.8, 7], 'ssese', 'Sukhoi_Su-9', 16700, 0.95, R.rp9, 0, null, [5], 1, 0, 'rs2us'),
 a('su15', 'Su-15TM', '苏-15TM', 'russia', 1971, 1974, 's', 3, [10874, 17900, 5600, 2.1, 6.5], 'ssese', 'Sukhoi_Su-15', 18100, 0.95, R.taifun, 0, 1974, [6], 1, 0, 'r60 r60m r98r r98t'),
 a('su17', 'Su-17M4', '苏-17M4', 'russia', 1980, 1983, 's', null, [12160, 19430, 3770, 1.75, 7], 'ssese', 'Sukhoi_Su-17', 14200, 0.95, null, 0, null, [6], 1, 0, 'r60 r60m'),
 a('su24', 'Su-24M', '苏-24M', 'russia', 1977, 1983, 's', null, [22300, 39700, 11100, 1.6, 6.5], 'sssse', 'Sukhoi_Su-24', 11000, 0.95, R.gmr2, 0, null, [10], 1, 0, 'r60 r60m', '雷达看地面和做地形跟随'),
 a('yak38', 'Yak-38', '雅克-38', 'russia', 1971, 1976, 's', null, [7385, 11300, 2900, 0.95, 5], 'ssese', 'Yakovlev_Yak-38', 11000, 0.95, R.srd, 0, null, [4], 0, 0, 'r60 r60m'),
 a('tu128', 'Tu-128', '图-128', 'russia', 1961, 1965, 's', 2, [25960, 43700, 13000, 1.6, 3], 'ssese', 'Tupolev_Tu-128', 15600, 0.95, R.smerch, 0, 1965, [25], 1, 0, 'r4r r4t'),
 a('mig144', 'MiG 1.44', '米格 1.44', 'russia', 2000, null, 'p', 5, [18000, 35000, 9000, 2.6, 9], 'eeeee', 'Mikoyan_Project_1.44', 17000, 1.2, R.n014, 0, null, [0.5, 1, 2.5], 1, 0, 'r73 r77e', '只有一架验证机，飞过两次；雷达按计划方案填'),
 a('su47', 'Su-47 Berkut', '苏-47 金雕', 'russia', 1997, null, 'p', 4.5, [16375, 35000, 9000, 1.65, 9], 'ssese', 'Sukhoi_Su-47', 18000, 1.1, R.n011plan, 0, null, [2], 1, 0, 'r73 r77e', '只有一架前掠翼验证机，没有服役；雷达按计划方案填，验证机上没装'),
 a('f86', 'F-86F Sabre', 'F-86F 佩刀', 'usa', 1952, 1952, 's', 1, [5046, 8230, 1650, 0.92, 7.3], 'ssese', 'North_American_F-86_Sabre', 15100, 0.92, R.apg30, 0, null, [4], 0, 0, 'aim9b'),
 a('f100', 'F-100D Super Sabre', 'F-100D 超级佩刀', 'usa', 1956, 1956, 's', 2, [9525, 15800, 4500, 1.3, 7.3], 'ssese', 'North_American_F-100_Super_Sabre', 15000, 0.95, R.apg30, 0, null, [6], 1, 0, 'aim9b aim9e'),
 a('f101', 'F-101B Voodoo', 'F-101B 巫毒', 'usa', 1957, 1959, 's', 2, [13141, 23768, 8000, 1.72, 6.3], 'ssese', 'McDonnell_F-101_Voodoo', 16700, 0.95, R.mg13, 1, 1959, [15], 1, 0, 'aim4a aim4d aim4g'),
 a('f102', 'F-102A Delta Dagger', 'F-102A 三角剑', 'usa', 1953, 1956, 's', 2, [8777, 14300, 4000, 1.25, 6], 'ssese', 'Convair_F-102_Delta_Dagger', 16300, 0.95, R.mg10, 1, 1956, [8], 1, 0, 'aim4a aim4d aim4f aim4g'),
 a('f104', 'F-104G Starfighter', 'F-104G 星式', 'usa', 1960, 1961, 's', 2, [6350, 13170, 2650, 2, 7.3], 'ssese', 'Lockheed_F-104_Starfighter', 15000, 0.95, R.nasarr, 1, null, [3], 1, 0, 'aim9b aim9j aim9p aim9l'),
 a('f105', 'F-105D Thunderchief', 'F-105D 雷公', 'usa', 1959, 1960, 's', 2, [12470, 23834, 4700, 2.08, 8.67], 'ssess', 'Republic_F-105_Thunderchief', 14800, 0.95, R.r14, 0, null, [12], 1, 0, 'aim9b aim9e aim9j'),
 a('f106', 'F-106A Delta Dart', 'F-106A 三角标枪', 'usa', 1956, 1959, 's', 3, [11077, 15670, 4500, 2.31, 6], 'ssese', 'Convair_F-106_Delta_Dart', 17400, 0.98, R.ma1, 1, 1959, [8], 1, 0, 'aim4f aim4g'),
 a('f111', 'F-111F Aardvark', 'F-111F 土豚', 'usa', 1971, 1972, 's', null, [21537, 45360, 14500, 2.5, 7.33], 'ssess', 'General_Dynamics_F-111_Aardvark', 17300, 0.95, R.apq161, 0, null, [12], 0, 0, 'aim9b aim9p aim9l', '雷达主要看地面'),
 a('f8', 'F-8E Crusader', 'F-8E 十字军', 'usa', 1961, 1962, 's', 2, [7956, 15420, 5100, 1.86, 6.4], 'ssese', 'Vought_F-8_Crusader', 17700, 0.98, R.apq94, 1, null, [8], 0, 1, 'aim9b aim9d'),
 a('a4', 'A-4E Skyhawk', 'A-4E 天鹰', 'usa', 1961, 1962, 's', null, [4469, 11113, 2120, 0.88, 8], 'ssese', 'Douglas_A-4_Skyhawk', 12900, 0.88, R.apg53, 0, null, [4], 0, 1, 'aim9b'),
 a('a6', 'A-6E Intruder', 'A-6E 入侵者', 'usa', 1970, 1971, 's', null, [12525, 27397, 7230, 0.85, 6.5], 'ssese', 'Grumman_A-6_Intruder', 12900, 0.85, null, 0, null, [12], 0, 1, 'aim9l aim9m', '雷达只看地面'),
 a('a7', 'A-7E Corsair II', 'A-7E 海盗II', 'usa', 1968, 1970, 's', null, [8676, 19050, 4500, 0.92, 7], 'ssese', 'LTV_A-7_Corsair_II', 12800, 0.92, null, 0, null, [8], 0, 1, 'aim9d aim9l aim9m', '雷达只看地面'),
 a('yf12', 'YF-12A', 'YF-12A', 'usa', 1963, null, 'p', 3, [27604, 57600, 36000, 3.2, 3], 'ssese', 'Lockheed_YF-12', 25900, 0.95, R.asg18, 1, null, [10], 1, 0, 'aim47', '三架截击机原型，没有服役'),
 a('yf23', 'YF-23', 'YF-23 黑寡妇II', 'usa', 1990, null, 'p', 5, [13100, 29000, 8000, 2.2, 7], 'eeeee', 'Northrop_YF-23', 19800, 1.6, R.apg77, 0, null, [0.0005, 0.05, 0.8], 1, 0, 'aim9m aim120a', '输给 F-22 的原型机，造了两架；真机没装雷达，按竞标方案填'),
 a('f20', 'F-20 Tigershark', 'F-20 虎鲨', 'usa', 1982, null, 'p', 4, [5089, 12474, 2030, 2, 9], 'ssess', 'Northrop_F-20_Tigershark', 16800, 1.0, R.apg67, 0, null, [2], 1, 0, 'aim9l aim9p aim7f', '造了三架，没有卖出'),
 a('j10a', 'J-10A', '歼-10A', 'china', 1998, 2004, 's', 4, [9750, 19277, 4950, 1.8, 9], 'eeeee', 'Chengdu_J-10', 18000, 1.0, R.klj3, 0, 2004, [2.5], 1, 0, 'pl8 pl11 pl12'),
 a('tejas', 'HAL Tejas Mk 1', '光辉 Mk 1', 'india', 2001, 2016, 's', 4, [6560, 13500, 2458, 1.6, 8], 'eeeee', 'HAL_Tejas', 15240, 1.0, R.elm2032, 0, 2016, [1], 1, 0, 'r73 python5 derby astra'),
 a('b52h', 'B-52H Stratofortress', 'B-52H', 'usa', 1960, 1961, 's', null, [83250, 221323, 141610, 0.86, 2], 'eeeee', 'Boeing_B-52_Stratofortress', 15000, 0.84, null, 0, 2015, [100], 1, 0, ''),
 a('xb70', 'XB-70 Valkyrie', 'XB-70 女武神', 'usa', 1964, null, 'p', null, [115030, 245847, 136000, 3.1, 2.5], 'eeeee', 'North_American_XB-70_Valkyrie', 23600, 0.95, null, 0, null, [40], 1, 0, '', '造了两架的三倍音速试验机，1966 年一架相撞坠毁'),
 a('f35c', 'F-35C Lightning II', 'F-35C 闪电II', 'usa', 2010, 2019, 's', 5, [15686, 31751, 8958, 1.6, 7.5], 'eeeee', 'Lockheed_Martin_F-35_Lightning_II', 15240, 1.05, R.apg81, 1, 2019, [0.003, 0.08, 1], 0, 1, 'aim9x aim120c aim120'),
];

/** 按 id 查，没有就是 undefined（虚构的教练机、无人机都查不到） */
export const HISTORY_BY_ID: Readonly<Record<string, AirHistory>> = Object.fromEntries(AIR_HISTORY.map((x) => [x.id, x]));
