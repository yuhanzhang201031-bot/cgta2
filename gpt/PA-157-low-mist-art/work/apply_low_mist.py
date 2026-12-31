import bpy,hashlib,json,numpy as np
from pathlib import Path
from array import array
import sys
o=Path(__file__).resolve().parent.parent;root=o.parent
extra=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
orig=Path(extra[0]) if extra and not extra[0].startswith('--') else root/'PA-151-openwater-isle/Farwater-Island.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(orig)=='f1befe45dc2d482954e1aa718dd5a902407a15bfb90dd545fd7bd87688813935'
overlay=o/'authored-low-mist-wash.png';ol=json.loads((o/'overlay-proof.json').read_text());assert sha(overlay)==ol['sha256']
bpy.ops.wm.open_mainfile(filepath=str(orig));s=bpy.context.scene
assert s.camera.name=='Wide openwater composition camera'
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1260,760,100)
def geometry_snapshot():
 result={}
 for ob in s.objects:
  if ob.type!='MESH':continue
  m=ob.data;m.calc_loop_triangles();h=hashlib.sha256()
  v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);h.update(v.tobytes())
  loop=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loop);h.update(loop.tobytes())
  for uv in m.uv_layers:
   a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);h.update(a.tobytes())
  colors={}
  for c in m.color_attributes:
   a=array('f',[0])*4*len(c.data);c.data.foreach_get('color',a);colors[c.name]=hashlib.sha256(a.tobytes()).hexdigest()
  result[ob.name]={'geometry_and_UV_SHA':h.hexdigest(),'colors':colors,'matrix':[[float(x) for x in rr] for rr in ob.matrix_world],'triangles':len(m.loop_triangles)}
 return result
def norm(x):
 if isinstance(x,(float,int,str,bool)):return x
 try:return [norm(a) for a in x]
 except TypeError:return str(x)
def materials_topology_snapshot():
 r={}
 for m in bpy.data.materials:
  if m.node_tree is None:continue
  ns=m.node_tree.nodes
  r[m.name]={'nodes':sorted((n.name,n.type) for n in ns),'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name) for l in m.node_tree.links)}
 return r
before=geometry_snapshot();graphs=materials_topology_snapshot();imgs={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
assert len(before)==12 and len(imgs)==13
cm=[[float(x) for x in rr] for rr in s.camera.matrix_world];lens=s.camera.data.lens
# Exact previously licensed overcast photographic source; no fog photo or storm weather claim.
s.world=bpy.data.worlds['02-Overcast']
sky_hdr=next(n.image for n in s.world.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
assert hashlib.sha256(sky_hdr.packed_file.data).hexdigest()=='312b1b04b7f10057a4f1418abc59d1166c8933cc93fc72051502edaf8d6b2fcd'
edits=[]
def assign(node,inp,value,owner):
 old=norm(inp.default_value);inp.default_value=value;edits.append({'owner':owner,'node':node.name,'input':inp.name,'old':old,'new':norm(inp.default_value)})
for m in bpy.data.materials:
 if m.node_tree is None:continue
 ns=m.node_tree.nodes
 if 'PA151 light art selector' in ns:
  sel=ns['PA151 light art selector'];assign(sel,sel.outputs[0],1.,m.name)
  mm=next(n for n in ns if n.type=='MATH' and n.operation=='MULTIPLY_ADD')
  # Static palette art groups only. Increase existing camera-only wash on distant shapes, not modeling air or real visibility.
  over_value=.40 if 'outer' in m.name else .27
  assign(mm,mm.inputs[1],over_value-mm.inputs[2].default_value,m.name)
 if 'PA79 sky artwork selection' in ns:
  sel=ns['PA79 sky artwork selection'];assign(sel,sel.outputs[0],1.,m.name)
  n=ns['PA79 Horizon wash amount'];assign(n,n.inputs['From Min'],125.,m.name);assign(n,n.inputs['From Max'],830.,m.name);assign(n,n.inputs['To Max'],.96,m.name)
# Add one authored static screen-space translucent image wash on the fixed composition.
assert not s.use_nodes
s.use_nodes=True;nt=s.node_tree
rl=next(n for n in nt.nodes if n.type=='R_LAYERS');comp=next(n for n in nt.nodes if n.type=='COMPOSITE')
im=bpy.data.images.load(str(overlay),check_existing=False);im.name='PA157 | original static art wash (RGBA)';im.alpha_mode='STRAIGHT';im.colorspace_settings.name='sRGB';im.pack();im.filepath='//authored-low-mist-wash.png'
nd=nt.nodes.new('CompositorNodeImage');nd.name='Original art haze overlay';nd.label='Fixed-camera art only; disable for original look';nd.image=im
alpha=nt.nodes.new('CompositorNodeAlphaOver');alpha.name='PA157 artistic haze overlay';alpha.inputs[0].default_value=1.
nt.links.new(rl.outputs['Image'],alpha.inputs[1]);nt.links.new(nd.outputs['Image'],alpha.inputs[2]);nt.links.new(alpha.outputs['Image'],comp.inputs['Image'])
rl.location=(-330,50);nd.location=(-330,-210);alpha.location=(-70,30);comp.location=(180,30)
assert geometry_snapshot()==before and materials_topology_snapshot()==graphs
afterimgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
assert all(afterimgs[k]==v for k,v in imgs.items()) and afterimgs[im.name]==ol['sha256']
assert len(afterimgs)==14
s['PA157_art_scope']='Static fictional low-mist composition, camera wash + original artistic RGBA layer only; no geography, actual weather model, sea simulation, navigation, military or game.'
s['PA157_revert']='Original PA151 preserved. Use original Blend for day/overcast; disable compositor in this candidate to remove the authored image wash.'
s.render.filepath='//low-mist-actual.jpg'
bpy.context.preferences.filepaths.save_version=0
dst=o/'Farwater-Low-Mist.blend';assert dst.resolve()!=orig.resolve();bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
proof={'original_source_sha256':sha(orig),'candidate_blend_sha256':sha(dst),'geometry_transforms_UV_colors_all_exact':True,'geometry':before,'material_nodes_and_links_all_exact':True,'only_existing_material_camera_art_value_changes':edits,'old_13_packed_images_same':imgs,'new_original_overlay_sha256':ol['sha256'],'candidate_packed_images':afterimgs,'camera_matrix':cm,'camera_lens':lens,'world':s.world.name,'source_original_unmodified':sha(orig)=='f1befe45dc2d482954e1aa718dd5a902407a15bfb90dd545fd7bd87688813935','scope':s['PA157_art_scope']}
(o/'patch-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2));print('CANDIDATE',dst.stat().st_size,proof['candidate_blend_sha256'],flush=True)
if '--preview' in extra:
 s.cycles.samples=24;s.cycles.adaptive_threshold=.10;s.render.filepath=str(o/'work/preview-mist.jpg');bpy.ops.render.render(write_still=True)
if '--render' in extra:
 s.render.filepath=str(o/'low-mist-actual.jpg');bpy.ops.render.render(write_still=True)
