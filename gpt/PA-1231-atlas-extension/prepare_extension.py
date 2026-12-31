from pathlib import Path
import json,csv,zipfile,hashlib
from PIL import Image
P=Path(__file__).resolve().parent;ROOT=P.parent
def sha(b):return hashlib.sha256(b).hexdigest()
ledger=list(csv.DictReader((ROOT/'PA-1231-complete-handoff-index/总包185卷分类索引.csv').open(encoding='utf-8-sig')))
byname={r['原文件名']:r for r in ledger}
assert len(byname)==185
oldhash='9d5c3cb3a63b969a0cd770dcc85101b0231f20369a11e34af541acfbaac696bc'
base=ROOT/'PA-1231-searchable-atlas/PA-156-民用美术原图检索与对照图鉴.zip'
assert sha(base.read_bytes())==oldhash
with zipfile.ZipFile(base) as z:
 assert z.testzip() is None
 oldcode=z.read('catalog.js').decode();i=oldcode.index('const rows=')+len('const rows=');j=oldcode.index(';if(typeof module',i);oldrows=json.loads(oldcode[i:j]);assert len(oldrows)==8
 old_files={n:sha(z.read(n)) for n in ['index.html','catalog.js','model.js','viewer.js','style.css']}
# The same exact scope is within the prior locally verifiable 181/185 ledger. Never infer unsupplied rows of the later overall 187-archive set.
KIT='https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d'
CC0='https://creativecommons.org/publicdomain/zero/1.0/'
PH='https://polyhaven.com/license'
CCBY='https://creativecommons.org/licenses/by/4.0/'
ASIA='https://github.com/PandhuWibowo/asia-3d-assets/tree/419f32d33dd282a3089bdccfa6903048d2441571'
def city(id,title,en,code,archive,imgs,kind,status,note,component,docs):
 return dict(id=id,category='city',title=title,english=en,code=code,archive=archive,imgs=imgs,kind=kind,status=status,note=note,tags='城市 建筑 民用 建筑外观 窗洞 '+title+' '+en+' building architecture lod',credit='主体是项目原创普通民用艺术；原 '+component+' by Kayque Rotondo、Cláudia Dias Roxinol / Kit Cidade Low Poly，CC0 1.0。仅按外观构图调整位置、比例；原许可与作者保留，并不把整栋原创艺术一律视为CC0。',urls=[KIT,CC0],docs=docs)
