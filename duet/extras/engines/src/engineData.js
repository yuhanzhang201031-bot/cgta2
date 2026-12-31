// 钢铁前线 · 50 架飞机发动机与重量数据（公开资料 + 标注的估算）
// Steel Horizon — engine & mass data for the 50 aircraft.
//
// Units: thrust kN per engine (sea level, static, uninstalled as published),
// masses kg. `ab: null` = no afterburner. `est` lists the fields that are my
// estimates (not a published figure). `src` is where the published numbers
// were checked on 2026-12-19 (W: = English Wikipedia article title).
// `payload` (满弹) is always an estimate: a typical full combat load for the
// game, capped later so that the total never exceeds MTOW.
//
// tvc.type: 'none' | '2d' (pitch only, rectangular) | 'canted' (one plane per
// nozzle, axes canted outward so differential deflection gives roll/yaw) |
// 'swivel' (Pegasus four-nozzle vectored thrust).
// sm: supermaneuver class used by supermaneuver.js
//   'tvc'   thrust-vectoring post-stall (controlled to very high AoA)
//   'aero'  aerodynamic high-AoA airframe, cobra-capable when light, no TVC
//   'hialpha' good high-AoA handling but FCS / airframe keeps it below ~50°
//   'fcs'   flight control system limits AoA (~25–35°)
//   'heavy' bombers / attackers: no post-stall
//   'viff'  vectoring in forward flight (Harrier)

export const ENGINE_CLASSES = {
  // a/b: density exponent and ram factor (T ∝ σ^a·(1+b·M)), for dry and wet.
  // spool: idle→MIL seconds; abLight: s to light AB; curve: throttle exponent;
  // idle: idle thrust as fraction of MIL; abMin: min-AB thrust / MIL.
  centrifugal: { label: '离心式涡喷（无加力）', dryA: .9,  dryB: -.12, wetA: 0, wetB: 0,  mmax: .85, spool: 11, abLight: 0,   curve: 2.4, idle: .06, abMin: 0,    diamonds: false },
  turbojet:    { label: '轴流涡喷（加力）',     dryA: .8,  dryB: .18,  wetA: .7, wetB: .62, mmax: 2.3, spool: 6.5, abLight: 1.3, curve: 2.1, idle: .05, abMin: 1.18, diamonds: true },
  turbojet_dry:{ label: '轴流涡喷（无加力）',   dryA: .8,  dryB: .1,   wetA: 0, wetB: 0,  mmax: 1.0, spool: 7,   abLight: 0,   curve: 2.0, idle: .05, abMin: 0,    diamonds: false },
  lbtf_ab:     { label: '小涵道加力涡扇',       dryA: .78, dryB: .12,  wetA: .7, wetB: .55, mmax: 2.2, spool: 4.5, abLight: .8,  curve: 1.6, idle: .045, abMin: 1.12, diamonds: true },
  lbtf_ab_hm:  { label: '高马赫加力涡扇',       dryA: .78, dryB: .16,  wetA: .68, wetB: .66, mmax: 2.9, spool: 5.5, abLight: 1.0, curve: 1.7, idle: .045, abMin: 1.15, diamonds: true },
  fadec_ab:    { label: '数控小涵道加力涡扇',   dryA: .76, dryB: .13,  wetA: .7, wetB: .55, mmax: 2.2, spool: 3.8, abLight: .6,  curve: 1.4, idle: .04, abMin: 1.1,  diamonds: true },
  lbtf_dry:    { label: '小涵道涡扇（无加力）', dryA: .8,  dryB: -.05, wetA: 0, wetB: 0,  mmax: 1.0, spool: 4.5, abLight: 0,   curve: 1.5, idle: .05, abMin: 0,    diamonds: false },
  mbtf:        { label: '中涵道涡扇（无加力）', dryA: .85, dryB: -.3,  wetA: 0, wetB: 0,  mmax: .95, spool: 7.5, abLight: 0,   curve: 1.35, idle: .06, abMin: 0,   diamonds: false },
  hbtf:        { label: '大涵道涡扇（无加力）', dryA: .9,  dryB: -.5,  wetA: 0, wetB: 0,  mmax: .8,  spool: 7,   abLight: 0,   curve: 1.3, idle: .07, abMin: 0,    diamonds: false },
  pegasus:     { label: '推力转向涡扇（四喷口）', dryA: .82, dryB: -.25, wetA: 0, wetB: 0, mmax: .95, spool: 3.2, abLight: 0,   curve: 1.4, idle: .06, abMin: 0,    diamonds: false },
};

