const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=__dirname,base=fs.existsSync(path.join(root,'catalog.js'))?root:(process.env.PA156_DIR||path.join(root,'../PA-1231-searchable-atlas'));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'extension-manifest.json')));
for(const [name,h] of Object.entries(manifest.base_PA156.selected_old_source_texts)){
 const b=fs.readFileSync(path.join(base,name));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),h,name);
}
const O=require(path.join(base,'catalog.js')),X=require('./catalog-extension'),D=O.concat(X);
const original=require(path.join(base,'model.js')),M=require('./model-extension').wrap(original),V=require('./viewer-extension');
(async()=>{
 const tests=[];const mark=t=>tests.push(t);
 assert.equal(O.length,8);assert.equal(X.length,18);assert.equal(D.length,26);
 assert.equal(new Set(D.map(x=>x.id)).size,26);assert.equal(new Set(D.map(x=>x.title)).size,26);
 const hashes=D.flatMap(x=>x.images.map(i=>i.sha256));assert.equal(hashes.length,48);assert.equal(new Set(hashes).size,48);
 assert.equal(X.filter(x=>x.images.length===1).length,4);mark('原8实体数据与5源文本保持SHA；新增18身份无重复，48张原图SHA不同');
 let s=M.initial(D);assert.equal(M.filtered(D,s).length,26);
 for(const [k,n] of [['city',12],['nature',7],['vehicle',7],['all',26]]){
  s=M.reduce(D,s,{type:'category',value:k});assert.equal(M.filtered(D,s).length,n);assert(M.filtered(D,s).some(x=>x.id===s.selected));
 }mark('实际合并后类别12/7/7，全部26；旧分类逻辑不改');
 for(const [terms,id] of [['折光里','foldlight'],['ARcStep','arcstep'],['棱镜塔','prism'],['PA122','verde'],['Tidemark Library','library'],['Evergreen Fir','fir'],['sage cream','sage'],['BALAK','balak'],['红木 自行车','redwood'],['宽冠橡树','oak'],['Sable Switch','sable']]){
  let a=M.reduce(D,M.initial(D),{type:'query',value:terms});assert(M.filtered(D,a).some(x=>x.id===id),terms);
 }mark('旧与新增中英文、编号、大小写、重音别名、多词检索');
 s=M.reduce(D,M.initial(D),{type:'query',value:'no-such-art-161'});assert.equal(s.selected,null);s=M.reduce(D,s,{type:'reset'});assert.equal(s.selected,'sable');mark('空结果重置仍回原PA156首件');
 for(const x of X){let c=M.sourceText(x);assert(c.includes(x.credit)&&c.includes(x.archive_sha256)&&c.includes(x.model_sha256));
  for(const i of x.images)assert(c.includes(i.sha256)&&c.includes(i.member));
  if(x.images.length===1)assert(c.includes('B 原图未收录'));
 }mark('18条复制文字有证据ZIP、实际元件/美术原ZIP与许可；4条明确缺B');
 // Same actual expanded viewer and old model code driven by a deterministic fake DOM.
 let els={},filterNodes=[],modeNodes=[],active=null,handlers={},copied='',clipboardFail=false,scrollCalls=0;
 class El{constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attributes={};this.handlers={};this.style={};this.hidden=false;this.value='';this.textContent='';}
  setAttribute(k,v){this.attributes[k]=String(v)}removeAttribute(k){delete this.attributes[k];if(k==='src')this.src=undefined;}
  append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}addEventListener(k,fn){this.handlers[k]=fn}focus(){active=this}select(){this.didSelect=true}scrollIntoView(){scrollCalls++}}
 const html=fs.readFileSync(path.join(root,'index-expanded.html'),'utf8');
 for(let m of html.matchAll(/<([a-zA-Z0-9]+)[^>]*\bid="([^"]+)"/g)){assert(!els[m[2]],m[2]);els[m[2]]=new El(m[1],m[2]);}
 for(let c of M.categories){let e=new El('button');e.dataset.category=c;filterNodes.push(e)}
 for(let a of M.modes){let e=new El('button');e.dataset.mode=a;modeNodes.push(e)}
 const doc={getElementById:k=>els[k],querySelectorAll(sel){if(sel==='[data-category]')return filterNodes;if(sel==='[data-mode]')return [els.pair,...modeNodes];return []},createElement:tag=>new El(tag),execCommand(){return false}};
 const win={innerWidth:1366,innerHeight:768,navigator:{clipboard:{async writeText(text){if(clipboardFail)throw Error('denied');copied=text}}},addEventListener(k,fn){handlers[k]=fn}};
 const app=V.mount(doc,win,D,M),snap=app.snapshot;
 function fire(el,key,e={}){assert(el&&typeof el.handlers[key]==='function',key);return el.handlers[key](Object.assign({detail:1,preventDefault(){this.prevented=true}},e))}
 assert.equal(els.count.textContent,'26 / 26 件');assert.equal(els['detail-title'].textContent,'铜砂里');assert(!els['frame-a'].hidden&&!els['frame-b'].hidden);assert(els['missing-b'].hidden);mark('真实扩展viewer首次展示原样例，不覆盖原入口');
 fire(filterNodes[1],'click');assert.equal(els.count.textContent,'12 / 26 件');assert.equal(filterNodes[1].attributes['aria-pressed'],'true');
 fire(app.resultNode('foldlight'),'click');assert.equal(els['detail-title'].textContent,'折光里');assert(els['img-b'].src.includes('pa161-foldlight-b'));assert(els['missing-b'].hidden);mark('新楼分类、选择、双图原路径正常');
 fire(modeNodes[2],'click');assert.equal(snap().mode,'b');assert(els['frame-a'].hidden);
 fire(filterNodes[3],'click');assert.equal(els.count.textContent,'7 / 26 件');fire(app.resultNode('redwood'),'click');
 assert.equal(snap().selected,'redwood');assert.equal(snap().mode,'both');assert(!els['frame-a'].hidden);assert(!els['missing-b'].hidden);
 assert(els['link-b'].hidden);assert.equal(els['img-b'].src,undefined);assert.equal(els['label-b'].textContent,'B · 无匹配原图');assert(modeNodes[2].disabled);
 assert(els['img-a'].src.includes('pa161-redwood-a'));assert(!els.citation.value.includes('undefined'));assert(els.citation.value.includes('PA-1231-PA53-03-Redwood-Parked-Bicycle.zip'));mark('缺B示例清除旧B src/href、不伪造图、B按钮禁用、原模型证据可见');
 fire(modeNodes[1],'click');assert.equal(snap().mode,'a');assert(els['frame-b'].hidden);fire(modeNodes[0],'click');assert.equal(snap().mode,'both');assert(!els['frame-b'].hidden);
 fire(modeNodes[2],'click');assert.equal(snap().mode,'both');mark('缺B时A/双图有效，强制触发B也不显示假图');
 await fire(els.copy,'click');assert(copied.includes('PandhuWibowo')&&copied.includes('模型／源艺术原包')&&copied.includes('B 原图未收录'));mark('模拟剪贴板完整复制作者、证据及原件、缺B说明');
 clipboardFail=true;await fire(els.copy,'click');assert.equal(active,els.citation);assert(els.citation.didSelect);assert(els['copy-result'].textContent.includes('Ctrl+C'));mark('剪贴板拒绝时可选中文本');
 fire(app.resultNode('sage'),'click');assert(els['missing-b'].hidden);assert(!els['link-b'].hidden);assert(!modeNodes[2].disabled);assert(els['img-b'].src.includes('pa161-sage-b'));mark('从缺B切真实B，恢复原图链接与对照功能');
 fire(filterNodes[0],'click');els.query.value='oak';fire(els.query,'input');assert.equal(snap().selected,'oak');assert(els['img-a'].src.includes('images/oak-a'));assert(els['img-b'].src.includes('images/oak-b'));mark('旧PA156橡树原数据/双图保持可查');
 els.query.value='xxxxx not found';fire(els.query,'input');assert(els.detail.hidden&&!els.empty.hidden);fire(els.reset,'click');assert.equal(snap().selected,'sable');assert.equal(els.count.textContent,'26 / 26 件');mark('扩展空结果、重置与详情归一');
 handlers.keydown({key:'ArrowDown',target:app.resultNode('sable'),preventDefault(){}});assert.equal(snap().selected,'cascade');assert.equal(active,app.resultNode('cascade'));mark('原结果键盘选择行为保留');
 win.innerWidth=390;handlers.resize();assert.equal(els.atlas.dataset.layout,'compact');assert.equal(modeNodes[0].textContent,'双图');
 fire(app.resultNode('northmere'),'click');assert(scrollCalls>0&&!els['missing-b'].hidden);win.innerWidth=1366;handlers.resize();assert.equal(modeNodes[0].textContent,'并排');assert.equal(snap().selected,'northmere');mark('紧凑/宽屏切换保持缺B选择与原布局断点');
 const sz=[[320,568],[390,844],[568,320],[844,390],[768,1024],[1366,768],[1920,1080]].map(([w,h])=>{let r=M.layout(w);assert(r.detail>0&&r.image>120);return {...r,h};});mark('复用原7尺寸数学布局，不宣称真实CSS/设备');
 const out={kind:'Actual PA156 base model.js + PA161 thin wrapper and viewer patch, executed in Node simulated DOM/clipboard; no real browser/device',tests,layout_samples:sz,counts:{old:8,extension:18,total:26,old_images:16,extension_images:32,total_images:48,unmatched_B:4}};
 fs.writeFileSync(path.join(root,'extension-node-tests.json'),JSON.stringify(out,null,2));console.log('PASS',tests.length,'tests',sz.length,'layout maths');
})().catch(e=>{console.error(e);process.exitCode=1});
