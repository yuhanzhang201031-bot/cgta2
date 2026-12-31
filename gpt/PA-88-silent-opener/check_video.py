from pathlib import Path
import subprocess,json,hashlib,zipfile
from PIL import Image,ImageDraw,ImageFont
import numpy as np
P=Path(__file__).resolve().parent;R=P.parent
V=P/'PA88-The-Wing-of-Peace-silent-title.mp4'
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def call(args,**kw):
 return subprocess.run(args,check=True,**kw)
raw=call(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',str(V)],capture_output=True)
probe=json.loads(raw.stdout)
tracks=probe['streams'];assert len(tracks)==1 and tracks[0]['codec_type']=='video',tracks
s=tracks[0];assert (s['width'],s['height'],s['codec_name'],s['pix_fmt'])==(1920,1080,'h264','yuv420p')
assert s['r_frame_rate']=='30/1' and s.get('avg_frame_rate')=='30/1'
assert int(s['nb_read_frames'])==192 and int(s['nb_frames'])==192
assert abs(float(s['duration'])-6.4)<.001 and abs(float(probe['format']['duration'])-6.4)<.001
err=call(['ffmpeg','-hide_banner','-v','error','-xerror','-i',str(V),'-map','0:v:0','-an','-f','null','-'],capture_output=True);assert not err.stderr
points=[(0,'00-first'),(24,'01-head-brand'),(94,'02-middle-coast-title'),(133,'03-dissolve'),(191,'04-tail-city-title')]
vf='select='+ '+'.join(f'eq(n\\,{i})' for i,_ in points)
call(['ffmpeg','-v','error','-y','-i',str(V),'-vf',vf,'-fps_mode','vfr','-start_number','0',str(P/'work/decoded-%02d.png')])
frames=[]
for k,(i,name) in enumerate(points):
 before=P/'work'/f'decoded-{k:02d}.png'; im=Image.open(before).convert('RGB');assert im.size==(1920,1080)
 out=P/'frames'/f'{name}.jpg'; im.save(out,quality=94,subsampling=0)
 ar=np.asarray(im).astype(float);rgb=ar.mean(axis=(0,1));luma=np.dot(rgb,[.2126,.7152,.0722])
 frames.append({'frame_number':i,'timestamp_s':round(i/30,6),'file':out.name,'actual_decoded_png_sha256':digest(before),'delivered_jpeg_sha256':digest(out),'mean_encoded_luma':round(float(luma),3),'px_dimensions':list(im.size)})
# No duplicate actual frames at key points; luma from decoded frame is illustrative, not physical.
assert len({r['actual_decoded_png_sha256'] for r in frames})==5
src=json.loads((P/'sources.json').read_text());base=R/'PA-81-title-art'/src['source_archive']
assert digest(base)==src['source_archive_sha256']
with zipfile.ZipFile(base) as z:
 assert z.testzip() is None
 for r in src['source_members']:
  assert digest(P/r['file'])==r['sha256']
  assert z.read(r['source_member'])==(P/r['file']).read_bytes()
# Actual decoded thumbnails, same frame pixels only, no altered artwork.
sheet=Image.new('RGB',(1312,1260),'#091522');d=ImageDraw.Draw(sheet)
f=ImageFont.truetype(str(P/'fonts/Jost_700Bold_Italic.ttf'),32)
f2=ImageFont.truetype(str(P/'fonts/Jost_400Regular.ttf'),21)
d.text((20,10),'THE WING OF PEACE / SILENT TITLE',font=f,fill='#F4F5ED')
d.text((22,45),'Five frames decoded from the delivered H.264 video; actual 6.4s at 30 fps.',font=f2,fill='#B6C4CE')
captions=['0.00s — Opening','0.80s — Brand mark','3.13s — Coast title','4.43s — Dissolve','6.37s — Final city title']
for k,(rec,caption) in enumerate(zip(frames,captions)):
 x=20+(k%2)*648;y=94+(k//2)*386
 im=Image.open(P/'frames'/rec['file']);im.thumbnail((624,351),Image.Resampling.LANCZOS)
 sheet.paste(im,(x,y));d.text((x,y+350),caption,font=f2,fill='#F0BEA0')
sheet.save(P/'frames'/'decoded-contact-sheet.jpg',quality=93,subsampling=0)
# Video actual file and stream details, no full raw frame sequence packaged.
report={'video':V.name,'sha256':digest(V),'bytes':V.stat().st_size,'stream_count':len(tracks),'video_streams':1,'audio_streams':0,'duration_seconds':float(s['duration']),'resolution':[s['width'],s['height']],'codec':s['codec_name'],'pixel_format':s['pix_fmt'],'fps':30,'decoded_frame_count':int(s['nb_read_frames']),'full_decode_exit_code':err.returncode,'full_decode_stderr_empty':True,'frame_checks':frames,'source_archive_sha_verified':True,'source_crc_verified':True,'source_files_exact':len(src['source_members']),'note':'actual FFmpeg decoded frames, JPEG copy for inspection; not game/browser screenshots. No audio track or external video/music.'}
(P/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
(P/'ffprobe.json').write_text(json.dumps(probe,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
