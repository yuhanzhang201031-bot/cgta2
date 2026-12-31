from pathlib import Path
import zipfile,hashlib,json,difflib
P=Path(__file__).resolve().parent;ROOT=P.parent
base=ROOT/'PA-1231-searchable-atlas/PA-156-民用美术原图检索与对照图鉴.zip'
D=json.loads((P/'extension-manifest.json').read_text())
assert hashlib.sha256(base.read_bytes()).hexdigest()==D['base_PA156']['sha256']
with zipfile.ZipFile(base) as z:
 v=z.read('viewer.js').decode();h=z.read('index.html').decode()
 for n,s in D['base_PA156']['selected_old_source_texts'].items():assert hashlib.sha256(z.read(n)).hexdigest()==s
orig=v
v=v.replace('const groups=', 'const groups=',1)
v=v.replace("if(!local(item.images[1].file))throw Error('invalid local image');", "const thumb=item.images[1]||item.images[0];\n    if(!thumb||!local(thumb.file))throw Error('invalid local image');")
v=v.replace("im.src=item.images[1].file;", "im.src=thumb.file;")
v=v.replace("for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));", "for(const b of modes){\n    b.disabled=b.dataset.mode==='b'&&row.images.length<2;\n    b.setAttribute('aria-disabled',String(b.disabled));\n    b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));\n   }")
old="""const image=row.images[i];if(!local(image.file))throw Error('invalid local image');let img=$('img-'+key),link=$('link-'+key),frame=$('frame-'+key);
    frame.hidden=state.mode!=='both'&&state.mode!==key;
    img.src=image.file;img.alt=row.title+' '+image.label+'；原始实际静态渲染图';img.width=image.dimensions[0];img.height=image.dimensions[1];"""
new="""const image=row.images[i];let img=$('img-'+key),link=$('link-'+key),frame=$('frame-'+key);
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
    img.src=image.file;img.alt=row.title+' '+image.label+'；原始实际静态渲染图';img.width=image.dimensions[0];img.height=image.dimensions[1];"""
assert old in v;v=v.replace(old,new)
v=v.replace("else g.AtlasViewer={mount};","else g.AtlasExpandedViewer={mount};")
assert v!=orig
(P/'viewer-extension.js').write_text(v)
(P/'viewer-extension.diff').write_text(''.join(difflib.unified_diff(orig.splitlines(keepends=True),v.splitlines(keepends=True),fromfile='PA156/viewer.js (original remains)',tofile='PA161/viewer-extension.js')))
# Only new file; old index.html remains. Minimal changed labels and loader references.
h=h.replace('<title>STILL LIBRARY · 民用美术图鉴</title>','<title>STILL LIBRARY · 民用美术图鉴扩展</title>')
h=h.replace('<link rel="stylesheet" href="style.css">','<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="extension.css">')
h=h.replace('A CURATED VISUAL INDEX / PA156','A CURATED VISUAL INDEX / PA156 + PA161')
h=h.replace('8件普通民用静态美术样本，16张原始实渲；近远档与修订前后分别标注。','原8件 + 扩展18件既有普通民用美术样例，共26件、48张真实原实渲；明确区分近远档、修订前后和缺少匹配B图的样例。仅有限选型，不覆盖全部归档。')
h=h.replace('<span>08 <small>素材样例</small></span><span>16 <small>真实原图</small></span>','<span>26 <small>素材样例</small></span><span>48 <small>真实原图</small></span>')
h=h.replace('id="img-b" alt="" decoding="async"></a><figcaption>', 'id="img-b" alt="" decoding="async"></a><div id="missing-b" class="missing-b" hidden role="status">本条暂无匹配 B 原图。</div><figcaption>')
h=h.replace('共8件既有独立普通民用静态艺术样本 · 来源清单 <a href="source-manifest.json">SHA与原档核验</a> · <a href="说明-验收.md">验收说明</a>','原8件+扩展18件已核普通民用静态艺术样例 · <a href="source-manifest.json">PA156原SHA清单</a> · <a href="extension-manifest.json">PA161扩展SHA核验</a> · <a href="PA161-使用说明.md">扩展使用及验收</a>')
h=h.replace('打开 images 里的16张原实渲','打开 images 里的原实渲')
oldloader='<script src="catalog.js"></script><script src="model.js"></script><script src="viewer.js"></script><script>AtlasViewer.mount(document,window,AtlasCatalog,AtlasModel);</script>'
newloader='<script src="catalog.js"></script><script src="catalog-extension.js"></script><script src="model.js"></script><script src="model-extension.js"></script><script src="viewer-extension.js"></script><script>AtlasExpandedViewer.mount(document,window,AtlasCatalog.concat(AtlasExtra),AtlasExpandedModel);</script>'
assert oldloader in h;h=h.replace(oldloader,newloader)
assert 'id="missing-b"' in h and '48张' in h
(P/'index-expanded.html').write_text(h)
print('viewer diff',len(list(difflib.unified_diff(orig.splitlines(),v.splitlines()))),'lines')
