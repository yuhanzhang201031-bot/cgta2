import {islandsIllustration} from './twoIslandsArt';
// Sandboxed offline scenery in a separate input/render document. Never pass
// the live game state, player data, or input object into the scene.
const sizes=['131','500'] as const;
type Size=typeof sizes[number];
const loadScene:Record<Size,()=>Promise<{default:string}>>={
  '131':()=>import('./two-islands.generated'),
  '500':()=>import('./two-islands-500.generated'),
};
export interface TwoIslandWords {
  title:string; back:string; choose:string; loading:string; failed:string;
  sizes:Record<Size,{title:string; note:string}>;
}
export function openTwoIslands(opener:HTMLElement,words:TwoIslandWords){
  const modal=document.createElement('dialog'),pane=document.createElement('section'),
    top=document.createElement('div'),goBack=document.createElement('button'),heading=document.createElement('strong');
  modal.className='sh-islands-dialog';modal.dataset.mode='pick';
  modal.setAttribute('aria-label',words.title);
  pane.className='sh-islands-pane';top.className='sh-islands-top';
  goBack.className='sh-islands-back';goBack.type='button';
  goBack.innerHTML='<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M14 8H2m5-5L2 8l5 5"/></svg>';
  const backLabel=document.createElement('span');backLabel.textContent=words.back;goBack.append(backLabel);
  heading.textContent=words.title;
  const topmark=document.createElement('span');topmark.className='sh-islands-topmark';topmark.textContent='OFFLINE FLIGHT LOG';
  top.append(goBack,heading,topmark);
  const picker=document.createElement('div'),intro=document.createElement('header'),status=document.createElement('p');
  picker.className='sh-islands-picker';intro.className='sh-islands-intro';status.className='sh-islands-status';status.setAttribute('role','status');
  const kicker=document.createElement('div'),title=document.createElement('h2'),hint=document.createElement('p');
  kicker.className='sh-islands-kicker';kicker.textContent='COASTAL ATLAS  /  01–02';
  title.textContent=words.title;hint.textContent=words.choose;intro.append(kicker,title,hint);
  const cards=document.createElement('div');cards.className='sh-islands-cards';
  const buttons=sizes.map(size=>{
    const b=document.createElement('button'),label=document.createElement('strong'),note=document.createElement('span');
    b.type='button';b.className='sh-islands-card';b.dataset.islandSize=size;
    const art=document.createElement('span');art.className='sh-islands-art';art.innerHTML=islandsIllustration(size);
    const distance=document.createElement('span');distance.className='sh-islands-distance';distance.textContent=size+' km';art.append(distance);
    const copy=document.createElement('span');copy.className='sh-islands-copy';
    label.textContent=words.sizes[size].title;note.textContent=words.sizes[size].note;copy.append(label,note);
    const arrow=document.createElement('span');arrow.className='sh-islands-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
    b.append(art,copy,arrow);b.addEventListener('click',()=>void pick(size));cards.append(b);return b;
  });
  picker.append(intro,cards,status);
  pane.append(top,picker);modal.append(pane);
  let frame:HTMLIFrameElement|undefined, loading=false, closed=false;
  const escapeCode='<script>window.addEventListener("keydown",function(e){if(e.key!=="Escape")return;if(e.repeat){e.preventDefault();return;}if(document.getElementById("trip-dialog")?.open)return;e.preventDefault();e.stopImmediatePropagation();parent.postMessage("two-islands:close","*");},true);</script>';
  async function pick(size:Size){
    if(loading||closed||frame||!modal.open)return;
    loading=true;cards.setAttribute('aria-busy','true');buttons.forEach(b=>b.disabled=true);status.textContent=words.loading;
    try{
      const scene=(await loadScene[size]()).default;
      if(closed||!modal.open)return;
      const view=document.createElement('iframe');
      view.title=words.sizes[size].title;view.tabIndex=0;
      view.className='sh-islands-view';
      view.setAttribute('sandbox','allow-scripts');
      view.srcdoc=scene+escapeCode;
      frame=view;modal.dataset.mode='flight';heading.textContent=words.title+' · '+size+' km';
      view.addEventListener('load',()=>{if(modal.open)view.focus();},{once:true});
      picker.remove();pane.append(view);
    }catch{
      if(!closed){loading=false;cards.removeAttribute('aria-busy');status.textContent=words.failed;buttons.forEach(b=>b.disabled=false);buttons[sizes.indexOf(size)]?.focus();}
    }
  }
  function message(ev:MessageEvent){
    if(frame&&ev.source===frame.contentWindow&&ev.data==='two-islands:close'&&modal.open)modal.close();
  }
  function finish(){
    if(closed)return;
    closed=true;window.removeEventListener('message',message);
    frame?.remove();modal.remove();
    if(opener.isConnected)opener.focus({preventScroll:true});
  }
  window.addEventListener('message',message);
  modal.addEventListener('close',finish,{once:true});
  goBack.addEventListener('click',()=>modal.close());
  document.body.appendChild(modal);
  try{modal.showModal();buttons[0].focus();}catch(e){finish();throw e;}
}
