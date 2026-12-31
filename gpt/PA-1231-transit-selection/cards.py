"""Design two static model selection cards by cropping existing real PA60 renders only."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
R=Path(__file__).resolve().parent;S=R.parent/'PA-1231-transit-vehicles';OUT=R/'卡片';OUT.mkdir(exist_ok=True)
C={'bg':'#edf0f2','dark':'#162b34','text':'#172d37','muted':'#51636b','white':'#ffffff','line':'#cdd7da','teal':'#2b6b70','amber':'#5b421e'}
reg='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';bold='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def ft(s,b=False):return ImageFont.truetype(bold if b else reg,s,index=2)
def text(d,xy,s,size=30,fill=None,b=False):d.text(xy,s,font=ft(size,b),fill=fill or C['text'])
def wrap(d,s,maxpx,size=25):
 f=ft(size);lines=[];line=''
 for ch in s:
  if d.textlength(line+ch,font=f)>maxpx and line:
   lines.append(line);line=ch
  else:line+=ch
 if line:lines.append(line)
 return lines
def para(d,x,y,s,maxpx,size=24,leading=37,fill=None):
 for ln in wrap(d,s,maxpx,size):text(d,(x,y),ln,size,fill);y+=leading
 return y
def image_panel(im, d, xy, size, orig, crop, label, desc):
 x,y=xy;w,h=size
 d.rounded_rectangle((x,y,x+w,y+h+82),radius=14,fill=C['white'],outline=C['line'],width=2)
 a=Image.open(S/'render'/orig).crop(crop);q=min((w-14)/a.width,(h-10)/a.height,2.0);a=a.resize((round(a.width*q),round(a.height*q)),Image.Resampling.LANCZOS)
 im.paste(a,(x+(w-a.width)//2,y+(h-a.height)//2))
 text(d,(x+18,y+h+7),label,28,b=True);text(d,(x+18,y+h+43),desc,20,C['muted'])
def chip(d,x,y,s,fg,bg):
 w=int(d.textlength(s,font=ft(27,True)))+36;d.rounded_rectangle((x,y,x+w,y+49),radius=24,fill=bg);text(d,(x+18,y+6),s,27,fg,True)
def make(kind):
 W,H=1660,1510;im=Image.new('RGB',(W,H),C['bg']);d=ImageDraw.Draw(im)
 d.rectangle((0,0,W,205),fill=C['dark'])
 if kind=='bus':
  title='01  海蓝 · 城市巴士';sub='Harbor-Teal-City-Bus  |  民用静态外观候选'
  stats=['160,978 → 28,374 三角面','减面 82.37%','近远最大尺寸差 1.91 mm'];status='条件可选：近档清图复核';status_bg='#f4dfb1';status_fg=C['amber']
  front=(405,220,935,520);rear=(335,240,996,547)
  notes=[
    '车窗：近档 BLEND，有色图、ORM、法线；远档 BLEND 半透明因子 0.6，无纹理细节，通透感略变。',
    '轮胎：近档轮组采用原共享色图、ORM、法线；远档橡胶粗糙度 0.90、轮辋金属，与近档反射不同。',
    '复核发现：近档轮组仍内嵌原 main_color。其 UV 与既往擦除区域保守重叠 275 像素，不等于渲染有标识；严格净图要求需再处理。',
    '远档同机位轮廓接近，但前保险杠蓝/黑分色和玻璃、轮毂细节有差异。'
   ]
  fn='PA68-01-城市巴士-选型卡.png';srcnote='原作者模型：city_bus / hero 1K 与固定提交 LOD1'
 else:
  title='02  灰绿 · 小型客厢车';sub='Sage-Cream-Microvan V2  |  民用静态外观候选'
  stats=['366,530 → 43,142 三角面','减面 88.23%','近远最大尺寸差 3.18 mm'];status='可选：独立静态景观候选';status_bg='#d6ede4';status_fg='#20534a'
  front=(85,345,453,611);rear=(250,284,387,411)
  notes=[
    '车窗：两档 BLEND；修补后的 RGBA 色图逐字节相同，另有 ORM、法线。正向实图未见旧窗口数字 07。',
    '轮胎：两档都保留原作者 wheel_color / wheel_orm / wheel_normal；实际接地检查见 PA60 原记录。',
    '近、远档同一原 hero 形状；远档由近档减面，整体灰绿／奶油分色、开口和轮胎接地观感接近。',
    '反向照为原街景的近档局部，小客厢车后端被公交遮挡；未有独立远档后视，不据此判断遮挡区域。'
   ]
  fn='PA68-02-小型客厢车-选型卡.png';srcnote='原作者模型：angkot / hero 1K，V2 玻璃修补与同源减面'
 text(d,(48,25),'PA68  /  静态美术选型卡',27,'#80bdc1',True)
 text(d,(48,67),title,55,'#ffffff',True)
 text(d,(49,147),sub,27,'#d1dee2')
 chip(d,1050,36,status,status_fg,status_bg)
 # Metrics row.
 for k,v in enumerate(stats):
  x=50+k*532
  d.rounded_rectangle((x,220,x+500,290),radius=13,fill=C['white'],outline=C['line'],width=1)
  text(d,(x+18,235),v,30,b=True)
 # Two same-camera actual image crops, not a new render.
 image_panel(im,d,(50,312),(770,410),'01-front-near.jpg',front,'LOD0  正向近档','PA60 实渲裁切放大 · 40 samples')
 image_panel(im,d,(840,312),(770,410),'03-front-far-matched.jpg',front,'LOD1  同机位远档','PA60 实渲裁切放大 · 32 samples')
 # Reverse view from prior existing image, no invented opposite far screenshot.
 image_panel(im,d,(50,828),(660,320),'02-rear-near.jpg',rear,'LOD0  反向近档','原图局部放大；未提供远档后视')
 d.rounded_rectangle((730,828,1610,1337),radius=15,fill=C['white'],outline=C['line'],width=2)
 text(d,(751,845),'选型复核  /  材质、纹理与可见差别',31,b=True)
 y=902
 for i,n in enumerate(notes):
  text(d,(754,y),'0'+str(i+1),22,C['teal'],True)
  y=para(d,795,y,n,790,24,35)+10
 # Footer.
 d.rectangle((0,1360,W,H),fill=C['dark'])
 text(d,(49,1376),srcnote,24,'#ffffff',True)
 text(d,(49,1410),'PandhuWibowo · Asia 3D Assets · CC BY 4.0  |  https://creativecommons.org/licenses/by/4.0/',22,'#c9d9dd')
 text(d,(49,1443),'github.com/PandhuWibowo/asia-3d-assets  ·  裁切放大不新增细节 / 非游戏截图 / 未部署 / 0 个新增模型',20,'#a6c5c8')
 im.save(OUT/fn,optimize=True)
 return fn
print(make('bus'));print(make('van'))
