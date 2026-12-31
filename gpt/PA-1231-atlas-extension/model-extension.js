/* Thin wrapper preserving PA156 search, selection and layout functions. */
(function(g){
 function wrap(base){
  return {...base,
   reduce(data,state,action){
    if(action.type==='mode'&&action.value==='b'){
     const current=data.find(r=>r.id===state.selected);
     if(current&&current.images.length<2)return base.reduce(data,state,{type:'notice',value:'本条没有匹配 B 原图，保留 A。'});
    }
    return base.reduce(data,state,action);
   },
   sourceText(row){
    let text=base.sourceText(row);if(!row)return text;
    if(row.model_archive)text+='\n模型／源艺术原包（非另外一件）：'+row.model_archive+'\n模型/源艺术原档 SHA256: '+row.model_sha256;
    if(row.images.length<2)text+='\nB 原图未收录：'+(row.missing_note||'未确认匹配原图，不能用重复图补位。');
    return text;
   }
  };
 }
 if(typeof module==='object'&&module.exports)module.exports={wrap};else g.AtlasExpandedModel=wrap(g.AtlasModel);
})(globalThis);
