/** Folding, north-up field sketch of the fictional quay walk. All coordinates
 * are local to this walk, not the wider city or any physical harbour. */
import {towerText as tr} from './metroTowerWords';
import {printFixtures} from './metroSunprint';
import {stops} from './render/metroQuayWalk';
const svgNS='http://www.w3.org/2000/svg';
const part=(tag:string,props:Record<string,string|number>)=>{
 const n=document.createElementNS(svgNS,tag);
 for(const [k,v] of Object.entries(props))n.setAttribute(k,String(v));return n;
};
const mx=(x:number)=>41+4*x,my=(z:number)=>8+3.4*(z+32.5);
const ring=(x:number,z:number,r:number,attrs:Record<string,string|number>)=>part('circle',{cx:mx(x),cy:my(z),r,...attrs});
const area=(x:number,z:number,w:number,d:number,color:string)=>part('rect',{x:mx(x),y:my(z),width:w*4,height:d*3.4,fill:color});
const note=(x:number,y:number,s:string)=>{const n=part('text',{x,y,'text-anchor':'middle','font-size':9,'font-weight':700,fill:'#fff8d7'});n.textContent=s;return n;};
export function buildQuayAtlas(){
 const words={
  map:tr('步道地图','Trail map','遊歩道マップ'),close:tr('收起地图','Hide map','地図を閉じる'),
  legend:tr('① 风铃　② 贝纹','① Chime　② Shell','① 風鈴　② 貝殻'),
  dots:tr('白点：你　金圈：工序','White: you · Gold: print stop','白：現在地　金：作業場所'),
  zones:[tr('木栈道','Boardwalk','木道'),tr('小桥','Footbridge','小橋'),tr('蓝晒工坊','Sunprint Yard','青写真工房')],
  here:tr('当前位置','You are here','現在地')};
 const toggle=document.createElement('button');toggle.type='button';toggle.className='quay-atlas-toggle';toggle.textContent=words.map;
 const panel=document.createElement('figure');panel.id='metro-quay-atlas';panel.className='quay-atlas';panel.hidden=true;
 toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
 const svg=part('svg',{viewBox:'0 0 100 184','aria-hidden':'true'});panel.append(svg);
 // Same orientation as the four player controls: forward is toward the top.
 svg.append(area(-2.8,-16.2,5.6,33,'#967655'),area(-1.57,-21.64,3.14,5.45,'#b6a47c'),area(-2.99,-32.35,12.75,10.73,'#65918b'));
 for(const f of printFixtures)svg.append(area(f.x-f.w/2,f.z-f.d/2,f.w,f.d,'#1d4449'));
 const pins=stops.map((p,i)=>{
  const cx=mx(p.x),cy=my(p.z),offset=i===0?-20:20;
  svg.append(part('path',{d:'M '+cx+' '+cy+' h '+offset,fill:'none',stroke:'#cfce9b','stroke-width':1}),note(cx+offset,cy-2,String(i+1)));
  const pin=ring(p.x,p.z,2.7,{stroke:'#ffe5a4','stroke-width':1,fill:'#203b3f'});svg.append(pin);return pin;
 });
 const target=part('circle',{r:4.5,fill:'none',stroke:'#ffd261','stroke-width':1.8});
 const you=part('circle',{r:2.3,fill:'#fff',stroke:'#0a2532','stroke-width':1.1});svg.append(target,you);
 const caption=document.createElement('figcaption'),legend=document.createElement('small'),dots=document.createElement('small');
 legend.textContent=words.legend;dots.textContent=words.dots;panel.append(caption,legend,dots);
 let prevKey='',prevBits=-1,prevStage=-1,prevZone=-1;
 function sync(x:number,z:number,bits:number,stage:number){
  if(panel.hidden)return;
  const m=mx(x).toFixed(1),n=my(z).toFixed(1),k=m+','+n;
  if(k!==prevKey){you.setAttribute('cx',m);you.setAttribute('cy',n);prevKey=k;}
  if(bits!==prevBits){pins.forEach((p,i)=>p.setAttribute('fill',bits&(1<<i)?'#90e4c0':'#203b3f'));prevBits=bits;}
  if(stage!==prevStage){target.setAttribute('visibility',stage===4?'hidden':'visible');
   const at=stage<3?printFixtures[stage].front:{x:0,z:-14.8};target.setAttribute('cx',String(mx(at.x)));target.setAttribute('cy',String(my(at.z)));prevStage=stage;}
  const zone=z>=-16.2?0:z>=-21.65?1:2;
  if(zone!==prevZone){caption.textContent=words.here+' · '+words.zones[zone];prevZone=zone;}
 }
 const open=(yes:boolean)=>{panel.hidden=!yes;toggle.textContent=yes?words.close:words.map;toggle.setAttribute('aria-expanded',String(yes));};
 return {toggle,panel,sync,open};
}