plans=[
city('foldlight','折光里','Foldlight','PA7-v2','PA-7-v2-Foldlight.zip',[('day/renders/Foldlight-near-full.png','A · 原近档白天'),('day/renders/Foldlight-far-full.png','B · 修订远档白天')],'近远匹配机位','远档修订候选','原折光双塔近档保留，远档优先v2。两张均原同机位白天，不是额外新楼；无运行时性能证据。','自行车架 bicicletario',['修订报告.md','搜索与授权.md','source/LICENSE','source/CITATION.cff']),
city('arcstep','弧汀','Arcstep','PA11-v2','PA-11-v2-Arcstep.zip',[('renders/Arcstep-near-full.png','A · 原近档'),('renders/Arcstep-far-full.png','B · 修订远档')],'近远匹配机位','远档修订候选','同一办公造型两档。PA11-v2修订远档幕墙和屋冠，原近档不变；仅静态验证。','街具（具体原件见原来源）',['修订说明.md','来源与检索.md','sources/LICENSE-CC0.txt','sources/CITATION.cff']),
city('oriel','锌窗庭','Oriel Court','PA38','PA-38-OrielCourt.zip',[('01-Near-day.jpg','A · 原近档'),('02-Far-day.jpg','B · 原远档/建议作中档')],'同机位原两档','保留原近中','原近和中档保留；PA104另有更远档，但这两张证据仅对应原两档，不拿不同档当另一栋楼。','街灯 poste_luz',['README.md','LICENSE.txt','sources/LICENSE','sources/CITATION.cff']),
city('helioarc','日弧','HelioArc','PA43','PA-43-HelioArc.zip',[('01-Near-day.jpg','A · 原近档'),('02-Far-day.jpg','B · 原远档')],'近远匹配机位','较重静态候选','双翼造型两档面数较重，PA46另有远档补件；本图仅原两档。不称已具密集楼群性能。','街具 bebedouro',['README.md','LICENSE.txt','sources/LICENSE','sources/CITATION.cff']),
city('sora','空庭','Sora Court','PA59-v2','PA-59-v2-SoraCourt.zip',[('03-Unchanged-near-night.jpg','A · 原近档夜色'),('04-Revised-far-night.jpg','B · 修订远档夜色')],'暮色同机位近远','远档修订候选','原近档精度保持，夜窗亮度修订后远档；可选小角补件不默认叠加，不重复计新楼。','盆栽 vaso_planta 与长椅 banco_praca',['README.md','LICENSE.txt','sources/LICENSE','sources/CITATION.cff']),
city('verde','青折角','Verde Corner','PA122','PA122-青折角L形混合用途楼.zip',[('renders/VerdeCorner-near-day.png','A · 原近档'),('renders/VerdeCorner-far-day.png','B · 原远档/中档候选')],'近远匹配机位','原两档候选','开放L造型与错落退台。PA132为同一楼的更远档，不与原两档重复计算；此处仅原件近、中显示。','长椅 banco_praca 与盆栽 vaso_planta',['说明.md','来源与筛选.md','LICENSE.txt','sources/LICENSE','sources/CITATION.cff']),
city('library','潮汐图书馆','Tidemark Library','PA-library','PA-1231-潮汐图书馆.zip',[('renders/01-day.jpg','A · 同机位白天'),('renders/02-evening.jpg','B · 同机位暮色')],'同机位昼暮（非LOD）','独立民用外观','原创多层退台图书馆外观。这里只比较两种艺术光照，不误称近/远或真实可进入内部。','自行车架 bicicletario',['说明.md','来源与许可.md','source/LICENSE','source/CITATION.cff']),
city('prism','棱镜塔','Prism Tower','PA30','PA-30-PrismTower.zip',[('renders/Prism-near-day.png','A · 原近档'),('renders/Prism-far-day.png','B · 原远档')],'同机位近远','静态候选','不同切角三棱体与窗带，两档原静态作品。没有真实运行或新楼统计。','盆栽 vaso_planta',['来源与筛选.md','sources/LICENSE','sources/CITATION.cff']),
dict(id='slate',category='nature',title='薄霜石针',english='Slate Needle',code='PA94',archive='PA-94-Slate-Needle-medium-sculpture.zip',imgs=[('A-full.jpg','A · 原雕塑同机位'),('B-full.jpg','B · 中远简化同机位')],kind='原雕塑与中远档',status='中远静态候选',tags='自然 冬山 山脊 岩石 雪 雪峰 hill mountain snow rock ridge',note='同一冬景雕塑减面，PA100破脊是另选形态而非第二个资产。保留原PA61/v2近景及材质；不当作真实山体或完整地图。',credit='PA61原雕塑艺术为项目原创。原CC0摄影纹理 Rob Tuytel / Poly Haven（Snow 02、Aerial Rocks 02等），岩饰 Kless Gyzen / Rock Moss Set 01；原云天许可延续，具体源与修改见原档。',urls=['https://polyhaven.com/a/snow_02','https://polyhaven.com/a/aerial_rocks_02','https://polyhaven.com/a/rock_moss_set_01',PH],docs=['README.md','prior-SOURCES.md']),
dict(id='ochre',category='nature',title='赭滩',english='Ochre Hollow',code='PA105 / PA127',archive='PA-127-Ochre-Hollow-dry-margin.zip',model='PA-105-Ochre-Hollow-arid-art.zip',imgs=[('close-before.jpg','A · 原接地修订近图'),('close-after.jpg','B · 枯草过渡补件近图')],kind='同一雕塑局部前后',status='条件静态小样',tags='自然 干裂泥 土 岩片 植被 旱坡 dry dirt rocks grass arid',note='原PA105独立雕塑造型，PA113接地后只在一个过渡小区增加以前PA119合法枯草与矮灌。PA127为同一原场景，不重复计新模型、不能当完整地貌。',credit='原土坡雕塑、岩饰构图为项目艺术；既有 CC0 Poly Haven Grass Medium 02（Rico Cilliers）/ Wild Rooibos（James Ray Cock、Jenelle van Heerden）及原岩、泥等素材，许可按原作者文档。',urls=['https://polyhaven.com/a/grass_medium_02','https://polyhaven.com/a/wild_rooibos_bush',PH],docs=['README.md','prior-plant-SOURCES.md']),
dict(id='amber',category='nature',title='琥珀草径',english='Amber Path',code='PA51-v2',archive='PA-51-v2-Amber-Path-LOD-review.zip',model='PA-51-v2-Amber-Path-LOD-source.zip',imgs=[('review/day-before.jpg','A · 原草径白天'),('review/day-after.jpg','B · 静态LOD修订白天')],kind='同固定机位前后',status='既有小景观候选',tags='自然 草坡 小路 草径 植被 灌木 path autumn grass landscape',note='PA51-v2可编辑源为实际艺术资产，review ZIP仅承载同机位证据；不把审计卷当模型。两图保留原场景，非运行时FPS。',credit='景观构图原创；Rico Cilliers草与灌丛、Kless Gyzen岩饰、Charlotte Baglioni草地、Rob Tuytel砾石、James Ray Cock与Jenelle van Heerden枯灌等Poly Haven CC0原素材，依各原作者源。',urls=['https://polyhaven.com/a/grass_medium_02','https://polyhaven.com/a/gravel_ground_01','https://polyhaven.com/a/wild_rooibos_bush',PH],docs=['README.md','SOURCES.md','background-sources.md']),
dict(id='creek',category='nature',title='溪畔花境',english='Creek Garden',code='PA56',archive='PA56-CreekGarden-LOD-v2.zip',model='PA-1231-Greenery-CreekGarden.zip',imgs=[('before-L0.jpg','A · 保留原近档'),('after-L2.jpg','B · 叶簇修订远档')],kind='同机位近档与修订远档',status='远档静态候选',tags='自然 树 花境 花草 花圃 植被 三冠形 tree garden foliage leaves',note='既有三种不同冠形共享组的原近和修订远档，原近字节不变；不单独重复计树形、修订档或贴图。',credit='枝干、叶簇排布、草花和种植床原创；Daniel Greenheck / EZ Tree（MIT）原叶簇两纹理及 ambientCG Bark001（CC0 1.0）树皮，保持版权与MIT文本。没有采用作者整树。',urls=['https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457','https://ambientcg.com/view?id=Bark001',CC0],docs=['README.md','licenses/来源.md','licenses/EZ-Tree-MIT.txt','licenses/Foliage-and-bark-policy.md','licenses/上游纹理SHA256.txt']),
dict(id='fir',category='nature',title='普通针叶冷杉',english='Evergreen Fir',code='PA123',archive='PA123-Fir-AuthorLOD.zip',imgs=[('01-LOD0-whole.jpg','A · 原作者LOD0'),('02-LOD2-same-whole.jpg','B · 原作者LOD2同机位')],kind='原作者两档原实渲',status='授权静态候选',tags='自然 树 冷杉 针叶 森林 fir evergreen conifer foliage',note='原作者同一普通针叶造型的实际原LOD0与LOD2，嵌入原图而非新树形。PA131属于该树的一处摆放，不另计。',credit='“Realistic fir trees pack (LODS, gameready)”中的Christmas tree 2 by LOLIPOP (@lolipop_1707)，CC BY4.0；原几何/UV/图保留，GLB嵌图。展示地面 Forest Leaves 02 by Rob Tuytel，Poly Haven CC0，不属于树模型。',urls=['https://sketchfab.com/3d-models/realistic-fir-trees-pack-lods-gameready-f58e8b6d733e4b0586e5b7db847b89e7','https://github.com/milnet01/Vestige/tree/8eb6f5deb43ef94384571f6e690d36f7ee43c0e2/assets/models/nature/gameready/fir',CCBY,'https://polyhaven.com/a/forest_leaves_02'],docs=['SEARCH-AND-LICENSE.md','source-proof/Vestige-ASSET_LICENSES.md','source-proof/sketchfab-author-api.json']),
dict(id='redwood',category='vehicle',title='红木停放自行车',english='Redwood Parked Bicycle',code='PA53-03',archive='PA-1231-PA53-04-CycleStand-and-visual-evidence.zip',model='PA-1231-PA53-03-Redwood-Parked-Bicycle.zip',imgs=[('render/02-bicycle.jpg','A · 原独立自行车实渲')],kind='单张原主体实渲',status='静态民用外观',tags='民用车辆 自行车 街边 轮胎 停放架 bicycle bike parked vehicle',note='对应独立PA53-03自行车模型。摄影证据卷04的这张主角是自行车，其他共景车图不冒称同物B匹配图。原近远档存在但本扩展没有可确认匹配B原图。',credit='Asia 3D Assets by PandhuWibowo，CC BY4.0。改编静态车架外观与地面位置、微纹及轮胎外观；配套停车架 Kit Cidade Low Poly 作者 Kayque Rotondo、Cláudia Dias Roxinol CC0；摄影背景原件的独立署名见完整原文。',urls=[ASIA,CCBY,KIT,CC0],docs=['先看这里.md','来源与检索.md','sources/asia-LICENSE','sources/asia-CREDITS.md','sources/LICENSE','sources/CITATION.cff','sources/stage-civic-来源.md']),
dict(id='sage',category='vehicle',title='米青小客厢车',english='Sage Cream Microvan',code='PA60 V2 / PA144',archive='PA-1231-PA144-小客厢车后窗诊断与保守近档.zip',model='PA-1231-PA60-02a-Sage-Cream-Microvan-GLB-V2.zip',imgs=[('renders/before-front.png','A · 原近档（优先保留）'),('renders/light-front.png','B · 保守轻近档试验')],kind='同机位原近与条件候选',status='B仅条件试验',tags='民用车辆 小客厢车 微型面包车 车窗 车辆 microvan minivan sage vehicle',note='PA144原后窗浅块诊断为原造型透背景，不伪造贴纸；首稿A拒收。此B为保守独立候选，原近远档保留不覆盖。',credit='Asia 3D Assets by PandhuWibowo，CC BY 4.0；原PA60 V2外观去标识和颜色变化，PA144保守近档B只做有限减面；保留原作者和变更记录。',urls=[ASIA,CCBY],docs=['来源与结论.md','asia-LICENSE','asia-CREDITS.md']),
dict(id='northmere',category='vehicle',title='北汀民用客厢',english='Northmere Coach',code='PA78',archive='PA-78-北汀民用客车外观.zip',imgs=[('01-day-near.png','A · 白天原实渲')],kind='单张原实渲',status='仅中远景条件',tags='民用车辆 旅游 客车 车厢 火车 train coach carriage rail',note='原创无现实品牌的单节普通客厢静态外壳，不是PA66风格化旅游列车。原包另一图为相反角度暮色，不作为匹配B。只中远景，不含线路/运行。',credit='单节非品牌普通民用静态外观为项目原创；旧PA75 GitHub筛选负结果后自行建模。未从其他作者复制车辆整件，原说明保留。',urls=[],docs=['说明-验收.md','PA75-此前筛选说明.md']),
dict(id='ferry',category='vehicle',title='澄穹民用观光渡船',english='Oriel Passenger Ferry',code='PA87',archive='PA-87-澄穹民用观光渡船.zip',imgs=[('01-day.png','A · 白天原实渲')],kind='单张原实渲',status='中景条件外观',tags='民用车辆 渡轮 客船 观光船 水面 ferry boat passenger',note='原创普通非品牌静态观光船外壳，既有双档未得到匹配近远照片；原日图清楚，另一暮色角度不冒称匹配B。仅中景条件、无航线导航或船舶功能。',credit='普通民用观光船非品牌静态造型为项目原创；许可筛选说明保留，未复制未经授权的船体。',urls=[],docs=['说明-验收.md','许可筛选.md']),
dict(id='balak',category='vehicle',title='Balák民用小飞机',english='Balák Small Airplane',code='PA102',archive='PA-102-Balak民用小飞机静态外观.zip',imgs=[('02-far.png','A · 远处外观原实渲')],kind='单张远景原实渲',status='仅风格化极远景',tags='普通民用 小飞机 非武装 静态外观 飞机 高翼 Balak airplane civilian aircraft',note='明确低面风格化普通民用外壳，不满足近景写实。两个原图使用不同近远相机，故本扩展仅选择远景原图，不伪造同机位B。不能飞、没有工程或控制功能。',credit='Small Airplane by Vojtěch Balák，CC BY 3.0。原作品许可保留；仅统一静态视觉尺度、配色、反光、微倒角等外观修改。',urls=['https://poly.pizza/m/7cvx6ex-xfL','https://creativecommons.org/licenses/by/3.0/'],docs=['说明-验收.md','许可及筛选.md','metadata/FlightBench-aircraft-LICENSE.md'])
]
assert len(plans)==18 and len({p['id'] for p in plans})==18 and not ({p['id'] for p in plans}&{p['id'] for p in oldrows})
assert not ({p['title'] for p in plans}&{p['title'] for p in oldrows})
# Each source archive is pinned from the verified ledger. Separate image evidence and model base as needed.
(P/'images').mkdir(exist_ok=True);(P/'credits').mkdir(exist_ok=True)
verified={};copies=[];rows=[]
def readarchive(name):
 if name in verified:return ROOT/verified[name]['relative_path']
 r=byname[name];rel=r['相对目录'];p=ROOT/rel;b=p.read_bytes();h=sha(b);assert h==r['SHA256'] and len(b)==int(r['精确字节']),(name,h)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None and len(z.namelist())==int(r['成员数'])
 verified[name]={'archive':name,'relative_path':rel,'sha256':h,'bytes':len(b),'members':int(r['成员数'])}
 return p
