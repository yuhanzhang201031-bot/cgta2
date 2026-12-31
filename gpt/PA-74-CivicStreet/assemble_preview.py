"""Ordinary fictional civilian exterior preview; verified local archive references only.
Run Blender --disable-autoexec -P assemble_preview.py -- --root <archive base>.
The compact stage template has only ground, camera, lights and placement empties.
Selected GLB dependencies are locally verified and imported into an isolated work area.
"""
import bpy, math, json, hashlib, zipfile, argparse, sys
from mathutils import Vector, Matrix
from pathlib import Path
p=Path(__file__).resolve().parent;work=p/'work';out=p/'output';work.mkdir(exist_ok=True);out.mkdir(exist_ok=True)
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=p.parent);ap.add_argument('--no-render',action='store_true')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:]if '--'in sys.argv else [])
root=args.root.resolve()
spec=json.loads((p/'dependencies.json').read_text())
for r in spec:
 z=(root/r['archive_path']).resolve()
 assert z.is_relative_to(root) and hashlib.sha256(z.read_bytes()).hexdigest()==r['archive_sha256']
 with zipfile.ZipFile(z)as a:b=a.read(r['member'])
 assert hashlib.sha256(b).hexdigest()==r['glb_sha256']
 (work/r['member']).write_bytes(b)
# Fixed placement; only translation, no size/orientation change.
placements={
 'sora':{'translation':[-39.1,7.25,0.0],'minX':-52.0,'maxX':-26.2,'front':-4.5,'back':15.8,'bottom':-.26,'surfaceTop':0.0,'pass_index':1},
 'juniper':{'translation':[-5.6,7.0,0.0],'minX':-23.0,'maxX':11.8,'front':-4.5,'back':17.3,'bottom':-.26,'surfaceTop':0.0,'pass_index':2},
 'arcstep':{'translation':[33.5,9.0,-.18],'minX':15.0,'maxX':52.0,'front':-4.5,'back':22.5,'bottom':-.18,'surfaceTop':0.0,'pass_index':3}}
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
def mat(name,c,rough=.8,seams=False):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=rough
 noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=22;noise.inputs['Detail'].default_value=3
 ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.19;ramp.color_ramp.elements[0].color=(*(x*.83 for x in c),1);ramp.color_ramp.elements[1].position=.81;ramp.color_ramp.elements[1].color=(*(min(1,x*1.13) for x in c),1)
 nt.links.new(noise.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],bs.inputs['Base Color'])
 bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.028;nt.links.new(noise.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],bs.inputs['Normal'])
 return m
stone=mat('PA74 · generic soft limestone paving',(.35,.34,.315),.84)
asphalt=mat('PA74 · neutral street background',(.065,.073,.079),.88)
under=mat('PA74 · isolated concealed support surfaces',(.20,.213,.205),.9)
line=mat('PA74 · muted seam strips',(.138,.145,.144),.86)
verge=mat('PA74 · decorative muted side material',(.18,.214,.15),.88)
white=mat('PA74 · neutral decorative street mark',(.38,.36,.27),.75)
def box(name,x0,x1,y0,y1,bottom,top,ma):
 bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(top+bottom)/2))
 o=bpy.context.object;o.name=name;o.dimensions=(x1-x0,y1-y0,top-bottom);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(ma);return o
# Ground support is only a static presentation aid; no road/physics system or external texture.
box('Common neutral base below all presentation plinths',-58,58,-22,25,-.52,-.265,under)
for k,r in placements.items():
 box('Concealed support | '+k,r['minX'],r['maxX'],r['front'],r['back'],-.27,r['bottom'],under)
# Continuous front pedestrian appearance; no overlapping coplanar area with presentation apron.
box('Unified front pavement strip',-56,56,-10,-4.5,-.27,0,stone)
for i,(a,b)in enumerate([(-56,-52),(-26.2,-23.0),(11.8,15.0),(52,56)]):
 box('Side/inter-lot paving seam '+str(i),a,b,-4.5,22.5,-.27,0,stone)
