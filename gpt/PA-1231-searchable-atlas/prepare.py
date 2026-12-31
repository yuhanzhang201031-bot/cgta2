from pathlib import Path
import hashlib,json,zipfile,shutil
from PIL import Image
P=Path(__file__).resolve().parent;ROOT=P.parent
def sha(b):return hashlib.sha256(b).hexdigest()
plan=[
 dict(id='sable',category='city',title='铜砂里',english='Sable Switch',code='PA115',kind='近远档原实渲',status='静态候选',tags='建筑 高楼 住宅 商铺 阳台 深窗 highrise building apartment lod',folder='PA-115-SableSwitch',sha='86a6f29305f1e1f89b8846194476d75d1508cb21763c4aed55647dbbb879b5ad',
      images=[('renders/SableSwitch-near-day.png','A · 近档 LOD0'),('renders/SableSwitch-far-day.png','B · 远档 LOD1')],
      note='同一机位白天近/远外观，独立窄高住宅与首层门厅。远档保留主要窗洞、阳台和屋顶轮廓；仅静态艺术，不代表动态切换、完整建筑内部或运行性能。',
      credit='主体为项目原创普通民用艺术；入口盆栽：Kayque Rotondo、Cláudia Dias Roxinol / Kit Cidade Low Poly，CC0 1.0。仅摆放和比例调整；原作者及版权记录保留。',
      urls=['https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/vaso_planta.glb','https://creativecommons.org/publicdomain/zero/1.0/'],
      docs=['说明.md','来源与筛选.md','LICENSE.txt','sources/CITATION.cff']),
 dict(id='cascade',category='city',title='级翠庭',english='Cascade Gardens',code='PA29-v2',kind='近档与修订更远档',status='更远档有条件',tags='建筑 居住 退台 花园 露台 植物 garden terrace highrise residential lod',folder='PA-1231-cascade-v2',sha='5c1c473271af0ea51554f169220530996857901c305d0df70292190e3a30526d',
      images=[('renders/LOD0-day.png','A · 原近档 LOD0'),('renders/LOD2-day.png','B · 修订更远档 LOD2')],
      note='同机位白天真实导入渲染。PA29-v2保留原近档字节，修订中远档铺装、格栅与绿化等，仍只建议按远景选用；动态远近切换未验。',
      credit='原创阶梯住宅外观；入口盆栽：Kayque Rotondo、Cláudia Dias Roxinol / Kit Cidade Low Poly，CC0 1.0。只调整比例/位置，远档去掉小盆栽；原PA29许可保持。',
      urls=['https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/vaso_planta.glb','https://creativecommons.org/publicdomain/zero/1.0/'],
      docs=['说明.md','前后对比.md','原版来源与许可.md','source/LICENSE','source/CITATION.cff']),
 dict(id='vesper',category='city',title='暮星酒店',english='Vesper Hotel',code='PA141',kind='远档夜窗前后',status='局部修订候选',tags='建筑 酒店 高楼 夜景 夜窗 窗框 hotel art deco dusk facade windows',folder='PA-141-Vesper-window',sha='3fca0265eba94a58005f46777fb1a94a140b1d9c8b6a410cd6e331b1a2bf40cf',
      images=[('renders/Vesper-old-dusk.png','A · 原远档夜景'),('renders/Vesper-new-dusk.png','B · 修订远档夜景')],
      note='固定暮色机位同一栋酒店的远档窗框与窗台修订，原近档保持；不叠放两版，不是另一栋新楼或夜间自动系统。',
      credit='主体为项目原创；门厅 Buriti palm：Kayque Rotondo、Cláudia Dias Roxinol / Kit Cidade Low Poly，CC0 1.0；只缩放和摆放。原许可及近远静态修订说明保留。',
      urls=['https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/vegetacao/buriti.glb','https://creativecommons.org/publicdomain/zero/1.0/'],
      docs=['修订与选用.md','rights/来源和鸣谢.md','rights/licenses__LICENSE','rights/licenses__CITATION.cff']),
 dict(id='tideline',category='city',title='潮线鱼市侧墙',english='Tideline Sidewall',code='PA129',kind='同机位外饰前后',status='可撤回局部补件',tags='城市 商铺 木板 木纹 沿街 滨水 鱼市 market timber storefront before after',folder='PA-1231-market-side',sha='e18a549e00b858e07b2795311339820e89baa2af46c8a541591ea5e58d39fa4c',
      images=[('01-before-exact.png','A · 原平面侧墙'),('02-after-same-camera.png','B · 木板与边饰候选')],
      note='同一固定景别的装饰侧墙修订，保留原建筑、静邮、街面及背景。原场景外链需PA142复原说明，补件不覆盖整店，不算新楼。',
      credit='潮线鱼市原创艺术及原木纹受原包项目使用/修改/商用/再分发许可。既有场景含CC0道具、Poly Haven桌椅/岩面及原树等；如涉及CC BY4.0 枫树 LOLIPOP (@lolipop_1707)、EZ Tree Daniel Greenheck MIT，必须保留各原作者署名、许可及修改说明；详见原场景继承版权。',
      urls=['https://github.com/kayquer/kit-cidade-lowpoly','https://polyhaven.com/license','https://creativecommons.org/licenses/by/4.0/'],
      docs=['说明-验收.md','credits/Tideline-LICENSE.txt','credits/Tideline-原许可和来源.md','credits/PA63-来源与许可.md','credits/PA63-inherited/PA54-来源与许可.md','credits/PA63-inherited/PA54-v2-来源与许可.md','credits/PA63-inherited/PA54/Foliage-and-bark-policy.md','credits/PA63-inherited/PA54/EZ-Tree-MIT.txt','credits/PA63-inherited/CC0-1.0.txt','credits/PA109/CC0-1.0.txt','credits/PA109/许可及筛选.md']),
 dict(id='northglass',category='nature',title='北璃岬海面',english='Northglass Cape',code='PA79',kind='同机位水面前后',status='静态美术候选',tags='自然 海浪 海天 岩崖 海水 水纹 海岸 ocean sea coast cliff water landscape',folder='PA-79-sea-polish',sha='85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032',
      images=[('day-before.jpg','A · 旧海天衔接'),('day-final.jpg','B · 静态海面修订')],
      note='同一白天艺术摄影机，调整海天色层与可见水纹反光。仍为已有虚构普通景观的显示艺术；不是实际水动力/天气/地图或物理。',
      credit='原扫描与HDR：Rob Tuytel、Rico Cilliers、Amal Kumar、Greg Zaal、Jarod Guest / Poly Haven CC0 1.0；海面色层、水纹、构图为项目原创装饰变化。具体资产及修改详见SOURCES原文。',
      urls=['https://polyhaven.com/a/coastal_cliff_01','https://polyhaven.com/a/coastal_cliff_02','https://polyhaven.com/a/rocky_terrain_02','https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky','https://polyhaven.com/license'],
      docs=['README.md','SOURCES.md','sources.json','sky-sources.json']),
 dict(id='oak',category='nature',title='宽冠橡树',english='Oak Tree',code='PA138',kind='原作者与自制远档',status='仅远景条件',tags='自然 树 木 植被 森林 宽冠 树根 oak tree vegetation foliage lod',folder='PA138-wide-oak',sha='e0569f138d97f154d3cec0c6a69b8e40c38accbfcb4249dc616d69f318243ed5',
      images=[('03-original-distant-camera.jpg','A · 原作者同远机位'),('04-distant-LOD-same-camera.jpg','B · 自制远档同机位')],
      note='同一远处摄影机。只精简原树干，保留原树叶/图像/边界。原512px贴图和大叶片卡不满足精细近景要求；只远景静态备选，不能看成两个树种。',
      credit='“Oak Tree” by vinish.dev，CC BY 4.0 International。远档修改树干几何，树叶与原图保留；原作者未认可此候选。展示地面 Forest Leaves 02 by Rob Tuytel / Poly Haven CC0 1.0，不属于树的GLB。',
      urls=['https://vinish.dev/free-3d-models/trees','https://models.vinish.dev/trees/oak-tree.glb','https://creativecommons.org/licenses/by/4.0/','https://polyhaven.com/a/forest_leaves_02'],
      docs=['README.md','source-credit-excerpt.md','license-source-verification.json']),
 dict(id='bus',category='vehicle',title='海青城市公交',english='Harbor Teal City Bus',code='PA136',kind='同远档外观前后',status='远档补件候选',tags='民用车辆 公交 交通外观 轮胎 保险杠 前灯 bus vehicle distant lod',folder='PA-1231-bus-far-repair',sha='9e44568512fc554da990b48a605fa5a95988c6fa66c8b8523bf7ee5de2129e5b',
      images=[('renders/old-front.png','A · 原远档'),('renders/new-front.png','B · 修订远档')],
      note='同远档固定前侧机位。轮拱装饰遮挡和前色带外观有改良；原PA76近档不变，远档仍非近景高精模型或真实车辆控制。',
      credit='Asia 3D Assets by PandhuWibowo，CC BY 4.0。原PA60改中性色/去标识及统一静态外观，PA136仅改三处远档装饰；保留作者、改动和许可，不暗示原作者认可。',
      urls=['https://github.com/PandhuWibowo/asia-3d-assets/blob/419f32d33dd282a3089bdccfa6903048d2441571/assets/vehicles/city_bus/city_bus_lod1.glb','https://creativecommons.org/licenses/by/4.0/'],
      docs=['替换与验证.md','asia-LICENSE','asia-CREDITS.md']),
 dict(id='van',category='vehicle',title='灰石厢式车',english='Slate Parcel',code='PA116',kind='近远档匹配机位',status='静态候选',tags='民用车辆 厢式车 高顶 封闭货厢 车灯 轮毂 van vehicle cargo static lod',folder='PA-1231-cargo-van',sha='5ffc018a73ac119c3f5c9b3610f1763432d80d078469d2aefe0dbdc3199bcdd9',
      images=[('renders/near-front.png','A · 近档 LOD0'),('renders/far-front.png','B · 远档 LOD1')],
      note='同固定前侧机位，作者近/中原模型经独立普通民用外观处理成为近远两个档，保留可见门缝/轮廓；不含驾驶、运输功能或真实车型品牌。',
      credit='“Panel van, high roof (Blender; liveries)” by Patrick Li / BrandeisPatrick/web-engine，©2026 Patrick Li，MIT 模型级许可。修改：解码、对齐、平展节点、移除不可见内舱、无品牌淡灰色与自制粗糙纹理。原MIT许可和模型证据随附。',
      urls=['https://github.com/BrandeisPatrick/web-engine/blob/3cb77b2e699821339abc473d245746fb81a2fb68/docs/ASSETS.md#L50','https://github.com/BrandeisPatrick/web-engine/blob/3cb77b2e699821339abc473d245746fb81a2fb68/LICENSE'],
      docs=['交付说明.md','来源与检索.md','asset-license-evidence.txt','upstream-refs.txt','sources/LICENSE'])
]
old=[('PA-62-cinematic-gallery','4e32e680ae30f50cedde35cc4ed128f03a80f9cb52fd7ef1b30993b718804e2f'),('PA-145-scenic-selection','0677706dc0d7a076a7c2fd1c7dc278e9d2413fa0a78cf5787d5f92885b861bb3'),('PA-148-highrise-final','b0455649cce419d041e8e46772f8adeb5acf9a57d0a2faa574ae78526b12e01b'),('PA-1231-interface-selection','cc8d92e90014afb0a5d7431091a8132af11f73edce54947ccba1693ee9127099')]
(P/'images').mkdir(exist_ok=True);(P/'credits').mkdir(exist_ok=True)
records=[];copies=[];verified=[];oldverify=[]
for folder,h in old:
 q=next((ROOT/folder).glob('*.zip'))
 assert sha(q.read_bytes())==h
 with zipfile.ZipFile(q) as z:assert z.testzip() is None;oldverify.append({'archive':q.name,'sha256':h,'bytes':q.stat().st_size,'members':len(z.namelist())})
