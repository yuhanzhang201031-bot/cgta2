// Export a single-file browser build for offline use; no server or CDN required.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
const {outputFiles} = await build({
  entryPoints: ['src/client/main.ts'], loader: {'.webp':'dataurl','.jpg':'dataurl'}, bundle: true, write:false, minify:true, format:'iife',
  define: {'import.meta.env.DEV': 'false'}, platform:'browser', target:'es2020', outfile:'game.js'
});
const text = ext => outputFiles.find(f=>f.path.endsWith(ext)).text;
const js=text('.js'), css=text('.css');
new Script(js);
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Unsafe HTML closing tag');
const notice = readFileSync('licenses/three.txt','utf8');
if (notice.includes('--')) throw Error('HTML comment delimiter in license');
const html=readFileSync('index.html','utf8').replace(/<link[^>]+>/g,'')
  .replace('</head>',()=> '<!--\n'+notice+'\n-->\n</head>')
  .replace('<html lang="en">','<html lang="zh-CN" data-dock-default="zh-CN">')
  .replace('</head>', ()=>'<style>'+css+'</style></head>')
  .replace(/<script[^>]*><\/script>/,()=>'<script>'+js+'</script>');
writeFileSync('dist/Steel-Horizon.html',html);
console.log('Standalone HTML exported and parsed:',html.length);
