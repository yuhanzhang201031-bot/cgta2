"""Independent browser QA for preview.py. Only the local gallery is opened."""
import argparse,base64,io,json,subprocess,sys,urllib.request,urllib.error
from pathlib import Path
from itertools import combinations
from playwright.sync_api import sync_playwright
from PIL import Image

here=Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('--three',type=Path,default=here.parents[3]/'node_modules/three/build')
p.add_argument('--browser',help='Chromium executable, defaults to Playwright Chromium')
p.add_argument('--capture',action='store_true',help='write comparison JPGs to ./frames next to this test')
args=p.parse_args()
out=here/'frames'
if args.capture:out.mkdir(exist_ok=True)
def shot(page,name):
    if args.capture:
        page.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=93)
def alpha(page):
    png=page.locator('canvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    a=Image.open(io.BytesIO(base64.b64decode(png))).getchannel('A')
    x,y,r,b=a.getbbox()
    assert min(x,y,a.width-r,a.height-b)>1, ('cropped',x,y,r,b,a.size)
    assert sum(a.histogram()[128:])>a.width*a.height*.018, 'empty frame'
    return set(i for i,v in enumerate(a.resize((192,112)).tobytes()) if v>100)
def overlap(a,b):
    return len(a&b)/len(a|b)
def check(browser,url):
    page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    errors=[];requests=set()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('request',lambda req:requests.add(req.url))
    page.on('response',lambda res:errors.append(res.url) if res.status>=400 else None)
    page.goto(url)
    page.wait_for_selector('body[data-loaded=true]')
    assert page.locator('#list button').count()==8
    records=[];top=[];masks=[];similar=[]
    def click(group,i):
        el=page.locator('#'+group+' button').nth(i)
        el.click()
        assert el.get_attribute('aria-pressed')=='true'
    for i in range(8):
        click('list',i);click('angles',0);click('lod',0)
        title=page.locator('#model').inner_text()
        prefix='%02d-%s'%(i+1,title.replace(' ',''))
        click('version',0)
        assert page.locator('#before').is_visible() and not page.locator('canvas').is_visible()
        assert page.locator('#empty').inner_text()==title
        shot(page,prefix+'-00-v0-record')
        click('version',1)
        assert page.locator('canvas').is_visible() and not page.locator('#before').is_visible()
        for a,name in enumerate(['gallery','front','side','top','rear','underside']):
            click('angles',a);mask=alpha(page)
            if a==0:masks.append(mask)
            if a==3:top.append(mask)
            shot(page,prefix+'-0%d-'%(a+1)+name)
        click('angles',0)
        for l,name in [(1,'mid'),(2,'far')]:
            click('lod',l)
            j=overlap(masks[-1],alpha(page))
            similar.append(j)
            assert j>.78,(title,l,j)
            shot(page,prefix+'-0%d-'%(l+6)+name)
        records.append(title)
    assert len(set(records))==8
    pairs=[(overlap(top[a],top[b]),records[a],records[b]) for a,b in combinations(range(8),2)]
    assert max(pairs)[0]<.97,max(pairs)
    page.keyboard.press('ArrowRight');assert page.locator('#model').inner_text()==records[0]
    page.keyboard.press('ArrowLeft');assert page.locator('#model').inner_text()==records[7]
    click('lod',0);click('angles',0)
    bounds=page.locator('canvas').bounding_box()
    mx,my=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
    initial=alpha(page);page.mouse.move(mx,my);page.mouse.down();page.mouse.move(mx+83,my-26,steps=3);page.mouse.up()
    rotated=alpha(page);assert overlap(initial,rotated)<.94
    page.mouse.wheel(0,165);page.wait_for_timeout(170)
    assert len(alpha(page))<len(rotated)*.88
    page.mouse.dblclick(mx,my);assert overlap(initial,alpha(page))>.993
    page.set_viewport_size({'width':390,'height':844})
    for i in range(8):
        click('list',i);page.wait_for_timeout(55)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        alpha(page)
        if i==1:shot(page,'mobile')
    assert not errors,errors
    prefix=url.removesuffix('preview.html')
    assert all(u.startswith(prefix) for u in requests)
    return {'browser':browser.version,'gallery':records,'desktop3D':64,'records':8,'mobile3D':8,
            'minLodMaskIoU':round(min(similar),4),'mostSimilarTop':max(pairs),
            'requests':sorted([u[len(prefix):] for u in requests]),'errors':errors,
            'interactions':['next','previous','rotate','wheel','reset']}
server=subprocess.Popen([sys.executable,'-B',str(here/'preview.py'),'--three',str(args.three.resolve())],stdout=subprocess.PIPE,text=True)
try:
    url=server.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:') and url.endswith('/preview.html')
    try:urllib.request.urlopen(url.replace('/preview.html','/unlisted.txt'));raise AssertionError()
    except urllib.error.HTTPError as e:assert e.code==404
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.browser,headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-background-networking'])
        try:print(json.dumps(check(browser,url),ensure_ascii=False,indent=2))
        finally:browser.close()
finally:
    server.terminate();server.wait()
