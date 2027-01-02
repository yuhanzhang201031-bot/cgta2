// Prepares the city map's modelled blocks and shops: gpt/ready/<folder>/near.glb and far.glb -> src/client/render/metroModels.
// How to run it, what goes in and what comes out: README.md beside this file.   node scripts/metro-bake/bake.mjs --help
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
/** id in the game: folder of the model, pixels per metre of its picture, cell of the distant massing in metres */
const MODELS = {
  sable: ['SableSwitch', 9, 1], meridian: ['pa33-meridian-hall', 8, 1.1], library: ['tidemark-library', 7, 1.1],
  aster: ['pa39-aster', 15, .55], harbor: ['pa39-harbor', 15, .55], loom: ['pa39-loom', 15, .55], rill: ['pa39-rill', 15, .55],
  // street buildings that live beside the client code as <name>.near.glb / <name>.far.glb
  bakery: ['civic/bakery', 11, 1.7], arcade: ['civic/arcade', 9, .9], brick: ['civic/brick-house', 11, .7],
};
const CIVIC = path.join(root, 'src/client/render/civicBistro');
const source = (dir, level) => dir.startsWith('civic/') ? path.join(CIVIC, `${dir.slice(6)}.${level}.glb`) : path.join(IN, dir, level + '.glb');
const HELP = `node scripts/metro-bake/bake.mjs [options]
  --only aster,rill   just these models (${Object.keys(MODELS).join(', ')}); default: all
  --in <folder>       where the model folders are; default gpt/ready
  --out <folder>      where the results go; default src/client/render/metroModels (what the game loads)
  --chrome <file>     the browser to use; default $CHROME_PATH, then an installed Chrome or Edge, then Playwright's own Chromium`;

const fail = (m) => { console.error(m); process.exit(1); };
const opt = {};
for (let i = 2; i < process.argv.length; i++) {
  const [k, v] = process.argv[i].split(/=(.*)/s);
  if (k === '--help' || k === '-h') { console.log(HELP); process.exit(0); }
  if (!['--only', '--in', '--out', '--chrome'].includes(k)) fail(`unknown option ${k}\n${HELP}`);
  opt[k.slice(2)] = v ?? process.argv[++i] ?? fail(`${k} needs a value\n${HELP}`);
}
// paths on the command line are relative to where you are; the defaults are inside this repository
const IN = opt.in ? path.resolve(opt.in) : path.join(root, 'gpt/ready'), OUT = opt.out ? path.resolve(opt.out) : path.join(root, 'src/client/render/metroModels');
const ids = opt.only ? opt.only.split(',').map((s) => s.trim()).filter(Boolean) : Object.keys(MODELS);
for (const id of ids) {
  if (!Object.hasOwn(MODELS, id)) fail(`no model called ${id}; there are ${Object.keys(MODELS).join(', ')}`);
  for (const f of ['near', 'far']) { const p = source(MODELS[id][0], f); if (!fs.existsSync(p)) fail(`missing ${p}\nsee scripts/metro-bake/README.md for where the models come from`); }
}

const need = async (name) => { try { return await import(name); } catch (e) { return fail(`${name} is not installed; run npm ci in ${root}\n(${e.message.split('\n')[0]})`); } };
const { build } = await need('esbuild'), { chromium } = await need('playwright-core');
const js = (await build({ entryPoints: [path.join(here, 'bake.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'error' })).outputFiles[0].contents;

// the page, the script and the models, for this machine only
const server = http.createServer((q, s) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (type, body) => { s.writeHead(200, { 'content-type': type }); s.end(body); };
  if (p === '/index.html') return send('text/html; charset=utf-8', fs.readFileSync(path.join(here, 'index.html')));
  if (p === '/bake.js') return send('text/javascript; charset=utf-8', js);
  const m = /^\/ready\/(.+)\/(near|far)\.glb$/.exec(p);
  if (m && Object.values(MODELS).some(([dir]) => dir === m[1])) return send('model/gltf-binary', fs.readFileSync(source(m[1], m[2])));
  s.writeHead(404); s.end();
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${server.address().port}`;

async function browser() {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])];
  const file = opt.chrome ?? process.env.CHROME_PATH;
  if (file) return chromium.launch({ executablePath: file, args });
  for (const channel of ['chrome', 'msedge', undefined]) try { return await chromium.launch({ channel, args }); } catch { /* not installed: try the next one */ }
  return fail('no browser found: install Chrome, or run "npx playwright-core install chromium", or give one with --chrome <file>');
}
const b = await browser();
fs.mkdirSync(OUT, { recursive: true });
// models.json holds every model: keep the ones not baked now
const list = path.join(OUT, 'models.json'), all = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : {};
let bad = 0;
for (const id of ids) {
  const [dir, ppm, cell] = MODELS[id], p = await b.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text().slice(0, 300)));
  try {
    await p.goto(site + '/index.html');
    const o = await p.evaluate((a) => window.bake(...a), [id, `ready/${dir}/near.glb`, `ready/${dir}/far.glb`, ppm, cell]);
    fs.writeFileSync(path.join(OUT, id + '.bin'), Buffer.from(o.bin, 'base64'));
    for (const k of ['color', 'glow']) fs.writeFileSync(path.join(OUT, id + (k === 'glow' ? '-glow' : '') + '.webp'), Buffer.from(o[k].split(',')[1], 'base64'));
    all[id] = { head: o.head, far: o.far };
    console.log(id, JSON.stringify(o.tris), 'far tris', o.far.i.length / 3, 'levels', o.levels.join(), o.pw + 'x' + o.ph);
  } catch (e) { bad++; errors.push(e.message); }
  for (const e of errors) console.error(id + ':', e);
  await p.close();
}
fs.writeFileSync(list, JSON.stringify(all));
await b.close(); server.close();
console.log(bad ? `${bad} of ${ids.length} failed` : `${ids.length} done -> ${OUT}`);
process.exit(bad ? 1 : 0);
