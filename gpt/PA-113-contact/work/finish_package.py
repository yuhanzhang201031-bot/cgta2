import numpy as np,hashlib,json,zipfile,shutil
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;base=root/'PA-105-arid-slope';sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
p=json.loads((out/'patch-transforms.json').read_text());fixed=json.loads((w/'fixed-tolerance-proof.json').read_text());reopen=json.loads((w/'reopen-proof.json').read_text())
assert reopen['actual_independent_blend_reopened'] and reopen['exact_all_10_new_transforms_and_surface_samples']
assert sha(base/'Ochre-Hollow.blend')==p['base_source_sha256']
assert sha(out/'Ochre-Hollow-contact-v2.blend')==p['independent_candidate_blend_sha256']
for v in ('overview','close'):
 a=base/(v+'.jpg');assert sha(a)==p['actual_original_render_sha'][v]
 assert sha(out/(v+'-after.jpg'))==p['new_real_actual_render_shas'][v]
 shutil.copy2(a,out/(v+'-before.jpg'))
bits={}
rois={'overview':{'03_large_center_slab':(620,270,790,420),'04_high_perched_cluster':(700,68,862,220),'unchanged_left_reference':(0,220,230,480)},'close':{'62_left_flat_stone':(22,202,205,305),'141_left_mid_chip':(140,334,260,410),'63_upper_right_flat_stone':(910,28,1100,150),'58_right_mid_flat_stone':(750,296,925,410),'unchanged_foreground_clay':(60,510,1030,735)}}
def load(f):return np.asarray(Image.open(out/f).convert('RGB'),dtype=np.float32)/255
for v in ('overview','close'):
 a=load(v+'-before.jpg');b=load(v+'-after.jpg');assert a.shape==b.shape
 r={}
 for key,bb in rois[v].items():
  x,y,X,Y=bb;aa=a[y:Y,x:X];bb2=b[y:Y,x:X]
  l=lambda ar:ar@np.asarray([.2126,.7152,.0722])
  yl,yr=l(aa),l(bb2);c,d=int((yl<.23).sum()),int((yr<.23).sum())
  r[key]={'pixel_box_xyxy':list(bb),'old_dark_luma_pixels_lt_0_23':c,'new_dark_luma_pixels_lt_0_23':d,'dark_area_relative_change':float((d-c)/max(1,c)),'RGB_MAE_0_255':float(abs(aa-bb2).mean()*255)}
 bits[v]={'resolution':[a.shape[1],a.shape[0]],'ROI_actual_render_diagnostics':r,'full_frame_RGB_MAE_0_255':float(abs(a-b).mean()*255)}
p2={'scope':p['scope'],'base_PA105_SHA256':p['base_source_sha256'],'local_independent_candidate_SHA256':p['independent_candidate_blend_sha256'],'all_old_materials_world_light_camera_render_invariant':p['all_material_world_lighting_camera_and_color_management_byte_invariant'],'old_11_packed_images_exact':len(p['all_packed_images_exact'])==11,'unchanged_16_mesh_data_geometry_UV_SHA_exact':len(p['all_mesh_geometry_and_UV_Sha_exact'])==16,'expanded_scene_triangles_exact_original':p['original_total_expanded_triangles'],'source_file_preserved':True,'fixed_old_tolerance_surface_sample_aggregate':fixed,'actual_independent_blend_reopen':reopen,'real_visual_roi_diagnostic':bits,'visual_roi_note':'Dark pixel counts are actual same-camera/lighting renders and show a shorter false-floating shadow at selected locations; not shadow segmentation, no physical stability, contact force, real terrain or physics inference. RGB/photo exposure is unaffected except from changed 10 decorative placements.'}
(out/'QA.json').write_text(json.dumps(p2,indent=2))
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23);fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def pair(v,name,box=None):
 ims=[Image.open(out/(v+'-'+side+'.jpg')).convert('RGB')for side in ('before','after')]
 if box:ims=[im.crop(box)for im in ims]
 scale=min(1.,720/ims[0].width);ims=[im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)for im in ims]
 W=2*ims[0].width+24;H=ims[0].height+77
 c=Image.new('RGB',(W,H),(24,31,39));d=ImageDraw.Draw(c)
 d.text((10,8),'A  PA105 original',font=f,fill=(238,243,248));d.text((12+ims[0].width,8),'B  PA113 contact',font=f,fill=(238,243,248))
 c.paste(ims[0],(6,40));c.paste(ims[1],(18+ims[0].width,40))
 d.text((10,H-27),'Actual matching camera & light; local art placements only.',font=fs,fill=(179,199,213))
 c.save(out/name,quality=95)
