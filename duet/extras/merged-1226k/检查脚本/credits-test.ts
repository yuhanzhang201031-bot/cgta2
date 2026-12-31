// Headless check of the credits list (happy-dom): opens, lists sections, shows a full licence, goes back, closes.
import {createRequire} from 'node:module';
const req=createRequire('/home/user/rv/tools/x.js');
const {Window}=req('happy-dom');
const win=new Window();Object.assign(globalThis,{window:win,document:win.document,localStorage:win.localStorage,KeyboardEvent:win.KeyboardEvent,HTMLElement:win.HTMLElement});
import assert from 'node:assert/strict';
const {setLang}=await import('../src/client/i18n');
for(const lang of ['zh-CN','en','ja'] as const){
 setLang(lang,false);
 const {openCredits,creditSections,SOURCE_URL}=await import('./_credits');
 const close=openCredits(document.body);
 const panel=document.querySelector('.cr-panel')!;
 assert.ok(panel,'panel');
 const secs=panel.querySelectorAll('section');assert.equal(secs.length,4);
 // the MiG-21 cockpit from the instruments task's list: authors, source and the GPL-3.0 text
 const first=secs[0];assert.ok(!first.querySelector('.cr-empty'),'model list not empty');
 assert.ok(first.textContent!.includes('MiG-21bis')&&first.textContent!.includes('Petar Jedvaj')&&first.textContent!.includes('FGUK'),'mig21 authors');
 assert.ok(first.querySelector('a[href="https://github.com/FGMEMBERS/MiG-21bis"]'),'mig21 source link');
 {const g=first.querySelector('.cr-lic[data-lic="GPL-3.0"]') as any;assert.ok(g,'gpl button');g.click();const txt=panel.querySelector('pre')!.textContent!;assert.ok(txt.includes('GNU GENERAL PUBLIC LICENSE')&&txt.includes('Version 3, 29 June 2007')&&txt.length>30000,'gpl-3.0 full text');(panel.querySelector('.cr-back') as any).click();}
 assert.equal(!!panel.querySelector('.cr-source'),!!SOURCE_URL,'source link only with an address');
 const rows=creditSections().reduce((n,s)=>n+s.rows.length,0);
 const buttons=panel.querySelectorAll('.cr-lic');assert.ok(buttons.length>5);
 (buttons[0] as any).click();
 const pre=panel.querySelector('pre.cr-licence')!;assert.ok(pre&&pre.textContent!.length>1000,'licence text');
 (panel.querySelector('.cr-back') as any).click();assert.ok(panel.querySelectorAll('section').length===4,'back to list');
 for(const id of ['CC-BY-4.0','ODbL-1.0','MIT-three']){const b=panel.querySelector(`.cr-lic[data-lic="${id}"]`) as any;assert.ok(b,id);b.click();assert.ok(panel.querySelector('pre')!.textContent!.length>800);(panel.querySelector('.cr-back') as any).click();}
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(document.querySelector('.cr-overlay'),null,'escape closes');
 openCredits(document.body);(document.querySelector('.cr-close') as any).click();assert.equal(document.querySelector('.cr-overlay'),null,'close button');
 console.log(lang,'sections',secs.length,'rows',rows,'licence buttons',buttons.length);
}
// an empty list from the instruments task still shows the line
{const {modelCredits}=await import('./_credits');assert.equal(modelCredits([]).length,0);}
console.log('credits: all passed');
