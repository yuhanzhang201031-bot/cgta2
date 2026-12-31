import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';

const start=pathToFileURL(resolve(process.argv[2])).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try {
  for(const [width,height,touch] of [[1280,800,false],[390,844,true],[844,390,true]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,locale:'zh-CN',reducedMotion:touch?'reduce':'no-preference'});
    const page=await context.newPage(),requests=[],errors=[];
    await context.route(/^(?:https?|wss?):/,r=>{requests.push(r.request().url());return r.abort();});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',c=>{if(c.type()==='error'||c.text().startsWith('Title harbor unavailable'))errors.push(c.text())});
    await page.goto(start);
    const entry=page.locator('#sh-title-enter'),skip=page.locator('#sh-title-skip');
    assert.equal(await skip.count(),0);
    assert(await entry.isHidden()&&await entry.isDisabled());
    await page.keyboard.press('Escape');await page.keyboard.press('Enter');
    assert(await entry.isHidden());
    await entry.waitFor({state:'visible',timeout:35000});
    assert(await page.locator('video').evaluate(v=>v.ended));
    assert.equal(await page.locator('.sh-title h1').innerText(),'Wings of Peace');
    for(const b of [entry]){
      const r=await b.boundingBox();assert(r && r.height>=44 && r.x>=0 && r.y>=0 && r.x+r.width<=width && r.y+r.height<=height);
    }
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'sh-title-enter');
    if(touch)assert.equal(await page.locator('.sh-title-art').evaluate(e=>getComputedStyle(e).animationName),'none');
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:resolve(process.env.SCREENSHOT_DIR,`title-${width}.jpg`)});
    if(touch)await entry.tap();else await entry.click();
    await page.locator('.sh-menu-board').waitFor();
    assert.equal(await page.locator('.sh-title').count(),0);
    await page.waitForFunction(()=>window.app?.harbor?.scene?.children?.some(o=>o.isInstancedMesh));
    assert.equal(await page.locator('#b-online').isVisible(),false);
    const state=await page.evaluate(()=>({scene:window.app?.harbor?.scene.children.length, drawCalls:window.app?.renderer.info.render.calls}));
    assert(state.scene>0&&state.drawCalls>0&&state.drawCalls<=21);
    assert(await page.locator('#b-tut').isVisible());
    assert(await page.locator('#b-ground-practice').isVisible());
    if(touch)assert.equal(await page.locator('#rotate').isVisible(),false);
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:resolve(process.env.SCREENSHOT_DIR,`harbor-${width}.jpg`)});
    await page.reload();
    await page.locator('.sh-title').waitFor();
    assert(await entry.isHidden());
    assert.deepEqual(requests,[]); assert.deepEqual(errors,[]);
    await context.close();
    console.log(width,height,state);
  }
  for(const [route,ready] of [['#ground-practice','body.ground-practice-open'],['#offline-missions/district','body.ground-practice-open'],['#dock','[class*="dock"]'],['?room=invalid-code','.sh-menu-board']]){
    const context=await browser.newContext({viewport:{width:900,height:600}});
    const page=await context.newPage();await page.goto(start+route);
    await page.locator(ready).first().waitFor({timeout:30000});
    assert.equal(await page.locator('.sh-title').count(),0);
    await context.close();
    console.log('direct route bypass:',route);
  }
} finally { await browser.close(); }
