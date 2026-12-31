"""Run in an isolated directory with Playwright and Chromium. Only opens preview.html."""
import argparse
import base64
import hashlib
import json
import os
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
MODES = ['cloud', 'rain', 'snow', 'fog']
parser = argparse.ArgumentParser()
parser.add_argument('--browser', help='Optional local Chromium executable')
parser.add_argument('--images', action='store_true', help='Save comparison JPEGs beside the test')
parser.add_argument('--output', default='verification.json')
args = parser.parse_args()
report = dict(resolution='1440 × 810', seed=3701, time_s=2.4,
              browser_flags=['--disable-gpu','--disable-background-networking','--disk-cache-size=1','--media-cache-size=1'],
              checks=[], frames={}, performance_ms={})
errors, external = [], []

def ok(condition, title):
    if not condition:
        raise AssertionError(title)
    report['checks'].append(title)

def await_state(expr, timeout=30000):
    end=time.monotonic()+timeout/1000
    while time.monotonic()<end:
        if page.evaluate(expr):
            return
        page.wait_for_timeout(45)
    raise AssertionError('Timed out waiting for '+expr)

def select(mode):
    page.click('button[data-mode="'+mode+'"]')
    page.evaluate('F37Preview.render()')

def set_control(selector, value):
    page.locator(selector).evaluate("""(s,value)=>{
        s.value=String(value);s.dispatchEvent(new Event('input',{bubbles:true}));
        F37Preview.render()
    }""", value)

def digest():
    return hashlib.sha256(base64.b64decode(page.evaluate("document.querySelector('canvas').toDataURL().split(',')[1]"))).hexdigest()

def jpeg(name):
    if args.images:
        data=page.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',.96).split(',')[1]")
        (HERE/(name+'.jpg')).write_bytes(base64.b64decode(data))

def snap():
    return page.evaluate('F37Preview.art.stats()')

def compare():
    return page.evaluate("""()=>{
      const c=document.querySelector('canvas').getContext('2d');
      const a=window.__before,b=c.getImageData(0,0,1440,810).data;
      let left=0,right=0,total=0;
      for(let i=0;i<a.length;i+=4) {
        const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
        total+=d;
        if(d>12) { if ((i/4)%1440<720) left++; else right++; }
      }
      return [left,right,+(total/(1440*810*3)).toFixed(3)];
    }""")

