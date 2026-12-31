// Names and data of the aircraft whose exterior is a GLB file (glbJets.ts builds them). Kept free of three.js.
export interface GlbName { zh: string; en: string; ja: string; group: 'modern' | 'britain' | 'pacific' }
const n = (group: GlbName['group'], zh: string, en: string, ja: string): GlbName => ({ zh, en, ja, group });
export const glbNames: Record<string, GlbName> = {
  j10a: n('modern', '歼-10A', 'J-10A', 'J-10A'), tejas: n('modern', '光辉', 'HAL Tejas', 'HAL テジャス'),
  f35c: n('modern', 'F-35C 闪电II', 'F-35C Lightning II', 'F-35C ライトニングII'), b52h: n('modern', 'B-52H 同温层堡垒', 'B-52H Stratofortress', 'B-52H ストラトフォートレス'),
  xb70: n('modern', 'XB-70 女武神', 'XB-70 Valkyrie', 'XB-70 ヴァルキリー'),
  spitfire: n('britain', '喷火 Mk Ia', 'Spitfire Mk Ia', 'スピットファイア Mk Ia'), hurricane: n('britain', '飓风 Mk I', 'Hurricane Mk I', 'ハリケーン Mk I'),
  defiant: n('britain', '无畏 Mk I', 'Defiant Mk I', 'デファイアント Mk I'), blenheim: n('britain', '布伦海姆 Mk IF', 'Blenheim Mk IF', 'ブレニム Mk IF'),
  bf109: n('britain', 'Bf 109 E-4', 'Bf 109 E-4', 'Bf 109 E-4'), bf110: n('britain', 'Bf 110 C', 'Bf 110 C', 'Bf 110 C'),
  ju87: n('britain', 'Ju 87 B 斯图卡', 'Ju 87 B Stuka', 'Ju 87 B シュトゥーカ'), he111: n('britain', 'He 111 H', 'He 111 H', 'He 111 H'),
  p51d: n('pacific', 'P-51D 野马', 'P-51D Mustang', 'P-51D マスタング'), f4u1d: n('pacific', 'F4U-1D 海盗', 'F4U-1D Corsair', 'F4U-1D コルセア'),
  f6f5: n('pacific', 'F6F-5 地狱猫', 'F6F-5 Hellcat', 'F6F-5 ヘルキャット'), tbm3: n('pacific', 'TBM-3 复仇者', 'TBM-3 Avenger', 'TBM-3 アヴェンジャー'),
  a6m5: n('pacific', '零式五二型', 'A6M5 Zero', '零戦五二型'), d4y2: n('pacific', '彗星一二型', 'D4Y2 Suisei', '彗星一二型'),
  b6n2: n('pacific', '天山一二型', 'B6N2 Tenzan', '天山一二型'), g4m2: n('pacific', '一式陆攻二二型', 'G4M2 Betty', '一式陸攻二二型'),
};
export const glbName = (id: string, lang: string): string | undefined => {
  const g = Object.hasOwn(glbNames, id) ? glbNames[id] : undefined;
  return g && (lang.startsWith('zh') ? g.zh : lang === 'ja' ? g.ja : g.en);
};
/** Propeller aircraft: length, span and arcade speeds (m/s, game scale). */
export const glbProps: Record<string, { L: number; span: number; max: number; stall: number; gearH: number; heavy?: boolean }> = {
  spitfire: { L: 9.12, span: 11.23, max: 150, stall: 34, gearH: 1.95 }, hurricane: { L: 9.83, span: 12.19, max: 142, stall: 32, gearH: 2.0 },
  defiant: { L: 10.77, span: 11.99, max: 134, stall: 34, gearH: 1.95 }, blenheim: { L: 12.15, span: 17.17, max: 126, stall: 35, gearH: 2.1, heavy: true },
  bf109: { L: 8.65, span: 9.87, max: 152, stall: 36, gearH: 1.85 }, bf110: { L: 12.3, span: 16.25, max: 142, stall: 37, gearH: 2.0, heavy: true },
  ju87: { L: 11.11, span: 13.8, max: 112, stall: 32, gearH: 2.21 }, he111: { L: 16.94, span: 22.6, max: 118, stall: 36, gearH: 2.35, heavy: true },
  p51d: { L: 9.83, span: 11.28, max: 172, stall: 38, gearH: 2.0 }, f4u1d: { L: 10.16, span: 12.49, max: 168, stall: 38, gearH: 2.35 },
  f6f5: { L: 10.24, span: 13.06, max: 160, stall: 37, gearH: 2.3 }, tbm3: { L: 12.48, span: 16.51, max: 124, stall: 34, gearH: 2.35, heavy: true },
  a6m5: { L: 9.12, span: 11, max: 150, stall: 31, gearH: 1.9 }, d4y2: { L: 10.22, span: 11.5, max: 154, stall: 35, gearH: 2.0 },
  b6n2: { L: 10.86, span: 14.89, max: 130, stall: 34, gearH: 2.1, heavy: true }, g4m2: { L: 19.97, span: 24.88, max: 126, stall: 36, gearH: 2.2, heavy: true },
};
export const isGlbProp = (id: string) => Object.hasOwn(glbProps, id);