# Consult selection/provenance guides, never count them as assets.
guidefiles=['PA84-120卷终版民用美术选型交接.zip','PA111-147卷晚间冻结增量选型交接.zip','PA-145-Scenic-Art-Selection.zip','PA-1231-PA125-三车只读静态选型验收.zip','PA-147-视觉候选交接选择页.zip']
guideproof=[]
for n in guidefiles:
 q=readarchive(n);guideproof.append(verified[n])
q=ROOT/'PA-148-highrise-final/PA148-晚间高楼精简最终选型.zip';h='b0455649cce419d041e8e46772f8adeb5acf9a57d0a2faa574ae78526b12e01b';assert sha(q.read_bytes())==h
with zipfile.ZipFile(q) as z:assert z.testzip() is None;guideproof.append({'archive':q.name,'sha256':h,'bytes':q.stat().st_size,'members':len(z.namelist())})
for src in plans:
 p=readarchive(src['archive'])
 modelname=src.get('model',src['archive']);basep=readarchive(modelname)
 r={k:v for k,v in src.items() if k not in ('imgs','docs','model')};r['archive_sha256']=verified[src['archive']]['sha256'];r['model_archive']=modelname;r['model_sha256']=verified[modelname]['sha256'];r['images']=[];r['docs']=[]
 with zipfile.ZipFile(p) as z:
  for i,(n,l) in enumerate(src['imgs']):
   f=f"images/pa161-{src['id']}-{'a' if i==0 else 'b'}{Path(n).suffix.lower()}";b=z.read(n);(P/f).write_bytes(b)
   with Image.open(P/f) as im:sz=list(im.size);im.verify()
   h=sha(b);assert sha((P/f).read_bytes())==h
   r['images'].append({'file':f,'member':n,'label':l,'sha256':h,'bytes':len(b),'dimensions':sz})
   copies.append({'archive':p.name,'member':n,'local':f,'sha256':h,'bytes':len(b),'role':'existing actual static render','dimensions':sz})
  docs=list(src['docs'])
  if src['id']=='redwood':
   docs +=[n for n in z.namelist() if n.startswith('stage-licenses/') and not n.endswith('/') and n not in docs and n.lower().endswith(('.md','.txt','.json','.cff'))]
  for n in docs:
   f=f"credits/pa161-{src['id']}/evidence/{n}";b=z.read(n);p2=P/f;p2.parent.mkdir(parents=True,exist_ok=True);p2.write_bytes(b);h=sha(b)
   copies.append({'archive':p.name,'member':n,'local':f,'sha256':h,'bytes':len(b),'role':'original licence/report documentation'});r['docs'].append({'local':f,'member':n,'sha256':h})
 if modelname!=src['archive']:
  # Keep actual model package's principal small source/licence text, never binary.
  with zipfile.ZipFile(basep) as z:
   for n in z.namelist():
    nlow=n.lower();name=Path(n).name.lower()
    if n.count('/')>1 or n.endswith('/') or not (nlow.endswith(('.md','.txt','.cff')) or name in ('license','source-license','asia-license')):continue
    if not any(k in nlow for k in ('许可','来源','license','credits','citation','readme','说明','先看')):continue
    f=f"credits/pa161-{src['id']}/model/{n}";b=z.read(n);p2=P/f;p2.parent.mkdir(parents=True,exist_ok=True);p2.write_bytes(b);h=sha(b)
    copies.append({'archive':basep.name,'member':n,'local':f,'sha256':h,'bytes':len(b),'role':'actual model source / licence documentation'});r['docs'].append({'local':f,'member':'模型原包 / '+n,'sha256':h})
 if len(r['images'])==2:assert r['images'][0]['dimensions']==r['images'][1]['dimensions'],(src['id'],r['images'])
 else:r['missing_note']='没有在已核原档中选择到与 A 匹配的第二实渲。保留原图，不用其他角度、重复图或生成图补位。'
 rows.append(r)
