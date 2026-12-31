const { JSDOM } = require('jsdom'); const fs = require('fs'); const crypto = require('crypto');
const dom = new JSDOM(fs.readFileSync(process.argv[2], 'utf8'), { runScripts: 'dangerously', beforeParse(w) { w.TextDecoder = require('util').TextDecoder; } });
const w = dom.window, out = [];
const btn = [...w.document.querySelectorAll('button')];
for (const b of btn) { b.click(); out.push(crypto.createHash('md5').update(w.document.querySelector('#view').innerHTML).digest('hex').slice(0, 10)); }
console.log(out.join(' '), w.document.querySelector('#view').innerHTML.length);
