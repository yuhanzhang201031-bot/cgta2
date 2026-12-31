import subprocess,json,hashlib,zipfile,shutil
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent
src=out.parent/'PA-22-coastlight'/'PA22-Intertidal-Cloudlight.blend'
fns=[w/'frames'/f'frame{i:03d}.png' for i in range(1,34)]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(p.exists() for p in fns)
imgs=[np.asarray(Image.open(p).convert('RGB'),dtype=np.int16) for p in fns]
assert all(i.shape==(394,600,3) for i in imgs)
for p in fns:
 with Image.open(p) as i:i.verify()
qa=json.loads((out/'QA.json').read_text())
assert sha(src)==qa['baseline_sha256']
assert sha(out/'CoveLoop.blend')==qa['candidate_sha256']
diff=np.abs(imgs[0]-imgs[-1]);end=float(diff.mean())
adjacent=[float(np.abs(a-b).mean()) for a,b in zip(imgs,imgs[1:])]
seam=float(np.abs(imgs[-2]-imgs[0]).mean())
qa['frame_resolution_px']=[600,394]
qa['endpoint_pixel_mae_8bit']=end;qa['endpoint_pixel_max_abs_diff_8bit']=int(diff.max());qa['endpoint_exact_pixel_count']=int((diff.max(axis=2)==0).sum());qa['adjacent_frame_mean_mae_8bit']=float(np.mean(adjacent));qa['seam_frame32_to1_mae_8bit']=seam;qa['adjacent_frame_range_mae_8bit']=[min(adjacent),max(adjacent)]
qa['raw_frame_identity_sha256']=[{'file':n.name,'sha256':sha(n)} for n in fns]
qa['relative_motion_measurement']={'frame1_vs9_mean_mae_8bit':float(np.abs(imgs[0]-imgs[8]).mean()),'frame1_vs17_mean_mae_8bit':float(np.abs(imgs[0]-imgs[16]).mean()),'static_beach_bottom_right_90px_crop_frame1_vs9_mae':float(np.abs(imgs[0][-90:,-90:]-imgs[8][-90:,-90:]).mean())}
assert end<.5
assert seam<max(adjacent)*1.10
assert np.abs(imgs[0]-imgs[8]).mean()>1
video=out/'CoveLoop-preview.mp4'
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','12','-start_number','1','-i',str(w/'frames'/'frame%03d.png'),'-frames:v','32','-vf','nlmeans=s=3.3:p=5:r=9,format=yuv420p','-an','-c:v','libx264','-crf','19','-preset','fast','-movflags','+faststart',str(video)]
subprocess.run(cmd,check=True)
r=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(video)]));assert len(r['streams'])==1 and r['streams'][0]['codec_type']=='video' and r['streams'][0]['nb_frames']=='32';assert r['streams'][0]['r_frame_rate']=='12/1'
subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(video),'-f','null','-'],check=True)
qa['video']={'sha256':sha(video),'bytes':video.stat().st_size,'codec':r['streams'][0]['codec_name'],'fps':r['streams'][0]['r_frame_rate'],'duration':r['format']['duration'],'frames':32,'no_audio':True,'decode_passed':True}
(out/'QA.json').write_text(json.dumps(qa,indent=2,ensure_ascii=False))
repr_idx=[1,9,17,25,33]
for i in repr_idx:shutil.copy2(fns[i-1],out/fns[i-1].name)
im=Image.new('RGB',(1320,1050),(20,26,31));dr=ImageDraw.Draw(im);font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';title=ImageFont.truetype(font,28);ft=ImageFont.truetype(font,19)
dr.text((24,16),'COVE LOOP / FOUR ACTUAL PHASES',font=title,fill='#F2EBDE')
dr.text((24,53),'Original Blender frames | fixed camera | static shoreline with decorative surf motion',font=ft,fill='#C0CECB')
for j,i in enumerate(repr_idx[:4]):
 x=24+648*(j%2);y=101+453*(j//2)
 dr.text((x,y-26),f'FRAME {i:02d} · {(i-1)/12:.2f}s',font=ft,fill='#DFEFE9')
 im.paste(Image.open(out/f'frame{i:03d}.png'),(x,y))
dr.text((24,1000),f'First / verification endpoint MAE = {end:.6f} (8-bit RGB). Frame 33 is not in the final video.',font=ft,fill='#C0CECB')
im.save(out/'comparison.jpg',quality=92)
members=['README.md','COAST-SOURCES.md','coast-sources.json','sky-sources.json','QA.json','CoveLoop.blend','CoveLoop-preview.mp4','comparison.jpg',*[f'frame{i:03d}.png' for i in repr_idx]]
zipf=out/'PA-25-CoveLoop.zip'
with zipfile.ZipFile(zipf,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for n in members:z.write(out/n,n)
with zipfile.ZipFile(zipf) as z:assert z.testzip() is None
assert zipf.stat().st_size<25_000_000
print(zipf.resolve(),len(members),zipf.stat().st_size,sha(zipf),qa['video'],qa['endpoint_pixel_mae_8bit'],qa['seam_frame32_to1_mae_8bit'])