assert len(rows)==18 and len({i['sha256'] for r in rows for i in r['images']})==sum(len(r['images']) for r in rows)
(P/'catalog-extension.js').write_text('/* PA161 data-only extension; original catalogue remains unchanged. */\n(function(g){const rows='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object"&&module.exports)module.exports=rows;else g.AtlasExtra=rows;})(globalThis);\n')
(P/'extension-manifest.json').write_text(json.dumps({'scope':'18 distinct existing ordinary civilian art identities/groups; no new geometry/render; no game or public IDs','base_PA156':{'archive':base.name,'sha256':oldhash,'selected_old_source_texts':old_files,'old_entries':len(oldrows)},'previous_guides_read_only':guideproof,'actual_verified_source_archives':list(verified.values()),'copied_members':copies,'catalogue_identity_count':len(rows),'existing_raster_count':sum(len(r['images']) for r in rows),'missing_B_count':sum(len(r['images'])==1 for r in rows),'identity_scene_note':'All selected entries are from visible prior 181/185 verified list; no inference about missing latest 187 ledger. Extra source guides are reference only.'},ensure_ascii=False,indent=2))
print('new records',len(rows),'images',sum(len(r['images']) for r in rows),'single',sum(len(r['images'])==1 for r in rows),'copies bytes',sum(x['bytes'] for x in copies),'source archives including guide',len(verified))
