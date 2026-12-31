// Isolated, loopback-only viewer. No Vite plugins, app entry points or directory listing.
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {readFileSync} from 'node:fs'
const here = dirname(fileURLToPath(import.meta.url))
const directory = process.argv[2] ? resolve(process.argv[2]) : dirname(createRequire(import.meta.url).resolve('three'))
const port = Number(process.argv[3] || 0)
const allowed = new Map([['/',readFileSync(resolve(here,'index.html'))]])
for (const name of ['preview.mjs','moonplume.mjs','three.core.js','three.module.js']) {
  const data = readFileSync(resolve(name.endsWith('.mjs') ? here : directory,name))
  allowed.set('/'+name,data)
}
const server = createServer((req,res)=>{
  if (req.method!=='GET' || !allowed.has(req.url)) {
    res.writeHead(404).end()
    return
  }
  res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'")
  res.end(allowed.get(req.url))
})
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
