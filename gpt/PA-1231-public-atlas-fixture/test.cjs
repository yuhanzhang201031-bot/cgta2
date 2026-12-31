/* Asset-free tests: actual local source functions and simulated DOM. No image reads, actual art or browser. */
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const Base=require('./model'),M=require('./model-fixture').wrap(Base),I=require('./catalogue-input'),F=require('./fixture'),V=require('./viewer-fixture'),B=require('./bootstrap');
(async()=>{
 const tests=[];const mark=n=>tests.push(n);
 const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'model.js'))).digest('hex');
 assert.equal(hash,JSON.parse(fs.readFileSync(path.join(__dirname,'base-source-proof.json'))).source_member_sha256['model.js']);
 let input=I.choose({fixture:F});assert.equal(input.mode,'fixture');assert.equal(input.rows.length,5);assert(input.reason.includes('未提供真实素材目录'));
 for(let r of input.rows){
  assert(r.fixture);assert.equal(r.archive,'');assert.equal(r.archive_sha256,'');assert.equal(r.model_archive,'');assert.equal(r.docs.length,0);
  assert(r.images.every(x=>x.file===null&&x.dimensions===null&&x.sha256===''));
  let t=M.sourceText(r);assert(t.includes('开发测试数据')&&t.includes('无真实')&&!t.includes('undefined'));assert(!/SHA256[: ]+[0-9a-f]{64}/i.test(t));
 }
 mark('缺真实目录回落至5个明确测试文字记录，零图片/假哈希/假许可');
 let bad=I.choose({primary:[{},null,{id:'bad',category:'other',title:'测试非法分类'}],fixture:F});assert.equal(bad.mode,'fixture');assert.equal(bad.rejected,3);assert(bad.reason.includes('没有可读取的有效条目'));mark('无效或缺失本地数据有明确提示，不冒充真实记录');
 assert(I.safeAsset('images/a.png'));assert(I.safeAsset('images/原图-1.jpg'));assert(I.safeDoc('credits/作者/readme.md'));
 for(let p of ['images/../a.png','images//a.png','images/./a.png','../images/a.png','/images/a.png','images/a.png?x=1','https:'+'//example.invalid/a.png','data:image/png;base64,FAKE','credits/a.png'])assert(!I.safeAsset(p),p);
 mark('本地图片路径限定：拒绝远程、data、绝对路径、目录穿越');
 const rows=input.rows;
 let s=M.initial(rows);
 for(const [c,n] of [['city',2],['nature',2],['vehicle',1],['all',5]]){
  s=M.reduce(rows,s,{type:'category',value:c});assert.equal(M.filtered(rows,s).length,n);
  assert(M.filtered(rows,s).some(r=>r.id===s.selected));
 }
 for(const [term,id] of [['ＦＩＸＴＵＲＥ ＰＡＶＩＬＩＯＮ','fixture-city-pair'],['青灰','fixture-city-single'],['MOSS','fixture-nature-single'],['TEST-V01','fixture-vehicle-pair']]){
  let q=M.reduce(rows,M.initial(rows),{type:'query',value:term});assert(M.filtered(rows,q).some(r=>r.id===id));
 }
 mark('原PA156分类/名称/编号中英全角检索复用');
 s=M.reduce(rows,M.initial(rows),{type:'query',value:'no match here'});assert.equal(s.selected,null);s=M.reduce(rows,s,{type:'reset'});assert.equal(s.selected,rows[0].id);
 s=M.reduce(rows,s,{type:'select',value:'fixture-city-single'});s=M.reduce(rows,s,{type:'mode',value:'b'});assert.equal(s.mode,'both');mark('空结果、重置、无B槽强制请求不会进入错误单B');
 // Actual viewer-fixture.js uses this minimal DOM, not a browser. The local-input records below are ALSO invented test metadata.
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 function harness(){
  let els={},filters=[],modes=[],active=null,handlers={},copied='',clipboardFail=false,scrolls=0;
  class El{constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attributes={};this.handlers={};this.hidden=false;this.value='';this.textContent='';this.src=undefined;}
   setAttribute(k,v){this.attributes[k]=String(v);if(k==='src')this.src=String(v);}
   getAttribute(k){return this.attributes[k]||null;}removeAttribute(k){delete this.attributes[k];if(k==='src')this.src=undefined;}
   append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}
   addEventListener(k,f){this.handlers[k]=f}focus(){active=this}select(){this.didSelect=true}scrollIntoView(){scrolls++}}
  for(const m of html.matchAll(/<([a-zA-Z0-9]+)[^>]*\bid="([^"]+)"/g)){assert(!els[m[2]],m[2]);els[m[2]]=new El(m[1],m[2]);}
  for(const v of Base.categories){let e=new El('button');e.dataset.category=v;filters.push(e);}
  for(const v of Base.modes){let e=new El('button');e.dataset.mode=v;modes.push(e);}
  const doc={getElementById:k=>els[k],querySelectorAll(s){if(s==='[data-category]')return filters;if(s==='[data-mode]')return [els.pair,...modes];return []},createElement:tag=>new El(tag),execCommand(){return false}};
  const win={innerWidth:1366,innerHeight:768,navigator:{clipboard:{async writeText(t){if(clipboardFail)throw Error('not available in simulation');copied=t;}}},addEventListener(k,f){handlers[k]=f}};
  const event=(el,k,e={})=>{assert(el&&typeof el.handlers[k]==='function',k);return el.handlers[k](Object.assign({detail:1,preventDefault(){this.prevented=true}},e));};
  return {els,filters,modes,doc,win,handlers,event,getActive:()=>active,getCopied:()=>copied,setClipboardFail:v=>{clipboardFail=v},getScrolls:()=>scrolls};
 }
 let H=harness(),R=B.boot(H.doc,H.win,I,F,M,V,{}),A=R.app,E=H.els;
 assert.equal(R.mode,'fixture');assert.equal(E['input-status'].dataset.mode,'fixture');assert(E['input-status'].textContent.includes('测试数据'));assert.equal(E['stat-count'].textContent,'5');assert.equal(E['stat-images'].textContent,'0');
 assert.equal(E['img-a'].src,undefined);assert.equal(E['img-b'].src,undefined);assert(!E['missing-a'].hidden&&!E['missing-b'].hidden);assert(E['missing-a'].textContent.includes('开发测试'));assert(E['missing-b'].textContent.includes('无真实'));
 for(const record of E.results.children){assert.equal(record.children[0].children.some(n=>n.tagName==='IMG'),false);}
 mark('真实bootstrap+viewer在无素材时显示测试条目标记及缺图文字，无真实img请求');
 assert.equal(E['detail-title'].textContent,F[0].title);H.event(H.modes[2],'click');assert.equal(A.snapshot().mode,'b');assert(E['frame-a'].hidden&&!E['frame-b'].hidden&&!E['missing-b'].hidden);
 H.event(A.resultNode('fixture-city-single'),'click');
 assert.equal(A.snapshot().mode,'both');assert(H.modes[2].disabled);assert(!E['missing-b'].hidden);assert(E['missing-b'].textContent.includes('未提供此槽'));assert(E['img-b'].src===undefined);H.event(H.modes[2],'click');assert.equal(A.snapshot().mode,'both');
 H.event(H.modes[1],'click');assert(E['frame-b'].hidden&&!E['frame-a'].hidden);mark('双描述槽可切B缺图，单槽缺B禁用且A仍可读');
 H.event(H.filters[2],'click');assert.equal(E.count.textContent,'2 / 5 件');H.event(A.resultNode('fixture-nature-empty'),'click');assert.equal(A.snapshot().selected,'fixture-nature-empty');assert(!E['missing-a'].hidden&&!E['missing-b'].hidden);
 assert(E['missing-a'].textContent.includes('未提供此槽'));assert(E['img-a'].src===undefined);mark('真实viewer完全缺A/B的条目仍能单独查看文本');
 await H.event(E.copy,'click');assert(H.getCopied().includes('开发测试数据'));assert(!H.getCopied().includes('undefined'));assert(E['copy-result'].textContent.includes('已复制'));
 H.setClipboardFail(true);await H.event(E.copy,'click');assert.equal(H.getActive(),E.citation);assert(E.citation.didSelect);assert(E['copy-result'].textContent.includes('Ctrl+C'));mark('复制成功/拒绝备用，复制仅测试资料文字');
 E.query.value='no result';H.event(E.query,'input');assert(E.detail.hidden&&!E.empty.hidden&&E.copy.disabled);assert.equal(E.citation.value,'');assert(!E['img-a'].src&&!E['img-b'].src);
 H.event(E.reset,'click');assert.equal(A.snapshot().selected,'fixture-city-pair');assert.equal(H.getActive(),E.query);assert(!E.detail.hidden);mark('空结果清除旧图和详情，重置恢复测试条目');
 H.handlers.keydown({key:'ArrowDown',target:A.resultNode('fixture-city-pair'),preventDefault(){}});assert.equal(A.snapshot().selected,'fixture-city-single');assert.equal(H.getActive(),A.resultNode('fixture-city-single'));
 H.handlers.keydown({key:'/',target:A.resultNode('fixture-city-single'),preventDefault(){}});assert.equal(H.getActive(),E.query);
 E.query.value='MOSS';H.event(E.query,'input');assert.equal(A.snapshot().selected,'fixture-nature-single');
 H.handlers.keydown({key:'ArrowLeft',target:E.query,preventDefault(){throw Error('must not intercept text editing');}});
 H.handlers.keydown({key:'Escape',target:E.query,preventDefault(){}});assert.equal(A.snapshot().query,'');
 H.win.innerWidth=390;H.handlers.resize();assert.equal(E.atlas.dataset.layout,'compact');assert.equal(H.modes[0].textContent,'双图');
 H.event(A.resultNode('fixture-vehicle-pair'),'click');assert(H.getScrolls()>0);H.win.innerWidth=1366;H.handlers.resize();assert.equal(A.snapshot().selected,'fixture-vehicle-pair');mark('原键盘、输入不抢键、搜索焦点、紧凑/宽屏模拟保留');
 // For the actual local-input path, use deliberately synthetic metadata without fixture flag.
 // These test input strings are never included in fixture.js and there are no corresponding files.
 const localA={id:'test-local-a',category:'city',title:'测试实际输入 A',english:'Synthetic input A',code:'TEST-INPUT-A',images:[{file:'images/absent-a.png',label:'预期A'},{file:'images/absent-b.png',label:'预期B'}],docs:[]};
 const localB={id:'test-local-b',category:'nature',title:'测试实际输入 B',english:'Synthetic input B',images:[{file:'images/absent-c.jpg',label:'预期C'}]};
 const forbidden={id:'test-invalid-path',category:'vehicle',title:'测试无效路径输入',images:[{file:'https:'+'//example.invalid/no-image.png'},{file:'images/../x.jpg'}],docs:[{local:'credits/../bad.txt'}]};
 const noEvidence={id:'test-none',category:'city',title:'测试实际输入 无图',images:[]};
 const real=I.choose({primary:[localA,localB,forbidden,noEvidence,localA],fixture:F});
 assert.equal(real.mode,'local');assert.equal(real.rows.length,4);assert.equal(real.rejected,1);assert(!real.rows.some(x=>x.fixture));assert.equal(real.rows[2].images[0].file,null);assert.equal(real.rows[2].docs.length,0);
 const partial=I.choose({extra:[localA],fixture:F});assert.equal(partial.mode,'partial');assert(partial.reason.includes('基础目录未加载'));assert.equal(partial.rows.length,1);assert.equal(I.choose({primary:[{}],extra:[localA],fixture:F}).mode,'partial');
 mark('开发者提供本地输入不混入测试目录，过滤重复和无效路径，扩展单独输入标部分缺基础');
 H=harness();R=B.boot(H.doc,H.win,I,F,M,V,{primary:[localA,localB,forbidden,noEvidence]});A=R.app;E=H.els;
 assert.equal(R.mode,'local');assert.equal(E['stat-count'].textContent,'4');assert.equal(E['stat-images'].textContent,'3');
 assert.equal(E['img-a'].getAttribute('src'),'images/absent-a.png');assert.equal(E['link-a'].attributes.href,'images/absent-a.png');assert(E['meta-a'].textContent.includes('尚未载入'));
 // Invoke missing file event, not claim a real browser checked a file.
 const staleA=E['img-a'].onerror;staleA();
 assert(E['link-a'].hidden&&!E['link-a'].attributes.href&&!E['img-a'].src&&!E['missing-a'].hidden);assert(E['missing-a'].textContent.includes('不存在或无法读取'));
 let failB=E['img-b'].onerror;failB();assert(!E['missing-b'].hidden&&!E['img-b'].src);
 H.event(H.modes[2],'click');assert.equal(A.snapshot().mode,'b');assert(!E['missing-b'].hidden&&!E['img-b'].src);
 mark('实际输入有路径但文件加载失败：清除原图链接/旧src，提示补齐后重开，不反复伪装加载');
 H.event(A.resultNode('test-local-b'),'click');assert.equal(E['img-a'].getAttribute('src'),'images/absent-c.jpg');assert(E['missing-a'].hidden);assert(H.modes[2].disabled);
 staleA();assert.equal(E['img-a'].getAttribute('src'),'images/absent-c.jpg');assert(E['missing-a'].hidden);mark('旧图片错误回调不会污染切换后的新条目');
 E['img-a'].naturalWidth=321;E['img-a'].naturalHeight=123;E['img-a'].onload();assert(E['meta-a'].textContent.includes('321×123'));assert(E['meta-a'].textContent.includes('出处未复核'));mark('模拟本地文件载入仅标记实际载入状态、无来源核验假象');
 H.event(A.resultNode('test-invalid-path'),'click');assert(!E['img-a'].src&&!E['img-b'].src&&!E['missing-a'].hidden&&!E['missing-b'].hidden);assert(E['missing-a'].textContent.includes('不是允许的本地'));assert(E.citation.value.includes('未提供（未核验）'));assert(!E.citation.value.includes('undefined'));
 H.event(A.resultNode('test-none'),'click');assert(!E['missing-a'].hidden&&!E['missing-b'].hidden&&!E['img-a'].src);assert(E.citation.value.includes('未提供图片槽'));mark('实际输入无效/无图/无版权元数据透明降级，无臆造来源或链接');
 assert.equal(I.normalize([{id:'test-sparse',category:'nature',title:'测试稀疏槽',images:Array(2)}]).rows[0].images.length,2);
 mark('稀疏描述数组也规范化为空槽，无崩溃');
 const layout=[[320,568],[390,844],[768,1024],[1366,768]].map(([w,h])=>({...M.layout(w),h}));
 for(const r of layout)assert(r.image>120);
 mark('原数学布局4个尺寸复用，非实际CSS盒测量');
 const result={kind:'Actual source code Node test with entirely synthetic metadata and a deterministic simulated DOM, image load/error and clipboard events. No real asset, image reads, browser, device, or remote request.',checks:tests.length,tests,fixture_count:F.length,real_images:0,network:false,layouts:layout};
 fs.writeFileSync(path.join(__dirname,'test-results.json'),JSON.stringify(result,null,2));console.log('PASS '+tests.length+' tests; zero real assets');
})().catch(e=>{console.error(e);process.exitCode=1});
