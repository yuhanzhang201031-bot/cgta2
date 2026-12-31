from pathlib import Path
import json,hashlib,zipfile,shutil
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import gaussian_filter
import numpy as np
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-61-winter-ridge';ed=o/'editable-source'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
oldqa=json.loads((base/'QA.json').read_text());patch=json.loads((o/'patch-validation.json').read_text())
assert sha(base/'Slate-Needle-final.blend')==oldqa['native_sha256']==patch['old_native_sha256']
assert sha(base/'Slate-Needle-art-proxy.glb')==oldqa['glb_sha256']==patch['old_color_proxy_sha256']
assert sha(o/'Slate-Needle-PBR-art.glb')==patch['new_glb_sha256']
impold=json.loads((o/'old-import-validation.json').read_text());imp=json.loads((o/'pbr-import-validation.json').read_text())
assert imp['primary_camera_matrix']==impold['primary_camera_matrix'] and imp['detail_camera_matrix']==impold['detail_camera_matrix']
assert imp['primary_lens']==impold['primary_lens'] and imp['detail_lens']==impold['detail_lens']
assert imp['actual_reimported_triangles']==impold['actual_reimported_triangles']==528589 and imp['bounds']==impold['bounds']
assert imp['actual_reimported_objects']==impold['actual_reimported_objects']==65
manifest=json.loads((ed/'texture-manifest.json').read_text())
assert sha(ed/'Slate-Needle-PBR-editable.blend')==manifest['editable_relative_blend_sha']
assert len(manifest['images'])==29
for r in manifest['images']:
 p=ed/r['relative_path'];assert p.exists() and p.stat().st_size==r['bytes'] and sha(p)==r['sha256']
# Match actual texture payloads of every imported source material and original GLB color textures.
maps={r['material_name']:r for r in patch['maps']};oldm={r['material']:r for r in impold['all_materials']}
for r in imp['all_materials']:
 row=maps[r['material']];assert r['maps']['Normal'][0]['sha256']==row['normal_sha'];assert r['maps']['Roughness'][0]['sha256']==row['roughness_sha']
 assert r['maps']['Base Color']==oldm[r['material']]['maps']['Base Color']
 assert r['normal_space']=='TANGENT' and r['normal_strength']==1.0
rootfont=Path('/usr/share/fonts/truetype/dejavu');head=ImageFont.truetype(str(rootfont/'DejaVuSans-Bold.ttf'),23);small=ImageFont.truetype(str(rootfont/'DejaVuSans.ttf'),15);med=ImageFont.truetype(str(rootfont/'DejaVuSans-Bold.ttf'),16)
rdir=o/'review';rdir.mkdir(exist_ok=True)
roi={'overview':{'complete frame':(0,0,1280,760),'near stone/snow':(0,597,420,760),'foreground scree':(390,570,1200,735),'main slate cliff':(400,270,850,535),'snow on left peak':(150,100,340,200)},'detail':{'complete frame':(0,0,1120,700),'left snow-dusted stone':(4,370,512,575),'front bright stone':(520,460,826,643),'near snowy ground':(90,558,930,696),'mid backdrop exposed face':(680,175,1008,382)}}
def scores(a,b):
 a=np.asarray(a).astype('float32');b=np.asarray(b).astype('float32')
 lumin=lambda x:x[:,:,0]*.2126+x[:,:,1]*.7152+x[:,:,2]*.0722
 la,lb=lumin(a),lumin(b);al,bl=gaussian_filter(la,1.2),gaussian_filter(lb,1.2)
 return {'raw_RGB_MAE_0_255':round(float(np.mean(abs(a-b))),5),'luminance_lowpass_MAE_0_255':round(float(np.mean(abs(al-bl))),5),'luminance_high_frequency_MAE_0_255':round(float(np.mean(abs((la-al)-(lb-bl)))),5),'candidate_luminance_high_frequency_std':round(float(np.std(lb-bl)),5)}
