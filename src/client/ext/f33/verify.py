"""Optional browser checks for the isolated F33 entry. Needs Playwright Python and Chromium."""
import argparse
import hashlib
import json
import tempfile
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve import HERE, DEFAULT, server

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument('--three', type=Path, default=DEFAULT)
cli.add_argument('--chromium', help='Installed Chromium / headless shell')
cli.add_argument('--capture', action='store_true', help='Write JPEG evidence under .checks in f33')
args = cli.parse_args()
out = HERE / '.checks'
if args.capture:
    out.mkdir(exist_ok=True)
checks = {'frames': [], 'errors': [], 'warnings': []}
with tempfile.TemporaryDirectory(dir=HERE) as tmp, server(args.three) as app:
    os.environ.update(TMPDIR=tmp, XDG_CACHE_HOME=tmp, XDG_CONFIG_HOME=tmp)
    threading.Thread(target=app.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{app.server_port}'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=[
            '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
            '--disable-gpu-shader-disk-cache', '--disk-cache-size=1'])
        checks['chromium'] = browser.version
        page = browser.new_page(viewport={'width': 1728, 'height': 1080}, device_scale_factor=1)
        page.set_default_timeout(90000)
        page.on('console', lambda m: checks['errors' if m.type == 'error' else 'warnings'].append(m.text[:800]) if m.type in ('error','warning') else None)
        page.on('pageerror', lambda e: checks['errors'].append(str(e)))
        page.on('requestfailed', lambda r: checks['errors'].append(r.url))
        requests = []
        page.on('request', lambda r: requests.append(r.url.removeprefix(origin)))
        page.goto(origin + '/preview.html')
        page.wait_for_selector('body[data-ready=true]', state='attached')
        def photo(name, expected, clean=True):
            if clean:
                page.keyboard.press('h')
            info = page.evaluate("""() => {
              const cv = document.getElementById('view'), gl = cv.getContext('webgl2');
              const data = new Uint8Array(4), samples = new Set();
              for(let y=1;y<=6;y++)for(let x=1;x<=9;x++){
                gl.readPixels(Math.floor(x*cv.width/10), Math.floor(y*cv.height/7), 1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
                samples.add(data.join(','));
              }
              return {level:+document.body.dataset.level,triangles:+document.body.dataset.triangles,
                      rendered:+document.body.dataset.rendered,samples:samples.size,glError:gl.getError(),width:cv.width,height:cv.height};
            }""")
            assert info['level'] == expected and not info['glError'] and info['samples'] >= 6, info
            if args.capture:
                jpg = page.screenshot(path=out / (name+'.jpg'), type='jpeg', quality=95)
                info['sha256'] = hashlib.sha256(jpg).hexdigest()
            if clean:
                page.keyboard.press('h')
            checks['frames'].append({'shot': name, **info})
            print(name, info['triangles'], flush=True)

        photo('00-controls',0,False)
        page.click('#before')
        assert page.is_disabled('#lod')
        photo('01-kenney-base',0)
        page.click('#before')
        photo('02-yaowan',0)
        page.click('#night')
        photo('03-dusk',0)
        page.click('#night')
        for key,index in [('air',4),('gate',5),('street',6),('promenade',7),('back',8)]:
            page.select_option('#shot',key)
            photo(f'{index:02d}-'+key,0)
        page.select_option('#shot','bay')
        for i in [1,2,0]:
            page.select_option('#lod',str(i))
            photo('09-lod'+str(i),i)
        page.select_option('#lod','auto')
        page.select_option('#shot','far')
        photo('10-auto-far',2)
        page.select_option('#shot','bay')
        page.mouse.move(642,448)
        page.mouse.down()
        page.mouse.move(694,475)
        page.mouse.up()
        page.mouse.wheel(0,410)
        page.wait_for_function("document.body.dataset.level === '1'")
        checks['dragWheelMid'] = True
        page.click('#reset')
        page.wait_for_function("document.body.dataset.level === '0'")
        checks['resetNear'] = True
        checks['geometry'] = page.evaluate("""async () => {
          const {createF33District} = await import('./index.js');
          const {REVISION,PerspectiveCamera,Scene,Box3} = await import('three');
          const d=createF33District(), s=new Scene(), cam=new PerspectiveCamera();
          const stats={revision:REVISION,levels:[],switches:[],geometryDisposals:0};
          s.add(d.root);
          for(const {object,distance,hysteresis} of d.root.levels){
            const row={distance,hysteresis,meshCount:0,tris:0,invalid:0,kit:object.userData.kenney};
            const bounds=new Box3().setFromObject(object);
            row.bounds=[bounds.min.toArray(),bounds.max.toArray()];
            object.traverse(o=>{
              if(!o.isMesh)return;
              row.meshCount++; row.tris+=o.geometry.attributes.position.count/3;
              o.geometry.addEventListener('dispose',()=>stats.geometryDisposals++);
              for(const v of Object.values(o.geometry.attributes)){
                if(v.count!==o.geometry.attributes.position.count || !v.array.every(Number.isFinite))row.invalid++;
              }
              const n=o.geometry.attributes.normal.array;
              for(let i=0;i<n.length;i+=3)if(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)>.001)row.invalid++;
            });
            stats.levels.push(row);
          }
          for(const z of [200,500,1010,960,910,470,420]){
            cam.position.z=z;
            cam.updateMatrixWorld(); d.root.update(cam);
            const active=d.root.levels.filter(l=>l.object.visible);
            if(active.length!==1)throw Error('LOD overlap');
            stats.switches.push(d.root.getCurrentLevel());
          }
          d.dispose();d.dispose(); stats.detached=!d.root.parent;return stats;
        }""")
        geo = checks['geometry']
        assert geo['switches'] == [0,1,2,2,1,1,0] and geo['detached']
        assert all(not r['invalid'] for r in geo['levels'])
        assert geo['geometryDisposals'] == sum(r['meshCount'] for r in geo['levels'])
        assert geo['levels'][0]['tris'] > geo['levels'][1]['tris'] > geo['levels'][2]['tris']
        assert all(f['triangles']==geo['levels'][f['level']]['tris'] for f in checks['frames'] if f['shot']!='01-kenney-base')
        assert geo['levels'][0]['kit'] == {'C':2,'E':2}
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function('document.querySelector("canvas").width===390')
        assert page.evaluate('document.querySelector("nav").getBoundingClientRect().right<=390')
        photo('11-mobile-controls',0,False)
        checks['requests'] = sorted(set(requests))
        assert all(r.startswith('/') for r in requests)
        browser.close()
    app.shutdown()
print(json.dumps(checks,indent=2))
if args.capture:
    (out / 'verification.json').write_text(json.dumps(checks,indent=2)+'\n')
assert not checks['errors'], checks['errors']