# Tiny behind-apron extension, not duplicated under the asset.
for k,r in placements.items():
 if r['back']<22.5:box('Neutral rear paving | '+k,r['minX'],r['maxX'],r['back'],22.5,-.27,0,stone)
# Foreground shallow, muted marks (decorative photo stage only).
box('Neutral roadway color field',-58,58,-22,-10,-.265,-.14,asphalt)
# thin edging and a simple series of nonfunctional paving seams
for i in range(-27,28):
 x=2*i
 box('Pavement shallow seam '+str(i),x-.011,x+.011,-9.98,-4.51,-.001,.004,line)
for y in (-8.7,-7.35,-6.0):
 box('Pavement transverse seam '+str(y),-55.99,55.99,y-.009,y+.009,-.001,.004,line)
box('Subtle decorative curb shade',-56,56,-10.08,-10,-.14,.0,line)
for i in range(-8,9):box('Decorative roadway mark '+str(i),i*6-.9,i*6+.9,-16.0,-15.88,-.141,-.132,white)
# Fixed actual scene lights, original geometry palette preserved; dusk later changes only common light + additive shader preview.
w=bpy.data.worlds.new('PA74 preview world');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background')
def sunlight(name,energy,col,rot,angle):
 l=bpy.data.lights.new(name,'SUN');l.energy=energy;l.color=col;l.angle=math.radians(angle);o=bpy.data.objects.new(name,l);s.collection.objects.link(o);o.rotation_euler=tuple(math.radians(x)for x in rot);return o
sun=sunlight('Common sunlight',2.65,(1,.88,.72),(32,-32,-25),12)
fill=sunlight('Common large sky-direction fill',.32,(.65,.79,1),(41,18,140),50)
def cam(name,position,target,scale):
 c=bpy.data.cameras.new(name);c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new(name,c);s.collection.objects.link(o);o.location=position;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
wide=cam('Shared front oblique hero',(35,-152,62),(0,4.5,20),122)
detail=cam('Low shared grade inspection',(13,-103,10),(0,-4.5,2.0),112)
s.camera=wide
s.render.engine='CYCLES';s.cycles.samples=20;s.cycles.use_denoising=False;s.cycles.seed=74
s.render.resolution_x=1240;s.render.resolution_y=730;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.film_transparent=False
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0
def set_day():
 bg.inputs['Color'].default_value=(.62,.71,.85,1);bg.inputs['Strength'].default_value=.48
 sun.data.energy=2.65;sun.data.color=(1,.88,.72);fill.data.energy=.32;fill.data.color=(.65,.79,1)
roots={}
for r in spec:
 k=r['key'];e=bpy.data.objects.new('Source placement | '+k,None);s.collection.objects.link(e);e.location=placements[k]['translation'];e.empty_display_type='PLAIN_AXES';e.empty_display_size=3
 e['source_archive']=r['archive'];e['source_member']=r['member'];e['source_sha256']=r['glb_sha256'];e['note']='Original exterior model reference; only local presentation translation.'
 roots[k]=e
set_day()
# Save light template before asset geometry import. Dependencies are explicit, not missing invisible asset claims.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'PA74-street-stage-template.blend'),compress=True)
def bounds(obs):
 xyz=[o.matrix_world@v.co for o in obs if o.type=='MESH'for v in o.data.vertices]
 return [[min(v[i]for v in xyz)for i in range(3)],[max(v[i]for v in xyz)for i in range(3)]]
def trinum(obs):
 total=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();total+=len(o.data.loop_triangles)
 return total
