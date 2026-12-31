// 客户端的空战锁定：谁能选作目标、选哪个、弹舱机型怎么切武器、屏幕上那几句最少的提示。
// 判断都用服务器发来的雷达数据（me.rdr），规则和服务器是同一份（shared/radar.ts、shared/aamSpecs.ts）。
// 雷达屏的样子不在这里，由 radarScope.ts 画。
import type { MissileSpec } from '../shared/missiles';
import type { Slot, VehicleDef } from '../shared/vehicles';
import { airframe } from '../shared/armory';
import { aamFor } from '../shared/aamSpecs';
import { RadarContact, RadarView, decodeRadar } from '../shared/radarWire';
import { HISTORY_BY_ID } from '../shared/data/airHistory';
import { t } from './i18n';

let last: any, view: RadarView | null = null;
/** 每个快照只解一次 */
export function radarView(me: any): RadarView | null { if (me !== last) { last = me; view = decodeRadar(me); } return view; }
export const contactOf = (me: any, id: number): RadarContact | undefined => radarView(me)?.contacts.find((c) => c.id === id);

/** 用空空导弹时能选多远、偏机头多少（弧度）的目标。雷达弹看自己的雷达，红外弹看导引头。 */
export function aamGate(me: any, spec: MissileSpec, half: number): { range: number; cone: number } {
  const sp = aamFor(spec, half);
  if (sp.guidance === 'ir') return { range: Math.min(sp.range, sp.aam!.seeker) * 1.05, cone: sp.aam!.look };
  const v = radarView(me);
  return v?.fitted ? { range: v.rangeM * 2.2, cone: (v.halfAzDeg * Math.PI) / 180 } : { range: 0, cone: 0 };
}
/** 雷达弹的目标一定要在雷达里（断了以后服务器还会记 3 秒） */
export const aamSees = (me: any, spec: MissileSpec, id: number) => spec.guidance === 'ir' || !!contactOf(me, id);
/** 自动选目标时先不换：正在锁、已经锁住，或者有自己的导弹靠它照射 */
export function holdLock(me: any, spec: MissileSpec | null, id: number): boolean {
  const v = radarView(me);
  if (!v || !spec?.aam || spec.guidance === 'ir') return false;
  return v.missiles.some((m) => m.target === id && (m.state === 1 || m.state === 2)) || !!v.contacts.find((c) => c.id === id && c.state >= 2 && Math.abs(c.azDeg) < 35 && Math.abs(c.elDeg) < 35);
}

/** 主武器藏在弹舱里的飞机：平时关着舱门，选了导弹才开 */
export const bayJet = (def: VehicleDef | null | undefined, look?: string) => !!def && (!!airframe(def).bay || !!HISTORY_BY_ID[look ?? '']?.rcs.bayOpen);
/** 机炮选着的时候也让雷达盯住目标：用第一种雷达弹（没有就第一种空空弹）来选 */
export function standbyAam(weapons: Slot[]): MissileSpec | null {
  const all = weapons.filter((w): w is Extract<Slot, { kind: 'missile' }> => w.kind === 'missile' && !!w.missile.aam);
  return (all.find((w) => w.missile.guidance === 'radar') ?? all[0])?.missile ?? null;
}

/** 屏幕中间那一两句：速度不够点不着火、自己的导弹还要不要照射。name 把弹种 id 变成名字。 */
export function radarHints(me: any, name: (id: string) => string, max: number): { text: string; bad: boolean }[] {
  const v = radarView(me), out: { text: string; bad: boolean }[] = [];
  if (!v) return out;
  if (v.weapon && !v.weapon.ignites) out.push({ text: t('rdrs.slow', { m: v.weapon.igniteMach.toFixed(2) }), bad: true });
  const rank = [3, 1, 0, 2, 4];
  for (const m of [...v.missiles].sort((a, b) => rank[a.state] - rank[b.state] || (a.etaS ?? 99) - (b.etaS ?? 99))) {
    if (out.length >= max) break;
    const w = name(m.spec), s = Math.max(0, Math.ceil(m.state === 1 ? m.supportS : m.etaS ?? 0));
    if (m.state === 2) out.push({ text: t('rdrs.cut', { w }), bad: true });
    else if (m.state === 1) out.push({ text: t(m.etaS !== null && Math.abs(m.supportS - m.etaS) < 0.06 ? 'rdrs.supHit' : 'rdrs.sup', { w, s }), bad: false });
    else if (m.state === 3) out.push({ text: t('rdrs.self', { w, s }), bad: false });
    else if (m.state === 0) out.push({ text: t('rdrs.find', { w }), bad: false });
  }
  return out;
}
/** 锁定框下面的字：看见、跟踪、锁定，和射程够不够 */
export function lockLabel(me: any, id: number, locked: boolean): string {
  const v = radarView(me), c = v?.contacts.find((x) => x.id === id);
  let s = locked ? t('hud.lock') : c ? t(c.state >= 2 ? 'rdrs.track' : 'rdrs.seen') : '';
  if (v?.weapon && v.weapon.inRange === false && c) s += (s ? ' · ' : '') + t(c.distM > v.weapon.maxM ? 'rdrs.far' : 'rdrs.near');
  return s;
}
