const assert=require('node:assert/strict'),fs=require('node:fs'),D=require('./catalog'),M=require('./model'),V=require('./viewer');
(async()=>{
 let s=M.initial(D),test=[];
 const mark=n=>test.push(n);
 assert.equal(D.length,8);assert.equal(D.reduce((n,x)=>n+x.images.length,0),16);
 assert.equal(M.filtered(D,s).length,8);
 for(const [category,num] of [['city',4],['nature',2],['vehicle',2],['all',8]]){
  s=M.reduce(D,s,{type:'category',value:category});assert.equal(M.filtered(D,s).length,num);assert(M.filtered(D,s).some(x=>x.id===s.selected));
 }
 mark('类别过滤精确 4/2/2 / 全部8；选项随结果归一');
 s=M.reduce(D,M.initial(D),{type:'query',value:'　Ｓａｂｌｅ　ＳＷＩＴＣＨ '});assert.deepEqual(M.filtered(D,s).map(x=>x.id),['sable']);mark('英文名称大小写及全角标准化');
 for(let [q,id] of [['级翠庭','cascade'],['PA136','bus'],['VINISH.dev','oak'],['patrick li','van'],['暮星 酒店','vesper'],['木板','tideline']]){
  s=M.reduce(D,M.initial(D),{type:'query',value:q});assert(M.filtered(D,s).some(x=>x.id===id),q);
 }
 mark('中英文、编号、关键词、作者');
 s=M.reduce(D,M.initial(D),{type:'category',value:'nature'});s=M.reduce(D,s,{type:'query',value:'zz no such asset'});assert.equal(s.selected,null);assert.equal(M.filtered(D,s).length,0);
 s=M.reduce(D,s,{type:'query',value:''});assert.equal(M.filtered(D,s).length,2);assert.equal(s.selected,'northglass');mark('空结果不残留图片，清空词保持类别');
 s=M.reduce(D,s,{type:'mode',value:'b'});assert.equal(s.mode,'b');s=M.reduce(D,s,{type:'select',value:'oak'});assert.equal(s.mode,'both');mark('A/B切换；选择另一资产复归并排');
 for(let x of D){let c=M.sourceText(x);assert(c.includes(x.credit)&&c.includes(x.archive_sha256));for(let i of x.images)assert(c.includes(i.sha256)&&c.includes(i.member)&&c.includes(i.dimensions.join('×')));for(let u of x.urls)assert(c.includes(u));}
 mark('每件复制文字包含作者/源/图SHA、尺寸、原成员及许可URL');
 // Real viewer's event handlers, driven by a small isolated deterministic DOM substitute.
 let els={},filterNodes=[],modeNodes=[],active=null,evs={},winHandlers={},copied='',clipboardFail=false,scrollCalls=0;
 class El{constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attributes={};this.handlers={};this.style={};this.hidden=false;this.value='';this.textContent='';}
 setAttribute(k,v){this.attributes[k]=String(v)}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}
 addEventListener(k,fn){this.handlers[k]=fn}focus(){active=this}select(){this.didSelect=true}scrollIntoView(){scrollCalls++}}
 const html=fs.readFileSync('index.html','utf8');
 for(let m of html.matchAll(/<([a-zA-Z0-9]+)[^>]*\bid="([^"]+)"/g)){assert(!els[m[2]],m[2]);els[m[2]]=new El(m[1],m[2]);}
 for(let c of M.categories){let e=new El('button');e.dataset.category=c;filterNodes.push(e)}
 for(let mode of M.modes){let e=new El('button');e.dataset.mode=mode;modeNodes.push(e)}
 const doc={getElementById:k=>els[k],querySelectorAll(sel){if(sel==='[data-category]')return filterNodes;if(sel==='[data-mode]')return [els.pair,...modeNodes];return []},createElement:tag=>new El(tag),execCommand(){return false}}
 const win={innerWidth:1366,innerHeight:768,navigator:{clipboard:{async writeText(text){if(clipboardFail)throw Error('denied');copied=text}}},addEventListener(k,fn){winHandlers[k]=fn}};
 let app=V.mount(doc,win,D,M),snap=app.snapshot;
 function fire(el,key,e={}){assert(el&&typeof el.handlers[key]==='function',key);return el.handlers[key](Object.assign({detail:1,preventDefault(){this.prevented=true}},e));}
 assert.equal(els.count.textContent,'8 / 8 件');assert.equal(els['detail-title'].textContent,'铜砂里');assert.equal(els['img-a'].src,D[0].images[0].file);assert.equal(els['img-b'].src,D[0].images[1].file);assert.equal(els.results.children.length,8);assert.equal(els.atlas.dataset.layout,'wide');mark('真实viewer首次填充两原图、8个记录和桌面标志');
 fire(filterNodes[2],'click');assert.equal(snap().category,'nature');assert.equal(els.results.children.length,2);assert.equal(els['detail-title'].textContent,'北璃岬海面');assert.equal(filterNodes[2].attributes['aria-pressed'],'true');mark('实际类别点击、ARIA及选中项更新');
 els.query.value='oak';fire(els.query,'input');assert.equal(snap().selected,'oak');assert.equal(els.count.textContent,'1 / 8 件');assert(els.citation.value.includes('vinish.dev'));mark('实际输入更新列表、标题、出处');
 fire(modeNodes[1],'click');assert.equal(snap().mode,'a');assert.equal(els['frame-a'].hidden,false);assert.equal(els['frame-b'].hidden,true);assert.equal(modeNodes[1].attributes['aria-pressed'],'true');
 fire(modeNodes[2],'click');assert.equal(els['frame-a'].hidden,true);assert.equal(els['frame-b'].hidden,false);fire(modeNodes[0],'click');assert(!els['frame-a'].hidden&&!els['frame-b'].hidden);mark('真实viewer A/B/并排显示/ARIA');
 await fire(els.copy,'click');assert(copied.includes('vinish.dev')&&copied.includes(D.find(r=>r.id==='oak').archive_sha256));assert(els['copy-result'].textContent.includes('已复制'));mark('模拟剪贴板可用路径复制完整出处');
 clipboardFail=true;await fire(els.copy,'click');assert.equal(active,els.citation);assert(els.citation.didSelect);assert(els['copy-result'].textContent.includes('Ctrl+C'));mark('模拟剪贴板拒绝/文件协议时选择文本备用');
 els.query.value='notfoundzz';fire(els.query,'input');assert.equal(snap().selected,null);assert.equal(els.detail.hidden,true);assert.equal(els.empty.hidden,false);assert.equal(els.citation.value,'');mark('真实viewer空结果、旧详情隐藏');
 fire(els.reset,'click');assert.equal(snap().category,'all');assert.equal(snap().query,'');assert.equal(els.detail.hidden,false);assert.equal(els.results.children.length,8);assert.equal(active,els.query);mark('空结果重置全部并聚焦搜索');
 let prev=snap().selected;winHandlers.keydown({target:app.resultNode(prev),key:'ArrowDown',preventDefault(){}});assert.equal(snap().selected,'cascade');assert.equal(active,app.resultNode('cascade'));
 winHandlers.keydown({target:app.resultNode('cascade'),key:'ArrowUp',preventDefault(){}});assert.equal(snap().selected,'sable');mark('结果列表方向键选择及实际模拟焦点');
 winHandlers.keydown({target:app.resultNode('sable'),key:'/',preventDefault(){}});assert.equal(active,els.query);
 els.query.value='bus';fire(els.query,'input');assert.equal(snap().selected,'bus');
 winHandlers.keydown({target:els.query,key:'ArrowLeft',preventDefault(){throw Error('输入不应抢方向键')}});assert.equal(snap().selected,'bus');
 winHandlers.keydown({target:els.query,key:'Escape',preventDefault(){}});assert.equal(snap().query,'');assert.equal(snap().selected,'bus');mark('搜索快捷键/输入方向键保留/Escape清词');
 win.innerWidth=390;win.innerHeight=844;winHandlers.resize();assert.equal(els.atlas.dataset.layout,'compact');assert.equal(modeNodes[0].textContent,'双图');assert.equal(snap().selected,'bus');
 fire(app.resultNode('tideline'),'click');assert.equal(snap().selected,'tideline');assert(scrollCalls>0);
 fire(modeNodes[2],'click');win.innerWidth=844;win.innerHeight=390;winHandlers.resize();assert.equal(snap().mode,'b');assert.equal(snap().selected,'tideline');mark('移动标志、选中后滚到详情、旋转保持状态（模拟）');
 win.innerWidth=1920;winHandlers.resize();assert.equal(els.atlas.dataset.layout,'wide');assert.equal(modeNodes[0].textContent,'并排');assert.equal(snap().selected,'tideline');mark('恢复宽屏保持选择');
 const sizes=[[320,568],[360,640],[390,844],[568,320],[844,390],[932,430],[768,1024],[1024,768],[1366,768],[1920,1080]];
 const layouts=sizes.map(([w,h])=>{let r=M.layout(w);assert(r.content>0&&r.rail<=r.content&&r.detail>0&&r.image>120);
   assert.equal(r.pair,w<570?1:2);assert.equal(r.compact,w<900);assert(r.image<=r.detail);return {...r,h,limitation:'CSS约定的数学宽度，不是实测浏览器盒模型'};});
 mark('10种手机/横屏/桌面数学宽度可行，窄于570单列原图，无实际浏览器CSS像素认证');
 const res={kind:'Actual model.js and viewer.js Node execution with simulated DOM/clipboard/events and mathematical CSS breakpoints. No browser, device, real 3D.',tests:test,layout_cases:layouts};
 fs.writeFileSync('node-verification.json',JSON.stringify(res,null,2));console.log(test.length+' checks passed, '+layouts.length+' size cases');
})().catch(e=>{console.error(e);process.exitCode=1});
