"""Round-trip the actual local gallery in Chromium. No game imports.
Run from this directory as shown in README.md.
"""
import json,io,sys,base64,tempfile,os
from contextlib import nullcontext
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
import zipfile
from html import escape
from urllib.parse import urlparse
ROOT=Path.cwd()
W=ROOT/'.work'
W.mkdir(exist_ok=True)
for name in ['HOME','TMPDIR','XDG_CACHE_HOME','XDG_CONFIG_HOME']:os.environ[name]=str(W)
tempfile.tempdir=str(W)
chromium=sys.argv[1]
engine=Path(sys.argv[2]).resolve()
output='--evidence'in sys.argv
def attach_checks(page,errors):
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error'else None)
def render(page):
    return page.locator('#stage').screenshot(type='jpeg',quality=95)
def mask(page):
    # Sample alpha from the actual preview canvas for coverage and LOD drift.
    data=page.locator('#view').evaluate("""c=>{const gl=c.getContext('webgl2');
    if(gl.getError()||gl.isContextLost())throw Error('GL');
    return c.toDataURL('image/png').split(',')[1]}""")
    arr=np.array(Image.open(io.BytesIO(base64.b64decode(data))))[:,:,3]>63
    assert arr.sum()>500 and not any(x.any()for x in (arr[0],arr[-1],arr[:,0],arr[:,-1]))
    return arr
def as_img(b):
    return '<img src="data:image/jpeg;base64,'+base64.b64encode(b).decode()+'">'
def sheet(tab,title,sub,panels,ncols=2,width=1700):
    html='''<!doctype html><meta charset=utf-8><style>
body{margin:0;padding:46px 52px 42px;background:#f4f6f3;color:#173849;font:18px system-ui}
header{font-size:17px;font-weight:700;letter-spacing:.14em;color:#00736b}
h1{font-size:44px;margin:13px 0 3px}p{font-size:20px;margin:5px 0 30px;color:#486371}
main{display:grid;gap:18px;grid-template-columns:repeat('''+str(ncols)+''',1fr)}
article{background:#fff;border:1px solid #ccdadf;border-radius:11px;overflow:hidden}
img{display:block;width:100%}b{display:block;padding:12px 18px 14px;font:600 19px system-ui}
footer{padding-top:23px;font-size:16px;color:#54707b}</style>'''
    html+='<header>和平之翼　 /　F20　 +　 TRAINING &amp; RESEARCH</header><h1>'+escape(title)+'</h1><p>'+escape(sub)+'</p><main>'
    for caption,data in panels:html+='<article>'+as_img(data)+'<b>'+escape(caption)+'</b></article>'
    html+='</main><footer>F20　 ·　 静态美术候选　 /　 画面取自独立预览　 /　 许可与修改记录详见 LICENSES.md</footer>'
    tab.set_viewport_size({'width':width,'height':600})
    tab.set_content(html)
    return tab.screenshot(full_page=True,type='jpeg',quality=94)
