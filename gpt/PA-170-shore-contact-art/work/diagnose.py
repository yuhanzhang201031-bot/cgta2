import bpy,hashlib,sys,json
from pathlib import Path
from array import array
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
src=Path(args[0]) if args else root/'PA-79-sea-polish/Northglass-Cape-sea-polish.blend';expected='9a92c00c967489cad360f2d9747537ba1b2abfd1984bc6a5f6982b25646d1fa6';assert sha(src)==expected
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
assert not s.use_nodes
s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.cycles.samples=56;s.cycles.seed=168;s.cycles.adaptive_threshold=.037
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8'
v=bpy.context.view_layer;v.use_pass_object_index=True;v.use_pass_diffuse_color=True;v.use_pass_diffuse_direct=True;v.use_pass_diffuse_indirect=True;v.use_pass_glossy_direct=True;v.use_pass_glossy_indirect=True
for ob in s.objects:
 if ob.type!='MESH':continue
 ob.pass_index=2 if ob.name.startswith('Sea |') else (1 if ob.name.startswith(('Northglass |','West Reed |')) else 3)
s.use_nodes=True;t=s.node_tree;n=t.nodes;l=t.links;n.clear();a=n.new('CompositorNodeRLayers');comp=n.new('CompositorNodeComposite');l.new(a.outputs['Image'],comp.inputs['Image'])
def file_out(name,socket):
 q=n.new('CompositorNodeOutputFile');q.base_path=str(o/'work');q.format.file_format='PNG';q.format.color_mode='RGB';q.format.color_depth='8';q.file_slots[0].path=name+'-';l.new(socket,q.inputs[0])
for idx,name in [(1,'rock-mask'),(2,'water-mask'),(3,'land-mask')]:
 m=n.new('CompositorNodeIDMask');m.index=idx;m.use_antialiasing=True;l.new(a.outputs['IndexOB'],m.inputs[0]);file_out(name,m.outputs[0])
for name,out in [('albedo','DiffCol'),('diffuse-direct','DiffDir'),('diffuse-indirect','DiffInd'),('glossy-direct','GlossDir'),('glossy-indirect','GlossInd')]:
 file_out(name,a.outputs[out])
s.render.filepath=str(o/'before-actual.png')
bpy.ops.render.render(write_still=True)
assert sha(src)==expected
r={'scope':'Only rendered object-ID and lighting decomposition of existing ordinary static artwork, not measurement of actual terrain or water, no real situation or game.','source_original_sha':expected,'source_original_unchanged':True,'source_compositor_originally_disabled':True,'source_geometry_and_material_values_unchanged':True,'only_diagnostic_output_masks_added_in_memory':True,'camera':{'name':s.camera.name,'matrix':[[float(x) for x in row] for row in s.camera.matrix_world],'lens':s.camera.data.lens},'render_resolution':[1120,720],'max_samples':56,'seed':168,'world':s.world.name,'true_before_render_sha':sha(o/'before-actual.png'),'diagnostic_passes_sha':{p.name:sha(p) for p in (o/'work').glob('*-0001.png')}}
(o/'diagnosis-proof.json').write_text(json.dumps(r,indent=2))
