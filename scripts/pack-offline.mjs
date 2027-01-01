#!/usr/bin/env node
// Build a direct-open offline copy of the Vite client. No transport or server is
// shipped; the browser runs the game's existing local simulation.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { Script } from 'node:vm';

const [clientArg, outputArg] = process.argv.slice(2);
if (!clientArg || !outputArg || !outputArg.endsWith('.html')) {
  console.error('Usage: node scripts/pack-offline.mjs <fresh-vite-output-dir> <output.html>');
  process.exit(2);
}
const client = await realpath(clientArg), output = resolve(outputArg);
const MIME = {
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.gif':'image/gif', '.avif':'image/avif',
  '.glb':'model/gltf-binary', '.bin':'application/octet-stream', '.r16':'application/octet-stream', '.json':'application/json', '.ttf':'font/ttf', '.woff2':'font/woff2', '.woff':'font/woff', '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.mp4':'video/mp4', '.webm':'video/webm',
};
const resources = new Map();
function inside(path) {
  const r = relative(client,path);
  if (!r || r === '..' || r.startsWith('../') || r.startsWith('..\\') || isAbsolute(r)) throw new Error('Asset is outside the client output: ' + path);
  return path;
}
async function local(base, url) {
  if (!url || /[:?#%]|^[/\\]/.test(url)) throw new Error('Expected a relative asset path, got ' + url);
  return inside(await realpath(inside(resolve(base,url))));
}
async function inline(base, url) {
  const path = await local(base,url);
  if (!resources.has(path)) {
    const mime = MIME[extname(path).toLowerCase()];
    if (!mime) throw new Error('No offline MIME mapping for ' + path);
    const bytes = await readFile(path);
    resources.set(path,{uri:'data:' + mime + ';base64,' + bytes.toString('base64'),bytes:bytes.length});
  }
  return resources.get(path).uri;
}
async function replaceAsync(source, pattern, replace) {
  let out = '', end = 0;
  for (const item of source.matchAll(pattern)) {
    out += source.slice(end,item.index) + await replace(...item);
    end = item.index + item[0].length;
  }
  return out + source.slice(end);
}
const html = await readFile(join(client,'index.html'),'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)];
if (scripts.length !== 1) throw new Error('Expected one Vite module entry; found '+scripts.length);
const entry = await local(client,scripts[0][1]);
const bundled = await build({
  entryPoints:[entry], platform:'browser', format:'iife', target:'es2020',
  bundle:true, minify:true, legalComments:'inline', metafile:true, write:false,
  define:{'import.meta.url':'window.location.href'},
  plugins:[{name:'ship-photo-data-uris',setup(b) {
    b.onLoad({filter:/\.m?js$/},async ({path})=>{
      inside(path);
      const code = await readFile(path,'utf8');
      const contents = await replaceAsync(code,
        /new URL\(\s*(["'])([^"']+)\1\s*,\s*import\.meta\.url\s*\)\.href/g,
        async (_tag,_q,url)=>JSON.stringify(await inline(dirname(path),url)));
      // everything is in this one file: nothing to preload (the policy below would refuse it and the first try would fail)
      return {contents:contents.replace(/__vite__mapDeps\(\[[\d,\s]*\]\)/g,'[]'),loader:'js',resolveDir:dirname(path)};
    });
  }}],
});
if (bundled.outputFiles.length !== 1 || Object.values(bundled.metafile.outputs).some(f=>f.imports.length)) {
  throw new Error('Offline JS still has external imports; refusing to ship.');
}
const code = bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
new Script(code,{filename:'steel-horizon-offline-inline.js'});

let styles = '';
const sheets = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/gi)];
for (const [,url] of sheets) {
  const css = await local(client,url);
  const source = await readFile(css,'utf8');
  if (/@import\b/.test(source)) throw new Error('Offline CSS cannot import another stylesheet.');
  styles += await replaceAsync(source,/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+))\s*\)/g,
    async (tag,a,b,c)=>{
      const path = (a??b??c??'').trim();
      return path.startsWith('data:') || path.startsWith('#') ? tag : 'url("' + await inline(dirname(css),path) + '")';
    });
}
if (!styles) throw new Error('Expected bundled CSS.');
styles = styles.replace(/<\/style/gi,'<\\/style') + '\n#b-online,[data-historical-exhibit],[data-exhibit-archive]{display:none!important}' // no server, and the museum pages are separate files;
const favicon = html.match(/<link\b[^>]*\brel="icon"[^>]*\bhref="([^"]+)"[^>]*>/i)?.[1];
const icon = favicon ? '<link rel="icon" href="' + await inline(client,favicon) + '">' : '';
// the menu's own classic script (public/cgta-menu) runs after the page is parsed, as `defer` does online
let classic = '';
for (const [tag,url] of html.matchAll(/<script\b(?![^>]*type="module")[^>]*\bdefer\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)) {
  const js = (await readFile(await local(client,url),'utf8')).replace(/<\/script/gi,'<\\/script');
  new Script(js,{filename:url}); classic += '<script>'+js+'</script>\n';
}
// An encrypted skin file next to the game (public/skins/private-skin.bin) is read with fetch online; a page opened
// from disk cannot fetch, so the offline edition carries it in the page. It stays encrypted: only a redeem code opens it.
let skinBundle = '';
try {
  const b = JSON.parse(await readFile(join(client,'skins','private-skin.bin'),'utf8'));
  if (b.kdf !== 'PBKDF2-SHA256' || !b.salt || !b.iv || !b.data) throw new Error('skins/private-skin.bin is not an encrypted skin file.');
  const keep = {v:b.v,kdf:b.kdf,iter:b.iter,salt:b.salt,iv:b.iv,data:b.data};
  skinBundle = '<script>window.__SH_PRIVATE_BUNDLE__=' + JSON.stringify(keep).replace(/</g,'\\u003c') + ';</script>\n';
} catch (e) { if (e.code !== 'ENOENT') throw e; }
let page = html.replace(/<link\b[^>]*>/gi,'').replace(scripts[0][0],'').replace(/<script\b(?![^>]*type="module")[^>]*\bdefer\b[^>]*>\s*<\/script>/gi,'');
if (/<script\b|\b(src|href)=["'][^"'#]/i.test(page)) throw new Error('Unrecognized external HTML asset.');
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src data: blob:; frame-src about:; object-src 'none'; base-uri 'none'";
page = page.replace('<head>', '<head>\n<meta http-equiv="Content-Security-Policy" content="' + policy + '">\n')
  .replace('</head>',()=>icon+skinBundle+'<style>'+styles+'</style>\n</head>')
  .replace('</body>',()=>classic+'<script>'+code+'</script>\n</body>');
await mkdir(dirname(output),{recursive:true});
await writeFile(output,page,'utf8');
console.log(JSON.stringify({
  file:basename(output),bytes:Buffer.byteLength(page),embeddedResources:resources.size, encryptedSkin:!!skinBundle,
  sourceEntry:relative(client,entry), sha256:createHash('sha256').update(page).digest('hex'),
},null,2));
