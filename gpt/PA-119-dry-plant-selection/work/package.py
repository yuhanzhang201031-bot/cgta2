import json,hashlib,zipfile,shutil
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((w/'raw-QA.json').read_text());re=json.loads((w/'reopen-proof.json').read_text());assert re['actual_independent_blend_reopen']
for n,h in q['actual_frames'].items():assert sha(out/n)==h
assert sha(out/'Dry-Plant-Selection.blend')==q['editable_blend_sha256']
alphaA=np.asarray(Image.open(out/'far-original-alpha.png').convert('RGBA'),dtype=np.float32)[:,:,3]/255
alphaB=np.asarray(Image.open(out/'far-light-alpha.png').convert('RGBA'),dtype=np.float32)[:,:,3]/255
A=np.asarray(Image.open(out/'far-original.jpg').convert('RGB'),dtype=np.float32);B=np.asarray(Image.open(out/'far-light.jpg').convert('RGB'),dtype=np.float32)
assert alphaA.shape==alphaB.shape==A.shape[:2]==B.shape[:2]==(700,1260)
split=[(0,500),(500,760),(760,1260)];vis=[]
for row,(x0,x1) in zip(q['specimens'],split):
 a=alphaA[:,x0:x1];b=alphaB[:,x0:x1];rawA=a>=.20;rawB=b>=.20
 # broad actual alpha footprint for thin grass blades at this fixed far artistic framing only.
 broadA=gaussian_filter(a,1.25)>.055;broadB=gaussian_filter(b,1.25)>.055
 ratio=float(b.sum()/a.sum());iou=float((broadA&broadB).sum()/max(1,(broadA|broadB).sum()))
 raw_iou=float((rawA&rawB).sum()/max(1,(rawA|rawB).sum()))
 ma=float(abs(A[:,x0:x1]-B[:,x0:x1])[(broadA|broadB)].mean()) if (broadA|broadB).any() else 0
 passgate=.68<=ratio<=1.32 and iou>=.57
 yx=np.argwhere(broadA)
 bbox=[int(yx[:,1].min()+x0),int(yx[:,0].min()),int(yx[:,1].max()+x0),int(yx[:,0].max())]
 vis.append({'key':row['key'],'alpha_mass_ratio_new_old':ratio,'actual_alpha_strict_iou':raw_iou,'actual_broad_alpha_footprint_iou':iou,'near_reference_broad_mask_px':int(broadA.sum()),'compact_broad_mask_px':int(broadB.sum()),'old_far_reference_footprint_bbox':bbox,'RGB_MAE_at_broad_footprint_0_255':ma,'visual_footprint_gate':bool(passgate),'choice':'original mesh preserved at far' if row['far']==row['near'] else ('existing moderate scenic light mesh candidate accepted as art-only' if passgate else 'retain original; prior moderate light mesh is comparison only')})
print('ALPHA',json.dumps(vis,indent=2),flush=True)
q['actual_reopened_blend']=re;q['actual_far_shape_visual_metrics']=vis;q['far_selection_tri_reduction_percent']=100*(1-q['far_selected_expanded_triangles']/q['near_selected_expanded_triangles'])
q['known_preexisting_catalogs_checked']={'PA49_understory_archive_sha256':sha(root/'PA-1231-understory/PA-1231-understory.zip'),'PA58_source_metadata_sha256':sha(root/'PA58-summer-verge/delivery/sources.json'),'PA51_source_sha256':q['source_near_PA51_sha256'],'PA51-v2_existing_light_mesh_source_sha256':q['source_prior_PA51v2_light_sha256'],'PA49_already_contains':'Grass Medium 02 and Shrub 02 plus green fern, sorrel, shrub04, Grass Medium01; not selected for dry study','PA58_already_contains':'Grass Medium01 and previous PA49 verified file SHA: green/verdant ground, not selected','PA51_already_contains':'Grass Medium02 author dry material, Wild Rooibos Bush, Shrub02; original dried seed art rejected for faint/low detail','new_third_party_assets_count':0,'new_model_count':0}
q['rejects']=['PA49/58 green Grass Medium 01 and green fern/sorrel not used for this dry-style selection.','First draft original PA51 seed stalk group very pale and sparse, not selected as an extra species.','Existing Wild Rooibos prior 1383-tri aggressive far shape visually loses many bottom stem cards, appears detached; use unchanged 6287-triangle source even at far. Two other models use existing moderate meshes.']
(out/'QA.json').write_text(json.dumps(q,indent=2))
# Individual near photographs use intentionally different specimen framing; no fabricated pixels.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
ims=[Image.open(out/('near-portrait-'+r['key']+'.jpg')).convert('RGB').resize((470,470),Image.Resampling.LANCZOS)for r in q['specimens']]
labels=['A  Author dry grass','C  Woody dry scrub','D  Sparse muted foliage']
c=Image.new('RGB',(3*470+32,540),(24,31,39));d=ImageDraw.Draw(c)
for i,(im,lab)in enumerate(zip(ims,labels)):
 x=8+i*478;d.text((x,8),lab,font=font,fill=(240,245,250));c.paste(im,(x,40))
