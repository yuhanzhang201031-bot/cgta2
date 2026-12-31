import bpy,json,pathlib,os,math
from mathutils import Matrix,Vector
P=pathlib.Path(__file__).resolve().parent;R=P/'renders';R.mkdir(exist_ok=True);preview=os.getenv('VAN_PREVIEW')=='1'
kinds=['near'] if preview else ['near','far','source']
paths={'near':'Slate-Parcel-LOD0.glb','far':'Slate-Parcel-LOD1.glb','source':'decoded-hero.glb'}
records=[]
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for k in kinds:
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(P/paths[k]))
 if k=='source':
  q=json.loads((P/'inspect-hero.json').read_text())['bounds'];center=Vector(((q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2,q[0][2]));T=Matrix.Rotation(math.pi,4,'Z')@Matrix.Translation(-center)
  for o in list(sc.objects):
   if o.parent is None:o.matrix_world=T@o.matrix_world
 sc.render.engine='CYCLES';sc.cycles.samples=16 if preview else 48;sc.cycles.use_denoising=False;sc.cycles.seed=1161;sc.render.threads_mode='FIXED';sc.render.threads=3
 sc.render.resolution_x=640 if preview else 1200;sc.render.resolution_y=440 if preview else 800;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
 sc.view_settings.view_transform='AgX'
 world=bpy.data.worlds.new('Soft civilian art sky');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.46,.56,.65,1);bg.inputs[1].default_value=.48
 def light(n,kind,loc,target,c,E,size,sy=None):
  d=bpy.data.lights.new(n,kind);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,target);d.energy=E;d.color=c
  if kind=='SUN':d.angle=size
  elif sy:d.shape='RECTANGLE';d.size=size;d.size_y=sy
  else:d.shape='DISK';d.size=size
 sun=light('Soft late morning','SUN',(5,-7,12),(0,0,0),(1,.87,.73),2.0,.26)
 light('Broad studio reflection','AREA',(-5.5,-5.0,7.5),(0,0,1.15),(.78,.88,1),1900,5.5,8.0)
 light('Warm side bounce','AREA',(6.2,3.2,5),(0,0,1.25),(1,.91,.79),1000,4.3,6)
 light('Long roof reflections','AREA',(0,3,8),(0,0,1.3),(.74,.84,.97),1300,5.5,6.5)
 bpy.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.004));o=bpy.context.object;o.name='Generic display paving, not included'
 m=bpy.data.materials.new('Matte studio asphalt neutral');m.use_nodes=True;nt=m.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.16,.17,.18,1);bs.inputs['Roughness'].default_value=.86
 tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=61;tex.inputs['Detail'].default_value=2.0;co=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(co.outputs['Object'],tex.inputs['Vector']);bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.011;bump.inputs['Strength'].default_value=.22;nt.links.new(tex.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs['Normal'],bs.inputs['Normal']);o.data.materials.append(m)
 c=bpy.data.cameras.new('Fixed artwork view');o=bpy.data.objects.new('Fixed artwork view',c);sc.collection.objects.link(o);sc.camera=o;c.type='PERSP';c.lens=48
 for name,pos in [('front',(7.5,-9.5,4.6)),('rear',(-7.6,9.4,4.7))]:
  if (preview or k=='source') and name=='rear':continue
  o.location=pos;aim(o,(0,0,1.34));filename=('preview-' if preview else '')+k+'-'+name+'.png';sc.render.filepath=str(R/filename);bpy.ops.render.render(write_still=True)
  records.append({'source_glb':paths[k],'view':name,'camera':list(pos),'look_at':[0,0,1.34],'lens_mm':48,'dimensions':[sc.render.resolution_x,sc.render.resolution_y],'samples':sc.cycles.samples,'image':filename,'scope':'static art studio, not physical or driving test'})
if not preview:(P/'render-records.json').write_text(json.dumps(records,indent=2))
print('RENDER_PASS')
