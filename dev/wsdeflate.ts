// usage: npx tsx dev/wsdeflate.ts ws://127.0.0.1:8080/ws  -> whether Chromium and the server agree on permessage-deflate
// (opens the server's page first: from about:blank the connection failed in this sandbox)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage();
const u = process.argv[2];
const resp = await p.goto(u.replace('ws://', 'http://').replace('/ws', '/')).catch((e) => String(e).slice(0, 120));
const r = await p.evaluate((u) => new Promise((res) => { const w = new WebSocket(u); w.onopen = () => { w.send(JSON.stringify({ t: 'hello', v: 3, name: 'Ext' })); }; w.onmessage = (e) => { res({ ext: w.extensions, first: String(e.data).slice(0, 40) }); w.close(); }; w.onerror = (e) => res('error ' + w.readyState); }), u);
console.log(u, typeof resp === 'string' ? resp : resp?.status(), JSON.stringify(r));
await b.close();
