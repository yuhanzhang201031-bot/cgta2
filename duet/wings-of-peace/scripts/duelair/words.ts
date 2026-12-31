// Every text of the aircraft in duelair.ts has a Chinese and a Japanese version.
import { DUEL_AIR } from '../../src/shared/duelair';
import '../../src/client/duelWords';
import { ZH } from '../../src/client/lang/zh';
import { JA } from '../../src/client/lang/ja';
const all = new Set<string>();
for (const v of DUEL_AIR) { all.add(v.name); all.add(v.role); all.add(v.desc); for (const l of v.loadouts ?? []) { all.add(l.name); for (const w of l.weapons) all.add((w as any).name); } }
let bad = 0;
for (const [n, t] of [['zh', ZH], ['ja', JA]] as const) { const miss = [...all].filter(s => !(('d:' + s) in t) && !/^(R-73|AIM-|GBU-)/.test(s)); if (miss.length) { bad++; console.log(n, 'missing:', miss.join(' | ')); } }
console.log(all.size, 'texts', bad ? 'PROBLEMS' : 'ok'); process.exit(bad ? 1 : 0);
