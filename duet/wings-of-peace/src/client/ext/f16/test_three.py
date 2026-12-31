"""Isolated Three.js smoke render. Argument = path to an installed three/ directory."""
from pathlib import Path
import sys,os,tempfile,shutil,json,base64
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
work=root/'.work';work.mkdir(exist_ok=True)
three=Path(sys.argv[1]).resolve()
allowed={p.name:p for p in [three/'build/three.module.js',three/'build/three.core.js',three/'examples/jsm/loaders/GLTFLoader.js',three/'examples/jsm/utils/BufferGeometryUtils.js',three/'examples/jsm/utils/SkeletonUtils.js',root/'index.mjs',*(root/'data').glob('*.glb')]}
html="""<!doctype html><title>F16 GLB test</title>
<script type=importmap>{"imports":{"three":"/three.module.js"}}</script><script type=module>
import * as T from 'three';
import {GLTFLoader} from '/loaders/GLTFLoader.js';
import {loadF16Display,exhibits} from '/index.mjs';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(760,480);document.body.append(r.domElement);
r.setClearColor(0xe3e7eb);
const sc=new T.Scene(),cam=new T.PerspectiveCamera(30,760/480,.01,80);
const a=new T.HemisphereLight(0xfffcf3,0xc1d1ff,1.85),d=new T.DirectionalLight(0xfff3d8,2.1);
d.position.set(-2,4,3);sc.add(a,d);
const loader=new GLTFLoader(),gl=r.getContext();
window.show=async i=>{
 const {dispose,root}=await loadF16Display(T,loader,exhibits[i].id);
 sc.add(root);const shots=[];
 for(const [level,dist] of [[0,3],[1,8]]){
    cam.position.set(-.55,.39,1).normalize().multiplyScalar(dist);
    cam.lookAt(0,0,0);cam.fov=2*Math.atan(.80/dist)*180/Math.PI;cam.updateProjectionMatrix();
    r.render(sc,cam);
    if(root.getCurrentLevel()!==level||r.info.render.triangles<500||gl.getError()!==0)throw Error('Bad LOD display '+root.getCurrentLevel()+' / '+r.info.render.triangles+' / '+level);
    const pixels=new Uint8Array(760*480*4);
    gl.readPixels(0,0,760,480,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let occupied=0;for(let j=0;j<pixels.length;j+=4)if(Math.abs(pixels[j]-pixels[0])>5)occupied++;
    if(occupied<3000)throw Error('Empty display');
    shots.push({id:exhibits[i].id,level,occupied,triangles:r.info.render.triangles,image:r.domElement.toDataURL('image/webp',.9)});
 }
 const size=new T.Box3().setFromObject(root).getSize(new T.Vector3());
 if(Math.abs(size.x-2)>.035||!Number.isFinite(size.y+size.z))throw Error('Bad bounds');
 dispose();if(root.parent||root.children.length||root.levels.length)throw Error('Failed disposal');
 return shots;
};
window.three=T.REVISION;
</script>"""
unexpected=[];errors=[]
def serve(r):
    u=urlparse(r.request.url);name=Path(u.path).name
    if u.hostname=='f16.invalid':
        if u.path=='/':return r.fulfill(content_type='text/html',body=html)
        if name in allowed:return r.fulfill(content_type='model/gltf-binary' if name.endswith('.glb') else 'application/javascript',body=allowed[name].read_bytes())
    unexpected.append(r.request.url);r.abort()
results=[]
metrics=json.loads((root/'data/metrics.json').read_text())
with tempfile.TemporaryDirectory(prefix='three-',dir=work) as temp:
    for k in ['HOME','TMPDIR','XDG_CACHE_HOME','XDG_CONFIG_HOME']:os.environ[k]=temp
    tempfile.tempdir=temp
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,
             args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-shader-disk-cache','--disable-background-networking'])
        page=browser.new_page();page.route('**/*',serve)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.goto('https://f16.invalid/')
        print('Three',page.evaluate('window.three'),errors,unexpected)
        for i in range(8):
            shots=page.evaluate('i=>window.show(i)',i)
            for shot in shots:
                key=shot['id'][4:]+('-near' if shot['level']==0 else '-far')
                assert shot['triangles']==metrics[key]['triangles']
                (work/('three-'+key+'.webp')).write_bytes(base64.b64decode(shot.pop('image').split(',')[1]))
                results.append(shot)
            print(i,shots,flush=True)
        browser.close()
assert not errors and not unexpected,(errors,unexpected)
(work/'three.json').write_text(json.dumps({'three':json.loads((three/'package.json').read_text())['version'],'results':results,'errors':errors,'unexpected':unexpected},indent=2))
