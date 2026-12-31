// 座舱外的飞机状态小图：每个部位一块，按完好程度变色，另外用划线和空心轮廓区分，不靠颜色也能看懂。
// 占的地方和原来的小图一样大（62×70 的图加几行字），所以手机横屏不会多盖住按钮。
// 旧服务器不发部位状态时，hud.ts 照旧用 air-status.ts。
import { N_PARTS, PARTS, hasParts, partsFromWire, safeG, type PartName } from '../shared/airparts';
import type { VehicleDef } from '../shared/vehicles';
import { getLang } from './i18n';
import { partName, word } from './partsWords';

// 俯视图，机头朝上；左翼在画面左边
const SHAPE: Record<PartName, string> = {
  nose: 'M31 2Q35 8 35.6 14H26.4Q27 8 31 2Z', cockpit: 'M26.3 15H35.7L36 23H26Z', mid: 'M26 24H36V38H26Z',
  wingL: 'M25 24.5 4 41V46.5L25 41.5Z', wingR: 'M37 24.5 58 41V46.5L37 41.5Z',
  ailL: 'M4 47.6 14 45.2V48.6L4 51Z', ailR: 'M58 47.6 48 45.2V48.6L58 51Z', flapL: 'M15 45 25 42.6V46.2L15 48.5Z', flapR: 'M47 45 37 42.6V46.2L47 48.5Z',
  engL: 'M26 39H30.5V56H26Z', engR: 'M31.5 39H36V56H31.5Z', tvc: 'M27 57.2H35L36 62H26Z', tail: 'M25 51 14 61V65L25 61.5ZM37 51 48 61V65L37 61.5Z', bay: 'M28.6 26.5H33.4V36H28.6Z',
};
const state = (f: number) => (f <= 0 ? 'off' : f < .35 ? 'bad' : f < .7 ? 'hurt' : 'ok');

export interface PartsView { html: string; worst: [PartName, number][] }
/** hp 是整机剩余的比例，f 是各部位完好程度（没有的部位 -1），n 是现在的过载 */
export function partsStatus(def: VehicleDef, pt: unknown, hp: number, n = 1): string | null {
  const f = partsFromWire(def, pt); if (!f || f.length !== N_PARTS) return null;
  const lang = getLang() as 'zh-CN' | 'en' | 'ja', single = !hasParts(def)[12];
  let g = '';
  PARTS.forEach((p, i) => {
    if (f[i] < 0) return;
    const d = single && p === 'engL' ? 'M26 39H36V56H26Z' : SHAPE[p], s = state(f[i]);
    g += `<path class="p-${s}" d="${d}"/>`;
  });
  const bad = PARTS.map((p, i) => [p, f[i]] as [PartName, number]).filter(([p, v]) => v >= 0 && v < .7 && !(/^(ail|flap)L$/.test(p) && f[5] === 0) && !(/^(ail|flap)R$/.test(p) && f[6] === 0)).sort((a, b) => a[1] - b[1]);
  const lim = safeG(def, f), gm = def.gmax ?? 9, tight = lim < gm - .05, over = n > lim * 1.22 && n > 2, room = tight || over ? 2 : 3; // 最多四行，和原来一样高
  const show = bad.slice(0, room), more = bad.length - show.length;
  const rows = show.map(([p, v], i) => `<li><span>${partName(p, single, lang)}${more > 0 && i === show.length - 1 ? ` <i>+${more}</i>` : ''}</span><b class="${v <= 0 ? 'off' : 'hurt'}">${v <= 0 ? word('off', {}, lang) : Math.round(v * 100) + '%'}</b></li>`).join('');
  const pct = Math.round(Math.max(0, Math.min(1, hp)) * 100);
  const say = bad.length ? bad.map(([p, v]) => partName(p, single, lang) + ' ' + (v <= 0 ? word('off', {}, lang) : Math.round(v * 100) + '%')).join(lang === 'en' ? ', ' : '，') : word('ok', {}, lang);
  return `<section class="air-condition parts-view" aria-label="${word('title', {}, lang)}: ${say}"><svg aria-hidden="true" viewBox="0 0 62 70">${g}</svg><ul>${rows || `<li><span>${word('ok', {}, lang)}</span></li>`}${tight || over ? `<li class="glim${over ? ' over' : ''}"><span>${over ? '⚠ ' : ''}${word('g', { n: lim.toFixed(1) }, lang)}</span></li>` : ''}<li class="overall"><span>${word('overall', {}, lang)}</span><b>${pct}%</b></li></ul></section>`;
}
