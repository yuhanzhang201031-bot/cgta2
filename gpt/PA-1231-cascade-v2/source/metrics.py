"""Compare six independently rendered GLB photographs. Metrics do not measure game-frame performance."""
import json,hashlib,zipfile
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
r=Path(__file__).resolve().parent.parent
name=['LOD0','LOD1','LOD2'];lights=['day','evening']
input_checks=json.loads((r/'input-check.json').read_text());size=tuple(input_checks['LOD0']['resolution'])
def pgm(path):
 b=path.read_bytes().split(b'\n',3);assert b[0]==b'P5'
 return np.frombuffer(b[3],np.uint8).reshape(size[1],size[0])
masks={n:pgm(r/'mask'/f'{n}.pgm') for n in name}
rgba={(n,t):np.array(Image.open(r/'renders'/f'{n}-{t}.png').convert('RGBA')) for n in name for t in lights}
def luminance(rgb):
 return rgb[...,0]*.2126+rgb[...,1]*.7152+rgb[...,2]*.0722
def roundf(x):return round(float(x),4)
def iou(a,b):
 return roundf((a&b).sum()/max(1,(a|b).sum()))
def foreground(a):
 # Drop terrain material and background. Body/vegetation/metal/glass only.
 return (a>0)&(a!=6)
# crop relative to image, upper portion includes tower but excludes plot
roi=np.zeros((size[1],size[0]),bool);roi[:int(.80*size[1]),:]=True
# raycast mask gives exact visible material classes, glazing and planting not guessed from geometry counts.
visstats={}
for n,m in masks.items():
 fg=foreground(m)&roi;count=int(fg.sum());ys=np.where(fg)[0]
 visstats[n]={'upperVisiblePixels':count,'apparentUpperHeight_px':int(ys.max()-ys.min()+1),'plant_visible_px':int(((m==2)&roi).sum()),'hardware_proxy_visible_px':int(((m==3)&roi).sum()),'glazing_visible_px':int(((m==4)&roi).sum()),'plant_share':roundf(((m==2)&roi).sum()/count),'hardware_proxy_share':roundf(((m==3)&roi).sum()/count)}
# Common projected region, not whole frame: background would hide brightness changes.
a=masks['LOD0'];stats={}
for n in name[1:]:
 b=masks[n];both=roi&foreground(a)&foreground(b);stats[n]={
  'geometry_silhouette_IoU_all':iou(a>0,b>0),'geometry_silhouette_IoU_upper':iou(roi&foreground(a),roi&foreground(b)),
  'plant_visible_ratio_to_LOD0':roundf(visstats[n]['plant_visible_px']/max(1,visstats['LOD0']['plant_visible_px'])),
  'hardware_proxy_ratio_to_LOD0':roundf(visstats[n]['hardware_proxy_visible_px']/max(1,visstats['LOD0']['hardware_proxy_visible_px'])),
  'glazing_ratio_to_LOD0':roundf(visstats[n]['glazing_visible_px']/max(1,visstats['LOD0']['glazing_visible_px']))}
 for t in lights:
  p=rgba[('LOD0',t)];q=rgba[(n,t)];inter=both&(p[:,:,3]>248)&(q[:,:,3]>248)
  u=luminance(p[:,:,:3]);v=luminance(q[:,:,:3]);diff=np.abs(u[inter]-v[inter]);stats[n][t]={
   'mean_LOD0':roundf(u[inter].mean()),'mean_alternate':roundf(v[inter].mean()),
   'mean_absolute_delta':roundf(diff.mean()),'p90_absolute_delta':roundf(np.percentile(diff,90)),
   'alpha_mask_IoU':iou(p[:,:,3]>127,q[:,:,3]>127),'common_visible_count':int(inter.sum())}
  pavement=(a==6)&(b==6)&(p[:,:,3]>248)&(q[:,:,3]>248)
  stats[n][t]['common_paving_mean_delta_signed']=roundf((v[pavement]-u[pavement]).mean())
  stats[n][t]['common_paving_mean_abs_delta']=roundf(np.abs(v[pavement]-u[pavement]).mean())