pair('overview','overview-same-camera-compare.jpg');pair('close','close-same-camera-compare.jpg')
pair('overview','upper-slope-stone-detail.jpg',(595,60,894,427));pair('close','close-contact-detail.jpg',(15,11,1100,431))
shutil.copy2(base/'source-dependencies.json',out/'prior-PA105-source-dependencies.json')
shutil.copy2(base/'prior-PA51-SOURCES.md',out/'prior-rock-license.md')
mean0=fixed['fixed_tolerance_mean_near_or_embedded_share_before'];mean1=fixed['fixed_tolerance_mean_near_or_embedded_share_after']
rows=[]
for rr in fixed['fixed_tolerance_per_object']:
 n=rr['name'].split()[-1];a=rr['before_original'];b=rr['after_independent_reopen'];rows.append(f"|{n}|{a['near_or_embedded_share']*100:.1f}%|{b['near_or_embedded_share']*100:.1f}%|{a['gap_q90']:.3f}|{b['gap_q90']:.3f}|{a['actual_surface_sample_count']}→{b['actual_surface_sample_count']}|")
q3=bits['overview']['ROI_actual_render_diagnostics']['03_large_center_slab'];q4=bits['overview']['ROI_actual_render_diagnostics']['04_high_perched_cluster']
text=f'''# PA113 赭滩 · 十处岩石美术接地修订（局部变换补丁）

**验收：局部视觉悬空问题明显改善，候选以小补丁建议接收，PA105原件仍保留。** 只修PA105原始虚构民用静态美术场景10个可见石饰位置。没有重做干旱坡面、扩建地图、导航、物理、现实军事或游戏功能，没有部署和发布。

## 做了什么
根据原PA105实图投影标注，优先定位整图中央薄板03、上部岩块04/08及其它附近小岩片21/30/56，近图左中62/141、右上63、右中58。实际网格上下表面用二维艺术取样投射，读原雕塑表面与扫描岩片底面的实际视觉间隙，而非只看对象锚点、也不是实际接触力或稳定性计算。重新摆正部分薄石方向，稍嵌入原土坡。保留原扫描形态、比例、XY位置；十个修改的旋转与高度逐一可检查，不改任何其它几何或材质。不同岩片保留少许自然不规则悬边，不强行埋平。

复核后，十块使用各自原先相同容差的实际底面近接触/嵌入采样均值由 {mean0*100:.2f}% → {mean1*100:.2f}%。另验重新打开的独立候选 Blend，与原姿态补丁逐项一致，实际接触采样一致。P90是美术模型局部间隙单位，不是现实山体高度；负值表示部分嵌入既有美术坡面。

|对象编号|近接触 原|近接触 新|底面视觉间隙 P90 原|P90 新|实际正投影取样个数|
|---|---:|---:|---:|---:|---:|
{chr(10).join(rows)}

不是所有边缘都移至零缝；21/58等个别极窄边最大间隙可能略增，主底面支承区域增加。30局部仍有明显正常悬边，保留其可见轮廓而不再过度埋没。

## 真实视觉验收
- overview-before.jpg / overview-after.jpg：前后真实相同原机位1200×760、56 samples。
- close-before.jpg / close-after.jpg：前后真实原近机位1100×740、60 samples。
- 同色彩管理、同原照明、同源纹理、同相机矩阵及样本设置。带“compare/detail”的文件均为上述真实实渲排版或像素裁剪，并非游戏图。
- 整图中央薄板03所选裁片内较暗像素（显示亮度低于0.23，非独立阴影分割）{q3['old_dark_luma_pixels_lt_0_23']:,}→{q3['new_dark_luma_pixels_lt_0_23']:,}；高处04附近同定义 {q4['old_dark_luma_pixels_lt_0_23']:,}→{q4['new_dark_luma_pixels_lt_0_23']:,}；整体左侧未修改岩块实际画面依然保留。完整ROI原/新对应关系见 QA.json，仅是画面诊断。
- 实际目视：原大板下明显长黑影消失或缩短，近景薄片贯入原土坡，保留部分明暗分明的自然边缘。整体仍是小块虚构美术模型，不能等同高写实实景、真实物理或游戏地图。
- 一致性检查：原共16网格数据块几何及UV SHA、11张原嵌入图SHA、全部原材质节点与连接摘要、原地面SHA、原光照和相机矩阵、色彩管理、其余对象矩阵全保持一致，场景展开三角仍162,233。未新增模型/下载任何素材。原PA105源 SHA：{p['base_source_sha256']}；实际保存并重新打开的独立候选Blend SHA：{p['independent_candidate_blend_sha256']}。原件SHA未改变。

## 小补件交接/恢复独立编辑源
本ZIP只包含十件变换差异/实际验图/自检脚本，**不重复原PA105整包，不追加新素材。** 保留原PA105的 Ochre-Hollow.blend（上述SHA完全一致的源），把本补丁解压至独立文件夹。可用Blender的Python脚本执行：
blender -b -P work/apply_visual_patch.py -- <原PA105的Ochre-Hollow.blend绝对路径> <本补丁解压目录绝对路径>
脚本先严格校验原SHA、原十件数据和对应网格、贴图及材料状态，再在补件目录另存 Ochre-Hollow-contact-v2.blend，不会覆盖原源。加参数 --render 可重新制作相同机位实渲。局部编辑源已在独立副本保存并真实重新打开；不同机器重新保存元数据等可能产生不同文件SHA，应用检查保证对象/材质数据的一致性。
patch-transforms.json 仅含变换条目、原图和源SHA与验证记录；QA.json及 work/*proof.json 是实际独立重开、相同容差重新核对和渲染诊断。

## 许可
沿用PA105原素材及许可，不添加第三方下载，本次不虚报新8组搜索。Rock Moss Set 01 真实扫描形状作者 Kless Gyzen，Poly Haven CC0 1.0（https://polyhaven.com/a/rock_moss_set_01）；PA105原地材质和天空的作者、官方链接、源哈希与已有GitHub检索记录仍在原包；本补件附 prior-PA105-source-dependencies.json / prior-rock-license.md 作小件归属摘要。许可 https://polyhaven.com/license 及 https://creativecommons.org/publicdomain/zero/1.0/ 。
'''
(out/'README.md').write_text(text);(out/'完成.txt').write_text('PA113：仅PA105十块静态美术岩片局部接地变换。独立副本、真实近远同机位前后，实际网格表面宽范围采样验证，通过并保留PA105原件。没有改游戏、真实地形或军事/导航/物理功能，无新部署。\n')
files=['README.md','完成.txt','patch-transforms.json','QA.json','overview-before.jpg','overview-after.jpg','close-before.jpg','close-after.jpg','overview-same-camera-compare.jpg','close-same-camera-compare.jpg','upper-slope-stone-detail.jpg','close-contact-detail.jpg','work/apply_visual_patch.py','work/fix_contacts.py','work/reopen.py','work/fixed_tolerance.py','work/reopen-proof.json','work/fixed-tolerance-proof.json','prior-PA105-source-dependencies.json','prior-rock-license.md']
z=out/'PA-113-Ochre-Hollow-contact-patch.zip'
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=6)as f:
 for n in files:f.write(out/n,n)
assert z.stat().st_size<=25_000_000
with zipfile.ZipFile(z)as f:
 assert f.testzip() is None and set(f.namelist())==set(files)
 for n in files:assert sha(out/n)==hashlib.sha256(f.read(n)).hexdigest()
print(z,z.stat().st_size,sha(z),len(files))
print('actual ROI',json.dumps(bits,indent=2))
