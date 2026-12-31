import {getLang} from './i18n';
import './airframeInspection.css';
export const airframeWords=()=>({
  'zh-CN':{open:'近看这架飞机',tag:'离线机库 · 机身外观',help:'拖动转动 · 滚轮或按钮缩放 · 方向键转动 · 0 复位',left:'向左',right:'向右',up:'俯看',down:'平视',plus:'放大',minus:'缩小',fit:'复位',back:'返回选机',no:'当前无法显示 3D 模型。已保留所选机型。',roster:'离线空战机型',noGame:'当前浏览器未启用 WebGL 2。以下是真实对打名单；这页不能开始 3D 对局。'},
  en:{open:'Inspect this aircraft',tag:'OFFLINE HANGAR · AIRFRAME',help:'Drag to orbit · Scroll or use buttons to zoom · Arrow keys to orbit · 0 to reset',left:'Turn left',right:'Turn right',up:'Look down',down:'Lower view',plus:'Zoom in',minus:'Zoom out',fit:'Reset',back:'Back to selection',no:'3D view unavailable. Your aircraft selection is unchanged.',roster:'Offline air roster',noGame:'WebGL 2 is unavailable. These aircraft belong to offline matches; this list cannot start a 3D match.'},
  ja:{open:'この機体を近くで見る',tag:'オフライン格納庫 · 機体外観',help:'ドラッグで回転 · ホイールかボタンで拡大 · 矢印キーで回転 · 0で戻す',left:'左回転',right:'右回転',up:'上から',down:'水平へ',plus:'拡大',minus:'縮小',fit:'リセット',back:'機体選択に戻る',no:'3D表示は利用できません。機体の選択は保持されています。',roster:'オフライン空戦の機体',noGame:'WebGL 2 が利用できません。以下はオフライン対戦の実際の機体一覧です。ここから3D対戦は開始できません。'}
})[getLang()];

type View={inspectionButtons?:(host:HTMLElement)=>{buttons:HTMLButtonElement[]};service?:{gear:boolean;bay:boolean;canopy:boolean};t:number;tilt:number;zoom:number;auto:boolean;model?:unknown;vid?:string};
/** Pure camera state. Use the picker's existing scene and framebuffer; never allocate another WebGL context. */
export function startAirframeInspection(parent:HTMLElement,launcher:HTMLElement,name:string,vid:string,view:View,
  setRect:(r:HTMLElement|null)=>void,oldRect:HTMLElement|null,onClosed:()=>void){
  const w=airframeWords(), prior={...(view.service?{service:{...view.service}}:{}),t:view.t,tilt:view.tilt,zoom:view.zoom,auto:view.auto};
  const doc=parent.ownerDocument??document, div=(tag:string,cls?:string,txt?:string)=>{
    const e=doc.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;
  };
  const panel=div('section','airframe-inspector');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',w.open);
  const header=div('header'),tag=div('small','',w.tag),title=div('h2','',name);
  const stage=div('div','airframe-stage');stage.tabIndex=0;stage.setAttribute('aria-label',w.help);
  const foot=div('footer'),bar=div('div','airframe-controls'),hint=div('p','',w.help),status=div('span','airframe-status');
  status.setAttribute('role','status');stage.append(status);header.append(tag,title);foot.append(bar,hint);panel.append(header,stage,foot);
  const sibling=parent.querySelector<HTMLElement>('.respawn'),wasInert=sibling?.inert??false;
  if(sibling)sibling.inert=true;parent.classList.add('airframe-open');parent.append(panel);
  const controller=new AbortController(), sig={signal:controller.signal};
  const fit=()=>{view.auto=false;view.t=-2.6;view.tilt=.33;view.zoom=1.28;};fit();
  let closed=false,valid=!!view.model&&view.vid===vid,active:number|null=null,x=0,y=0;
  const captureEnd=()=>{if(active!==null&&stage.hasPointerCapture?.(active))stage.releasePointerCapture?.(active);active=null;};
  const close=(focus=true)=>{if(closed)return;closed=true;controller.abort();captureEnd();Object.assign(view,prior);setRect(oldRect);panel.remove();parent.classList.remove('airframe-open');if(sibling)sibling.inert=wasInert;if(focus&&launcher.isConnected)launcher.focus();onClosed();};
  const button=(outside:HTMLElement,key:string,label:string,txt:string,fn:()=>void)=>{
    const b=doc.createElement('button');b.type='button';b.dataset.airView=key;b.textContent=txt;b.setAttribute('aria-label',label);b.title=label;b.addEventListener('click',fn,sig);outside.append(b);return b;
  };
  const back=button(header,'back',w.back,w.back,()=>close());
  const rotate=(yaw:number,elev:number)=>{view.t+=yaw;view.tilt=Math.max(-1.45,Math.min(1.43,view.tilt+elev));};
  const zoom=(factor:number)=>{view.zoom=Math.max(.76,Math.min(2.45,view.zoom*factor));};
  const commands:{[key:string]:()=>void}={left:()=>rotate(-1,0),right:()=>rotate(1,0),up:()=>rotate(0,.19),down:()=>rotate(0,-.19),plus:()=>zoom(1.22),minus:()=>zoom(1/1.22),fit};
  const controls=[['left',w.left,'←'],['right',w.right,'→'],['up',w.up,'↑'],['down',w.down,'↓'],['minus',w.minus,'−'],['plus',w.plus,'+'],['fit',w.fit,w.fit]];
  const buttons=controls.map(([k,text,s])=>button(bar,k,text,s,commands[k]));
  buttons.push(...(view.inspectionButtons?.(bar).buttons??[]));
  const lose=()=>{valid=false;status.textContent=w.no;buttons.forEach(b=>b.disabled=true);hint.hidden=true;setRect(null);back.focus();};
  if(valid){setRect(stage);stage.focus();}else lose();
  doc.getElementById('view')?.addEventListener('webglcontextlost',lose,sig);
  stage.addEventListener('pointerdown',e=>{if(!valid||active!==null||e.button!==0)return;active=e.pointerId;x=e.clientX;y=e.clientY;stage.setPointerCapture?.(active);stage.focus();},sig);
  stage.addEventListener('pointermove',e=>{if(!valid||e.pointerId!==active)return;rotate((e.clientX-x)*.042,(e.clientY-y)*.006);x=e.clientX;y=e.clientY;},sig);
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(ev,e=>{if((e as PointerEvent).pointerId===active)captureEnd();},sig);
  window.addEventListener('blur',captureEnd,sig);
  stage.addEventListener('wheel',e=>{if(!valid)return;e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.12));},{...sig,passive:false});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    const ks:Record<string,string>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'plus','=':'plus','-':'minus','0':'fit',Home:'fit'};
    if(valid&&ks[e.key]){e.preventDefault();e.stopPropagation();commands[ks[e.key]]();return;}
    if(e.key==='Tab'){const chain=valid?[back,stage,...buttons]:[back],first=chain[0],last=chain[chain.length-1];
      if(e.shiftKey&&doc.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first.focus();}}
  },sig);
  return close;
}
export function blockedAirframeRoster(root:HTMLElement,names:string[]){
  const w=airframeWords();root.style.display='block';const s=document.createElement('section');s.className='screen blocked-air-roster';const h=document.createElement('h2'),p=document.createElement('p'),ol=document.createElement('ol');h.textContent=w.roster;p.textContent=w.noGame;
  names.forEach(n=>{const li=document.createElement('li');li.textContent=n;ol.append(li);});s.append(h,p,ol);root.replaceChildren(s);
}
