import json,hashlib,zipfile,shutil
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
q=json.loads((w/'raw-QA.json').read_text());ed=json.loads((w/'reopened.json').read_text());assert ed['actual_reopen'] and ed['all_rocks_actual_static_art_contact'] and ed['exact_11_packed_image_hashes']
assert q['actual_render_overview_sha']==sha(out/'overview.jpg') and q['actual_render_close_sha']==sha(out/'close.jpg')
q['actual_reopen_check']=ed
# Quantitative image-exposure diagnostic, not an aesthetic or real-environment score.
stats={}
for fn in ['overview.jpg','close.jpg']:
 im=Image.open(out/fn).convert('RGB');a=np.asarray(im,dtype=np.float32)/255;l=a@np.array([.2126,.7152,.0722])
 stats[fn]={'dimensions_px':list(im.size),'luma_p01':float(np.quantile(l,.01)),'luma_p50':float(np.quantile(l,.5)),'luma_p99':float(np.quantile(l,.99)),'all_channel_white_clip_fraction':float(np.all(a>=254/255,axis=-1).mean()),'all_channel_black_clip_fraction':float(np.all(a<=1/255,axis=-1).mean())}
q['render_exposure_diagnostics']=stats
q['render_samples']={'overview':56,'close':60}
q['draft_rejected_notes']=['Draft 1: clay was almost everywhere, stone shapes washed out; rejected.','Draft 2: improved clay-to-grit boundary and deeper stone tone; coarse film noise and sparse chips remained.','Draft 3/final: shared tiny fragments, stronger inset shale, softened earth transition, actual higher-sample render; main hill still deliberately small/stylized, no full natural landscape claim.']
(out/'QA.json').write_text(json.dumps(q,indent=2))
# Image pair is a labeled contact sheet of independent true frames; no invented pixels.
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',21);fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
imgs=[]
for fn in ['overview.jpg','close.jpg']:
 im=Image.open(out/fn).convert('RGB');im.thumbnail((680,460),Image.Resampling.LANCZOS);imgs.append(im)
