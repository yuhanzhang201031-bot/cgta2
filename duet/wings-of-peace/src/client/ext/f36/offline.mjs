// Rebuild the standalone art viewer only. Run inside this directory.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const folder=dirname(fileURLToPath(import.meta.url));
const req=createRequire(import.meta.url);
const esbuild=req('esbuild');
const repo=dirname(dirname(req.resolve('three')));
const deps=dirname(repo);
const target=resolve(folder,'.review');
mkdirSync(target,{recursive:true});
const {outputFiles}=await esbuild.build({
  entryPoints:[join(folder,'preview.mjs')],bundle:true,
  minify:true,legalComments:'inline',platform:'browser',target:'es2020',
  nodePaths:[deps],format:'iife',write:false
});
const notice=readFileSync(join(repo,'LICENSE'),'utf8');
const header='<!--\nTwo CC0 tree designs by Kayque Rotondo. https://github.com/kayquer/nature-countryside-low-poly-3d-models/tree/b0a362a284ca48d5d4dd2e6036de2ac5468183c2\nThree.js\n'+notice+'\n-->\n';
const source=readFileSync(join(folder,'index.html'),'utf8');
const html=source.replace('<script type="module" src="./preview.mjs"></script>',
  ()=>header+'<script>'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
writeFileSync(join(target,'F36.html'),html);
console.log('F36.html',Buffer.byteLength(html),'bytes');
