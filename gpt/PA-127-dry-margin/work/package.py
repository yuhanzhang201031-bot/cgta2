import json,hashlib,zipfile,shutil
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;base=root/'PA-113-contact'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((out/'placement-recipe.json').read_text());rv=json.loads((w/'reopen-proof.json').read_text())
assert rv['actual_independent_blend_reopened'] and rv['all_new_root_contacts_checked']
assert sha(base/'Ochre-Hollow-contact-v2.blend')==q['base_PA113_SHA256']
assert sha(out/'Ochre-Hollow-dry-margin.blend')==q['editable_blend_SHA256']
for k in ['overview','close']:
 a=base/(k+'-after.jpg');assert sha(a)==q['original_near_far_real_frame_SHA'][k]
 b=out/(k+'-after.jpg');assert sha(b)==q['actual_after_frame_SHA'][k]
 shutil.copy2(a,out/(k+'-before.jpg'))
regions={'close':{'local_original_bare_margin':(130,205,645,510),'unplanted_cracked_mud_front':(0,530,1100,740),'unchanged_right_slope_reference':(910,160,1100,390)},'overview':{'small_lower_margin_in_frame':(390,360,680,540),'upper_slope_reference':(0,80,1200,230),'unplanted_foreground_reference':(0,560,1200,760)}}
metrics={}
for key,rs in regions.items():
 a=np.array(Image.open(out/(key+'-before.jpg')).convert('RGB'),dtype=np.float32);b=np.array(Image.open(out/(key+'-after.jpg')).convert('RGB'),dtype=np.float32);assert a.shape==b.shape
 # Image changes are only a rough visual effect diagnostic, not vegetation coverage detection.
 lpa=gaussian_filter(a,(2,2,0));lpb=gaussian_filter(b,(2,2,0));r={}
 for n,(x,y,X,Y)in rs.items():
  r[n]={'pixel_box_xyxy':[x,y,X,Y],'actual_RGB_MAE_0_255':float(abs(a[y:Y,x:X]-b[y:Y,x:X]).mean()),'actual_lowpass_RGB_MAE_0_255':float(abs(lpa[y:Y,x:X]-lpb[y:Y,x:X]).mean())}
 metrics[key]={'resolution':[a.shape[1],a.shape[0]],'whole_frame_RGB_MAE_0_255':float(abs(a-b).mean()),'selected_visual_regions':r}
refs=[
 {'previous':'PA77 dry/wet creek bank material study (not this subject)','actual_visual_file':'PA77-creekside-path/revised/01-matched-after.jpg','SHA256':sha(root/'PA77-creekside-path/revised/01-matched-after.jpg'),'distinction':'wet/mossy creek ground, no new wet ground in this arid specimen'},
 {'previous':'PA83 wet path greenery','actual_visual_file':'PA83-path-vegetation/pack/01-after-near-LOD0.jpg','SHA256':sha(root/'PA83-path-vegetation/pack/01-after-near-LOD0.jpg'),'distinction':'ferns and green path vegetation at wet mud edge, not dry sparse scant twig and grass'},
 {'previous':'PA114 forest boundary','actual_visual_file':'PA114-forest-boundary/pack/02-boundary-after-actual.jpg','SHA256':sha(root/'PA114-forest-boundary/pack/02-boundary-after-actual.jpg'),'distinction':'woodland fringe and many ferns/foliage, not a dry clay pan and tiny grit-edge cluster'}]
