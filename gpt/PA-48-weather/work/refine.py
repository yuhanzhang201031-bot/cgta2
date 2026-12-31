import bpy,math
from pathlib import Path
from mathutils import Vector
w=Path(__file__).resolve().parent;out=w.parent;p=out/'Northglass-Weather.blend'
bpy.ops.wm.open_mainfile(filepath=str(p))
sc1=bpy.data.scenes['01 | SUNBREAK - clear coast'];sc2=bpy.data.scenes['02 | LOW CLOUD - muted coast'];sc3=bpy.data.scenes['03 | ROSE GOLD - luminous dusk']
# Use a different viewing lobe of the same photographic HDR to get the blue-sky opening instead of a grey lower horizon.
day=sc1.world;mp=next(n for n in day.node_tree.nodes if n.type=='MAPPING')
mp.inputs['Rotation'].default_value[0]=math.radians(24)
# Slight less fill after raising photographed sky direction, maintain shore-facing shadow.
sc1.objects['Clear | warm shore-facing fill'].data.energy=.38
def volmat(ob):
 nt=ob.data.materials[0].node_tree;pv=next(n for n in nt.nodes if n.type=='PRINCIPLED_VOLUME')
 return nt,pv,pv.inputs['Density'].links[0].from_node
def tweak(ob,den=None,em=None,col=None):
 nt,pv,amp=volmat(ob)
 if den is not None:amp.inputs[1].default_value=den
 if col is not None:
  pv.inputs['Color'].default_value=(*col,1);pv.inputs['Emission Color'].default_value=(*col,1)
 # Tie emission to soft cloud density envelope, never an illuminated box.
 if em is not None:
  m=nt.nodes.new('ShaderNodeMath');m.operation='MULTIPLY';m.inputs[1].default_value=em;nt.links.new(amp.inputs[0].links[0].from_socket,m.inputs[0]);nt.links.new(m.outputs[0],pv.inputs['Emission Strength'])
# More visible fog/cloud near ridge, keep foreground rock uncovered.
a=sc2.objects['Low cloud | drift over ridge'];a.location.y=32;a.location.z=16.0;tweak(a,.066,.0018,(.79,.83,.88))
b=sc2.objects['Low cloud | ragged lower wisps'];b.location=(-29,17,11.3);tweak(b,.048,.0027,(.82,.85,.90))
c=sc2.objects['Low cloud | high diffuse canopy'];c.location.z=29.5;tweak(c,.038,.0010,(.68,.72,.78))
# Sunset side light warms rocky ledges without an overall colour filter; cloud ribbons use masked pastel glow.
s=sc3.objects['Afterlight | rose-gold grazing art light'];s.data.energy=1.65;s.data.color=(1,.59,.27)
tweak(sc3.objects['Afterlight | rose lower band'],.034,.003,(1,.65,.52))
tweak(sc3.objects['Afterlight | mauve cloud ribbon'],.032,.002,(.87,.63,.76))
tweak(sc3.objects['Afterlight | fine golden horizon veil'],.015,.0015,(1,.74,.49))
# Preserve geometry. Save scene selectors with source detail and original camera.
bpy.context.window.scene=sc1;bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
for sc,tag in [(sc1,'clear'),(sc2,'cloud'),(sc3,'dusk')]:
 bpy.context.window.scene=sc;sc.render.resolution_percentage=55;sc.cycles.samples=14;sc.render.filepath=str(w/(tag+'-refined.jpg'));bpy.ops.render.render(write_still=True);print('REFINE_DONE',tag,flush=True)
