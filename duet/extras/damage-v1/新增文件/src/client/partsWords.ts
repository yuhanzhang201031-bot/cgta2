// 部位损伤用到的词，三种语言。单独放一个文件，不动 lang/ 里的大词典。
import { PARTS, type PartName } from '../shared/airparts';
import { getLang } from './i18n';
type L = 'zh-CN' | 'en' | 'ja';
const NAME: Record<PartName, [string, string, string]> = {
  nose: ['机头', 'Nose', '機首'], cockpit: ['座舱', 'Cockpit', 'コックピット'], mid: ['中段', 'Mid fuselage', '胴体中央'],
  flapL: ['左襟翼', 'Left flap', '左フラップ'], flapR: ['右襟翼', 'Right flap', '右フラップ'], wingL: ['左翼', 'Left wing', '左翼'], wingR: ['右翼', 'Right wing', '右翼'],
  ailL: ['左副翼', 'Left aileron', '左エルロン'], ailR: ['右副翼', 'Right aileron', '右エルロン'], tail: ['机尾', 'Tail', '尾翼'], tvc: ['矢量喷口', 'Vectoring nozzle', '推力偏向ノズル'],
  engL: ['左发动机', 'Left engine', '左エンジン'], engR: ['右发动机', 'Right engine', '右エンジン'], bay: ['弹舱', 'Weapon bay', '兵器倉'],
};
const W = {
  engine: ['发动机', 'Engine', 'エンジン'], lost: ['{p}脱落', '{p} torn off', '{p}脱落'], hurt: ['{p}受损', '{p} damaged', '{p}損傷'], cook: ['弹药殉爆', 'Ammunition explosion', '弾薬誘爆'],
  title: ['飞机状态', 'Aircraft condition', '機体状態'], overall: ['整体', 'Overall', '機体全体'], ok: ['各部位完好', 'All parts sound', '全部位正常'], off: ['脱落', 'Gone', '脱落'],
  g: ['最多 {n} g', 'Max {n} g', '最大 {n} g'], over: ['过载过大，正在损坏机体', 'Too much g: the airframe is breaking', '荷重過大、機体損傷中'], bail: ['弃机', 'abandoned', '機体放棄'],
} as const;
const at = (l: L) => (l === 'zh-CN' ? 0 : l === 'ja' ? 2 : 1);
export const partName = (p: PartName, single = false, l = getLang() as L) => (single && p === 'engL' ? W.engine : NAME[p])[at(l)];
export const word = (k: keyof typeof W, a: Record<string, string | number> = {}, l = getLang() as L) => W[k][at(l)].replace(/\{(\w+)\}/g, (_, n) => String(a[n]));
/** 命中提示里的部位代号：x开头是脱落，h开头是受损，cook 是殉爆。别的返回 undefined，照旧查词典。single：单发机。 */
export function partText(k: string, single = false): string | undefined {
  if (k === 'cook') return word('cook');
  const p = k.slice(1) as PartName;
  if ((k[0] !== 'x' && k[0] !== 'h') || !(PARTS as readonly string[]).includes(p)) return undefined;
  return word(k[0] === 'x' ? 'lost' : 'hurt', { p: partName(p, single) });
}
/** 一次命中的部位代号变成要显示的词：机翼断了就不再单独说它的副翼襟翼 */
export function tidy(list: string[]): string[] {
  const has = (k: string) => list.includes(k);
  return list.filter((k) => !((/^x(ail|flap)L$/.test(k) && has('xwingL')) || (/^x(ail|flap)R$/.test(k) && has('xwingR')) || (k === 'xtvc' && (has('xengL') || has('xengR')))));
}
