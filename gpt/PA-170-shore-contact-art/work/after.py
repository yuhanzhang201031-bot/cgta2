import bpy,hashlib,json,sys
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
src=Path(args[0]) if args else root/'PA-79-sea-polish/Northglass-Cape-sea-polish.blend';expected='9a92c00c967489cad360f2d9747537ba1b2abfd1984bc6a5f6982b25646d1fa6';assert sha(src)==expected
p=json.loads((o/'diagnosis-proof.json').read_text());mask=json.loads((o/'mask-proof.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;assert not s.use_nodes
s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.cycles.samples=56;s.cycles.seed=168;s.cycles.adaptive_threshold=.037;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8'
v=bpy.context.view_layer;v.use_pass_object_index=True;v.use_pass_diffuse_color=True;v.use_pass_diffuse_direct=True;v.use_pass_diffuse_indirect=True;v.use_pass_glossy_direct=True;v.use_pass_glossy_indirect=True
for ob in s.objects:
 if ob.type!='MESH':continue
 ob.pass_index=2 if ob.name.startswith('Sea |') else (1 if ob.name.startswith(('Northglass |','West Reed |')) else 3)
assert {'name':s.camera.name,'matrix':[[float(x) for x in row] for row in s.camera.matrix_world],'lens':s.camera.data.lens}==p['camera'] and s.world.name==p['world']
s.use_nodes=True;t=s.node_tree;n=t.nodes;l=t.links;n.clear();a=n.new('CompositorNodeRLayers');prior=a.outputs['Image']
for name,col in [('rock-shadow-softening',(.013,.012,.010,1)),('water-shadow-softening',(.005,.008,.009,1))]:
 f=o/(name+'.png');assert sha(f)==mask['masks'][name]['sha']
 im=bpy.data.images.load(str(f));im.colorspace_settings.name='Non-Color';node=n.new('CompositorNodeImage');node.image=im
 mix=n.new('CompositorNodeMixRGB');mix.blend_type='ADD';l.new(node.outputs['Image'],mix.inputs[0]);l.new(prior,mix.inputs[1]);mix.inputs[2].default_value=col;prior=mix.outputs[0]
comp=n.new('CompositorNodeComposite');l.new(prior,comp.inputs['Image']);s.render.filepath=str(o/'after-actual.png')
bpy.ops.render.render(write_still=True)
assert sha(src)==expected
(o/'after-proof.json').write_text(json.dumps({'scope':'Fixed-camera artistic composited color lift only; original scene physically unchanged; not a runtime material, geography, real water or military function.','source_sha':sha(src),'source_unchanged':True,'original_geometry_materials_world_unchanged':True,'added_only_art_composition':True,'same_camera_world_and_sample_setup':True,'source_original_compositing_disabled':True,'candidate_saved_blend':False,'actual_render_sha':sha(o/'after-actual.png')},indent=2))