q['actual_reopened_file_check']=rv;q['actual_old_related_samples_reviewed']=refs;q['same_camera_render_diagnostic']=metrics;q['actual_old_expanded_triangles']=162233;q['actual_additional_expanded_triangles']=sum(v['triangles_per_existing_mesh']for v in q['selected_placements']);q['actual_new_expanded_triangles']=162233+q['actual_additional_expanded_triangles']
(out/'QA.json').write_text(json.dumps(q,indent=2))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def pair(view,name,box=None):
 ims=[Image.open(out/(view+'-'+side+'.jpg')).convert('RGB')for side in ['before','after']]
 if box:ims=[im.crop(box)for im in ims]
 scale=min(1.,720/ims[0].width);ims=[im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)for im in ims]
 W=ims[0].width*2+24;H=ims[0].height+77;c=Image.new('RGB',(W,H),(22,29,38));d=ImageDraw.Draw(c)
 d.text((8,8),'A  PA113 bare dry margin',font=font,fill=(240,245,248));d.text((12+ims[0].width,8),'B  PA127 sparse dry accents',font=font,fill=(240,245,248))
 c.paste(ims[0],(6,40));c.paste(ims[1],(18+ims[0].width,40));d.text((8,H-27),'Actual matching camera. Local static art placement only.',font=sm,fill=(180,203,215));c.save(out/name,quality=95)
