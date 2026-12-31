// Exercise the same loopback-only viewer used for manual review.
// Screenshots are compared in memory. No captures are saved.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium }=createRequire(import.meta.url)('playwright-core');
const runner=spawn(process.execPath,[fileURLToPath(new URL('preview.mjs',import.meta.url)),'0'],
  {stdio:['ignore','pipe','inherit']});
let browser;
try{
  const ready=await Promise.race([once(runner.stdout,'data'),once(runner,'exit').then(()=>{throw Error('Preview unavailable');})]);
  const url=ready[0].toString().trim().split(' ').pop();
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/$/);
  browser=await chromium.launch({
    headless:true,executablePath:process.env.D1_BROWSER||undefined,
    args:process.env.D1_SOFTWARE==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]
  });
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.route('**/*',route=>{
    const request=route.request().url();
    if(request.startsWith(url)||request.startsWith('data:'))return route.continue();
    errors.push(request);
    return route.abort();
  });
  await page.goto(url);
  const wait=(s,q)=>page.locator('canvas[data-ready="'+s+'-'+q+'"]').waitFor();
  const shot=()=>page.screenshot({type:'jpeg',quality:76});
  const getCounts=()=>page.locator('#counts').evaluate(o=>({...o.dataset}));
  const entries=[];
  for(const s of ['ash','steppe','chalk']){
    if(s!=='ash')await page.locator('button[data-id="'+s+'"]').click();
    await wait(s,'high');
    for(const q of ['high','low']){
      if(q==='low')await page.locator('#quality').click();
      await wait(s,q);
      const shots=[];
      for(const [i,v] of ['wide','near','air'].entries()){
        await page.locator('.views button').nth(i).click();
        assert.equal(new URL(page.url()).searchParams.get('view'),v);
        await page.keyboard.press('h');
        const frame=await shot();
        assert.ok(frame.length>8500&&shots.every(b=>!b.equals(frame)),'Empty or repeated render');
        shots.push(frame);
        await page.keyboard.press('h');
        const data=await getCounts();
        assert.ok(+data.triangles>1000 && +data.calls<=10 && +data.textures===3);
        entries.push({scene:s,quality:q,view:v,...data});
      }
    }
    if(s!=='steppe'){
      await page.locator('.views button').first().click();
      const still=await shot();
      await page.locator('#motion').click();
      await page.waitForTimeout(230);
      await page.locator('#motion').click();
      assert.ok(!still.equals(await shot()),'No visible water update');
    }
    await page.locator('#quality').click();
    await wait(s,'high');
  }
  await page.locator('#stats').click();
  assert.ok(await page.locator('#counts').isVisible());
  await page.keyboard.press('1');
  await wait('ash','high');
  const initial=await getCounts();
  assert.equal(+initial.textures,3);
  assert.equal(initial.geometries,entries[0].geometries);
  await page.keyboard.press('h');
  const normal=await shot();
  await page.mouse.move(440,290);
  await page.mouse.down();
  await page.mouse.move(512,300,{steps:2});
  await page.mouse.up();
  const dragged=await shot();
  assert.ok(!normal.equals(dragged),'Drag did not change the frame');
  await page.mouse.wheel(0,-320);
  await page.waitForTimeout(100);
  assert.ok(!dragged.equals(await shot()),'Zoom did not change the frame');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#stats').click();
  for(const s of ['steppe','chalk','ash']){
    await page.locator('button[data-id="'+s+'"]').click();
    await wait(s,'high');
    assert.ok(await page.locator('button:visible').evaluateAll(list=>list.every(o=>{
      const b=o.getBoundingClientRect();
      return b.x>=0&&b.right<=innerWidth&&b.y>=0&&b.bottom<=innerHeight;
    })));
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chromium:browser.version(),entries},null,2));
}finally{
  await browser?.close();
  runner.kill();
}
