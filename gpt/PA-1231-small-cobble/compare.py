from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
from pathlib import Path
P=Path(__file__).resolve().parent
a,b,c,d=[Image.open(P/n).convert('RGB') for n in ['01-Source-dry-near.jpg','02-Damp-near.jpg','03-Damp-medium-repeats.jpg','04-Overhead-seam-actual.jpg']]
assert a.size==b.size==(1280,850) and c.size==(1280,830) and d.size==(1024,1024)
Y=[np.asarray(i,dtype=float)@[.2126,.7152,.0722] for i in [a,b,d]]
# Measure actual adjacent luma across central exact tile edges of the true 2x2 orthographic render.
# Comparison median of ordinary cross-column/row adjacency excludes only extreme outside picture margin.
g=Y[2];dx=np.abs(np.diff(g,axis=1));dy=np.abs(np.diff(g,axis=0));sx=float(dx[:,511].mean());sy=float(dy[511,:].mean());mx=float(np.median(dx[:,8:-8].mean(0)));my=float(np.median(dy[8:-8,:].mean(1)))
x0,y0,x1,y1=50,80,1230,820;z=[y[y0:y1,x0:x1] for y in Y[:2]]
R={'same_camera_dry_damp':True,'near_encoded_luminance_means':[float(x.mean()) for x in z],'near_luminance_mean_abs_pixel_difference':float(np.abs(z[0]-z[1]).mean()),'overhead_actual_center_joint_adjacent_mean_diff_x':sx,'overhead_actual_ordinary_column_median_adjacent_diff_x':mx,'center_vs_ordinary_ratio_x':sx/mx,'overhead_actual_center_joint_adjacent_mean_diff_y':sy,'overhead_actual_ordinary_row_median_adjacent_diff_y':my,'center_vs_ordinary_ratio_y':sy/my,'measurement_note':'Actual rendered image-space adjacent luma differences, not perfect seams for every view. Source surface is periodic, so natural pattern repeats over larger areas.'}
(P/'visual-compare.json').write_text(json.dumps(R,indent=2)+'\n');print(R)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
W=640;H=425;canvas=Image.new('RGB',(2*W+36,2*(H+44)+25),(23,30,39));dr=ImageDraw.Draw(canvas)
for j,(im,t) in enumerate([(a,'SOURCE DRY / NEAR'),(b,'DAMP ART / SAME NEAR CAMERA'),(c,'DAMP / 16 REPEATED TILES'),(d,'DAMP / 2 x 2 TRUE SEAM VIEW')]):
 x=12+j%2*(W+12);y=12+j//2*(H+44);dr.text((x,y),t,font=font,fill=(239,243,248));im=im.copy();im.thumbnail((W,H),Image.Resampling.LANCZOS);canvas.paste(im,(x,y+28))
dr.text((12,2*(H+44)+2),'Actual Blender renders. No generated picture or real-world route/map.',font=font,fill=(165,179,194));canvas.save(P/'05-Actual-comparison.jpg',quality=94)
