/**
 * Run with node preview.mjs. Builds one private, temporary HTML file.
 * No HTTP listener, remote imports, application entry point or bundler.
 */
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const read=f=>readFileSync(f,'utf8')
const here=fileURLToPath(new URL('./',import.meta.url))
const three=join(createRequire(import.meta.url).resolve('three'),'..')
const pack=text=>Buffer.from(text).toString('base64')
const src={}
for (const name of ['three.core.js','three.module.js']) src[name]=pack(read(join(three,name)))
for (const name of ['surfaces.js','brazil.js','architecture.js','props.js','index.js','gallery.js']) {
  src[name]=pack(read(join(here,name)))
}
const license=read(join(three,'../LICENSE'))
const boot='<script>\n/*\n'+license+'*/\n'+
  'const modules='+JSON.stringify(src)+'\n'+
  'const refs = {}\n'+
  'for (const [file, encoded] of Object.entries(modules)) {\n'+
  ' const bytes=Uint8Array.from(atob(encoded), c=>c.charCodeAt(0))\n'+
  ' const code=new TextDecoder().decode(bytes).replace(/from ([\\x22\\x27])([^\\x22\\x27]+)\\1/g,(line,q,path)=>{\n'+
  '  const dep=path==="three"?"three.module.js":path.slice(2)\n'+
  '  return refs[dep] ? "from "+q+refs[dep]+q : line\n'+
  ' })\n'+
  ' refs[file]=URL.createObjectURL(new Blob([code],{type:"text/javascript"}))\n'+
  '}\n'+
  'import(refs["gallery.js"]).catch(e=>{document.querySelector("#fail").textContent=e.message;console.error(e)})\n'+
  '</script>'
const html=read(join(here,'preview.html')).replace('</head>','<meta name="offline"></head>')
 .replace(/<script type="importmap">[\s\S]*?<\/script>\s*<script type="module"[^>]*><\/script>/,()=>boot)
const out=join(mkdtempSync(join(tmpdir(),'peace-d2-')),'airbase.html')
writeFileSync(out,html,{mode:0o600})
console.log(pathToFileURL(out).href)
