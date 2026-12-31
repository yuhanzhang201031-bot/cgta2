/* Local image catalogue. No network, 3D renderer, game or actual transport system. */
(function(g){
 const groups={city:'城市建筑 / CITY',nature:'自然景观 / NATURE',vehicle:'民用车辆 / VEHICLE'};
 // Input paths are constrained to their own local directory; never fetch external URLs.
 function mount(doc,win,data,M,I){
  const $=id=>doc.getElementById(id),ui={query:$('query'),clear:$('clear'),reset:$('reset'),results:$('results'),count:$('count'),empty:$('empty'),detail:$('detail'),group:$('group'),title:$('detail-title'),english:$('english'),status:$('status'),variant:$('variant'),pair:$('pair'),note:$('note'),citation:$('citation'),copy:$('copy'),copyResult:$('copy-result'),docs:$('docs')};
  const filters=Array.from(doc.querySelectorAll('[data-category]')),modes=Array.from(doc.querySelectorAll('[data-mode]')).filter(x=>x.tagName==='BUTTON');
  let state=M.initial(data),resultButtons=new Map(),paintEpoch=0,composingQuery=false;const unavailableFiles=new Set();
  const element=(name,text,cls)=>{let e=doc.createElement(name);if(text)e.textContent=text;if(cls)e.className=cls;return e};
  const getRow=()=>data.find(x=>x.id===state.selected);
  function paint(){
   const epoch=++paintEpoch;
   const rows=M.filtered(data,state);
   for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.category===state.category));
   if(ui.query.value!==state.query)ui.query.value=state.query;
   ui.count.textContent=rows.length+' / '+data.length+' 件';
   ui.clear.disabled=state.query.length===0;
   ui.results.replaceChildren();resultButtons=new Map();
   for(const item of rows){
    const thumb=item.images.find(x=>I.safeAsset(x.file)&&!unavailableFiles.has(x.file));
    const b=element('button','', 'record');b.type='button';b.dataset.asset=item.id;b.setAttribute('aria-current',String(item.id===state.selected));b.setAttribute('aria-label',item.title+' '+item.english+'，'+item.kind);
    const thumbBox=element('span','','thumb-box'),emptyThumb=element('span',item.fixture?'测试 / 无图':'无本地图','thumb-placeholder');
    if(thumb&&!item.fixture){
     let im=element('img');im.alt='';im.loading='lazy';emptyThumb.hidden=true;
     im.onerror=()=>{if(epoch!==paintEpoch)return;unavailableFiles.add(thumb.file);im.onerror=null;im.removeAttribute('src');im.hidden=true;emptyThumb.hidden=false;emptyThumb.textContent='文件不可读';};
     im.setAttribute('src',thumb.file);thumbBox.append(im,emptyThumb);
    } else thumbBox.append(emptyThumb);
    const txt=element('span');txt.append(element('span',item.title,'name'),element('span',item.english+' · '+item.code,'code'),element('span',item.kind,'kind'));b.append(thumbBox,txt);
    b.addEventListener('click',e=>{act({type:'select',value:item.id});let btn=resultButtons.get(item.id);
      if(btn&&typeof btn.focus==='function')btn.focus({preventScroll:true});
      if(M.layout(win.innerWidth).compact&&e&&e.detail>0&&typeof ui.detail.scrollIntoView==='function')ui.detail.scrollIntoView({block:'start',behavior:'auto'});
    });
    resultButtons.set(item.id,b);ui.results.append(b);
   }
   ui.empty.hidden=rows.length>0;ui.detail.hidden=rows.length===0;
   let row=getRow();ui.copy.disabled=!row;if(!row){
    ui.citation.value='';ui.docs.replaceChildren();ui.copyResult.textContent='';
    for(const key of ['a','b']){let img=$('img-'+key),link=$('link-'+key);img.onload=null;img.onerror=null;img.removeAttribute('src');link.hidden=true;link.removeAttribute('href');}
    return;
   }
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
    const placeholder=$('missing-'+key),upper=key.toUpperCase();
    function showMissing(message){
     link.hidden=true;link.removeAttribute('href');img.onload=null;img.onerror=null;img.removeAttribute('src');img.alt='';
     img.removeAttribute('width');img.removeAttribute('height');
     placeholder.hidden=false;placeholder.textContent=message;
     $('label-'+key).textContent=image?image.label:upper+' · 无对照槽';
     $('meta-'+key).textContent=row.fixture?'测试数据；无真实图像':'缺图；没有可验证的原图';
    }
    if(row.fixture){showMissing(image?upper+'：开发测试描述槽，无真实图像。':upper+'：开发测试条目未提供此槽。');continue;}
    if(!image){showMissing(key==='b'?(row.missing_note||'未提供匹配 B 图片，不用重复图补位。'):'未提供 A 图片。目录文本仍可检查，不冒称原图。');continue;}
    if(!I.safeAsset(image.file)){showMissing(image.unavailable==='invalid-path'?'图片路径不是允许的本地素材路径，未请求文件。':'未提供可用本地图像路径。');continue;}
    if(unavailableFiles.has(image.file)){showMissing('本地图像文件不存在或无法读取。补齐对应文件后重新打开页面。');continue;}
    link.hidden=false;placeholder.hidden=true;img.alt=row.title+' '+image.label+'；本地图片引用';
    if(image.dimensions){img.setAttribute('width',String(image.dimensions[0]));img.setAttribute('height',String(image.dimensions[1]));}else{img.removeAttribute('width');img.removeAttribute('height');}
    $('label-'+key).textContent=image.label;$('meta-'+key).textContent=(image.dimensions?image.dimensions.join('×')+'（声明） · ':'')+'本地引用，尚未载入';
    link.setAttribute('href',image.file);link.setAttribute('aria-label','打开本地引用 '+row.title+' '+image.label);
    const stillCurrent=()=>epoch===paintEpoch&&state.selected===row.id&&img.getAttribute('src')===image.file;
    img.onload=()=>{if(stillCurrent())$('meta-'+key).textContent=(img.naturalWidth&&img.naturalHeight?img.naturalWidth+'×'+img.naturalHeight+' · ':'')+'本地图片已载入；出处未复核';};
    img.onerror=()=>{if(!stillCurrent())return;unavailableFiles.add(image.file);showMissing('本地图像文件不存在或无法读取。补齐对应文件后重新打开页面。');};
    img.setAttribute('src',image.file);
   }
   ui.citation.value=M.sourceText(row);ui.docs.replaceChildren();
   if(!row.docs.length)ui.docs.append(element('li',row.fixture?'测试数据；无实际版权文档。':'未提供可用本地版权文档；不能据此声称已获授权。','small'));
   for(const d of row.docs){
    if(!I.safeDoc(d.local))continue;
    let li=element('li'),a=element('a',d.member);a.setAttribute('href',d.local);a.setAttribute('target','_blank');a.setAttribute('rel','noopener');li.append(a);ui.docs.append(li);
   }
   ui.copyResult.textContent=state.notice||'';
  }
  function act(a){state=M.reduce(data,state,a);paint();}
  function focusSearch(){ui.query.focus();}
  // IME composition text is provisional. Only commit a completed search, without rebuilding the result rail mid-composition.
  function commitQuery(){if(ui.query.value!==state.query)act({type:'query',value:ui.query.value});}
  ui.query.addEventListener('compositionstart',()=>{composingQuery=true;});
  ui.query.addEventListener('compositionend',()=>{composingQuery=false;commitQuery();});
  ui.query.addEventListener('input',e=>{if(composingQuery||(e&&e.isComposing))return;commitQuery();});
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
   // Escape/arrow/key events may belong to the OS input method, not this catalogue.
   if(composingQuery||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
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
 if(typeof module==='object'&&module.exports)module.exports={mount};else g.AtlasFixtureViewer={mount};
})(globalThis);
