from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np,json,hashlib,zipfile,shutil
o=Path(__file__).resolve().parent.parent;root=o.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def checked_archive(d,fn,h):
 p=root/d/fn
 assert sha(p)==h
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  return {'file':fn,'size':p.stat().st_size,'sha256':h,'members':len(z.infolist()),'CRC_OK':True}
archives=[
 checked_archive('PA-51-v2-lod','PA-51-v2-Amber-Path-LOD-source.zip','096368860df35ebf38f2c674118657f04b05a9fcf7455839e674505b01074566'),
 checked_archive('PA-48-weather','PA-48-Northglass-Weather.zip','36c2a7c32b36858427872721dd6cb379c8db3ada39ec610412cf0ffbaf27ebeb'),
 checked_archive('PA-86-summer-sky','PA-86-Northglass-Cape-summer-sky.zip','3640a334d6ffc00a6deed81d3523151b05d865b0fc81836650e30a487917e6ef'),
 checked_archive('PA-90-portable-sky','PA-90-Summer-Sky-visual-board.zip','35a2fd5362e6bffb9aa6a1ad620698ee752007998c083eb00566ba5135fd62e5')]
q51=json.loads((root/'PA-51-v2-lod/QA.json').read_text());q48=json.loads((root/'PA-48-weather/QA.json').read_text());q86=json.loads((root/'PA-86-summer-sky/QA.json').read_text());q90=json.loads((root/'PA-90-portable-sky/QA.json').read_text())
assert sha(root/'PA-51-v2-lod/Amber-Path-LOD.blend')==q51['candidate_sha256']
assert sha(root/'PA-48-weather/Northglass-Weather.blend')==q48['candidate_sha256']
assert sha(root/'PA-86-summer-sky/Northglass-Cape-summer-sky.blend')==q86['candidate_sha256']
assert sha(root/'PA-90-portable-sky/PA90-Summer-Sky-board.blend')==q90['source_proof']['sky_only_blend_sha']
reference={
 'previous daylight same camera':('PA-51-v2-lod/day-LOD.jpg',q51['same_camera_render_comparison']['day']['candidate_render_sha256']),
 'previous overcast same camera':('PA-51-v2-lod/overcast-LOD.jpg',q51['same_camera_render_comparison']['overcast']['candidate_render_sha256']),
 'PA48 previous dusk DIFFERENT scene':('PA-48-weather/rose-gold.jpg',q48['rendered_frames']['rose-gold.jpg']['sha256']),
 'PA86 summer scene reference DIFFERENT scene':('PA-86-summer-sky/summer-after.jpg',q86['real_same_camera_before_after']['after_new_SHA']),
 'PA90 display-referred board':('PA-90-portable-sky/fixed-sky-reference.png',q90['files']['fixed-sky-reference.png']['sha256'])
}
assert all(sha(root/rel)==h for rel,h in reference.values())
if not (o/'dusk-direct-world.jpg').exists(): print('render pending');raise SystemExit()
proof=json.loads((o/'render-proof.json').read_text());assert sha(o/'dusk-direct-world.jpg')==proof['sha256'];assert proof['source_still_exact'] and proof['sky_source_still_exact']
assert proof['configuration']['original_camera']==q51['camera']['matrix'];assert proof['configuration']['lens']==q51['camera']['lens']
names={'day':'previous-day.jpg','overcast':'previous-overcast.jpg','dusk':'dusk-direct-world.jpg'}
for tag,k in [('day','previous daylight same camera'),('overcast','previous overcast same camera')]:shutil.copyfile(root/reference[k][0],o/names[tag])
frames={tag:Image.open(o/name).convert('RGB') for tag,name in names.items()}
assert all(x.size==(1120,720) for x in frames.values())
color={}
# Purely visual rectangles chosen on the actual fixed composition, with narrow sea strip / foreground / rock / sky differentiated.
rois={'upper sky':(250,35,950,150),'low sky above visible sea':(660,257,691,276),'small clear sea strip':(655,285,686,294),'road center':(665,450,745,605),'dry rock':(382,237,468,282),'dry grass mixed':(50,474,240,643)}
coef=np.array([.2126,.7152,.0722],dtype=np.float32)
for tag,im in frames.items():
 a=np.asarray(im,dtype='float32')
 stats={}
 for name,(x1,y1,x2,y2) in rois.items():
  v=a[y1:y2,x1:x2];l=v@coef
  stats[name]={'xyxy':[x1,y1,x2,y2],'RGB_mean':list(map(float,v.mean((0,1)))),'luma_mean':float(l.mean()),'luma_p05_p50_p95':list(map(float,np.quantile(l,[.05,.5,.95]))),'lowpass_luma_std':float(gaussian_filter(l,1.4).std()),'red_minus_blue_average':float((v[:,:,0]-v[:,:,2]).mean())}
 stats['low_sky_to_visible_sea_RGB_step']=float(np.mean(abs(np.asarray(stats['low sky above visible sea']['RGB_mean'])-np.asarray(stats['small clear sea strip']['RGB_mean']))))
 stats['visible_sea_strip_limit']='narrow visible band; this fixed angle cannot certify a whole water surface'
 stats['all_channels_clip_white_fraction']=float(np.mean((a>=254).all(2)));stats['all_channels_clip_black_fraction']=float(np.mean((a<=1).all(2)))
 color[tag]=stats
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',19);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
sheet=Image.new('RGB',(1128,810),(18,24,29));dr=ImageDraw.Draw(sheet);dr.text((7,7),'PA139 | Actual fixed-camera scenic art: choosing a source for dusk',font=font,fill='white')
dr.text((7,36),'Day / existing verified actual',font=small,fill='white');dr.text((568,36),'Overcast / existing verified actual',font=small,fill='white')
for i,tag in enumerate(['day','overcast']):sheet.paste(frames[tag].resize((552,355)),(7+i*562,57))
dr.text((7,422),'Dusk / new true render using verified matching HDR',font=small,fill='white')
sheet.paste(frames['dusk'].resize((552,355)),(7,446))
dr.text((575,449),'Small sea strip + low horizon crop (actual dusk)',font=small,fill='white')
crop=frames['dusk'].crop((555,251,805,311));sheet.paste(crop.resize((540,130),Image.Resampling.LANCZOS),(575,475))
dr.text((575,615),'Dusk path and grass (actual crop)',font=small,fill='white')
crop=frames['dusk'].crop((490,475,930,616));sheet.paste(crop.resize((540,173),Image.Resampling.LANCZOS),(575,635))
sheet.save(o/'fixed-camera-light-selection.jpg',quality=94)
out={'original_archives':archives,'reference_frame_proof':{k:{'path':x,'sha256':h} for k,(x,h) in reference.items()},'same_camera_actual_dusk':proof,'prior_day_and_overcast_same_camera_sha256':{tag:sha(o/names[tag]) for tag in ['day','overcast']},'visual_image_region_statistics':color,'same_camera_selection_sheet_sha256':sha(o/'fixed-camera-light-selection.jpg'),'notes':'Color statistics are only actual display image values; no real-world lighting/weather calculation, water model or geography. Fixed visible sea is very small; no sea surface certification. PA90 has display-referred 8-bit panorama, not environment illumination. Exact source Blend files remain untouched; no new assets.'}
(o/'QA.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
for tag,stat in color.items():print(tag,[(n,v['RGB_mean'],v['luma_mean'],v['red_minus_blue_average']) for n,v in stat.items() if isinstance(v,dict)],'step',stat['low_sky_to_visible_sea_RGB_step'],'white',stat['all_channels_clip_white_fraction'],'black',stat['all_channels_clip_black_fraction'])
