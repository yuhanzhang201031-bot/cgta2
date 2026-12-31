from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from xml.sax.saxutils import escape
from collections import defaultdict
import base64,json, argparse
from PIL import Image
P=Path(__file__).resolve().parent
F={}
for key,path in [('title','Jost_700Bold_Italic.ttf'),('regular','Jost_400Regular.ttf')]:
 f=TTFont(P/'fonts'/path); F[key]=(f.getGlyphSet(),f.getBestCmap(),f['head'].unitsPerEm,f['hmtx'].metrics)
SCENES={
 'coast':{'caption':'NORTHGLASS COAST','short':'NORTHGLASS','accent':'#F0BEA0','top':'#081621','bottom':'#07121F','image':'coast.jpg'},
 'city':{'caption':'RAINLINE ROW','short':'RAINLINE','accent':'#EEC184','top':'#091522','bottom':'#0A131D','image':'city.jpg'}
}
FORMATS={
 'desktop':dict(w=1600,h=900,edge=76,top=67,title_y=626,size=110,line=91,title_max=700,kick_y=498,kick_size=15,foot_y=845,foot_size=17,header_size=17),
 'mobile-landscape':dict(w=844,h=390,edge=32,top=36,title_y=266,size=53,line=45,title_max=355,kick_y=204,kick_size=12,foot_y=364,foot_size=12,header_size=12),
 'mobile-portrait':dict(w=390,h=844,edge=26,top=54,title_y=650,size=64,line=55,title_max=332,kick_y=571,kick_size=13,foot_y=806,foot_size=13,header_size=13)
}
glyphdata={}
def line_width(s,key,size,tracking):
 gs,cm,units,mt=F[key]
 return sum(mt[cm[ord(c)]][0]/units*size for c in s)+max(0,len(s)-1)*tracking
def lettering(s,x,y,key,size,tracking=0,fill='#F4F5ED',align='left',maxwidth=None):
 gs,cm,units,mt=F[key]
 w=line_width(s,key,size,tracking)
 if maxwidth and w>maxwidth: size*=maxwidth/w; tracking*=maxwidth/w; w=line_width(s,key,size,tracking)
 if align=='right':x-=w
 if align=='center':x-=w/2
 body=[];bounds=[]
 for c in s:
  nm=cm[ord(c)];v=size/units
  if (key,nm) not in glyphdata:
   p=SVGPathPen(gs);gs[nm].draw(p);b=BoundsPen(gs);gs[nm].draw(b); glyphdata[key,nm]=(p.getCommands(),b.bounds)
  d,b=glyphdata[key,nm]
  if d:
   body.append(f'<path transform="translate({x:.4f} {y:.4f}) scale({v:.7f} {-v:.7f})" d="{d}"/>')
   bounds.append([x+b[0]*v,y-b[3]*v,x+b[2]*v,y-b[1]*v])
  x+=mt[nm][0]*v+tracking
 assert len(bounds)
 return f'<g fill="{fill}" aria-label="{escape(s)}">'+''.join(body)+'</g>',[min(b[0] for b in bounds),min(b[1] for b in bounds),max(b[2] for b in bounds),max(b[3] for b in bounds)],size
