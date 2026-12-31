/* Deliberately no automatic script loading or network requests. The local caller may supply catalogues explicitly. */
(function(g){
 function boot(doc,win,I,F,M,V,provided){
  const selected=I.choose({primary:provided&&provided.primary,extra:provided&&provided.extra,fixture:F});
  const banner=doc.getElementById('input-status');banner.textContent=selected.reason;banner.dataset.mode=selected.mode;
  doc.getElementById('stat-count').textContent=String(selected.rows.length);
  doc.getElementById('stat-images').textContent=String(selected.rows.reduce((n,r)=>n+r.images.filter(x=>I.safeAsset(x.file)).length,0));
  const app=V.mount(doc,win,selected.rows,M,I);return {mode:selected.mode,rows:selected.rows,reason:selected.reason,app};
 }
 if(typeof module==='object'&&module.exports)module.exports={boot};
 else g.AtlasDevelopment=boot(document,window,g.AtlasInput,g.AtlasFixture,g.AtlasFixtureModel,g.AtlasFixtureViewer,{primary:g.AtlasCatalog,extra:g.AtlasExtra});
})(globalThis);
