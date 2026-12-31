// Local visual preference only. Not serialized and never consulted by flight or match logic.
import {getLang} from './i18n';
export class CabinSwitch {
  readonly button=document.createElement('button');
  private part?:object;
  private active=false;
  open=false;
  constructor(parent:HTMLElement,practice=false){
    const b=this.button;b.type='button';b.className=practice?'fp-service fp-cabin-switch':'h-cabin-switch';
    b.hidden=true;b.setAttribute('aria-keyshortcuts','O');
    for(const e of ['pointerdown','pointerup'])b.addEventListener(e,ev=>ev.stopPropagation());
    b.onclick=e=>{e.stopPropagation();this.toggle();};
    parent.append(b);window.addEventListener('keydown',this.key);
  }
  bind(part:object|undefined,active:boolean){
    if(part!==this.part){this.open=false;this.part=part;}
    this.active=!!part&&active; this.button.hidden=!this.active;
    if(this.active)this.label();
  }
  private toggle(){if(this.active){this.open=!this.open;this.label();}}
  private label(){
    const lang=getLang(),b=this.button;
    const labels=lang==='zh-CN'?['开舱盖','关舱盖','座舱盖']:lang==='ja'?['キャノピーを開く','キャノピーを閉じる','キャノピー']:['Open canopy','Close canopy','Canopy'];
    const text=labels[this.open?1:0]+' · O';
    if(b.textContent===text)return;
    b.textContent=text;b.title=text;b.setAttribute('aria-label',labels[2]);b.setAttribute('aria-pressed',String(this.open));
  }
  private key=(e:KeyboardEvent)=>{
    const t=e.target as HTMLElement|null;
    if(e.code!=='KeyO'||!this.active||e.repeat||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.isComposing||t?.isContentEditable||t?.closest?.('input,textarea,select,[role=textbox]'))return;
    e.preventDefault();this.toggle();
  };
  dispose(){window.removeEventListener('keydown',this.key);this.button.remove();}
}
