const assert=require('node:assert/strict'),fs=require('node:fs');
const L=require('./layout.js'),S=require('./state.js'),V=require('./viewer.js');
const sizes=[[320,568],[360,640],[390,844],[430,932],[768,1024],[568,320],[844,390],[1024,768],[1366,768],[1920,1080],[756,362],[390,766]];
let cases=[];
function overlap(a,b){return Math.min(a[2],b[2])-Math.max(a[0],b[0])>1e-5&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>1e-5;}
for(let [w,h] of sizes)for(let scene of ['coast','city'])for(let info of [false,true]){
 let m=L.layout(w,h,{scene,info}).meta,a=Object.entries(m.labels),b=Object.entries(m.buttons).map(([id,[x,y,w,h]])=>[id,[x,y,x+w,y+h]]);
 assert.equal(m.w,w);assert.equal(m.h,h);
 a.forEach(([k,box],i)=>{assert(box[0]>=0&&box[1]>=0&&box[2]<=w&&box[3]<=h,[w,h,k,box]);assert(!overlap(box,m.center),[w,h,k,'center'] ); for(let [k2,box2] of a.slice(i+1))assert(!overlap(box,box2),[w,h,k,k2]);});
 b.forEach(([k,box],i)=>{assert(box[0]>=0&&box[1]>=0&&box[2]<=w&&box[3]<=h);assert(box[2]-box[0]>=44&&box[3]-box[1]>=44,[w,h,k,'target']);for(let [k2,box2] of b.slice(i+1))assert(!overlap(box,box2),[w,h,k,k2]);assert(!overlap(box,m.center),[w,h,k,'center hit area']);});
 for(let k of ['nav-0-cn','nav-1-cn','info-cn','header-cn'])assert(m.sizes[k]>=14);
 for(let k of ['nav-0-en','nav-1-en','header-en','info-en'])assert(m.sizes[k]>=12-.01);
 cases.push({size:[w,h],scene,info,min_CN_px:Math.min(...Object.entries(m.sizes).filter(([k])=>k.includes('-cn')).map(x=>x[1])),min_latin_px:Math.min(...Object.entries(m.sizes).filter(([k])=>k.includes('-en')).map(x=>x[1])),smallest_button_width:Math.min(...b.map(x=>x[1][2]-x[1][0])),smallest_button_height:Math.min(...b.map(x=>x[1][3]-x[1][1])),center_text_or_button_overlap:false});
}
// Real original viewer.js event handlers driven by fake DOM. No actual browser or mobile screenshot.
let events={},els={};let dims={width:390,height:844},frame=0;
for(let id of ['art','stage','announce','coast','city','info']){
 els[id]={innerHTML:'',style:{},attributes:{},classes:[],classList:{add(k){els[id].classes.push(k);}},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,v){events[id+'/'+k]=v},getBoundingClientRect(){return dims}};
}
const doc={getElementById:id=>els[id]},win={addEventListener:(k,f)=>events['window/'+k]=f,cancelAnimationFrame(id){},requestAnimationFrame(f){frame++;f();return frame}};
const v=V.mount(doc,win,L,S);
assert.equal(v.snapshot().scene,'coast');assert.equal(els.coast.attributes['aria-pressed'],'true');assert(els.stage.classes.includes('ready'));
events['city/click']();assert.equal(v.snapshot().scene,'city');assert.equal(els.city.attributes['aria-pressed'],'true');assert.equal(els.coast.attributes['aria-pressed'],'false');assert(els.announce.textContent.includes('雨夜街景'));assert(els.art.innerHTML.includes('RAINLINE ROW'));
events['info/click']();assert.equal(v.snapshot().info,true);assert.equal(els.info.attributes['aria-expanded'],'true');assert(els.announce.textContent.includes('静态美术'));assert(els.art.innerHTML.includes('note-cn'));
let p=false;events['window/keydown']({key:'ArrowLeft',preventDefault(){p=true;}});assert(p);assert.equal(v.snapshot().scene,'coast');assert.equal(v.snapshot().info,true);
events['window/keydown']({key:'Escape',preventDefault(){}});assert.equal(v.snapshot().info,false);assert.equal(els.info.attributes['aria-expanded'],'false');
let before=els.coast.style.left;dims={width:844,height:390};events['window/resize']();assert(frame>0);assert.notEqual(els.coast.style.left,before);assert.equal(v.snapshot().scene,'coast');
events['info/click']();events['info/click']();assert.equal(v.snapshot().info,false);assert(els.art.innerHTML.includes('viewBox="0 0 844 390"'));
const result={kind:'Node mathematical layout and fake-DOM events; no real browser or device',cases:cases.length,sizes,assumed_safe_area_examples:[[756,362],[390,766]],cases_detail:cases,events:['initial ready/aria','scene button updates artwork and live text','note toggles aria and art','arrow toggles scene','Escape dismisses note','resize reapplies shared layout preserving state','two clicks open/close note']};
fs.writeFileSync('node-verification.json',JSON.stringify(result,null,2));console.log('PASS',cases.length,result.events.length);
