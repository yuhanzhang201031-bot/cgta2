from pathlib import Path
import hashlib,json,zipfile
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np
o=Path(__file__).resolve().parent.parent;root=o.parent
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1<<22),b''):h.update(b)
 return h.hexdigest()
q=json.loads((o/'QA.json').read_text())
assert q['final_saved_source_reopened_day_and_mesh_count'] and sha(o/'Farwater-Island.blend')==q['new_blend_sha256']
for name,data in q['actual_frames'].items():assert sha(o/(name+'.jpg'))==data['sha256']
# Keep only licensed previous archives as dependency proof; confirm SHA/CRC without extracting.
ref=[('PA-79-sea-polish/PA-79-Northglass-Cape-sea-polish.zip','85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032'),('PA-86-summer-sky/PA-86-Northglass-Cape-summer-sky.zip','3640a334d6ffc00a6deed81d3523151b05d865b0fc81836650e30a487917e6ef'),('PA-37-v2-water/PA-37-v2-Water.zip','f05b9d43957949d0413c08fef256558e4202c3fa3a83a049645c176cba02aa45')]
old={}
for rel,h in ref:
 p=root/rel;assert sha(p)==h
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;n=len(z.infolist())
 old[p.name]={'sha256':h,'CRC_passed':True,'members':n,'bytes':p.stat().st_size}
q['source_archives']=old
photos={}
for name,data in q['actual_frames'].items():
 im=Image.open(o/(name+'.jpg')).convert('RGB');assert im.size==(1260,760)
 photos[name]=im
 a=np.array(im,dtype=np.float32)
 horizon=[] 
 for x1,x2 in [(20,175),(1085,1235)]:
  sky=a[390:400,x1:x2];water=a[415:425,x1:x2]
  lum=lambda p:p@np.array([.2126,.7152,.0722],dtype='float32')
  row=gaussian_filter(lum(a[385:440,x1:x2]).mean(1),1.2)
  horizon.append({'x_range':[x1,x2],'upper_y':[390,400],'lower_y':[415,425],'neighbor_RGB_mean_step':float(np.abs(sky.mean((0,1))-water.mean((0,1))).mean()),'max_row_step_after_1p2px_smoothing':float(np.max(np.abs(np.diff(row))))})
 q.setdefault('actual_open_horizon_visual_diagnostics',{})[name]=horizon
 # Show retained color gradation, not a flat color patch.
 fore=a[540:735,150:1110];l=fore@np.array([.2126,.7152,.0722],dtype='float32')
 q.setdefault('foreground_water_display_visual_diagnostics',{})[name]={'mean_RGB':list(map(float,fore.mean((0,1)))),'blurred_luma_std':float(gaussian_filter(l,2).std()),'luma_p5_p50_p95':list(map(float,np.quantile(l,[.05,.5,.95])))}
f0=Image.open(o/'work/preview-1-rejected.jpg').convert('RGB');f1=Image.open(o/'work/preview-day.jpg').convert('RGB')
assert f0.size==(756,456) and f1.size==f0.size
def edge(im):
 a=np.array(im,dtype=np.float32);x=383
 strip=a[:,x-1:x+2,:].mean(1)
 return next(y for y in range(185,240) if strip[y,0]-strip[y,2]>5 and strip[y+1,0]-strip[y+1,2]>5)
q['rejected_first_preview_and_selected_revised_preview']={'size':[756,456],'same_fixed_art_camera':'same script camera/lens, collection adjusted only; low preview not final image','old_rejected_SHA':sha(o/'work/preview-1-rejected.jpg'),'revised_preview_SHA':sha(o/'work/preview-day.jpg'),'middle_pixel_column':383,'original_first_warm_land_edge_y':edge(f0),'new_first_warm_land_edge_y':edge(f1),'note':'Screen-color threshold only (red minus blue >5); visual narrow spike removed, not actual topographic elevation or physical metric.'}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
sheet=Image.new('RGB',(1276,820),(18,26,32));dr=ImageDraw.Draw(sheet);dr.text((8,8),'Farwater | independent static scenic island art / actual two renders',font=font,fill='white')
for i,tag in enumerate(['farwater-day','farwater-overcast']):
 x=8+i*634;dr.text((x,42),('Day / photographic summer world' if i==0 else 'Overcast / same art composition'),font=small,fill='white')
 im=photos[tag];sheet.paste(im.resize((626,378),Image.Resampling.LANCZOS),(x,66))
 dr.text((x,459),'Actual island contact detail / fixed same-camera crop',font=small,fill='white')
 crop=im.crop((250,320,990,455));sheet.paste(crop.resize((626,114),Image.Resampling.LANCZOS),(x,484))
 dr.text((x,612),'Actual open horizon crop',font=small,fill='white')
 crop=im.crop((0,375,230,455));sheet.paste(crop.resize((520,181),Image.Resampling.LANCZOS),(x,638))
sheet.save(o/'day-overcast-actual-compare.jpg',quality=94)
sheet=Image.new('RGB',(1088,544),(18,26,32));dr=ImageDraw.Draw(sheet);dr.text((8,8),'Actual rejected vs corrected art preview / identical camera',font=font,fill='white')
for i,(im,label) in enumerate([(f0,'Rejected narrow central spike and exposed green gap'),(f1,'Corrected low silhouette and rocky contact')]):
 x=8+i*540;dr.text((x,43),label,font=small,fill='white')
 sheet.paste(im.resize((528,318),Image.Resampling.LANCZOS),(x,70))
 crop=im.crop((195,183,553,271));sheet.paste(crop.resize((528,130),Image.Resampling.LANCZOS),(x,404))
sheet.save(o/'preview-rejection-actual-compare.jpg',quality=95)
q['comparison_images_sha256']={n:sha(o/n) for n in ['day-overcast-actual-compare.jpg','preview-rejection-actual-compare.jpg']}
q['scope_review']='New fictional natural sea/isle composition only, original PA79/86 still separate. No geographic data, no military/weapon/base/target, no physics/weather/hydrodynamics/navigation, no gameplay/runtime proof, no deploy.'
q['editor_notes']='Packed Blender only; fixed-day World default; two existing CC0 HDR art worlds with selector 0/1. Complex world/material camera-only display washes may not transfer to GLB, so not exported. No actual model identity newly counted from reused scan assets; one new scene and original static sculpture/surface only.'
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
print('PROOF',q['new_blend_sha256'],q['actual_mesh_objects'],q['actual_mesh_datablocks'],q['expanded_triangles'],q['rejected_first_preview_and_selected_revised_preview'],q['actual_open_horizon_visual_diagnostics'],flush=True)