def picture(name,sc,f):
 w,h=f['w'],f['h']; source=P/'assets'/sc['image']; imw,imh=Image.open(source).size
 raw=base64.b64encode(source.read_bytes()).decode()
 # In portrait the full-width central image is intentionally not enlarged to fill the entire phone.
 # Fades join an authored solid backing rather than stretching/distorting original photo.
 if name=='mobile-portrait':
  px=0;py=126;pw=w;ph=480
  size=max(pw/imw,ph/imh)
  offsetx=(pw-imw*size)*(.53 if sc['image']=='coast.jpg' else .68)
  offsety=(ph-imh*size)*.5
  photo=f'<image x="{px+offsetx:.4f}" y="{py+offsety:.4f}" width="{imw*size:.4f}" height="{imh*size:.4f}" xlink:href="data:image/jpeg;base64,{raw}"/>'
  backdrop=f'<rect width="{w}" height="{h}" fill="{sc["bottom"]}"/><g clip-path="url(#photo-window)">{photo}</g><rect x="0" y="126" width="{w}" height="480" fill="url(#portrait-fade)"/>'
  defs=f'''<clipPath id="photo-window"><rect x="0" y="126" width="{w}" height="480"/></clipPath>
  <linearGradient id="portrait-fade" x2="0" y2="1">
  <stop offset="0" stop-color="{sc['bottom']}" stop-opacity="1"/><stop offset=".17" stop-color="{sc['bottom']}" stop-opacity=".11"/><stop offset=".32" stop-color="{sc['bottom']}" stop-opacity="0"/><stop offset=".66" stop-color="{sc['bottom']}" stop-opacity="0"/><stop offset=".86" stop-color="{sc['bottom']}" stop-opacity=".60"/><stop offset="1" stop-color="{sc['bottom']}" stop-opacity="1"/>
  </linearGradient>'''
  return defs,backdrop,{'photo_viewport':[px,py,pw,ph],'photo_display':[px+offsetx,py+offsety,imw*size,imh*size]}
 size=max(w/imw,h/imh);offsetx=(w-imw*size)*.45;offsety=(h-imh*size)*(.31 if sc['image']=='coast.jpg' else .43)
 photo=f'<image x="{offsetx:.4f}" y="{offsety:.4f}" width="{imw*size:.4f}" height="{imh*size:.4f}" xlink:href="data:image/jpeg;base64,{raw}"/>'
 # Fade only corners: top header has a small top wash, lower left receives stronger local shade.
 top_op,top_end=('.96','.31') if sc['image']=='coast.jpg' else ('.77','.21')
 early_zero,early_fill=('.27','.44') if sc['image']=='coast.jpg' and name=='mobile-landscape' else ('.43','.65')
 title_strength='.90' if sc['image']=='coast.jpg' and name=='mobile-landscape' else '.64'
 defs=f'''<linearGradient id="topShade" x2="0" y2="1"><stop offset="0" stop-color="{sc['top']}" stop-opacity="{top_op}"/><stop offset="{top_end}" stop-color="{sc['top']}" stop-opacity="0"/><stop offset="1" stop-color="{sc['top']}" stop-opacity="0"/></linearGradient>
 <linearGradient id="bottomShade" x2="0" y2="1"><stop offset="0" stop-color="{sc['bottom']}" stop-opacity="0"/><stop offset=".45" stop-color="{sc['bottom']}" stop-opacity="0"/><stop offset=".68" stop-color="{sc['bottom']}" stop-opacity=".23"/><stop offset=".84" stop-color="{sc['bottom']}" stop-opacity=".59"/><stop offset="1" stop-color="{sc['bottom']}" stop-opacity=".96"/></linearGradient>
 <linearGradient id="leftShade"><stop offset="0" stop-color="{sc['bottom']}" stop-opacity=".96"/><stop offset=".36" stop-color="{sc['bottom']}" stop-opacity=".72"/><stop offset=".68" stop-color="{sc['bottom']}" stop-opacity=".18"/><stop offset="1" stop-color="{sc['bottom']}" stop-opacity="0"/></linearGradient>
 <linearGradient id="titleFade" x2="0" y2="1"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset="{early_zero}" stop-color="white" stop-opacity="0"/><stop offset="{early_fill}" stop-color="white" stop-opacity="{title_strength}"/><stop offset="1" stop-color="white" stop-opacity=".86"/></linearGradient>
 <mask id="titleMask" maskUnits="userSpaceOnUse" x="0" y="0" width="{w}" height="{h}"><rect width="{w}" height="{h}" fill="url(#titleFade)"/></mask>'''
 backdrop=f'<rect width="{w}" height="{h}" fill="{sc["bottom"]}"/>{photo}<rect width="{w}" height="{h}" fill="url(#topShade)"/><rect width="{w}" height="{h}" fill="url(#bottomShade)"/><rect width="{w}" height="{h}" fill="url(#leftShade)" mask="url(#titleMask)"/>'
 return defs,backdrop,{'photo_viewport':[0,0,w,h],'photo_display':[offsetx,offsety,imw*size,imh*size]}
