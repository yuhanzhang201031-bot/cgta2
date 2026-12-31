from pathlib import Path
import bpy,json,hashlib,struct,math
from mathutils import Vector
P=Path(__file__).resolve().parent
source={
 'PA32':[P.parent/'PA-1231-quaytower'/'QuayGardens-LOD0.glb',P.parent/'PA-1231-quaytower'/'QuayGardens-LOD1.glb'],
 'PA38':[P.parent/'PA-1231-orielcourt'/'OrielCourt-LOD0.glb',P.parent/'PA-1231-orielcourt'/'OrielCourt-LOD1.glb'],
 'PA43':[P.parent/'PA-1231-helioarc'/'HelioArc-LOD0.glb',P.parent/'PA-1231-helioarc'/'HelioArc-LOD1.glb',P/'HelioArc-LOD2.glb']}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
translations={'PA32':(-61.0,0,0),'PA38':(-19.5,0,0),'PA43':(35.8,0,0)}
names={'PA32':'Quay Gardens','PA38':'Oriel Court','PA43':'Helio Arc'}
info={'source_files':{},'near_front_title_checks':{},'cross_level_checks':{},'placement':{},'render_sets':{}}
COL={}
def bounds(obs):
 v=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]
 return [[min(x[k] for x in v) for k in range(3)],[max(x[k] for x in v) for k in range(3)]]
def tris(obs):
 k=0
 for o in obs:o.data.calc_loop_triangles();k+=len(o.data.loop_triangles)
 return k
def used_mats(obs):
 return set(m for o in obs for m in o.data.materials if m is not None)
def used_images(mats):
 return set(n.image for m in mats if m.use_nodes for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
for ID,ps in source.items():
 for l,p in enumerate(ps):
  label=ID+'-L'+str(l);b=p.read_bytes();doc=json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]]);external=[(k,v['uri']) for k in ['images','buffers'] for v in doc.get(k,[]) if v.get('uri')];assert not external and all('bufferView' in im for im in doc.get('images',[]))
  before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH'];bnd=bounds(ms);mats=used_mats(ms);imgs=used_images(mats);assert all(im.packed_file for im in imgs)
  warm=sorted({m.name for m in mats if m.name.startswith(('Curtained pane amber','Curtained windows','Office interior shade'))})
  assert len(warm)==3,(label,warm)
  props={'source_basename':p.name,'source_glb_sha256':sha(p),'bytes':len(b),'triangles_with_instances':tris(ms),'mesh_instances':len(ms),'materials_used_in_import':len(mats),'embedded_images_GLTF':len(doc.get('images',[])),'packed_images_actually_used':len(imgs),'external_URIs':external,'bounds_Blender_Z_up':bnd,'signed_vertical_height':bnd[1][2]-bnd[0][2],'warm_window_materials':warm,'GLTF_version':doc['asset']['version']}
  info['source_files'][label]=props
  if l==0:
   prefix={'PA32':'QuayGardens bronze title','PA38':'ORIEL COURT title','PA43':'Bronze entry title'}[ID]
   signs=[o for o in ms if o.name.startswith(prefix)]
   if not signs:
    signs=[o for o in ms if ('title' in o.name.lower() or 'inscription' in o.name.lower())]
   if signs:
    bsign=bounds(signs);assert bsign[1][1]<-1;info['near_front_title_checks'][ID]={'title_objects':[o.name for o in signs],'title_bounds':bsign,'front_y_negative':True}
  # Group all imported meshes under a new local-coordinate parent. Parent only translates; scale=1 and rotation=0.
  c=bpy.data.collections.new(label+' | '+names[ID]);sc.collection.children.link(c);COL[label]=c
  root=bpy.data.objects.new(label+' art datum',None);c.objects.link(root);root.empty_display_size=1.5
  for o in obs:
   for oc in list(o.users_collection):oc.objects.unlink(o)
   c.objects.link(o)
   if not o.parent:o.parent=root
  root.location=translations[ID];bpy.context.view_layer.update()
  info['placement'][label]={'translation':translations[ID],'rotation':[0,0,0],'scale':[1,1,1]}
for ID in source:
 b=info['source_files'][ID+'-L0']['bounds_Blender_Z_up']
 for l in range(1,len(source[ID])):
  label=ID+'-L'+str(l);t=info['source_files'][label]['bounds_Blender_Z_up'];d=max(abs(x-y) for u,v in zip(b,t) for x,y in zip(u,v));assert d<.13,(label,d)
  tr0=info['source_files'][ID+'-L0']['triangles_with_instances'];tr1=info['source_files'][label]['triangles_with_instances']
  info['cross_level_checks'][label]={'abs_bounds_delta_max':d,'triangle_reduction_from_LOD0_percent':100*(1-tr1/tr0)}
