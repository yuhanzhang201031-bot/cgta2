"""Editable original silent 2D title motion sample. No game, no sound, no network.
Python 3 + numpy + Pillow + FFmpeg. Uses existing licensed Blender JPEGs/font originals.
All actual MP4 frames are piped directly; never writes a massive frame sequence."""
from pathlib import Path
import json, subprocess, sys, math
import numpy as np
from PIL import Image,ImageFont,ImageDraw,ImageOps
P=Path(__file__).resolve().parent
W,H,FPS,N=1920,1080,30,192
DUR=N/FPS
COLORS={'ivory':(244,245,237),'peach':(241,191,163),'gold':(239,196,138),'blue':(8,18,32)}
timeline={
 'length_s':DUR,'width':W,'height':H,'fps':FPS,'frames':N,
 'brand_mark_reveal':[[.12,.48],[.23,.59],[.34,.70]],
 'brand_credit_reveal':[.38,.78],'brand_recede':[1.05,1.63],
 'coast_reveal':[1.0,1.94],'title_01_reveal':[2.01,2.72],'title_02_reveal':[2.22,2.95],
 'title_accent_reveal':[1.88,2.50],'footer_credit_reveal':[2.80,3.22],'scene_dissolve':[3.84,4.71],
 'last_pose':'hold finished English italic title over existing city evening art; no fake menu or buttons',
 'background_motion':'2D still image crop and scale, no real video, no synthesized geometry, no motion of water/buildings'
}
def frac(t,a,b):
 return max(0,min(1,(t-a)/(b-a)))
def ease(t,a,b):
 x=frac(t,a,b);return x*x*(3-2*x)
def lerp(a,b,t):return a+(b-a)*t
def rgbmix(a,b,x):return tuple(round(lerp(c,d,x)) for c,d in zip(a,b))
def smooth_array(v,lo,hi):
 q=np.clip((v-lo)/(hi-lo),0,1); return q*q*(3-2*q)
def solid(color):return Image.new('RGB',(W,H),color)
def text_sprite(txt,size,kind='regular',tracking=0,fill=COLORS['ivory']):
 font=ImageFont.truetype(str(P/'fonts'/('Jost_700Bold_Italic.ttf' if kind=='title' else 'Jost_400Regular.ttf')),size)
 # Use true font baseline metrics; add padding for both italic glyph overhangs.
 ascent,descent=font.getmetrics(); pad=max(6,round(size*.25))
 length=font.getlength(txt)+(len(txt)-1)*tracking
 im=Image.new('RGBA',(math.ceil(length)+2*pad,ascent+descent+2*pad))
 dr=ImageDraw.Draw(im); pen=pad
 if not tracking:dr.text((pen,pad+ascent),txt,font=font,fill=fill+(255,),anchor='ls')
 else:
  for c in txt:
   dr.text((pen,pad+ascent),c,font=font,fill=fill+(255,),anchor='ls')
   pen+=font.getlength(c)+tracking
 box=im.getbbox();return im.crop(box)
def text_on(canvas,sprite,x,y,alpha=1):
 if alpha<.001:return
 if alpha>=.999:mask=sprite.getchannel('A')
 else:mask=sprite.getchannel('A').point(lambda v:round(v*alpha))
 canvas.paste(sprite,(round(x),round(y)),mask)
def mark_parts():
 # Faithful original abstract three-ribbon motif previously designed in PA81.
 motif=[
  [(0,24),(23,2),(43,2),(20,24)],
  [(18,24),(37,7),(53,7),(35,24)],
  [(32,24),(47,12),(61,12),(46,24)]
 ]
 factors=[1,.72,.43];out=[]
 for coords,b in zip(motif,factors):
  k=4.0;over=3
  layer=Image.new('RGBA',(round(65*k*over),round(28*k*over)))
  dr=ImageDraw.Draw(layer);dr.polygon([(round(x*k*over),round(y*k*over)) for x,y in coords],fill=COLORS['peach']+(round(255*b),))
  out.append(layer.resize((round(65*k),round(28*k)),Image.Resampling.LANCZOS))
 return out
