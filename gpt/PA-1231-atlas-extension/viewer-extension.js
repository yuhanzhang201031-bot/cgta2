/* Local image catalogue. No network, 3D renderer, game or actual transport system. */
(function(g){
 const groups={city:'城市建筑 / CITY',nature:'自然景观 / NATURE',vehicle:'民用车辆 / VEHICLE'};
 const local=p=>typeof p==='string'&&/^(images|credits)\/[a-zA-Z0-9_\-/\.\u3400-\u9fff]+$/.test(p)&&!p.split('/').includes('..')&&!p.includes('//');
 function mount(doc,win,data,M){
  const $=id=>doc.getElementById(id),ui={query:$('query'),clear:$('clear'),reset:$('reset'),results:$('results'),count:$('count'),empty:$('empty'),detail:$('detail'),group:$('group'),title:$('detail-title'),english:$('english'),status:$('status'),variant:$('variant'),pair:$('pair'),note:$('note'),citation:$('citation'),copy:$('copy'),copyResult:$('copy-result'),docs:$('docs')};
  const filters=Array.from(doc.querySelectorAll('[data-category]')),modes=Array.from(doc.querySelectorAll('[data-mode]')).filter(x=>x.tagName==='BUTTON');
  let state=M.initial(data),resultButtons=new Map();
  const element=(name,text,cls)=>{let e=doc.createElement(name);if(text)e.textContent=text;if(cls)e.className=cls;return e};
  const getRow=()=>data.find(x=>x.id===state.selected);
  function paint(){
   const rows=M.filtered(data,state);
   for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.category===state.category));
   if(ui.query.value!==state.query)ui.query.value=state.query;
   ui.count.textContent=rows.length+' / '+data.length+' 件';
   ui.clear.disabled=state.query.length===0;
   ui.results.replaceChildren();resultButtons=new Map();
   for(const item of rows){
    const thumb=item.images[1]||item.images[0];
    if(!thumb||!local(thumb.file))throw Error('invalid local image');
    const b=element('button','', 'record');b.type='button';b.dataset.asset=item.id;b.setAttribute('aria-current',String(item.id===state.selected));b.setAttribute('aria-label',item.title+' '+item.english+'，'+item.kind);
    const im=element('img');im.src=thumb.file;im.alt='';im.loading='lazy';
    const txt=element('span');txt.append(element('span',item.title,'name'),element('span',item.english+' · '+item.code,'code'),element('span',item.kind,'kind'));b.append(im,txt);
    b.addEventListener('click',e=>{act({type:'select',value:item.id});let btn=resultButtons.get(item.id);
      if(btn&&typeof btn.focus==='function')btn.focus({preventScroll:true});
      if(M.layout(win.innerWidth).compact&&e&&e.detail>0&&typeof ui.detail.scrollIntoView==='function')ui.detail.scrollIntoView({block:'start',behavior:'auto'});
    });
    resultButtons.set(item.id,b);ui.results.append(b);
   }
   ui.empty.hidden=rows.length>0;ui.detail.hidden=rows.length===0;
   let row=getRow();if(!row){ui.citation.value='';ui.docs.replaceChildren();ui.copyResult.textContent='';return}
   ui.group.textContent=groups[row.category]+' / '+row.code;ui.title.textContent=row.title;ui.english.textContent=row.english;
   ui.status.textContent=row.status;ui.variant.textContent=row.kind;ui.note.textContent=row.note;
   ui.pair.dataset.mode=state.mode;
   for(const b of modes){
    b.disabled=b.dataset.mode==='b'&&row.images.length<2;
    b.setAttribute('aria-disabled',String(b.disabled));
    b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
   }
   for(const [i,key] of ['a','b'].entries()){
    const image=row.images[i];let img=$('img-'+key),link=$('link-'+key),frame=$('frame-'+key);
    frame.hidden=state.mode!=='both'&&state.mode!==key;
    const placeholder=key==='b'?$('missing-b'):null;
    if(!image){
     if(key!=='b')throw Error('missing original A evidence');
     link.hidden=true;link.removeAttribute('href');img.removeAttribute('src');img.alt='';
     placeholder.hidden=false;
     placeholder.textContent=row.missing_note||'本条未核到匹配 B 原图，未用重复图替代。';
     $('label-'+key).textContent='B · 无匹配原图';$('meta-'+key).textContent='未收录；非实渲';continue;
    }
    if(!local(image.file))throw Error('invalid local image');
    link.hidden=false;if(placeholder)placeholder.hidden=true;
    img.src=image.file;img.alt=row.title+' '+image.label+'；原始实际静态渲染图';img.width=image.dimensions[0];img.height=image.dimensions[1];
    link.setAttribute('href',image.file);link.setAttribute('aria-label','原尺寸打开 '+row.title+' '+image.label);
    $('label-'+key).textContent=image.label;$('meta-'+key).textContent=image.dimensions.join('×')+' · 原实渲';
   }
   ui.citation.value=M.sourceText(row);ui.docs.replaceChildren();
   for(const d of row.docs){
    if(!local(d.local))throw Error('invalid local document');
    let li=element('li'),a=element('a',d.member);a.setAttribute('href',d.local);a.setAttribute('target','_blank');a.setAttribute('rel','noopener');li.append(a);ui.docs.append(li);
   }
   ui.copyResult.textContent=state.notice||'';
  }
  function act(a){state=M.reduce(data,state,a);paint();}
  function focusSearch(){ui.query.focus();}
  ui.query.addEventListener('input',()=>act({type:'query',value:ui.query.value}));
  ui.clear.addEventListener('click',()=>{act({type:'query',value:''});focusSearch();});
  ui.reset.addEventListener('click',()=>{act({type:'reset'});focusSearch();});
  for(const b of filters)b.addEventListener('click',()=>act({type:'category',value:b.dataset.category}));
  for(const b of modes)b.addEventListener('click',()=>act({type:'mode',value:b.dataset.mode}));
  // File URLs may suspend clipboard API. Fall back to selecting plain text for the user.
  ui.copy.addEventListener('click',async()=>{
   if(!getRow())return;const remembered=getRow().id,text=ui.citation.value;
   try{if(!win.navigator||!win.navigator.clipboard||typeof win.navigator.clipboard.writeText!=='function')throw Error('unavailable');
    await win.navigator.clipboard.writeText(text);
    if(state.selected===remembered){state=M.reduce(data,state,{type:'notice',value:'已复制当前作者许可及来源。'});ui.copyResult.textContent=state.notice;}
   }catch(_){
    if(state.selected!==remembered)return;
    ui.citation.focus();ui.citation.select();
    let ok=false;try{if(typeof doc.execCommand==='function')ok=!!doc.execCommand('copy');}catch(_){}
    state=M.reduce(data,state,{type:'notice',value:ok?'已复制当前作者许可及来源。':'浏览器未开放直接复制；文字已选中，请按 Ctrl+C 或 ⌘+C。'});ui.copyResult.textContent=state.notice;
   }
  });
  const editable=e=>!!e&&(/^(INPUT|TEXTAREA|SELECT)$/i.test(e.tagName||'')||e.isContentEditable);
  win.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.key==='Escape'&&e.target===ui.query&&state.query){e.preventDefault();act({type:'query',value:''});return}
   if(editable(e.target))return;
   if(e.key==='/'){e.preventDefault();focusSearch();return;}
   if((e.key==='ArrowDown'||e.key==='ArrowUp')&&e.target&&e.target.dataset&&e.target.dataset.asset){
    e.preventDefault();act({type:'select',value:e.target.dataset.asset});act({type:'step',delta:e.key==='ArrowDown'?1:-1});
    let next=resultButtons.get(state.selected);if(next&&typeof next.focus==='function')next.focus({preventScroll:false});
   }
  });
  function resize(){const l=M.layout(win.innerWidth);doc.getElementById('atlas').dataset.layout=l.compact?'compact':'wide';for(const b of modes)if(b.dataset.mode==='both'){b.textContent=l.narrow?'双图':'并排';b.setAttribute('aria-label',l.narrow?'两张原图上下对照':'两张原图并排对照');}}
  win.addEventListener('resize',resize);resize();paint();
  return {snapshot:()=>({...state}),paint,resultNode:id=>resultButtons.get(id)};
 }
 if(typeof module==='object'&&module.exports)module.exports={mount};else g.AtlasExpandedViewer={mount};
})(globalThis);
