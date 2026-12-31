from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np, json, hashlib, shutil,zipfile
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
luma=lambda a:a @ np.array([.2126,.7152,.0722],dtype='float32')
rgb=lambda p:np.asarray(Image.open(p).convert('RGB'),dtype='float32')
def archive(d,fn,hash_):
 p=root/d/fn;assert sha(p)==hash_
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  return {'name':fn,'sha256':hash_,'bytes':p.stat().st_size,'members':len(z.infolist()),'CRC_OK':True}
archives={
'PA37-v2':archive('PA-37-v2-water','PA-37-v2-Water.zip','f05b9d43957949d0413c08fef256558e4202c3fa3a83a049645c176cba02aa45'),
'PA79':archive('PA-79-sea-polish','PA-79-Northglass-Cape-sea-polish.zip','85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032'),
'PA86':archive('PA-86-summer-sky','PA-86-Northglass-Cape-summer-sky.zip','3640a334d6ffc00a6deed81d3523151b05d865b0fc81836650e30a487917e6ef'),
'PA90':archive('PA-90-portable-sky','PA-90-Summer-Sky-visual-board.zip','35a2fd5362e6bffb9aa6a1ad620698ee752007998c083eb00566ba5135fd62e5')}
# Review actual previously delivered visual frames, not new generated alternatives.
q37=json.loads((root/'PA-37-v2-water/QA.json').read_text());q79=json.loads((root/'PA-79-sea-polish/QA.json').read_text());q86=json.loads((root/'PA-86-summer-sky/QA.json').read_text());q90=json.loads((root/'PA-90-portable-sky/QA.json').read_text())
old_frames={
 '37晴日':('PA-37-v2-water/day-after.jpg',q37['actual_frames']['day-after.jpg']['sha256']),
 '37阴日':('PA-37-v2-water/overcast-after.jpg',q37['actual_frames']['overcast-after.jpg']['sha256']),
 '79晴日':('PA-79-sea-polish/day-final.jpg',q79['real_same_camera_A_B']['day']['actual_new_sha256']),
 '79阴日':('PA-79-sea-polish/overcast-final.jpg',q79['real_same_camera_A_B']['overcast']['actual_new_sha256']),
 '86夏日':('PA-86-summer-sky/summer-after.jpg',q86['real_same_camera_before_after']['after_new_SHA']),
 '90天幕':('PA-90-portable-sky/summer-sky-visual-equirect-2048x1024.png',q90['files']['summer-sky-visual-equirect-2048x1024.png']['sha256'])
}
for p,h in old_frames.values(): assert sha(root/p)==h
def horizon(a):
 sky=a[258:274,5:65];water=a[279:294,5:65];row=gaussian_filter(luma(a[235:355,5:65]).mean(1),1.3)
 return {'RGB_mean_step':round(float(np.mean(abs(sky.mean((0,1))-water.mean((0,1))))),5),'luma_peak_row_step':round(float(np.max(abs(np.diff(row[32:52])))),5)}
old_horizon={k:horizon(rgb(root/p)) for k,(p,h) in old_frames.items() if k!='90天幕'}
# Fixed visual sky: independently measure seam adjacent RGB and compare every internal adjacent pixel.
pan=rgb(root/old_frames['90天幕'][0])[5:511]
seam=abs(pan[:,0]-pan[:,-1])
internal=abs(np.diff(pan,axis=1))
pan_check={'upper_hemisphere_seam_mean_RGB':float(seam.mean()),'upper_hemisphere_internal_mean_RGB':float(internal.mean()),'seam_p95':float(np.quantile(seam,.95)),'internal_p95':float(np.quantile(internal,.95))}
actuals={
 '34s-seed37.jpg':root/old_frames['86夏日'][0],
 '34s-seed71.jpg':o/'34s-seed71.jpg',
 '128s-seed37.jpg':o/'128s-seed37.jpg',
 '128s-seed71.jpg':o/'128s-seed71.jpg'}