# Analyze LOD1->LOD2 and the actual transition at scaled apparent sizes. (No world-distance mapping.)
pairs=[]
for parent,child in [('LOD0','LOD1'),('LOD1','LOD2')]:
 for desired in [460,230,115,70]:
  scale=desired/visstats['LOD0']['apparentUpperHeight_px'];new=(max(1,round(size[0]*scale)),max(1,round(size[1]*scale)))
  for t in lights:
   def resized(n):
    img=Image.fromarray(rgba[(n,t)],'RGBA');bg=Image.new('RGBA',img.size,(45,54,62,255) if t=='evening' else (194,201,198,255));bg.alpha_composite(img)
    return np.asarray(bg.convert('RGB').resize(new,Image.Resampling.LANCZOS))
   def msmall(n):
    ff=((masks[n]>0)&(masks[n]!=6)).astype('uint8')*255;ff[int(.80*size[1]):]=0
    return np.array(Image.fromarray(ff).resize(new,Image.Resampling.BOX))>127
   p,q=resized(parent),resized(child);pms,qms=msmall(parent),msmall(child);union=pms|qms
   diff=np.abs(luminance(p)-luminance(q))
   pairs.append({'parent':parent,'child':child,'apparentUpperHeight_target_px':desired,'light':t,'silhouette_IoU':iou(pms,qms),'luminance_absolute_delta_mean':roundf(diff[union].mean()),'fraction_delta_over_20':roundf((diff[union]>20).mean())})
report={'basis':'Actual isolated GLB imports; perspective fixed orthographic; ray/category masks classify visible surfaces. 3 = hardware material proxy shared by trims, ceramic panels, porch, not exclusively rails. No actual player distances, collision, FPS, or game integration.', 'visibleClassStats':visstats,'compared_to_LOD0':stats,'rescaled_screen_transitions':pairs}
(r/'metrics.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
# Contact sheet includes all authentic images in a neutral common background.
def composite(n,t):
 im=Image.fromarray(rgba[(n,t)],'RGBA');bg=Image.new('RGBA',im.size,(44,55,66,255) if t=='evening' else (192,201,196,255));bg.alpha_composite(im)
 return bg.convert('RGB')
fonts=Path('/usr/share/fonts/truetype/dejavu');f=ImageFont.truetype(str(fonts/'DejaVuSans.ttf'),21);small=ImageFont.truetype(str(fonts/'DejaVuSans.ttf'),15)
c=Image.new('RGB',(3*360,2*470+44),(23,31,37));d=ImageDraw.Draw(c);d.text((14,8),'CASCADE GARDENS | MATCHED GLB IMPORTS',font=f,fill=(231,235,236))
for y,t in enumerate(lights):
 for x,n in enumerate(name):
  im=composite(n,t);im.thumbnail((350,436));xx=x*360+(360-im.width)//2;yy=42+y*470
  c.paste(im,(xx,yy));d.text((x*360+13,yy+438),f'{n}   {t}   {input_checks[n]["triangles"]:,} tris',font=small,fill=(234,239,235))
c.save(r/'matched-six.jpg',quality=91)
# Scaled strip highlights perceptual transition sizes instead of implying distance/real game screenshot.
c=Image.new('RGB',(1080,790),(32,38,44));d=ImageDraw.Draw(c);d.text((13,10),'SIMULATED SCREEN FOOTPRINTS | derived from the six renders',font=f,fill='white')
for j,desired in enumerate([230,115,70]):
 for i,n in enumerate(name):
  scale=desired/visstats['LOD0']['apparentUpperHeight_px'];yy=[63,424,631][j]
  im=composite(n,'day');im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
  c.paste(im,(i*360+(360-im.width)//2,yy));d.text((i*360+10,yy-21),f'{n}, {desired}px',font=small,fill='white')
c.save(r/'screen-footprints.jpg',quality=89)
# A public, readable material classify comparison.
palette=np.array([[39,43,48],[204,200,179],[58,174,92],[211,161,58],[65,141,192],[112,71,148],[111,116,123]],np.uint8)
c=Image.new('RGB',(3*320,455),(32,38,44));d=ImageDraw.Draw(c)
for i,n in enumerate(name):
 im=Image.fromarray(palette[masks[n]],'RGB');im.thumbnail((315,394));c.paste(im,(i*320,0));d.text((i*320+7,395),f'{n}   plant / hardware proxy',font=small,fill='white')
d.text((12,425),'BUCKETS: gray=background/paving, cream=other, green=plants, gold=shared hardware, cyan=glazing',font=small,fill='white')
c.save(r/'material-masks.png')
print(json.dumps(report,ensure_ascii=False,indent=2))
