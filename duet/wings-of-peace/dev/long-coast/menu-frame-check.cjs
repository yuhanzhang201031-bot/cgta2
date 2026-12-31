const assert=require('node:assert/strict');
const fs=require('node:fs');
const {runInNewContext}=require('node:vm');
const {registerHooks}=require('node:module');
const loaded=[];
registerHooks({load(url,ctx,next){
 if(/\/two-islands(?:-500)?\.generated\.ts$/.test(url))loaded.push(url.split('/').at(-1));
 return next(url,ctx);
}});
let mount,focused,focusEvents=[];
const win=new EventTarget();
class El extends EventTarget {
 constructor(type){super();this.type=type;this.isConnected=true;this.style={};this.children=[];this.attrs={};this.dataset={};if(type==='iframe')this.contentWindow={sandboxWindow:true};}
 setAttribute(k,v){this.attrs[k]=v;}
 append(...els){this.children.push(...els);for(const el of els)el.parent=this;}
 appendChild(el){this.append(el);mount=el;}
 remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);}
 showModal(){this.open=true;}
 close(){this.open=false;this.dispatchEvent(new Event('close'));}
 focus(){focused=this;focusEvents.push(this);}
 // Dispatch even if "disabled" to verify the independent batching guard.
 click(){this.dispatchEvent(new Event('click'));}
}
globalThis.window=win;globalThis.document={createElement:t=>new El(t),body:new El('body')};
const {openTwoIslands}=require('../../src/client/missionArtifacts/twoIslands.ts');
const close=(source,msg)=>win.dispatchEvent(Object.assign(new Event('message'),{source,data:msg}));
const words={title:'Two Islands',back:'Back',choose:'Choose',loading:'Loading',failed:'Retry',
 sizes:{'131':{title:'131 km',note:'Original'},'500':{title:'500 km',note:'Open ocean'}}};
async function until(f){for(let i=0;i<120;i++){if(f())return;await new Promise(r=>setTimeout(r,5));}throw Error('Missing expected frame');}
(async()=>{
 const button=new El('button');
 const descendants=(node)=>[node,...node.children.flatMap(descendants)];
 const first=(choice)=>descendants(mount).find(x=>x.dataset.islandSize===choice);
 openTwoIslands(button,words);
 assert(mount.open);assert.equal(focused,first('131'));assert.deepEqual(loaded,[]);
 const near=first('131'),far=first('500');
 assert(near&&!near.disabled&&far&&!far.disabled);
 assert(near.children[0].innerHTML.includes('<svg')&&far.children[0].innerHTML.includes('<svg'));
 assert.notEqual(near.children[0].innerHTML,far.children[0].innerHTML);
 // Use the long option first to prove choosing it does not load the default.
 far.click();near.click();far.click();
 await until(()=>mount.children[0].children[1].type==='iframe');
 let [top,frame]=mount.children[0].children;
 assert.deepEqual(loaded,['two-islands-500.generated.ts']);
 assert.equal(frame.attrs.sandbox,'allow-scripts');assert.equal(frame.attrs['allow-same-origin'],undefined);
 const large=fs.readFileSync(process.argv[3]??'Two-Islands-500-Offline.html','utf8');
 const original=fs.readFileSync(process.argv[2]??'Two-Islands-Offline.html','utf8');
 assert(frame.srcdoc.startsWith(large));assert(!frame.srcdoc.startsWith(original));
 assert(frame.srcdoc.includes('e.stopImmediatePropagation();parent.postMessage'));
 // Escape closes the inner log first; the iframe must not tell host to
 // leave the route while that log is open or while the key is held.
 const embeddedScript=frame.srcdoc.match(/<script>([^<]*parent.postMessage[^<]*)<\/script>$/);
 assert(embeddedScript);
 const inner={open:true},posts=[];let escapeKey;
 runInNewContext(embeddedScript[1],{
  window:{addEventListener(type,fn,capture){assert.equal(type,'keydown');assert.equal(capture,true);escapeKey=fn;}},
  document:{getElementById:()=>inner},
  parent:{postMessage:(msg,to)=>posts.push([msg,to])},
 });
 const press=(repeat=false)=>{
  const e={key:'Escape',repeat,cancelled:false,stopped:false,
   preventDefault(){this.cancelled=true;},stopImmediatePropagation(){this.stopped=true;}};
  escapeKey(e);return e;
 };
 assert(!press().cancelled&&posts.length===0);
 inner.open=false;assert(press(true).cancelled&&posts.length===0);
 assert(press().stopped);assert.deepEqual(posts,[['two-islands:close','*']]);
 frame.dispatchEvent(new Event('load'));assert.equal(focused,frame);
 close({},'two-islands:close');assert(mount.open);
 close(frame.contentWindow,'bad-tag');assert(mount.open);
 close(frame.contentWindow,'two-islands:close');assert(!mount.open&&!frame.isConnected&&focused===button);
 openTwoIslands(button,words);
 assert.equal(focused,first('131'));assert.equal(loaded.length,1);
 first('131').click();
 await until(()=>mount.children[0].children[1].type==='iframe');
 [top,frame]=mount.children[0].children;
 assert(frame.srcdoc.startsWith(original));assert.deepEqual(loaded,['two-islands-500.generated.ts','two-islands.generated.ts']);
 top.children[0].click();
 assert(!mount.open&&focused===button&&focusEvents.filter(x=>x===button).length===2);
 // If the user immediately backs out while a map is unresolved, the
 // cancelled dialog must not mount the frame or steal restored focus.
 openTwoIslands(button,words);const cancelled=mount;
 first('500').click();cancelled.children[0].children[0].children[0].click();
 await new Promise(r=>setTimeout(r,10));
 assert.equal(cancelled.children[0].children.filter(x=>x.type==='iframe').length,0);
 assert(!cancelled.open&&focused===button);
 const raw=fs.readFileSync('src/client/ui.ts','utf8').split('  offlineMissions(){')[1].split('  private saveName')[0];
 const buttons=['b-air-duel','b-tide-air','b-district-mission','b-tower-mission','b-metro-port','b-pacific-landing','b-two-islands','b-rotor-mission','b-desert-roadcut'];
 assert(buttons.every(k=>raw.includes('id="'+k+'"')&&raw.includes("this.on('#"+k+"'")));
 for(const loc of ['zh','en','ja']){
  const words=fs.readFileSync('src/client/lang/'+loc+'.ts','utf8');
  for(const key of ['brief','choose','loading','failed','near','nearNote','far','farNote'])assert(words.includes('"islands.'+key+'":'));
 }
 if(process.argv[4]){
  const file=fs.readFileSync(process.argv[4],'utf8');
  assert(file.includes('b-two-islands')&&file.includes('frame-src about:')&&file.includes("connect-src 'none'"));
  assert.equal((file.match(/<\/script>/g)||[]).length,1);
  assert(!/<script\b[^>]*\bsrc=/i.test(file));
 }
 console.log(JSON.stringify({allMenuButtonsBound:buttons,defaultFocus:'131',loadWhenPickerOpens:0,loadWhenChoose500First:1,loadHistory:loaded,exactScenes:2,frameSandbox:'allow-scripts',escapeWrongSourceIgnored:true,escapeInnerLogFirst:true,backRestoresFocus:true,closedDuringLoadNoFrame:true,locales:['zh','en','ja'],note:'mock DOM and packaged HTML; not a physical phone or browser'},null,2));
})().catch(e=>{console.error(e);process.exit(1);});
