"""Build a local reversible material-only detail candidate from the verified PA83 Blender file."""
from pathlib import Path
import bpy,hashlib,json,os
import numpy as np
r=Path.cwd();out=r/'pack';work=r/'work';dep=r.parent
m=json.loads((out/'source-and-raster-validation.json').read_text());base=Path(os.environ.get('PA89_BASE_BLEND',str(dep/'PA83-path-vegetation/pack/CreeksidePathEdge-PA83-editable.blend')))
assert hashlib.sha256(base.read_bytes()).hexdigest()==m['base_and_prior']['PA83-path-vegetation/pack/CreeksidePathEdge-PA83-editable.blend']['sha256']
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
for f,s in m['outputs'].items():assert sha(work/f)==s['sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
basecol=bpy.data.collections['Creekside path edge · static sample'];ground=next(o for o in basecol.objects if o.name.startswith('Wet creekside shoulder'))
old=ground.data.materials[0];orig_name=old.name;old.use_fake_user=True
def fingerprint(o):
 me=o.data;v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);loops=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',loops);uvs=[]
 for ll in me.uv_layers:
  q=np.empty(len(ll.data)*2,np.float32);ll.data.foreach_get('uv',q);uvs.append(q.tobytes())
 return hashlib.sha256(v.tobytes()+loops.tobytes()+b''.join(uvs)+str(tuple(tuple(row)for row in o.matrix_world)).encode()).hexdigest()
bpy.context.view_layer.update()
orig_geo={o.name:fingerprint(o)for o in bpy.data.objects if o.type=='MESH'}
orig_mats={o.name:[x.material.name if x.material else ''for x in o.material_slots]for o in bpy.data.objects if o.type=='MESH'and o!=ground}
near=s.camera;medium=next(o for o in bpy.data.objects if o.type=='CAMERA'and o.name.startswith('Medium inspection'));lod0=bpy.data.collections['PA83 LOD0 · sparse licensed plants'];lod1=bpy.data.collections['PA83 LOD1 · same anchors and materials']
def render(f,cam,layer,level):
 ground.data.materials[0]=layer
 for i,co in enumerate([lod0,lod1]):co.hide_render=co.hide_viewport=i!=level
 s.camera=cam;s.render.filepath=str(out/f);bpy.ops.render.render(write_still=True)
# Render both actual before and after at the source camera and original rendering parameters.
render('01-original-near.jpg',near,old,0)
new=old.copy();new.name='PA89 · Local full-source moss detail (near only)';new.use_fake_user=True;n=new.node_tree.nodes;l=new.node_tree.links
oldtex={k:n[x]for k,x in [('color','Image Texture'),('normal','Image Texture.001'),('arm','Image Texture.002')]}
bs=n['Principled BSDF'];nm=n['Normal Map'];sep=n['Separate Color']
# Compact readable optional layer.
frame=n.new('NodeFrame');frame.label='PA89 OPTIONAL LOCAL DETAIL · original far material retained';frame.label_size=20;frame.location=(-1100,350)
def node(typ,name,xy):
 a=n.new(typ);a.label=name;a.parent=frame;a.location=xy;return a
uv=node('ShaderNodeUVMap','Original unchanged UVMap',(0,0));uv.uv_map='UVMap'
xmin,xmax,ymin,ymax=m['crop_xyz_m'];scale=node('ShaderNodeVectorMath','Normalize original UV to local crop',(200,0));scale.operation='MULTIPLY';scale.inputs[1].default_value=(3.6/(xmax-xmin),3/(ymax-ymin),1);l.new(uv.outputs['UV'],scale.inputs[0])
offset=node('ShaderNodeVectorMath','Local patch origin',(400,0));offset.operation='ADD';offset.inputs[1].default_value=((-1.8-xmin)/(xmax-xmin),(-1.5-ymin)/(ymax-ymin),0.);l.new(scale.outputs[0],offset.inputs[0])
ims={}
for i,k in enumerate(['mask','color','normal','arm']):
 t=node('ShaderNodeTexImage','CC0-derived local '+k,(600,-260*i));t.image=bpy.data.images.load(str(work/f"PA89-local-{k}.{'png' if k=='mask' else 'jpg'}"))
 t.image.colorspace_settings.name='sRGB'if k=='color'else 'Non-Color';t.extension='EXTEND';l.new(offset.outputs[0],t.inputs['Vector']);ims[k]=t
