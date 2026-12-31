from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import numpy as np,json
P=Path(__file__).resolve().parent
names=['01-Original-local.jpg','02-Revised-local.jpg'];im=[Image.open(P/n).convert('RGB') for n in names];assert all(i.size==(1170,850) for i in im)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
labelfont=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
out=Image.new('RGB',(1440,837),(24,31,40));d=ImageDraw.Draw(out)
crop=(185,178,982,826);ww=700;hh=569
for j,i in enumerate(im):
 xx=12+j*714;d.text((xx,12),['ORIGINAL PA97','PA101 - LOCAL CORRECTION'][j],font=font,fill=(240,244,249));out.paste(i.crop(crop).resize((ww,hh),Image.Resampling.LANCZOS),(xx,43))
# Crown-only detail enlarged identically; far stays original.
crown=(425,392,629,467)
for j,i in enumerate(im):
 xx=12+j*714
 out.paste(i.crop(crown).resize((526,194),Image.Resampling.LANCZOS),(xx,632))
 d.text((xx+535,643),'CROWN',font=labelfont,fill=(230,232,235))
 d.text((xx+535,666),'same crop',font=labelfont,fill=(170,183,199))
out.save(P/'03-Actual-local-comparison.jpg',quality=94)
Y=[np.asarray(i,dtype=np.float64)@[.2126,.7152,.0722] for i in im]
# Fixed narrow ROI inside the old near-black inter-shell void, excludes door and window natural shadows.
r=(919,450,925,750)
a,b=[y[r[1]:r[3],r[0]:r[2]] for y in Y]
# Independent natural dark shadow in the unchanged central door recess; not artificially brightened.
s=(470,499,495,725)
c,e=[y[s[1]:s[3],s[0]:s[2]] for y in Y]
qa={'same_camera_resolution':[1170,850],'crop_comparison_no_retouch':True,'recessed_inter_shell_gap_roi':{'coordinates_xyxy':r,'pixel_count':a.size,'encoded_average_original':float(a.mean()),'encoded_average_revised':float(b.mean()),'below_30_pixel_count_original':int((a<30).sum()),'below_30_pixel_count_revised':int((b<30).sum())},'separate_natural_door_shadow_roi':{'coordinates_xyxy':s,'encoded_average_original':float(c.mean()),'encoded_average_revised':float(e.mean()),'below_30_pixel_count_original':int((c<30).sum()),'below_30_pixel_count_revised':int((e<30).sum())}}
(P/'visual-compare.json').write_text(json.dumps(qa,indent=2)+'\n');print(qa)
