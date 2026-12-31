/** Gallery event handlers and the actual Canvas 2D renderer; no browser, physics, networking,
 * combat or app startup. The DOM shim provides event and sizing fixtures, not CSS/device tests. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {setLang,t} from '../src/client/i18n';
import {heritageIds,heritage} from '../src/client/heritageCatalog';
import {airStudyActive,openAirGroundStudy} from '../src/client/render/airGroundStudy';
import {airStudyModel,studioProjection,studioPose} from '../src/client/render/airStudyMesh';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const nop=()=>{};
class Element extends EventTarget {
  innerHTML='';
  textContent='';
  style: Record<string,string>={};
  dataset: Record<string,string>={};
  attr: Record<string,string>={};
  classList={add:nop,remove:nop};
  value='';
  hidden=false;
  disabled=false;
  removed=false;
  isConnected=true;
  clientWidth=500;
  clientHeight=410;
  onclick?: (ev: {target: Element})=>void;
  onchange?: ()=>void;
  click(){this.onclick?.({target:this});}
  focus=noopFocus;
  setAttribute(k:string,v:string){this.attr[k]=v;}
  removeAttribute(k:string){delete this.attr[k];}
  toggleAttribute(k:string,on:boolean){if(on)this.attr[k]='';else this.removeAttribute(k);}
  remove(){this.removed=true;}
}
function noopFocus(){}
class Select extends Element {
  readValues(){
    return [...this.innerHTML.matchAll(/<option value="([^"]+)">([^<]*)/g)].map(m=>[m[1],m[2]]);
  }
  pick(value:string){this.value=value;this.onchange?.();}
}
let screenSize=[520,405];
let active!: Dialog;
function realCanvas(w:number,h:number){
  const c=createCanvas(w,h);
  return Object.assign(c,{
    style:{},dataset:{},attr:{},focus:nop,addEventListener:nop,
    setAttribute(k:string,value:string){c.attr[k]=value;},
    clientWidth:screenSize[0],clientHeight:screenSize[1],
  });
}
class Dialog extends Element {
  id='';
  lang='';
  open=false;
  cells = new Map<string,any>();
  can=realCanvas(1,1);
  showModal(){this.open=true;}
  close(){this.open=false;}
  querySelector(id:string) {
    if(id==='canvas')return this.can;
    if(!this.cells.has(id)){
      if(id.startsWith('#ag-'))assert.ok(this.innerHTML.includes('id="'+id.slice(1)+'"'),id);
      const item=id==='#ag-model'||id==='#ag-colour'||id==='#ag-control'||id==='#ag-wing'?new Select():new Element();
      if(id==='#ag-wing')item.innerHTML=this.innerHTML.match(/<select id="ag-wing"[^>]*>(.*?)<\/select>/s)![1];
      if(id==='.ag-screen'){item.clientWidth=screenSize[0];item.clientHeight=screenSize[1];}
      this.cells.set(id,item);
    }
    return this.cells.get(id);
  }
  querySelectorAll(query:string) {
    assert.equal(query,'[data-focus]');
    const cameras=this.querySelector('.ag-cameras') as Element;
    return [...cameras.innerHTML.matchAll(/data-focus="([^"]+)"/g)].map(m=>Object.assign(new Element(),{dataset:{focus:m[1]}}));
  }
  button(k: string) {return this.querySelector('#ag-'+k) as Element;}
  select(k: string) {return this.querySelector('#ag-'+k) as Select;}
  camera(key:string){
    const el=this.querySelector('.ag-cameras') as Element;
    assert.ok(el.innerHTML.includes('data-focus="'+key+'"'));
    el.onclick?.({target:Object.assign(new Element(),{dataset:{focus:key}})});
  }
}
const pending=new Map<number,()=>void>();
let frameSeq=0,lastDownload='';
const win=new EventTarget();
Object.assign(globalThis,{
  HTMLSelectElement:Select,
  window:win,
  document:{
    activeElement:null,
    documentElement:new Element(),
    body:Object.assign(new Element(),{append(n:Dialog){active=n;}}),
    createElement(tag:string){
      if(tag==='dialog')return new Dialog();
      if(tag==='canvas')return realCanvas(1,1);
      if(tag==='a')return Object.assign(new Element(),{download:'',click(){lastDownload=this.download;}});
      return new Element();
    },
  },
  ResizeObserver:class {observe(){} disconnect(){}},
  requestAnimationFrame(fn:()=>void){pending.set(++frameSeq,fn);return frameSeq;},
  cancelAnimationFrame(n:number){pending.delete(n);},
});
function paint(){
  for(let cycles=0;pending.size;cycles++){
    assert.ok(cycles<10);
    for(const [id,fn] of [...pending])if(pending.delete(id))fn();
  }
}
function parts(canvas:ReturnType<typeof realCanvas>) {
  const {width:w,height:h}=canvas, rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const total=[0,0];
  // The nose is up. Restrict the measurement to the main-wing strip,
  // excluding centreline, tail and other retained artwork.
  for(let y=Math.floor(h*.44);y<Math.ceil(h*.68);y++)for(let x=0;x<w;x++){
    if(Math.abs(x-w*.5)<Math.min(w*.23,.20*h)||!rgba[(y*w+x)*4+3])continue;
    total[x<w*.5?0:1]++;
  }
  return total;
}
const locales={
  en:{title:'Wing appearance demo', options:['Intact','Left wing removed','Right wing removed','Both wings removed']},
  'zh-CN':{title:'机翼外观演示', options:['完整','左翼脱落','右翼脱落','双翼脱落']},
  ja:{title:'主翼の外観デモ', options:['両翼あり','左翼なし','右翼なし','両翼なし']},
};
let turns=0, switches=0;
const report: {lang:string;size:number[];baseline:number[];reset:true}[]=[];
const proof=createCanvas(1740,1150),p=proof.getContext('2d');
p.fillStyle='#0e1b27';p.fillRect(0,0,proof.width,proof.height);
p.font='bold 36px sans-serif';p.fillStyle='#e1f3fa';p.fillText('Kestrel T-1 · Wing preview checkpoint',27,51);
p.font='16px sans-serif';p.fillStyle='#97beca';p.fillText('Actual in-viewer model renders from the preview control handlers, not a browser screenshot.',29,82);
for(const [i,lang] of (['en','zh-CN','ja'] as const).entries()){
  setLang(lang,false);
  screenSize=[[660,376],[313,390],[740,200]][i];
  openAirGroundStudy({id:'kestrel'});
  paint();
  assert.ok(airStudyActive()&&active.open);
  assert.equal(active.lang,lang);
  const box=active.querySelector('.ag-wing-picker') as Element, menu=active.select('wing');
  assert.equal(box.hidden,false);
  assert.ok(active.innerHTML.includes('for="ag-wing">'+locales[lang].title+'<'));
  assert.deepEqual(menu.readValues(),['none','left','right','both'].map((v,j)=>[v,locales[lang].options[j]]));
  assert.equal(active.can.style.opacity,'1');
  active.camera('top');paint();
  const intact:Buffer=active.can.toBuffer('image/png');
  const baseline=parts(active.can);
  assert.ok(baseline.every(n=>n>80),String(baseline));
  const pixelStates=new Set<string>();
  for(const [j,option] of ['none','left','right','both'].entries()){
    menu.pick(option);paint();
    assert.equal(active.can.style.opacity,'1');
    assert.ok(active.can.attr['aria-label'].includes(locales[lang].options[j]));
    const [left,right]=parts(active.can);
    assert.deepEqual([left,right],[option==='left'||option==='both'?0:baseline[0],option==='right'||option==='both'?0:baseline[1]]);
    pixelStates.add(active.can.toBuffer('image/png').toString('base64'));
    if(process.argv[2]){
      const x=27+j*428,y=108+343*i;
      p.fillStyle='#1b3242';p.fillRect(x,y,406,323);
      const k=Math.min(386/active.can.width,279/active.can.height);
      p.drawImage(active.can,x+203-active.can.width*k*.5,y+168-active.can.height*k*.5,active.can.width*k,active.can.height*k);
      p.fillStyle='#a9d3de';p.font='bold 17px sans-serif';
      p.fillText(['INTACT','LEFT REMOVED','RIGHT REMOVED','BOTH REMOVED'][j]+'     '+lang.toUpperCase(),x+15,y+27);
    }
    turns++;
  }
  assert.equal(pixelStates.size,4);
  menu.pick('left');menu.pick('both');menu.pick('right');paint();
  assert.deepEqual(parts(active.can),[baseline[0],0],'last rapid change wins');
  menu.pick('invalid');paint();
  assert.equal(menu.value,'none');assert.deepEqual(active.can.toBuffer('image/png'),intact,'no unknown state leak');
  menu.pick('both');paint();
  active.button('reset').click();paint();
  assert.equal(menu.value,'none');
  active.camera('top');paint();
  assert.deepEqual(active.can.toBuffer('image/png'),intact,'reset brings wings fully back');
  active.select('colour').pick('digital');menu.pick('left');paint();
  assert.deepEqual(parts(active.can),[0,baseline[1]],'paint swaps do not lose fixture or framing');
  active.button('save').click();assert.equal(lastDownload,'Steel-Horizon-kestrel-digital-preview-left.png');
  active.select('model').pick('t4');paint();
  assert.equal(box.hidden,true);
  assert.ok(active.select('control').readValues().some(([v])=>v==='droop'));
  active.select('control').pick('droop');paint();
  assert.equal(active.can.style.opacity,'1');
  active.button('land').click();paint();
  assert.equal(box.hidden,true);assert.equal(active.select('control').hidden,true);
  active.button('air').click();paint();
  assert.equal(box.hidden,true);assert.equal(active.select('control').hidden,false);
  active.select('model').pick('kestrel');paint();
  assert.equal(menu.value,'none');assert.equal(box.hidden,false);assert.equal(active.can.style.opacity,'1');
  for(const id of heritageIds){
    const jet=heritage[id],picker=active.select('model');
    const locale=lang==='zh-CN'?'zh':lang;
    assert.equal(picker.readValues().filter(([v])=>v===id).length,1);
    assert.ok(picker.innerHTML.includes('<optgroup label="'+t('fp.filter.'+jet.chapter)+'">'));
    picker.pick(id);paint();
    assert.equal(active.querySelector('h2').textContent,jet[locale]);
    assert.equal(active.querySelector('a').href,jet.source);
    assert.equal(active.querySelector('.ag-note').textContent,jet.note[locale==='zh'?0:locale==='en'?1:2]);
    assert.ok(box.hidden);
    for(const camera of ['cheek','gallery','detail']){
      active.camera(camera);paint();assert.equal(active.can.style.opacity,'1');
      const im=active.can.getContext('2d').getImageData(0,0,active.can.width,active.can.height);
      let painted=0;for(let i=3;i<im.data.length;i+=4)if(im.data[i]>8)painted++;
      assert.ok(painted>200,id+' '+camera+' must render');
    }
  }
  active.button('back').click();paint();
  assert.ok(active.removed&&!active.open&&!airStudyActive());
  report.push({lang,size:screenSize,baseline,reset:true});
  switches+=4;
}
// Check other gallery models ignore the fixture cue. T-4 remains ordinary art.
const W=430,H=340;
for(const id of ['t4','f22','m1a2']){
  const a=airStudyModel(id), b=airStudyModel(id,'factory','neutral','both');
  const cam={...studioPose('gallery',a.air),zoom:1,dx:0,dy:0,focus:'gallery'} as const;
  const l=realCanvas(W,H),r=realCanvas(W,H);
  a.model.draw(l,studioProjection(a,cam,W,H));b.model.draw(r,studioProjection(b,cam,W,H));
  assert.deepEqual(l.toBuffer('image/png'),r.toBuffer('image/png'));
}
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/jpeg',90));
console.log(JSON.stringify({report,turns,otherModeComparisons:3,viewSwitches:switches,renderer:'real CPU Canvas 2D',layout:'not browser tested'}));
