// Compare geometry from the actual selectable single-player Heron on the same framing.
// DOM fixture suppresses only WebGL drawing / world decor; pixels are software rendered.
import A from 'node:assert/strict';
import {createRequire,registerHooks} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
registerHooks({load(url,ctx,next){if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return{format:'module',source:'export default {};',shortCircuit:true};return next(url,ctx);}});
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const noop=()=>{};
class El extends EventTarget{
 id='';className='';value='';textContent='';hidden=false;innerHTML='';onchange?:()=>void;onclick?:()=>void;parentElement?:El;
 kids:El[]=[];named=new Map<string,El>();attr=new Map<string,string>();style={};classList={add:noop,remove:noop,toggle:noop};
 constructor(public tag='div'){super();} append(...xs:El[]){this.kids.push(...xs);for(const x of xs)x.parentElement=this;}appendChild(x:El){this.append(x);return x;}blur(){}focus(){}remove(){const p=this.parentElement;if(p)p.kids=p.kids.filter(k=>k!==this);}
 setAttribute(k:string,v:string){this.attr.set(k,v);}querySelector(s:string){return this.kids.find(k=>k.tag===s)??this.named.get(s)??null;}querySelectorAll(s:string){return this.named.has(s)?[this.named.get(s)!]:[];}*walk():IterableIterator<El>{yield this;for(const k of this.kids)yield* k.walk();}
}
const body=new El();const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body,createElement:(t:string)=>t==='canvas'?createCanvas(1,1):new El(t)});
Object.assign(globalThis,{document:doc,window:new EventTarget(),innerWidth:390,innerHeight:844,requestAnimationFrame:(f:()=>void)=>setTimeout(f,0),localStorage:{getItem:()=>null,setItem:noop}});
const {UI}=await import('../src/client/ui'),{FlightPractice}=await import('../src/client/flightPractice'),{createModel}=await import('../src/client/render/models'),{t,setLang}=await import('../src/client/i18n'),{airStudyModel}=await import('../src/client/render/airStudyMesh'),T=await import('three');
const menu=new El(),launch=new El('button'),name=new El('input');menu.named.set('#name',name);name.value='Observer';menu.named.set('#b-flight-practice',launch);
const stage=new El(),canvas=new El('canvas');stage.append(canvas);const input={setFlightPractice:noop,setKind:noop,setEnabled:noop,releaseAll:noop};
const p=FlightPractice.prototype as any;p.resize=noop;p.frame=noop;p.build=function(_world:any,def:any){this.plane=createModel(def.id,'factory',true,false);this.scene.add(this.plane.root);};let fp:any;
setLang('zh-CN',false);new UI(menu as any,{startFlightPractice:()=>{fp=new FlightPractice({extensions:{has:()=>false}} as any,input as any,canvas as any,noop,'isles');}} as any,{resetView:noop} as any).mainMenu();
launch.dispatchEvent(new Event('click'));A(fp);const select=[...fp.root.walk()].find((e:El)=>e.tag==='select'&&e.attr.get('aria-label')===t('fp.aircraft'));A(select);
A([...select.walk()].some((e:El)=>e.tag==='option'&&e.value==='heron'));select.value='heron';select.onchange();
for(let i=0;i<40&&fp.clock.plane.id!=='heron';i++)await new Promise(r=>setTimeout(r,3));
A.equal(fp.clock.plane.id,'heron');A(fp.scene.children.includes(fp.plane.root));A.equal(fp.clock.stage,'parked');A(fp.plane.gear&&fp.plane.cockpit);
const phase=process.argv[2],dir=process.env.HERON_OBS_DIR??'.';A(phase==='before'||phase==='after');
function stats(root:any){const out:any={};for(const name of ['lod','lodfar']){const q=root.children.find((n:any)=>n.userData.role===name);A(q);const was=q.visible;q.visible=true;let meshes=0,tris=0;q.traverseVisible((n:any)=>{if(n instanceof T.Mesh){meshes++;tris+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3;}});q.visible=was;out[name]={meshes,tris};}return out;}
const result:any={route:'menu / isles / heron / parked',heron:stats(fp.plane.root),neighbor:stats(createModel('horizon','factory',true,false).root)};const view=airStudyModel('heron','factory','neutral');
for(const [name,w,h,az,elev] of [['quarter',784,460,.65,.22],['side',740,420,.05,.07],['phone',390,260,.65,.22]] as const){
 const L=view.length,z=L*.33,y=1.05,sc=Math.min(w/12,h/6),cx=.5+sc*Math.cos(az)*z/w,cy=.5-sc*(Math.sin(elev)*Math.sin(az)*z-Math.cos(elev)*y)/h;
 const c=createCanvas(w,h);view.model.draw(c,{az,elev,frame:[cx-sc*L/(2*w),cx+sc*L/(2*w),cy]});writeFileSync(dir+'/'+name+'-'+phase+'.png',c.toBuffer('image/png'));
 if(phase==='after'){const old=createCanvas(w,h),ctx=old.getContext('2d');ctx.drawImage(await loadImage(dir+'/'+name+'-before.png'),0,0);const a=ctx.getImageData(0,0,w,h).data,b=c.getContext('2d').getImageData(0,0,w,h).data;let changed=0,sil=0;for(let i=0;i<a.length;i+=4){if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>14)changed++;if((a[i+3]>100)!==(b[i+3]>100))sil++;}result[name]={changed,sil};A(changed>200,name);}
}
if(phase==='after'){const prev=JSON.parse(readFileSync(dir+'/before.json','utf8'));A.deepEqual(result.heron.lodfar,prev.heron.lodfar);A.deepEqual(result.neighbor,prev.neighbor);A.equal(result.heron.lod.meshes-prev.heron.lod.meshes,1);const delta=result.heron.lod.tris-prev.heron.lod.tris;A(delta>0&&delta<2200);}
writeFileSync(dir+'/'+phase+'.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));process.exit(0);
