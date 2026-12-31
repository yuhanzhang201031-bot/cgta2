"""Verify the standalone F2 art viewer, optionally keeping review images here."""
from pathlib import Path
import argparse, json, os, time, hashlib, io
from playwright.sync_api import sync_playwright
from PIL import Image
base=Path(__file__).resolve().parent
os.environ.update(TMPDIR=str(base),XDG_CACHE_HOME=str(base),XDG_CONFIG_HOME=str(base))
parser=argparse.ArgumentParser()
parser.add_argument('--capture',action='store_true')
parser.add_argument('--browser',default=os.environ.get('F2_BROWSER'))
args=parser.parse_args()
t0=time.monotonic()
def report(*s):
    print(round(time.monotonic()-t0,1),*s,flush=True)
def run(p):
    b=p.chromium.launch(executable_path=args.browser,headless=True,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--disable-dev-shm-usage","--disable-gpu-shader-disk-cache","--disable-background-networking","--disk-cache-size=1"])
    page=b.new_page(viewport=dict(width=1560,height=970))
    page.set_default_timeout(100000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
    page.on('request',lambda r:errors.append('Remote dependency: '+r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto((base/'preview.html').as_uri(),wait_until='load')
    assert not page.locator('#alert').inner_text() and not errors, errors
    report('browser',b.version)
    log={'browser':b.version,'entry':'preview.html · file://','frames':[]}
    def press(k,v):
        x=page.locator('#'+k+' [data-value="'+v+'"]')
        x.click()
        assert x.get_attribute('aria-pressed')=='true'
    def snap(n,state):
        c=page.locator('canvas')
        assert c.get_attribute('data-state')==state,[n,c.get_attribute('data-state')]
        geom=page.evaluate("""() => {
          const el=document.querySelector('canvas'),gl=el.getContext('webgl2');
          const w=el.width,h=el.height,px=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
          let count=0,minX=w,minY=h,maxX=-1,maxY=-1;
          for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(px[4*(i+j*w)+3]>16){
            count++;minX=Math.min(minX,i);minY=Math.min(minY,j);maxX=Math.max(maxX,i);maxY=Math.max(maxY,j);
          }
          return {w,h,count,bounds:[minX,minY,maxX,maxY],glError:gl.getError(),
           overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight};
        }""")
        assert not errors and not geom['overflow'] and geom['glError']==0, [geom,errors]
        if state.endswith('/v0'):
            assert geom['count']==0 and page.locator('#missing').is_visible()
        else:
            l,d,r,t=geom['bounds']
            assert geom['count']>3000 and 0<l<r<geom['w']-1 and 0<d<t<geom['h']-1,geom
        count=page.locator('#count').inner_text()
        record={'name':n,'state':state,'display':count,**geom}
        if args.capture:
            image=page.screenshot(type='jpeg',quality=94,animations='disabled')
            im=Image.open(io.BytesIO(image))
            assert im.size==(page.viewport_size['width'],page.viewport_size['height'])
            record.update(width=im.width,height=im.height,sha256=hashlib.sha256(image).hexdigest())
            (base/(n+'.jpg')).write_bytes(image)
        log['frames'].append(record)
        report(n,geom['count'],count)
    for i,key in enumerate(['q5','jh7','jf17']):
        if i:
            press('views','studio');press('selection',key)
        page.locator('#baseline').click()
        snap(key+'-00-v0',key+'/studio/'+('near' if not i else 'far')+'/v0')
        page.locator('#baseline').click()
        if i:press('detail','near')
        for j,v in enumerate(['studio','side','top','front','rear']):
            if j:press('views',v)
            snap(key+'-0'+str(j+1)+'-'+v,key+'/'+v+'/near/f2')
        press('views','studio');press('detail','far')
        snap(key+'-06-far',key+'/studio/far/f2')
        press('views','top')
        snap(key+'-07-far-top',key+'/top/far/f2')
    page.set_viewport_size(dict(width=390,height=844))
    press('views','studio');press('detail','near')
    snap('jf17-08-mobile','jf17/studio/near/f2')
    page.mouse.move(110,390);page.mouse.down();page.mouse.move(280,434,steps=3);page.mouse.up()
    page.wait_for_function("document.querySelector('canvas').dataset.state.includes('/free/')")
    page.mouse.wheel(0,-40)
    page.locator('canvas').focus()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Home')
    assert page.locator('canvas').get_attribute('data-state')=='jf17/studio/near/f2'
    assert not errors,errors
    log['errors']=errors
    log['testedActions']=['navigation','v0 toggle','camera presets','manual LOD','portrait','pointer rotation','wheel event','ArrowRight','Home']
    if args.capture:(base/'viewer-results.json').write_text(json.dumps(log,ensure_ascii=False,indent=2))
    report('PASS',len(log['frames']))
    b.close()
with sync_playwright() as p:run(p)
