// Optional offline review. Requires Playwright and an installed browser.
import {createRequire} from 'node:module';
import {serve} from './serve.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const home=fileURLToPath(new URL('.',import.meta.url));
const output=join(home,'review');
await mkdir(output,{recursive:true});
const {server,url}=await serve();
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.F28_CHROMIUM||undefined,headless:true,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-shader-disk-cache','--disable-background-networking','--no-first-run','--disable-extensions']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>{console.log(e);errors.push(String(e))});
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,240));if(m.type()==='error')errors.push(m.text())});
  await page.route('**/*',route=>route.request().url().startsWith(new URL(url).origin+'/')?route.continue():route.abort());
  async function open(query){
    await page.goto(url+query);
    await page.waitForSelector('body[data-ready=true]',{timeout:40000});
    await page.evaluate(()=>document.fonts.ready);
  }
  const shots=process.argv.slice(2);
  const shoot=async name=>page.screenshot({path:join(output,name+'.png'),fullPage:true});
  if(!shots.length||shots.includes('live')){
    await open('');
    const results=await page.evaluate(async()=>(await import('./checks.js')).inspect());
    console.log(results.map(r=>[r.id,r.near.tris,r.far.tris]));
    await shoot('00-studio');
    const status=await page.evaluate(async()=>{
      const click=q=>{const b=document.querySelector(q);b.click();if(b.getAttribute('aria-pressed')!=='true')throw Error(q)};
      const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');
      const rows=[];
      for(const btn of document.querySelectorAll('[data-id]')){
        btn.click();if(btn.querySelector('b').textContent!==document.getElementById('name').textContent)throw Error('name');
        for(const level of ['near','far']){
          click('[data-level='+level+']');
          for(const mode of ['front','side','rear','top']){
            click('[data-angle='+mode+']');
            const w=canvas.width,h=canvas.height,pixels=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            let left=w,right=-1,low=h,high=-1,area=0;
            for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)if(pixels[i]>238) {
              left=Math.min(left,x);right=Math.max(right,x);
              low=Math.min(low,y);high=Math.max(high,y);area++;
            }
            if(area<w*h*.03||left<2||low<88||right>w-3||high>h-160||gl.getError())throw Error(JSON.stringify({id:btn.dataset.id,level,mode,area,left,right,low,high}));
            rows.push([btn.dataset.id,level,mode,area,left,right,low,high]);
          }
        }
      }
      return {rows,renderer:gl.getParameter(gl.RENDERER),resolution:[canvas.width,canvas.height]};
    });
    console.log('verified frames',status.rows.length);
    await page.setViewportSize({width:390,height:844});
    await page.locator('[data-id="ratel"]').click();
    await page.locator('[data-level=near]').click();await page.locator('[data-angle=front]').click();
    await page.waitForTimeout(350);
    if(await page.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('viewport overflow');
    await shoot('01-mobile');
    await writeFile(join(output,'results.json'),JSON.stringify({results,status,errors,browser:browser.version()},null,2));
  }
  await page.setViewportSize({width:1680,height:900});
  for(const [i,view] of ['front','side','rear','a','b'].entries()){
    if(shots.length&&!shots.includes(view))continue;
    await open('?sheet='+view);
    console.log(view,await page.evaluate(()=>document.body.scrollHeight));
    await shoot('0'+(i+2)+'-'+view);
  }
  if(errors.length)throw Error(errors.join('\n'));
} finally {
  await browser?.close();server.close();
}
