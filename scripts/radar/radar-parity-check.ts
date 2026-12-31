// 证明离线和服务器算出来一样。
//  1. 同一局空战（20 架，含一名玩家），服务器包走 Room，离线包走 LocalTransport，帧率还忽快忽慢，每一步的雷达状态逐位比较；
//  2. 服务器的数据经过 JSON 传到玩家那里，和离线直接拿到的，用 decodeRadar 解开后逐项比较；
//  3. 把这一局喂给雷达的数交给别的引擎重放（装了 bun 就用它，它和苹果手机的 Safari 是同一个引擎），再比一次。
// 运行：npx tsx scripts/radar/radar-parity-check.ts [秒数，默认 120]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { decodeRadar } from '../../src/shared/radar/radarWire';
import type { Report } from './parity-room';

const secs = Number(process.argv[2] ?? 120), steps = secs * 40, dir = mkdtempSync(join(tmpdir(), 'radar-parity-')), here = fileURLToPath(new URL('.', import.meta.url));
const loader = Object.fromEntries(['.css', '.glb', '.png', '.jpg', '.webp', '.svg', '.mp3', '.mp4', '.webm', '.woff2'].map((e) => [e, 'empty' as const]));
// 服务器包的参数和 package.json 的 build:server 一样；离线包和 vite.config.ts 一样是 es2020，并且压缩过
await build({ entryPoints: [join(here, 'parity-server.ts')], outfile: join(dir, 'server.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node18', external: ['ws'], logLevel: 'error' });
await build({ entryPoints: [join(here, 'parity-offline.ts')], outfile: join(dir, 'offline.mjs'), bundle: true, platform: 'browser', format: 'esm', target: 'es2020', minify: true, loader, logLevel: 'error' });
await build({ entryPoints: [join(here, 'parity-replay.ts')], outfile: join(dir, 'replay.mjs'), bundle: true, platform: 'browser', format: 'esm', target: 'es2020', minify: true, logLevel: 'error' });

let bad = 0;
const ok = (name: string, v: boolean, extra = '') => { console.log(`${v ? '通过' : '失败'}  ${name}${extra ? '：' + extra : ''}`); if (!v) bad++; };
// 两边各开一个进程，互不影响
const shim = `const g=globalThis;g.localStorage??={getItem:()=>null,setItem(){},removeItem(){}};g.navigator??={language:'zh-CN',userAgent:''};g.document??={documentElement:{lang:'zh-CN',dataset:{}},addEventListener(){},querySelector:()=>null};`;
const go = (code: string, bin = process.execPath) => { const f = join(dir, `run-${Math.random().toString(36).slice(2)}.mjs`); writeFileSync(f, code); const r = spawnSync(bin, [f], { encoding: 'utf8', maxBuffer: 1 << 30 }); if (r.status !== 0) throw new Error(r.stderr || String(r.error)); };
const url = (f: string) => JSON.stringify(pathToFileURL(join(dir, f)).href), out = (f: string) => JSON.stringify(join(dir, f)), read = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
go(`import{writeFileSync}from'node:fs';const{run}=await import(${url('server.mjs')});writeFileSync(${out('server.json')},JSON.stringify(run(${steps},true)));process.exit(0)`);
go(`import{writeFileSync}from'node:fs';${shim}const{run}=await import(${url('offline.mjs')});writeFileSync(${out('offline.json')},JSON.stringify(run(${steps})));process.exit(0)`);
const s: Report = read('server.json'), o: Report = read('offline.json');
const diff = (a: string[], b: string[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i; return -1; };

console.log(`一局 ${secs} 秒，${s.steps} 步。雷达里发生的事：${JSON.stringify(s.kinds)}`);
const n = (k: string) => Object.entries(s.kinds).reduce((t, [q, v]) => t + (q.startsWith(k) ? v : 0), 0);
ok('这一局里搜索、跟踪、锁定、丢失、干扰都发生过', ['seen', 'track', 'lock', 'lost', 'unlock', 'jam'].every((k) => n(k) > 0));
const d1 = diff(s.digests, o.digests); ok('每一步的雷达状态，服务器和离线逐位相同', d1 < 0 && s.steps === steps && o.steps === steps, d1 < 0 ? `${steps} 步` : `第 ${d1} 步开始不同`);
const d2 = s.me.findIndex((v, i) => JSON.stringify(decodeRadar(JSON.parse(v))) !== JSON.stringify(decodeRadar(JSON.parse(o.me[i])))); const live = s.me.filter((v) => v !== 'null').length;
ok('玩家雷达屏拿到的数据相同', d2 < 0 && live > 100, `${live} 份快照`);
const locked = s.me.filter((v) => decodeRadar(JSON.parse(v))?.contacts.some((c) => c.state === 3)).length; ok('玩家在这一局里锁定过敌机', locked > 0, `${locked} 份快照里锁着`);
const names: [string, string][] = [['Node（V8，和 Chrome、安卓同一个引擎）', process.execPath]];
if (spawnSync('bun', ['--version']).status === 0) names.push(['Bun（JavaScriptCore，和苹果 Safari 同一个引擎）', 'bun']); else console.log('跳过  没装 bun，没有比 Safari 的引擎');
writeFileSync(join(dir, 'trace.json'), JSON.stringify(s.trace));
for (const [name, bin] of names) {
  go(`import{readFileSync,writeFileSync}from'node:fs';const{replay}=await import(${url('replay.mjs')});writeFileSync(${out('replay.json')},JSON.stringify(replay(JSON.parse(readFileSync(${out('trace.json')},'utf8')),4000)));process.exit(0)`, bin);
  const d = diff(s.digests, read('replay.json')); ok(`同样的输入在 ${name} 里重放，逐位相同`, d < 0, d < 0 ? `${steps} 步` : `第 ${d} 步开始不同`);
}
console.log(`用时：雷达平均每步 ${(s.radarMs / steps).toFixed(3)} 毫秒，整局每步 ${(s.stepMs / steps).toFixed(3)} 毫秒`);
console.log(bad ? `\n${bad} 项失败` : '\n离线和服务器一致');
process.exit(bad ? 1 : 0);