pair('close','close-same-camera-compare.jpg');pair('overview','overview-same-camera-compare.jpg');pair('close','local-margin-detail.jpg',(135,215,635,520))
# Only prior metadata; no new downloaded sources or repeat old ZIPs.
shutil.copy2(root/'PA-119-dry-plant-selection/prior-PA51-SOURCES.md',out/'prior-plant-SOURCES.md')
shutil.copy2(root/'PA-119-dry-plant-selection/prior-PA51-sources.json',out/'prior-plant-sources.json')
shutil.copy2(root/'PA-105-arid-slope/source-dependencies.json',out/'prior-scene-source-dependencies.json')
m0=metrics['close']['selected_visual_regions'];ps=q['selected_placements'];clays=[v['ground_art_clay_mask']for v in ps]
text=f'''# PA127 赭滩局部干草稀疏过渡 · 静态虚构自然美术小样
只在已完成PA113静态虚构赭滩美术独立副本的近图左中一个空秃的干砾–干裂泥边缘，放少量已有合法美术植株，**新增模型身份0、第三方新增下载0**。没有重做土坡、改岩石姿态、覆盖旧源或任何实际地理、地形图、交通导航、天气/物理或军事/game功能，没有发布部署。

## 旧实图看过，为什么选该小区
原PA113近图左中约x130–645/y205–510（仅画面像素）可见粗砾地与干裂泥之间、岩片左中间有一段光秃的小过渡；大部分坡面和龟裂泥洼应保持光秃，不填成草毯。比对实际PA77湿岸泥石、PA83湿径蕨绿和PA114森林边缘，均为湿地/林地植被方向，不复做那些素材。本件只作干旱风格小区美术放置，非新景观种类或真实生态。
第一版确实渲染过，单矮灌略像孤立小点；第二版移到已有原岩片旁，留散落小草在砾面边缘，避免一条齐整绿线。无需新模型，也没有把PA119的现有植株重复计身份。排除较绿的D和湿地蕨/大面积草。

## 实际改动/核对
- 只新增{len(ps)}个独立静态装饰摆位实例：PA119近形A作者干草簇6、C矮枝灌1。仅两个此前已验过的共享源网格数据块，从旧PA119独立候选原样取出，逐项几何UV SHA一致，不新建植物身份。新增展开{q['actual_additional_expanded_triangles']:,}三角（全部使用原已证实近档），原艺术场景{q['actual_old_expanded_triangles']:,}→{q['actual_new_expanded_triangles']:,}，不是游戏或实时FPS测试。
- 七处根点原艺术遮罩干裂泥权重范围{min(clays):.3f}–{max(clays):.3f}，均居暗粗砾侧的视觉选择。根据已雕塑单件表面进行静态根部造型接触摆放，逐件实际根部取样复核，七个都通过，无实际地形物理。
- 重新打开独立候选Blend确认原所有{rv['old_object_count']}个对象矩阵、原{rv['old_mesh_sha_count']}个网格几何/UV、所有原材质节点、色彩管理/照明/相机、原图SHA全部保持；共{rv['source_images_packed']}张内嵌图均来自旧PA113或PA119已核合法图像。本件没有改动原坡色、原岩石/阴影修复和泥裂照片。

## 真实同机位前后显示
- overview-before.jpg / overview-after.jpg（原PA113实图、当前实际原相机1200×760/56samples），close-before.jpg / close-after.jpg（原PA113实际近机位1100×740/60samples）是实际软件渲染，不是游戏画面。
- close-same-camera-compare.jpg、overview-same-camera-compare.jpg、local-margin-detail.jpg 是同两组真实帧原样排版和同区域裁剪。
- 真实近图局部裁片RGB平均变化{m0['local_original_bare_margin']['actual_RGB_MAE_0_255']:.3f}/255，2px平滑{m0['local_original_bare_margin']['actual_lowpass_RGB_MAE_0_255']:.3f}；未种植的裂泥前景平均差{m0['unplanted_cracked_mud_front']['actual_RGB_MAE_0_255']:.3f}/255。画面对比仅表示视觉变化/少量光影采样，不冒称外部像素精确一致或真实环境数据。
- 实际目视：岩片与沙砾交界多了少数不整齐簇状枯草/矮枝，细小真实枝叶给原来单调局部增加一点过渡，不铺满龟裂泥洼。远图变化应保持很小，本件只建议局部自然静态美术，不宣称整个坡的写实度或远图地图验收。

## 源件与许可
本补件的 Ochre-Hollow-dry-margin.blend 是可编辑独立小场景；placement-recipe.json 记录全部七处坐标/比例、源模型SHA等。无runtime切换/物理资料。原PA105 SHA {q['base_PA105_SHA256']}、原PA113独立源 SHA {q['base_PA113_SHA256']}、原PA119植物源 SHA {q['source_PA119_SHA256']}，均未改。候选SHA {q['editable_blend_SHA256']}。
使用旧PA119已有真实授权源：Grass Medium02 — Rico Cilliers（Poly Haven，作者干草材质但保留少量青黄叶）；Wild Rooibos Bush — James Ray Cock（建模）、Jenelle van Heerden（摄影），两者CC0 1.0： https://polyhaven.com/a/grass_medium_02 ， https://polyhaven.com/a/wild_rooibos_bush 。作者原许可 https://polyhaven.com/license ，CC0许可 https://creativecommons.org/publicdomain/zero/1.0/ 。其他原画面岩泥素材只是旧源保留（源记录附prior-scene-source-dependencies.json）。原PA51实际8组GitHub检索、作者源文件哈希与许可说明见 prior-plant-SOURCES.md / prior-plant-sources.json；本件未新增下载，亦不虚报新8组。
'''
(out/'README.md').write_text(text);(out/'完成.txt').write_text('PA127：PA113独立副本局部七个静态干草/枝灌实例；原植株身份不重计，原地面、岩石、其他对象及全部旧源保持。实际近/远同机位渲染及重开检测通过，不改游戏、真实地理、物理、军事或导航，无部署。\n')
files=['README.md','完成.txt','QA.json','placement-recipe.json','Ochre-Hollow-dry-margin.blend','overview-before.jpg','overview-after.jpg','close-before.jpg','close-after.jpg','close-same-camera-compare.jpg','overview-same-camera-compare.jpg','local-margin-detail.jpg','prior-plant-SOURCES.md','prior-plant-sources.json','prior-scene-source-dependencies.json','work/place_specimens.py','work/reopen.py','work/reopen-proof.json','work/package.py']
z=out/'PA-127-Ochre-Hollow-dry-margin.zip'
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=6)as f:
 for n in files:f.write(out/n,n)
assert z.stat().st_size<=25_000_000
with zipfile.ZipFile(z)as f:
 assert f.testzip() is None and set(f.namelist())==set(files)
 for n in files:assert sha(out/n)==hashlib.sha256(f.read(n)).hexdigest()
print(z,z.stat().st_size,sha(z),len(files),flush=True)
print('QA',q['actual_additional_expanded_triangles'],q['actual_new_expanded_triangles'],rv['source_images_packed'],len(ps),q['same_camera_render_diagnostic'])
