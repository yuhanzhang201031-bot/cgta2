"""F26-only browser test. Requires Python Playwright and a WebGL2 Chromium."""
import argparse
import json
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright
from serve import HERE, server

AUDIT = """async () => {
  const {buildF26,folio,releaseF26}=await import('./index.mjs');
  const gl=document.querySelector('canvas').getContext('webgl2');
  function fail(s){throw Error(s);}
  if(!gl||gl.getError()!==gl.NO_ERROR)fail('WebGL');
  const ids=new Set(),hashes=new Set(),rows=[];
  for(const s of folio) {
    if(ids.has(s.id))fail('Duplicate ID');
    ids.add(s.id);
    const row={id:s.id,title:s.title};
    for(const level of ['near','far']){
      const model=buildF26(s.id,level);
      let tris=0,points=0,zero=0,hash=2166136261,assets=0,clean=0;
      for(const obj of model.children){
        for(const item of [obj.geometry,obj.material,obj.material.map].filter(Boolean)){
          assets++;
          item.addEventListener('dispose',()=>clean++);
        }
        const geo=obj.geometry;
        const n=geo.attributes.position.count;
        for(const attr of Object.values(geo.attributes))if(attr.count!==n||!attr.array.every(Number.isFinite))fail('attribute');
        const idx=geo.index.array;
        if(!idx.every(k=>k<n)||idx.length%3)fail('index');
        const normals=geo.attributes.normal;
        for(let j=0;j<n;j++)if(Math.hypot(normals.getX(j),normals.getY(j),normals.getZ(j))<.5)zero++;
        for(const v of new Uint32Array(geo.attributes.position.array.buffer))hash=Math.imul(hash^v,16777619);
        points+=n;
        tris+=idx.length/3;
      }
      const geometryTag=(hash>>>0).toString(16).padStart(8,'0');
      if(hashes.has(geometryTag))fail('identical vertex stream');
      hashes.add(geometryTag);
      releaseF26(model);
      if(assets!==clean||zero)fail([s.id,level,assets,clean,zero].join('/'));
      row[level]={triangles:tris,vertices:points,meshes:model.children.length,geometryTag,disposed:clean};
    }
    if(row.far.triangles>=row.near.triangles*.25)fail('far geometry');
    rows.push(row);
  }
  for(const args of [['missing','near'],[folio[0].id,'unknown']]){
    let rejected=false;
    try{buildF26(...args);}catch(e){rejected=e instanceof RangeError;}
    if(!rejected)fail('invalid input');
  }
  return rows;
}"""

def test(pkg,binary,shots):
    errors=[]
    notes=set()
    urls=set()
    with server(pkg) as srv, sync_playwright() as p:
        thread=threading.Thread(target=srv.serve_forever,daemon=True)
        thread.start()
        url=f'http://127.0.0.1:{srv.server_port}/'
        try:
            browser=p.chromium.launch(executable_path=binary,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-shader-disk-cache'])
            page=browser.new_page(viewport={'width':1600,'height':960},device_scale_factor=1)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' or 'GL_INVALID' in m.text else (notes.add('ReadPixels') if 'ReadPixels' in m.text else None))
            page.on('request',lambda r:urls.add(r.url.removeprefix(url)))
            page.goto(url+'preview.html')
            page.wait_for_selector('body[data-ready="1"]')
            result=page.evaluate(AUDIT)
            print(json.dumps(result,ensure_ascii=False),flush=True)
            count=0
            for i,row in enumerate(result):
                page.locator('.tabs button').nth(i).click()
                for view in ('base','near','side','close','far'):
                    page.locator(f'[data-view="{view}"]').click()
                    assert row['title'] in page.locator('h1').inner_text()
                    assert page.locator('#missing').is_visible()==(view=='base')
                    if view!='base':
                        n=row['far' if view=='far' else 'near']['triangles']
                        assert f'{n:,}' in page.locator('#details').inner_text()
                    # Read the same WebGL canvas that the user sees in preview.html.
                    score=page.evaluate("""() => {
                      const c=document.querySelector('canvas'), gl=c.getContext('webgl2');
                      const px=new Uint8Array(c.width*4),set=new Set();
                      gl.readPixels(0,c.height>>1,c.width,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
                      if(gl.getError())return -1;
                      for(let i=0;i<px.length;i+=4)set.add((px[i]<<16)+(px[i+1]<<8)+px[i+2]);
                      return set.size;
                    }""")
                    assert score>8,(view,score)
                    if shots:
                        page.screenshot(path=shots/f'{i+1:02}-{view}.jpg',quality=95,type='jpeg')
                    count+=1
            page.set_viewport_size({'width':390,'height':844})
            page.locator('.tabs button').nth(4).click()
            page.locator('[data-view="near"]').click()
            page.wait_for_function("document.querySelector('canvas').width===390")
            assert page.evaluate("document.body.scrollWidth<=innerWidth")
            if shots:page.screenshot(path=shots/'mobile.jpg',quality=95,type='jpeg')
            def sample():
                return page.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',0.4).slice(7000,8100)")
            before=sample()
            page.mouse.move(161,365)
            page.mouse.down()
            page.mouse.move(250,430,steps=3)
            page.mouse.up()
            page.wait_for_function("s=>document.querySelector('canvas').toDataURL('image/jpeg',0.4).slice(7000,8100)!==s",arg=before)
            before=sample()
            page.mouse.wheel(0,-357)
            page.wait_for_function("s=>document.querySelector('canvas').toDataURL('image/jpeg',0.4).slice(7000,8100)!==s",arg=before)
            assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()===0")
            assert not errors,errors
            assert not any('://' in path for path in urls),urls
            report=dict(models=result,views=count,browser=browser.version,errors=errors,notes=sorted(notes),
                         resources=sorted(urls),mobile='390x844, tabs, drag, wheel',desktop='1600x960')
            browser.close()
            return report
        finally:
            srv.shutdown()
            thread.join()
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--three',default=HERE.parents[3]/'node_modules'/'three')
    a.add_argument('--browser')
    a.add_argument('--capture',action='store_true')
    args=a.parse_args()
    shots=HERE/'.qa'/'review' if args.capture else None
    if shots:shots.mkdir(exist_ok=True,parents=True)
    report=test(args.three,args.browser,shots)
    data=json.dumps(report,ensure_ascii=False,indent=2)
    if shots:(shots/'check.json').write_text(data+'\n',encoding='utf-8')
    print(data)
