(function(g){
 const categories=['all','city','nature','vehicle'],modes=['both','a','b'];
 function normal(s){return String(s||'').normalize('NFKC').toLocaleLowerCase().trim();}
 function filtered(data,state){
  const terms=normal(state.query).split(/\s+/).filter(Boolean);
  return data.filter(x=>(state.category==='all'||x.category===state.category)&&terms.every(t=>normal([x.title,x.english,x.code,x.id,x.tags,x.credit,x.status,x.kind].join(' ')).includes(t)));
 }
 function settle(data,s){let rows=filtered(data,s);if(!rows.some(a=>a.id===s.selected))return {...s,selected:rows[0]?.id||null,mode:'both'};return s}
 function initial(data){return settle(data,{query:'',category:'all',selected:data[0]?.id||null,mode:'both',notice:''})}
 function reduce(data,s,a){
  let t=s;
  switch(a.type){
   case 'query':t={...s,query:String(a.value||'').slice(0,180),notice:''};break;
   case 'category':if(categories.includes(a.value))t={...s,category:a.value,notice:''};break;
   case 'select':if(filtered(data,s).some(x=>x.id===a.value)&&s.selected!==a.value)t={...s,selected:a.value,mode:'both',notice:''};break;
   case 'mode':if(s.selected&&modes.includes(a.value))t={...s,mode:a.value,notice:''};break;
   case 'step':{let r=filtered(data,s),i=r.findIndex(x=>x.id===s.selected);if(r.length)t={...s,selected:r[Math.max(0,Math.min(r.length-1,i+a.delta))].id,mode:'both',notice:''};break;}
   case 'reset':return initial(data);
   case 'notice':return {...s,notice:a.value};
  }
  return settle(data,t);
 }
 function layout(w){
  // same breakpoints/box variables as CSS; mathematical feasibility only.
  let compact=w<900,narrow=w<570,gap=compact?16:24,outer=w<570?12:Math.min(48,Math.max(18,w*.035)),content=Math.min(1460,w)-outer*2;
  let rail=compact?content:Math.min(325,Math.max(250,content*.26)),detail=compact?content:content-rail-gap-9;
  let pair=narrow?1:2,pairGap=10,image=pair===1?detail:(detail-pairGap)/2;
  return {w,compact,narrow,outer,content,rail,detail,pair,image};
 }
 function sourceText(row){
  if(!row)return '';
  return [row.title+' / '+row.english+' · '+row.code,row.credit,'原 ZIP: '+row.archive,'ZIP SHA256: '+row.archive_sha256,
   ...row.images.map(i=>i.label+' | '+i.member+' | '+i.dimensions.join('×')+' | SHA256 '+i.sha256),
   '来源/许可（纯文本，供手工复制）:',...row.urls,'改动/限制：'+row.note].join('\n');
 }
 const api={categories,modes,filtered,initial,reduce,layout,normal,sourceText};if(typeof module==='object'&&module.exports)module.exports=api;else g.AtlasModel=api;
})(globalThis);