# Explicit statement of artistic meter-like proportions; there is no external reference survey.
info['coordinate_convention']={'source_GLTF':'glTF 2.0 convention Y-up; imported by Blender to Z-up','front_convention':'negative Blender Y (near title physical position verified where present; no rotation or rescaling)','ground_datum':'all kept original z=0; dark studio ground plane at z=-.05 only for presentation; min base heights recorded','real_world_units':'fictional artistic dimensions, not survey or engineering validation'}
# Render sets, independent loaded assets not an in-game dynamic LOD switching implementation.
sets={
 '01-Near-LOD0.jpg': ['PA32-L0','PA38-L0','PA43-L0'],
 '02-Near-LOD1.jpg': ['PA32-L1','PA38-L1','PA43-L1'],
 '03-Distant-LOD1.jpg': ['PA32-L1','PA38-L1','PA43-L1'],
 '04-Distant-LOD2.jpg': ['PA32-L1','PA38-L1','PA43-L2'],
 '05-Mid-night.jpg': ['PA32-L1','PA38-L1','PA43-L1'],
 '06-Distant-night-ultra.jpg': ['PA32-L1','PA38-L1','PA43-L2']}
for n,sel in sets.items():
 obs=[o for s in sel for o in COL[s].objects if o.type=='MESH'];m=used_mats(obs);im=used_images(m);info['render_sets'][n]={'asset_collections':sel,'mesh_instances':len(obs),'triangles_with_instances':tris(obs),'distinct_imported_material_datablocks':len(m),'distinct_imported_image_datablocks':len(im)}
# A simple neutral paved backdrop for art lineup only; three buildings at original scale, no street/map/other assets.
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.85;return m
bpy.ops.mesh.primitive_plane_add(size=640,location=(0,0,-.05));plane=bpy.context.object;plane.name='Art presentation plane (not in asset)';plane.data.materials.append(mat('Neutral staging plane',(.23,.25,.25)))
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,c,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=c;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
w=bpy.data.worlds.new('Lineup studio');w.use_nodes=True;sc.world=w;bg=w.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.59,.70,.77,1);bg.inputs[1].default_value=.54
sun=light('Warm sunlight','SUN',(-55,-85,69),(0,0,20),(1,.84,.67),3.05,.09)
fill=light('Diffuse blue sky','AREA',(80,-100,80),(0,0,24),(.67,.79,1),6000,60)
cam=bpy.data.cameras.new('Lineup camera');o=bpy.data.objects.new('Lineup camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='PERSP';cam.lens=37
def pos(which):
 if which=='near':o.location=(52,-207,83);aim(o,(0,0,25))
 else:o.location=(110,-369,151);aim(o,(0,0,26))
 info['cameras']=info.get('cameras',{})
 info['cameras'][which]={'location':list(o.location),'rotationEuler':list(o.rotation_euler),'focal_length_mm':cam.lens}
def show(sel):
 for k,c in COL.items():c.hide_render=k not in sel;c.hide_viewport=k not in sel
def lighting(night):
 sun.data.energy=.53 if night else 3.05;sun.data.color=(1,.58,.34) if night else (1,.84,.67);fill.data.energy=420 if night else 6000;bg.inputs[0].default_value=(.17,.28,.47,1) if night else (.59,.70,.77,1);bg.inputs[1].default_value=.36 if night else .54
 for m in bpy.data.materials:
  if not m.use_nodes:continue
  if m.name.startswith(('Curtained pane amber','Curtained windows','Office interior shade')):
   b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
   if b:b.inputs['Emission Strength'].default_value=2.0 if night else .06
sc.render.engine='CYCLES';sc.cycles.samples=18;sc.cycles.use_denoising=False;sc.cycles.seed=4632;sc.render.resolution_x=1420;sc.render.resolution_y=850;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
show(sets['02-Near-LOD1.jpg']);pos('near');lighting(False);sc.render.filepath=str(P/'02-Near-LOD1.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'CrossHeight-Lineup.blend'),compress=True)
for n,sel in sets.items():
 show(sel);pos('distant' if n in ['03-Distant-LOD1.jpg','04-Distant-LOD2.jpg','06-Distant-night-ultra.jpg'] else 'near');lighting('night' in n);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
# Source files and displays remain unchanged. Snapshot geometry byte checks only; no claimed game FPS.
for ID,paths in source.items():
 for l,p in enumerate(paths):assert sha(p)==info['source_files'][ID+'-L'+str(l)]['source_glb_sha256']
info['source_sha_after_scene_equal']=True
(P/'audit.json').write_text(json.dumps(info,indent=2)+'\n')
