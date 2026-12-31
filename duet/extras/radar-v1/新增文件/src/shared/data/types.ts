// 历史数据表的格式。数据由 G1（airHistory.ts）和 G2（airMissiles.ts）填，雷达、年代房间和挂载规则从这里读。
// 游戏里的射程和探测距离另外换算，这里只放公开资料里的真实数。

/** 一个带来源的数。查不到就填 null；估计值写 est: true，src 写估计的依据。 */
export interface Sourced { v: number | null; src: string; est?: true; note?: string }

export type Era = '1910-1925' | '1925-1940' | '1940-1955' | '1955-1970' | '1970-1985' | '1985-';
/** 按国际惯例的代次。3.5 = 三代半，4.5 = 四代半。轰炸机、攻击机填 null。 */
export type Generation = 1 | 2 | 3 | 3.5 | 4 | 4.5 | 5 | null;

export interface RadarData {
  name: string;
  /** 扫描方式：机械、无源相控阵、有源相控阵，或只能测距的瞄准雷达 */
  scan: 'mechanical' | 'pesa' | 'aesa' | 'ranging';
  /** 有没有脉冲多普勒下视能力 */
  doppler: boolean;
  /** 天线口径（米）、峰值功率（千瓦） */
  antennaM: Sourced; peakKW: Sourced;
  cooling: 'air' | 'liquid' | 'unknown';
  radome: string;
  /** 以机头为中心的水平扫描总角度，最大 180 */
  azimuthDeg: Sourced;
  /** 对 detectRcsM2 大小的目标，向前的探测距离（千米） */
  detectKm: Sourced; detectRcsM2: number | null;
}

export interface AirHistory {
  id: string; name: string; nameZh: string; nation: string;
  firstFlight: number; inService: number | null;
  status: 'service' | 'prototype' | 'unbuilt';
  era: Era; gen: Generation;
  emptyKg: Sourced; maxTakeoffKg: Sourced; fuelKg: Sourced;
  ceilingM: Sourced; maxMach: Sourced;
  /** 不开加力能维持的马赫数；做不到超音速巡航就填不开加力的最大平飞马赫数 */
  dryMach: Sourced;
  gLimit: Sourced;
  /** null = 没有机载雷达 */
  radar: RadarData | null;
  irst: boolean;
  /** 开始装数据链的年份，没有就 null */
  datalinkYear: number | null;
  /** 正面雷达反射面积（平方米）。bayOpen、external 只有带弹舱的飞机填，其余 null */
  rcs: { clean: Sourced; bayOpen: Sourced | null; external: Sourced | null };
  dragChute: boolean; carrierHook: boolean;
  /** 真机这个型号用过的空空导弹，写 airMissiles.ts 里的 id */
  aams: string[];
  /** 型号差别和历史情况，比如苏-47 只有一架验证机 */
  note?: string;
}

export interface AirMissile {
  id: string; name: string; nation: string; year: number;
  /** ir 红外；sarh 半主动雷达（全程要照射）；arh 主动雷达（末段自己找目标）；beam 驾束 */
  guidance: 'ir' | 'sarh' | 'arh' | 'beam';
  /** 发射后能不能再锁定 */
  lockAfterLaunch: boolean;
  /** 中段能不能靠数据链更新 */
  datalink: boolean;
  /** 红外弹能打的角度 */
  aspect?: 'rear' | 'all';
  rangeKm: Sourced; minRangeKm: Sourced; maxMach: Sourced; gLimit: Sourced;
  /** 主动雷达弹末段自己找到目标的距离（千米），其他弹填 null */
  activeKm: Sourced | null;
  warheadKg: Sourced; massKg: Sourced; lengthM: Sourced; diameterM: Sourced;
  motor: 'solid' | 'dual-pulse' | 'ramjet';
  /** 型号说明 */
  note?: string;
}

/** 打地面和军舰的导弹、制导炸弹。由 G9 填。 */
export interface StrikeMissile {
  id: string; name: string; nameZh: string; nation: string; year: number;
  /** 能从哪里发射 */
  launch: ('air' | 'ship' | 'ground' | 'sub')[];
  targets: ('sea' | 'ground' | 'radar')[];
  guidance: 'radar' | 'ir' | 'laser' | 'tv' | 'gps' | 'antirad' | 'wire' | 'command';
  /** 巡航高度类型 */
  profile: 'skim' | 'high' | 'ballistic' | 'glide' | 'direct';
  rangeKm: Sourced; cruiseMach: Sourced; terminalMach: Sourced;
  warheadKg: Sourced; massKg: Sourced; lengthM: Sourced; diameterM: Sourced;
  /** 真的带过它的机型或舰级，写名字 */
  carriers: string[];
  note?: string;
}
