import bpy,hashlib,struct,json,math,os
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;R=P.parent;OLD=R/'PA-1231-cobble-transition';A=R/'PA-1231-marigold-courtyard';B=R/'PA-1231-small-cobble'
D=json.loads((P/'derivation.json').read_text());source=OLD/'PA124-StoneEdge-linked.blend';rec=json.loads((OLD/'assembly.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
inputs={str(source.relative_to(R)):sha(source),str((OLD/'PA-124-StoneEdge-Transition.zip').relative_to(R)):sha(OLD/'PA-124-StoneEdge-Transition.zip'),**rec['original_source_hashes']}
inputs.update({k:v['sha256'] for k,v in D['source_bytes_and_hashes'].items()})
assert all(sha(R/k)==v for k,v in inputs.items())
bpy.ops.wm.open_mainfile(filepath=str(source));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
slabs=next(c for c in bpy.data.collections if c.name.startswith('PA124 selected existing flagstone cells'))
def meshfp(o):
 m=o.data;z=hashlib.sha256()
 for v in m.vertices:z.update(struct.pack('<fff',*v.co))
 for p in m.polygons:
  z.update(struct.pack('<I',len(p.vertices)));z.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for uv in m.uv_layers:
  z.update(uv.name.encode())
  for q in uv.data:z.update(struct.pack('<ff',*q.uv))
 for row in o.matrix_world:z.update(struct.pack('<ffff',*row))
 return z.hexdigest()
scene_geo={o.name:meshfp(o) for o in s.objects if o.type=='MESH'}
def material_digest(m):
 nt=m.node_tree;z=hashlib.sha256()
 for n in nt.nodes:
  z.update((n.name+' / '+n.bl_idname).encode())
  for i in n.inputs:
   v=getattr(i,'default_value',None)
   try:v=list(v) if not isinstance(v,(str,float,int,bool)) else v
   except TypeError:v=str(v)
   z.update(json.dumps([i.name,v],default=str,sort_keys=True).encode())
  if n.type=='TEX_IMAGE' and n.image:z.update(n.image.name.encode())
 for l in nt.links:z.update((l.from_node.name+l.from_socket.name+l.to_node.name+l.to_socket.name).encode())
 return z.hexdigest()
initial_mats={m.name:material_digest(m) for m in bpy.data.materials if m.use_nodes and m.node_tree}
def mathn(nt,op,vals):
 n=nt.nodes.new('ShaderNodeMath');n.operation=op
 for j,v in enumerate(vals):
  if isinstance(v,(int,float)):n.inputs[j].default_value=v
  else:nt.links.new(v,n.inputs[j])
 return n.outputs[0]
def vecn(nt,op,vs):
 n=nt.nodes.new('ShaderNodeVectorMath');n.operation=op
 for j,v in enumerate(vs):
  if isinstance(v,(list,tuple)):n.inputs[j].default_value=v
  else:nt.links.new(v,n.inputs[j])
 return n.outputs['Vector']
def replace_link(nt,src,dst):
 for q in list(dst.links):nt.links.remove(q)
 nt.links.new(src,dst)
def stone_variant(material,i):
 new=material.copy();new.name='PA130 Mineral-grain slab '+str(i+1);new.use_fake_user=True;new['source_original_material_id']=material.name;new['source_license']='PA42 / Seaside Rock / Dimitrios Savva / Poly Haven CC0 / fixed source commit 76baa16421e3102fbd8a4c0009d9a569205a81f9'
 nt=new.node_tree;pb=nt.nodes.get('Principled BSDF');geom=nt.nodes.new('ShaderNodeTexCoord');sv=nt.nodes.new('ShaderNodeVectorMath');sv.name='PA130 fine-scale UV only';sv.operation='SCALE';sv.inputs['Scale'].default_value=2.6;nt.links.new(geom.outputs['UV'],sv.inputs[0])
 def texture(file):
  n=nt.nodes.new('ShaderNodeTexImage');n.extension='REPEAT';n.image=bpy.data.images.load(str(P/'derived'/file),check_existing=True);n.image.colorspace_settings.name='Non-Color';n.image.pack();nt.links.new(sv.outputs['Vector'],n.inputs['Vector']);return n
 fac=texture('scan-mineral-grain-factor.png');norm=texture('scan-mineral-micro-normal.png')
 factor=mathn(nt,'MULTIPLY_ADD',[fac.outputs['Color'],.50,.73])
 base=pb.inputs['Base Color'].links[0].from_socket;t=nt.nodes.new('ShaderNodeMixRGB');t.blend_type='MULTIPLY';t.inputs[0].default_value=1;nt.links.new(base,t.inputs[1]);nt.links.new(factor,t.inputs[2]);replace_link(nt,t.outputs['Color'],pb.inputs['Base Color'])
 # Slightly rougher dark mineral pits; use same scanned fine-grain luminance, artistic variance only.
 r0=pb.inputs['Roughness'].links[0].from_socket;rdelta=mathn(nt,'MULTIPLY_ADD',[fac.outputs['Color'],-.18,.097]);r=mathn(nt,'ADD',[r0,rdelta]);r=mathn(nt,'MAXIMUM',[r,.51]);r=mathn(nt,'MINIMUM',[r,.85]);replace_link(nt,r,pb.inputs['Roughness'])
 # Low-slope normal blend: original tangent normal remains, new attenuated fine scan perturbation added relative to surface normal.
 n0=pb.inputs['Normal'].links[0].from_socket;nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.82;nt.links.new(norm.outputs['Color'],nm.inputs['Color'])
 gg=nt.nodes.new('ShaderNodeNewGeometry');q=vecn(nt,'ADD',[n0,nm.outputs['Normal']]);q=vecn(nt,'SUBTRACT',[q,gg.outputs['Normal']]);q=vecn(nt,'NORMALIZE',[q]);replace_link(nt,q,pb.inputs['Normal'])
 return new
# Scope: four existing selected slab objects only. Geometry, base, tile-band and all prior material datablocks unchanged.
bindings=[]
for i,o in enumerate(slabs.objects):
 old=o.data.materials[0];new=stone_variant(old,i);bindings.append((o,old,new))
def display(use):
 for o,old,new in bindings:
  slot=o.material_slots[0];slot.link='OBJECT' if use else 'DATA'
  if use:slot.material=new
  else:assert o.data.materials[0]==old and slot.material==old
 assert all(o.data.materials[0]==old for o,old,new in bindings)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
cam=s.camera;cam.data.type='PERSP';cam.data.lens=49;cam.location=(-.43,-1.43,.91);aim(cam,(.04,.29,0));s.render.resolution_x=1180;s.render.resolution_y=800;s.render.resolution_percentage=100;s.cycles.samples=40;s.cycles.seed=130;s.render.threads_mode='FIXED';s.render.threads=4;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
# Near exact same camera/lighting, no stage adjustment.
for name,use in [('01-Original-detail.jpg',False),('02-Variant-detail.jpg',True)]:
 display(use);s.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
# Secondary medium-context comparison, matched angles under same inherited PA124 lights.
cam.data.lens=47;cam.location=(-.65,-2.8,1.76);aim(cam,(.07,-.14,0));s.render.resolution_x=1180;s.render.resolution_y=780;s.cycles.samples=30
for n,use in [('03-Original-context.jpg',False),('04-Variant-context.jpg',True)]:
 display(use);s.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
display(False);assert {o.name:meshfp(o) for o in s.objects if o.type=='MESH'}==scene_geo
assert all(material_digest(bpy.data.materials[k])==v for k,v in initial_mats.items()) 
r={'original_inputs':inputs,'original_source_mesh_geometry_uv_transform_hashes':scene_geo,'geometry_unchanged_across_both_visual_states':True,'all_original_material_definition_signatures_unchanged':len(initial_mats),'bindings':[{'object':o.name,'original_data_material':old.name,'variant_material':new.name} for o,old,new in bindings],'detail_camera':{'position':[-.43,-1.43,.91],'look_at':[.04,.29,0],'lens_mm':49,'resolution':[1180,800],'samples':40},'context_camera':{'position':[-.65,-2.8,1.76],'look_at':[.07,-.14,0],'lens_mm':47,'resolution':[1180,780],'samples':30},'material_variants_only':True,'original_source_file_hashes_still_equal':all(sha(R/k)==v for k,v in inputs.items())}
# Save *only* the four alternative material datablocks (and their two packed small derivative maps) in a source scene.
# No duplicate slab meshes, pebble meshes, base geometry, original image payloads or original scene content.
keep={new for o,old,new in bindings};keepnames={m.name for m in keep}
for m in bpy.data.materials:
 if m not in keep and m.library is None:m.use_fake_user=False
for i in bpy.data.images:
 if i.library is None:i.use_fake_user=False
newscene=bpy.data.scenes.new('PA130 material library - no model geometry');bpy.context.window.scene=newscene
for sc in list(bpy.data.scenes):
 if sc!=newscene:bpy.data.scenes.remove(sc)
for obj in list(bpy.data.objects):
 if obj.library is None:bpy.data.objects.remove(obj,do_unlink=True)
for c in list(bpy.data.collections):
 if c.library is None:bpy.data.collections.remove(c,do_unlink=True)
bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
assert len(newscene.objects)==0 and all(bpy.data.materials[n].use_fake_user for n in keepnames)
# Only original PA106 linked image dependencies remain. Set direct linked path relative to new material-only file.
for lib in bpy.data.libraries:
 p=Path(bpy.path.abspath(lib.filepath)).resolve()
 if p==A/'Marigold-Courtyard-linked.blend':lib.filepath=str(p)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA130-Mineral-Grain-material-only.blend'),compress=True)
for lib in bpy.data.libraries:
 p=Path(bpy.path.abspath(lib.filepath)).resolve();lib.filepath='//'+os.path.relpath(p,P).replace(os.sep,'/')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA130-Mineral-Grain-material-only.blend'),compress=True)
r['material_only_image_resources']={i.name:{'linked_library':i.library.name if i.library else None,'packed':bool(i.packed_file),'packed_sha':hashlib.sha256(i.packed_file.data).hexdigest() if i.packed_file else None} for i in bpy.data.images if i.users}
(P/'report.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n');print('GEOMETRY EXACT',len(scene_geo),'old materials exact',r['all_original_material_definition_signatures_unchanged'],'variants',r['bindings'])
