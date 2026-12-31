from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
import json,hashlib,zipfile,numpy as np,shutil
w=Path(__file__).resolve().parent;o=w.parent;r=o/'review';src=o.parent/'PA-51-autumn-slope'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
oldqa=json.loads((src/'QA.json').read_text());q=json.loads((o/'QA.json').read_text())
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
bo=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',21)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
roi={'near foreground growth':(52,440,506,710),'middle bank':(155,335,500,460),'far rim grass':(690,215,1115,386)}
stats={}
def m(a,b):
 pa=np.array(a).astype('float32');pb=np.array(b).astype('float32')
 nu=np.array(a.filter(ImageFilter.GaussianBlur(1.4))).astype('float32')
 nv=np.array(b.filter(ImageFilter.GaussianBlur(1.4))).astype('float32')
 mean=lambda x:np.mean(x).item()
 gray=lambda z:.213*z[:,:,0]+.715*z[:,:,1]+.072*z[:,:,2]
 return {'rgb_MAE_0_to_255':round(mean(abs(pa-pb)),4),'blurred_RGB_MAE_0_to_255':round(mean(abs(nu-nv)),4),'mean_luminance_before':round(mean(gray(pa)),4),'mean_luminance_candidate':round(mean(gray(pb)),4)}
for tag in ['day','overcast']:
 before=r/(tag+'-before.jpg');after=o/(tag+'-LOD.jpg')
 assert sha(before)==oldqa['actual_render_files'][tag+'.jpg']['sha256']
 shutil.copyfile(after,r/(tag+'-after.jpg'))
 a=Image.open(before).convert('RGB');b=Image.open(after).convert('RGB')
 assert a.size==b.size==(1120,720)
 d={'original_render_sha256':sha(before),'candidate_render_sha256':sha(after),'same_camera':True,'resolution':list(a.size),'full':m(a,b),'matched_crop_xyxy':{}}
 for name,box in roi.items():d['matched_crop_xyxy'][name]={'xyxy':list(box),**m(a.crop(box),b.crop(box))}
 stats[tag]=d
 sheet=Image.new('RGB',(1136,410),(18,22,25));dr=ImageDraw.Draw(sheet)
 dr.text((12,7),tag.upper()+'  |   original vs lower-geometry candidate',fill=(241,243,235),font=bo)
 for i,im in enumerate((a,b)):
  x=8+i*564;im=im.resize((552,355));sheet.paste(im,(x,43));dr.text((x+8,46),'ORIGINAL' if i==0 else 'MEDIUM/FAR LOD',fill=(255,255,255),font=font,stroke_width=2,stroke_fill=(10,10,10))
 sheet.save(r/(tag+'-full-comparison.jpg'),quality=94)
 H=sum(max(a.crop(box).height,120)+31 for box in roi.values())+38
 crop=Image.new('RGB',(960,H),(18,22,25));drr=ImageDraw.Draw(crop);drr.text((8,6),tag.upper()+'  |   matched actual render crops (1:1 px)',fill=(241,243,235),font=bo);y=34
 for label,box in roi.items():
  drr.text((9,y),label+'  | original left / LOD right',font=small,fill=(222,229,224));y+=23
  aa=a.crop(box);bb=b.crop(box);crop.paste(aa,(8,y));crop.paste(bb,(488,y));y+=max(aa.height,120)+8
 crop.save(r/(tag+'-near-far-crops.jpg'),quality=95)
q['same_camera_render_comparison']=stats
q['source_reuse']='All unchanged embedded source textures and licensed meshes originally used in PA51; no new downloads/assets added.'
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
source_names=['Amber-Path-LOD.blend','README.md','SOURCES.md']
evidence_names=['README.md','QA.json','instance-audit.csv','SOURCES.md','sources.json','background-sources.md','sky-sources.json','sky-local-derivative.json']+[str(p.relative_to(o)) for p in sorted(r.glob('*.jpg'))]
def pack(fn,names):
 zpath=o/fn
 with zipfile.ZipFile(zpath,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for nm in names:z.write(o/nm,nm)
 with zipfile.ZipFile(zpath) as z:assert z.testzip() is None;count=len(z.infolist())
 assert zpath.stat().st_size<=25000000, zpath.stat().st_size
 print(fn,zpath.stat().st_size,count,sha(zpath))
pack('PA-51-v2-Amber-Path-LOD-source.zip',source_names)
pack('PA-51-v2-Amber-Path-LOD-review.zip',evidence_names)
print(json.dumps(stats,indent=2))
