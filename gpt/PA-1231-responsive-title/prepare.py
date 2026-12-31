from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image
import json,base64,hashlib
P=Path(__file__).resolve().parent
expected={'assets/coast.jpg':'da6f4477cbeec8b5e4138b1b24f261af063b087c4b080c93ecaf9c8ce3a4ff98','fonts/Jost_400Regular.ttf':'5a2728ff94598c006a0f262d367216598076dc269fe20f78044843ef08b3842f','fonts/Jost_700Bold_Italic.ttf':'db9cc80b4dad1def47cfbf9565e445c3127511bb7b85238296a121ce3b4c98fb','fonts/OFL.txt':'1af3438a4d5f0ed2bdbc5751a5a67ebf6d537334161184b7fbb68503ef0ea0c5'}
for n,h in expected.items():assert hashlib.sha256((P/n).read_bytes()).hexdigest()==h
F={}
for key,n in [('title','Jost_700Bold_Italic.ttf'),('regular','Jost_400Regular.ttf')]:
 f=TTFont(P/'fonts'/n);gs=f.getGlyphSet();cm=f.getBestCmap();units=f['head'].unitsPerEm;mt=f['hmtx'].metrics
 chars=set('THE WING OF PEACE VISUAL DIRECTION SCENE STUDY / 01 A WORLD IN VIEW MADE BY CGTA NORTHGLASS COAST')
 glyphs={}
 for c in sorted(chars):
  nm=cm[ord(c)];p=SVGPathPen(gs);gs[nm].draw(p);b=BoundsPen(gs);gs[nm].draw(b);glyphs[c]={'d':p.getCommands(),'bounds':b.bounds,'advance':mt[nm][0]}
 F[key]={'units':units,'glyphs':glyphs}
image=P/'assets/coast.jpg';dim=list(Image.open(image).size)
data={'imageWidth':dim[0],'imageHeight':dim[1],'uri':'data:image/jpeg;base64,'+base64.b64encode(image.read_bytes()).decode(),'font':F}
(P/'data.js').write_text('/* PA140 source image byte-identical and exact Jost glyph outlines. */\n(function(g){const data='+json.dumps(data,separators=(',',':'))+';if(typeof module==="object"&&module.exports)module.exports=data;else g.ArtData=data;})(globalThis);\n')
(P/'exact-source-sha.json').write_text(json.dumps(expected,indent=2))
