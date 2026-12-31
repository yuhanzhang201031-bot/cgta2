// Optional build tool for a standalone preview. Tested with esbuild 0.25.11.
// Use the game's existing dependency tree or a separate local development copy.
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  ttf: 'font/ttf',
  bin: 'application/octet-stream',
};
const inlineAssets = {
  name: 'inline-intro-assets',
  setup(builder) {
    builder.onLoad({ filter: /[\\/]assets\.js$/ }, ({ path }) => {
      const source = readFileSync(path, 'utf8');
      const contents = source.replace(
        /new URL\(\s*['"]\.\/assets\/([\w.\-]+)['"],\s*import\.meta\.url\s*,?\s*\)\.href/g,
        (_, file) => {
          const type = mime[file.split('.').pop()];
          const bytes = readFileSync(join(root, 'assets', file));
          return JSON.stringify('data:' + type + ';base64,' + bytes.toString('base64'));
        },
      );
      if (contents.includes('import.meta.url')) throw Error('Unresolved preview asset');
      return { contents, loader: 'js' };
    });
  },
};
const result = await build({
  entryPoints: [join(root, 'preview.js')],
  bundle: true,
  minify: true,
  legalComments: 'inline',
  platform: 'browser',
  format: 'iife',
  target: 'es2020',
  write: false,
  plugins: [inlineAssets],
});
const licenses = readdirSync(join(root, 'licenses'))
  .sort()
  .map((name) => name + '\n' + readFileSync(join(root, 'licenses', name), 'utf8'));
const attribution = readFileSync(join(root, 'SOURCES.md'), 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>和平之翼 · A5</title>
<style>html,body,main{margin:0;width:100%;height:100%;overflow:hidden;background:#0b1d36}main{position:relative}canvas{display:block;width:100%;height:100%}</style>
</head><body><main></main>
<script>${safe(result.outputFiles[0].text)}</script>
<script type="text/plain" id="credits">${safe([attribution, ...licenses].join('\n\n'))}</script>
</body></html>`;
writeFileSync(join(root, 'preview.html'), html);
