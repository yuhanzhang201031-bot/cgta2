import {strict as A} from 'node:assert';
import * as T from 'three';
import {showTitleScreen,titleEligible} from '../src/client/titleScreen';
import {HarborTitle} from '../src/client/harborTitle';

class Element {
  isConnected=false;
  hidden=true; disabled=true; currentTime=0; ended=false;
  classList={add:(...x:string[])=>x.forEach(c=>this.attrs.set(c,true)),remove:(...x:string[])=>x.forEach(c=>this.attrs.delete(c))};
  canPlayType(){return 'probably'}
  play(){return Promise.resolve()}
  pause(){}
  innerHTML='';
  className='';
  children: Element[]=[];
  listeners=new Map<string,(event:any)=>void>();
  attrs=new Map();
  named=new Map<string,Element>();
  setAttribute(k:string,v:string){this.attrs.set(k,v)}
  addEventListener(k:string,f:(x:any)=>void){this.listeners.set(k,f)}
  querySelector(k:string){if(!this.named.has(k))this.named.set(k,new Element());return this.named.get(k)!}
  appendChild(e:Element){e.isConnected=true;this.children.push(e)}
  remove(){this.isConnected=false}
  focus(){focus=this}
  getClientRects(){return [{x:0,y:0}]}
}
let focus:Element|null=null;
const app=new Element(), tutorial=new Element();
const loc={hash:'',search:''}, memory=new Map<string,string>();
let reduced=false;
const documentMock={hidden:false,createElement:()=>new Element(), getElementById:()=>app, querySelector:()=>tutorial};
Object.assign(globalThis,{window:{setTimeout:()=>1,clearTimeout:()=>{}},document:documentMock,location:loc,sessionStorage:{getItem:(k:string)=>memory.get(k),setItem:(k:string,v:string)=>memory.set(k,v)},matchMedia:()=>({get matches(){return reduced}})});
for(const h of ['#ground-practice','#flight-practice','#flight-practice/pacific','#rotor-practice','#dock','#dive','#loadout','#hangar','#offline-missions/district','#unrecognized']){
  A.equal(titleEligible(h,''),false);
  loc.hash=h;
  let calls=0;
  showTitleScreen('zh-CN',()=>calls++);
  A.equal(calls,1);
}
loc.hash='';loc.search='?room=ABC12';
let called=0;showTitleScreen('en',()=>called++);A.equal(called,1);
loc.search='?foo=3';
for(const lang of ['zh-CN','en','ja'] as const){
  let started=0;
  for(let i=0;i<2;i++){
    showTitleScreen(lang,()=>started++);
    const stage=app.children.at(-1)!;
    const entry=stage.querySelector('#sh-title-enter'),video=stage.querySelector('video');
    A(stage.innerHTML.includes('sh-mark')&&!stage.innerHTML.includes('sh-title-skip'));
    A(!stage.innerHTML.includes('sh-title-sound')&&!stage.innerHTML.includes('<video muted'));
    A(/id="sh-title-enter" hidden disabled/.test(stage.innerHTML));
    video.listeners.get('playing')!({});
    for(const t of [0,3,5.25,7.49]){
      video.currentTime=t;video.listeners.get('timeupdate')!({});
      A.equal(!!stage.attrs.get('revealed'),t>=5.2);
      stage.listeners.get('keydown')?.({key:'Escape',preventDefault(){}});
      entry.listeners.get('click')!({});
      A.equal(started,i);A(entry.hidden&&entry.disabled);
    }
    video.ended=true;video.listeners.get('ended')!({});
    A(!entry.hidden&&!entry.disabled);A.equal(focus,entry);
    entry.listeners.get('click')!({});entry.listeners.get('click')!({});
    A.equal(started,i+1);A.equal(stage.isConnected,false);A.equal(focus,tutorial);
  }
}
// Reproduce a fresh mobile visit with sound autoplay blocked.
const originalPlay=Element.prototype.play;
let plays=0;
Element.prototype.play=()=>++plays===1?Promise.reject({name:'NotAllowedError'}):Promise.resolve();
showTitleScreen('zh-CN',()=>{throw Error('premature navigation')});
await Promise.resolve();
const gate=app.children.at(-1)!;
const tap=gate.querySelector('#sh-title-play');
A(!tap.hidden && gate.querySelector('#sh-title-enter').hidden);
tap.listeners.get('click')!({});
A.equal(plays,2);
A(tap.hidden && gate.querySelector('#sh-title-enter').hidden);
Element.prototype.play=originalPlay;
const harbor=new HarborTitle();
const group=harbor.scene.children.find(n=>n instanceof T.Group)!;
let scene:T.Scene|null=null;
let lastViewport:number[]=[];
const renderer={setViewport:(...box:number[])=>{lastViewport=box},render:(s:T.Scene)=>{scene=s}} as unknown as T.WebGLRenderer;
let cameraChecks=[];
for(const [w,h] of [[1280,800],[390,844],[844,390]]){
  harbor.render(renderer,0,w,h);harbor.scene.updateMatrixWorld(true);harbor.camera.updateMatrixWorld(true);
  A.equal(scene,harbor.scene);A.deepEqual(lastViewport,[0,0,w,h]);A.equal(harbor.camera.aspect,w/h);
  const box=new T.Box3().setFromObject(group);
  const world=box.getCenter(new T.Vector3());
  const projected=world.project(harbor.camera);
  A(Math.abs(projected.x)<.94&&Math.abs(projected.y)<.94,'vessel center inside frame');
  let valid=0,count=0;
  group.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const check=(matrix:T.Matrix4)=>{
      const point=new T.Vector3().setFromMatrixPosition(matrix).project(harbor.camera);
      if(Math.abs(point.x)<=1&&Math.abs(point.y)<=1)valid++;
      count++;
    };
    if(o instanceof T.InstancedMesh){
      for(let i=0;i<o.count;i++){
        const local=new T.Matrix4();o.getMatrixAt(i,local);
        check(new T.Matrix4().multiplyMatrices(o.matrixWorld,local));
      }
    }else check(o.matrixWorld);
  });
  A(count>=50,'individual details remain in model');
  A(valid/count>=.9,'at least 90% of vessel geometry centers inside frame');
  cameraChecks.push({w,h,vesselCenter:[projected.x,projected.y],visible:valid,count});
}
let batches=0,pieces=0;
harbor.scene.traverse(o=>{
  if(o instanceof T.Mesh){batches++;pieces+=o instanceof T.InstancedMesh?o.count:1;}
});
A(batches<=18&&pieces>=100,'harbor still has detailed geometry without one draw per fitting');
const begin=harbor.camera.position.clone();
harbor.render(renderer,4.8,844,390); const end=harbor.camera.position.clone();
A(begin.distanceTo(end)>2,'camera makes a real one-time entrance');
reduced=true; const still=new HarborTitle();
still.render(renderer,0,390,844);const stillPosition=still.camera.position.clone();
still.render(renderer,5,390,844);A(still.camera.position.equals(stillPosition));
reduced=false;
const old=group.position.y;
harbor.render(renderer,.25,1280,800);A.notEqual(group.position.y,old);
const frozen=group.position.y;reduced=true;
harbor.render(renderer,1,1280,800);A.equal(group.position.y,frozen);
reduced=false;documentMock.hidden=true;
harbor.render(renderer,1,1280,800);A.equal(group.position.y,frozen);
console.log({directPaths:true,noEarlyEntry:true,replayOnReload:true,threeLayouts:cameraChecks,batches,pieces,reducedMotion:true,hiddenTab:true});
