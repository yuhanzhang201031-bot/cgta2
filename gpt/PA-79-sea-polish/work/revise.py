import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector,noise
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;src=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend';oldqa=json.loads((src.parent/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==oldqa['candidate_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;sea=next(ob for ob in s.objects if ob.name.startswith('Sea |'));mat=sea.data.materials[0];nt=mat.node_tree;ns=nt.nodes;lk=nt.links;bs=ns.get('Principled BSDF');output=ns.get('Material Output')
# Only original art water surface color, reflection normals and material. Mesh/UV/sky/camera stay exact.
def smooth(a,b,v):
 q=min(1,max(0,(v-a)/(b-a)));return q*q*(3-2*q)
layer=sea.data.color_attributes['Tint']
for i,v in enumerate(sea.data.vertices):
 x,y,z=v.co;c=list(layer.data[i].color[:3]);lum=.2126*c[0]+.7152*c[1]+.0722*c[2]
 near=smooth(.085,.16,c[1]);far=smooth(115,540,math.hypot(x-28,y+70))
 var=noise.fractal(Vector((x*.10,y*.09,3.8)),.85,2,4)
 patch=smooth(-.5,.6,noise.noise_vector(Vector((x*.22,y*.20,7.9))).x)
 # Temper the conspicuous cyan shoreline ring, keep irregular earthy-gray/teal transition. No depth or hydrodynamic model.
 f=.17+.11*near+.12*far
 tint=[lum*(1.015+.065*near*patch),lum*(1.02-.025*near*patch),lum*(1.055-.07*near*patch)]
 k=(1-.060*near+.035*var*(1-far))
 n=[max(.001,min(.99,k*((1-f)*u+f*t))) for u,t in zip(c,tint)]
 layer.data[i].color=(*n,1)
oldtn=next(n for n in ns if n.type=='TEX_IMAGE' and n.image.name.startswith('Sea-unique-normal'))
oldrough=next(n for n in ns if n.type=='TEX_IMAGE' and n.image.name.startswith('Sea-unique-rough'))
for node,name in [(oldtn,'Sea-polished-normal.jpg'),(oldrough,'Sea-polished-rough.jpg')]:
 im=bpy.data.images.load(str(w/name));im.colorspace_settings.name='Non-Color';im.pack();im.filepath='//packed/'+name;node.image=im;node.extension='EXTEND';node.label='Local original PA79 static reflection artwork'
next(n for n in ns if n.type=='NORMAL_MAP').inputs['Strength'].default_value=.93
def mathn(op,a,b):
 node=ns.new('ShaderNodeMath');node.operation=op
 for i,v in enumerate((a,b)):
  if isinstance(v,(float,int)):node.inputs[i].default_value=v
  else:lk.new(v,node.inputs[i])
 return node.outputs[0]
def range_node(src,a,b,c,d,name):
 n=ns.new('ShaderNodeMapRange');n.name=name;n.label=name;n.clamp=True;n.interpolation_type='SMOOTHERSTEP'
 n.inputs['From Min'].default_value=a;n.inputs['From Max'].default_value=b;n.inputs['To Min'].default_value=c;n.inputs['To Max'].default_value=d
 lk.new(src,n.inputs['Value']);return n
cam=ns.new('ShaderNodeCameraData');cam.label='Fixed art camera distance, nonphysical painterly fade'
fade=range_node(cam.outputs['View Distance'],130,1000,0,.78,'PA79 Horizon wash amount')
gloss=range_node(cam.outputs['View Distance'],98,560,0,.085,'PA79 soften distant reflection')
rn=mathn('ADD',oldrough.outputs['Color'],gloss.outputs['Result']);lk.new(rn,bs.inputs['Roughness'])
# Sample the original CC0 sky texture just above horizon for a visually smoother painterly transition.
geo=ns.new('ShaderNodeNewGeometry');neg=ns.new('ShaderNodeVectorMath');neg.operation='SCALE';neg.inputs['Scale'].default_value=-1;lk.new(geo.outputs['Incoming'],neg.inputs[0])
sep=ns.new('ShaderNodeSeparateXYZ');lk.new(neg.outputs[0],sep.inputs[0]);z=mathn('MAXIMUM',sep.outputs['Z'],.013)
comb=ns.new('ShaderNodeCombineXYZ');lk.new(sep.outputs['X'],comb.inputs['X']);lk.new(sep.outputs['Y'],comb.inputs['Y']);lk.new(z,comb.inputs['Z'])
dirn=ns.new('ShaderNodeVectorMath');dirn.operation='NORMALIZE';lk.new(comb.outputs[0],dirn.inputs[0])
def skies(world):
 ww=bpy.data.worlds[world];orig_tex=next(n for n in ww.node_tree.nodes if n.type=='TEX_ENVIRONMENT');orig_map=next(n for n in ww.node_tree.nodes if n.type=='MAPPING');bg=next(n for n in ww.node_tree.nodes if n.type=='BACKGROUND')
 mv=ns.new('ShaderNodeMapping');mv.vector_type='POINT';mv.inputs['Rotation'].default_value=orig_map.inputs['Rotation'].default_value;mv.inputs['Scale'].default_value=orig_map.inputs['Scale'].default_value
 lk.new(dirn.outputs[0],mv.inputs['Vector'])
 tex=ns.new('ShaderNodeTexEnvironment');tex.image=orig_tex.image;tex.projection='EQUIRECTANGULAR';tex.label=world+' original CC0 sky sample';lk.new(mv.outputs[0],tex.inputs['Vector'])
 mul=ns.new('ShaderNodeVectorMath');mul.operation='SCALE';mul.inputs['Scale'].default_value=bg.inputs['Strength'].default_value*.96;lk.new(tex.outputs['Color'],mul.inputs[0]);return mul.outputs[0]
a=skies('01-Daybreaks');b=skies('02-Overcast');select=ns.new('ShaderNodeValue');select.name='PA79 sky artwork selection';select.label='0 Daybreaks, 1 Overcast (match world manually)';select.outputs[0].default_value=0
mix=ns.new('ShaderNodeMixRGB');lk.new(select.outputs[0],mix.inputs[0]);lk.new(a,mix.inputs[1]);lk.new(b,mix.inputs[2])
em=ns.new('ShaderNodeEmission');em.name='PA79 artistic far wash';em.inputs['Strength'].default_value=1;lk.new(mix.outputs[0],em.inputs['Color'])
blend=ns.new('ShaderNodeMixShader');blend.name='PA79 horizon blend';lk.new(fade.outputs['Result'],blend.inputs[0]);lk.new(bs.outputs[0],blend.inputs[1]);lk.new(em.outputs[0],blend.inputs[2]);lk.new(blend.outputs[0],output.inputs['Surface'])
# Nodes deliberately do not use actual weather measurements; fixed-camera decorative water art only.
s['PA79']='Pure static fictional civilian sea material polish; original geometry and camera unchanged'
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
s.world=bpy.data.worlds['01-Daybreaks'];bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(o/'Northglass-Cape-sea-polish.blend'),compress=True)
s.render.resolution_percentage=70;s.cycles.samples=17;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
print('PREVIEW',flush=True)
