from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import json,hashlib,shutil,numpy as np,zipfile
w=Path(__file__).resolve().parent;o=w.parent;base=o.parent/'PA-37-v2-water'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((o/'QA.json').read_text());oldq=json.loads((base/'QA.json').read_text())
assert sha(base/'Northglass-Cape-water-v2.blend')==q['old_source_sha256']
assert sha(o/'Northglass-Cape-sea-polish.blend')==q['new_candidate_sha256']
ims={}
for tag in ['day','overcast']:
 a=base/(tag+'-after.jpg');b=o/('gated-'+tag+'-after.jpg')
 assert sha(a)==oldq['actual_frames'][tag+'-after.jpg']['sha256']
 shutil.copyfile(a,o/(tag+'-before.jpg'));shutil.copyfile(b,o/(tag+'-final.jpg'))
 ims[tag]=[Image.open(p).convert('RGB') for p in [a,b]]
 assert all(im.size==(1120,720) for im in ims[tag])
def rgb(im):return np.asarray(im,dtype='float32')
def lum(x):return x[:,:,0]*.2126+x[:,:,1]*.7152+x[:,:,2]*.0722
def sat(x):return (x.max(2)-x.min(2))/(x.max(2)+1e-6)
roi={'shore-adjacent water':(300,573,920,620),'foreground wider water':(150,645,1000,709),'open left water':(6,320,58,435),'dry rock check':(450,372,800,505),'unchanged sky check':(100,40,1000,200)}
def compare_roi(a,b,box):
 aa=rgb(a.crop(box));bb=rgb(b.crop(box));la=lum(aa);lb=lum(bb)
 a_low=gaussian_filter(la,1.5);b_low=gaussian_filter(lb,1.5)
 return {'box_xyxy':list(box),'old_mean_saturation':round(float(sat(aa).mean()),5),'new_mean_saturation':round(float(sat(bb).mean()),5),'old_luma_lowpass_std':round(float(a_low.std()),5),'new_luma_lowpass_std':round(float(b_low.std()),5),'old_luma_highfreq_std':round(float((la-a_low).std()),5),'new_luma_highfreq_std':round(float((lb-b_low).std()),5),'RGB_change_MAE_not_quality_score':round(float(np.mean(abs(aa-bb))),5)}
def horizon(a):
 x=rgb(a)
 sky=x[258:274,5:65];water=x[279:294,5:65]
 row=lum(x[235:355,5:65]).mean(1);row=gaussian_filter(row,1.3)
 return {'above_sky_mean_rgb':list(map(float,sky.mean((0,1)))),'below_water_mean_rgb':list(map(float,water.mean((0,1)))),'horizon_rgb_mean_step':round(float(np.mean(abs(sky.mean((0,1))-water.mean((0,1))))),5),'horizon_luminance_mean_step':round(float(abs(lum(sky).mean()-lum(water).mean())),5),'peak_row_step_near_horizon_after_1.3px_filter':round(float(np.max(abs(np.diff(row[32:52])))),5)}
metrics={}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16);med=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
sheet=Image.new('RGB',(1136,812),(18,24,29));d=ImageDraw.Draw(sheet);d.text((8,8),'PA79  |  actual matched art camera and original lighting',font=med,fill=(243,249,251));y=42
for tag,(a,b) in ims.items():
 h1,h2=horizon(a),horizon(b)
 metrics[tag]={'actual_old_sha256':sha(o/(tag+'-before.jpg')),'actual_new_sha256':sha(o/(tag+'-final.jpg')),'resolution':[1120,720],'horizon_sample':{'x_range':[5,65],'old_above_y':[258,274],'old_below_y':[279,294],'old':h1,'new':h2,'RGB_step_reduction_pct':round(100*(1-h2['horizon_rgb_mean_step']/h1['horizon_rgb_mean_step']),4)},'other_matched_regions':{n:compare_roi(a,b,v) for n,v in roi.items()}}
 d.text((8,y),tag.upper()+'     original v2 left / PA79 right',font=font,fill=(219,232,238));y+=23
 for i,im in enumerate([a,b]):sheet.paste(im.resize((552,355)),(8+i*564,y))
 y+=361
sheet.save(o/'comparison.jpg',quality=94)
# One matched crop panel with actual image crops, clear horizon and foreground.
boxes=[('horizon at left', (0,240,240,328)),('shore color/short reflections',(300,558,920,637)),('open and foreground water',(100,624,1000,717))]
for tag,(a,b) in ims.items():
 cw=540;rows=[]
 for n,box in boxes:
  x=a.crop(box);y=b.crop(box);h=round(cw*x.height/x.width);rows.append((n,x,y,h))
 ht=48+sum(h+25 for _,_,_,h in rows);sheet=Image.new('RGB',(1102,ht),(18,23,28));dr=ImageDraw.Draw(sheet);dr.text((8,6),tag.upper()+'  |   same-region matched real renders',font=med,fill=(244,248,251));y=36
 for n,x,xx,h in rows:
  dr.text((8,y),n+'   before left / after right',font=font,fill=(219,233,240));y+=21;sheet.paste(x.resize((cw,h),Image.Resampling.LANCZOS),(8,y));sheet.paste(xx.resize((cw,h),Image.Resampling.LANCZOS),(554,y));y+=h+4
 sheet.save(o/(tag+'-detail-comparison.jpg'),quality=94)
q['real_same_camera_A_B']=metrics;q['original_old_frames_verified_exact']=True;q['actual_preview_before_camera_only_gate']='First visual prototype rejected from final because the painterly wash should be limited to camera rays; final renders reflect gate only.'
q['comparison_sha256']=sha(o/'comparison.jpg')
q['art_texture_periodicity_note']='Source and new texture fields one-off (not REPEAT); short-axis sample correlations in water-texture-proof.json indicate reduced directional persistence, not proof of ocean realism or physical-wave accuracy.'
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
print(json.dumps(metrics,indent=2))
