import bpy,hashlib,json
from pathlib import Path
from array import array
import sys
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
extra=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode='day' if '--day' in extra else 'mist'
explicit=next((x for x in extra if not x.startswith('--')),None)
if mode=='day':
 orig=Path(explicit) if explicit else root/'PA-151-openwater-isle/Farwater-Island.blend';expected='f1befe45dc2d482954e1aa718dd5a902407a15bfb90dd545fd7bd87688813935'
else:
 orig=Path(explicit) if explicit else root/'PA-157-low-mist-art/Farwater-Low-Mist.blend';expected='f485a9151b632edb1ea15b0118a34729eabd05ddb7eaa7a392ab7932d56ad4f1'
assert sha(orig)==expected
art=json.loads((o/'texture-proof.json').read_text())
normPath=o/'Forewater-crossed-art-normal.png';roughPath=o/'Forewater-varied-art-roughness.png'
assert sha(normPath)==art['new_normal_sha256'] and sha(roughPath)==art['new_rough_sha256']
bpy.ops.wm.open_mainfile(filepath=str(orig));s=bpy.context.scene
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1260,760,100) and s.cycles.samples==84 and s.cycles.seed==151
assert s.world.name==('PA151 | summer photographic sky (day)' if mode=='day' else '02-Overcast')
assert bool(s.use_nodes)==(mode=='mist')
def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def geometry_snapshot():
 r={}
 for ob in s.objects:
  if ob.type!='MESH':continue
  m=ob.data;m.calc_loop_triangles();h=hashlib.sha256()
  v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);h.update(v.tobytes())
  ll=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',ll);h.update(ll.tobytes())
  for uv in m.uv_layers:
   a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);h.update(a.tobytes())
  col={}
  for c in m.color_attributes:
   a=array('f',[0])*4*len(c.data);c.data.foreach_get('color',a);col[c.name]=sha_bytes(a.tobytes())
  r[ob.name]={'geometry_UV_SHA':h.hexdigest(),'color_attribute_SHA':col,'matrix':[[float(x) for x in rr]for rr in ob.matrix_world],'triangles':len(m.loop_triangles)}
 return r
def norm(x):
 if isinstance(x,(int,str,float,bool)):return x
 try:return [norm(v) for v in x]
 except TypeError:return str(x)
