"""Standalone Three.js check. Point --three at an installed three/build directory."""
from pathlib import Path
import os,sys,json,argparse
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parent
os.environ.update(TMPDIR=str(here),XDG_CACHE_HOME=str(here),XDG_CONFIG_HOME=str(here))
ap=argparse.ArgumentParser()
ap.add_argument('--browser',default=os.environ.get('F2_BROWSER'))
ap.add_argument('--three',type=Path,required=True)
ap.add_argument('--capture',action='store_true')
args=ap.parse_args()
body="""<!DOCTYPE html><html><style>body{margin:0}canvas{display:block}</style>
<script type=module>
import * as THREE from './three.module.js';
import {catalog,makeThree,dispose,build} from './index.mjs';
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1120,720);document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xe6ece8);
const camera=new THREE.OrthographicCamera(-5.6,5.6,3.6,-3.6,.1,60);
camera.position.set(-13,7,6);camera.lookAt(0,.42,0);
scene.add(new THREE.HemisphereLight(0xf3fbff,0x9fb4cc,1.9));
const a=new THREE.DirectionalLight(0xfff4e0,2.25);a.position.set(-5,7,3);scene.add(a);
const b=new THREE.DirectionalLight(0xccecff,1.25);b.position.set(2,3,-3);scene.add(b);
// Establish the renderer's own standard-material baseline (including its DFG lookup texture).
const probe=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
scene.add(probe);renderer.render(scene,camera);dispose(probe);
const baseline={...renderer.info.memory};
let root;
window.renderArt=async (id,lod)=>{
  root=makeThree(THREE,id,lod);scene.add(root);root.updateMatrixWorld(true);
  let count=0,vertices=0,bad=0,degenerate=0,zeroNormals=0;
  const hashes=[];
  for(const item of root.children){
    const g=item.geometry,positions=g.attributes.position.array,normals=g.attributes.normal.array,idx=g.index.array;
    count+=idx.length/3;vertices+=g.attributes.position.count;
    for(const attr of Object.values(g.attributes))if(!attr.array.every(Number.isFinite))bad++;
    if(!idx.every(k=>k<g.attributes.position.count)||!Number.isFinite(g.boundingSphere.radius))bad++;
    for(let i=0;i<normals.length;i+=3)if(Math.abs(Math.hypot(normals[i],normals[i+1],normals[i+2])-1)>.003)zeroNormals++;
    for(let j=0;j<idx.length;j+=3){
      const [p,q,r]=Array.from(idx.subarray(j,j+3),n=>new THREE.Vector3().fromArray(positions,n*3));
      if(q.sub(p).cross(r.sub(p)).lengthSq()<1e-24)degenerate++;
    }
    const hash=await crypto.subtle.digest('SHA-256',positions);
    hashes.push(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join(''));
  }
  renderer.render(scene,camera);
  const gl=renderer.getContext(),bytes=new Uint8Array(1120*720*4);
  gl.readPixels(0,0,1120,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  let visible=0;
  for(let i=0;i<bytes.length;i+=4)if(bytes[i]+bytes[i+1]+bytes[i+2]<650)visible++;
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(hashes.join('')))),x=>x.toString(16).padStart(2,'0')).join('');
  return {id,lod,baseline,three:THREE.REVISION,bad,zeroNormals,degenerate,vertices,triangles:count,geometrySHA256:fingerprint,
    visible,drawCalls:renderer.info.render.calls,rendered:renderer.info.render.triangles,error:gl.getError()};
};
window.release=()=>{dispose(root);return {detached:!root.parent,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries};};
window.ok=true;
</script></html>"""
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,executable_path=args.browser,args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--disable-background-networking","--disable-gpu-shader-disk-cache","--disable-dev-shm-usage","--disk-cache-size=1"])
    page=b.new_page(viewport={'width':1120,'height':720})
    refs={'index.mjs':here/'index.mjs','art.js':here/'art.js','three.module.js':args.three/'three.module.js','three.core.js':args.three/'three.core.js'}
    errors=[]
    def route(r):
        key=r.request.url.removeprefix('https://f2.invalid/')
        if key=='preview':return r.fulfill(body=body,content_type='text/html')
        if key in refs:return r.fulfill(path=refs[key],content_type='text/javascript')
        errors.append(key)
        r.abort()
    page.route('**/*',route)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.goto("https://f2.invalid/preview",wait_until='load')
    assert not errors,errors
    page.wait_for_function("window.ok")
    rows=[]
    for key in ['q5','jh7','jf17']:
        for lod in ['near','far']:
            record=page.evaluate('([k,l])=>window.renderArt(k,l)',[key,lod])
            if args.capture and lod=='near':page.screenshot(path=str(here/(key+'-09-three.jpg')),quality=95)
            record['release']=page.evaluate('window.release()')
            rows.append(record)
            print(json.dumps(record),flush=True)
            assert record['rendered']==record['triangles'] and not record['bad'] and not record['error'] and record['visible']>12000
            assert record['release']==dict(detached=True,**record['baseline']),record
            assert not record['zeroNormals'] and not record['degenerate']
    assert len({r['geometrySHA256'] for r in rows})==6
    assert not errors,errors
    if args.capture:(here/'three-results.json').write_text(json.dumps(rows,indent=2))
    print('PASS')
    b.close()
