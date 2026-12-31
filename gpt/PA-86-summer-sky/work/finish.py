from pathlib import Path
import json,hashlib,shutil
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np
w=Path(__file__).resolve().parent;o=w.parent;base=o.parent/'PA-79-sea-polish'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((o/'QA.json').read_text());prior=json.loads((base/'QA.json').read_text())
old=base/'day-final.jpg';new=o/'summer-after.jpg'
assert sha(old)==prior['real_same_camera_A_B']['day']['actual_new_sha256']
assert sha(base/'Northglass-Cape-sea-polish.blend')==q['before_sha256']
assert sha(o/'Northglass-Cape-summer-sky.blend')==q['candidate_sha256']
shutil.copyfile(old,o/'summer-before.jpg')
a=Image.open(old).convert('RGB');b=Image.open(new).convert('RGB');assert a.size==b.size==(1120,720)
ra=np.asarray(a,dtype='float32');rb=np.asarray(b,dtype='float32')
def luma(x):return x[:,:,0]*.2126+x[:,:,1]*.7152+x[:,:,2]*.0722
def sat(x):return (x.max(2)-x.min(2))/(x.max(2)+1e-6)
roi={'upper photo cloud layer':(50,10,1070,120),'nonuniform middle cloud feather':(50,120,1070,220),'unchanged horizon sky':(5,258,65,274),'original rock appearance check':(450,372,800,505),'original sea appearance check':(150,645,1000,709),'full low scene appearance check':(0,300,1120,720)}
def region(arr,box):
 x1,y1,x2,y2=box;return arr[y1:y2,x1:x2]
def stat(x):
 l=luma(x);p=gaussian_filter(l,1.2);return {'mean_RGB':list(map(float,x.mean((0,1)))),'mean_saturation':round(float(sat(x).mean()),5),'luma_std':round(float(l.std()),5),'lowpass_luma_std':round(float(p.std()),5),'blue_opening_fraction_art_threshold':round(float(np.mean((x[:,:,2]-x[:,:,0]>13)&(sat(x)>.1))),5)}
rs={}
for name,box in roi.items():
 x=region(ra,box);y=region(rb,box);rs[name]={'rect_xyxy':list(box),'before':stat(x),'after':stat(y),'RGB_image_change_MAE_0_to_255':round(float(np.mean(abs(x-y))),5)}
def rowstep(x):
 v=gaussian_filter(luma(x[:242,40:1080]).mean(axis=1),1.2);return {'maximum_adjacent_row_luma_change_100_to_220':round(float(np.max(abs(np.diff(v[100:220])))),5),'entire_sky_max_row_change':round(float(np.max(abs(np.diff(v)))),5)}
q['real_same_camera_before_after']={'before_original_SHA':sha(old),'after_new_SHA':sha(new),'resolution':[1120,720],'samples':34,'seed':37,'regions':rs,'horizontal_transition_check_before':rowstep(ra),'horizontal_transition_check_after':rowstep(rb)}
q['visual_assessment']='Rejected first preview due horizontal cloud distortion; second rigid photographic upper branch with soft nonuniform lower blend provides richer actual cloudy sky opening and almost unchanged horizon. No added weather physics, no repeated cloud sprites. No promise pixel-identical sea/rock rendering; scene data and source illumination unchanged, Monte Carlo differences remain.'
q['rejected_first_preview_sha']=sha(w/'preview-warp-rejected.jpg')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16);head=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',21)
sheet=Image.new('RGB',(1136,420),(18,23,28));d=ImageDraw.Draw(sheet);d.text((9,7),'PA86  |  actual same camera, original coastal art left / summer sky right',font=head,fill=(238,246,249))
for i,(im,t) in enumerate([(a,'Original PA79 sky'),(b,'PA86 photographic cloud art')]):
 x=8+i*564;d.text((x,38),t,font=font,fill=(219,234,240));sheet.paste(im.resize((552,355)),(x,60))
sheet.save(o/'same-camera-comparison.jpg',quality=95)
sks=Image.new('RGB',(1136,323),(18,23,28));d=ImageDraw.Draw(sks);d.text((9,7),'PA86  |  real sky-region crop, upper clouds and feather to original horizon',font=head,fill=(238,246,249))
for i,im in enumerate((a,b)):
 x=8+i*564;d.text((x,38),'Before' if i==0 else 'After',font=font,fill=(219,234,240));sks.paste(im.crop((0,0,1120,276)).resize((552,136)),(x,60));sks.paste(im.crop((0,170,270,315)).resize((552,111)),(x,203))
sks.save(o/'sky-horizon-crop-comparison.jpg',quality=95)
q['comparison_sha']=sha(o/'same-camera-comparison.jpg');q['crop_comparison_sha']=sha(o/'sky-horizon-crop-comparison.jpg')
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
shutil.copyfile(w/'preview-warp-rejected.jpg',o/'first-preview-rejected.jpg')
print(json.dumps(q['real_same_camera_before_after'],indent=2))
