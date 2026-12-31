from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import hashlib,json,zipfile,shutil,numpy as np
o=Path(__file__).resolve().parent.parent;root=o.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((o/'QA.json').read_text());assert q['same_actual_camera_resolution_seed_samples_and_original_overcast_photo']
old=root/'PA-151-openwater-isle/farwater-overcast.jpg';assert sha(old)==q['source_actual_before_SHA'];assert sha(o/'low-mist-actual.jpg')==q['new_actual_after_SHA']
assert sha(o/'Farwater-Low-Mist.blend')==q['source_proof']['candidate_blend_sha256']
shutil.copyfile(old,o/'original-overcast-actual.jpg')
a=Image.open(old).convert('RGB');b=Image.open(o/'low-mist-actual.jpg').convert('RGB')
assert a.size==(1260,760) and b.size==a.size
arr1=np.asarray(a,dtype=np.float32);arr2=np.asarray(b,dtype=np.float32)
lum=lambda x:x@np.array([.2126,.7152,.0722],dtype=np.float32)
regions={
 'upper slate cloud palette':(50,30,1210,220),
 'middle photographic low cloud':(50,238,1210,320),
 'main far rock face':(455,378,808,424),
 'main island water contact band':(425,421,852,453),
 'open low horizon left':(12,387,240,435),
 'far left isolated rock':(269,412,328,427),
 'foreground reflective texture':(100,570,1150,735)}
report={}
for tag,(x1,y1,x2,y2) in regions.items():
 x=arr1[y1:y2,x1:x2];y=arr2[y1:y2,x1:x2]
 before=gaussian_filter(lum(x),2);after=gaussian_filter(lum(y),2)
 report[tag]={'ROI_xyxy':[x1,y1,x2,y2],'before_mean_RGB':list(map(float,x.mean((0,1)))),'after_mean_RGB':list(map(float,y.mean((0,1)))),'before_luma_mean':float(before.mean()),'after_luma_mean':float(after.mean()),'before_lowpass_luma_std':float(before.std()),'after_lowpass_luma_std':float(after.std()),'lowpass_contrast_ratio':float(after.std()/max(1e-8,before.std())),'RGB_MAE':float(np.mean(np.abs(x-y))),'lowpass_RGB_MAE':float(np.mean(np.abs(gaussian_filter(x,(2,2,0))-gaussian_filter(y,(2,2,0)))))}
q['actual_image_region_diagnostics']=report
# Record the horizontal edge changes; art margin / brush is not actual air, water or visibility.
horiz={}
for tag,x in [('before',arr1),('after',arr2)]:
 vals=[]
 for x1,x2 in [(25,170),(1085,1235)]:
  sky=x[390:400,x1:x2];sea=x[415:425,x1:x2]
  row=gaussian_filter(lum(x[370:455,x1:x2]).mean(1),1.2)
  vals.append({'x_range':[x1,x2],'adjacent_sky_water_RGB_step':float(np.abs(sky.mean((0,1))-sea.mean((0,1))).mean()),'max_row_step_lowpass':float(np.max(np.abs(np.diff(row))))})
 horiz[tag]=vals
q['art_horizon_diagnostic']=horiz
deps=[('PA-151-openwater-isle/PA-151-Farwater-Island-Art.zip','5c8a8f802e559f339cbea826ce0f5c1731170b4858e7c6cdafa1391ee540900a'),('PA-48-weather/PA-48-Northglass-Weather.zip','36c2a7c32b36858427872721dd6cb379c8db3ada39ec610412cf0ffbaf27ebeb'),('PA-86-summer-sky/PA-86-Northglass-Cape-summer-sky.zip','3640a334d6ffc00a6deed81d3523151b05d865b0fc81836650e30a487917e6ef'),('PA-90-portable-sky/PA-90-Summer-Sky-visual-board.zip','35a2fd5362e6bffb9aa6a1ad620698ee752007998c083eb00566ba5135fd62e5')]
archives={}
for rel,h in deps:
 p=root/rel;assert sha(p)==h
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;cnt=len(z.infolist())
 archives[p.name]={'sha256':h,'bytes':p.stat().st_size,'CRC_passed':True,'members':cnt}
q['prior_source_archive_check']=archives
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
sheet=Image.new('RGB',(1276,880),(18,26,32));dr=ImageDraw.Draw(sheet);dr.text((9,7),'Low mist | actual fixed-camera original vs new visual artwork',font=font,fill='white')
for i,(im,label) in enumerate([(a,'Original PA151 overcast, verified actual render'),(b,'PA157 static low-mist art, new actual render')]):
 x=8+i*634
 dr.text((x,40),label,font=small,fill='white');sheet.paste(im.resize((626,378),Image.Resampling.LANCZOS),(x,66))
 for y,box,txt in [(452,(245,330,1000,470),'Actual distant rock and low veil detail'),(611,(20,32,1240,300),'Actual upper cloud tonal layer detail'),(776,(200,570,1070,718),'Actual foreground texture preserved')]:
  dr.text((x,y),txt,font=small,fill='white')
  crop=im.crop(box);maxh=67 if y==776 else (133 if y==611 else 116);crop.thumbnail((626,maxh),Image.Resampling.LANCZOS)
  # Use full-height proportional display; not retouched beyond cropping/resizing.
  sheet.paste(crop,(x+(626-crop.width)//2,y+24))
sheet.save(o/'same-camera-mist-comparison.jpg',quality=94)
q['actual_comparison_sha256']=sha(o/'same-camera-mist-comparison.jpg')
q['result_scope']='Independent static fictional natural fog-like visual variation; preserve original PA151. The RGBA layer is fixed screen-space authored art, not real atmospheric data. Existing 13 source image bytes and all geometry unchanged. No actual weather/water motion/nav/game integration.'
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
for n,r in report.items():print(n,round(r['before_luma_mean'],3),round(r['after_luma_mean'],3),'lowpass contrast ratio',round(r['lowpass_contrast_ratio'],4),'RGB MAE',round(r['RGB_MAE'],3),'lowpass',round(r['lowpass_RGB_MAE'],3))
print(horiz)
