from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib
R=Path(__file__).resolve().parent;P=R/'01-before-PA154-exact.jpg';Q=R/'02-after-same-camera.jpg'
A=Image.open(P).convert('RGB');B=Image.open(Q).convert('RGB');assert A.size==B.size==(1480,920)
a=json.loads((R/'before-render-record.json').read_text());b=json.loads((R/'after-render-record.json').read_text())
assert a['samples']==b['samples']==52 and a['resolution']==b['resolution']==[1480,920] and a['position']==b['position'] and a['rotation']==b['rotation'] and a['lens']==b['lens']
f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';font=ImageFont.truetype(f,23);small=ImageFont.truetype(f,17);title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',30)
def page(name,headline,sub,rows,w):
 h=[round(row[0][0].height*w/row[0][0].width)+53 for row in rows];im=Image.new('RGB',(2*w+60,100+sum(h)),(22,29,38));d=ImageDraw.Draw(im);d.text((20,15),headline,font=title,fill=(248,249,251));d.text((20,57),sub,font=small,fill=(169,192,209))
 y=100
 for row,dy in zip(rows,h):
  for i,(src,label) in enumerate(row):
   x=20+i*(w+20);d.text((x,y+5),label,font=font,fill=(231,240,248));im.paste(src.resize((w,round(src.height*w/src.width)),Image.Resampling.LANCZOS),(x,y+32))
  y+=dy
 im.save(R/name,quality=92,subsampling=0,optimize=True)
page('PA163-固定机位全图前后对照.jpg','PA163 | Same-camera real render comparison','PA154 original exact image / PA163 isolated art scene. Vehicles, road and main shop front unchanged.',[[(A,'Before: original PA154'),(B,'After: four reused storefronts')]],1150)
# Left low-rise region and right side are cropped from the genuine fixed-camera 1480x920 images.
left=(0,60,665,470);right=(1140,235,1280,470)
page('PA163-低楼和侧墙实图裁片.jpg','PA163 | Focused facade comparison','Original-pixel crops enlarged only for visual inspection; not new renders or extra detail.',[[(A.crop(left),'Original low background facades'),(B.crop(left),'Four independent detailed facades')],[(A.crop(right),'Original hard dark side frame'),(B.crop(right),'Reversible side art layers')]],720)
reg={'left_target':left,'kiln_side_crop':right,'foreground_road_and_vehicles':(430,520,1200,760),'central_main_shop_front':(700,250,1140,390)}
diff={}
for k,r in reg.items():
 p=np.array(A.crop(r),dtype=float);q=np.array(B.crop(r),dtype=float);dd=np.abs(p-q);diff[k]={'pixel_region':r,'mean_absolute_RGB_channel_delta_0_255':float(dd.mean()),'pixel_mean_RGB_delta_90th':float(np.percentile(dd.mean(2),90))}
(R/'render-region-difference.json').write_text(json.dumps({'matched_camera_before':a,'matched_camera_after':b,'region_image_differences':diff,'notes':'RGB render differences can include indirect light and sampling. Geometry and view occlusion evidence separate; not image-perfect proof.'},indent=2,ensure_ascii=False));print('COMPARE_PASS',diff)
