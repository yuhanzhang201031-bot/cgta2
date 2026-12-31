from pathlib import Path
import hashlib,json,zipfile,subprocess
from PIL import Image,ImageDraw,ImageFont
import numpy as np
o=Path(__file__).resolve().parent.parent;root=o.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def archive(d,fn,h):
 p=root/d/fn;assert sha(p)==h
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  return {'filename':fn,'bytes':p.stat().st_size,'sha256':h,'members':len(z.infolist()),'CRC_OK':True}
def cmd(xs):return subprocess.run(xs,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
def check_video(p,expected,w,h,fps,keep_indices):
 conf=json.loads(cmd(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
 streams=conf['streams'];assert len(streams)==1 and streams[0]['codec_type']=='video'
 st=streams[0];assert st['codec_name']=='h264' and (st['width'],st['height'])==(w,h)
 assert int(st['nb_frames'])==expected and st['avg_frame_rate']==f'{fps}/1'
 assert abs(float(st['duration'])-expected/fps)<1e-6
 # Full native-size continuous codec decode to per-frame checksums. -xerror makes decoding errors fail.
 md5=cmd(['ffmpeg','-hide_banner','-v','error','-xerror','-threads','2','-i',str(p),'-map','0:v:0','-an','-f','framemd5','-'])
 rows=[[x.strip() for x in row.split(',')] for row in md5.decode().splitlines() if row and not row.startswith('#')]
 assert len(rows)==expected
 hashes=[r[5] for r in rows];pts=[int(r[2]) for r in rows]
 assert all(b>a for a,b in zip(pts,pts[1:]))
 # Controlled small actual-decoded RGB frames for visual region and boundary tests; no generated images.
 ww,hh=w//2,h//2;size=ww*hh*3
 pr=subprocess.Popen(['ffmpeg','-hide_banner','-v','error','-xerror','-threads','2','-i',str(p),'-map','0:v:0','-an','-vf',f'scale={ww}:{hh}:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 all_frames=[]
 for _ in range(expected):
  b=pr.stdout.read(size);assert len(b)==size
  all_frames.append(np.frombuffer(b,dtype=np.uint8).reshape(hh,ww,3).copy())
 assert pr.stdout.read(1)==b''
 err=pr.stderr.read();assert pr.wait()==0,err
 arr=[f.astype(np.int16) for f in all_frames]
 mae=lambda a,b:float(np.abs(a-b).mean())
 diff=[mae(a,b) for a,b in zip(arr,arr[1:])]
 sea_region=(int(.22*ww),int(.38*hh),int(.58*ww),int(.72*hh))
 beach_region=(int(.81*ww),int(.82*hh),int(.97*ww),int(.96*hh))
 def region(x,y,box):
  x1,y1,x2,y2=box;return mae(x[y1:y2,x1:x2],y[y1:y2,x1:x2])
 phase=expected//4 if expected<100 else 12
 out={'file':p.name,'size':p.stat().st_size,'sha256':sha(p),'video_resolution':[w,h],'fps':fps,'duration':float(st['duration']),'video_decoded_frames':len(rows),'unique_decoded_native_MD5_count':len(set(hashes)),'strict_monotonic_decoded_PTS':True,'no_audio_or_extra_streams':True,'full_decode_pass':True,'comparison_size':[ww,hh],'adjacent_displayRGB_MAE_mean':float(np.mean(diff)),'adjacent_displayRGB_MAE_range':[min(diff),max(diff)],'last_to_first_displayRGB_MAE':mae(arr[-1],arr[0]),'quarter_phase_whole_RGB_MAE':mae(arr[0],arr[phase]),'quarter_phase_sea_crop_RGB_MAE':region(arr[0],arr[phase],sea_region),'quarter_phase_beach_crop_RGB_MAE':region(arr[0],arr[phase],beach_region),'sea_crop_xyxy':sea_region,'beach_crop_xyxy':beach_region,'MD5_sequence':hashes,'framemd5_sha256':hashlib.sha256(md5).hexdigest()}
 if expected==144:
  # No less than every frame in the first cycle must recur in exactly the same phase.
  repeat_pairs= [(hashes[i]==hashes[i+48],hashes[i]==hashes[i+96]) for i in range(48)]
  out['repeat_exact_native_frame_count_pairs']=sum(int(a)+int(b) for a,b in repeat_pairs)
  out['repeat_pairs_total']=96
  out['repeat_cycle1_cycle2_display_MAE']=float(np.mean([mae(arr[i],arr[i+48]) for i in range(48)]))
  out['repeat_cycle1_cycle3_display_MAE']=float(np.mean([mae(arr[i],arr[i+96]) for i in range(48)]))
  out['loop_join_RGB_MAE']=[diff[47],diff[95]]
  out['within_cycle_adjacent_displayRGB_MAE_range']=[min(d for i,d in enumerate(diff) if i not in (47,95)),max(d for i,d in enumerate(diff) if i not in (47,95))]
 return out,{i:Image.fromarray(all_frames[i]) for i in keep_indices}
arc1=archive('PA-25-CoveLoop','PA-25-CoveLoop.zip','94664ab97a5cd0b597018c09d0c5d72bce86f1e83a5b2289662c3f361a12be4e')
arc2=archive('PA-25-v2','PA-25-CoveLoop-HD.zip','f7819dee7c21bc309fd2a0f1d8420ad9513289ab65652d0057f95698ac2e10a9')
p1=root/'PA-25-CoveLoop/CoveLoop-preview.mp4';p2=root/'PA-25-v2/CoveLoop-HD.mp4';src1=root/'PA-25-CoveLoop/CoveLoop.blend';src2=root/'PA-25-v2/CoveLoop-HD.blend';q1=json.loads((p1.parent/'QA.json').read_text());q2=json.loads((p2.parent/'QA.json').read_text())
assert sha(p1)==q1['video']['sha256'] and sha(p2)==q2['video']['sha256']
assert sha(src1)==q1['candidate_sha256'] and sha(src2)==q2['candidate_sha256']
# Raw true render endpoint evidence (existing original PNGs, not video compressed frames).
end={}
for tag,d,one,last,q in [('v1',p1.parent,'frame001.png','frame033.png',q1),('v2',p2.parent,'frame001.png','frame049.png',q2)]:
 a=np.asarray(Image.open(d/one).convert('RGB'),dtype=np.int16);b=np.asarray(Image.open(d/last).convert('RGB'),dtype=np.int16)
 assert a.shape==b.shape and np.array_equal(a,b)
 end[tag]={'start_image_sha256':sha(d/one),'closure_image_sha256':sha(d/last),'width':a.shape[1],'height':a.shape[0],'RGB_endpoint_MAE':float(np.abs(a-b).mean()),'RGB_endpoint_exact_all_pixels':True}
a,_=check_video(p1,32,600,394,12,[0,8])
b,frame=check_video(p2,48,1100,722,24,[0,12,24,36,47])
rep,rep_frame=check_video(o/'work/repeat-test-rejected.mp4',144,1100,722,24,[12,60,108,47,48,95,96])
assert rep['unique_decoded_native_MD5_count']==48 and rep['repeat_exact_native_frame_count_pairs']==96
assert rep['MD5_sequence'][:48]==b['MD5_sequence']
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',19)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
sheet=Image.new('RGB',(1120,803),(16,23,29));dr=ImageDraw.Draw(sheet);dr.text((8,7),'PA143 | Existing continuous preview: four distinct decoded phases',font=font,fill='white')
for i,k in enumerate([0,12,24,36]):
 x=8+(i%2)*556;y=39+(i//2)*382
 dr.text((x,y),f'Frame {k+1:02d}  |  {k/24:.2f}s, original HD video decoded',font=small,fill='white')
 sheet.paste(frame[k].resize((548,360),Image.Resampling.LANCZOS),(x,y+20))
sheet.save(o/'four-existing-decoded-phases.jpg',quality=94)
sheet=Image.new('RGB',(1120,656),(16,23,29));dr=ImageDraw.Draw(sheet);dr.text((8,6),'Rejected 6s extension | identical phase repeats, no new animation',font=font,fill='white')
for i,k in enumerate([12,60,108]):
 x=8+i*370;dr.text((x,36),f'{k/24:.2f}s | native frame checksum identical',font=small,fill='white')
 sheet.paste(rep_frame[k].resize((364,239),Image.Resampling.LANCZOS),(x,56))
for i,k in enumerate([47,48,95,96]):
 x=8+(i%2)*556;y=315+(i//2)*166
 dr.text((x,y),f'Loop join actual decoded frame {k+1:03d} | {k/24:.3f}s',font=small,fill='white')
 # Same water crop from each actual decoded frame; not full images. 
 crop=rep_frame[k].crop((100,113,350,190));sheet.paste(crop.resize((542,148),Image.Resampling.LANCZOS),(x,y+18))
sheet.save(o/'rejected-six-second-repeat-comparison.jpg',quality=94)
q={'existing_source_packages':[arc1,arc2],'source_blend_SHA256':{'v1':sha(src1),'v2':sha(src2)},'existing_true_raw_endpoint_evidence':end,'existing_v1_video':a,'existing_HD_video':b,'rejected_6s_repeat_test':rep,'decision':'Reject as a new 4–6s animation: existing unique two-second scene repeated bit-for-bit. Keep existing PA25-v2 suitable as a short decorative loop. No new rendered animation/frame/asset.','scope':'Fictional civilian decorative art only; no actual real-world hydrodynamics, sea/navigation/weather/military/game simulation or code. No deployment or upload.','repeat_test_method':'ffmpeg -stream_loop 2 -i existing HD source -map 0:v:0 -c copy -an -t 6; decoded full stream, no interpolation, no new content. Test-only file discarded after documentation.','comparison_SHA256':{n:sha(o/n) for n in ['four-existing-decoded-phases.jpg','rejected-six-second-repeat-comparison.jpg']}}
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
for n,x in [('v1',a),('v2',b),('rep',rep)]:print(n,{k:v for k,v in x.items() if k!='MD5_sequence'})
print('archives',arc1,arc2)