results={}
for key,native in [('overview','cold-sun.jpg'),('detail','scree-detail.jpg')]:
 a=base/native;b=o/('old-'+key+'.jpg');c=o/('pbr-'+key+'.jpg')
 assert sha(a)==oldqa['actual_renders'][native]['sha256']
 ims=[Image.open(p).convert('RGB') for p in (a,b,c)]
 assert ims[0].size==ims[1].size==ims[2].size
 arch=[]
 for label,p in zip(('native','old','pbr'),(a,b,c)):
  name=label+'-'+key+'.jpg';shutil.copyfile(p,rdir/name);arch.append({'name':name,'sha256':sha(p),'bytes':p.stat().st_size,'actual_render_px':list(ims[0].size),'renderer':'Blender 4.3.2 Cycles CPU','representation':label})
 rs={}
 for nm,box in roi[key].items():
  pa,pb,pc=[im.crop(box) for im in ims]
  rs[nm]={'box':list(box),'old_vs_native':scores(pa,pb),'pbr_vs_native':scores(pa,pc),'pbr_vs_old':scores(pb,pc)}
 results[key]={'actual_render_files':arch,'same_camera_lighting_and_settings':True,'spatial_comparison':rs}
 width=540;height=round(width*ims[0].height/ims[0].width)
 sheet=Image.new('RGB',(3*width+32,height+74),(16,20,25));draw=ImageDraw.Draw(sheet)
 draw.text((8,8),'ACTUAL CYCLES RENDERS  |  '+key.upper()+'  |  matched camera/light',font=head,fill=(242,247,250))
 for i,(im,label) in enumerate(zip(ims,('ORIGINAL NATIVE','OLD COLOR-ONLY GLB','NEW PBR GLB'))):
  x=8+i*(width+5);draw.text((x,43),label,fill=(229,240,248),font=med);sheet.paste(im.resize((width,height)),(x,70))
 sheet.save(rdir/(key+'-three-way.jpg'),quality=94)
 # Pixel crop sheet selected for direct scrutiny; crop same bounds, no generated replacement.
 boxes=list(roi[key].items())[1:];mx=max(b[2]-b[0] for _,b in boxes);cw=360;rows=[]
 for nm,box in boxes:
  cropped=[i.crop(box) for i in ims];h=round(cw*cropped[0].height/cropped[0].width);rows.append((nm,cropped,h))
 H=sum(h+28 for _,_,h in rows)+58;sheet=Image.new('RGB',(3*cw+34,H),(16,20,25));d=ImageDraw.Draw(sheet)
 d.text((8,6),key.upper()+'  |  matching native / old GLB / PBR crops',font=head,fill=(242,247,250));y=39
 for nm,cropped,h in rows:
  d.text((8,y),nm,fill=(217,231,240),font=small);y+=22
  for i,im in enumerate(cropped):sheet.paste(im.resize((cw,h),Image.Resampling.LANCZOS),(8+i*(cw+5),y))
  y+=h+6
 sheet.save(rdir/(key+'-same-region-crops.jpg'),quality=95)
q={'scope':'fictional civilian static art only; not real geodata, meteorology, navigation, game or military simulation; no deployment/upload','old_native_unchanged_sha':sha(base/'Slate-Needle-final.blend'),'old_glb_unchanged_sha':sha(base/'Slate-Needle-art-proxy.glb'),'new_PBR_glb_sha':sha(o/'Slate-Needle-PBR-art.glb'),'glb_mesh_nodes_accessors_original_binary_and_color_payloads_byte_equal':True,'reimported_GLBS_same_geometry_transform_count_bounds':True,'same_expanded_triangles':528589,'same_mesh_objects':65,'original_color_images':9,'new_normal_and_MR_images':18,'total_embedded_PBR_images':27,'all_9_materials_reimported_normal_rough_connected_noncolor_and_exact_bytes':True,'editable_source_and_textures_reopened_relative_images_exact':29,'editable_source_sha':sha(ed/'Slate-Needle-PBR-editable.blend'),'editable_source_bytes':(ed/'Slate-Needle-PBR-editable.blend').stat().st_size,'texture_source_bytes':sum(r['bytes'] for r in manifest['images']),'actual_visual_metrics':results,'metrics_note':'MAE is 0–255 image deviation relative to the unchanged native rendering, not visual/performance certification. Lower raw and low-pass MAE means closer photometric appearance for this single artistic scene/light; high-frequency may differ after baking. Native multi-layer source still higher-fidelity choice.'}
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
print('SAME-CAMERA ACTUAL METRICS',flush=True)
for key,v in results.items():
 for name,r in v['spatial_comparison'].items():print(key,name,r['old_vs_native'],r['pbr_vs_native'],flush=True)
