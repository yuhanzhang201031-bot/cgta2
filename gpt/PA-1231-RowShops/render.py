import bpy,math,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
NAMES=['Rill','Loom','Aster','Harbor']
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
rows=[]
for i,n in enumerate(NAMES):
 before=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(P/'models'/(n+'.glb')))
 obs=[o for o in bpy.data.objects if o not in before]
 center=(i-1.5)*6.8
 for o in obs:
  if o.parent is None:o.location.x+=center
  o.name=n+' / '+o.name
 bpy.context.view_layer.update()
 meshes=[o for o in obs if o.type=='MESH']
 points=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
 lo=[min(p[k] for p in points) for k in range(3)];hi=[max(p[k] for p in points) for k in range(3)]
 rows.append({'unit':n,'xOffset':center,'bbox':[lo,hi]})
(P/'assembly.json').write_text(json.dumps(rows,indent=2))
# Studio backdrop only, not included in independent building GLBs.
def stage_mat(n,c,r=.75):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;return m
bpy.ops.mesh.primitive_plane_add(size=500,location=(0,0,-.019));plane=bpy.context.object;plane.name='Render stage ground only';plane.data.materials.append(stage_mat('Studio muted asphalt',(.13,.15,.155)))
# road only visual backdrop below curb
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-10.75,.001));o=bpy.context.object;o.name='Render street matte apron only';o.dimensions=(42,9.20,.023);o.data.materials.append(stage_mat('Dark studio street',(.087,.101,.108),.67))
S.render.engine='CYCLES';S.cycles.samples=16;S.cycles.use_denoising=False
S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
S.world=bpy.data.worlds.new('Neutral street studio');S.world.use_nodes=True;b=S.world.node_tree.nodes.get('Background')
sun=bpy.data.lights.new('Street warm sun','SUN');u=bpy.data.objects.new(sun.name,sun);S.collection.objects.link(u);u.rotation_euler=Vector((-.65,.8,-1.55)).to_track_quat('-Z','Y').to_euler();sun.angle=math.radians(12)
bpy.ops.object.camera_add();c=bpy.context.object;S.camera=c;c.data.type='ORTHO';c.data.clip_end=1500
S.view_settings.view_transform='AgX'
def render(name,target,dir,scale,size,dusk):
 t=Vector(target);c.location=t+Vector(dir).normalized()*110;c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=scale
 b.inputs[0].default_value=(.15,.24,.40,1) if dusk else (.55,.64,.73,1);b.inputs[1].default_value=.42 if dusk else .86;sun.energy=.23 if dusk else 2.38;sun.color=(.64,.78,1) if dusk else (1,.91,.79)
 S.render.resolution_x,S.render.resolution_y=size;S.render.resolution_percentage=100;S.render.filepath=str(P/'renders'/(name+'.jpg'))
 if name=='01-day-wide':bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/'RowShops-preview.blend'),compress=True)
 bpy.ops.render.render(write_still=True)
render('01-day-wide',(0,-.4,4.18),(.37,-1,.38),33.6,(1150,690),False)
render('02-dusk-wide',(0,-.4,4.18),(.37,-1,.38),33.6,(1150,690),True)
render('03-left-storefront',(-6.8,-3.3,2.2),(.12,-1,.13),14.1,(1100,560),False)
render('04-right-storefront',(6.8,-3.2,2.2),(-.12,-1,.15),14.1,(1100,560),False)
