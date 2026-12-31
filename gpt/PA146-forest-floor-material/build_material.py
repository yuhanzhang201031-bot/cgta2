"""One independent static material revision of the repeating PA138 demo swatch.
No ground mesh, vegetation, source file, game or actual environment simulation changes.
"""
import bpy,math,hashlib,json
import numpy as np
from pathlib import Path
from mathutils import Vector
r=Path.cwd();p=r.parent;out=r/'pack'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
base=p/'PA138-wide-oak/pack/PA138-Oak-review.blend'
assert sha(base)=='0181d1920c79d434ca787b1094b1f6a16664decfd32d3cc031ad5094f427c2ec'
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;bpy.context.view_layer.update()
ground=bpy.data.objects['Ordinary art-stage terrain swatch'];oldmat=ground.data.materials[0]
old_flags={c.name:c.hide_viewport for c in bpy.data.collections}
def objgeom(o):
 m=o.data;vs=np.empty(3*len(m.vertices),np.float32);m.vertices.foreach_get('co',vs);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo)
 x=[vs.tobytes(),lo.tobytes(),repr(tuple(tuple(v)for v in o.matrix_world)).encode()]
 for uv in m.uv_layers:
  q=np.empty(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',q);x.append(q.tobytes())
 return hashlib.sha256(b''.join(x)).hexdigest()
def oldmat_sig(m):
 n=m.node_tree.nodes;L=m.node_tree.links
 def stable(x):
  if isinstance(x,(bool,str,int,float)):return str(x)
  try:return repr(tuple(x))
  except:return type(x).__name__
 ret=[(a.name,a.type,getattr(a,'image',None).name if getattr(a,'image',None) else None,[(i.name,stable(i.default_value) if hasattr(i,'default_value')else None)for i in a.inputs])for a in n]
 return hashlib.sha256(repr((ret,sorted((q.from_node.name,q.from_socket.name,q.to_node.name,q.to_socket.name)for q in L))).encode()).hexdigest()
for c in bpy.data.collections:c.hide_viewport=False
bpy.context.view_layer.update();geom_before={a.name:objgeom(a)for a in bpy.data.objects if a.type=='MESH'};mat_refs={a.name:[m.name for m in a.data.materials]for a in bpy.data.objects if a.type=='MESH'}
objects_before={a.name:(a.type,tuple(tuple(q)for q in a.matrix_world),a.hide_render)for a in bpy.data.objects}
old_mats={m.name:oldmat_sig(m)for m in bpy.data.materials if m.use_nodes}
old_imgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.packed_file}
for c in bpy.data.collections:c.hide_viewport=old_flags[c.name]
bpy.context.view_layer.update()
# Reuse only existing verified source rasters. No new source download. 
leaf_dir=p/'PA-1231-understory/src/ground';leaf_sources=json.loads((p/'PA-1231-understory/pack/ground-reuse.json').read_text())
mud_dir=p/'PA64-earth-materials/src/brown_mud_03';mud_sources=json.loads((mud_dir/'sources.json').read_text())
sources={}
imgs={}
for key,name,non in [('leafColor','Diffuse.jpg',False),('leafRough','Rough.jpg',True),('leafNorm','nor_gl.jpg',True)]:
 f=leaf_dir/name;assert sha(f)==leaf_sources[name]['sha256']
 existing=[im for im in bpy.data.images if im.packed_file and hashlib.sha256(im.packed_file.data).hexdigest()==leaf_sources[name]['sha256']]
 assert len(existing)==1,existing
 im=existing[0];assert im.colorspace_settings.name==('Non-Color'if non else'sRGB')
 imgs[key]=im;sources[key]={'path':str(f.relative_to(p)),'artist':'Rob Tuytel','source_url':'https://polyhaven.com/a/forest_leaves_02','license':'CC0-1.0','sha256':sha(f),'bytes':f.stat().st_size,'dimensions':list(im.size)}
for key,name,typ,non in [('mudColor','color.jpg','color',False),('mudRough','roughness.jpg','roughness',True),('mudNorm','normal.jpg','normal',True)]:
 f=mud_dir/name;rec=mud_sources['files'][typ];assert sha(f)==rec['sha256'];im=bpy.data.images.load(str(f));im.colorspace_settings.name='Non-Color'if non else'sRGB';imgs[key]=im;sources[key]={'path':str(f.relative_to(p)),'artist':'Rob Tuytel','source_url':mud_sources['source'],'license':'CC0-1.0','sha256':sha(f),'bytes':f.stat().st_size,'dimensions':list(im.size),'upstream_file':rec['url']}
# Material with continuous irregular masks: two leaf-source angle/phase sets; natural soil breaks.
m=bpy.data.materials.new('PA146 – irregular leaf and earth photo-scan blend');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links
N.clear()
def node(t,label,xy=None):
 n=N.new(t);n.label=label
 if xy:n.location=xy
 return n
