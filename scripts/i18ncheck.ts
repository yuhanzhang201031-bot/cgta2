// Reports translation ids used in the client that are missing from a language table.
import '../src/client/duelWords';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { EN } from '../src/client/lang/en';
import { ZH } from '../src/client/lang/zh';
import { JA } from '../src/client/lang/ja';
import { dataStrings } from './datastrings';
const tables: Record<string, Record<string, string>> = { en: EN, 'zh-CN': ZH, ja: JA };
const files: string[] = [];
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.ts$/.test(f) && !p.includes('/lang/')) files.push(p); } };
walk('src/client'); walk('src/shared');
const used = new Set<string>();
// every quoted 'prefix.name' literal whose prefix is a known table namespace counts as used (covers t(cond ? 'a' : 'b'))
const prefixes = new Set(Object.keys(EN).map((k) => k.split('.')[0]));
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/'([a-zA-Z0-9_]+)\.([a-zA-Z0-9_.\-]+)'(?!\s*\+)/g)) if (prefixes.has(m[1]) && !m[2].endsWith('.')) used.add(m[1] + '.' + m[2]);
}
let bad = 0;
for (const [id, tb] of Object.entries(tables)) {
  const miss = [...used].filter((k) => !(k in tb));
  if (miss.length) { bad++; console.log(`${id}: ${miss.length} missing`, miss.join(' ')); }
  if (id !== 'en') { const extra = Object.keys(EN).filter((k) => !(k in tb)); if (extra.length) { bad++; console.log(`${id}: ${extra.length} EN keys untranslated`, extra.join(' ')); } }
}
// game data: descriptive text (anything with ordinary lowercase words) must have a translation
const data = dataStrings();
for (const [id, tb] of Object.entries(tables)) {
  if (id === 'en') continue;
  const miss = data.filter((s) => !(('d:' + s) in tb) && /\b[a-z]{3,}\b/.test(s.replace(/\d+mm|\bkW\b/g, '')));
  if (miss.length) { bad++; console.log(`${id}: ${miss.length} data strings untranslated:`, miss.join(' | ')); }
}
console.log(`${data.length} data strings checked`);
console.log(`${used.size} literal ids used; ${bad ? 'problems found' : 'all present'}`);
process.exit(bad ? 1 : 0);
