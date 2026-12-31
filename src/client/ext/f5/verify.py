import subprocess,sys,os,json,hashlib,tempfile,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
os.chdir(Path(__file__).resolve().parent)
Path('.work').mkdir(exist_ok=True)
os.environ['TMPDIR']=str(Path('.work').resolve())
tempfile.tempdir=os.environ['TMPDIR']
exe=Path(os.environ.get('F5_THREE','../../../../node_modules/three')).resolve()
server=subprocess.Popen([sys.executable,'serve.py','--port','0','--three',str(exe)],stdout=subprocess.PIPE,text=True)
out=Path('.work'); quick='--quick' in sys.argv
data=[];errors=[];urls=set()
try:
 url=server.stdout.readline().strip();print(url,flush=True)
 with sync_playwright() as pw:
  chrome=pw.chromium.launch(executable_path=os.environ.get('F5_CHROME') or shutil.which('chromium'),headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disk-cache-size=1','--disable-gpu-shader-disk-cache','--disable-background-networking','--disable-gpu-process-crash-limit','--use-gl=angle'])
  page=chrome.new_page(viewport={'width':1080 if quick else 1580,'height':700 if quick else 980},device_scale_factor=1)
  page.on('pageerror',lambda ex:(print('ERROR',ex),errors.append(str(ex))))
  page.on('console',lambda m:print(m.type,m.text[:240]) if m.type in ('error','warning') else None)
  page.on('request',lambda r:urls.add(r.url))
  page.set_default_timeout(50000);page.goto(url)
  page.wait_for_selector('body[data-ready]',state='attached')
  def choose(group,value):
   b=page.locator('#'+group+' [data-v="'+value+'"]')
   if b.get_attribute('aria-pressed')!='true':b.click()
  def take(name,snap=True):
   info=page.evaluate('f5Proof()')
   if not info.get('absent'):
    assert not info['gl'] and not info['invalid'] and info['triangles']>100
    assert max(abs(x) for x in info['ndc'])<1.003,(name,info)
   if snap:
    path=out/(name+'.png')
    page.mouse.move(1,2);page.screenshot(path=str(path))
    with Image.open(path) as im:
     a=np.asarray(im.convert('RGB'))
     info['darkPixels']=int((a[int(.22*im.height):int(.78*im.height),int(.25*im.width):int(.75*im.width)].mean(axis=2)<150).sum())
     if not info.get('absent'):assert info['darkPixels']>480,(name,info)
    info['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
   data.append({'shot':name,**info});print(name,info.get('triangles'),info.get('darkPixels'),flush=True)
  for model in ['f15j','f2a','f4ej']:
   choose('model',model);choose('angle','front');choose('lod','near')
   if not quick:
    choose('mode','absent');take(model+'-v0')
    choose('mode','plain');take(model+'-clay')
    choose('mode','painted')
   for a in (['front','rear','top'] if quick else ['front','top','port','rear','under']):
    choose('angle',a);take(model+'-'+a)
   if not quick:
    choose('angle','front');choose('lod','far');take(model+'-far')
    choose('angle','top');take(model+'-farTop')
    choose('angle','front');choose('lod','auto')
    assert page.evaluate('f5Proof().visible')=='near'
    page.mouse.move(810,480);page.mouse.wheel(0,1300)
    page.wait_for_function("f5Proof().visible==='far'");take(model+'-autoFar',False)
    page.mouse.dblclick(802,496);page.wait_for_function("f5Proof().visible==='near'");take(model+'-reset',False)
    page.mouse.move(750,470);page.mouse.down();page.mouse.move(835,495,steps=3);page.mouse.up()
    assert page.evaluate('f5Proof().ndc')!=data[-1]['ndc']
    page.mouse.dblclick(806,483)
  if not quick:
   page.set_viewport_size({'width':412,'height':845});page.wait_for_timeout(200)
   for model in ['f15j','f2a','f4ej']:
    choose('model',model);choose('angle','front');choose('lod','near');take(model+'-mobile')
  assert not errors,errors
  assert all(u.startswith(url.split('/preview')[0]+'/') for u in urls)
  (out/('quick.json' if quick else 'results.json')).write_text(json.dumps({'browser':chrome.version,'urls':sorted(u.split('/',3)[-1] for u in urls),'errors':errors,'checks':data},indent=2))
  chrome.close()
finally:server.terminate();server.wait()

