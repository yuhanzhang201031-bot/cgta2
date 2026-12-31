from pathlib import Path
import csv,json,hashlib,zipfile
from PIL import Image,ImageDraw,ImageFont,ImageOps
o=Path(__file__).resolve().parent.parent;root=o.parent
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1<<22),b''):h.update(b)
 return h.hexdigest()
def js(d,n='QA.json'):return json.loads((root/d/n).read_text())
# Every record is an existing archive, not newly made. License column describes the reused original third-party sources.
items=[
('PA37-v2','PA-37-v2-water/PA-37-v2-Water.zip','f05b9d43957949d0413c08fef256558e4202c3fa3a83a049645c176cba02aa45','A','早期原件；水面艺术纹理候选','CC0 岩壁/地表/HDR；原创水面静态色/纹','PA79美术底稿；保留对照'),
('PA79','PA-79-sea-polish/PA-79-Northglass-Cape-sea-polish.zip','85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032','A','优先；静态水面材质、艺术海天连接','CC0 岩壁/地表/HDR；原创水面材质修订','可编辑完整Blend；日/阴需设置对应World节点；非GLB'),
('PA86','PA-86-summer-sky/PA-86-Northglass-Cape-summer-sky.zip','3640a334d6ffc00a6deed81d3523151b05d865b0fc81836650e30a487917e6ef','A,B','可选；夏日摄影构图World','CC0 Greg Zaal/Jarod Guest HDR；原创相机构图','继承PA79；仅相机可见World，石/海材质不变'),
('PA90','PA-90-portable-sky/PA-90-Summer-Sky-visual-board.zip','35a2fd5362e6bffb9aa6a1ad620698ee752007998c083eb00566ba5135fd62e5','B','优先作显示背景；独立图像候选','CC0 继承PA86 Greg Zaal/Jarod Guest HDR；原创构图','RGB8展示；不可作环境照明HDR，不是实景云系统'),
('PA133','PA-133-sea-preview-qc/PA-133-Sea-Preview-Review.zip','7f20151c8352343d47f5698ab78a2b9988413d1f83b28dae3225172d6f0987fd','A','仅审计+可撤销预览设置建议','CC0 继承PA86既有内容；无第三方新增','选择128最大样本静态复核；不另计素材、材质'),
('PA61','PA-61-winter-ridge/PA-61-Slate-Needle-native.zip','c49b8b53bee5ad58b185ee646e433e97fd7847b2e96b05ebd5a4887bc509d342','C','原生冬山作品底稿；保留','CC0 Rob Tuytel 岩/雪摄影材质及既有授权扫描；原创雕刻','原始材质复杂；近景优先保留；PA61-v2/94/100源'),
('PA61-v2 GLB','PA-61-v2-pbr/PA-61-v2-Slate-Needle-PBR-GLB.zip','889202e545414dcc7516538082dc94e10e37d4fd2749709491c3c302fe4fa7eb','C','既有PBR艺术代理；依赖/回退','CC0 Rob Tuytel 原摄影岩雪；原雕塑烘焙','相对于颜色代理补法线/粗糙度；PA94直接上游'),
('PA61-v2 editable','PA-61-v2-pbr/PA-61-v2-Slate-Needle-PBR-editable.zip','22b073facb570c69710e07b19c05d3c1c160aaa890a0ed3a5bdbaca04bf04d97','C','PBR可编辑原件卷；依赖/保留','CC0 原岩雪/扫描摄影；已有艺术派生','原生编辑与比较依赖；不与PA94/100重复计模型'),
('PA61-v2 textures','PA-61-v2-pbr/PA-61-v2-Slate-Needle-PBR-textures.zip','47d1cb6b1ec66d36a83cafe2b5c2e2c247d11fe9e2c5ce5efe3b2bfb901fe210','C','PBR贴图来源卷；归档','CC0 Rob Tuytel 既有原图烘焙衍生','留作源追溯；不单独计新模型'),
('PA94','PA-94-ridge-far/PA-94-Slate-Needle-medium-sculpture.zip','e4a20e82c4f476ac4937158a3abf0fdea03176ee9a43456daff322d73bd336e3','C','优先低资源既有形态；独立单物件','CC0 Rob Tuytel 原摄影岩雪；原创雕塑减面','仅固定中远镜头验证；完整纹理尺寸不减'),
('PA100','PA-100-ridge-form/PA-100-Slate-Needle-broken-ridge-art.zip','10a8ee5c832c43375b72a6cf5d742932c4252ebf5255e779c0cc132771da14f6','C','可选轮廓变体；已有雕塑局部改形/颜色','CC0 Rob Tuytel Snow 02/Aerial Rocks 02；原创局部改形','保留同98,909三角、法线/粗糙图不变；不可批量覆盖整景'),
('PA105','PA-105-arid-slope/PA-105-Ochre-Hollow-arid-art.zip','8a57884fb9d86c005d29f1caf9ff332b6ff19e9d1751554d179ca0a685979950','D','初始独立干旱坡原创美术；保留底稿','CC0 Mud Cracked Dry03 Dario Barresi/Dimitrios Savva；Rob Tuytel岩土、Kless Gyzen扫描；原创坡地','PA113补丁必须以此SHA为底稿；原薄石有悬浮感'),
('PA113','PA-113-contact/PA-113-Ochre-Hollow-contact-patch.zip','cfaa7cd35937589fd3152a8e2fb0428c255d4345a733d31036e0861b8198f7d4','D','优先修正；仅十处现有岩石变换补件','CC0 继承PA105/Kless Gyzen扫描；无新模型','需PA105原Blend SHA验证；若使用PA127完整副本无需重复贴补丁'),
('PA127','PA-127-dry-margin/PA-127-Ochre-Hollow-dry-margin.zip','02eeac142d9106d0259b7b935139d2007693849f1b1a19c3e93694235fd7adb9','D','优先近地干坡构图；7个已有实例摆放','CC0 继承PA113、PA119（Rico Cilliers、James Ray Cock、Jenelle van Heerden）','独立完整Blend；已有近档草/灌，面数增加；不另加模型身份'),
('PA49','PA-1231-understory/PA-1231-understory.zip','15124794ac08ff19084aecb5d5149b48cb4a152b32a9a25ac931afced40edc92','E','前期植被原素材选型及查重依据；不重复使用','CC0 原作者植被；Grass Medium 02/Shrub 02来源已核','PA119既有草灌来源之一；不是新的植被数'),
('PA51','PA-51-autumn-slope/PA-51-Amber-Path.zip','491d7cf515df1fcef944b2d24da92db72a747be3a2abddf5d47fcf1b2983c4f7','E,F','原近地草坡；既有原作者植被/地表布置','CC0 Rico Cilliers、Kless Gyzen、Charlotte Baglioni、Rob Tuytel、James Ray Cock/Jenelle van Heerden等；原创草坡','近景保留；PA51-v2、PA119来源'),
('PA51-v2','PA-51-v2-lod/PA-51-v2-Amber-Path-LOD-source.zip','096368860df35ebf38f2c674118657f04b05a9fcf7455839e674505b01074566','E,F','既有三档静态共享网格候选；原相机减面','CC0 继承PA51原素材；无新增','近/中/远固定选择不是实时LOD；PA119与PA139直接依赖'),
('PA51-v2 review','PA-51-v2-lod/PA-51-v2-Amber-Path-LOD-review.zip','9a9aedae15c4dc7d482e94293f40687898dec845e32040798eb79711720a3b14','F','仅既有实渲/复核证据','CC0 继承PA51；无新增来源','原晴/阴同相机实际图及比较'),
('PA119','PA-119-dry-plant-selection/PA-119-Dry-Plant-Selection.zip','d2ae8214a2c15689f4f788394bf1bec098bc59423c2c18181606d986fa087fa6','D,E','优先已有三族选型；无新模型身份','CC0 Rico Cilliers草/灌；James Ray Cock、Jenelle van Heerden枝灌','A/D轻档；C保留原；静态近远；非实时LOD'),
('PA48','PA-48-weather/PA-48-Northglass-Weather.zip','36c2a7c32b36858427872721dd6cb379c8db3ada39ec610412cf0ffbaf27ebeb','F','既有授权的阳/阴/晚HDR静态World底稿','CC0 Greg Zaal/Jarod Guest等HDR；旧岩面合法来源','PA139仅附入原03-Afterlight World；不复制其他场景'),
('PA139','PA-139-dusk-review/PA-139-Amber-Path-Dusk-Selection.zip','da09c1d0d3bdc8833139e6df26c77c28ef78d38a611bdca02d8de5167bb41672','F','仅选择审计+新傍晚实际参考图','CC0 继承PA51、PA48 qwantani dusk摄影HDR；无新增来源','相同相机的草径晚霞；需PA51-v2和PA48；无需改源'),
('PA1231-coast','PA-1231-coast/PA-1231-Coast.zip','fea3780b7fe2b8d8191a3c33a9707631f02cee8124ef82af2d47d14b33707699','G','原静态小岸滩美术底稿；保留','CC0 已核摄影沙/岩素材；原创海面构图','PA22/25前期来源'),
('PA22','PA-22-coastlight/PA-22-Cloudlight.zip','43f5827e8ec269b9b6110d815c780d4bba818412b7eb89cf43e1a009744ebcf6','G','既有多种灯光静态候选；PA25来源','CC0 已核摄影岩沙/HDR；原创泡沫材质','PA25动画的静态原底稿'),
('PA25','PA-25-CoveLoop/PA-25-CoveLoop.zip','94664ab97a5cd0b597018c09d0c5d72bce86f1e83a5b2289662c3f361a12be4e','G','既有装饰短循环低清对照；保留','CC0 继承PA22/原岸滩；原创静态艺术循环','600×394/12fps/2.667s；预览压缩端点略突变'),
('PA25-v2','PA-25-v2/PA-25-CoveLoop-HD.zip','f7819dee7c21bc309fd2a0f1d8420ad9513289ab65652d0057f95698ac2e10a9','G','优先已有装饰短循环候选；无声','CC0 继承PA25既有来源；原创装饰艺术修订','1100×722/48真实渲染帧/24fps/2s；非真实水动力'),
('PA143','PA-143-loop-review/PA-143-Existing-Loop-Review.zip','918de9121e90b51d1bba507557227b0d1eabc542452ebbcd0457dad8abd6eb6e','G','仅审计/明确拒绝重复延长成6秒新动画','CC0 继承PA25-v2；无新增来源','96/96对应帧完全重复；保留原HD，不交新影片')
]
records=[]
for id,rel,h,group,role,lic,condition in items:
 p=root/rel
 assert p.exists(),rel
 actual=sha(p);assert actual==h,(rel,actual,h)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;members=len(z.infolist())
 records.append({'ID':id,'原ZIP文件名':p.name,'相对原目录':rel,'精确字节':p.stat().st_size,'SHA256':actual,'ZIP成员数':members,'全成员CRC':'PASS','组选项':group,'用途与类别':role,'许可与来源简述':lic,'依赖与适用条件':condition,'许可来源原档':'https://polyhaven.com/license ; https://creativecommons.org/publicdomain/zero/1.0/ ; 各原ZIP内原作者/URL/SHA记载为准'})
 print(id,p.stat().st_size,members,flush=True)
