// From a disposable source copy: node src/client/ext/e5-cockpit/series2/verify.mjs <output> [--base]
// The optional base run uses the pre-diff gallery. Nothing runs from the app entry point.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const {chromium}=require('playwright-core');
const base=process.argv.includes('--base');
const dest=process.argv[2];
if(!dest || dest.startsWith('-'))throw Error('Supply an output directory');
await mkdir(dest,{recursive:true});
const ids=["f22","f35a","fa18e","f4e","su27","su57","rafale","gripen","j20","j16","j35","j10c"];
const mocks={
  avionics:'export class Avionics {select(){} update(){}}',
  galleryControls:'export const galleryControls=()=>undefined',
  hudCombiner:'export const hudCombiner=()=>undefined',
  fgCockpit:'export const hasFgCockpit=()=>false,loadFgCockpit=()=>{throw Error("unexpected external source")}',
  textures:'export function unused(){throw Error("unexpected texture")} export {unused as camoTexture,unused as deckTexture,unused as trackTexture}'
};
const script=await build({
  write:false,bundle:true,platform:'browser',format:'iife',target:'es2022',metafile:true,
  plugins:[{name:'isolated-art',setup(b){
    b.onResolve({filter:/^\.\/(avionics|galleryControls|hudCombiner|fgCockpit|textures)$/},
      a=>({path:a.path.slice(2),namespace:'mock'}));
    b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path]}));
  }}],
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three';
    import {FlightPanel,loadCockpit,panelStyle,PANEL_ID} from './src/client/render/flightPanel';
    window.start=async()=>{
      await loadCockpit();
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      const gl=renderer.getContext();
      const debug=gl.getExtension('WEBGL_debug_renderer_info');
      const scene=new T.Scene(),root=new T.Group(),seat=new T.Group();
      const old=new T.MeshBasicMaterial();
      const idle=new T.Mesh(new T.PlaneGeometry(1,1),old);
      idle.name=PANEL_ID;
      scene.background=new T.Color(0x202831);
      root.add(seat,idle);
      const key=new T.DirectionalLight(0xfff1da,2.05);
      key.position.set(.48,.85,-.75);
      scene.add(root,key,new T.HemisphereLight(0xdce9fa,0x958573,1.42));
      const f={speed:0,y:0,yaw:0,pitch:0,roll:0,thr:0,gear:false};
      const check=(v,msg)=>{if(!v)throw Error(msg)};
      window.test=(id,kind,expected)=>{
        window.drawn=[];
        const low=kind==='low',enabled=kind!=='before'&&kind!=='off';
        seat.userData.e5Series2Preview=enabled;
        const panel=new FlightPanel();
        panel.interiorDetail=low?1:0;
        panel.show(root,panelStyle(id),f,0,false,undefined,{id,seat});
        const g=seat.getObjectByName('gallery-cabin:'+id);
        const art=seat.getObjectByName('e5-series2:'+id);
        check(g&&!idle.visible&&!!art===expected,id+' wrong preview state');
        const scope=art||g.getObjectByName('gallery-panel3d');
        check(scope,id+' missing visual');
        if(art)check(!g.getObjectByName('gallery-panel3d'),id+' duplicate board');
        const interior=seat.getObjectByName('cockpit-interior:'+id);
        check(interior,id+' missing seat');
        const resources=new Set(),tracked=new Set(),meshes=[];
        let triangles=0,atlas;
        scope.traverse(o=>{
          if(!o.isMesh)return;
          meshes.push(o);
          const geo=o.geometry;
          triangles+=(geo.index?.count??geo.attributes.position.count)/3;
          if(art){
            for(const name of ['position','normal','uv']){
              const arr=geo.attributes[name].array;
              check(arr.every(Number.isFinite),id+' nonfinite '+name);
            }
            resources.add(geo);resources.add(o.material);
            if(o.material.map){atlas=o.material.map;resources.add(atlas);}
          }
        });
        if(art){
          const lang=art.userData.lang;
          const wrong=lang==='zh'?/[a-zа-яё]/i:lang==='ru'?/[a-z一-龥]/i:/[а-яё一-龥]/i;
          const cue={zh:'光',ru:'СВЕТ',sv:'LJUS',fr:'ÉCLAT',en:'LIGHT'}[lang];
          check(window.drawn.length>10&&window.drawn.some(s=>s.includes(cue))&&
            !window.drawn.some(s=>wrong.test(s.replace('歼-10C','歼-10'))),id+' script mismatch');
          check(new Set(window.drawn).size>11,'too few inscriptions');
        }
        const size=atlas?[atlas.image.width,atlas.image.height]:null;
        if(art)check(meshes.length===(low?2:3)&&size[0]===(low?1296:2592),id+' wrong LOD');
        for(const item of resources)item.addEventListener('dispose',()=>tracked.add(item));
        const oblique=kind==='oblique';
        const compact=kind==='low';
        const width=compact?864:1440,height=compact?360:600;
        const k=g.scale.x/.00078;
        renderer.setSize(width,height,false);
        const camera=oblique?new T.PerspectiveCamera(47.5,width/height,.008,5):
          new T.OrthographicCamera(-.468*k,.468*k,.195*k,-.195*k,.005,5);
        if(oblique){
          camera.position.set(-.045,.002,-.035);camera.lookAt(0,-.143,.49);
        }else{
          if(interior)interior.visible=false;
          const cy=g.position.y-.101*k;
          camera.position.set(0,cy,-.38);camera.lookAt(0,cy,.5);
        }
        const shot=()=>{renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png')};
        const image=shot();
        // Test the complete stock shell in the orthographic views and all
        // series 2 relief vertices in the seated view.
        let maxExtent=0;
        const point=new T.Vector3();
        (oblique?scope:g).traverse(m=>{
          if(!m.isMesh)return;
          const vertices=m.geometry.attributes.position;
          for(let i=0;i<vertices.count;i++){
            point.fromBufferAttribute(vertices,i).applyMatrix4(m.matrixWorld).project(camera);
            maxExtent=Math.max(maxExtent,Math.abs(point.x),Math.abs(point.y));
          }
        });
        check(maxExtent<1,id+' framing '+maxExtent);
        const beforeVersion=atlas?.version;
        panel.show(root,panelStyle(id),f,1,false,undefined,{id,seat});
        if(art){
          check(beforeVersion===atlas.version&&shot()===image,id+' nonconstant art');
          check(renderer.info.render.calls>0,'empty frame');
        }
        check(gl.getError()===gl.NO_ERROR,'WebGL error');
        const info={id,kind,maxExtent,triangles,draws:meshes.length,size,tracked:resources.size,labels:new Set(window.drawn).size,lang:art?.userData.lang};
        panel.hide();
        check(idle.material===old&&idle.visible&&!seat.children.length,id+' detach failure');
        check(tracked.size===resources.size,id+' dispose failure');
        panel.dispose();renderer.renderLists.dispose();
        return {image,info};
      };
      return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'WebGL2',three:T.REVISION};
    }`
  }
});
const modules=Object.keys(script.metafile.inputs);
if(modules.some(x=>x.includes('src/shared/')||x.includes('src/server/')))throw Error('unexpected import');
{
  const filter=process.env.E5_CASE;
  const report={environment:null,modules:modules.filter(m=>!m.includes('node_modules')),runs:[]};
  const errors=[];
  const render=async(id,kind,expect)=>{
    console.log('checking',id,kind);
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,
      args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader',
            ...(process.env.E5_COMPACT==='1'?['--disable-gpu-watchdog','--in-process-gpu','--no-zygote','--single-process']:[])]});
    try {
      const page=await browser.newPage({timezoneId:'UTC'});
      await page.clock.setFixedTime(new Date('2020-01-01T08:42:00Z'));
      await page.evaluate(()=>{
        const fn=CanvasRenderingContext2D.prototype.fillText;
        window.drawn=[];
        CanvasRenderingContext2D.prototype.fillText=function(...args){
          if(this.canvas.width===1296 || this.canvas.width===2592)window.drawn.push(args[0]);
          return fn.apply(this,args);
        };
      });
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      await page.route('**/*',route=>route.abort());
      await page.addScriptTag({content:script.outputFiles[0].text});
      const environment=await page.evaluate(()=>window.start());
      report.environment=environment;
      const {info,image}=await page.evaluate(args=>window.test(...args),[id,kind,expect]);
      const bytes=Buffer.from(image.split(',')[1],'base64');
      await writeFile(path.join(dest,id+'-'+kind+'.png'),bytes);
      console.log(JSON.stringify(info));report.runs.push(info);
      await writeFile(path.join(dest,id+'-'+kind+'.json'),JSON.stringify({...report,runs:[info]},null,2));
    } finally {await browser.close()}
  };
  const go=async(id,kind,expect)=>{
    if(filter && id+'-'+kind!==filter)return;
    for(let attempt=0;;attempt++)try{
      return await render(id,kind,expect);
    }catch(e){
      if(attempt===2||!/Target crashed|browser has been closed/.test(String(e)))throw e;
      console.warn('Reopening a fresh isolated page',id,kind);
      await new Promise(resolve=>setTimeout(resolve,2200));
    }
  };
  for(const id of ids){
    if(base)await go(id,'before',false);
    else for(const k of ['off','after','oblique','low'])await go(id,k,k!=='off');
  }
  if(!base)await go('f15c','outside',false);
  if(errors.length)throw Error(errors.join('\n'));
  if(!report.runs.length)throw Error('Unknown E5_CASE');
  await writeFile(path.join(dest,filter?filter+'.json':base?'base.json':'results.json'),JSON.stringify(report,null,2));
}


