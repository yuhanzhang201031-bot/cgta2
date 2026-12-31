"""Optional gallery acceptance test. Dependencies: playwright, Chromium.
Set CHROMIUM to a compatible browser binary if needed.
Use F19_PROOFS=1 for screenshot files next to this test in a clean copy.
"""
from pathlib import Path
import os, json, tempfile
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parent
screens=os.environ.get("F19_PROOFS")=="1"
result={"states":[],"errors":[],"external":[],"files":[]}
errors=result["errors"]
def state(page, name, blank=False, capture=True):
    info=page.evaluate("""() => {
      const canvas=document.getElementById('view')
      const gl=canvas.getContext('webgl2'), w=canvas.width,h=canvas.height
      const bytes=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      const b=canvas.getBoundingClientRect()
      const labels=[...document.querySelectorAll('.title,.plate,.notes,.controls')].map(el=>{
        const r=el.getBoundingClientRect()
        return [r.left-b.left,r.top-b.top,r.right-b.left,r.bottom-b.top]
      })
      let ink=0,overlap=0,left=w,top=h,right=0,bottom=0
      for(let j=3;j<bytes.length;j+=4)if(bytes[j]>100){
        ink++
        const x=(j>>2)%w,y=h-1-Math.floor((j>>2)/w)
        left=Math.min(left,x);right=Math.max(right,x)
        top=Math.min(top,y);bottom=Math.max(bottom,y)
        for(const [l,t,r,b] of labels)if(x>=l&&x<=r&&y>=t&&y<=b){overlap++;break}
      }
      return {ink,overlap,left,top,right,bottom,w,h,error:gl.getError(),
        blank:!document.getElementById('missing').hidden,
        layout:document.body.scrollWidth<=innerWidth+1}
    }""")
    assert info['error']==0 and info['layout'], (name,info)
    assert info["blank"]==blank, (name,info)
    if blank:
        assert info['ink']==0,info
    else:
        assert info['overlap']==0, (name,info)
        assert info['ink']>1000 and info['left']>1 and info['top']>1, (name,info)
        assert info['right']<info['w']-1 and info['bottom']<info['h']-1, (name,info)
    result['states'].append(dict(name=name,**info))
    if screens and capture:
        page.screenshot(path=here/(name+'.jpg'),type="jpeg",quality=90,full_page=True)

def test():
    with sync_playwright() as pw:
        exe=os.environ.get('CHROMIUM')
        browser=pw.chromium.launch(executable_path=exe,headless=True,args=[
            '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
            '--disable-background-networking','--disk-cache-size=1'])
        result['chromium']=browser.version
        page=browser.new_page(viewport=dict(width=1360,height=880),device_scale_factor=1)
        page.on("pageerror",lambda x:errors.append(str(x)))
        page.on("console",lambda x:errors.append(x.text) if x.type=="error" else None)
        def local(route):
            if route.request.url.startswith(('file:','data:')):
                if route.request.url.startswith('file:'):
                    result['files'].append(route.request.url.split('/')[-1])
                route.continue_()
            else:
                result['external'].append(route.request.url)
                route.abort()
        page.route('**/*',local)
        page.goto((here/'preview.html').as_uri())
        page.locator('[data-item]').first.wait_for(timeout=9000)
        ids=page.evaluate('F19.items.map(x=>x.id)')
        assert len(ids)==page.locator('[data-item]').count()==8
        def click(kind,value):
            page.locator('[data-'+kind+'="'+str(value)+'"]').click(timeout=8000)
        for i,key in enumerate(ids):
            click('item',i)
            assert page.locator('#no').inner_text()==str(i+1).zfill(2)
            click('angle','hero')
            click('lod','before')
            state(page,key+'-00-v0',True)
            for lod in ['near','far']:
                click('lod',lod)
                for n,angle in enumerate(['hero','side','top','front','rear']):
                    click('angle',angle)
                    state(page,key+'-'+lod+'-'+str(n+1)+'-'+angle,capture=(lod=='near' or n==0))
        click('angle','hero')
        click('lod','near')
        page.keyboard.press('ArrowRight')
        assert page.locator('#no').inner_text()=='01'
        page.keyboard.press('ArrowLeft')
        assert page.locator('#no').inner_text()=='08'
        page.mouse.move(575,400)
        page.mouse.down()
        page.mouse.move(692,432,steps=4)
        page.mouse.up()
        assert page.locator('[data-angle][aria-pressed=true]').count()==0
        page.mouse.wheel(0,125)
        page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        state(page,'orbit-zoom',capture=False)
        page.keyboard.press('Home')
        for w,h in [(900,920),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            for i,key in enumerate(ids):
                click('item',i)
                state(page,key+'-w'+str(w),capture=(i in [0,3,6,7] and w==390))
        browser.close()
        assert not result['errors'] and not result['external'], result['errors']
        print(json.dumps(result,ensure_ascii=False,indent=1))

if __name__=='__main__':
    with tempfile.TemporaryDirectory(dir=here) as scratch:
        for k in ['TMPDIR','XDG_CACHE_HOME','XDG_CONFIG_HOME']:os.environ[k]=scratch
        test()
