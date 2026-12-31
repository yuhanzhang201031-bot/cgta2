// The game's player-facing name, in one place. Internal names (save keys such as 'steelhorizon.settings.v1', the
// network protocol, file and folder names, code identifiers) deliberately keep the old "Steel Horizon" so that old
// saves and online play keep working.
import {getLang} from './i18n';

export const GAME_NAME = { 'zh-CN': '和平之翼', en: 'Wings of Peace', ja: '平和の翼' } as const;
/** small upper-case brand line used on the gallery and archive screens */
export const BRAND_CAPS = 'WINGS OF PEACE';
export const gameName = (lang: string = getLang()) => lang === 'zh-CN' ? GAME_NAME['zh-CN'] : lang === 'ja' ? GAME_NAME.ja : GAME_NAME.en;
/** the main-menu headline: the second half takes the accent colour, as the old STEEL / HORIZON did */
export const menuTitle = (lang: string = getLang()): [string, string] => lang === 'zh-CN' ? ['和平', '之翼'] : lang === 'ja' ? ['平和', 'の翼'] : ['WINGS', 'OF PEACE'];

/** Browser tab title in the current language; keeps the version tag that the menu reads from the title. */
export function applyTitle() {
  if (typeof document === 'undefined') return;
  const v = (document.title ?? '').match(/\bV\d+\b/i)?.[0] ?? '';
  document.title = gameName() + (getLang() === 'en' ? '' : ' · ' + GAME_NAME.en) + (v ? ' · ' + v : '');
}
