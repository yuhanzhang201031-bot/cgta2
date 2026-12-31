// Run from a v0 checkout with its existing development dependencies installed.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { fixtures, contourSource, clipSource } from './v0.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const data = fixtures();
const contour = contourSource();
const result = await build({
  absWorkingDir: here, entryPoints:['studio.js'], write:false, bundle:true,
  format:'esm', target:'es2022', metafile:true,
  define:{E3_ART:JSON.stringify(data)},
  plugins:[{name:'e3-visual-only',setup(b) {
    b.onResolve({filter:/^v0-clip$/},()=>({path:'clip',namespace:'e3-art'}));
    b.onLoad({filter:/.*/,namespace:'e3-art'},()=>({contents:clipSource(),loader:'ts',resolveDir:here}));
    b.onResolve({filter:/^v0-contour$/},()=>({path:'loft',namespace:'e3'}));
    b.onLoad({filter:/.*/,namespace:'e3'},()=>({contents:contour,resolveDir:here}));
  }}]
});
const inputs = Object.keys(result.metafile.inputs);
if (inputs.some(p => !p.startsWith('../../../../node_modules/three/') &&
    !['<define:E3_ART>','../../render/airkit.ts','e3:loft','e3-art:clip','studio.js','verify.js','paint.js','panels.js','fixture.js'].includes(p)))
  throw Error('Unexpected preview input ' + inputs.join(', '));
console.log('Browser inputs',inputs);
const html=readFileSync(new URL('./index.html',import.meta.url));
const port = Number(process.argv[2] || 43183);
createServer((req,res)=>{
  const path = req.url.split('?')[0];
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:");
  if (req.method==='GET' && (path==='/'||path==='/index.html')) {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(html);
  }
  if (req.method==='GET' && path==='/studio.js') {
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    return res.end(result.outputFiles[0].contents);
  }
  res.writeHead(404); res.end();
}).listen(port,'127.0.0.1',() => console.log('E3 · http://127.0.0.1:'+port+'/'));