d.text((8,515),'Actual individual close frames; each uses its own review camera, not a common botanical scale.',font=small,fill=(188,206,218));c.save(out/'near-portraits-contact-sheet.jpg',quality=94)
def farpair(name,crop=None):
 ims=[Image.open(out/k).convert('RGB')for k in ('far-original.jpg','far-light.jpg')]
 if crop:ims=[i.crop(crop)for i in ims]
 sz=min(1.0,745/ims[0].width);ims=[i.resize((round(i.width*sz),round(i.height*sz)),Image.Resampling.LANCZOS)for i in ims]
 W=ims[0].width*2+24;H=ims[0].height+74;c=Image.new('RGB',(W,H),(24,31,39));d=ImageDraw.Draw(c);d.text((8,8),'A  Prior original specimens',font=font,fill=(238,243,248));d.text((14+ims[0].width,8),'B  Qualified far selection',font=font,fill=(238,243,248))
 c.paste(ims[0],(6,36));c.paste(ims[1],(18+ims[0].width,36));d.text((8,H-26),'Same actual distant camera, same static placement and materials.',font=small,fill=(180,198,211));c.save(out/name,quality=95)
farpair('far-same-camera-compare.jpg')
bx=[r['old_far_reference_footprint_bbox']for r in vis];x0=max(0,min(x[0]for x in bx)-38);y0=max(0,min(x[1]for x in bx)-35);x1=min(1260,max(x[2]for x in bx)+38);y1=min(700,max(x[3]for x in bx)+55)
farpair('far-same-region-detail.jpg',(x0,y0,x1,y1))
aa=gaussian_filter(alphaA,1.25)>.055;bb=gaussian_filter(alphaB,1.25)>.055;ol=np.full((*aa.shape,3),[26,33,43],dtype=np.uint8);ol[aa&bb]=[215,222,226];ol[aa&~bb]=[239,88,90];ol[bb&~aa]=[75,225,195]
Image.fromarray(ol).crop((x0,y0,x1,y1)).save(out/'actual-alpha-footprint-compare.png')
# Credited previously checked sources: only metadata/records, not duplicate files or full old project.
shutil.copy2(root/'PA-51-autumn-slope/SOURCES.md',out/'prior-PA51-SOURCES.md')
shutil.copy2(root/'PA-51-autumn-slope/sources.json',out/'prior-PA51-sources.json')
shutil.copy2(root/'PA-1231-understory/pack/sources.json',out/'prior-PA49-sources.json')
shutil.copy2(root/'PA58-summer-verge/delivery/sources.json',out/'prior-PA58-sources.json')
shutil.copy2(root/'PA-51-autumn-slope/sky-sources.json',out/'prior-sky-sources.json')
rows=[]
for sr,r in zip(q['specimens'],vis):
 rows.append(f"|{sr['key']} {sr['family']}|{sr['near_triangles']:,}|{sr['far_triangles']:,}|{r['alpha_mass_ratio_new_old']:.3f}|{r['actual_broad_alpha_footprint_iou']:.3f}|{'保留原件' if sr['near']==sr['far'] else '轻档通过' if r['visual_footprint_gate'] else '轻档试样不采用'}|")
