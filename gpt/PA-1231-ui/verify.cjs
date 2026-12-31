const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),Dock=require('./layout');
let seed=7,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const views=[[320,240],[360,640],[390,844],[568,320],[844,390],[932,430],[1366,768],[1920,1080]];
let cases=0,peak=0;const measurements=[];
for(const [w,h] of views){
 for(let i=0;i<200;i++)for(const on of [false,true]){
  let inset=i?{l:Math.floor(rand()*18),r:Math.floor(rand()*18),t:Math.floor(rand()*15),b:Math.floor(rand()*15)}:{l:0,r:0,t:0,b:0},W=w-inset.l-inset.r,H=h-inset.t-inset.b;
  const anchor=Dock.dock(W,H,on,rand()*w*1.6-w*.3,rand()*h*1.6-h*.3),p=Dock.frame(W,H,on,anchor),r=p.w*p.h/(W*H);
  assert.ok(p.x>=0&&p.y>=0&&p.x+p.w<=W&&p.y+p.h<=H);assert.ok(r<=.15,'occupancy');assert.ok(!(p.x<=W*.5&&W*.5<p.x+p.w&&p.y<=H*.5&&H*.5<p.y+p.h),'centre occluded');
  peak=Math.max(peak,r);cases++;
  if(!i&&on)measurements.push({size:w+'×'+h,expanded:[p.w,p.h],pct:+(100*r).toFixed(2)});
 }
}
const source=fs.readFileSync(__dirname+'/viewer.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8');
let handlers={},els={},cache={},window={addEventListener:(k,f)=>handlers['window/'+k]=f};function element(id){return {dataset:{},style:{},attributes:{},hasPointerCapture(k){return this.p===k},setPointerCapture(k){this.p=k},releasePointerCapture(){this.p=null},setAttribute(k,v){this.attributes[k]=v},append(){},addEventListener(k,f){handlers[id+'/'+k]=f}}}
for(const [,id] of html.matchAll(/id="([^"]+)"/g))els[id]=element(id);
Object.assign(els.safe,{clientWidth:844,clientHeight:390});const document={body:element('body'),getElementById:id=>els[id],createElementNS:()=>element('path')},localStorage={getItem:k=>cache[k],setItem:(k,v)=>cache[k]=v},run=()=>vm.runInNewContext(source,{Dock,document,localStorage,window});
function fire(id,k,event={}){handlers[id+'/'+k](Object.assign({preventDefault(){}},event))}const ev=(pointerId,clientX,clientY)=>({button:0,pointerId,clientX,clientY});
run();assert.equal(els.details.hidden,true);fire('fold','click');assert.equal(els.details.hidden,false);assert.equal(els.fold.attributes['aria-expanded'],'true');for(const label of ['1','2','0']){fire('next','click');assert.equal(document.body.dataset.hour,label)}
const before=els.panel.style.transform;fire('grip','pointerdown',ev(3,11,362));fire('grip','pointermove',ev(4,700,40));assert.equal(els.panel.style.transform,before);
fire('grip','pointermove',ev(3,790,82));assert.notEqual(els.panel.style.transform,before);fire('grip','pointercancel',ev(3,790,82));assert.equal(els.panel.style.transform,before);
fire('grip','pointerdown',ev(3,11,362));fire('grip','pointermove',ev(3,790,82));fire('grip','pointerup',ev(3,790,82));const after=els.panel.style.transform;assert.notEqual(after,before);run();assert.equal(els.panel.style.transform,after);assert.equal(els.details.hidden,false);
fire('grip','keydown',{key:'Home'});assert.equal(els.panel.style.transform,before);fire('grip','keydown',{key:'ArrowUp'});assert.notEqual(els.panel.style.transform,before);
fire('grip','pointerdown',ev(8,100,100));fire('grip','pointermove',ev(8,211,128));Object.assign(els.safe,{clientWidth:390,clientHeight:844});fire('window','resize');assert.equal(els.grip.attributes['aria-pressed'],'false');assert.ok(parseFloat(els.panel.style.width)<=390);
fire('fold','click');assert.equal(els.details.hidden,true);
console.log(JSON.stringify({kind:'Node math and event simulation; no browser, no screenshot, no device or game run',layoutCases:cases,peakPct:+(peak*100).toFixed(4),measurements,inputChecks:['fold','three palettes and wrap','ignore second pointer','drag and cancel','drag and commit','save and reload','Home','keyboard move','rotation cancels drag','collapse after rotation']},null,2));
