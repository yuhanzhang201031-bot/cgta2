"""Reproduce the isolated preview audit using Python Playwright and Chromium."""
from pathlib import Path
import argparse, json, os, shutil, threading
from playwright.sync_api import sync_playwright
from preview import DEFAULT_THREE, serve

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--three',type=Path,default=DEFAULT_THREE)
    parser.add_argument('--output',type=Path,default=Path('proof'))
    parser.add_argument('--quick',action='store_true')
    opt=parser.parse_args()
    out=opt.output
    out.mkdir(parents=True,exist_ok=True)
    messages=[]
    external=[]
    stats={}
    with serve(opt.three.resolve(),0) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        root='http://127.0.0.1:'+str(server.server_port)
        browser=pw.chromium.launch(executable_path=os.environ.get('F13_CHROMIUM') or shutil.which('chromium'),headless=True,
           args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-shader-disk-cache'])
        page=browser.new_page(viewport={'width':1540,'height':1024},device_scale_factor=1)
        page.on('console',lambda m:messages.append(m.text) if m.type in ['error','warning'] else None)
        page.on('pageerror',lambda e:messages.append(str(e)))
        def limit(route):
            if route.request.url.startswith(root+'/'):route.continue_()
            else:
                external.append(route.request.url)
                route.abort()
        page.route('**/*',limit)
        page.goto(root+'/preview.html')
        if not page.locator('#error').is_hidden():raise RuntimeError(messages)
        def click(k,v):
            page.locator('button[data-'+k+'="'+v+'"]').click()
        def capture(name):
            page.screenshot(path=out/(name+'.png'),timeout=30000)
        for model in ['kj500','a50']:
            click('id',model)
            click('level','near')
            for v in (['hero','side'] if opt.quick else ['hero','front','side','plan','rear','lower','detail']):
                click('view',v)
                assert page.locator('canvas').get_attribute('data-state')==model+'/near/'+v
                capture(model+'-'+v)
            if opt.quick:continue
            click('view','hero')
            page.locator('#compare').click()
            assert page.locator('#record').is_visible()
            capture(model+'-compare')
            page.locator('#compare').click()
            stats[model+'/near']=page.locator('#stats').inner_text()
            click('level','far')
            assert page.locator('canvas').get_attribute('data-state')==model+'/far/hero'
            capture(model+'-far')
            stats[model+'/far']=page.locator('#stats').inner_text()
        if not opt.quick:
            audit=page.evaluate(Path(__file__).with_name('silhouette.js').read_text(encoding='utf-8'))
            print(json.dumps(audit,ensure_ascii=False))
            (out/'silhouette.json').write_text(json.dumps(audit,indent=2),encoding='utf-8')
            page.mouse.move(700,500);page.mouse.down();page.mouse.move(810,455);page.mouse.up()
            assert page.locator('canvas').get_attribute('data-state')=='a50/far/orbit'
            page.mouse.wheel(0,-120)
            page.mouse.dblclick(793,455)
            assert page.locator('canvas').get_attribute('data-state')=='a50/far/hero'
            page.set_viewport_size({'width':390,'height':844})
            click('id','kj500')
            click('level','near')
            capture('mobile')
            assert page.evaluate('document.documentElement.scrollWidth<=390 && document.querySelector("footer").getBoundingClientRect().bottom<=844')
        print(json.dumps(dict(browser=browser.version,models=stats,console=messages,external=external),ensure_ascii=False))
        browser.close()
        server.shutdown()
    assert not external
    assert not messages

if __name__=='__main__':
    main()
