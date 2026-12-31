from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib
R=Path(__file__).resolve().parent;D=R/'renders';font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',24);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18);title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',32)
def page(fn,cols,views,tile_w):
 width=tile_w*len(cols)+20*(len(cols)+1); hrow=[round(Image.open(D/f'{cols[0]}-{v}.png').height*tile_w/Image.open(D/f'{cols[0]}-{v}.png').width)+60 for v in views]
 im=Image.new('RGB',(width,100+sum(hrow)),(19,25,33));draw=ImageDraw.Draw(im)
 draw.text((20,18),'PA136 | STATIC ART / MATCHED BLENDER RENDERS',fill=(240,246,252),font=title)
 draw.text((20,60),'Same camera and lighting per row. No new model count, no gameplay validation.',fill=(156,181,199),font=small)
 y=100
 names={'old':'Original PA60 far','new':'Revised PA136 far','near':'Reference PA76 near'}
 for v,h in zip(views,hrow):
  for i,col in enumerate(cols):
   x=20+i*(tile_w+20);draw.text((x,y+9),f'{v} / {names[col]}',fill=(220,232,242),font=font)
   src=Image.open(D/f'{col}-{v}.png').convert('RGB');src=src.resize((tile_w,round(src.height*tile_w/src.width)),Image.Resampling.LANCZOS);im.paste(src,(x,y+42))
  y+=h
 im.save(R/fn,quality=91,subsampling=0,optimize=True)
page('PA136-前后两侧同机位对照.jpg',['old','new'],['front','rear','left','right'],960)
page('PA136-保险杠与尾部面板对照.jpg',['old','new','near'],['front-detail','rear-detail'],760)
# Cosmetic output only: compare pixel colors of the known static paint regions from read-only mask.
M=json.loads((R/'detail-masks.json').read_text());rec={}
for key,block in M.items():
 pts=np.array(block['selected_pixels']);x,y=pts[:,0],pts[:,1];rec[key]={'count':len(pts)}
 for stage in ['old','new','near']:
  rgb=np.array(Image.open(D/f'{stage}-{key}.png').convert('RGB'))[y,x].astype(float);lum=rgb@np.array([.2126,.7152,.0722]);blue=(rgb[:,2]-rgb[:,0]>20)&(rgb[:,1]-rgb[:,0]>10)
  rec[key][stage]={'luma_mean':float(lum.mean()),'luma_std':float(lum.std()),'luma_10th_90th':np.percentile(lum,[10,90]).tolist(),'blue_excess_20_and_green_excess_10_fraction':float(blue.mean()),'mean_rgb':rgb.mean(0).tolist()}
rec['note']='Masks sampled old static art surface locations under matching camera. Far old and new preserve original body positions. Near is only a reference and differs in shape. Luma variation includes paint and shading/noise. No real-world function inferred.'
(R/'静态外观局部像素核验.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print(json.dumps(rec,indent=2))
