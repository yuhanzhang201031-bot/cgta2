"""Actual standalone viewer smoke and image regression. Pass the viewer and a fresh output directory."""
from local import serve
from playwright.sync_api import sync_playwright
import sys,time,json,hashlib
from pathlib import Path as P
src=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
s,url=serve(src);states=[];errs=[];warnings=[];requests=[]
begin=time.monotonic()
def dump(n,d):(out/n).write_text(json.dumps(d,indent=1,ensure_ascii=False)+'\n')
with sync_playwright()as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 version=browser.version
 p=browser.new_page(viewport={'width':1440,'height':900})
 p.on('pageerror',lambda e:errs.append(str(e)))
 p.on('request',lambda q:requests.append('local' if q.url==url else q.url[:30]))
 def log(t):
  if t.type=='error':errs.append(t.text[:900])
  if t.type=='warning':warnings.append(t.text[:900])
  print(t.type,t.text[:260],flush=True)
 p.on('console',log)
 r=p.goto(url,timeout=90000)
 assert r.status==200 and r.body()==src.read_bytes()
 p.wait_for_selector('body[data-ready]',state='attached',timeout=90000)
 dump('survey.json',p.evaluate('survey()'))
 def info():return p.evaluate('evidence()')
 def click(l):
  n=info()['frame'];l.click(timeout=90000);p.wait_for_function('n=>evidence().frame>n',arg=n,timeout=90000)
 def shot(name,clean=True):
  q=info();q['name']=name
  if clean:p.locator('#clean').click()
  data=p.screenshot(path=out/(name+'.png'),timeout=90000)
  if clean:p.keyboard.press('Escape')
  q.update(sha256=sha(data),size=len(data),clean=clean);states.append(q)
  print(name,q['canvas'],q['faces'],round(time.monotonic()-begin,2),flush=True)
 shot('00-entry',False)
 for k,desc in enumerate(['street','rooftop','aerial','estate','yard','coast','viaduct']):
  if k:click(p.locator('#shots button').nth(k))
  if info()['tier']!='rich':click(p.locator('#rich'))
  a=info();assert a['index']==k
  shot('%02d-%s-rich'%(k+1,desc))
  if k<3:
   for level in ['economy','base']:
    click(p.locator('#'+level));q=info()
    assert q['tier']==level and a['eye']==q['eye'] and a['projection']==q['projection'] and a['faces']>q['faces']
    shot('%02d-%s-%s'%(k+1,desc,level))
 p.locator('#info').click();p.locator('summary').click();assert p.locator('pre').is_visible();p.locator('#ok').click()
 click(p.locator('#plus'));assert info()['lens']>1
 click(p.locator('#minus'));assert abs(info()['lens']-1)<1e-5
 p.mouse.move(603,391);p.mouse.down();p.mouse.move(755,413);p.mouse.up()
 p.wait_for_function('m=>JSON.stringify(evidence().projection)!==JSON.stringify(m)',arg=a['projection'],timeout=90000)
 click(p.locator('#reset'));assert a['projection']==info()['projection']
 p.set_viewport_size(dict(width=390,height=844))
 p.wait_for_function('()=>evidence().canvas[0]===390')
 assert p.evaluate("document.querySelector('nav').getBoundingClientRect().right<=innerWidth && document.body.scrollWidth<=innerWidth")
 click(p.locator('#shots button').first);shot('08-narrow',False)
 browser.close()
s.shutdown()
dump('entry.json',dict(filename=src.name,sha256=sha(src.read_bytes()),browser=version,mode='Chromium Playwright SwiftShader, same bytes on loopback HTTP',frames=states,errors=errs,warnings=warnings,requests=requests,rotate_reset_zoom_licences=True))
assert not errs and requests==['local']
