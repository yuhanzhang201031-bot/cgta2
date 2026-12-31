/** Play the public local offline route in Chromium. No debug entry, server or external requests. */
import {strict as a} from 'node:assert';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const src=pathToFileURL(resolve(process.argv[2])).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 for(const [width,height,touch] of [[1280,720,false],[390,844,true],[844,390,true]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,locale:'zh-CN'});
  const p=await ctx.newPage(),errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));
  await ctx.route(/^(?:https?|wss?):/,r=>{network.push(r.request().url());return r.abort();});
  await p.goto(src+'#offline-missions/district');const use=p.locator('.gp-use'),cab=p.locator('.gp-cab');
  await use.waitFor();a(await use.isEnabled());a(!(await cab.isVisible()));
  if(touch)await use.tap();else await p.keyboard.press('e');
  await cab.waitFor();if(touch)await cab.tap();else await p.keyboard.press('x');
  await p.waitForFunction(()=>window.app?.ground?.cabin?.root?.visible);
  a.equal(await cab.getAttribute('aria-pressed'),'true');
  const box=await cab.boundingBox();a(box.width>=44&&box.height>=44&&box.x+box.width<=width&&box.y+box.height<=height);
  if(process.env.SCREENSHOT_DIR)await p.screenshot({path:resolve(process.env.SCREENSHOT_DIR,'slate-driver-'+width+'.png')});
  if(touch)await use.tap();else await p.keyboard.press('e');
  await p.waitForFunction(()=>{const g=window.app?.ground;return g&&!g.state.active&&!g.state.transfer&&!g.cabin.root.visible&&g.range.tank.root.visible});
  a.deepEqual(network,[]);a.deepEqual(errors,[]);console.log('offline district: board → driver view → step onto ground:',width,height,'button',box);
  await ctx.close();
 }
}finally{await browser.close();}
