(function(root){
 const initial=()=>({scene:'coast',info:false});
 function reduce(s,a){
  if(!s||!['coast','city'].includes(s.scene))s=initial();
  switch(a.type){
   case 'scene':return ['coast','city'].includes(a.value)?{...s,scene:a.value}:s;
   case 'toggle-note':return {...s,info:!s.info};
   case 'key':if(a.key==='ArrowLeft'||a.key==='ArrowRight')return {...s,scene:s.scene==='coast'?'city':'coast'};
    if(a.key==='Escape')return {...s,info:false};return s;
   default:return s;
  }
 }
 const api={initial,reduce};if(typeof module==='object'&&module.exports)module.exports=api;else root.EntryState=api;
})(globalThis);
