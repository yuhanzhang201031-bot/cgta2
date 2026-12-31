"""Independent offline UI check. Requires Python Playwright and a Chromium browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import json

root=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--chromium',help='Chromium executable, defaults to Playwright Chromium')
parser.add_argument('--capture',action='store_true',help='Write comparison screenshots in local proof/')
args=parser.parse_args()
proof=root/'proof'
if args.capture: proof.mkdir(exist_ok=True)
errors=[]
requests=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chromium,args=['--disable-gpu','--disable-background-networking','--disable-sync','--disk-cache-size=1'])
    page=browser.new_page(viewport={'width':1360,'height':840},device_scale_factor=1)
    page.set_default_timeout(5500)
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('request',lambda req:requests.append(req.url))
    page.goto((root/'preview.html').as_uri())
    def el(s):return page.locator(s)
    def click(group,what):el(f'[data-{group}="{what}"]').click()
    def part(k):click('part',k)
    def capture(name):
        if not args.capture:return
        page.mouse.move(0,0)
        page.screenshot(path=proof/(name+'.png'),full_page=True)
    def fingerprint():
        return el('#view').evaluate("""c=>{
            const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let hash=0,solid=0,lo=c.width,hi=0,top=c.height,bot=0;
            for(let i=0;i<a.length;i+=4){
              if (a[i+3]<200)continue;
              hash=Math.imul(hash+((a[i]<<16)+(a[i+1]<<8)+a[i+2])+(i>>2),31);
              solid++;
              const x=(i>>2)%c.width, y=Math.floor((i>>2)/c.width);
              lo=Math.min(lo,x); hi=Math.max(hi,x); top=Math.min(top,y); bot=Math.max(bot,y);
            }
            if (solid<500 || lo<1 || top<1 || hi>=c.width-1 || bot>=c.height-1)
              throw new Error('Empty or clipped canvas');
            return [hash,solid,top,c.height-bot]
        }""")
    def setmask(n):
        for i,k in enumerate(['left','right','tail']):
            active=el(f'[data-part="{k}"]').get_attribute('aria-pressed')=='true'
            if active!=bool(n&(1<<i)):part(k)
    def value():return el('#scrub').input_value()
    def fullwidth():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    fullwidth()
    assert value()=='58'
    split=fingerprint()
    capture('02-separated')
    click('time',0)
    intact=fingerprint()
    capture('01-intact')
    click('time',100)
    final=fingerprint()
    capture('03-hidden')
    assert final[1]<intact[1] and split!=intact
    el('#reset').click()
    assert fingerprint()==intact
    click('time',58)
    assert fingerprint()==split
    combinations={}
    for lod in ['near','far']:
        click('lod',lod)
        click('view','top')
        setmask(0)
        assert el('#play').is_disabled() and el('#scrub').is_disabled()
        shots=[fingerprint()]
        for mask in [1,2,3,4,5,6,7]:
            setmask(mask)
            click('time',100)
            shots.append(fingerprint())
            if lod=='near' and mask==1:capture('04-left-only')
            if lod=='near' and mask==2:capture('05-right-only')
            if lod=='near' and mask==4:capture('06-tail-only')
        assert len({s[0] for s in shots})==8
        assert min(s[1] for s in shots)==shots[-1][1]
        assert max(s[1] for s in shots)==shots[0][1]
        combinations[lod]=[s[1] for s in shots]
        click('time',58)
        if lod=='far':capture('08-far')
        else:capture('07-top')
        click('view','back')
        fingerprint()
        if lod=='near':
            click('time',100)
            capture('09-rear')
    el('#reset').click()
    assert fingerprint()==intact
    el('#all').click()
    assert el('#play').is_disabled()
    el('#all').click()
    assert fingerprint()==split
    el('#scrub').press('Home')
    assert value()=='0'
    el('#scrub').press('End')
    assert value()=='100'
    el('#scrub').press('ArrowLeft')
    assert value()=='99'
    el('#play').click()
    page.wait_for_timeout(330)
    el('#play').click()
    mid=value()
    assert 0<int(mid)<100 and el('#actionText').inner_text()=='继续播放'
    page.wait_for_timeout(180)
    assert value()==mid
    el('#play').click()
    page.get_by_text('重新播放',exact=True).wait_for()
    assert fingerprint()==final
    el('#reset').click()
    el('#view').press('ArrowLeft')
    assert fingerprint()!=intact
    click('view','main')
    b=el('#view').bounding_box()
    x=b['x']+b['width']/2; y=b['y']+b['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+74,y+35,steps=3);page.mouse.up()
    assert fingerprint()!=intact
    el('#reset').click()
    assert fingerprint()==intact
    click('time',58)
    for w,h in [(320,660),(768,1024),(390,844)]:
        page.set_viewport_size({'width':w,'height':h})
        fullwidth()
        for view in ['top','back','main']:
            click('view',view)
            s=fingerprint()
            assert s[2]>=46 and s[3]>=34, (w,view,s)
    capture('10-mobile')
    assert not errors,errors
    assert all(url.startswith(root.as_uri()+'/') for url in requests),requests
    print(json.dumps(dict(browser=browser.version,unique_states=combinations,
        local_resources=[u.rsplit('/',1)[-1] for u in requests],external_requests=0,
        pause_percent=int(mid),ui_errors=errors,result='PASS'),ensure_ascii=False))
    browser.close()