def wire(a,b):L.new(a,b)
def rot_scale(uv,scale,ang,offset,label,x,y):
 v=node('ShaderNodeVectorMath',label+' scale',(x,y));v.operation='SCALE';v.inputs[3].default_value=scale;wire(uv,v.inputs[0])
 rr=node('ShaderNodeVectorRotate',label+' rotation',(x+200,y));rr.rotation_type='AXIS_ANGLE';rr.inputs['Axis'].default_value=(0,0,1);rr.inputs['Angle'].default_value=ang;wire(v.outputs['Vector'],rr.inputs['Vector'])
 vv=node('ShaderNodeVectorMath',label+' phase',(x+400,y));vv.operation='ADD';vv.inputs[1].default_value=offset;wire(rr.outputs['Vector'],vv.inputs[0]);return vv.outputs['Vector']
def noise(uv,scale,detail,rough,a,b,tag,x,y):
 n=node('ShaderNodeTexNoise',tag+' uneven patches',(x,y));n.noise_dimensions='3D';n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;wire(uv,n.inputs['Vector'])
 q=node('ShaderNodeMapRange',tag+' smooth transition',(x+220,y));q.clamp=True;q.interpolation_type='SMOOTHERSTEP';q.inputs['From Min'].default_value=a;q.inputs['From Max'].default_value=b;wire(n.outputs['Fac'],q.inputs['Value']);return q.outputs['Result']
def img(im,uv,label,x,y):
 n=node('ShaderNodeTexImage',label,(x,y));n.image=im;n.extension='REPEAT';n.interpolation='Linear';wire(uv,n.inputs['Vector']);return n.outputs['Color']
def norm_rot(c,ang,label,x,y):
 n=node('ShaderNodeVectorRotate',label,(x,y));n.rotation_type='AXIS_ANGLE';n.inputs['Center'].default_value=(.5,.5,.5);n.inputs['Axis'].default_value=(0,0,1);n.inputs['Angle'].default_value=-ang;wire(c,n.inputs['Vector']);return n.outputs['Vector']
def mix(f,a,b,label,x,y):
 n=node('ShaderNodeMixRGB',label,(x,y));n.blend_type='MIX';wire(f,n.inputs[0]);wire(a,n.inputs[1]);wire(b,n.inputs[2]);return n.outputs['Color']
uv=node('ShaderNodeTexCoord','Original continuous UV',(-1500,300)).outputs['UV']
# Smooth two-channel coordinate phase warp, not a new color texture. It breaks the repeating stripe path without hard tile boundaries.
rw=node('ShaderNodeTexNoise','Low-frequency local UV phase variation',(-1240,-180));rw.noise_dimensions='3D';rw.inputs['Scale'].default_value=.62;rw.inputs['Detail'].default_value=2.0;rw.inputs['Roughness'].default_value=.52;wire(uv,rw.inputs['Vector'])
cent=node('ShaderNodeVectorMath','Centered phase offset',(-1030,-180));cent.operation='SUBTRACT';cent.inputs[1].default_value=(.5,.5,.5);wire(rw.outputs['Color'],cent.inputs[0])
amp=node('ShaderNodeVectorMath','Moderate continuous UV phase change',(-820,-180));amp.operation='MULTIPLY';amp.inputs[1].default_value=(.90,.90,0);wire(cent.outputs['Vector'],amp.inputs[0])
shift=node('ShaderNodeVectorMath','Leaf UV decorrelation',(-620,-180));shift.operation='ADD';wire(uv,shift.inputs[0]);wire(amp.outputs['Vector'],shift.inputs[1]);uvleaf=shift.outputs['Vector']
# Rotate the same image in a smooth local-share pattern; no tile-by-tile hard seams.
leaf_angle=math.radians(47)
b=rot_scale(uvleaf,.92,leaf_angle,(.47,.23,0),'Leaf B',-1050,10)
mud_angle=math.radians(-21)
q=rot_scale(uv,2.2,mud_angle,(.21,.79,0),'Earth',-1050,-400)
# Patch widths deliberately irregular and natural. Masks are art-only blend factors, no geology.
f1=noise(uv,.60,3.0,.66,.36,.64,'Leaf A/B',-650,650)
earth_raw=noise(uv,.30,3.3,.65,.45,.72,'Exposed earth',-650,950)
strength=node('ShaderNodeMath','Restrained forest-soil share',(-130,950));strength.operation='MULTIPLY';strength.inputs[1].default_value=.52;wire(earth_raw,strength.inputs[0]);f2=strength.outputs[0]
leaf={}
for i,K in enumerate(['Color','Rough','Norm']):
 A=img(imgs['leaf'+K],uvleaf,'Leaf phase A '+K,-400,320-i*300)
 B=img(imgs['leaf'+K],b,'Rotated leaf '+K,-140,320-i*300)
 if K=='Norm':B=norm_rot(B,leaf_angle,'Reorient leaf tangent normal',120,-280)
 leaf[K]=mix(f1,A,B,'Leaf '+K+' irregular phase blend',340,320-i*300)
