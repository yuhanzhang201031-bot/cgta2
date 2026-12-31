// Centralised localisation. Game code refers to stable string ids; display text comes from the
// active language table (English is the fallback). Changing language takes effect immediately and
// notifies listeners so open menus and the HUD can redraw without restarting a match.
import { EN } from './lang/en';
import { ZH } from './lang/zh';
import { JA } from './lang/ja';

export type Lang = 'en' | 'zh-CN' | 'ja';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'zh-CN', label: '简体中文' },
  { id: 'ja', label: '日本語' },
];

type Table = Record<string, string>;
const tables: Partial<Record<Lang, Table>> = { en: EN, 'zh-CN': ZH, ja: JA };
let current: Lang = 'en';
let active: Table = EN;
const listeners = new Set<() => void>();

const LANG_KEY = 'steelhorizon.lang';

export function detectLang(): Lang {
  try { const saved = localStorage.getItem(LANG_KEY); if (saved === 'en' || saved === 'zh-CN' || saved === 'ja') return saved; } catch { /* storage unavailable */ }
  if(typeof document!=='undefined'&&document.documentElement?.dataset?.dockDefault==='zh-CN')return 'zh-CN';
  const list = (navigator.languages?.length ? navigator.languages : [navigator.language ?? 'en']).map((l) => l.toLowerCase());
  for (const l of list) {
    if (l.startsWith('zh')) return 'zh-CN';
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}

export function registerLang(id: Lang, table: Table) { tables[id] = table; if (id === current) active = table; }

export function setLang(id: Lang, remember = true) {
  current = id;
  active = tables[id] ?? EN;
  document.documentElement.lang = id;
  document.documentElement.dataset.lang = id;
  if (remember) { try { localStorage.setItem(LANG_KEY, id); } catch { /* storage unavailable */ } }
  for (const f of listeners) f();
}

export const getLang = () => current;
export function onLangChange(f: () => void) { listeners.add(f); return () => listeners.delete(f); }

/** Translate a string id, filling {name} placeholders. Unknown ids fall back to English, then to the id itself. */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = active[key] ?? EN[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return s;
}

/** Translate if the id exists, otherwise return the fallback text (used for data such as vehicle names). */
export function tOr(key: string, fallback: string, vars?: Record<string, string | number>): string {
  return active[key] !== undefined || EN[key] !== undefined ? t(key, vars) : fallback;
}

/** Translate a piece of game data (vehicle, weapon, map text) by its English source text. */
export function td(s: string): string {
  const d = active['d:' + s];
  if (d !== undefined) return d;
  // naval shell names follow "<calibre> AP|HE"; translate the shell type and keep the calibre
  const m = /^(.*\S) (AP|HE)$/.exec(s);
  return m && active['d:#' + m[2]] ? `${m[1]} ${active['d:#' + m[2]]}` : s;
}