with (o/'原档索引.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(records[0]));w.writeheader();w.writerows(records)
# Smaller actual stored-image thumbnails only, source checked to corresponding old QA hash.
q79=js('PA-79-sea-polish');q86=js('PA-86-summer-sky');q90=js('PA-90-portable-sky');q94=js('PA-94-ridge-far');q100=js('PA-100-ridge-form');q113=js('PA-113-contact','patch-transforms.json');q119=js('PA-119-dry-plant-selection');q127=js('PA-127-dry-margin');q133=js('PA-133-sea-preview-qc');q139=js('PA-139-dusk-review');q143=js('PA-143-loop-review');q25=js('PA-25-v2')
q25f={d['name']:d['sha256'] for d in q25['actual_raw_render_frames']}
thumbs=[
 ('A1','PA-79-sea-polish/day-final.jpg',q79['real_same_camera_A_B']['day']['actual_new_sha256'],'PA79 日间：实际原图'),
 ('A2','PA-79-sea-polish/overcast-final.jpg',q79['real_same_camera_A_B']['overcast']['actual_new_sha256'],'PA79 阴天：实际原图'),
 ('A3','PA-86-summer-sky/summer-after.jpg',q86['real_same_camera_before_after']['after_new_SHA'],'PA86 夏日：实际原图'),
 ('A4','PA-133-sea-preview-qc/128s-seed37.jpg',q133['all_frame_sha256']['128s-seed37.jpg'],'PA133 128样本：实际预览，仅采样改'),
 ('B1','PA-90-portable-sky/fixed-sky-reference.png',q90['files']['fixed-sky-reference.png']['sha256'],'PA90 固定候选：实际原天幕'),
 ('B2','PA-90-portable-sky/summer-sky-visual-equirect-2048x1024.png',q90['files']['summer-sky-visual-equirect-2048x1024.png']['sha256'],'PA90 展开候选：实际渲染全景'),
 ('C1','PA-94-ridge-far/B-full.jpg',q94['real_actual_previews']['B-full.jpg'],'PA94：实际再导入低资源雕塑'),
 ('C2','PA-100-ridge-form/B-broken-ridge.jpg',q100['B_actual_render_sha256'],'PA100：实际再导入破脊变体'),
 ('D1','PA-113-contact/close-after.jpg',q113['new_real_actual_render_shas']['close'],'PA113：实际岩石摆位修正'),
 ('D2','PA-127-dry-margin/close-after.jpg',q127['actual_after_frame_SHA']['close'],'PA127：实际稀疏植被近景'),
 ('E1','PA-119-dry-plant-selection/near-study.jpg',q119['actual_frames']['near-study.jpg'],'PA119 三族：实际近参考'),
 ('E2','PA-119-dry-plant-selection/far-light.jpg',q119['actual_frames']['far-light.jpg'],'PA119：实际远机位选轻档'),
 ('F1','PA-139-dusk-review/previous-overcast.jpg',q139['prior_day_and_overcast_same_camera_sha256']['overcast'],'PA51-v2：原阴天实渲'),
 ('F2','PA-139-dusk-review/dusk-direct-world.jpg',q139['same_camera_actual_dusk']['sha256'],'PA139：新傍晚真实静态图'),
 ('G1','PA-25-v2/frame013.png',q25f['frame013.png'],'PA25-v2：原真实第13帧'),
 ('G2','PA-143-loop-review/rejected-six-second-repeat-comparison.jpg',q143['comparison_SHA256']['rejected-six-second-repeat-comparison.jpg'],'PA143：实际解码对照排版；重复延长拒绝')
]
thumb_records={}
for key,rel,h,label in thumbs:
 p=root/rel;assert sha(p)==h,(rel,sha(p),h)
 im=Image.open(p).convert('RGB');size=list(im.size)
 im.thumbnail((530,340),Image.Resampling.LANCZOS)
 dst=o/'thumbs'/f'{key}.jpg';im.save(dst,quality=92,optimize=True)
 thumb_records[key]={'source':rel,'source_sha256':h,'original_size':size,'thumbnail':f'thumbs/{key}.jpg','thumb_size':list(im.size),'thumb_sha256':sha(dst),'label':label,'role':'既有实际渲染帧/明确标记的既有实渲排版缩略；没有新渲染或合成景观'}
with (o/'缩略图索引.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=['ID']+list(next(iter(thumb_records.values()))));w.writeheader()
 for k,v in thumb_records.items():w.writerow({'ID':k,**v})
# Compact actual image atlas, two related frames per selection group. Chinese labels render with Noto CJK.
font_file='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';bold_file='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
font=lambda s:ImageFont.truetype(font_file,s,index=2);bold=lambda s:ImageFont.truetype(bold_file,s,index=2)
groups={
 'A':('海面主候选','PA79 / 86；PA133仅预览复核','A1','A3','保留PA79材质；PA86夏日可选，并非新海图'),
 'B':('展示天幕','PA90独立背景图','B1','B2','固定/全景RGB8，不是照明HDR'),
 'C':('中远山脊','PA94 / PA100 单物件','C1','C2','PA94减面；PA100破脊可选；近景保留原件'),
 'D':('干坡局部','PA113 / PA127 局部改良','D1','D2','十处石摆放＋七个已有植株，无新模型身份'),
 'E':('干草与矮灌','PA119 三族既有模型选型','E1','E2','A/D轻档通过；C拒绝激进轻档'),
 'F':('草径晚霞','PA139 选取已授权世界照明','F1','F2','同一固定相机；只照明选型，无新模型'),
 'G':('已有海面动画','PA25-v2 HD / PA143 审计','G1','G2','2秒原循环保留；三倍重复非6秒新片')
}
def page(subset,name,num):
 W=1152;H=150+420*len(subset)
 img=Image.new('RGB',(W,H),(16,24,31));d=ImageDraw.Draw(img)
 d.text((20,12),f'今晚自然环境美术选型 · {num}/2',font=bold(30),fill=(244,248,249))
 d.text((20,59),'均来自已存在实渲及审计图，单独美术候选｜非正式游戏画面',font=font(19),fill=(180,207,218))
 y=110
 for k in subset:
  title,sub,a,b,cap=groups[k]
  d.rounded_rectangle((12,y,W-12,y+405),radius=12,fill=(25,36,44),outline=(63,85,94),width=1)
  d.text((25,y+7),f'{k}  {title}  |  {sub}',font=bold(23),fill=(244,250,249))
  d.text((25,y+42),cap,font=font(18),fill=(174,220,211))
  for i,key in enumerate([a,b]):
   x=24+i*555;d.text((x,y+77),thumb_records[key]['label'],font=font(17),fill=(235,242,245))
   im=Image.open(o/'thumbs'/f'{key}.jpg').convert('RGB');im.thumbnail((530,292),Image.Resampling.LANCZOS)
   img.paste(im,(x+(530-im.width)//2,y+105+(292-im.height)//2))
  y+=420
 img.save(o/name,quality=92,optimize=True)
page(['A','B','C','D'],'选型实图-01.jpg',1)
page(['E','F','G'],'选型实图-02.jpg',2)
proof={'scope':'Selection handoff only; no new rendering, geometry, textures, animation, game source, actual maps, physical/navigation/military simulation, FPS tests or deployment. All visual inputs existing actual renders or clearly labeled old evidence pages.','archive_count':len(records),'archive_total_bytes_read_only':sum(r['精确字节'] for r in records),'CRC_passed_count':len(records),'archives':records,'thumbnail_count':len(thumb_records),'original_image_SHA_all_match':True,'thumbnails':thumb_records,'groups':groups,'new_extra_art_identities':0,'large_archives_copied':0,'atlas_images':{n:sha(o/n) for n in ['选型实图-01.jpg','选型实图-02.jpg']}}
(o/'QA.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
print('PASS',len(records),len(thumb_records),sum(r['精确字节'] for r in records),flush=True)