text=f'''# PA119 干旱风格植被选型（独立、静态、已有模型）
只用先前已核合法来源实际模型，做独立美术选型和近远同构图比较。原PA49/51/51-v2/58资产没有修改，**新增模型0、第三方新增下载0**，现有真实作者资产族只计3，不把多个实例、配色或远近档当成新模型。没有真实物种分布、地理位置、天气或物理模拟、导航、游戏/军事动作；没有部署。

## 查重和选择
- 原PA49（PA-1231-understory）ZIP真实SHA {q['known_preexisting_catalogs_checked']['PA49_understory_archive_sha256']}，已含Grass Medium02、Shrub02等真实作者草灌，因此不是新源。本次拒绝其中偏绿色的Grass Medium01、蕨/酸模类造型。
- PA58原来源记录同一PA49 Grass Medium01许可和SHA；绿草坪风格不选。PA51以前原作者的干草贴图、真实枝灌、稀叶灌丛已有，不需要为数量重新下载。首轮原PA51自制干穗在真实预览过浅过稀、不优于原作者的干草表现，未凑第4种。
- A Grass Medium 02 是Rico Cilliers真实草簇，使用作者干草材质，保留少量青黄/橄榄绿残叶并非全枯；C Wild Rooibos是自然纤细枝灌原素材，D Shrub02是稀疏绿/褐叶的低矮画面选择（不是死掉的灌木，也不是实际干旱地带的物种认定）。只选作普通自然美术参考。

## 真实近远实渲与少量轻档
近参考是原PA51模型，远选择是PA51-v2原已核中档/共享原件，不重新做任何模型。C原有激进1383面远档在实际初览缺掉下方主枝，看起来浮苗，**明确拒绝**，远机位继续使用同原6287面网格，近远共享；A/D选用已核中档而不是追求最少面数。
|选件|原近三角|当前远图三角|真实远机位Alpha覆盖量比|广轮廓IoU|结论|
|---|---:|---:|---:|---:|---|
{chr(10).join(rows)}
三件原近{q['near_selected_expanded_triangles']:,}三角，远参考选择{q['far_selected_expanded_triangles']:,}三角（减少 {q['far_selection_tri_reduction_percent']:.2f}%）。此数为三个独立已摆静态模型的展开几何面数，不是设备帧率、GPU或游戏性能。实际三件源网格/UV SHA重开独立核对；原作者图像沿用旧已核SHA，近远相同材质。若某项广轮廓门槛未通过，其轻档只保留为对照试件并建议使用原件，不冒称已验收。
- near-study.jpg：1260×700真实总近图；near-portrait-A/C/D.jpg：680×680不同相机的独立真实近景，非统一物种比例/实际高度。near-portraits-contact-sheet.jpg只是原真实帧排版。
- far-original.jpg / far-light.jpg：1260×700同实际远机位、一样光照材质和原摆放的真实原件/本次选择对照；far-original-alpha.png / far-light-alpha.png 为相同远相机独立实际透明轮廓帧；其他远对照图均是这些真实帧裁排。宽轮廓计算使用真实alpha图中1.25px软化后阈值0.055仅作小图近远艺术辨识门槛，非生物或实时模型。
- Dry-Plant-Selection.blend：可编辑小型静态参考场景、两组近/远集合、个别真实近机位和匹配远机位，已重开；默认显示原近件，可以手动切换远选择集合。无实时LOD程序，无游戏代码或部署。未输出GLB，不冒称原复杂透明材质可以在任何引擎直接使用。

## 许可来源
- Grass Medium 02 — Rico Cilliers，https://polyhaven.com/a/grass_medium_02，CC0 1.0。
- Wild Rooibos Bush — James Ray Cock（建模）、Jenelle van Heerden（摄影），https://polyhaven.com/a/wild_rooibos_bush ，CC0 1.0。
- Shrub 02 — Rico Cilliers，https://polyhaven.com/a/shrub_02，CC0 1.0。
- 原晴间云世界图像来自PA51已核Greg Zaal / Jarod Guest等记录，CC0 1.0。棚面为原创普通中性材质，不是新地貌，不计新资产。
此件只用原已合法源。原作者官方许可 https://polyhaven.com/license 及 https://creativecommons.org/publicdomain/zero/1.0/ ；原始作者URL/许可证/文件SHA及以前8组GitHub检索见 prior-PA51-SOURCES.md、prior-PA51-sources.json、prior-PA49-sources.json、prior-PA58-sources.json、prior-sky-sources.json。没有下载任何新素材，不虚报本次新增8组。
'''
(out/'README.md').write_text(text);(out/'完成.txt').write_text('PA119：3个已有许可植物族独立静态美术选型、真实近远图、源SHA、重开已完成。新模型0/新下载0；不改原资产、游戏及地理/物理/军事系统，无部署。\n')
files=['README.md','完成.txt','QA.json','Dry-Plant-Selection.blend','near-study.jpg','near-portrait-A.jpg','near-portrait-C.jpg','near-portrait-D.jpg','near-portraits-contact-sheet.jpg','far-original.jpg','far-light.jpg','far-original-alpha.png','far-light-alpha.png','far-same-camera-compare.jpg','far-same-region-detail.jpg','actual-alpha-footprint-compare.png','prior-PA51-SOURCES.md','prior-PA51-sources.json','prior-PA49-sources.json','prior-PA58-sources.json','prior-sky-sources.json','work/select_specimens.py','work/reopen.py','work/reopen-proof.json','work/package.py']
z=out/'PA-119-Dry-Plant-Selection.zip'
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=6)as f:
 for n in files:f.write(out/n,n)
assert z.stat().st_size<=25_000_000
with zipfile.ZipFile(z)as f:
 assert f.testzip()is None and set(f.namelist())==set(files)
 for n in files:assert sha(out/n)==hashlib.sha256(f.read(n)).hexdigest()
print(z,z.stat().st_size,sha(z),len(files),flush=True)