def build(scene,name,variant='full'):
 sc=SCENES[scene];f=FORMATS[name];w,h,e=f['w'],f['h'],f['edge'];p=name=='mobile-portrait';d=name=='desktop'
 defs,backdrop,pictureinfo=picture(name,sc,f)
 # Named groups deliberately keep clean editable layers. Text is outlined to reproduce without fonts installed.
 groups={};bbox={};sizes={}
 def label(id,s,x,y,k,size,t=0,fill='#F4F5ED',align='left',maxwidth=None):
  actual,b,actualsz=lettering(s,x,y,k,size,t,fill,align,maxwidth)
  groups[id]=actual;bbox[id]=b;sizes[id]=actualsz
 m=1.0 if d else .63 if p else .61
 # Original abstract three-ribbon motif beside authoring label. No imitation of official insignia.
 top=f['top']; logo=f'<g fill="{sc["accent"]}" transform="translate({e} {top-23*m}) scale({m})"><path d="M0 24 L23 2 L43 2 L20 24 Z"/><path d="M18 24 L37 7 L53 7 L35 24 Z" opacity=".68"/><path d="M32 24 L47 12 L61 12 L46 24 Z" opacity=".35"/></g>'
 label('header','VISUAL DIRECTION',e+71*m,top,'regular',f['header_size'],2.2*m)
 if d: label('header_right','SCENE STUDY / 01' if scene=='coast' else 'SCENE STUDY / 02',w-e,top,'regular',17,2.0,align='right')
 elif not p: label('header_right','SCENE / 01' if scene=='coast' else 'SCENE / 02',w-e,top,'regular',12,1.3,align='right')
 title_y=f['title_y'];size=f['size'];line=f['line']
 label('title1','THE WING',e,title_y,'title',size, .8*m,maxwidth=f['title_max'])
 label('title2','OF PEACE',e+3*m,title_y+line,'title',size,.8*m,maxwidth=f['title_max'])
 kick_y=f['kick_y']
 label('kicker','A WORLD IN VIEW',e+51*m,kick_y,'regular',f['kick_size'],2.4*m,sc['accent'])
 kickerbar=f'<path d="M {e} {kick_y-5*m} h {36*m}" stroke="{sc["accent"]}" stroke-width="{max(1.4,2*m)}" stroke-linecap="round"/>'
 fy=f['foot_y']
 label('credit','MADE BY CGTA',e,fy,'regular',f['foot_size'],1.6*m)
 label('scene',sc['caption'] if d or p else sc['short'],w-e,fy,'regular',f['foot_size'],1.4*m,sc['accent'],align='right')
 divider_y=fy-(32 if d else 24)
 divider=f'<path d="M {e} {divider_y} H {w-e}" stroke="#D2DBDE" stroke-opacity=".38" stroke-width="1"/><path d="M {e} {divider_y} H {e+57*m}" stroke="{sc["accent"]}" stroke-width="2"/>'
 meta={'name':name,'scene':scene,'w':w,'h':h,'bboxes':bbox,'font_sizes_px':sizes,'picture':pictureinfo}
 def named(g):return f'<g id="{g}" data-role="{g}">{groups[g]}</g>'
 if variant=='background': body=backdrop
 elif variant=='bare': body=backdrop if p else backdrop.split('<rect width=')[0] # unused
 elif variant.startswith('mask:'):
  key=variant.split(':')[1]
  body=groups[key] if key in groups else logo+kickerbar+divider+''.join(groups.values())
 else: body=backdrop+f'<g id="graphic-layer">{logo+kickerbar+divider}</g><g id="typography-layer">{"".join(named(g) for g in groups)}</g>'
 if variant.startswith('mask:'): defs=''
 s=f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-labelledby="caption description">
 <title id="caption">THE WING OF PEACE — {escape(sc['caption'])}</title><desc id="description">Static authoring concept, civilian Blender-rendered scenery. No functional controls.</desc>
 <defs>{defs}</defs>{body}</svg>'''
 return s,meta
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--masks',action='store_true');a=ap.parse_args()
 rows=[]
 for scene in SCENES:
  for name in FORMATS:
   stem=f'{scene}-{name}';s,met=build(scene,name)
   (P/'svg'/f'{stem}.svg').write_text(s); rows.append(met)
   if a.masks:
    (P/'work'/f'{stem}-bg.svg').write_text(build(scene,name,'background')[0])
    (P/'work'/f'{stem}-all.svg').write_text(build(scene,name,'mask:all')[0])
    for key in met['bboxes']:
     (P/'work'/f'{stem}-{key}.svg').write_text(build(scene,name,'mask:'+key)[0])
 (P/'layout.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
