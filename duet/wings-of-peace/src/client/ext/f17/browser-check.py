"""Optional external QA. Requires Playwright, Chromium and Pillow. Uses only loopback preview."""
import subprocess, atexit
from pathlib import Path
import sys
root = Path(__file__).resolve().parent
tmp=root/'.work'
tmp.mkdir(exist_ok=True)
server=subprocess.Popen([sys.executable,'-B',str(root/'preview.py'),'--port','0',*sys.argv[1:]],stdout=subprocess.PIPE,text=True)
def stop():
    if server.poll() is None:server.terminate()
    server.wait()
atexit.register(stop)
url=server.stdout.readline().split()[-1]
import os,io
from playwright.sync_api import sync_playwright
from PIL import Image
W=tmp
mode='full'
errors=[];bad=[];submitted=[]
with sync_playwright() as p:
    ctx=p.chromium.launch_persistent_context(str(W/'profile'),executable_path=os.environ.get('F17_BROWSER'),headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disk-cache-size=1000000','--disable-background-networking'], viewport={'width':1440,'height':960}, device_scale_factor=1)
    page=ctx.pages[0]
    page.set_default_timeout(16000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r: bad.append([r.url,r.status]) if r.status>=400 else None)
    page.on('request',lambda r: submitted.append(r.url))
    page.goto(url)
    try:
        page.wait_for_selector('#stage[data-ready="f17-yak6-near-hero"]')
        print(page.title(),page.locator('#faces').inner_text(),ctx.browser.version,flush=True)
        print('GL',page.evaluate("document.querySelector('canvas').getContext('webgl2').getParameter(7938)"),flush=True)
        page.screenshot(path=str(W/'entry.jpg'),quality=93)
        if mode=='full':
            page.set_viewport_size({'width':390,'height':844})
            page.click('[data-model="f17-be8"]');page.click('#far');page.click('[data-view="top"]')
            page.screenshot(path=str(W/'mobile.jpg'),full_page=True,quality=95)
            print('mobile overflow',page.evaluate("document.documentElement.scrollWidth-innerWidth"),flush=True)
            page.click('#near');page.click('#reset');page.click('#light');page.screenshot(path=str(W/'night.jpg'),full_page=True,quality=95);page.click('#light')
            page.keyboard.press('ArrowLeft')
            assert page.get_attribute('#stage','data-ready')=='f17-an2-near-hero'
            page.mouse.move(186,250);page.mouse.down();page.mouse.move(236,228,steps=3);page.mouse.up();page.mouse.wheel(0,-144)
            assert page.get_attribute('#stage','data-ready')=='f17-an2-near-free'
            page.click('#reset')
            page.keyboard.press('1')
            assert page.get_attribute('#stage','data-ready')=='f17-yak6-near-hero'
        page.set_viewport_size({'width':1360,'height':782})
        page.add_style_tag(content='header,aside,footer{display:none}main{display:block}article{display:block} #stage{height:100vh;min-height:0} #caption,.count,#toolbar{opacity:0} #toolbar{visibility:visible}')
        ids=page.locator('nav button').evaluate_all('(a)=>a.map(x=>x.dataset.model)')
        assert len(ids)==8
        views= ['hero','side','top','front','back','far']
        for view in views:
            sheet=Image.new('RGB',(1080,4*305),'white')
            page.click('#far' if view=='far' else '#near')
            v='hero' if view=='far' else view
            page.click('[data-view="'+v+'"]')
            for i,k in enumerate(ids):
                page.keyboard.press(str(i+1))
                expected=k+('-far-' if view=='far' else '-near-')+v
                assert page.get_attribute('#stage','data-ready')==expected
                img=Image.open(io.BytesIO(page.screenshot())).convert("RGB")
                img.save(W/(view+str(i)+'.jpg'),quality=95,subsampling=0)
                sheet.paste(img.resize((532,303),Image.Resampling.LANCZOS),((i%2)*540,(i//2)*305))
            sheet.save(W/(view+'.jpg'),quality=93)
            print(view,'ok',flush=True)
    finally:
        print(errors,bad,sorted(set(submitted)),flush=True)
        ctx.close()
    assert all(req.startswith(url.rsplit('/',1)[0]+'/') for req in submitted)
    assert not errors and not bad