md={}
for i,K in enumerate(['Color','Rough','Norm']):
 a=img(imgs['mud'+K],q,'Original exposed earth '+K,-100,-900-i*300)
 if K=='Norm':a=norm_rot(a,mud_angle,'Reorient earth tangent normal',160,-1480)
 if K=='Rough':
  dry=node('ShaderNodeMath','Soften exposed soil wet specular for litter surface',(150,-1280));dry.operation='MAXIMUM';dry.inputs[1].default_value=.76;wire(a,dry.inputs[0]);a=dry.outputs[0]
 md[K]=a
combined={K:mix(f2,leaf[K],md[K],'Leaf-earth '+K+' smooth patch blend',700,320-i*300)for i,K in enumerate(['Color','Rough','Norm'])}
P=node('ShaderNodeBsdfPrincipled','Photo-scan surface only',(1000,300));wire(combined['Color'],P.inputs['Base Color']);wire(combined['Rough'],P.inputs['Roughness']);n=node('ShaderNodeNormalMap','Combined tangent-normal detail',(990,-210));n.inputs['Strength'].default_value=.65;wire(combined['Norm'],n.inputs['Color']);wire(n.outputs['Normal'],P.inputs['Normal']);OO=node('ShaderNodeOutputMaterial','Surface',(1300,300));wire(P.outputs['BSDF'],OO.inputs['Surface'])
m.diffuse_color=(.29,.23,.15,1);m['source_credit']='Forest Leaves 02, Brown Mud 03 / Rob Tuytel, Poly Haven, CC0; static visual blending only'
# Only material slot in independent copy changes. Original source materials, old geometry and nodes not mutated.
ground.data.materials[0]=m
for c in bpy.data.collections:c.hide_viewport=False
bpy.context.view_layer.update()
assert all(objgeom(bpy.data.objects[k])==v for k,v in geom_before.items())
assert all(oldmat_sig(bpy.data.materials[k])==v for k,v in old_mats.items())
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in old_imgs.items())
assert all((a.name==ground.name or [x.name for x in a.data.materials]==mat_refs[a.name])for a in bpy.data.objects if a.type=='MESH')
assert all((bpy.data.objects[k].type,tuple(tuple(q)for q in bpy.data.objects[k].matrix_world),bpy.data.objects[k].hide_render)==v for k,v in objects_before.items())
for c in bpy.data.collections:c.hide_viewport=old_flags[c.name]
bpy.context.view_layer.update()
bpy.ops.file.pack_all()
assert {hashlib.sha256(i.packed_file.data).hexdigest()for i in imgs.values()}=={a['sha256']for a in sources.values()}
bpy.data.libraries.write(filepath=str(out/'PA146-irregular-ground-material.blend'),datablocks={m},fake_user=True,compress=True)
stats={'base_scene_sha256':sha(base),'ground_object':ground.name,'old_original_material':oldmat.name,'new_material':m.name,'old_object_transforms_exact':len(objects_before),'old_mesh_vertex_uv_topology_exact':len(geom_before),'old_original_material_node_links_exact':len(old_mats),'old_packed_image_hashes_exact':len(old_imgs),'other_material_assignments_exact':True,'only_material_slot_changed_in_test_stage':True,'source_images':sources,'source_scope':'existing original 3 leaf and 3 brown mud CC0 source files, not downloaded again. No baked maps or actual terrain geometry.','params':{'leaf_B_angle_deg':47,'leaf_B_scale_relative':.92,'earth_angle_deg':-21,'earth_relative_scale':2.2,'phase_noise_scale':.60,'smooth_leaf_UV_phase_warp':{'input_noise_scale':.62,'amplitude_tile_units':.90,'z_offset':0,'note':'continuous 2D phase shift, only texture coordinates; not real surface displacement, no geometry edits; close detail may stretch slightly'},'earth_noise_scale':.30,'earth_share_max':.52,'earth_surface_roughness_floor':.76,'roughness_adaptation':'Art-state dull damp soil; original scan image is preserved and unchanged. No large puddle-like gray reflections.','blend_smootherstep':True,'normal_tangent_orientation_compensated':True,'surface_displacement':False,'material_node_count':len(N),'physical_simulation':False}}
(out/'material-and-source-proof.json').write_text(json.dumps(stats,indent=2))
# Low-sample true draft at original medium camera for quick visual inspection. No edit to old source.
s.camera=bpy.data.objects['Matched distant-scale view'];s.render.resolution_x=688;s.render.resolution_y=528;s.cycles.samples=16;s.cycles.adaptive_min_samples=8;s.render.filepath=str(r/'draft.jpg');bpy.ops.render.render(write_still=True)
