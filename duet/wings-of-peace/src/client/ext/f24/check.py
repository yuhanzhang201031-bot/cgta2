"""Optional local art checks. Requires Python Playwright and Chromium with WebGL 2."""
import argparse, json, os, shutil, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve import preview_server,DEFAULT_THREE,ROOT

def audit(page):
    return page.evaluate("""async ()=>{
      const T=await import('three');
      const {createF24LOD,disposeF24,f24Catalog,createF24}=await import('./index.js');
      const report={};
      const camera=new T.PerspectiveCamera();
      for(const spec of f24Catalog){
        const lod=createF24LOD(spec.id),levels=[];
        for(const l of lod.levels){
          const o=l.object;
          const box=new T.Box3().setFromObject(o);
          let tris=0,invalid=0,zero=0;
          for(const m of o.children){
            const g=m.geometry,p=g.attributes.position,idx=g.index.array;
            for(const a of Object.values(g.attributes))for(const v of a.array)if(!Number.isFinite(v))invalid++;
            tris+=idx.length/3;
            const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
            for(let i=0;i<idx.length;i+=3){
              if(idx[i]>=p.count||idx[i+1]>=p.count||idx[i+2]>=p.count)invalid++;
              a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2]);
              if(b.sub(a).cross(c.sub(a)).lengthSq()<1.e-16)zero++;
            }
          }
          levels.push({name:o.name,tris,meshes:o.children.length,invalid,zero,
            bounds:[...box.min,...box.max].map(n=>Number(n.toFixed(3)))});
        }
        const switched=[];
        for(const z of [10,100,10]){
          camera.position.set(0,0,z);camera.updateMatrixWorld();lod.update(camera);
          switched.push(lod.levels.map(l=>l.object.visible));
        }
        let releases=0;lod.traverse(m=>{if(m.isMesh)for(const a of [m.geometry,m.material])a.addEventListener('dispose',()=>releases++);});
        disposeF24(lod);
        report[spec.id]={levels,switched,releases,empty:!lod.children.length&&!lod.levels.length};
      }
      let errors=0;
      for(const args of [['other'],['f24_izumo','bad']]){try{createF24(...args);}catch(e){if(e instanceof RangeError)errors++;}}
      return {report,rejectedInvalidInputs:errors,rev:T.REVISION,webgl2:!!document.querySelector('canvas').getContext('webgl2')};
    }""")

def run(three,path,quick):
    path.mkdir(parents=True,exist_ok=True)
    with preview_server(three) as http, tempfile.TemporaryDirectory(dir=path) as profile:
        os.environ.update({'TMPDIR':profile,'XDG_CACHE_HOME':profile,'XDG_CONFIG_HOME':profile})
        t=threading.Thread(target=http.serve_forever,daemon=True);t.start()
        origin=f'http://127.0.0.1:{http.server_port}'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('F24_CHROMIUM') or shutil.which('chromium'),headless=True,
                args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-shader-disk-cache'])
            page=browser.new_page(viewport={'width':1440,'height':880},device_scale_factor=1)
            errors=[];requests=set()
            page.on('request',lambda r:requests.add(r.url))
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            page.goto(origin+'/preview.html')
            if errors:raise RuntimeError(errors)
            page.locator('#note').wait_for(state='hidden',timeout=15000)
            result=audit(page);result.update(browser=browser.version)
            def select(area,val):
                item=page.locator(f'#{area} [data-v="{val}"]')
                item.click()
                assert item.get_attribute('aria-pressed')=='true'
            def snap(name):
                page.screenshot(path=path/(name+'.jpg'),quality=94)
            for i,key in enumerate(('izumo','queen','horizon')):
                select('models',i)
                snap(key+'-near')
                if not quick:
                    select('detail','far'); snap(key+'-far')
                    select('detail','near');select('modes','studio')
                    select('angles','side');snap(key+'-side')
                    select('angles','deck');snap(key+'-deck')
                    select('angles','bow');select('modes','sea')
            if not quick:
                page.mouse.move(725,444);page.mouse.down();page.mouse.move(1111,460,steps=4);page.mouse.up()
                page.mouse.wheel(0,-180);page.wait_for_timeout(100);snap('horizon-turn')
                page.mouse.dblclick(720,440)
                assert page.locator('#angles [data-v="bow"]').get_attribute('aria-pressed')=='true'
                page.set_viewport_size({'width':390,'height':844})
                select('models',1); snap('queen-narrow')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            browser.close()
        http.shutdown()
    result.update(errorsUI=errors,routes=sorted(r.removeprefix(origin) for r in requests))
    (path/'checks.json').write_text(json.dumps(result,indent=2)+'\n','utf-8')
    print(json.dumps(result,ensure_ascii=False))
    assert not errors and result['rejectedInvalidInputs']==2 and result['webgl2']
    assert all(r.startswith('/') for r in result['routes'])
    for item in result['report'].values():
        assert item['switched']==[[True,False],[False,True],[True,False]]
        assert item['releases']==8 and item['empty']
        near,far=item['levels']
        assert near['meshes']==3 and far['meshes']==1 and far['tris']<near['tris']*.35
        assert all(not m['invalid'] and not m['zero'] for m in item['levels'])

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--three',type=Path,default=DEFAULT_THREE)
    parser.add_argument('--quick',action='store_true')
    args=parser.parse_args()
    run(args.three,ROOT/'.review',args.quick)
