import * as T from 'three';
import {createModel,disposeModel,type VModel} from './render/models';
import {animateAir} from './render/airanim';
import {settings} from './settings';
import {TideAirState,gates,opening,type Flyer} from './tideAirState';
import {tideWords} from './tideAirWords';
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,cl='')=>{const n=document.createElement(tag);n.className=cl;return n;};
const sec=(n:number)=>n.toFixed(2)+' s';
const cacheKey=(id:Flyer)=>'steel.tide-run.best.v1.'+id;
export class TideAirRally{
 readonly state=new TideAirState();
 private scene=new T.Scene(); private cam=new T.PerspectiveCamera(52,1,.5,2100);
 private env=new T.Group();private rings:T.Mesh[]=[];private model?:VModel;
 private root=el('section','tide-air'); private card=el('section','ta-card');private strip=el('div','ta-strip');
 private pad=el('div','ta-pad');private note=el('div','ta-note');private pointer=new Map<number,string>();private keys=new Set<string>();
 private signal=new AbortController();private dead=false;private t=0;private lastHUD=-1;private lastMiss=0;private missUntil=0;
 private readonly w=tideWords();private best:Partial<Record<Flyer,number>>={};private selected?:Flyer;
 constructor(private renderer:T.WebGLRenderer,canvas:HTMLCanvasElement,private leave:()=>void){
  try{
   this.scene.background=new T.Color(0x9fc9d0);this.scene.fog=new T.FogExp2(0xbad6d8,.0019);this.scene.add(this.env);
   this.scene.add(new T.HemisphereLight(0xffefcf,0x7796a2,2.3));
   const sun=new T.DirectionalLight(0xffdec0,2.8);sun.position.set(-110,140,70);this.scene.add(sun);
   this.course();this.root.id='tide-air-rally';this.root.setAttribute('aria-label',this.w.title);this.root.tabIndex=-1;
   this.note.setAttribute('role','status');this.root.append(this.card,this.strip,this.note,this.pad);canvas.parentElement!.append(this.root);
   document.body.classList.add('tide-air-open');
   for(const id of ['kestrel','ternjet'] as const){try{const v=Number(localStorage.getItem(cacheKey(id)));if(v>0&&Number.isFinite(v))this.best[id]=v;}catch{}}
   this.selection();this.resize();
   const opts={signal:this.signal.signal};
   window.addEventListener('keydown',this.keydown,opts);window.addEventListener('keyup',e=>{this.keys.delete(e.code);},opts);
   window.addEventListener('blur',this.suspend,opts);document.addEventListener('visibilitychange',()=>{if(document.hidden)this.suspend();},opts);
   window.addEventListener('pointerup',e=>this.pointer.delete(e.pointerId),opts);window.addEventListener('pointercancel',e=>this.pointer.delete(e.pointerId),opts);
  }catch(error){this.dispose();throw error;}
 }
 private mesh(g:T.BufferGeometry,color:number,x:number,y:number,z:number){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.83}));m.position.set(x,y,z);this.env.add(m);return m;
 }
 private course(){
  const sea=this.mesh(new T.PlaneGeometry(3500,3500),0x398489,0,0,-660);sea.rotation.x=-Math.PI/2;
  // Same seeded coastline every race; coastal shelves have multicoloured height/rock bands.
  let seed=1193;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(const side of [-1,1]){
   const nx=5,nz=54,pos:number[]=[],col:number[]=[];const colors=[0xc3b896,0x798878,0x566f66,0x657f73,0x5c7474];
   const points:T.Vector3[][]=[];
   for(let z=0;z<nz;z++){points[z]=[];const at=135+28*Math.sin(z*.27+side)+12*Math.sin(z*.81);
    for(let x=0;x<nx;x++)points[z][x]=new T.Vector3(side*(at+x*39+rand()*9),x===0?-2:x===1?3+rand()*3:x===2?10+rand()*15:30+x*rand()*13,-z*24+100);
   }
   for(let z=0;z<nz-1;z++)for(let x=0;x<nx-1;x++){
    const a=points[z][x],b=points[z+1][x],c=points[z][x+1],d=points[z+1][x+1];
    for(const tri of [[a,c,b],[b,c,d]]){const color=new T.Color(colors[x]).multiplyScalar(.9+.17*rand());for(const p of tri){pos.push(...p.toArray());col.push(color.r,color.g,color.b);}}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
   this.env.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  const gleam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xb8dbd0,transparent:true,opacity:.32}),165);
  const o=new T.Object3D();for(let i=0;i<gleam.count;i++){o.position.set((rand()-.5)*280,.12,-rand()*1070+100);o.rotation.set(-Math.PI/2,0,.10);o.scale.set(2+rand()*15,.18+rand()*1.15,1);o.updateMatrix();gleam.setMatrixAt(i,o.matrix);} this.env.add(gleam);
  for(let i=0;i<gates.length;i++){const g=gates[i],mesh=this.mesh(new T.TorusGeometry(opening,1.1,8,48),0x7eaaa5,g.x,40,-g.z);this.rings.push(mesh);
   for(const side of [-1,1]){
    const xx=g.x+side*opening;this.mesh(new T.CylinderGeometry(.45,1.15,33,7),0xe2c28d,xx,16.4,-g.z);
    this.mesh(new T.CylinderGeometry(2.8,3.6,2,8),0xc15b41,xx,1.3,-g.z);
   }
  }
  // A painted lighthouse and a far breakwater give the finish its own silhouette.
  for(const [x,z] of [[-153,-215],[146,-717]]){this.mesh(new T.CylinderGeometry(4.5,7,27,12),0xeedbaf,x,18,z);this.mesh(new T.CylinderGeometry(5,5.5,7,12),0xb64837,x,24,z);this.mesh(new T.CylinderGeometry(7,7,1,12),0x453e39,x,32,z);this.mesh(new T.CylinderGeometry(3.3,3.8,5,10),0xffdb8f,x,35,z);this.mesh(new T.ConeGeometry(5.4,4,12),0x805142,x,39,z);}
 }
 private button(label:string,fn:()=>void,id=''){const b=el('button');b.type='button';b.textContent=label;if(id)b.id=id;b.onclick=fn;return b;}
 private plane(id:Flyer){
  if(this.model&&this.selected===id)return;const next=createModel(id,settings.skins[id],true,false);
  if(this.model){this.scene.remove(this.model.root);disposeModel(this.model);}this.model=next;this.selected=id;next.anim.gearT=0;this.scene.add(next.root);
 }
 private clearInputs(){this.pointer.clear();this.keys.clear();}
 private selection(){
  this.clearInputs();this.state.phase='select';this.state.x=this.state.z=this.state.bank=this.state.speed=0;
  const w=this.w;this.plane(this.state.craft);this.root.dataset.phase='select';this.strip.replaceChildren();this.pad.replaceChildren();this.note.textContent='';
  const eyebrow=el('small');eyebrow.textContent='SH / COASTAL SERIES     01';const h=el('h2');h.textContent=w.title;const info=el('p');info.textContent=w.info;
  const label=el('h3');label.textContent=w.choice;const opts=el('div','ta-choice');
  for(const id of ['kestrel','ternjet']as const){const b=this.button(w[id],()=>{this.state.pick(id);this.plane(id);this.selection();this.card.querySelector<HTMLButtonElement>('#ta-'+id)?.focus();},'ta-'+id);b.setAttribute('aria-pressed',String(id===this.state.craft));opts.append(b);}
  this.card.replaceChildren(eyebrow,h,info,label,opts,this.button(w.start,()=>this.start(),'ta-start'),this.button(w.back,this.leave,'ta-exit'));
  this.card.querySelector<HTMLButtonElement>('#ta-start')?.focus({preventScroll:true});
 }
 private start(){this.state.retry();this.lastMiss=0;this.missUntil=0;this.runUI();}
 private runUI(){
  const w=this.w;this.clearInputs();this.root.dataset.phase='racing';this.card.replaceChildren();this.pad.replaceChildren();this.strip.replaceChildren();
  for(const [id,txt] of [['gate',w.gate],['time',w.time],['pace',w.pace]]){const box=el('span');box.textContent=txt+' ';const val=el('b');val.id='ta-hud-'+id;box.append(val);this.strip.append(box);}
  this.strip.append(this.button('Ⅱ '+w.pause,()=>this.suspend(),'ta-pause'));
  for(const [code,label] of [['left','◀ '+w.left],['boost','↑ '+w.boost],['right',w.right+' ▶']]){
   const b=this.button(label,()=>{});b.dataset.move=code;
   b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();this.pointer.set(e.pointerId,code);try{b.setPointerCapture(e.pointerId);}catch{}};
   b.onlostpointercapture=e=>this.pointer.delete(e.pointerId);this.pad.append(b);
  }
  this.note.textContent=w.hint;this.lastHUD=-1;this.root.focus({preventScroll:true});
 }
 private suspend=()=>{if(this.state.phase!=='racing')return;this.state.pause();this.clearInputs();this.root.dataset.phase='paused';const h=el('h2');h.textContent=this.w.paused;
  this.card.replaceChildren(h,this.button(this.w.resume,()=>{this.state.resume();this.runUI();},'ta-resume'),this.button(this.w.back,this.leave));this.card.querySelector('button')?.focus({preventScroll:true});};
 private keydown=(e:KeyboardEvent)=>{
  if(e.code==='Escape'){e.preventDefault();if(this.state.phase==='racing')this.suspend();else if(this.state.phase==='paused'){this.state.resume();this.runUI();}else this.leave();return;}
  if(this.state.phase!=='racing'||!['ArrowRight','KeyD','ArrowLeft','KeyA','KeyW','ArrowUp'].includes(e.code))return;e.preventDefault();this.keys.add(e.code);
 };
 private done(){
  this.clearInputs();this.root.dataset.phase='finish';const s=this.state,w=this.w;let best=this.best[s.craft];
  if(!best||s.elapsed<best){best=this.best[s.craft]=s.elapsed;try{localStorage.setItem(cacheKey(s.craft),String(best));}catch{}}
  const h=el('h2');h.textContent=w.done;const score=el('p');score.id='ta-result';score.textContent=w.time+' '+sec(s.elapsed)+' · '+w.record+' '+sec(best);
  const desc=el('small');desc.textContent=w.splits;const grid=el('div','ta-splits');s.splits.forEach((t,i)=>{const b=el('span');b.textContent=(i+1)+' / '+sec(t-(s.splits[i-1]??0));grid.append(b);});
  this.card.replaceChildren(h,score,desc,grid,this.button(w.again,()=>this.start(),'ta-again'),this.button(w.pick,()=>this.selection(),'ta-pick'),this.button(w.back,this.leave));this.card.querySelector('button')?.focus({preventScroll:true});
 }
 resize(){this.cam.aspect=Math.max(.1,innerWidth/Math.max(1,innerHeight));this.cam.updateProjectionMatrix();}
 frame(dt:number){
  if(this.dead||!this.model)return;if(document.hidden){this.suspend();return;}
  const s=this.state,p=this.pointer,k=this.keys,has=(v:string)=>{for(const q of p.values())if(q===v)return true;return false;};
  const steer=Number(k.has('ArrowRight')||k.has('KeyD')||has('right'))-Number(k.has('ArrowLeft')||k.has('KeyA')||has('left'));
  const was=s.phase;s.tick(dt,steer,k.has('KeyW')||k.has('ArrowUp')||has('boost'));if(was==='racing'&&s.phase==='finish')this.done();
  if(s.phase!=='paused')this.t+=Math.min(.1,Math.max(0,dt));
  if(s.misses>this.lastMiss){this.lastMiss=s.misses;this.missUntil=s.elapsed+1.7;}
  if(s.phase==='racing'&&Math.floor(s.elapsed*10)!==this.lastHUD){this.lastHUD=Math.floor(s.elapsed*10);
    const g=gates[s.gate],dir=g.x-s.x;
    this.strip.querySelector('#ta-hud-gate')!.textContent=(s.gate+1)+' / '+gates.length;
    this.strip.querySelector('#ta-hud-time')!.textContent=s.elapsed.toFixed(1)+'s';this.strip.querySelector('#ta-hud-pace')!.textContent=Math.round(s.speed*100)+'%';
    this.note.textContent=s.elapsed<this.missUntil?this.w.retry:(Math.abs(dir)<opening?'◎':dir>0?'→':'←')+'   '+String(s.gate+1).padStart(2,'0');
  }
  for(let i=0;i<this.rings.length;i++){const active=i===s.gate,m=this.rings[i].material as T.MeshStandardMaterial;
   this.rings[i].visible=i>=s.gate;m.color.setHex(active?0xffc663:0x79a5a1);m.emissive.setHex(active?0xcf6725:0x0c2427);m.emissiveIntensity=active?.78:0.15;}
  const art=this.model,select=s.phase==='select';art.root.position.set(s.x,40+.2*Math.sin(this.t*2),-s.z);art.root.rotation.set(0,Math.PI,-s.bank*.38);
  animateAir(art,{cp:0,cr:s.bank,cy:0,thr:select?.18:s.speed,ab:false,gear:false,ground:false,brk:false,speed:60,stall:1,t:this.t,haze:false},Math.min(.05,dt));
  if(select){const a=.6+.14*Math.sin(this.t*.32);this.cam.position.set(Math.sin(a)*26,47,-Math.cos(a)*27);this.cam.lookAt(0,40,0);}
  else{const distance=this.cam.aspect<.8?36:26;this.cam.position.set(s.x*.72,48,-s.z+distance);this.cam.lookAt(s.x*.73,40,-s.z-36);}
  const r=this.renderer;r.setRenderTarget(null);r.setScissorTest(false);r.setViewport(0,0,innerWidth,innerHeight);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15;r.render(this.scene,this.cam);
 }
 dispose(){
  if(this.dead)return;this.dead=true;this.signal.abort();this.clearInputs();this.root.remove();document.body.classList.remove('tide-air-open');
  if(this.model){this.scene.remove(this.model.root);disposeModel(this.model);}
  this.env.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;m.geometry?.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(v=>v?.dispose());if((m as T.InstancedMesh).isInstancedMesh)(m as T.InstancedMesh).dispose();});this.scene.clear();
 }
}