width=sum(im.width for im in imgs)+24;height=max(im.height for im in imgs)+76
c=Image.new('RGB',(width,height),(25,31,40));d=ImageDraw.Draw(c);d.text((12,10),'A  Overall: small arid decorative study',font=f,fill=(236,243,248));d.text((12+imgs[0].width,10),'B  Close: dry clay to coarse grit',font=f,fill=(236,243,248))
for i,im in enumerate(imgs):c.paste(im,(6 if i==0 else 18+imgs[0].width,40))
d.text((12,height-29),'Two actual Blender render cameras. Original authorized photo materials; no real map or physics.',font=fs,fill=(179,200,214))
c.save(out/'render-pair.jpg',quality=94)
# Exact legacy source records, retaining authors, URLs, license, SHA and eight-query history of original tasks.
shutil.copy2(root/'PA64-earth-materials/src/mud_cracked_dry_03/sources.json',out/'prior-PA64-clay-sources.json')
shutil.copy2(root/'PA64-earth-materials/SOURCES.md',out/'prior-PA64-SOURCES.md')
shutil.copy2(root/'PA-1231-badlands/pack/sources.json',out/'prior-badlands-source.json')
shutil.copy2(root/'PA-1231-badlands/pack/licenses/SOURCES.md',out/'prior-badlands-SOURCES.md')
shutil.copy2(root/'PA-51-autumn-slope/SOURCES.md',out/'prior-PA51-SOURCES.md')
shutil.copy2(root/'PA-61-v2-pbr/reused-sources.json',out/'prior-rock-scans-and-sky.json')
shutil.copy2(root/'PA-61-winter-ridge/sky-sources.json',out/'prior-sky-sources.json')
text=f'''# PA105 赭滩 · Ochre Hollow
独立、小型、虚构的干旱土坡静态美术试样。重点不是新地图，而是同一连续雕塑表面上浅色干裂泥洼与较深粗砾斜坡的自然边界、光影层次，以及形态各异的干岩石和岩屑。没有地理位置、真实地形图、导航、物理、军事或正式游戏功能，也没有发布/部署。与PA77湿泥、PA61雪山、此前层状荒地高崖不是同一构图/题材。

## 真实美术结果
1. 一次整体真实 Cycles 渲染：1200×760 / 56 samples（overview.jpg）。
2. 不同近机位一次真实渲染：1100×740 / 60 samples（close.jpg）。不假称同相机、非游戏截图。
3. 使用真实扫描干裂泥、干砾土、砂岩照片：地面泥裂透过原摄影色/法线/粗糙度和原高度图转换的小幅纯视觉凹凸体现。地表是一块连续雕塑，材质边缘由原美术遮罩软过渡，其中有 {q['ground_soft_transition_vertex_count']:,} 个过渡顶点；不是把两块有缝方形板相拼。
4. 原雕塑网格较小：{q['ground_vertices']:,} 顶点 / {q['ground_triangles']:,} 三角。一共 {q['number_distinct_mesh_datablocks']} 个独立网格数据块、{q['placed_mesh_objects']} 个已放置对象、展开 {q['expanded_scene_triangles']:,} 三角。6种已经获得CC0许可的真实岩形扫描，保留来源UV并统一下缘比例、改砂岩画面；还有6种共享低面碎石副本（实例{q['fine_fragment_instance_count']}，每种 {q['fine_fragment_triangle_counts']} 三角），共{q['placed_rock_count']}件石饰、10个原创稀疏小干枝。
5. 重新打开交付Blend真实校验：11张纹理/天空全内嵌且原件/压缩衍生SHA吻合；地表只有外缘{ed['ground_boundary_edges_outer_only']}条边界边，没有内部非流形边；{q['placed_rock_count']}件石饰全部在最终实际雕塑网格上有接触/嵌入的美术摆位检查通过。此检查只是为了排查可见漂浮，不构成真实地形、碰撞或运动模型。
6. 首版实际预览过亮、砂砾和泥洼几乎不可辨，直接拒绝。第二版分出不规则浅泥深砾边界，仍欠碎石；第三版辅助细碎石和侧光，完成真实整体/近景，首版和第二版的非合格预览仅作内部复核。本次只推荐局部材质拼接、软过渡及近景美术研究；整体远坡仍较简单、个别薄片大石配合长阴影看起来承托偏少（实际接触检查通过）、摄影材质平铺仍可能见重复；不推荐整坡当成高拟真候选，非自然大地图写实验收或设备帧率测试。

## 文件
- Ochre-Hollow.blend：完整的可编辑独立小型雕塑美术场景，全部图像内嵌；
- overview.jpg / close.jpg：实际不同机位原帧，render-pair.jpg为原帧排版；
- QA.json / source-dependencies.json / work/*.py：实际渲染统计、源SHA、许可、静态美术检查和构图可编辑记录。复杂材质节点未导出GLB，不冒充可直接用于任何游戏格式。
- 源SHA：原PA51可编辑 {json.loads((out/'source-dependencies.json').read_text())['PA51_blend_sha256']}；PA61原世界 {json.loads((out/'source-dependencies.json').read_text())['PA61_native_blend_sha256']}。交付Blend SHA {q['source_blend_sha256']}。

## 素材与原作者
沿用原作者许可已核的实物扫描，未新增第三方下载，不重复虚报8组此次新搜索；原任务真实的GitHub优先八组检索、作者API/MD5/SHA及许可记录附在 prior-*：
- Mud Cracked Dry 03，Dario Barresi（处理）、Dimitrios Savva（摄影），CC0 1.0。https://polyhaven.com/a/mud_cracked_dry_03 。实际原拍摄色、法线、粗糙度及高度图已逐项匹配PA64 SHA，尺寸缩到1280或1024以控制小包；法线图重新归一化、高度图转8-bit视觉Bump。
- Dry Ground Rocks 与 Sandstone Cracks，Rob Tuytel（摄影），CC0 1.0。https://polyhaven.com/a/dry_ground_rocks 及 https://polyhaven.com/a/sandstone_cracks 。此前核验原作者的1K颜色、OpenGL法线和粗糙度6张以原字节重用。材质的光影色调及软遮罩是原创美术。
- Rock Moss Set 01，Kless Gyzen，CC0 1.0，https://polyhaven.com/a/rock_moss_set_01 。沿用PA51已经验证的六种减面扫描网格，不使用带苔藓的旧贴图；重设中点/比例/底面，砂岩美术材质为本次版本，源UV哈希及原扫描源记录保留。
- PA61原晴间云 HDR (Greg Zaal 等先前已核作者/许可见 prior-sky-sources.json)，直接重用实际原内嵌图像 SHA {q['one_verified_HDR_reused_sha']}，不做气象计算。土坡雕塑、遮罩、颗粒分配、干枝、镜头和侧光为本次原创静态美术。

官方许可 https://polyhaven.com/license ；CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/ 。没有游戏拆包、未知授权或任何真实地理数据。
'''
(out/'README.md').write_text(text)
(out/'完成.txt').write_text('PA105：独立静态民用干旱泥洼与斜砾坡美术小样完成，真实整体和近景、自检和素材来源；没有改游戏、实际地图或军事功能，没有发布。\n')
files=['README.md','完成.txt','QA.json','source-dependencies.json','Ochre-Hollow.blend','overview.jpg','close.jpg','render-pair.jpg','prior-PA64-clay-sources.json','prior-PA64-SOURCES.md','prior-badlands-source.json','prior-badlands-SOURCES.md','prior-PA51-SOURCES.md','prior-rock-scans-and-sky.json','prior-sky-sources.json','work/prepare.py','work/build.py','work/reopen.py','work/reopened.json','work/package.py']
z=out/'PA-105-Ochre-Hollow-arid-art.zip'
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=6)as f:
 for name in files:f.write(out/name,name)
assert z.stat().st_size<=25_000_000
with zipfile.ZipFile(z)as f:
 assert f.testzip() is None and set(f.namelist())==set(files)
 for n in files:assert sha(out/n)==hashlib.sha256(f.read(n)).hexdigest()
print(z,z.stat().st_size,sha(z),len(files))
print('QA',q['placed_mesh_objects'],q['number_distinct_mesh_datablocks'],q['expanded_scene_triangles'],q['ground_soft_transition_vertex_count'],q['placed_rock_count'],q['fine_fragment_instance_count'],len(q['packed_images']))
print('ACTUAL',json.dumps(stats))
