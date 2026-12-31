"""Exercise the standalone art page. Needs Playwright, Chromium, Pillow, numpy."""
from pathlib import Path
import json,sys,os,tempfile,shutil,io
from PIL import Image,ImageStat
import numpy as np
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
work=root/'.work'
work.mkdir(exist_ok=True)
output=work/'plates'
output.mkdir(exist_ok=True)
quick='--quick' in sys.argv
audit='--audit' in sys.argv
ids=[i['id'] for i in json.loads((root/'provenance.json').read_text())]
metrics=json.loads((root/'data/metrics.json').read_text())
errors=[]; frames=[]; blocked=[]
with tempfile.TemporaryDirectory(prefix='profile-',dir=work) as temp:
    for k in ['HOME','TMPDIR','XDG_CACHE_HOME','XDG_CONFIG_HOME']:os.environ[k]=temp
    tempfile.tempdir=temp
    with sync_playwright() as pw:
        chromium=os.environ.get('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=pw.chromium.launch(executable_path=chromium,headless=True,
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-shader-disk-cache',
            '--disable-background-networking','--no-first-run','--disable-component-update','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':1440,'height':940},device_scale_factor=1)
        page.set_default_timeout(11000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.route('http://**/*',lambda r:(blocked.append(r.request.url),r.abort()))
        page.route('https://**/*',lambda r:(blocked.append(r.request.url),r.abort()))
        page.goto((root/'preview.html').as_uri())
        print('Chromium',browser.version,'error',page.locator('#error').text_content(),errors,flush=True)
        def await_frame(key):
            page.wait_for_function("key=>document.querySelector('canvas').dataset.frame?.startsWith(key)",arg=key)
            frame=page.locator('canvas').get_attribute('data-frame')
            i,m,v,n=frame.split('/')
            if m!='base':assert metrics[i+'-'+m]['triangles']==int(n),(frame,metrics[i+'-'+m]['triangles'])
            assert int(n)>100
            return frame
        await_frame('nyp/near/front/')
        for i,k in enumerate(ids):
            page.select_option('#pick',str(i))
            for m in (['near'] if quick else ['base','near','far']):
                page.click('[data-mode="'+m+'"]')
                for v in (['front'] if quick else ['front','side','top','rear']):
                    page.click('[data-view="'+v+'"]')
                    frame=await_frame('/'.join([k,m,v,'']))
                    # Confirm actual opaque pixels, interior contrast and no viewport clipping.
                    stats=page.evaluate("""() => {
                        const c=document.querySelector('canvas'),g=c.getContext('webgl2'),w=c.width,h=c.height;
                        const p=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,p);
                        let count=0,l=w,r=0,b=h,t=0,lo=255,hi=0;
                        for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
                          let j=(x+w*y)*4;
                          if(p[j+3]>235){count++;l=Math.min(x,l);r=Math.max(x,r);b=Math.min(y,b);t=Math.max(y,t);
                            const lum=(p[j]+p[j+1]+p[j+2])/3;lo=Math.min(lum,lo);hi=Math.max(lum,hi)}
                        }
                        return [count,Math.min(l,w-r,b,h-t),Math.round(hi-lo),g.getError()];
                    }""")
                    assert stats[0]>350 and stats[1]>12 and stats[2]>25 and stats[3]==0,(frame,stats)
                    frames.append([frame,*stats])
                    if not audit:
                        shot=Image.open(io.BytesIO(page.screenshot())).convert('RGB')
                        shot.save(output/(k+'-'+m+'-'+v+'.webp'),'WEBP',quality=88,method=4)
            print(k,len(frames),flush=True)
        page.click('#next')
        await_frame('nyp/')
        page.click('#prev')
        await_frame('electra/')
        page.mouse.move(678,451);page.mouse.down();page.mouse.move(756,509);page.mouse.up()
        await_frame('electra/'+('near' if quick else 'far')+'/orbit/')
        page.mouse.wheel(0,50)
        page.set_viewport_size({'width':390,'height':844})
        page.click('[data-view="front"]')
        page.click('[data-mode="near"]')
        await_frame('electra/near/front/')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if not audit:page.screenshot(path=str(work/'phone.png'))
        print('Errors',errors,'external requests',blocked,flush=True)
        assert not errors and not blocked
        (work/('quick.json' if quick else 'frames.json')).write_text(json.dumps({'chromium':browser.version,'frames':frames,'errors':errors,'external_requests':blocked},indent=2))
        browser.close()