def run():
    errors=[];result={'gallery':[],'three':[]}
    with sync_playwright()as pw,zipfile.ZipFile(W/'gallery.zip','w') if output else nullcontext()as out:
        browser=pw.chromium.launch(executable_path=chromium,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-shader-disk-cache','--disable-background-networking'])
        result['chromium']=browser.version
        page=browser.new_page(viewport={'width':1500,'height':954})
        attach_checks(page,errors)
        page.on('request',lambda req:errors.append(req.url)if not req.url.startswith('file:')else None)
        page.goto((ROOT/'preview.html').as_uri())
        page.wait_for_selector('canvas[data-drawn]',timeout=9000)
        all_entries=page.evaluate('F20Art.entries')
        assert len(all_entries)==len({e['id']for e in all_entries})==8
        tab=browser.new_page();covers=[]
        for i,e in enumerate(all_entries):
            key=e['id']
            page.click('[data-id="%d"]'%i)
            assert page.inner_text('#title')==e['en']
            page.click('#base')
            assert page.locator('#before').is_visible()and not page.locator('canvas').is_visible()
            panels=[]
            if output:panels.append(('01　原版查重　 /　无同型号画面',render(page)))
            page.click('#after')
            record={'id':key,'masks':{},'iou':{}}
            masks={}
            for lod in ('near','far'):
                page.click('[data-value="'+lod+'"]')
                for angle,label in [('main','斜视'),('top','俯视'),('side','侧视'),('rear','后视'),('bottom','仰视')]:
                    page.click('[data-value="'+angle+'"]')
                    assert page.get_attribute('canvas','data-drawn')=='/'.join((key,lod,angle))
                    a=mask(page)
                    record['masks'][lod+'/'+angle]=int(a.sum())
                    if lod=='near':masks[angle]=a
                    else:record['iou'][angle]=round(float((masks[angle]&a).sum()/(masks[angle]|a).sum()),4)
                    if output and (lod=='near'or angle=='main'):
                        rgb=render(page)
                        if lod=='near'and angle=='main':
                            covers.append((str(i+1).zfill(2)+'　'+e['en']+'　 /　'+e['kind'],rgb))
                            out.writestr('gallery/'+key+'.jpg',page.screenshot(type='jpeg',quality=94))
                        panels.append((str(len(panels)+1).zfill(2)+'　'+label+'　 /　'+('近景'if lod=='near'else '远景网格 · 同尺度'),rgb))
            page.click('[data-value="near"]');page.click('[data-value="main"]')
            day=render(page)
            page.click('#light')
            assert day!=render(page)
            assert page.get_attribute('#light','aria-pressed')=='true'
            record['masks']['dusk']=int(mask(page).sum())
            if output:
                panels.append(('08　斜视　 /　暮色',render(page)))
                out.writestr('comparison/'+str(i+1).zfill(2)+'-'+key+'.jpg',sheet(tab,e['en']+'　 /　'+e['zh'],e['kind']+'　·　'+e['detail']+'　　 '+e['credit'],[panels[j]for j in [0,1,2,3,4,5,6,7]]))
            page.click('#light')
            result['gallery'].append(record)
            print(key,record['iou'],flush=True)
        if output:out.writestr('00-F20.jpg',sheet(tab,'教练机与民用无人机','04 架教练机　 /　 04 架民用与科研无人机　　 ·　　 八款近景外观',covers))
        canvas=page.locator('#view');box=canvas.bounding_box()
        page.mouse.move(box['x']+200,box['y']+135);page.mouse.down();page.mouse.move(box['x']+300,box['y']+165,steps=3);page.mouse.up()
        assert page.get_attribute('canvas','data-drawn').endswith('orbit')
        page.mouse.wheel(0,64);page.wait_for_timeout(100);canvas.dblclick()
        assert page.get_attribute('canvas','data-drawn').endswith('main')
        page.set_viewport_size({'width':390,'height':844})
        for i in range(8):
            page.click('[data-id="%d"]'%i)
            assert page.get_attribute('canvas','data-drawn')==all_entries[i]['id']+'/near/main'
            assert page.evaluate('document.body.scrollWidth')<=390
            mask(page)
        if output:out.writestr('gallery/mobile.jpg',page.screenshot(full_page=True,type='jpeg',quality=94))
        page.close()
        # A fresh page, an isolated virtual origin and a local-only allowlist.
        independent=browser.new_page(viewport={'width':840,'height':530})
        attach_checks(independent,errors)
        imports=['f20.js']+[str(p.relative_to(ROOT))for p in sorted((ROOT/'mesh').glob('*.js'))]
        files={name:ROOT/name for name in imports+['three-check.mjs']}
        files.update({name:engine/name for name in ('three.module.js','three.core.js')})
        index='<style>body{margin:0;background:#b8c9d2}</style>'+''.join('<script src="'+src+'"></script>'for src in imports)+'<script type=module src="three-check.mjs"></script>'
        def route(r):
            loc=urlparse(r.request.url)
            if loc.hostname!='f20.invalid':return r.abort()
            name=loc.path.lstrip('/')
            if name=='':return r.fulfill(body=index,content_type='text/html')
            if name in files:return r.fulfill(body=files[name].read_bytes(),content_type='application/javascript')
            return r.abort()
        independent.route('**/*',route)
        independent.goto('https://f20.invalid/')
        independent.wait_for_function('typeof testModel==="function"',timeout=12000)
        three_pics=[]
        for e in all_entries:
            for level in ('near','far'):
                rec=independent.evaluate('([id,level])=>testModel(id,level)',[e['id'],level])
                result['three'].append(rec)
                if output and level=='near':three_pics.append((e['en']+'　 /　'+str(rec['triangles'])+' tris',independent.screenshot(type='jpeg',quality=94)))
        if output:out.writestr('01-Three.jpg',sheet(tab,'Three.js　/　独立验证','单独场景 · 固定镜头 · 半球光与双向光　 /　 近景模型',three_pics))
        browser.close()
    assert not errors,errors
    result['pageErrors']=errors
    result['extraChecks']=['8 baseline cards','8 phone width states','drag and reset','zero unapproved preview requests']
    print('Three render count',len(result['three']),flush=True)
    (W/'test-results.json').write_text(json.dumps(result,indent=2))
if __name__=='__main__':run()