for src in plan:
 q=next((ROOT/src['folder']).glob('*.zip'))
 assert sha(q.read_bytes())==src['sha'],q
 with zipfile.ZipFile(q) as z:
  assert z.testzip() is None
  verified.append({'archive':q.name,'bytes':q.stat().st_size,'sha256':src['sha'],'members':len(z.namelist())})
  r={k:v for k,v in src.items() if k not in ['folder','sha','images','docs']};r['archive']=q.name;r['archive_sha256']=src['sha'];r['images']=[];r['docs']=[]
  for i,(n,title) in enumerate(src['images']):
   local=f"images/{src['id']}-{'a' if i==0 else 'b'}{Path(n).suffix.lower()}";b=z.read(n);(P/local).write_bytes(b)
   with Image.open(P/local) as im:sz=list(im.size);im.verify()
   h=sha(b);assert h==sha((P/local).read_bytes())
   row={'file':local,'member':n,'label':title,'sha256':h,'bytes':len(b),'dimensions':sz}
   copies.append({'archive':q.name,'member':n,'local':local,'sha256':h,'bytes':len(b),'role':'original actual render','dimensions':sz})
   r['images'].append(row)
  docs=list(src['docs'])
  if src['id']=='tideline':
   # Full inherited small text credits for the many background assets in its actual matched photograph.
   docs+= [n for n in z.namelist() if n.startswith('credits/') and not n.endswith('/') and n not in docs and (n.lower().endswith(('.md','.txt','.cff','.json')) or Path(n).name.upper().startswith('LICENSE'))]
  for i,n in enumerate(docs):
   local=f"credits/{src['id']}/{n}";b=z.read(n);dst=P/local;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(b)
   h=sha(b);assert h==sha(dst.read_bytes())
   copies.append({'archive':q.name,'member':n,'local':local,'sha256':h,'bytes':len(b),'role':'original rights / report text'})
   r['docs'].append({'local':local,'member':n,'sha256':h})
  records.append(r)
assert len(records)==8 and sum(len(x['images']) for x in records)==16
for r in records:
 assert r['images'][0]['dimensions']==r['images'][1]['dimensions'],(r['id'],r['images'])
# Data uses only local paths, URLs as selectable text; no loading external sites.
(P/'catalog.js').write_text('/* Exact source-raster references and author notices. */\n(function(g){const rows='+json.dumps(records,ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object"&&module.exports)module.exports=rows;else g.AtlasCatalog=rows;})(globalThis);\n')
(P/'source-manifest.json').write_text(json.dumps({'scope':'8 civilian static art samples / 16 existing actual raster renders, no new model or image','source_archives':verified,'prior_design_archives_read_only':oldverify,'copied_members':copies},ensure_ascii=False,indent=2))
print('8 samples /16 actual rasters, selected docs',sum(len(x['docs']) for x in records),'total extracted bytes',sum(x['bytes'] for x in copies))