const W = t => `W:${t}`;
const T = (type, pitch = 0, yaw = 0, rate = 0, cant = 0) => ({ type, pitch, yaw, rate, cant });
const NONE = T('none');

// prettier-ignore
export const AIRCRAFT = [
 { no: 1, id: 'f22', name: 'F-22 Raptor', eng: 'P&W F119-PW-100', n: 2, cls: 'fadec_ab', dry: 116, ab: 156, empty: 19700, gross: 29410, mtow: 38000, fuel: 8200, crew: 1, payload: 1600, g: 9, mach: 2.25,
   tvc: T('2d', 20, 0, 45), sm: 'tvc', nozzle: '2d', stages: [3, 6, 1, 1], blades: 66, src: [W('Lockheed Martin F-22 Raptor'), W('Pratt & Whitney F119')], est: ['payload', 'tvc.rate'],
   note: '二维矩形喷口，只在俯仰面 ±20°。飞机条目推力 120/160 kN，发动机条目 116/156 kN（取发动机条目）。' },
 { no: 2, id: 'f35a', name: 'F-35A Lightning II', eng: 'P&W F135-PW-100', n: 1, cls: 'fadec_ab', dry: 125, ab: 191, empty: 13290, gross: 22470, mtow: 31751, fuel: 8278, crew: 1, payload: 2600, g: 9, mach: 1.6,
   tvc: NONE, sm: 'hialpha', nozzle: 'cd_serrated', stages: [3, 6, 1, 2], blades: 72, src: [W('Pratt & Whitney F135'), 'Lockheed Martin F-35A 资料页 (fg15-1280)'], est: ['empty', 'gross', 'mtow', 'payload'],
   note: 'F-35A 不带矢量（只有 F-35B 有三轴承转向喷口）。洛马资料页写 25,000/40,000 lbf，发动机条目 125/191 kN。' },
 { no: 3, id: 'f15ex', name: 'F-15EX Eagle II', eng: 'GE F110-GE-129', n: 2, cls: 'fadec_ab', dry: 76.3, ab: 131.2, empty: 16103, gross: 26000, mtow: 36741, fuel: 6150, crew: 2, payload: 4000, g: 9, mach: 2.5,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 9, 1, 2], blades: 70, src: [W('Boeing F-15EX Eagle II'), W('General Electric F110')], est: ['gross', 'payload'], note: '' },
 { no: 4, id: 'f16c', name: 'F-16C Fighting Falcon (Block 50)', eng: 'GE F110-GE-129', n: 1, cls: 'fadec_ab', dry: 76.3, ab: 131.2, empty: 8936, gross: 12000, mtow: 16875, fuel: 3175, crew: 1, payload: 2200, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 9, 1, 2], blades: 70, src: ['美国空军 F-16 资料页 (af.mil)', W('General Dynamics F-16 Fighting Falcon'), W('General Electric F110')], est: ['gross', 'payload'],
   note: 'Block 52 用 F100-PW-229（79.2/129.7 kN），推力差不多。' },
 { no: 5, id: 'fa18e', name: 'F/A-18E Super Hornet', eng: 'GE F414-GE-400', n: 2, cls: 'fadec_ab', dry: 58, ab: 98, empty: 14552, gross: 21320, mtow: 29937, fuel: 6668, crew: 1, payload: 3200, g: 7.5, mach: 1.8,
   tvc: NONE, sm: 'hialpha', nozzle: 'cd', stages: [3, 7, 1, 1], blades: 64, src: [W('Boeing F/A-18E/F Super Hornet')], est: ['payload'], note: '大迎角操纵好，有名的“落叶飘”机型，但没有矢量。' },
 { no: 6, id: 'f14d', name: 'F-14D Tomcat', eng: 'GE F110-GE-400', n: 2, cls: 'fadec_ab', dry: 72.7, ab: 119.9, empty: 18951, gross: 29070, mtow: 33725, fuel: 7350, crew: 2, payload: 3500, g: 7.5, mach: 2.34,
   tvc: NONE, sm: 'hialpha', nozzle: 'cd_long', stages: [3, 9, 1, 2], blades: 70, src: ['aerospaceweb.org F-14 数据页', W('Grumman F-14 Tomcat'), W('General Electric F110')], est: ['payload'],
   note: '设计过载 7.5 g（舰队常限 6.5 g）。最大速度 M2.34 是 F-14A 数字。' },
 { no: 7, id: 'typhoon', name: 'Eurofighter Typhoon', eng: 'Eurojet EJ200', n: 2, cls: 'fadec_ab', dry: 60, ab: 90, empty: 10995, gross: 16000, mtow: 23000, fuel: 4996, crew: 1, payload: 2400, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 5, 1, 1], blades: 60, src: ['milavia.net Typhoon 数据页', W('Eurojet EJ200')], est: ['gross', 'fuel', 'payload', 'mach'], note: '矢量喷口只是试验方案，没有服役。' },
 { no: 8, id: 'rafale', name: 'Rafale M', eng: 'Safran M88-2', n: 2, cls: 'fadec_ab', dry: 50, ab: 75, empty: 10600, gross: 15500, mtow: 24500, fuel: 4700, crew: 1, payload: 3000, g: 9, mach: 1.8,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 6, 1, 1], blades: 58, src: ['达索官网 Rafale 性能页', W('Dassault Rafale'), W('Snecma M88')], est: ['gross', 'payload', 'mach'],
   note: '官网空重“10 吨级”，舰载型约重 500 kg，取 10,600 kg。' },
 { no: 9, id: 'gripen', name: 'JAS 39C Gripen', eng: 'Volvo RM12', n: 1, cls: 'fadec_ab', dry: 54, ab: 80.5, empty: 6800, gross: 9500, mtow: 14000, fuel: 2340, crew: 1, payload: 1800, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 7, 1, 1], blades: 60, src: [W('Saab JAS 39 Gripen'), W('Volvo RM12')], est: ['gross', 'payload'], note: '按 C 型。E 型换 F414G，推力约多 20%。' },
 { no: 10, id: 'm2000', name: 'Mirage 2000-5', eng: 'Snecma M53-P2', n: 1, cls: 'lbtf_ab', dry: 64.3, ab: 95.1, empty: 7500, gross: 13800, mtow: 17000, fuel: 3160, crew: 1, payload: 2000, g: 9, mach: 2.2,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 5, 1, 1], blades: 62, src: [W('Dassault Mirage 2000')], est: ['fuel', 'payload', 'g'], note: '内油 3,950 升按 0.8 kg/L 换算。单转子涵道式发动机。' },
 { no: 11, id: 'su57', name: 'Su-57', eng: 'Saturn AL-41F1 (izd. 117)', n: 2, cls: 'fadec_ab', dry: 88.3, ab: 142.2, empty: 18500, gross: 26700, mtow: 34000, fuel: 9700, crew: 1, payload: 2400, g: 9, mach: 2.0,
   tvc: T('canted', 20, 20, 60, 32), sm: 'tvc', nozzle: 'tvc_round', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-57')], est: ['payload', 'tvc.pitch', 'tvc.yaw', 'tvc.rate', 'tvc.cant'],
   note: '每个喷口在一个平面内偏转，转轴外倾，差动可得俯仰/偏航/滚转。偏转角条目未写，按常见报道取 ±20°。应急状态 147.1 kN。' },
 { no: 12, id: 'su35', name: 'Su-35S', eng: 'Saturn AL-41F1S (izd. 117S)', n: 2, cls: 'fadec_ab', dry: 86.3, ab: 137.3, empty: 19000, gross: 25300, mtow: 34500, fuel: 11500, crew: 1, payload: 3200, g: 9, mach: 2.25,
   tvc: T('canted', 15, 15, 60, 32), sm: 'tvc', nozzle: 'tvc_round', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-35')], est: ['payload', 'tvc.pitch', 'tvc.yaw', 'tvc.rate', 'tvc.cant'],
   note: '条目给出推重比 1.13（半油）/0.92（满内油）。偏转角未给，按常见报道 ±15°。' },
 { no: 13, id: 'mig31', name: 'MiG-31BM', eng: 'Soloviev D-30F6', n: 2, cls: 'lbtf_ab_hm', dry: 93, ab: 152, empty: 21820, gross: 41000, mtow: 46200, fuel: 16130, crew: 2, payload: 2800, g: 5, mach: 2.83,
   tvc: NONE, sm: 'heavy', nozzle: 'cd_long', stages: [5, 10, 2, 2], blades: 74, src: [W('Mikoyan MiG-31')], est: ['payload'], note: '过载 5 g，转弯差但直线极快。' },
 { no: 14, id: 'j20', name: 'J-20', eng: 'WS-10C', n: 2, cls: 'fadec_ab', dry: 90, ab: 142, empty: 17000, gross: 25000, mtow: 37000, fuel: 12000, crew: 1, payload: 2000, g: 9, mach: 2.0,
   tvc: NONE, sm: 'hialpha', nozzle: 'cd_serrated', stages: [3, 9, 1, 1], blades: 66, src: [W('Chengdu J-20')], est: ['dry', 'payload'],
   note: '加力 142–147 kN 取下限。早期批次 AL-31FM2，后续 WS-15（约 162–180 kN）。带矢量的 J-20 只有零星报道，按无矢量处理。' },
 { no: 15, id: 'j16', name: 'J-16', eng: 'WS-10B', n: 2, cls: 'lbtf_ab', dry: 85, ab: 135, empty: 18700, gross: 25500, mtow: 35000, fuel: 9800, crew: 2, payload: 4500, g: 9, mach: 2.0,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [3, 9, 1, 1], blades: 66, src: [W('Shenyang J-16')], est: ['dry', 'gross', 'fuel', 'payload'], note: '空重来源 17,700–18,700 kg 不一，取上限。' },
 { no: 16, id: 'j10c', name: 'J-10C', eng: 'WS-10B', n: 1, cls: 'lbtf_ab', dry: 85, ab: 135, empty: 9750, gross: 14000, mtow: 19277, fuel: 4950, crew: 1, payload: 2500, g: 9, mach: 1.8,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 9, 1, 1], blades: 66, src: [W('Chengdu J-10')], est: ['dry', 'empty', 'mtow', 'fuel', 'payload', 'g'],
   note: '条目给 14,000 kg（未说明是哪种重量）和推重比 1.04。矢量验证机是 J-10B 改装，不是服役 J-10C。' },
 { no: 17, id: 'su34', name: 'Su-34', eng: 'Saturn AL-31FM1', n: 2, cls: 'lbtf_ab', dry: 79.4, ab: 132.4, empty: 22500, gross: 39000, mtow: 45100, fuel: 12100, crew: 2, payload: 6000, g: 7, mach: 1.8,
   tvc: NONE, sm: 'heavy', nozzle: 'cd', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-34'), W('Saturn AL-31')], est: ['dry', 'payload', 'g'], note: '条目写 +9 g，游戏原值 7，保持 7。' },
 { no: 18, id: 'f4e', name: 'F-4E Phantom II', eng: 'GE J79-GE-17', n: 2, cls: 'turbojet', dry: 52.8, ab: 80, empty: 13757, gross: 18824, mtow: 28030, fuel: 5879, crew: 2, payload: 3000, g: 7.33, mach: 2.23,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_iris', stages: [17, 0, 3, 0], blades: 76, src: [W('McDonnell Douglas F-4 Phantom II'), W('General Electric J79')], est: ['payload', 'g', 'mach'],
   note: '单转子涡喷，17 级压气机。低空大油门冒黑烟。' },
 { no: 19, id: 'j35', name: 'J-35', eng: 'WS-19', n: 2, cls: 'fadec_ab', dry: 72, ab: 116, empty: 13000, gross: 17500, mtow: 28000, fuel: 6500, crew: 1, payload: 2200, g: 9, mach: 1.8,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_serrated', stages: [3, 9, 1, 1], blades: 64, src: [W('Shenyang J-35')], est: ['dry', 'empty', 'fuel', 'payload'],
   note: '早期机用 WS-21（87–93 kN 加力），量产换 WS-19（约 110–116 kN）。条目“燃油 7,200 kg”未分内外，取 6,500 内油。' },
 { no: 20, id: 'f16a', name: 'F-16A Fighting Falcon', eng: 'P&W F100-PW-200', n: 1, cls: 'lbtf_ab', dry: 65.3, ab: 106.4, empty: 7070, gross: 10900, mtow: 15000, fuel: 3160, crew: 1, payload: 1600, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 10, 2, 2], blades: 68, src: [W('General Dynamics F-16 Fighting Falcon'), W('Pratt & Whitney F100')], est: ['empty', 'gross', 'mtow', 'fuel', 'payload'],
   note: '-200 推力与 -100 几乎相同（条目原话）。' },
 { no: 21, id: 'f16b', name: 'F-16B Fighting Falcon', eng: 'P&W F100-PW-200', n: 1, cls: 'lbtf_ab', dry: 65.3, ab: 106.4, empty: 7430, gross: 11100, mtow: 15000, fuel: 2700, crew: 2, payload: 1600, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 10, 2, 2], blades: 68, src: [W('Pratt & Whitney F100')], est: ['empty', 'gross', 'mtow', 'fuel', 'payload'], note: '双座型少约 15% 内油（估算）。' },
 { no: 22, id: 'f16d', name: 'F-16D Fighting Falcon (Block 50)', eng: 'GE F110-GE-129', n: 1, cls: 'fadec_ab', dry: 76.3, ab: 131.2, empty: 9200, gross: 12300, mtow: 16875, fuel: 2700, crew: 2, payload: 2200, g: 9, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 9, 1, 2], blades: 70, src: [W('General Electric F110')], est: ['empty', 'gross', 'fuel', 'payload'], note: '' },
 { no: 23, id: 'f15a', name: 'F-15A Eagle', eng: 'P&W F100-PW-100', n: 2, cls: 'lbtf_ab', dry: 65.3, ab: 106.4, empty: 12700, gross: 18800, mtow: 25400, fuel: 5260, crew: 1, payload: 2200, g: 7.33, mach: 2.5,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 10, 2, 2], blades: 68, src: [W('Pratt & Whitney F100')], est: ['empty', 'gross', 'mtow', 'fuel', 'payload', 'g'], note: '' },
 { no: 24, id: 'f15c', name: 'F-15C Eagle', eng: 'P&W F100-PW-220', n: 2, cls: 'lbtf_ab', dry: 64.9, ab: 105.7, empty: 13154, gross: 20185, mtow: 30844, fuel: 6103, crew: 1, payload: 2600, g: 9, mach: 2.5,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 10, 2, 2], blades: 68, src: [W('McDonnell Douglas F-15 Eagle'), W('Pratt & Whitney F100')], est: ['payload'], note: '推重比 1.07（半油带弹 1.26）。' },
 { no: 25, id: 'f15e', name: 'F-15E Strike Eagle', eng: 'P&W F100-PW-229', n: 2, cls: 'fadec_ab', dry: 79.2, ab: 129.7, empty: 15694, gross: 24000, mtow: 36741, fuel: 5858, crew: 2, payload: 6000, g: 9, mach: 2.5,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 10, 2, 2], blades: 68, src: [W('McDonnell Douglas F-15E Strike Eagle'), W('Pratt & Whitney F100')], est: ['gross', 'payload'],
   note: '条目把 -220 列为默认、-229 为可选；现役多数是 -229，这里用 -229。' },
 { no: 26, id: 'su27', name: 'Su-27S', eng: 'Saturn AL-31F', n: 2, cls: 'lbtf_ab', dry: 75.22, ab: 122.6, empty: 16380, gross: 23430, mtow: 33000, fuel: 9400, crew: 1, payload: 2500, g: 9, mach: 2.35,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-27'), W('Saturn AL-31')], est: ['payload'], note: '眼镜蛇机动的首飞机型（关迎角限制、轻载）。' },
 { no: 27, id: 'su27ub', name: 'Su-27UB', eng: 'Saturn AL-31F', n: 2, cls: 'lbtf_ab', dry: 75.22, ab: 122.6, empty: 17500, gross: 24000, mtow: 30500, fuel: 9400, crew: 2, payload: 2200, g: 9, mach: 2.0,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [4, 9, 1, 1], blades: 68, src: [W('Saturn AL-31')], est: ['empty', 'gross', 'mtow', 'payload', 'mach'], note: '' },
 { no: 28, id: 'su30sm', name: 'Su-30SM', eng: 'Saturn AL-31FP', n: 2, cls: 'lbtf_ab', dry: 75.22, ab: 122.6, empty: 18400, gross: 26090, mtow: 38800, fuel: 9640, crew: 2, payload: 3500, g: 9, mach: 2.0,
   tvc: T('canted', 15, 15, 30, 32), sm: 'tvc', nozzle: 'tvc_round', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-30MKI'), W('Saturn AL-31')], est: ['dry', 'payload'],
   note: '重量取 Su-30MKI（同一家族）。AL-31FP 喷口 ±15°、30°/s，转轴外倾 32°。' },
 { no: 29, id: 'su33', name: 'Su-33', eng: 'Saturn AL-31F3', n: 2, cls: 'lbtf_ab', dry: 74.5, ab: 125.5, empty: 18400, gross: 29940, mtow: 33000, fuel: 9500, crew: 1, payload: 2500, g: 8, mach: 2.17,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [4, 9, 1, 1], blades: 68, src: [W('Sukhoi Su-33')], est: ['payload'], note: '' },
 { no: 30, id: 'j11b', name: 'J-11B', eng: 'WS-10A', n: 2, cls: 'lbtf_ab', dry: 79, ab: 132, empty: 16800, gross: 23926, mtow: 33000, fuel: 9400, crew: 1, payload: 2500, g: 9, mach: 2.35,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [3, 9, 1, 1], blades: 66, src: [W('Shenyang J-11')], est: ['dry', 'empty', 'payload'], note: '首批 J-11B 仍用 AL-31F，Block 02 起 WS-10A（132 kN）。' },
 { no: 31, id: 'j15', name: 'J-15', eng: 'WS-10B', n: 2, cls: 'lbtf_ab', dry: 85, ab: 135, empty: 17500, gross: 27000, mtow: 33000, fuel: 9800, crew: 1, payload: 3000, g: 8, mach: 2.17,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [3, 9, 1, 1], blades: 66, src: [W('Shenyang J-15')], est: ['dry', 'payload'], note: '早期用 AL-31F（122.6 kN，推重比 0.93），WS-10B 时 1.01–1.07。' },
 { no: 32, id: 'meteorf8', name: 'Gloster Meteor F.8', eng: 'Rolls-Royce Derwent 8', n: 2, cls: 'centrifugal', dry: 16, ab: null, empty: 4846, gross: 7121, mtow: 7121, fuel: 1180, crew: 1, payload: 300, g: 6, mach: .82,
   tvc: NONE, sm: 'heavy', nozzle: 'plain', stages: [1, 0, 1, 0], blades: 54, src: [W('Gloster Meteor')], est: ['fuel', 'payload', 'g', 'mach'], note: '离心式涡喷，无加力。最大速度 970 km/h（3,000 m）。' },
 { no: 33, id: 'mirage3c', name: 'Mirage IIIC', eng: 'SNECMA Atar 9B', n: 1, cls: 'turbojet', dry: 41, ab: 58.8, empty: 6575, gross: 8800, mtow: 12700, fuel: 2550, crew: 1, payload: 1000, g: 7, mach: 2.0,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_iris', stages: [9, 0, 2, 0], blades: 58, src: [W('Dassault Mirage III')], est: ['dry', 'ab', 'empty', 'gross', 'mtow', 'fuel', 'payload', 'g', 'mach'],
   note: '条目只给 IIIE（Atar 9C 41.97/60.8 kN，空重 7,050）；IIIC 用 Atar 9B，按稍低估算。可选 SEPR 火箭（游戏未做）。' },
 { no: 34, id: 't4', name: 'Sukhoi T-4', eng: 'Kolesov RD-36-41', n: 4, cls: 'turbojet', dry: 96, ab: 157, empty: 55600, gross: 114000, mtow: 135000, fuel: 57000, crew: 2, payload: 9000, g: 3, mach: 1.3,
   tvc: NONE, sm: 'heavy', nozzle: 'cd_long', stages: [11, 0, 2, 0], blades: 70, src: [W('Sukhoi T-4')], est: ['dry', 'fuel', 'payload', 'g'],
   note: '设计 M3，实际试飞到 M1.3。四台发动机装在一个腹下舱里。' },
 { no: 35, id: 'h6k', name: 'H-6K', eng: 'Soloviev D-30KP-2', n: 2, cls: 'mbtf', dry: 118, ab: null, empty: 37200, gross: 76000, mtow: 95000, fuel: 34000, crew: 4, payload: 9000, g: 2.5, mach: .86,
   tvc: NONE, sm: 'heavy', nozzle: 'mixer', stages: [3, 11, 2, 4], blades: 64, src: [W('Xian H-6')], est: ['gross', 'fuel', 'payload', 'g', 'mach'], note: '最大速度 1,050 km/h，巡航 M0.75。' },
 { no: 36, id: 'tu22m', name: 'Tu-22M3', eng: 'Kuznetsov NK-25', n: 2, cls: 'lbtf_ab', dry: 142, ab: 247.9, empty: 58000, gross: 112000, mtow: 126000, fuel: 54000, crew: 4, payload: 12000, g: 2.5, mach: 1.88,
   tvc: NONE, sm: 'heavy', nozzle: 'cd_long', stages: [3, 12, 2, 2], blades: 76, src: [W('Tupolev Tu-22M')], est: ['dry', 'payload', 'g'], note: '三转子加力涡扇。' },
 { no: 37, id: 'b1b', name: 'B-1B Lancer', eng: 'GE F101-GE-102', n: 4, cls: 'lbtf_ab', dry: 77.4, ab: 136.9, empty: 87090, gross: 147871, mtow: 216364, fuel: 120000, crew: 4, payload: 25000, g: 3, mach: 1.25,
   tvc: NONE, sm: 'heavy', nozzle: 'cd', stages: [2, 9, 1, 2], blades: 70, src: [W('Rockwell B-1 Lancer')], est: ['fuel', 'payload', 'g'], note: '推重比 0.38（毛重）。' },
 { no: 38, id: 'b2', name: 'B-2 Spirit', eng: 'GE F118-GE-100', n: 4, cls: 'lbtf_dry', dry: 77, ab: null, empty: 71700, gross: 152200, mtow: 170600, fuel: 75750, crew: 2, payload: 18000, g: 2.5, mach: .95,
   tvc: NONE, sm: 'heavy', nozzle: 'slot', stages: [3, 9, 1, 2], blades: 64, src: [W('Northrop B-2 Spirit')], est: ['payload', 'g'], note: '发动机埋在机翼里，尾喷是扁缝，从后面看不到涡轮。' },
 { no: 39, id: 'b21', name: 'B-21 Raider', eng: 'P&W PW9000（报道）', n: 2, cls: 'lbtf_dry', dry: 120, ab: null, empty: 31751, gross: 72000, mtow: 81647, fuel: 40000, crew: 2, payload: 13000, g: 2.5, mach: .85,
   tvc: NONE, sm: 'heavy', nozzle: 'slot', stages: [3, 6, 1, 2], blades: 64, src: [W('Northrop Grumman B-21 Raider')], est: ['dry', 'empty', 'gross', 'mtow', 'fuel', 'payload', 'g', 'mach'],
   note: '大多数参数保密；条目的发动机、重量引自航空周刊等媒体报道，全部当估算。' },
 { no: 40, id: 'h6n', name: 'H-6N', eng: 'Soloviev D-30KP-2', n: 2, cls: 'mbtf', dry: 118, ab: null, empty: 38000, gross: 78000, mtow: 95000, fuel: 34000, crew: 4, payload: 9000, g: 2.5, mach: .86,
   tvc: NONE, sm: 'heavy', nozzle: 'mixer', stages: [3, 11, 2, 4], blades: 64, src: [W('Xian H-6')], est: ['empty', 'gross', 'fuel', 'payload', 'g', 'mach'], note: '加装空中加油管、改了机腹，条目没有单独重量。' },
 { no: 41, id: 'mig29', name: 'MiG-29 (9.12)', eng: 'Klimov RD-33', n: 2, cls: 'lbtf_ab', dry: 50, ab: 81.3, empty: 10900, gross: 15240, mtow: 18500, fuel: 3500, crew: 1, payload: 2000, g: 9, mach: 2.25,
   tvc: NONE, sm: 'aero', nozzle: 'cd', stages: [4, 9, 1, 1], blades: 64, src: ['aerospaceweb.org MiG-29 数据页', W('Klimov RD-33')], est: ['fuel', 'payload', 'mach'], note: '可做眼镜蛇（轻载）。MiG-29OVT 才有矢量。' },
 { no: 42, id: 'mig21', name: 'MiG-21bis', eng: 'Tumansky R-25-300', n: 1, cls: 'turbojet', dry: 40.18, ab: 69.58, empty: 5350, gross: 8725, mtow: 9800, fuel: 2280, crew: 1, payload: 1000, g: 8.5, mach: 2.05,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_iris', stages: [5, 0, 2, 0], blades: 56, src: [W('Mikoyan-Gurevich MiG-21')], est: ['empty', 'fuel', 'payload', 'g'], note: '还有应急加力（条目未给数值，游戏未做）。' },
 { no: 43, id: 'su25', name: 'Su-25', eng: 'Tumansky R-195', n: 2, cls: 'turbojet_dry', dry: 44.18, ab: null, empty: 9800, gross: 14600, mtow: 19300, fuel: 2500, crew: 1, payload: 3000, g: 6.5, mach: .79,
   tvc: NONE, sm: 'heavy', nozzle: 'plain', stages: [8, 0, 2, 0], blades: 58, src: [W('Sukhoi Su-25')], est: ['fuel', 'payload'], note: '无加力涡喷。内油 3,200 L 换算。' },
 { no: 44, id: 'a10', name: 'A-10C Thunderbolt II', eng: 'GE TF34-GE-100A', n: 2, cls: 'hbtf', dry: 40.32, ab: null, empty: 11321, gross: 13782, mtow: 20865, fuel: 4990, crew: 1, payload: 4500, g: 7.33, mach: .58,
   tvc: NONE, sm: 'heavy', nozzle: 'fan', stages: [1, 14, 2, 4], blades: 56, src: [W('Fairchild Republic A-10 Thunderbolt II')], est: ['payload', 'g'], note: '大涵道比（约 6）涡扇，没有加力，看不到马赫环。' },
 { no: 45, id: 'av8b', name: 'AV-8B Harrier II', eng: 'RR Pegasus F402-RR-408', n: 1, cls: 'pegasus', dry: 105, ab: null, empty: 6340, gross: 10410, mtow: 14100, fuel: 3519, crew: 1, payload: 2500, g: 8, mach: .9,
   tvc: T('swivel', 98.5, 0, 90), sm: 'viff', nozzle: 'swivel', stages: [3, 8, 2, 2], blades: 0, src: [W('McDonnell Douglas AV-8B Harrier II'), W('Rolls-Royce Pegasus')], est: ['fuel', 'payload', 'g', 'tvc.rate'],
   note: '四个可转喷口（前两个冷气、后两个热气约 650°C），转动范围 98.5°，高低压转子反向旋转。垂直起飞最大重量 9,415 kg。' },
 { no: 46, id: 'tornado', name: 'Tornado IDS', eng: 'Turbo-Union RB199 Mk 103', n: 2, cls: 'lbtf_ab', dry: 43.8, ab: 76.8, empty: 13890, gross: 20410, mtow: 27215, fuel: 6350, crew: 2, payload: 4500, g: 7.5, mach: 2.2,
   tvc: NONE, sm: 'heavy', nozzle: 'cd_reverser', stages: [3, 6, 1, 1], blades: 60, src: [W('Panavia Tornado')], est: ['payload', 'g'], note: '三转子涡扇，有反推（条目未写，属公开常识）。' },
 { no: 47, id: 'f117', name: 'F-117A Nighthawk', eng: 'GE F404-F1D2', n: 2, cls: 'lbtf_dry', dry: 40.2, ab: null, empty: 13381, gross: 19000, mtow: 23814, fuel: 5500, crew: 1, payload: 2000, g: 6, mach: .92,
   tvc: NONE, sm: 'heavy', nozzle: 'slot', stages: [3, 7, 1, 1], blades: 0, src: [W('Lockheed F-117 Nighthawk')], est: ['gross', 'fuel', 'payload', 'g'], note: '扁平格栅尾喷，看不到涡轮。' },
 { no: 48, id: 'f5e', name: 'F-5E Tiger II', eng: 'GE J85-GE-21', n: 2, cls: 'turbojet', dry: 15.5, ab: 22.24, empty: 4410, gross: 7000, mtow: 11214, fuel: 2010, crew: 1, payload: 1500, g: 7.33, mach: 1.6,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_iris', stages: [9, 0, 2, 0], blades: 52, src: ['milavia.net F-5 数据页', W('Northrop F-5')], est: ['dry', 'empty', 'gross', 'fuel', 'payload', 'g', 'mach'],
   note: '资料页写 22.24 kN 未注明是否加力；J85-21 公认是加力推力。' },
 { no: 49, id: 'viggen', name: 'Saab AJ 37 Viggen', eng: 'Volvo RM8A', n: 1, cls: 'lbtf_ab', dry: 65.6, ab: 115.7, empty: 9500, gross: 17000, mtow: 19274, fuel: 4000, crew: 1, payload: 3000, g: 7, mach: 2.1,
   tvc: NONE, sm: 'fcs', nozzle: 'cd_reverser', stages: [2, 7, 1, 3], blades: 62, src: [W('Saab 37 Viggen')], est: ['dry', 'ab', 'fuel', 'payload', 'g'],
   note: '条目只给 RM8B（72.1/125 kN），AJ 37 的 RM8A 取常见值。有反推。' },
 { no: 50, id: 'kf21', name: 'KF-21 Boramae', eng: 'GE F414-GE-400K', n: 2, cls: 'fadec_ab', dry: 58, ab: 98, empty: 11800, gross: 17500, mtow: 25400, fuel: 5400, crew: 1, payload: 2400, g: 9, mach: 1.8,
   tvc: NONE, sm: 'fcs', nozzle: 'cd', stages: [3, 7, 1, 1], blades: 64, src: [W('KAI KF-21 Boramae'), W('Boeing F/A-18E/F Super Hornet')], est: ['dry', 'ab', 'gross', 'payload', 'g'],
   note: '重量取 C109 设计数据；推力按 F414-GE-400。' },
];

export const BY_ID = Object.fromEntries(AIRCRAFT.map(a => [a.id, a]));
