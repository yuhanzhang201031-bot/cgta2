"""Offline art checks. Optional dependencies: Python Playwright, Chromium, Three.js build folder.
Set F40_BROWSER and F40_THREE to installed binaries/files. Set F40_PLATES=1 to export PNGs in .work.
Only F40 and two standalone Three library modules are served, with intercepted local routes.
"""
import base64, json, os, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
out=root/'.work'
out.mkdir(exist_ok=True)
os.environ['TMPDIR']=str(out)
report={}
errors=[]
def settle(page):
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
def log_error(e):
    errors.append(str(e))
    print(e,flush=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('F40_BROWSER') or None,
        args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking','--disable-gpu-shader-disk-cache'])
    report['browser']=b.version
    print(b.version,flush=True)
    page=b.new_page(viewport={'width':1440,'height':960})
    page.on('pageerror',log_error)
    page.on('console',lambda m: log_error(m.text) if m.type=='error' else None)
    page.goto((root/'index.html').as_uri())
    settle(page)
    assert not page.locator('#error').is_visible()
    assert page.locator('#countries button').count()==8
    def choose(name,key):
        page.locator('#'+name+' button[data-key="'+key+'"]').click()
        settle(page)
        assert page.locator('#'+name+' button[aria-pressed=true]').get_attribute('data-key')==key
    def digest():
        return hashlib.sha256(page.locator('#model').evaluate("c=>c.toDataURL()").encode()).hexdigest()
    initial=digest()
    if os.getenv('F40_PLATES'):
        page.screenshot(path=str(out/'00-Desktop.png'),full_page=True)
    choose('compare','base')
    assert digest()!=initial
    choose('compare','paint')
    assert digest()==initial
    for i in ['side','top','reset']:
        page.locator('#'+i).click()
        settle(page)
        assert (digest()==initial)==(i=='reset')
    canvas=page.locator('#model')
    box=canvas.bounding_box()
    page.mouse.move(box['x']+80,box['y']+120)
    page.mouse.down()
    page.mouse.move(box['x']+190,box['y']+100,steps=3)
    page.mouse.up()
    settle(page)
    after_drag=digest()
    assert after_drag!=initial
    canvas.press('ArrowUp')
    settle(page)
    assert digest()!=after_drag
    for family in ['ship','ground','air']:
        choose('family',family)
        choose('era','heritage')
        choose('countries','nl')
        assert page.locator('#name').text_content()=='运河之窗'
        choose('lod','far')
        far=digest()
        choose('lod','near')
        assert far!=digest()
        choose('era','now')
        assert page.locator('#name').text_content()=='风车花田'
    choose('countries','jp')
    choose('family','ship')
    choose('era','heritage')
    for w,h in [(390,844),(320,710),(820,1080),(1440,960)]:
        page.set_viewport_size({'width':w,'height':h})
        settle(page)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if w==390 and os.getenv('F40_PLATES'):
            page.screenshot(path=str(out/'00-Mobile.png'),full_page=True)
    choose('lod','far')
    page.locator('#proof').click()
    settle(page)
    assert 'proof.html?id=f40-jp-heritage&lod=far' in page.url
    assert page.locator('#detail').text_content()=='切换近景'
    page.locator('#next').click()
    assert page.locator('#back').get_attribute('href')=='index.html?id=f40-fr-now&lod=far'
    page.locator('#prev').click()
    page.locator('#detail').click()
    page.locator('#back').click()
    settle(page)
    assert page.locator('#name').text_content()=='绀海扇'
    assert page.locator('#lod button[aria-pressed=true]').get_attribute('data-key')=='near'
    report['comparison']='proof.html from index, both periods and LOD, previous/next/back'
    report['entry']='index.html file://, 3 families, both periods, LOD, before/after, keyboard, pointer, side/top/reset, widths 320/390/820/1440'
    print('Entry passed',flush=True)
    report['isolated']=page.evaluate("""()=>{
      const canvas=document.createElement('canvas');canvas.width=520;canvas.height=328;
      const r=F40Renderer.create(canvas),gl=canvas.getContext('webgl2');
      const outputs=[],data=()=>{const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p};
      const first=F40.list[0].id;
      for(const family in F40.finishes)for(const lod of ['near','far']){
        const base={family,lod,id:first,zoom:lod==='near'?1:.68};
        const stats=r.render({...base,before:true}),original=data();
        let least=1,most=0,visible=0,signatures=new Set;
        for(const d of F40.list){
          const result=r.render({...base,id:d.id});
          if(result.maps!==3||result.draws!==stats.draws||result.triangles!==stats.triangles)throw Error('geometry or map count');
          const final=data();let painted=0,diff=0,h=0;
          for(let i=0;i<original.length;i+=4){
            if(original[i+3]!==final[i+3])throw Error('silhouette changed: '+d.id);
            if(original[i+3]<190)continue;
            painted++;
            if(Math.abs(original[i]-final[i])+Math.abs(original[i+1]-final[i+1])+Math.abs(original[i+2]-final[i+2])>25)diff++;
            h=(Math.imul(h,31)+(final[i]<<16)+(final[i+1]<<8)+final[i+2])|0
          }
          if(painted<1500||diff/painted<.08)throw Error('invisible design '+d.id+' '+family);
          visible=painted;least=Math.min(least,diff/painted);most=Math.max(most,diff/painted);signatures.add(h)
        }
        if(signatures.size!==16)throw Error('repeated design');
        outputs.push({family,lod,triangles:stats.triangles,draws:stats.draws,visible,distinct:signatures.size,alphaDifferences:0,minChangedPct:+(100*least).toFixed(2),maxChangedPct:+(100*most).toFixed(2)})
      }
      r.dispose();return outputs
    }""")
    print(report['isolated'],flush=True)
    if os.getenv('F40_THREE'):
        lib=Path(os.environ['F40_THREE']).resolve()
        files={'/three.module.js':lib/'three.module.js','/three.core.js':lib/'three.core.js',
               '/art.js':root/'art.js','/paint.mjs':root/'paint.mjs','/fixtures.js':root/'fixtures.js'}
        def local(route):
            path=route.request.url.split('f40.invalid')[-1]
            if path=='/':return route.fulfill(body='<meta charset="UTF-8"><body></body>',content_type='text/html')
            if path=='/favicon.ico':return route.fulfill(status=204)
            if path not in files:return route.abort()
            return route.fulfill(path=files[path],content_type='application/javascript')
        page.route('**/*',local)
        page.goto('https://f40.invalid/')
        report['three']=page.evaluate("""async()=>{
          const T=await import('/three.module.js');
          const {createFinish,list}=await import('/paint.mjs');
          await import('/fixtures.js');
          const render=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});render.setSize(500,320);
          const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.6,1.6,1,-1,.01,20);
          camera.position.set(2.6,2,1.4);camera.lookAt(0,0,0);
          const light=new T.DirectionalLight(0xffeede,2);light.position.set(2,4,1);
          scene.add(light,new T.HemisphereLight(0xf5ffff,0x8290a3,1.5));
          const out=[];let count=0;
          for(const family in F40.finishes)for(const lod of ['near','far']){
            const {batches,info}=F40Samples.build(family,lod);
            const group=new T.Group();scene.add(group);
            group.scale.setScalar(1.86/info.size);
            const meshes=batches.map(batch=>{
              const a=new T.InterleavedBuffer(batch.vertices,8);
              const g=new T.BufferGeometry();
              for(const [name,size,offset] of [['position',3,0],['normal',3,3],['uv',2,6]])
                g.setAttribute(name,new T.InterleavedBufferAttribute(a,size,offset));
              const m=new T.MeshStandardMaterial({color:parseInt(batch.hex,16),side:T.DoubleSide});
              const mesh=new T.Mesh(g,m);
              group.add(mesh);return {g,m,mesh,panel:batch.panel}
            });
            function shot(){
              render.render(scene,camera);const gl=render.getContext();
              if(gl.getError()!==gl.NO_ERROR)throw Error('Three renderer');
              return render.domElement.toDataURL()
            }
            const base=shot(),initialTextures=render.info.memory.textures;
            for(const d of list){
              const kit=createFinish(T,{family,lod,id:d.id});
              for(const {mesh,panel} of meshes)if(panel!=='fixed')kit.bind(mesh,panel);
              if(shot()===base)throw Error('Three paint not applied');
              kit.dispose();
              for(const {mesh,g,m} of meshes)if(mesh.geometry!==g||mesh.material!==m)throw Error('restore error');
              count++
            }
            if(shot()!==base)throw Error('reverted image mismatch');
            const item=meshes.find(x=>x.panel==='side');
            const kit=createFinish(T,{family,lod,id:list[0].id});
            const undo=kit.bind(item.mesh,'side',(x,y,z)=>[.5-z/info.size,.5-y/info.size]);
            if(item.mesh.geometry===item.g||shot()===base)throw Error('custom UV failed');
            undo();undo();kit.dispose();
            if(item.mesh.geometry!==item.g||item.mesh.material!==item.m)throw Error('projection not restored');
            group.removeFromParent();
            for(const {g,m} of meshes){g.dispose();m.dispose()}
            if(render.info.memory.textures!==initialTextures||render.info.memory.geometries!==0)throw Error('retained resources');
            out.push({family,lod,initialTextures,textures:render.info.memory.textures,geometries:render.info.memory.geometries})
          }
          render.dispose();return {revision:T.REVISION,applied:count,restored:count,customUV:6,afterDispose:out}
        }""")
        print(report['three'],flush=True)
        page.unroute('**/*',local)
    if os.getenv('F40_PLATES'):
        page.goto((root/'proof.html').as_uri())
        settle(page)
        for i in range(16):
            name,asset=page.evaluate("""i=>[proof(i),document.querySelector('#plate').toDataURL('image/png').split(',')[1]]""",i)
            (out/('%02d-%s.png'%(i+1,name))).write_bytes(base64.b64decode(asset))
        for i in [0,5,14]:
            name,asset=page.evaluate("""i=>[proof(i,'far'),document.querySelector('#plate').toDataURL('image/png').split(',')[1]]""",i)
            (out/('LOD-%s.png'%name)).write_bytes(base64.b64decode(asset))
        print('16 near and 3 far contact sheets exported',flush=True)
    b.close()
assert not errors,errors
report['errors']=errors
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
