// Build only this directory's art entry and the existing local dependency.
// Works without a server. The generated review file remains in f34/.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const dir=dirname(fileURLToPath(import.meta.url));
const require=createRequire(import.meta.url);
const {buildSync}=require('esbuild');
const three=join(dirname(require.resolve('three')),'three.module.js');
const result=buildSync({
  absWorkingDir:dir, entryPoints:['gallery.js'], bundle:true, write:false,
  platform:'browser', target:'es2022', format:'iife', legalComments:'inline',
  alias:{three},minify:true,metafile:true
});
const allow=['garden.js','gallery.js','index.js','hangar.js','orchard.js','valley.js','mesh.js'];
for(const file of Object.keys(result.metafile.inputs)){
  if(!allow.includes(file)&&!/[\\/]three[\\/]build[\\/]three\.(core|module)\.js$/.test(file))
    throw Error('unexpected art dependency '+file);
}
const license=readFileSync(join(dir,'THREE-LICENSE.txt'),'utf8');
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html=readFileSync(join(dir,'preview.html'),'utf8')
  .replace('<!-- ART -->',()=>'<script>/*'+license+'*/\n'+code+'</script>');
const resultFile=join(dir,'F34-preview.local.html');
writeFileSync(resultFile,html);
console.log(pathToFileURL(resultFile).href);
