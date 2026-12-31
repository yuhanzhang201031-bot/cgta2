import subprocess,json,hashlib,zipfile,shutil,io
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent
src=out.parent/'PA-25-CoveLoop'/'CoveLoop.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
paths=[w/'frames'/f'frame{i:03d}.png' for i in range(1,50)]
assert all(p.exists() for p in paths)
def pix(p):return np.asarray(Image.open(p).convert('RGB'),dtype=np.int16)
qa=json.loads((out/'QA.json').read_text());assert sha(src)==qa['baseline_sha256'] and sha(out/'CoveLoop-HD.blend')==qa['candidate_sha256']
a=pix(paths[0]);z=pix(paths[-1]);assert a.shape==z.shape==(722,1100,3)
diff=np.abs(a-z);end=float(diff.mean());qa['endpoint_pixel_mae_8bit']=end;qa['endpoint_pixel_max_abs_diff_8bit']=int(diff.max());qa['endpoint_exact_pixel_count']=int((diff.max(axis=2)==0).sum())
assert end<.5
adj=[];meta=[]
for p,q in zip(paths,paths[1:]):
 p1=pix(p); q1=pix(q);assert p1.shape==q1.shape==a.shape
 adj.append(float(np.abs(p1-q1).mean()))
 meta.append({'name':p.name,'sha256':sha(p)})
meta.append({'name':paths[-1].name,'sha256':sha(paths[-1])});qa['actual_raw_render_frames']=meta;qa['unique_playback_raw_frame_hashes']=len({m['sha256'] for m in meta[:48]});assert qa['unique_playback_raw_frame_hashes']==48
seam=float(np.abs(pix(paths[-2])-a).mean());qa['seam_frame48_to1_mae_8bit']=seam;qa['adjacent_raw_frame_mae_range_8bit']=[min(adj),max(adj)];qa['adjacent_raw_frame_mean_mae_8bit']=float(np.mean(adj));assert seam<max(adj)*1.10
qa['frame1_vs13_mean_mae']=float(np.abs(a-pix(paths[12])).mean());assert qa['frame1_vs13_mean_mae']>1
video=out/'CoveLoop-HD.mp4'
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','24','-start_number','1','-i',str(w/'frames'/'frame%03d.png'),'-frames:v','48','-vf','nlmeans=s=3.7:p=5:r=11,format=yuv420p','-filter_threads','4','-an','-c:v','libx264','-threads','4','-crf','16','-x264-params','keyint=1:scenecut=0','-preset','fast','-movflags','+faststart',str(video)]
subprocess.run(cmd,check=True)
r=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(video)]));v=r['streams'][0];assert len(r['streams'])==1 and v['codec_type']=='video' and v['nb_frames']=='48' and v['r_frame_rate']=='24/1' and (v['width'],v['height'])==(1100,722)
subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(video),'-f','null','-'],check=True)
qa['video']={'sha256':sha(video),'bytes':video.stat().st_size,'codec':v['codec_name'],'fps':v['r_frame_rate'],'duration':r['format']['duration'],'frames':48,'no_audio':True,'decode_passed':True,'spatial_filter':'nlmeans=s=3.7:p=5:r=11 (identical per-frame processing; no interpolation)'}
# Confirm encoded seam is on the same order as real inter-frame changes after full decode.
proc=subprocess.Popen(['ffmpeg','-v','error','-i',str(video),'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
prev=first=None;deltas=[];thumbs=[];ss=1100*722*3
for i in range(48):
 raw=proc.stdout.read(ss);assert len(raw)==ss
 dat=np.frombuffer(raw,np.uint8).reshape((722,1100,3));f=dat[::3,::3,:].astype(np.int16)
 if i==0:first=f.copy()
 else:deltas.append(float(np.abs(f-prev).mean()))
 prev=f
 if i in (0,12,24,36):thumbs.append(Image.fromarray(dat.copy()))
assert not proc.stdout.read(1) and proc.wait()==0
dseam=float(np.abs(prev-first).mean())
qa['video']['encoding_note']='all-intra keyframe encoding avoids predictive drift across playback seam';qa['video']['decoded_seam_mae_downsampled']=dseam
qa['video']['decoded_adjacent_mae_downsampled_range']=[min(deltas),max(deltas)]
assert dseam<max(deltas)*1.15
(out/'QA.json').write_text(json.dumps(qa,indent=2))
for f in (1,13,25,37,49):shutil.copy2(paths[f-1],out/paths[f-1].name)
im=Image.new('RGB',(1400,1040),(20,26,31));dr=ImageDraw.Draw(im);font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';t=ImageFont.truetype(font,30);ft=ImageFont.truetype(font,19)
dr.text((24,15),'COVE LOOP HD / 24 FPS',font=t,fill='#F2EBDE')
dr.text((24,54),'Four decoded video frames; rendered at 1100 x 722, spatially denoised.',font=ft,fill='#BDCFCC')
for index,thumb in enumerate(thumbs):
 x=24+688*(index%2);y=106+459*(index//2);dr.text((x,y-25),f'FRAME {1+12*index:02d} · {0.5*index:.2f}s',font=ft,fill='#DFEFE9');thumb.thumbnail((664,436),Image.Resampling.LANCZOS);im.paste(thumb,(x,y))
im.save(out/'HD-comparison.jpg',quality=94)
# Resolution comparison from the two decoded final videos, same normalized first frame and crop.
oldvid=src.parent/'CoveLoop-preview.mp4'
rawold=subprocess.check_output(['ffmpeg','-v','error','-i',str(oldvid),'-frames:v','1','-f','image2pipe','-vcodec','png','-'])
oldim=Image.open(io.BytesIO(rawold)).convert('RGB').resize((1100,722),Image.Resampling.BICUBIC)
crops=[oldim.crop((450,25,1080,475)),thumbs[0].crop((450,25,1080,475))]
# thumbs were resized in place above; decode fresh exact first frame.
rawnew=subprocess.check_output(['ffmpeg','-v','error','-i',str(video),'-frames:v','1','-f','image2pipe','-vcodec','png','-'])
crops[1]=Image.open(io.BytesIO(rawnew)).convert('RGB').crop((450,25,1080,475))
compare=Image.new('RGB',(1324,546),(20,26,31));dd=ImageDraw.Draw(compare)
dd.text((20,13),'SAME AREA / DECODED VIDEO DETAIL',font=t,fill='#F2EBDE')
for idx,cp in enumerate(crops):
 x=20+650*idx;dd.text((x,54),['V1 600×394 / UPSCALED TO MATCH','V2 1100×722 / NATIVE'][idx],font=ft,fill='#BDCFCC');compare.paste(cp,(x,83))
compare.save(out/'resolution-comparison.jpg',quality=94)
members=['resolution-comparison.jpg','README.md','COAST-SOURCES.md','coast-sources.json','sky-sources.json','QA.json','CoveLoop-HD.blend','CoveLoop-HD.mp4','HD-comparison.jpg',*[f'frame{i:03d}.png' for i in (1,13,25,37,49)]]
zipf=out/'PA-25-CoveLoop-HD.zip'
with zipfile.ZipFile(zipf,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for n in members:z.write(out/n,n)
with zipfile.ZipFile(zipf) as z:assert z.testzip() is None
assert zipf.stat().st_size<25_000_000
print(zipf.resolve(),len(members),zipf.stat().st_size,sha(zipf),qa['video'],end,seam)
