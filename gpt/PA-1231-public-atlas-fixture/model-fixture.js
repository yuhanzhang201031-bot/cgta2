/* Keep the original search / filtering / layout reducer; replace only evidence formatting and missing-B guard. */
(function(g){
 function wrap(base){
  const show=(s,missing='未提供（未核验）')=>s||missing;
  function sourceText(row){
   if(!row)return '';
   const list=[row.title+' / '+row.english+' · '+row.code];
   if(row.fixture)list.push('【开发测试数据】无真实美术、作者、许可证、图片或原始归档；以下仅是测试文本。',row.credit||'没有真实署名。');
   else list.push(show(row.credit),'原证据 ZIP: '+show(row.archive),'证据 ZIP SHA256: '+show(row.archive_sha256),'模型 / 原艺术 ZIP: '+show(row.model_archive),'模型原档 SHA256: '+show(row.model_sha256));
   for(let i=0;i<2;i++){
    let x=row.images[i],slot=i===0?'A':'B';
    if(!x){list.push(slot+'：未提供图片槽；无核验原图。');continue;}
    if(row.fixture){list.push(slot+'：测试描述槽；无真实图像、成员或哈希。');continue;}
    list.push(slot+' · '+x.label+' | '+show(x.member)+' | '+(x.dimensions?x.dimensions.join('×')+'（声明值）':'未提供尺寸')+' | SHA256 '+show(x.sha256)+' | '+(x.file?'本地引用（文件存在及出处未复核）':'未给出可用本地图片路径'));
   }
   if(!row.fixture){list.push('出处 / 许可（纯文本，不请求网络）：');list.push(...(row.urls.length?row.urls:['未提供来源链接（不作为许可）']));}
   list.push('说明与限制：'+show(row.note));return list.join('\n');
  }
  return {...base,
   reduce(data,state,action){
    if(action.type==='mode'&&action.value==='b'){let r=data.find(x=>x.id===state.selected);if(r&&r.images.length<2)return base.reduce(data,state,{type:'notice',value:'本条没有 B 对照槽，保留 A 或双槽说明。'});}
    return base.reduce(data,state,action);
   },sourceText
  };
 }
 if(typeof module==='object'&&module.exports)module.exports={wrap};else g.AtlasFixtureModel=wrap(g.AtlasModel);
})(globalThis);
