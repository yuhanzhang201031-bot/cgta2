"""Optional isolated F38 smoke test. Run with Python 3 and Playwright for Python.
Usage: python3 verify.py [--browser /path/to/chromium] [--capture]
The creative entry is index.html. This script never imports game code.
"""
from argparse import ArgumentParser
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
import json
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
ALLOWED = {
    'index.html', 'f38.js', 'preview.css', 'preview.js',
    'textures/smoke_01.png', 'textures/smoke_07.png',
    'textures/flare_01.png', 'textures/light_01.png',
}
LAYERS = ('light', 'mist', 'dust', 'mica')
parser = ArgumentParser()
parser.add_argument('--browser', help='Chromium executable, otherwise Playwright default')
parser.add_argument('--capture', action='store_true', help='Create a new evidence directory here')
args = parser.parse_args()
evidence = ROOT / 'evidence'
if args.capture:
    evidence.mkdir(exist_ok=False)

def save(name, data):
    if args.capture:
        (evidence / name).write_bytes(data)

def verify(browser):
    report = {'browser': browser.version}
    errors, remote, loaded = [], [], set()
    context = browser.new_context(viewport={'width':1440,'height':945}, offline=True,
                                  reduced_motion='no-preference', device_scale_factor=1)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    def watch(request):
        url = urlparse(request.url)
        if url.scheme == 'file':
            from urllib.parse import unquote
            name = Path(unquote(url.path)).relative_to(ROOT).as_posix()
            loaded.add(name)
        elif url.hostname != 'f38.invalid' and url.scheme != 'data':
            remote.append(request.url)
    page.on('request', watch)

    def ready():
        page.wait_for_selector('html[data-ready=true]',timeout=12000)
        page.evaluate('document.fonts.ready')
        assert page.locator('#failure').is_hidden()
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
    def cap(name=None, full=False):
        data = page.screenshot(full_page=True) if full else page.locator('#scene').screenshot(
            style='.caption,#label,.compare {visibility:hidden !important}')
        if name:
            save(name + '.png', data)
        return sha256(data).hexdigest()
    def frame(n):
        page.locator('#scrub').fill(str(n))
        page.locator('#scrub').dispatch_event('input')
    def click(name):
        page.locator('#'+name).click()

    # Real double-click entry, with networking disabled.
    page.goto((ROOT/'index.html').as_uri())
    ready()
    assert loaded == ALLOWED, loaded
    report['file_requests'] = sorted(loaded)
    assert page.locator('#scrub').input_value() == '332'
    hero = cap('02-after', True)
    after = cap()
    click('before')
    before = cap()
    cap('01-before', True)
    assert before != after
    click('after')
    assert cap() == after
    for n, name in ((175,'03-light'),(674,'04-mist'),(332,None)):
        page.locator('[data-frame="' + str(n) + '"]').click()
        assert page.locator('#scrub').input_value() == str(n)
        snap = cap(name)
        assert snap != before
    assert snap == after
    click('far')
    far = cap('05-far')
    assert far not in (before, after)
    click('near')
    click('soft')
    assert cap() not in (before,after,far)
    click('soft')
    for item in LAYERS:
        click(item)
    assert cap() == before
    for i,item in enumerate(LAYERS):
        click(item)
        assert cap('0'+str(i+6)+'-'+item) not in (before,after)
        click(item)
    for item in LAYERS:
        click(item)
    assert cap() == after
    for n in (0,1000):
        frame(n)
        assert cap() == before
    frame(332)
    report.update(before_sha256=before, after_sha256=after, far_sha256=far, full_sha256=hero)
    page.locator('[data-frame="332"]').click()
    click('play')
    page.wait_for_function('Number(document.querySelector("#scrub").value)>50 && document.querySelector("#play").classList.contains("playing")')
    click('play')
    paused = page.locator('#scrub').input_value()
    page.wait_for_timeout(120)
    assert paused == page.locator('#scrub').input_value()
    assert 0 < int(paused) < 1000
    click('play')
    page.wait_for_function('document.querySelector("#scrub").value==="1000" && !document.querySelector("#play").classList.contains("playing")', timeout=11000)
    page.wait_for_timeout(170)
    assert cap() == before
    report['play_pause_resume_end'] = True
    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width':390,'height':844})
    page.reload()
    ready()
    assert page.locator('#soft').is_checked()
    assert page.locator('#scrub').input_value() == '332'
    cap('10-mobile-soft',True)
    page.set_viewport_size({'width':320,'height':640})
    ready()
    assert page.evaluate('document.querySelector("#controls").scrollWidth<=document.querySelector("#controls").clientWidth+1')
    report['mobile_sizes'] = ['390x844','320x640']

    # Synthetic same-origin document served entirely in memory by Playwright.
    # This permits reading RGBA pixels without disabling normal file URL security.
    def serve(route):
        name = urlparse(route.request.url).path.lstrip('/')
        if name not in ALLOWED:
            errors.append('Unexpected request: ' + name)
            route.abort()
        else:
            route.fulfill(path=ROOT/name)
    page.route('https://f38.invalid/**',serve)
    page.goto('https://f38.invalid/index.html')
    ready()
    sample = page.evaluate("""async () => {
      const renderer = await WingsF38Mica.create();
      const c=document.createElement('canvas');
      c.width=640; c.height=440;
      const g=c.getContext('2d',{willReadFrequently:true});
      const state=()=>[g.getTransform().toString(),g.globalAlpha,g.globalCompositeOperation,
                      g.lineWidth,g.strokeStyle,g.fillStyle].join('/');
      const pixels=(time,options={})=>{
        g.clearRect(0,0,c.width,c.height);
        renderer.draw(g,time,options);
        const bytes=g.getImageData(0,0,c.width,c.height).data;
        let count=0, white=0;
        for(let i=3;i<bytes.length;i+=4){
          if(bytes[i]) count++;
          if(bytes[i]>248 && bytes[i-1]>248 && bytes[i-2]>248 && bytes[i-3]>248) white++;
        }
        return {count,white};
      };
      const numbers={};
      for(const lod of ['near','far']){
        const counts=[];
        for(let i=0;i<=24;++i) counts.push(pixels(i/24,{lod}).count);
        numbers[lod]=counts;
      }
      numbers.hero = pixels(.332);
      const reference=c.toDataURL();
      pixels(.68);
      pixels(.332);
      numbers.repeat=reference===c.toDataURL();
      numbers.empty=pixels(.332,{layers:{light:false,dust:false,mica:false,mist:false}}).count;
      g.save();
      g.translate(9,17);g.globalAlpha=.82;g.globalCompositeOperation='source-atop';
      const previous=state();
      renderer.draw(g,.36);
      numbers.state=previous===state();
      g.restore();
      const fail=fn=>{try{fn();return false;}catch{return true;}};
      numbers.validation=[fail(()=>renderer.draw(g,NaN)),fail(()=>renderer.draw(g,.3,{size:-1})),
                          fail(()=>renderer.draw(g,.3,{lod:"other"}))];
      c.width=1600; c.height=1120;
      renderer.draw(g,.332);
      const png=c.toDataURL();
      renderer.dispose();
      numbers.disposed=fail(()=>renderer.draw(g,.36));
      return {numbers,png};
    }""")
    metrics = sample['numbers']
    for lod in ('near','far'):
        series = metrics[lod]
        assert series[0] == series[-1] == 0
        assert all(v>0 for v in series[2:22]), series
    assert metrics['repeat'] and metrics['empty']==0 and metrics['state']
    assert metrics['disposed'] and all(metrics['validation'])
    save('11-overlay.png', b64decode(sample['png'].split(',')[1]))
    report['transparent_counts'] = metrics
    assert not errors and not remote, (errors,remote)
    report.update(errors=errors, external_requests=remote)
    context.close()
    return report

with TemporaryDirectory(dir=ROOT,prefix='.f38-browser-') as cache:
    if args.browser:
        os.environ['HOME'] = cache
    for key in ['TMPDIR','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_RUNTIME_DIR']:
        os.environ[key] = cache
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser,headless=True,
            args=['--disable-gpu','--disable-background-networking','--no-first-run',
                  '--disable-dev-shm-usage','--no-default-browser-check'], downloads_path=cache)
        try:
            report = verify(browser)
            print(json.dumps(report,ensure_ascii=False,indent=2))
            save('checks.json',(json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode())
        finally:
            browser.close()
