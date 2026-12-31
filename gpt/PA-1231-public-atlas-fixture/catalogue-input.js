/* Asset-free input adapter: no fetching remote or missing data. */
(function(g){
 const categorySet=new Set(['city','nature','vehicle']);
 const clean=(v,max=1200)=>typeof v==='string'?v.slice(0,max).trim():'';
 function safeLocal(p,group){
  if(typeof p!=='string'||!p||p.length>240)return false;
  if(!new RegExp('^'+group+'/[a-zA-Z0-9_\\-/.\\u3400-\\u9fff]+$').test(p))return false;
  return p.split('/').slice(1).every(x=>x&&x!=='.'&&x!=='..');
 }
 const safeAsset=p=>safeLocal(p,'images'),safeDoc=p=>safeLocal(p,'credits');
 const validHash=h=>typeof h==='string'&&/^[0-9a-f]{64}$/i.test(h)?h.toLowerCase():'';
 function dimensions(v){return Array.isArray(v)&&v.length===2&&v.every(x=>Number.isInteger(x)&&x>0&&x<=100000)?v.slice():null;}
 function normaliseImage(x,i,fixture){
  const o=x&&typeof x==='object'?x:{};
  const file=!fixture&&safeAsset(o.file)?o.file:null;
  return {file,label:clean(o.label,160)||(i===0?'A':'B')+' · 图片槽',member:fixture?'':clean(o.member,260),sha256:fixture?'':validHash(o.sha256),dimensions:fixture?null:dimensions(o.dimensions),unavailable:fixture?'fixture':file?'':o.file?'invalid-path':'not-provided'};
 }
 function normalize(arr,forceFixture=false){
  if(!Array.isArray(arr))return {rows:[],rejected:0};
  const rows=[],seen=new Set();let rejected=0;
  for(const row of arr){
   if(!row||typeof row!=='object'||!categorySet.has(row.category)||!/^[-_a-zA-Z0-9]{1,90}$/.test(row.id||'')||seen.has(row.id)||!clean(row.title,180)){rejected++;continue;}
   seen.add(row.id);const fixture=forceFixture||row.fixture===true;
   const images=Array.isArray(row.images)?Array.from(row.images.slice(0,2),(x,i)=>normaliseImage(x,i,fixture)):[];
   const ds=fixture?[]:(Array.isArray(row.docs)?row.docs:[]).map(d=>d&&safeDoc(d.local)?{local:d.local,member:clean(d.member,260)||'本地文档',sha256:validHash(d.sha256)}:null).filter(Boolean);
   const urls=fixture?[]:(Array.isArray(row.urls)?row.urls:[]).filter(v=>typeof v==='string').map(v=>clean(v,350)).filter(Boolean).slice(0,30);
   rows.push({id:row.id,category:row.category,title:clean(row.title,180),english:clean(row.english,180),code:clean(row.code,80),kind:clean(row.kind,120)||'本地目录条目',status:fixture?'仅测试数据':clean(row.status,120)||'本地资料（未实测）',tags:clean(row.tags,1000),credit:clean(row.credit,2000),note:clean(row.note,1600),missing_note:clean(row.missing_note,600),archive:fixture?'':clean(row.archive,240),archive_sha256:fixture?'':validHash(row.archive_sha256),model_archive:fixture?'':clean(row.model_archive,240),model_sha256:fixture?'':validHash(row.model_sha256),images,docs:ds,urls,fixture});
  }
  return {rows,rejected};
 }
 function choose({primary,extra,fixture}){
  const p=Array.isArray(primary)?primary:[],e=Array.isArray(extra)?extra:[],real=normalize(p.concat(e));
  if(real.rows.length){
   const partial=normalize(p).rows.length===0&&normalize(e).rows.length>0;
   return {mode:partial?'partial':'local',rows:real.rows,rejected:real.rejected,reason:(partial?'仅提供扩展目录，基础目录未加载。':'已读取开发者提供的本地目录。')+' 仅显示实际输入记录；图像引用不等于本地文件存在或来源已核验。'+(real.rejected?' 已略去 '+real.rejected+' 条重复或无效记录。':'')};
  }
  const f=normalize(fixture,true);
  const reason=(p.length||e.length?'本地目录没有可读取的有效条目。':'未提供真实素材目录。')+' 当前仅显示明确标注的开发测试数据；没有真实美术图像、作者或授权证据。';
  return {mode:'fixture',rows:f.rows,rejected:real.rejected,reason};
 }
 const api={safeAsset,safeDoc,validHash,dimensions,normalize,choose};if(typeof module==='object'&&module.exports)module.exports=api;else g.AtlasInput=api;
})(globalThis);
