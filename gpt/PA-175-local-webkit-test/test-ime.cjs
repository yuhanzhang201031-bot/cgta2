/* Source-level regression for Chinese IME only. Simulated DOM/events; no real browser or native IME. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const original=path.resolve(process.argv[2]||path.join(__dirname,'../PA-1231-public-atlas-fixture'));
const s=path.join(original,'viewer-fixture.js'),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const OLD='400c0e6973abe8ce99677e95d79998237aaabab7bbb7f33ab52ac1941cfce295';
assert.equal(hash(s),OLD,'This test is bound to unmodified PA166');
const Old=require(s),New=require('./viewer-fixture'),I=require(path.join(original,'catalogue-input')),F=require(path.join(original,'fixture')),M=require(path.join(original,'model-fixture')).wrap(require(path.join(original,'model')));
const html=fs.readFileSync(path.join(original,'index.html'),'utf8');
const data=I.choose({fixture:F}).rows;
function harness(V){
 let els={},filters=[],modes=[],handlers={},active=null,paintRail=0;
 class El{
  constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attributes={};this.handlers={};this.hidden=false;this.value='';this.textContent='';}
  setAttribute(k,v){this.attributes[k]=String(v)}getAttribute(k){return this.attributes[k]||null}removeAttribute(k){delete this.attributes[k]}
  append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x;if(this.id==='results')paintRail++}
  addEventListener(k,f){this.handlers[k]=f}focus(){active=this}select(){}scrollIntoView(){}
 }
 for(const m of html.matchAll(/<([a-zA-Z0-9]+)[^>]*\bid="([^"]+)"/g))els[m[2]]=new El(m[1],m[2]);
 for(const v of M.categories){let e=new El('button');e.dataset.category=v;filters.push(e)}
 for(const v of M.modes){let e=new El('button');e.dataset.mode=v;modes.push(e)}
 const doc={getElementById:k=>els[k],querySelectorAll(k){return k==='[data-category]'?filters:k==='[data-mode]'?[els.pair,...modes]:[]},createElement:tag=>new El(tag)};
 const win={innerWidth:390,innerHeight:844,navigator:{},addEventListener(k,f){handlers[k]=f}};
 const app=V.mount(doc,win,data,M,I);
 function event(el,k,options={}){const e=Object.assign({target:el,detail:1,prevented:false,preventDefault(){this.prevented=true}},options);if(el.handlers[k])el.handlers[k](e);return e}
 function key(k,opt={}){const e=Object.assign({key:k,target:els.query,prevented:false,preventDefault(){this.prevented=true}},opt);handlers.keydown(e);return e.prevented}
 function input(value,attrs={}){els.query.value=value;event(els.query,'input',attrs)}
 function begin(){event(els.query,'compositionstart')}
 function finish(value){els.query.value=value;event(els.query,'compositionend')}
 function report(){return {state:app.snapshot(),text:els.query.value,results:els.count.textContent,paintRail,selected:els['detail-title'].textContent,active:active?.id||null}}
 return {app,els,begin,finish,input,key,report};
}
function cancellation(V){
 const h=harness(V);
 h.input('青灰');const start=h.report();
 h.begin();h.input('青灰q',{isComposing:true});const provisional=h.report();
 const escapePrevented=h.key('Escape',{isComposing:true});const escape=h.report();
 // Native IME cancellation event sequence is simulated, restoring the previously committed text.
 h.finish('青灰');h.input('青灰');const finish=h.report();
 return {start,provisional,escapePrevented,escape,finish};
}
function commit(V){
 const h=harness(V);const start=h.report();
 h.begin();h.input('q',{isComposing:true});
 const first=h.report();
 h.input('qing'); // some input events do not expose isComposing; compositionstart is sufficient
 const second=h.report();
 h.finish('青灰');const ended=h.report();
 h.input('青灰',{isComposing:false});const final=h.report();
 return {start,first,second,ended,final};
}
function browserVariant(V){
 const h=harness(V);h.input('青灰');
 const baseline=h.report(),legacy=h.key('Escape',{keyCode:229});
 const afterLegacy=h.report();h.input('青灰');
 // Some engines set isComposing directly on the event before compositionstart is observed.
 const explicit=h.key('Escape',{isComposing:true});
 const afterExplicit=h.report();h.input('青灰');
 const regular=h.key('Escape');const afterRegular=h.report();
 return {baseline,legacy,afterLegacy,explicit,afterExplicit,regular,afterRegular};
}
const before={cancellation:cancellation(Old),commit:commit(Old),browserVariant:browserVariant(Old)};
const after={cancellation:cancellation(New),commit:commit(New),browserVariant:browserVariant(New)};
const a=after.cancellation,b=after.commit,c=after.browserVariant;
assert.equal(before.cancellation.provisional.state.query,'青灰q');
assert.equal(before.cancellation.provisional.results,'0 / 5 件');
assert.equal(before.cancellation.escapePrevented,true);
assert.equal(before.cancellation.escape.state.query,'');
assert(before.commit.first.paintRail>before.commit.start.paintRail);
assert(before.browserVariant.legacy&&before.browserVariant.explicit);
// These are not the former baseline 18 tests: the event ordering is specific to IME pre-edit/cancel/commit.
assert.equal(a.provisional.state.query,'青灰');assert.equal(a.provisional.text,'青灰q');assert.equal(a.provisional.results,'1 / 5 件');
assert.equal(a.provisional.paintRail,a.start.paintRail);assert.equal(a.escapePrevented,false);
assert.equal(a.escape.state.query,'青灰');assert.equal(a.finish.paintRail,a.start.paintRail);
assert.equal(b.first.paintRail,b.start.paintRail);assert.equal(b.second.paintRail,b.start.paintRail);assert.equal(b.first.state.query,'');assert.equal(b.second.state.query,'');
assert.equal(b.ended.state.query,'青灰');assert.equal(b.ended.state.selected,'fixture-city-single');assert.equal(b.ended.paintRail,b.start.paintRail+1);
assert.equal(b.final.paintRail,b.ended.paintRail);assert.equal(b.final.results,'1 / 5 件');
assert.equal(c.legacy,false);assert.equal(c.afterLegacy.state.query,'青灰');assert.equal(c.explicit,false);assert.equal(c.afterExplicit.state.query,'青灰');
assert.equal(c.regular,true);assert.equal(c.afterRegular.state.query,'');assert.equal(c.afterRegular.results,'5 / 5 件');
const results={scope:'Executed original and patched actual viewer function using deterministic synthetic DOM/Chinese composition event sequences; not native IME, actual browser, device or layout.',oldSHA:hash(s),newSHA:hash(path.join(__dirname,'viewer-fixture.js')),before,after,assertions:'Original failure reproduced; the three targeted scenarios passed after the patch. No real asset or browser.'};
fs.writeFileSync(path.join(__dirname,'ime-regression.json'),JSON.stringify(results,null,2)+'\n');
console.log('Old Chinese composing text was submitted and Escape was intercepted. New: cancellation leaves the prior query, commit updates exactly once, legacy/current IME key events do not clear, normal Escape does.');
