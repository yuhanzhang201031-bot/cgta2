/** F6 — hand-drawn, unitless exhibit studies. No platform data. */
export const F6_IDS = ['fa18c', 'ea18g', 'f16v'] as const
export type F6Id = typeof F6_IDS[number]
export type F6Tier = 'near' | 'mid' | 'far'
export const F6_TIERS: F6Tier[] = ['near','mid','far']
export const F6 = {
  fa18c: {
    name: 'F/A-18C', subtitle: '大黄蜂', edition: '潮线', en: 'TIDELINE', number:'06',
    shape:'短舱盖 · 内收翼根 · 圆弧侧口', prior:'F/A-18E',
    base:0xc1d1d8, low:0x788f9f, high:0xe3eeee, dark:0x123456, ink:0x223f5c, stripe:0xffae30, glass:0x3886aa
  },
  ea18g: {
    name: 'EA-18G', subtitle: '咆哮者', edition:'赤曜', en:'SOLSTICE', number:'26',
    shape:'长舱盖 · 折线宽肩 · 方切翼端', prior:'F/A-18E',
    base:0x788396, low:0x4c556b, high:0xc9cfd8, dark:0x1d2436, ink:0x1d2436, stripe:0xf14732, glass:0xc58b53
  },
  f16v: {
    name: 'F-16V', subtitle: '毒蛇', edition:'翠影', en:'KINGFISHER', number:'46',
    shape:'单尾 · 腹部弧口 · 两侧隆起的彩绘肩线', prior:'F-16A / B / C / D',
    base:0xc3d3cc, low:0x708b87, high:0xf0f7ec, dark:0x074650, ink:0x16474a, stripe:0x14c69c, glass:0x488e9b
  }
} as const
