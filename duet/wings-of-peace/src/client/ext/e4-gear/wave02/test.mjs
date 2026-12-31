// Repeat the checks in the actual local bench. The project already includes
// playwright-core. E4_CHROME is an optional path to an installed Chromium.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
const server=spawn(process.execPath,[fileURLToPath(new URL('./bench.mjs',import.meta.url))],
  {env:{...process.env,E4_PORT:'0'},stdio:['ignore','pipe','inherit']});
let browser;
try {
  const url=await Promise.race([
    once(server.stdout,'data').then(([s])=>s.toString().trim()),
    once(server,'exit').then(()=>{throw Error('Bench startup failed')})
  ]);
  const counts={mig29:4,su25:3,a10:3,tornado:4,f5e:3,viggen:6,kf21:3,mig19:3,
    mig25:4,su24:6,yak38:3,su47:4,f100:3,a4:3,yf23:3};
  if(process.env.E4_ID)assert.ok(Object.hasOwn(counts,process.env.E4_ID),'Unsupported id');
  for(const [id,num] of Object.entries(counts)){
    if(process.env.E4_ID&&process.env.E4_ID!==id)continue;
    browser=await chromium.launch({executablePath:process.env.E4_CHROME||undefined,
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--num-raster-threads=1','--disable-background-networking','--in-process-gpu','--single-process','--js-flags=--max-old-space-size=144']});
    const page=await browser.newPage({viewport:{width:1264,height:836}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('request',req=>assert.ok(req.url().startsWith(url),'Unexpected external request'));
    await page.goto(url+'?qa&air='+id);
    await page.waitForFunction(()=>document.body.dataset.ready==='yes');
    const shot=async name=>{
      if(out)await page.screenshot({path:resolve(out,name+'.jpg'),quality:91});
    };
    const read=()=>page.evaluate(()=>window.e4audit());
    const slider=(key,n)=>page.locator('#'+key).fill(String(n));
    const focus=key=>page.click('[data-view='+key+']');
    const check=(r,view,level)=>{
      assert.equal(r.view,view);
      assert.equal(r.active,level);
      assert.ok(r.sightlines>=9&&r.clear===r.sightlines,JSON.stringify(r));
      assert.ok(r.gaps.every(v=>v===0),JSON.stringify(r));
    };
    assert.equal(await page.inputValue('#air'),id);
    await page.click('#reset');
    const near=await read();
    assert.equal(near.id,id);
    assert.equal(near.wheels,num);
    check(near,'main','near');
    await shot(id+'-01-main');
    await focus('nose');
    const nose=await read();
    check(nose,'nose','near');
    await shot(id+'-02-nose');
    await focus('main');
    await slider('settle',100);
    assert.equal(await page.textContent('#b'),'100%');
    await shot(id+'-03-settled');
    await slider('open',51);
    assert.ok(await page.isDisabled('#settle'));
    assert.equal(await page.inputValue('#settle'),'0');
    await focus('belly');await shot(id+'-04-half');
    await slider('open',0);
    const closed=await read();
    assert.equal(closed.visibleMeshes,0);

    await shot(id+'-05-stowed');
    await slider('open',100);
    await focus('wide');await shot(id+'-06-extended');
    await page.click('#lod');await shot(id+'-07-far');
    await focus('main');
    const far=await read();
    check(far,'main','far');
    await focus('nose');
    const farNose=await read();
    check(farNose,'nose','far');
    await focus('front');
    await page.click('#solo');
    await page.locator('canvas').press('ArrowLeft');
    await page.locator('canvas').press('+');
    assert.equal(await page.getAttribute('#solo','aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    await page.click('#reset');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      document.querySelector('canvas').clientHeight>180));
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({near,far,nose,farNose,stowed:closed.visibleMeshes}));
    await browser.close();
    browser=null;
  }
  console.log('E4 / 02 PASS');
}finally{
  await browser?.close();
  server.kill();
}
