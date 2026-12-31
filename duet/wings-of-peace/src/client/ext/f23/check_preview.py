"""Exercise the preview entry in Chromium, never the game. Requires Playwright for Python."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse, json, os, threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from preview import server, ROOT

def exercise(three, executable, output):
    output.mkdir(parents=True, exist_ok=True)
    rows = json.loads((output/'results.json').read_text())['results']
    errors = []
    paths = set()
    frames = {}
    app=server(three)
    threading.Thread(target=app.serve_forever, daemon=True).start()
    origin='http://127.0.0.1:%d' % app.server_port
    url=origin+'/preview.html'
    def guard(route):
        target=route.request.url
        if target.startswith(origin+'/'):
            paths.add(urlsplit(target).path)
            route.continue_()
        else:
            errors.append('offsite request')
            route.abort()
    with TemporaryDirectory(dir=output) as tmp:
        os.environ.update(TMPDIR=tmp, XDG_CACHE_HOME=tmp, XDG_CONFIG_HOME=tmp)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=executable, headless=True,
                args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
                      '--disable-background-networking','--disable-gpu-shader-disk-cache'])
            version=browser.version
            page=browser.new_page(viewport={'width':1600,'height':910})
            page.route('**/*',guard)
            page.on('console',lambda c:errors.append(c.text) if c.type=='error' else None)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url)
            canvas=page.locator('canvas[data-ready=yes]')
            canvas.wait_for(timeout=20000)
            shots=set()
            for idx,row in enumerate(rows):
                ship=row['id']
                page.locator(f'button[data-id="{ship}"]').click()
                for level in ['near','far']:
                    page.locator(f'button[data-level="{level}"]').click()
                    for view in ['bow','side','plan','stern']:
                        page.locator(f'button[data-view="{view}"]').click()
                        assert canvas.get_attribute('data-id')==ship
                        assert canvas.get_attribute('data-view')==view
                        assert canvas.get_attribute('data-level')==level
                        assert int(canvas.get_attribute('data-tris'))==row[level]['triangles']
                        key=f'{ship}-{level}-{view}'
                        # Capture the canvas itself to check that the frame really changed.
                        digest=canvas.evaluate("""async c=>{
                            let b=await new Promise(resolve=>c.toBlob(resolve));
                            let a=await crypto.subtle.digest('SHA-256',await b.arrayBuffer());
                            return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('')
                        }""")
                        assert digest not in shots, 'a view unexpectedly repeated'
                        shots.add(digest)
                        frames[key]=digest
                        if (level, view) in [('near','bow'),('near','stern'),('far','bow')]:
                            page.screenshot(path=str(output/(key+'.jpg')),quality=95)
                if idx==1:
                    page.locator('button[data-level=near]').click()
                    page.locator('button[data-view=bow]').click()
                    page.set_viewport_size({'width':390,'height':844})
                    assert page.evaluate('document.documentElement.scrollWidth<=390')
                    assert page.evaluate("""[...document.querySelectorAll('button')].every(e=>{
                        const r=e.getBoundingClientRect()
                        return r.x>=0&&r.right<=390&&r.bottom<=844
                    })""")
                    page.screenshot(path=str(output/'mobile.jpg'),quality=95)
                    page.set_viewport_size({'width':1600,'height':910})
            page.locator('button[data-level=near]').click()
            page.locator('button[data-view=bow]').click()
            page.mouse.move(760,412)
            page.mouse.down()
            page.mouse.move(893,489,steps=4)
            page.mouse.up()
            assert canvas.get_attribute('data-view')=='custom'
            before=canvas.evaluate('c=>c.toDataURL()')
            page.mouse.wheel(0,-220)
            page.wait_for_function('before=>document.querySelector("canvas").toDataURL()!==before',arg=before)
            page.mouse.dblclick(800,453)
            assert canvas.get_attribute('data-view')=='bow'
            page.set_viewport_size({'width':1800,'height':975})
            for row in rows:
                ship=row['id']
                page.goto(url+'?ship='+ship+'&level=near&view=bow&clean')
                canvas.wait_for()
                assert canvas.get_attribute('data-id')==ship
                assert not page.locator('header').is_visible()
                page.screenshot(path=str(output/(ship+'-clean.jpg')),quality=96)
            assert not errors,errors
            assert paths=={'/preview.html','/engine/three.module.js','/engine/three.core.js',
                           '/index.mjs','/studio.mjs','/vessels.mjs','/surface.mjs','/hulls.mjs'},paths
            assert page.request.get(origin+'/package.json').status==404
            browser.close()
    app.shutdown()
    app.server_close()
    report={'browser':version,'renderedStates':len(frames),'paths':sorted(paths),
            'errors':errors, 'mobile':'390 x 844, viewport and button bounds passed',
            'interaction':['drag','zoom','double click','3 direct links','whitelist'],
            'canvasSHA256':frames}
    (output/'browser.json').write_text(json.dumps(report,indent=2)+'\n')
    print(version,len(frames),'unique frames. Errors:',errors)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--three')
    parser.add_argument('--chromium')
    parser.add_argument('--out',type=Path,default=ROOT/'.review')
    args=parser.parse_args()
    exercise(args.three,args.chromium,args.out.resolve())
