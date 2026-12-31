import json,hashlib,struct
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
q=json.loads((w/'raw-QA.json').read_text());ed=json.loads((w/'editable-reopen.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
a=np.asarray(Image.open(out/'A-PA94-original.jpg').convert('RGB'),dtype=np.float32);b=np.asarray(Image.open(out/'B-broken-ridge.jpg').convert('RGB'),dtype=np.float32)
ma=np.asarray(Image.open(out/'A-PA94-mask.png').convert('L'))>=128;mb=np.asarray(Image.open(out/'B-ridge-mask.png').convert('L'))>=128
assert a.shape==b.shape and ma.shape==mb.shape==a.shape[:2];H,W=ma.shape
top_a=ma.argmax(axis=0);top_b=mb.argmax(axis=0);assert np.all(ma.any(0)) and np.all(mb.any(0))
roi=(645,750);ch=slice(*roi);aa=top_a[ch];bb=top_b[ch];threshold=14
d=ma^mb;ys,xs=np.nonzero(d)
before_peak=int(aa.min());after_peak=int(bb.min());oldcap=int(np.sum(aa<=before_peak+threshold));newcap=int(np.sum(bb<=after_peak+threshold))
# actual screen-space apex changes of fictional decorative ridge, not real geography.
screen={'full_frame_resolution':[W,H],'comparison_sculpt_cap_screen_x_range':list(roi),'old_cap_highest_row':before_peak,'new_cap_highest_row':after_peak,'old_cap_columns_within_14_pixels_of_highest':oldcap,'new_cap_columns_within_14_pixels_of_highest':newcap,'cap_broadening_ratio':newcap/max(1,oldcap),'changed_visible_silhouette_pixel_count':int(d.sum()),'different_shape_pixels_fraction_of_frame':float(d.mean()),'mask_change_bbox_xyxy':[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())],'all_sculpt_mask_IoU':float((ma&mb).sum()/(ma|mb).sum()),'top_outline_max_difference_local_px':int(abs(aa-bb).max()),'max_outline_difference_outside_broader_screen_window_480_910':int(abs(np.r_[top_a[:480]-top_b[:480],top_a[910:]-top_b[910:]]).max())}
fl=abs(a-b);lpf=abs(gaussian_filter(a,(2,2,0))-gaussian_filter(b,(2,2,0)))
screen['central_detail_crop_RGB_MAE_0_255']=float(fl[95:480,560:850].mean())
screen['outside_left_0_450_RGB_MAE_0_255']=float(fl[:,:450].mean())
screen['outside_right_950_1280_RGB_MAE_0_255']=float(fl[:,950:].mean())
screen['central_crop_lowpass_RGB_MAE_0_255']=float(lpf[95:480,560:850].mean())
screen['note']='Actual old PA94 render already independently reimported/verified; actual new GLB render at same camera, light, seed, and samples. Broadened crest is artistic, outline changes deliberately distinct. It remains a fictional decorative mountain sculpt, not a physical/real terrain model.'
glb=out/'Slate-Needle-broken-ridge-art.glb';data=glb.read_bytes();magic,version,total=struct.unpack_from('<4sII',data,0);assert magic==b'glTF' and version==2 and total==len(data)
ln,tag=struct.unpack_from('<I4s',data,12);jj=json.loads(data[20:20+ln]);assert tag==b'JSON'
assert len(jj['nodes'])==1 and len(jj['meshes'])==1 and len(jj['images'])==3 and all('bufferView'in i and 'uri'not in i for i in jj['images']) and all('uri'not in i for i in jj['buffers'])
assert not any('draco' in e.lower() for e in jj.get('extensionsUsed',[]))
gate={'old_exact_PA94_reimport_reference':sha(root/'PA-94-ridge-far/B-full.jpg')==q['original_A_actual_RGBA_render_sha256'],'same_triangle_count':q['before']['triangles']==q['actual_reimported']['triangles'],'at_least_12px_local_silhouette_change':screen['top_outline_max_difference_local_px']>=12,'cap_within_14px_of_peak_at_least_1_4x':screen['cap_broadening_ratio']>=1.4,'no_broad_outline_deterioration':screen['max_outline_difference_outside_broader_screen_window_480_910']<=2,'mask_difference_below_1pct_frame':screen['different_shape_pixels_fraction_of_frame']<=.01,'unchanged_area_source_coordinates_equal':q['local_geometry']['outside_mask_actual_coordinate_byte_equal'],'other_objects_preserved':q['other_objects_geometry_UV_transforms_material_maps_exact'],'editor_reopened_with_all_three_textures':ed['actual_reopen']}
q.update({'actual_sculpt_screen_shapes':screen,'quality_gate':gate,'glb_image_dependencies_3_embedded_no_external_no_draco':True,'editor_reopen':ed})
# Label actual frame pair, crop not independently generated artwork.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def pair(filename,box=None):
 ims=[Image.open(out/name).convert('RGB')for name in ['A-PA94-original.jpg','B-broken-ridge.jpg']]
 if box:ims=[im.crop(box)for im in ims]
 scale=min(1.,700/ims[0].width)
 ims=[im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)for im in ims]
 cw=ims[0].width*2+24;chh=ims[0].height+78;r=Image.new('RGB',(cw,chh),(24,31,39));dr=ImageDraw.Draw(r)
 dr.text((12,9),'A  PA94 pointed crest',font=font,fill=(242,245,250));dr.text((12+ims[0].width,9),'B  PA100 asymmetric crest',font=font,fill=(242,245,250))
 r.paste(ims[0],(6,38));r.paste(ims[1],(18+ims[0].width,38))
 dr.text((12,chh-29),'Actual same-camera renders; localized ornamental ridge edit only.',font=small,fill=(180,200,214))
 r.save(out/filename,quality=95)
pair('same-camera-main.jpg');pair('same-camera-ridge-close.jpg',(540,65,865,475))
# Visualize actual old/new silhouette traces on one source-cropped image, no simulated result.
x0,y0,x1,y1=550,65,845,232
crop=Image.open(out/'B-broken-ridge.jpg').convert('RGB').crop((x0,y0,x1,y1));r=Image.new('RGB',(2*crop.width,2*crop.height+65),(24,31,39));r.paste(crop.resize((2*crop.width,2*crop.height),Image.Resampling.LANCZOS),(0,0));dr=ImageDraw.Draw(r)
for arr,col in [(top_a,(240,97,95)),(top_b,(84,223,211))]:
 pts=[(2*(i-x0),2*(int(arr[i])-y0))for i in range(x0,x1)]
 dr.line(pts,fill=col,width=3)
dr.text((9,2*crop.height+5),f'Old cap {oldcap}px   New cap {newcap}px',font=small,fill=(235,240,245))
dr.text((9,2*crop.height+29),'Red: actual PA94 mask    Teal: actual PA100 mask',font=small,fill=(180,200,214));r.save(out/'actual-crest-outline.jpg',quality=94)
(out/'QA.json').write_text(json.dumps(q,indent=2));print(json.dumps(screen,indent=2));print('GATES',gate,flush=True)