BENCH="""({name,distance})=>{
  const {art,render}=F37Preview;
  const ctx=document.querySelector('canvas').getContext('2d');
  const timings=[];
  art.target(name,0);
  art.setDistance(distance);
  for(let j=-5;j<36;j++){
    const t=performance.now();
    art.advance(1/60);
    render();
    ctx.getImageData(0,0,1,1);
    if(j>=0) timings.push(performance.now()-t);
  }
  timings.sort((a,b)=>a-b);
  return {
    samples:timings.length,
    median:+((timings[17]+timings[18])/2).toFixed(2),
    p95:+timings[Math.ceil(.95*timings.length)-1].toFixed(2)
  };
}"""
with tempfile.TemporaryDirectory(dir=HERE,prefix='.f37-') as temp:
    os.environ['TMPDIR']=temp
    with sync_playwright() as manager:
        browser = manager.chromium.launch(executable_path=args.browser,headless=True,args=report['browser_flags'])
        page=browser.new_page(viewport={'width':1350,'height':900})
        report['chromium']=browser.version
        page.on('pageerror', lambda e: (print(str(e)),errors.append(str(e))))
        page.on('console', lambda m: (print(m.text),errors.append(m.text)) if m.type=='error' else None)
        page.on('request',lambda r: external.append(r.url) if not r.url.startswith('file:') else None)
        entry=(HERE/'preview.html').as_uri()
        page.goto(entry+'?still&time=2.4')
        await_state('window.F37Preview !== undefined')
        report['startup_ms']=page.evaluate('()=>({art:+F37Preview.baked.toFixed(2),all:+F37Preview.ready.toFixed(2)})')
        ok(snap()['time']==2.4, 'paused local entry')
        if args.images:
            page.screenshot(path=HERE/'preview-desktop.jpg', quality=94)
        select('off')
        initial=digest()
        jpeg('00-off')
        page.evaluate("window.__before=document.querySelector('canvas').getContext('2d').getImageData(0,0,1440,810).data;void 0")
        for index,mode in enumerate(MODES,1):
            select(mode)
            for dist in (0,100):
                set_control('#range',dist)
                status=snap()
                change=compare()
                key=mode+('-far' if dist else '-near')
                jpeg(f'0{index}-'+key)
                report['frames'][key]={'rgb_mean_delta':change[2],'changed_pixels':sum(change[:2]),
                                       'flakes':status['flakes'],'impacts':status['impacts']}
                ok(change[0]>900 and change[1]>900, key+' pixel delta')
                if mode=='snow':
                    ok(status['flakes']==(210 if dist else 980),key+' particle budget')
                if mode=='rain':
                    ok(status['impacts']==(0 if dist else 236),key+' ripple budget')
            set_control('#range',0)
            set_control('#intensity',0)
            ok(digest()==initial, mode+' zero intensity matches reference')
            set_control('#intensity',100)
        for mode in MODES:
            select(mode)
            set_control('#range',55)
            ok(compare()[2]>1.0, mode+' blended LOD still visible')
        set_control('#range',0)
        page.click('#compare')
        set_control('#split',50)
        left,right,delta=compare()
        ok(left==0 and right>900, 'split comparison left matches and right differs')
        set_control('#split',100)
        ok(digest()==initial,'split maximum matches clean reference')
        set_control('#split',50)
        page.set_viewport_size({'width':390,'height':650})
        ok(page.evaluate('document.documentElement.scrollWidth===390'),'390px layout without horizontal overflow')
        if args.images:
            page.screenshot(path=HERE/'preview-mobile.jpg',quality=95)
        page.set_viewport_size({'width':1350,'height':900})
        page.click('#compare')
        select('snow')
        repeat=digest()
        page.reload(wait_until='load')
        await_state('window.F37Preview !== undefined', timeout=10000)
        select('snow')
        ok(digest()==repeat,'deterministic same seed after reload')
        for mode in MODES:
            select(mode)
            a=digest()
            page.evaluate('F37Preview.art.advance(.65); F37Preview.render()')
            ok(digest()!=a,mode+' animated frame changed')
        ok(page.evaluate("""()=>{
          const w=F37Preview.art, cv=document.createElement('canvas');
          cv.width=1440;cv.height=810;const c=cv.getContext('2d');
          w.target('cloud',0);w.setCrest(.25,.28);w.draw(c,'valley');
          const first=c.getImageData(360,227,1,1).data[3];
          c.clearRect(0,0,1440,810);w.setCrest(.75,.28);w.draw(c,'valley');
          const moved=c.getImageData(360,227,1,1).data[3];
          w.setCrest(.25,.28);
          return first>60 && moved===0;
        }"""),'local crest position moves independent of sky')
        page.click('#pause')
        select('rain')
        await_state('F37Preview.art.stats().weights[2] > .1 && F37Preview.art.stats().transitioning')
        ok(max(snap()['weights'])<1,'on-screen transition enters mixed weights')
        await_state('!F37Preview.art.stats().transitioning')
        ok(snap()['weights']==[0,0,1,0,0],'on-screen transition reaches rain')
        page.click('#cycle')
        await_state("document.querySelector('[data-mode=snow]').getAttribute('aria-pressed')==='true'",timeout=25000)
        page.click('#cycle')
        page.click('#pause')
        a=snap()['time']
        page.wait_for_timeout(100)
        ok(snap()['time']==a, 'cycle advances and pause freezes time')
        ok(page.evaluate("""()=>{
          const w=F37Preview.art;
          w.target('rain',0);w.target('snow',2);w.advance(1);
          const a=w.stats().weights;
          w.target('fog',2);const b=w.stats().weights;
          w.advance(2);
          return a[2]===.5 && a[3]===.5 && String(a)===String(b) && w.stats().weights[4]===1
        }"""), 'interrupt transition without discontinuity')
        ok(page.evaluate("""()=>{
          const w=F37Preview.art,c=document.createElement('canvas').getContext('2d');
          w.target('rain',0);w.setWaterline(1);
          const dry=w.stats().impacts===0;w.setWaterline(620/810);
          c.globalAlpha=.25;c.translate(2,3);
          for(const name of F37Weather.passes) w.draw(c,name);
          return dry && c.globalAlpha===.25 && c.getTransform().e===2 && c.getTransform().f===3;
        }"""), 'dry surface and context isolation')
        for name in ['off']+MODES:
            for distance in ([0] if name=='off' else [0,1]):
                key=name+('-far' if distance else '-near')
                report['performance_ms'][key]=page.evaluate(BENCH,dict(name=name,distance=distance))
        ok(page.evaluate("""()=>{
          const w=F37Preview.art;
          let count=0;
          for (const test of [()=>w.advance(-1),()=>w.setDistance(NaN),
                              ()=>w.setIntensity(Infinity),()=>w.target('unknown')])
            try {test()} catch(e) {if(e instanceof RangeError) count++}
          w.dispose(); w.dispose();
          try{w.advance(0)}catch{count++}
          return count===5;
        }"""),'invalid input and idempotent cleanup')
        ok(not external,'no external requests')
        ok(not errors,'no console or page errors')
        browser.close()
report['source_sha256']={name:hashlib.sha256((HERE/name).read_bytes()).hexdigest()
    for name in ['weather.js','fixture.js','preview.html','preview.js','preview.css','weather.d.ts','verify.py']}
(HERE/args.output).write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n', encoding='utf8')
print(len(report['checks']),'checks passed',report['startup_ms'],report['performance_ms'])