def graph(nt):
 if nt is None:return None
 rr={}
 for n in nt.nodes:
  d={'type':n.type,'inputs':[(i.name,norm(i.default_value)) for i in n.inputs if hasattr(i,'default_value')],'outputs':[(i.name,norm(i.default_value)) for i in n.outputs if hasattr(i,'default_value')]}
  for pr in ('operation','blend_type','data_type','interpolation','extension','projection','space','vector_type','layer_name','clamp','use_clamp'):
   if hasattr(n,pr):d[pr]=norm(getattr(n,pr))
  if hasattr(n,'image') and n.image:d['image']={'name':n.image.name,'packedSHA':sha_bytes(n.image.packed_file.data) if n.image.packed_file else None}
  rr[n.name]=d
 return {'nodes':rr,'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name) for l in nt.links)}
beforeGeo=geometry_snapshot()
beforeMat={m.name:graph(m.node_tree) for m in bpy.data.materials if m.node_tree}
world={w.name:graph(w.node_tree) for w in bpy.data.worlds if w.node_tree}
compositor=graph(s.node_tree) if s.use_nodes else None
camera=[[float(x) for x in rr] for rr in s.camera.matrix_world];lens=s.camera.data.lens
oldimages={i.name:sha_bytes(i.packed_file.data) for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
# Keep PA151/157 original sea material nodes and packed images. Add only a near-UV-gated visual normal and roughness branch.
# The first attempt merely changed the one-off texture: the broad fixed-camera image sampled too small a UV region,
# leaving elongated marks. This branch is an explicit static art reflection direction layer; no actual motion/physics.
sea=next(ob for ob in s.objects if ob.name.startswith('Open water |'));mat=sea.data.materials[0];nt=mat.node_tree;ns=nt.nodes;lk=nt.links
oldnodes=list(ns);bs=ns['Principled BSDF'];oldnormal=bs.inputs['Normal'].links[0].from_socket;oldrough=bs.inputs['Roughness'].links[0].from_socket
def add(ty,name):
 n=ns.new(ty);n.name=name;n.label=name;return n
uv=add('ShaderNodeTexCoord','PA160 near-art UV input')
sep=add('ShaderNodeSeparateXYZ','PA160 near-art UV selector');lk.new(uv.outputs['UV'],sep.inputs[0])
gate=add('ShaderNodeMapRange','PA160 feather only near visual reflection')
gate.clamp=True;gate.interpolation_type='SMOOTHERSTEP';gate.inputs['From Min'].default_value=.158;gate.inputs['From Max'].default_value=.285;gate.inputs['To Min'].default_value=.94;gate.inputs['To Max'].default_value=0.
lk.new(sep.outputs['Y'],gate.inputs['Value'])
fac=gate.outputs['Result'];inv=add('ShaderNodeMath','PA160 original reflection complement');inv.operation='SUBTRACT';inv.inputs[0].default_value=1.;lk.new(fac,inv.inputs[1])
# Zoom a small existing nonperiodic image region locally, not repeating a tile. Fixed studio art camera samples only a few source columns.
scale=add('ShaderNodeVectorMath','PA160 cross-reflection art texture spread');scale.operation='MULTIPLY';scale.inputs[1].default_value=(4.9,3.8,1.);lk.new(uv.outputs['UV'],scale.inputs[0])
offset=add('ShaderNodeVectorMath','PA160 origin of one-off art crop');offset.operation='ADD';offset.inputs[1].default_value=(.5-.5*4.9,.13-.13*3.8,0.);lk.new(scale.outputs[0],offset.inputs[0])
newtex=[];changes=[]
for source_name,new_path,old_sha,new_sha in [('Sea-polished-normal.jpg',normPath,art['source_normal_sha256'],art['new_normal_sha256']),('Sea-polished-rough.jpg',roughPath,art['source_rough_sha256'],art['new_rough_sha256'])]:
 oldn=next(n for n in ns if n.type=='TEX_IMAGE' and n.image and n.image.name==source_name)
 prior=oldn.image;assert prior.packed_file and sha_bytes(prior.packed_file.data)==old_sha
 im=bpy.data.images.load(str(new_path),check_existing=False);im.colorspace_settings.name=prior.colorspace_settings.name;im.pack();im.filepath='//'+new_path.name
 assert sha_bytes(im.packed_file.data)==new_sha
 n=add('ShaderNodeTexImage','PA160 '+new_path.stem);n.image=im;n.extension='EXTEND';lk.new(offset.outputs[0],n.inputs['Vector']);newtex.append(n)
 changes.append({'material':mat.name,'old_image_preserved':source_name,'old_packedSHA':old_sha,'new_image':im.name,'new_packedSHA':new_sha,'extension':n.extension})
# A static object-oriented normal color layer stops the inherited long macro-surface direction being the sole reflection look.
# It changes only appearance, not vertex positions, shape, waves, time or the actual water surface.
nm=add('ShaderNodeNormalMap','PA160 near static artist normal color');nm.space='OBJECT';nm.inputs['Strength'].default_value=1.;lk.new(newtex[0].outputs['Color'],nm.inputs['Color'])
n1=add('ShaderNodeVectorMath','PA160 keep original far shading');n1.operation='SCALE';lk.new(oldnormal,n1.inputs[0]);lk.new(inv.outputs[0],n1.inputs['Scale'])
n2=add('ShaderNodeVectorMath','PA160 near nonparallel art shading');n2.operation='SCALE';lk.new(nm.outputs['Normal'],n2.inputs[0]);lk.new(fac,n2.inputs['Scale'])
sumN=add('ShaderNodeVectorMath','PA160 blend static normal artwork');sumN.operation='ADD';lk.new(n1.outputs[0],sumN.inputs[0]);lk.new(n2.outputs[0],sumN.inputs[1])
normN=add('ShaderNodeVectorMath','PA160 normalize artistic shading');normN.operation='NORMALIZE';lk.new(sumN.outputs[0],normN.inputs[0]);lk.new(normN.outputs[0],bs.inputs['Normal'])
sub=add('ShaderNodeMath','PA160 near rough artistic difference');sub.operation='SUBTRACT';lk.new(newtex[1].outputs['Color'],sub.inputs[0]);lk.new(oldrough,sub.inputs[1])
mul=add('ShaderNodeMath','PA160 near roughness mask');mul.operation='MULTIPLY';lk.new(sub.outputs[0],mul.inputs[0]);lk.new(fac,mul.inputs[1])
plus=add('ShaderNodeMath','PA160 retain old far roughness');plus.operation='ADD';lk.new(oldrough,plus.inputs[0]);lk.new(mul.outputs[0],plus.inputs[1]);lk.new(plus.outputs[0],bs.inputs['Roughness'])
newMat={m.name:graph(m.node_tree) for m in bpy.data.materials if m.node_tree}
# Every existing node/default remains present; only add one gated sea-reflection art branch.
assert all(beforeMat[k]==newMat[k] for k in beforeMat if k!=mat.name)
bm=beforeMat[mat.name];am=newMat[mat.name]
assert all(am['nodes'][name]==d for name,d in bm['nodes'].items())
removed=[x for x in bm['links'] if x not in am['links']]
assert len(removed)==2 and all(x[2]=='Principled BSDF' and x[3] in ('Normal','Roughness') for x in removed)
assert all(x in am['links'] for x in bm['links'] if x not in removed)
new_branch={'added_nodes':[k for k in am['nodes'] if k not in bm['nodes']], 'replaced_only_two_principled_links':removed,'near_mask':{'UV_v_min':.158,'UV_v_max':.285,'max_art_mix':.94},'far_mix_zero':True,'all_original_node_defaults_and_images_preserved':True,'art_oneoff_UV_crop_gain':[4.9,3.8]}
assert beforeGeo==geometry_snapshot()
assert world=={w.name:graph(w.node_tree) for w in bpy.data.worlds if w.node_tree}
assert compositor==(graph(s.node_tree) if s.use_nodes else None)
assert [[float(x) for x in rr] for rr in s.camera.matrix_world]==camera and s.camera.data.lens==lens
newimages={i.name:sha_bytes(i.packed_file.data) for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
assert len(newimages)==len(oldimages)+2 and all(newimages[k]==v for k,v in oldimages.items())
r={'scope':'Static ordinary art reflection material pattern only, no actual water/physics, geographic or navigation, military or game function.','source_mode':mode,'source_original_SHA':sha(orig),'source_unmodified':True,'geometry_UV_colors_matrices_exact':True,'mesh_proof':beforeGeo,'world_node_graph_exact':True,'compositor_old_mist_graph_exact':True,'same_camera_matrix':camera,'same_camera_lens':lens,'all_other_material_graphs_defaults_links_equal':True,'new_local_visual_branch':new_branch,'existing_two_texture_images_retained_with_two_new_art_derivatives':changes,'all_existing_packed_images_identical':True,'old_image_sha':oldimages,'new_image_sha':newimages}
if '--preview-only' not in extra and '--no-save' not in extra:
 dst=o/('Farwater-Pattern-Art-Day.blend' if mode=='day' else 'Farwater-Pattern-Art-Mist.blend')
 assert dst.resolve()!=orig.resolve()
 s.render.filepath='//water-art-'+mode+'-actual.jpg'
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
 r['candidate_blend_SHA']=sha(dst);r['candidate_blend_bytes']=dst.stat().st_size
(o/('patch-proof-'+mode+'.json')).write_text(json.dumps(r,ensure_ascii=False,indent=2))
print('PATCH_READY',mode,r.get('candidate_blend_SHA'),changes,flush=True)
if '--preview' in extra or '--preview-only' in extra:
 s.cycles.samples=23;s.cycles.adaptive_threshold=.10;s.render.filepath=str(o/'work'/('preview-'+mode+'.jpg'));bpy.ops.render.render(write_still=True)
if '--render' in extra:
 s.render.filepath=str(o/('water-art-'+mode+'-actual.jpg'));bpy.ops.render.render(write_still=True)
 assert sha(orig)==expected
