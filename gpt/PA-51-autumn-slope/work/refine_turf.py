import bpy,math,random
from math import sin,cos,exp,pi
from mathutils import Vector,Matrix,noise
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Amber-Path-v2.blend'));s=bpy.context.scene;R=random.Random(5137)
def smooth(a,b,v):
 t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)
def pathx(y):return -1.0+1.45*sin(.21*y+.8)+.063*y+.35*sin(.46*y-1.1)
def pathw(y):return .70+.11*sin(.55*y)+.09*cos(.24*y+.4)
def trail(x,y):
 d=abs(x-pathx(y));j=.11*noise.noise_vector(Vector((x*2.2,y*1.4,2.9))).x;return 1-smooth(pathw(y)-.13,pathw(y)+.25,d+j)
def height(x,y):
 n=noise.fractal(Vector((x*.42,y*.36,5.1)),.92,2,4);h=.32*sin(x*.3+.7)+.21*sin(.37*y)+.037*y+.65*exp(-((y-10)/10)**2)+.08*n
 h+=.032*sin(x*3.4+y*2.2)+.018*cos(x*4.7-y*2.1);d=x-pathx(y);m=trail(x,y);h-=.065*m;h+=.022*sin(y*3.8+.72*d)*m
 return h-.095*max(0,y-1)-.12*max(0,-x-4.0)*smooth(2,18,y)
# Give the patches of dormant grass a real ground-scan underlayer. Keep actual path exposed.
land=bpy.data.objects['Sculpted trail | varied autumn slope'];a=land.data.color_attributes.new(name='Patchy autumn turf',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(land.data.vertices):
 x,y,z=v.co;d=abs(x-pathx(y));q=noise.fractal(Vector((x*.48,y*.44,5.71)),.94,2,4);q2=noise.noise_vector(Vector((x*.81,y*.82,9.4))).y
 # Matte fallow interruptions amid mossy amber-green turf, never cover the worn channel.
 mask=(1-trail(x,y))*(.21+.74*smooth(-.61,.66,q*1.4+.35*q2+.18*sin(y*.59-x*.35)))*smooth(pathw(y)+.02,pathw(y)+.52,d)
 a.data[i].color=(mask,mask,mask,1)
mt=land.data.materials[0];nt=mt.node_tree;ns=nt.nodes;lk=nt.links;bs=ns.get('Principled BSDF')
oldBase=bs.inputs['Base Color'].links[0].from_socket
masknode=ns.new('ShaderNodeVertexColor');masknode.layer_name=a.name
uv=ns.new('ShaderNodeTexCoord');m=ns.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(1.18,1.18,1.18);lk.new(uv.outputs['UV'],m.inputs['Vector'])
def tnode(typ,non):
 n=ns.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(w/'assets/grass_ground'/(typ+'-768.jpg')),check_existing=True)
 if non:n.image.colorspace_settings.name='Non-Color'
 lk.new(m.outputs[0],n.inputs['Vector']);return n
tx=tnode('Diffuse',False);tint=ns.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1;tint.inputs[2].default_value=(.72,.65,.47,1);lk.new(tx.outputs['Color'],tint.inputs[1])
mix=ns.new('ShaderNodeMixRGB');lk.new(masknode.outputs['Color'],mix.inputs[0]);lk.new(oldBase,mix.inputs[1]);lk.new(tint.outputs[0],mix.inputs[2]);lk.new(mix.outputs[0],bs.inputs['Base Color'])
nn=next(x for x in ns if x.type=='NORMAL_MAP');oldnorm=nn.inputs['Color'].links[0].from_socket;newnorm=tnode('nor_gl',True);nm=ns.new('ShaderNodeMixRGB');lk.new(masknode.outputs['Color'],nm.inputs[0]);lk.new(oldnorm,nm.inputs[1]);lk.new(newnorm.outputs['Color'],nm.inputs[2]);lk.new(nm.outputs[0],nn.inputs['Color'])
# Use the licensed dried multi-stem shrub scan as an additional hardy-looking plant, not a species assertion.
bpy.ops.import_scene.gltf(filepath=str(w/'assets/wild_rooibos_bush/wild_rooibos_bush.gltf'))
obs=[o for o in bpy.context.selected_objects if o.type=='MESH'];kit=[]
alpha=bpy.data.images.load(str(w/'assets/wild_rooibos_bush/Alpha.jpg'),check_existing=True);alpha.colorspace_settings.name='Non-Color'
mats={mat for o in obs for mat in o.data.materials if mat}
for mat in mats:
 if 'twigs' in mat.name or 'leaves' in mat.name:
  nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');n=nt.nodes.new('ShaderNodeTexImage');n.image=alpha;nt.links.new(n.outputs['Color'],bs.inputs['Alpha'])
  try:mat.surface_render_method='DITHERED'
  except:pass
for o in obs:
 m=o.data.copy();m.transform(o.matrix_world);mi=[min(v.co[k] for v in m.vertices) for k in range(3)];ma=[max(v.co[k] for v in m.vertices) for k in range(3)];m.transform(Matrix.Translation(Vector((-(ma[0]+mi[0])/2,-(ma[1]+mi[1])/2,-mi[2]))))
 h=max(v.co.z for v in m.vertices)
 for v in m.vertices:v.co.x+=.13*h*(v.co.z/h)**1.6
 m.update();kit.append(m)
for o in obs:bpy.data.objects.remove(o,do_unlink=True)
# Clearly visible natural scrub margins in near and middle distance, not isolated cage-like clumps.
c=bpy.data.collections['02 | static shrubs']
for i,(y,side,d,k) in enumerate([(-8.6,-1,1.94,1.05),(-7.3,1,1.80,.88),(-6.4,-1,1.97,.96),(-4.9,1,2.03,.94),(-2.9,-1,2.2,.91),(-.2,1,2.07,.90),(2.7,-1,2.5,.98),(5.8,1,2.5,.87),(9,-1,2.8,.88),(13,1,2.9,.75),(15.2,-1,3.4,.75),(18.2,1,3.4,.76)]):
 x=pathx(y)+side*d;m=R.choice(kit);o=bpy.data.objects.new(f'Natural dried scrub {i+1:02d}',m);c.objects.link(o);o.location=(x,y,height(x,y)-.02);o.rotation_euler=(R.uniform(-.12,.12),R.uniform(-.08,.15),R.uniform(-.85,.85));o.scale=(k,k*1.10,k*.88)
# Lower or shorten a few foreground seed clusters; keep copper/amber grass details from obscuring actual path.
for o in bpy.data.collections['04 | original dry stems'].objects:
 if o.location.y<-8 and abs(o.location.x-pathx(o.location.y))<1.65:o.scale.z*=.86
s['PA51 v3']='Licensed grass ground underlayer + actual dried shrub scan, distinct footpath and retained source backdrop.'
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Amber-Path-final.blend'),compress=True)
s.render.resolution_percentage=62;s.cycles.samples=14;s.render.filepath=str(w/'preview-v3.jpg');bpy.ops.render.render(write_still=True)