BRAND=text_sprite('MADE BY CGTA',29,tracking=5.1)
TITLE0=text_sprite('THE WING',139,'title')
TITLE1=text_sprite('OF PEACE',139,'title')
CREDIT=text_sprite('MADE BY CGTA',22,tracking=3.0)
# Grading masks hold detail through center, darker under title/footer, no opaque central panel.
x=np.linspace(0,1,W,dtype=np.float32)[None,:];y=np.linspace(0,1,H,dtype=np.float32)[:,None]
top=.14*(1-smooth_array(y,0,.25))
bottom=.81*smooth_array(y,.40,1.0)
left=.72*(1-smooth_array(x,0,.72))*smooth_array(y,.32,.76)
edge=1-(1-top)*(1-bottom)*(1-left)
grade_mask=Image.fromarray(np.round(edge*255).astype('uint8'))
grade_color=solid(COLORS['blue'])
# Gentle original opener backdrop, no off-site picture or audio.
radial=np.exp(-((x-.5)/.55)**2-((y-.5)/.70)**2)
base=np.array([5,11,18],dtype=np.float32)[None,None,:]+radial[...,None]*np.array([6,12,19],dtype=np.float32)[None,None,:]
opener=Image.fromarray(np.round(base).astype('uint8'),'RGB')
coast=Image.open(P/'assets/coast.jpg').convert('RGB');city=Image.open(P/'assets/city.jpg').convert('RGB')
marks=mark_parts()
def scene(im,progress,kind):
 imw,imh=im.size
 # Uniform 2D crop; no stretching. 2–4% scale changes, 1–2% drift.
 zoom=lerp(1.012,1.050,progress) if kind=='coast' else lerp(1.012,1.044,progress)
 base=max(W/imw,H/imh)*zoom
 iw,ih=W/base,H/base
 cx=imw*lerp(.493,.509,progress) if kind=='coast' else imw*lerp(.505,.489,progress)
 cy=imh*(.475 if kind=='coast' else .485)
 left=max(0,min(imw-iw,cx-iw/2)); top=max(0,min(imh-ih,cy-ih/2))
 image=im.resize((W,H),Image.Resampling.BICUBIC,box=(left,top,left+iw,top+ih))
 return Image.composite(grade_color,image,grade_mask)
def frame(t):
 brand_out=1-ease(t,*timeline['brand_recede'])
 scenic=ease(t,*timeline['coast_reveal']);mix=ease(t,*timeline['scene_dissolve'])
 if scenic<.001:out=opener.copy()
 else:
  if mix<=.001:sc=scene(coast,ease(t,1.00,4.65),'coast')
  elif mix>=.999:sc=scene(city,ease(t,3.70,DUR),'city')
  else:sc=Image.blend(scene(coast,ease(t,1.00,4.65),'coast'),scene(city,ease(t,3.70,DUR),'city'),mix)
  out=Image.blend(opener,sc,scenic)
 # The title reveals from a modest y-offset (22 pixels), not a large distracting jump.
 p0=ease(t,*timeline['title_01_reveal']); p1=ease(t,*timeline['title_02_reveal'])
 # Three separate abstract slash graphics enter in sequence, then dissolve.
 if brand_out>.001:
  for i,(spr,interval) in enumerate(zip(marks,timeline['brand_mark_reveal'])):
   q=ease(t,*interval)*brand_out;off=round((1-ease(t,*interval))*23)
   text_on(out,spr,827-off,438,q)
  q=ease(t,*timeline['brand_credit_reveal'])*brand_out
  text_on(out,BRAND,(W-BRAND.width)/2,585+round(8*(1-ease(t,*timeline['brand_credit_reveal']))),q)
  # Thin original warm rule, grows gently from center and fades together.
  qline=ease(t,.22,.65)*brand_out
  if qline>.001:
   a=Image.new('RGBA',(W,H));d=ImageDraw.Draw(a);lw=round(92*ease(t,.22,.65))
   d.rounded_rectangle((W//2-lw,557,W//2+lw,559),radius=1,fill=COLORS['peach']+(round(180*qline),))
   out.paste(a,(0,0),a.getchannel('A'))
 tc=rgbmix(COLORS['peach'],COLORS['gold'],mix)
 line=ease(t,*timeline['title_accent_reveal'])
 foot=ease(t,*timeline['footer_credit_reveal'])
 if line>.001:
  a=Image.new('RGBA',(W,H));d=ImageDraw.Draw(a)
  d.rounded_rectangle((112,638,112+round(114*line),641),radius=2,fill=tc+(round(242*line),))
  if foot>.001:
   d.line((112,969,1808,969),fill=(203,216,222,round(87*foot)),width=1)
   d.line((112,969,112+round(59*foot),969),fill=tc+(round(230*foot),),width=3)
  out.paste(a,(0,0),a.getchannel('A'))
 text_on(out,TITLE0,110,680+22*(1-p0),p0)
 text_on(out,TITLE1,112,800+22*(1-p1),p1)
 text_on(out,CREDIT,112,993,foot)
 return out
def main():
 outpath=P/'PA88-The-Wing-of-Peace-silent-title.mp4'
 (P/'timeline.json').write_text(json.dumps(timeline|{'actual_title_bounds_px':{'line1':[110,680,TITLE0.width,TITLE0.height],'line2':[112,800,TITLE1.width,TITLE1.height],'footer':[112,993,CREDIT.width,CREDIT.height]},'brand_mark_original':'PA81 three-ribbon original motif'},indent=2))
 args=['ffmpeg','-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate',str(FPS),'-i','pipe:0','-map','0:v:0','-an','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-threads','3','-metadata','title=THE WING OF PEACE / Silent Art Study',str(outpath)]
 with subprocess.Popen(args,stdin=subprocess.PIPE) as process:
  for i in range(N):
   im=frame(i/FPS)
   process.stdin.write(im.tobytes())
   if i%30==0:print(f'Frame {i}/{N}',flush=True)
  process.stdin.close()
  assert process.wait()==0,'FFmpeg failed'
 print('DONE',outpath,outpath.stat().st_size,flush=True)
if __name__=='__main__':main()
