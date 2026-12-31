from pathlib import Path
import json,hashlib,subprocess,sys
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
from PIL import Image
P=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
manifest=json.loads((P/'来源与证据.json').read_text());copies=manifest['selected_files']
for f in copies:
 p=P/f['file'];assert p.stat().st_size==f['bytes'] and sha(p)==f['sha256'],f['file']
 if 'pixels' in f:
  with Image.open(p) as im:assert im.size==tuple(f['pixels']);im.verify()
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.refs=[];self.ids=set();self.alt=[];self.tags=set()
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);self.tags.add(tag)
  if 'id' in a:
   assert a['id'] not in self.ids,('duplicate',a['id']);self.ids.add(a['id'])
  for name in ['src','href','poster']:
   if a.get(name):self.refs.append((tag,name,a[name]))
  if tag=='img':self.alt.append(bool(a.get('alt')))
paths=[]
for h in [P/'index.html',P/'PA140/index.html',P/'UI1/index.html']:
 p=Parser();p.feed(h.read_text());assert all(p.alt)
 for tag,key,s in p.refs:
  u=urlsplit(s);assert not u.netloc and not u.scheme,(h,s)
  if u.path:
   x=(h.parent/unquote(u.path)).resolve();assert P==x or P in x.parents
   assert x.is_file(),(h,s,x)
  elif u.fragment:assert u.fragment in p.ids,(h,s)
  paths.append({'from':str(h.relative_to(P)),'kind':tag+'/'+key,'url':s,'resolved':True})
out=subprocess.run(['node','verify.cjs'],cwd=P/'UI1',text=True,check=True,capture_output=True)
math=json.loads(out.stdout);assert math==json.loads((P/'UI1/test-results.json').read_text())
movie=P/'PA88/PA88-The-Wing-of-Peace-silent-title.mp4'
video=subprocess.run(['ffprobe','-v','error','-count_frames','-show_entries','stream=codec_name,codec_type,width,height,pix_fmt,avg_frame_rate,nb_read_frames:format=duration','-of','json',str(movie)],text=True,check=True,capture_output=True)
probe=json.loads(video.stdout);assert len(probe['streams'])==1
s=probe['streams'][0];assert s['codec_name']=='h264' and s['codec_type']=='video' and (s['width'],s['height'])==(1920,1080) and s['pix_fmt']=='yuv420p' and s['avg_frame_rate']=='30/1' and s['nb_read_frames']=='192'
assert float(probe['format']['duration'])==6.4
decode=subprocess.run(['ffmpeg','-v','error','-i',str(movie),'-f','null','-'],capture_output=True,text=True)
assert decode.returncode==0 and decode.stderr==''
p140=json.loads((P/'PA140/actual-layout-check.json').read_text());assert len(p140)==10
for r in p140:
 assert r['full_viewport_opaque_pct']==100 and r['min_regular_font_size']>=14
 for k,t in r['text'].items():assert t['min_contrast']>=t['threshold']
pa140={'existing_Inkscape_runs_total':35,'actual_new_sizes':len(p140),'min_regular_font_px':min(r['min_regular_font_size'] for r in p140),'min_regular_contrast':min(t['min_contrast'] for r in p140 for k,t in r['text'].items() if not k.startswith('title')),'min_title_contrast':min(t['min_contrast'] for r in p140 for k,t in r['text'].items() if k.startswith('title')),'note':'Existing verified image and measurement copied; no new rasterisation or device/browser.'}
js_checks=[]
for rel in ['PA140/data.js','PA140/responsive.js','UI1/layout.js','UI1/viewer.js','UI1/verify.cjs']:
 subprocess.run(['node','--check',str(P/rel)],check=True)
 js_checks.append(rel)
browsers=(P.parent/'PA-1231-responsive-title'/'baseline.log')
browser='Chromium wrapper previously failed missing /usr/lib/chromium/chromium; not started again for this static selection page.'
review={'copied_original_members':len(copies),'source_checksums_and_CRC':manifest['source_archives'],'local_links':len(paths),'link_records':paths,'video_sha256':sha(movie),'new_video_decode':probe,'decode_exit_code':decode.returncode,'decode_stderr_empty':decode.stderr=='','UI1_recheck':math,'UI1_matches_original_JSON':True,'PA140_existing_metrics':pa140,'JS_syntax_checks':js_checks,'browser_status':browser,'scope':'Offline selection and source evidence only; no fresh scene/video, real-device check, formal game UI, deployment, or runtime-performance result.'}
(P/'复核结果.json').write_text(json.dumps(review,indent=2,ensure_ascii=False))
print('EXACT COPIES',len(copies),'Links',len(paths),'UI',math['layoutCases'],'peak',math['peakPct'],'video frames',s['nb_read_frames'],'video duration',probe['format']['duration'])