summary=[];groups={}
for r in spec:
 k=r['key'];oldset=set(s.objects)
 bpy.ops.import_scene.gltf(filepath=str(work/r['member']));obs=list(set(s.objects)-oldset);bpy.context.view_layer.update()
 oldbounds=bounds(obs);oldtri=trinum(obs);offset=Vector(placements[k]['translation'])
 for o in obs:
  if o.parent is None:
   mx=o.matrix_world.copy();o.parent=roots[k];o.matrix_world=Matrix.Translation(offset)@mx
 for o in obs:
  if o.type=='MESH':o.pass_index=placements[k]['pass_index']
 bpy.context.view_layer.update()
 newbounds=bounds(obs);assert oldtri==trinum(obs)
 residual=max(abs(b-a-offset[i])for A,B in zip(oldbounds,newbounds)for i,(a,b)in enumerate(zip(A,B)))
 assert residual<.00001
 mats={m for o in obs if o.type=='MESH'for m in o.data.materials if m}
 em=[]
 for m in sorted(mats,key=lambda x:x.name):
  if not m.use_nodes:continue
  for n in m.node_tree.nodes:
   if n.type=='BSDF_PRINCIPLED':
    co=n.inputs.get('Emission Color');st=n.inputs.get('Emission Strength')
    if co and st and not co.is_linked and not st.is_linked and max(co.default_value[:3])>0 and st.default_value>0:
     em.append({'name':m.name,'node':n.name,'original_rgb':list(co.default_value[:3]),'original_strength':st.default_value})
 groups[k]={'obs':obs,'materials':mats,'em':em}
 summary.append({'key':k,'translation':list(offset),'old_bounds':oldbounds,'placed_bounds':newbounds,'translation_residual':residual,'triangles':oldtri,'mesh_objects':sum(o.type=='MESH'for o in obs),'emissive_materials':em,'front_edge_y':newbounds[0][1],'presentation_grade_z':0,'base_contact_abs_residual':abs(newbounds[0][2]-placements[k]['bottom'])})
(out/'placement-and-geometry.json').write_text(json.dumps(summary,indent=2))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(work/'PA74-assembled-local.blend'),compress=True)
# The assembled local file is only for real render and re-open audit; do not package it.
if args.no_render:
 print('Local assembled scene saved; sources untouched.');sys.exit()
def render(path):
 s.render.filepath=str(out/path);bpy.ops.render.render(write_still=True)
s.camera=wide;set_day();render('01-day-composition.png')
s.camera=detail;s.render.resolution_x=1240;s.render.resolution_y=380;s.cycles.samples=16;render('02-ground-grade.png')
s.camera=wide;s.render.resolution_x=1240;s.render.resolution_y=730;s.cycles.samples=20
# Same multiplicative preview factor applied to each existing nonzero emission; no per-building balancing.
for k,g in groups.items():
 for x in g['em']:
  m=bpy.data.materials[x['name']];n=m.node_tree.nodes[x['node']];n.inputs['Emission Strength'].default_value=x['original_strength']*12
bg.inputs['Color'].default_value=(.36,.51,.83,1);bg.inputs['Strength'].default_value=.20
sun.data.energy=.27;sun.data.color=(.75,.85,1);fill.data.energy=.16;fill.data.color=(.72,.81,1)
# Use actual render diagnostic layers: ID masks and emission pass, same still image.
layer=s.view_layers[0];layer.use_pass_object_index=True;layer.use_pass_emit=True;s.use_nodes=True
nt=s.node_tree;nt.nodes.clear();rl=nt.nodes.new('CompositorNodeRLayers');comp=nt.nodes.new('CompositorNodeComposite');nt.links.new(rl.outputs['Image'],comp.inputs['Image'])
for k,r in placements.items():
 mask=nt.nodes.new('CompositorNodeIDMask');mask.index=r['pass_index'];mask.use_antialiasing=True;nt.links.new(rl.outputs['IndexOB'],mask.inputs['ID value'])
 f=nt.nodes.new('CompositorNodeOutputFile');f.base_path=str(out);f.file_slots[0].path='mask-'+k+'-';f.format.file_format='PNG';f.format.color_mode='BW';f.format.color_depth='8';nt.links.new(mask.outputs['Alpha'],f.inputs[0])
emf=nt.nodes.new('CompositorNodeOutputFile');emf.base_path=str(out);emf.file_slots[0].path='emission-pass-';emf.format.file_format='PNG';emf.format.color_mode='RGB';emf.format.color_depth='8';nt.links.new(rl.outputs['Emit'],emf.inputs[0])
render('03-dusk-common-emission.png')