if all(p.exists() for p in actuals.values()):
 shutil.copyfile(actuals['34s-seed37.jpg'],o/'34s-seed37.jpg');actuals['34s-seed37.jpg']=o/'34s-seed37.jpg'
 a={n:rgb(p) for n,p in actuals.items()}
 assert all(x.shape==(720,1120,3) for x in a.values())
 proof=json.loads((o/'render-proof.json').read_text())
 for f,r in proof['actual_new_frames'].items(): assert sha(o/f)==r['sha256']
 # Independent seeds difference suppresses stable material details. Difference is not ground truth.
 # High-pass difference isolates random fine-scale noise; retained image low-pass contrast catches flattening.
 rois={'shore water':(320,572,910,625),'foreground water':(120,647,990,710),'left open water':(12,326,64,433),'dry rock':(450,372,800,505),'upper sky':(50,10,1070,120)}
 metrics={}
 for name,(x1,y1,x2,y2) in rois.items():
  c={n:p[y1:y2,x1:x2] for n,p in a.items()}
  dl34=luma(c['34s-seed37.jpg']-c['34s-seed71.jpg']);dl128=luma(c['128s-seed37.jpg']-c['128s-seed71.jpg'])
  hp=lambda d:d-gaussian_filter(d,1.4)
  rms=lambda d:float(np.sqrt(np.mean(d*d)))
  pair={}
  for k in (34,128):
   x=c[f'{k}s-seed37.jpg'];y=c[f'{k}s-seed71.jpg'];d=luma(x-y);m=(x+y)/2
   pair[str(k)]={'paired_seed_RGB_MAE':float(np.mean(abs(x-y))),'paired_seed_luma_RMS':rms(d),'paired_seed_highpass_luma_RMS':rms(hp(d)),'pair_mean_lowpass_luma_std':float(gaussian_filter(luma(m),1.4).std()),'pair_mean_RGB':list(map(float,m.mean((0,1))))}
  metrics[name]={'xyxy':[x1,y1,x2,y2],'34':pair['34'],'128':pair['128'],'paired_seed_highpass_reduction_pct':100*(1-rms(hp(dl128))/max(1e-9,rms(hp(dl34)))),'mean_lowpass_contrast_ratio':pair['128']['pair_mean_lowpass_luma_std']/max(1e-9,pair['34']['pair_mean_lowpass_luma_std']),'sum_pair_mean_rgb_diff':float(np.mean(abs((c['34s-seed37.jpg']+c['34s-seed71.jpg'])/2-(c['128s-seed37.jpg']+c['128s-seed71.jpg'])/2)))}
 # Compare actual high-res frame same camera, and two practical check crop pairs.
 font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
 small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
 b=Image.new('RGB',(1138,424),(18,24,29));d=ImageDraw.Draw(b);d.text((7,7),'PA133 | Same unchanged PA86 scene / rendered independently',font=font,fill=(235,242,247))
 d.text((8,40),'34 samples (old)',font=small,fill='white');d.text((573,40),'128 max samples (review)',font=small,fill='white')
 for i,n in enumerate(['34s-seed37.jpg','128s-seed37.jpg']):b.paste(Image.open(actuals[n]).resize((556,357)),(8+i*566,61))
 b.save(o/'same-camera-sample-compare.jpg',quality=95)
 # Real crop pairs nearest enlarged, no smoothing or generated detail.
 boxes=[('Shore water',(300,568,900,638)),('Foreground streaks',(180,640,950,714)),('Rock detail',(470,380,810,500))]
 H=48+sum(round(552*(y2-y1)/(x2-x1))+29 for _,(x1,y1,x2,y2) in boxes)
 b=Image.new('RGB',(1122,H),(18,24,29));d=ImageDraw.Draw(b);d.text((8,8),'Actual pixel crops | original 34 left / revised 128 right (seed37)',font=font,fill=(240,244,247));y=40
 for title,box in boxes:
  d.text((8,y),title,font=small,fill='white');y+=25
  for i,n in enumerate(['34s-seed37.jpg','128s-seed37.jpg']):
   im=Image.open(actuals[n]).crop(box);hh=round(552*im.height/im.width);b.paste(im.resize((552,hh),Image.Resampling.LANCZOS),(5+i*560,y))
  y+=hh+4
 b.save(o/'same-camera-detail-crops.jpg',quality=96)
 proof['reviewed_archives']=archives
 proof['reviewed_old_frames']={k:{'path_relative_to_shared_root':p,'sha256':h} for k,(p,h) in old_frames.items()}
 proof['recalculated_previous_horizon']=old_horizon;proof['recalculated_pano_seam']=pan_check;proof['sample_seed_pair_differences']=metrics
 proof['new_frame_horizon']=horizon(a['128s-seed37.jpg'])
 proof['all_frame_sha256']={n:sha(p) for n,p in actuals.items()}
 proof['source_original_render_preserved_sha256']=sha(o/'34s-seed37.jpg')
 proof['review_scope']='Actual same-camera static fictional civilian art preview quality review; not real sea, physical/nav/geographic/camera hardware or game performance. No new material or source asset; no geometry changed. Independent seed variation diagnostic, not empirical ocean data.'
 (o/'QA.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
 print(json.dumps(metrics,indent=2))
else:print('RENDER_PENDING')
print(json.dumps(old_horizon,ensure_ascii=False,indent=2)); print(pan_check)