control=node('ShaderNodeValue','Detail enabled near: 1. Far: use original material',(600,250));control.name='PA89 near detail toggle';control.outputs[0].default_value=1.
weight=node('ShaderNodeMath','Clamp × wet-protected edge mask',(900,250));weight.operation='MULTIPLY';weight.use_clamp=True;l.new(control.outputs[0],weight.inputs[0]);l.new(ims['mask'].outputs['Color'],weight.inputs[1])
for i,k in enumerate(['color','normal','arm']):
 mix=node('ShaderNodeMixRGB','Source detail blend: '+k,(1120,-240*i));mix.blend_type='MIX';l.new(weight.outputs[0],mix.inputs[0]);l.new(oldtex[k].outputs['Color'],mix.inputs[1]);l.new(ims[k].outputs['Color'],mix.inputs[2]);l.new(mix.outputs[0],{'color':bs.inputs['Base Color'],'normal':nm.inputs['Color'],'arm':sep.inputs['Color']}[k])
ground.data.materials[0]=new
# Preserve original scene and original far material. No new geometry or other material changes.
assert orig_geo=={o.name:fingerprint(o)for o in bpy.data.objects if o.type=='MESH'}
assert orig_mats=={o.name:[x.material.name if x.material else ''for x in o.material_slots]for o in bpy.data.objects if o.type=='MESH'and o!=ground}
# Material only can be restored by selecting original material; no automatic runtime LOD implementation.
for co in [lod0,lod1]:co.hide_render=co.hide_viewport=co==lod1
s.camera=near;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'PA89-local-detail-editable.blend'),compress=True)
render('02-local-detail-near.jpg',near,new,0)
render('03-original-far-material-medium.jpg',medium,old,1)
# Actual visible layer mask: retain exact near camera and foreground plant/stone occlusion.
ground.data.materials[0]=new
lod0.hide_render=lod0.hide_viewport=False;lod1.hide_render=lod1.hide_viewport=True;s.camera=near
maskmat=bpy.data.materials.new('Temporary visible local mask');maskmat.use_nodes=True
mn=maskmat.node_tree.nodes;ml=maskmat.node_tree.links;mn.clear()
u=mn.new('ShaderNodeUVMap');u.uv_map='UVMap';a=mn.new('ShaderNodeVectorMath');a.operation='MULTIPLY';a.inputs[1].default_value=scale.inputs[1].default_value;ml.new(u.outputs[0],a.inputs[0]);b=mn.new('ShaderNodeVectorMath');b.operation='ADD';b.inputs[1].default_value=offset.inputs[1].default_value;ml.new(a.outputs[0],b.inputs[0]);tex=mn.new('ShaderNodeTexImage');tex.image=ims['mask'].image;tex.extension='EXTEND';ml.new(b.outputs[0],tex.inputs[0]);em=mn.new('ShaderNodeEmission');ml.new(tex.outputs['Color'],em.inputs['Color']);o=mn.new('ShaderNodeOutputMaterial');ml.new(em.outputs[0],o.inputs[0]);ground.data.materials[0]=maskmat
# Preserve plant alpha and solid rock visibility as black emission occluders.
for mat in {ma for ob in bpy.data.objects if ob.type=='MESH' and ob!=ground for ma in ob.data.materials if ma and ma.use_nodes}:
 nd=mat.node_tree.nodes;li=mat.node_tree.links;outnode=next((x for x in nd if x.type=='OUTPUT_MATERIAL'),None)
 if not outnode:continue
 em=nd.new('ShaderNodeEmission');em.inputs[0].default_value=(0,0,0,1)
 p=next((x for x in nd if x.type=='BSDF_PRINCIPLED'),None)
 if p and p.inputs['Alpha'].is_linked:
  alpha=p.inputs['Alpha'].links[0].from_socket;mix=nd.new('ShaderNodeMixShader');tr=nd.new('ShaderNodeBsdfTransparent');li.new(alpha,mix.inputs[0]);li.new(tr.outputs[0],mix.inputs[1]);li.new(em.outputs[0],mix.inputs[2]);li.new(mix.outputs[0],outnode.inputs[0])
 else:li.new(em.outputs[0],outnode.inputs[0])
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1;s.cycles.samples=16;s.render.filepath=str(out/'visible-near-detail-mask.png');bpy.ops.render.render(write_still=True)
# Mask render is a diagnostic emission render; temporary substitutions are never saved.
(out/'scene-edit-summary.json').write_text(json.dumps({'all_meshes_geometry_uv_transform_unchanged':True,'mesh_count':len(orig_geo),'geometry_hashes':orig_geo,'all_non_ground_material_slots_unchanged':True,'old_material':orig_name,'new_material':new.name,'far_selection':'Select original material and original PA83 farther foliage collection, not a new runtime LOD','near_and_medium_cameras':[near.name,medium.name],'actual_shaded_render_resolution':[s.render.resolution_x,s.render.resolution_y],'actual_shaded_render_samples':40,'mask_note':'Actual scene visibility; black emitting solid/alpha-preserving objects obscure detail mask; grayscale is display-transformed stimulus, not exact UV mask'},indent=2))
