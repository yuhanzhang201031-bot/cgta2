// Test the actual local preview scripts with a DOM fixture and capture the GL command stream.
const fs=require('fs'),vm=require('vm'), assert=require('assert');
const html=fs.readFileSync('index.html','utf8'),queue=[];
const send=(...args)=>process.stdout.write(JSON.stringify(args)+'\n');
const enumMap={
  TEXTURE_2D:3553,TEXTURE_MIN_FILTER:0x2801,TEXTURE_MAG_FILTER:0x2800,TEXTURE_WRAP_S:0x2802,TEXTURE_WRAP_T:0x2803,
  TEXTURE_COMPARE_MODE:0x884C,TEXTURE_COMPARE_FUNC:0x884D,COMPARE_REF_TO_TEXTURE:0x884E,LEQUAL:515,
  DEPTH_COMPONENT24:0x81A6,LINEAR:9729,CLAMP_TO_EDGE:0x812F,FRAMEBUFFER:0x8D40,DEPTH_ATTACHMENT:0x8d00,
  NONE:0,FRAMEBUFFER_COMPLETE:0x8CD5,CULL_FACE:0xB44,DEPTH_TEST:0xB71,BACK:0x0405,TRIANGLES:4,STATIC_DRAW:35044,
  ARRAY_BUFFER:34962,ELEMENT_ARRAY_BUFFER:34963,FLOAT:5126,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,UNSIGNED_BYTE:5121,
  COLOR_BUFFER_BIT:16384,DEPTH_BUFFER_BIT:256,VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,MAX_TEXTURE_SIZE:3379,COMPILE_STATUS:35713,LINK_STATUS:35714
};
let oid=0;
const proxy=new Proxy({...enumMap,
 getError:()=>0,getProgramParameter:()=>true,getShaderParameter:()=>true,getParameter:()=>2048,
 checkFramebufferStatus:()=>enumMap.FRAMEBUFFER_COMPLETE,
 getUniformLocation:(p,k)=>[p,k],
 bufferData:(t,d,u)=>send('bufferData',t,Buffer.from(d.buffer).toString('base64'),u)
},{get(t,k){
  if(k in t)return t[k];
  if(k.startsWith('create'))return (...a)=>{const name={id:++oid};send(k,name,...a);return name};
  if(typeof k==='string'&&k===k.toUpperCase())throw Error(k);
  return (...a)=>send(k,...a);
}});
const nodes={};for(const m of html.matchAll(/id="([^"]+)"/g))nodes[m[1]]={dataset:{}};
const buttons=[...html.matchAll(/<button data-([a-z]+)="([^"]+)"/g)].map(m=>({dataset:{[m[1]]:m[2]},setAttribute(k,v){this[k]=v}}));
const stage=nodes.stage;
Object.assign(stage,{clientWidth:1440,clientHeight:940,getContext:name=>name==='webgl2'?proxy:null,addEventListener(){},setPointerCapture(){}});
const ctx=vm.createContext({document:{currentScript:nodes.art,getElementById:id=>nodes[id],querySelectorAll:()=>buttons},
 window:{devicePixelRatio:1,addEventListener(){}},requestAnimationFrame:fn=>queue.push(fn),console});
for(const m of html.matchAll(/<script src="\.\/([a-z]+\.js)"/g)){
  if(!['shells.js','viewer.js'].includes(m[1]))throw Error(m[1]);
  vm.runInContext(fs.readFileSync(m[1],'utf8'),ctx);
}
const click=key=>buttons.find(b=>Object.values(b.dataset).includes(key)).onclick();
const flush=tag=>{
 while(queue.length)queue.shift()();
 assert.equal(stage.dataset.frame,tag);assert.equal(buttons.filter(b=>b['aria-pressed']==='true').length,tag.endsWith('/custom')?2:3);
 send('frame',tag,nodes.stats.innerHTML,[stage.width,stage.height]);
};
for(const id of ['y20','c17','il76']){
 click(id);
 for(const tier of ['near','far']){
  click(tier);
  for(const v of ['studio','side','detail','top','rear']){click(v);flush([id,tier,v].join('/'))}
 }
}
stage.onpointerdown({pointerId:1,clientX:510,clientY:400});
stage.onpointermove({pointerId:1,clientX:610,clientY:540});
stage.onwheel({preventDefault(){},deltaY:62});flush('il76/far/custom');
stage.ondblclick();flush('il76/far/studio');
