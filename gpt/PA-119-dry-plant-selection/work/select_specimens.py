import bpy,hashlib,json,sys,math
import numpy as np
from mathutils import Vector
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
old=root/'PA-51-autumn-slope/Amber-Path-final.blend';lod=root/'PA-51-v2-lod/Amber-Path-LOD.blend';oldq=json.loads((root/'PA-51-autumn-slope/QA.json').read_text());lodq=json.loads((root/'PA-51-v2-lod/QA.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==oldq['candidate_sha256'] and sha(lod)==lodq['candidate_sha256']
# The four existing art specimen choices are drawn from three licensed source families and one existing original stem study.
# Distinct source families are NOT new models or a count of instances.
specs=[
 dict(key='A',family='Grass Medium 02 - author dry material',near='Plane.014',far='Plane.014 | static scenic LOD far',middle='Plane.014 | static scenic LOD middle',author='Rico Cilliers / Poly Haven',license='CC0-1.0',url='https://polyhaven.com/a/grass_medium_02',scale=1.58,x=-1.50,rot=-.25),
 dict(key='B',family='Original PA51 static dry seed stems',near='Dry stems wind-sculpted 52',far='Dry stems wind-sculpted 52 | static scenic LOD far',middle='Dry stems wind-sculpted 52 | static scenic LOD middle',author='PA51 original artwork (not a scanned species)',license='existing original author material',url=None,scale=.49,x=-.50,rot=.18),
 dict(key='C',family='Wild Rooibos Bush - sparse twig scrub',near='Plane.020',far='Plane.020 | static scenic LOD far',middle=None,author='James Ray Cock (model), Jenelle van Heerden (photography) / Poly Haven',license='CC0-1.0',url='https://polyhaven.com/a/wild_rooibos_bush',scale=1.10,x=.52,rot=.20),
 dict(key='D',family='Shrub 02 - muted low foliage',near='Plane.019',far='Plane.019 | static scenic LOD far',middle='Plane.019 | static scenic LOD middle',author='Rico Cilliers / Poly Haven',license='CC0-1.0',url='https://polyhaven.com/a/shrub_02',scale=.55,x=1.56,rot=-.45)]
# Optional selection in final if a source proves unsuitable in the actual visual specimen check.
if '--three' in sys.argv:
 specs=[r for r in specs if r['key']!='B']
 for r,v in zip(specs,[-1.02,0,1.02]):r['x']=v
if '--middle-grass' in sys.argv:
 for r in specs:
  if r['key']=='A':r['far']=r['middle']
if '--middle-shrub' in sys.argv:
 for r in specs:
  if r['key']=='D':r['far']=r['middle']
if '--hold-rooibos' in sys.argv:
 for r in specs:
  if r['key']=='C':r['far']=r['near']
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Dry plant selection | isolated static art specimens'
with bpy.data.libraries.load(str(old),link=False)as (a,b):
 b.meshes=[r['near']for r in specs]
 b.worlds=['01-Daybreaks']
near=list(b.meshes);assert len(near)==len(specs);s.world=b.worlds[0];s.world.use_fake_user=False
for n in s.world.node_tree.nodes:
 if n.type=='BACKGROUND':n.inputs['Strength'].default_value=.78
with bpy.data.libraries.load(str(lod),link=False)as (a,b):b.meshes=[r['far'] for r in specs]
fars=list(b.meshes);assert len(fars)==len(specs)
def hashgeom(m):
 h=hashlib.sha256()
 for st,attr,t,n in [(m.vertices,'co',np.float32,3),(m.loops,'vertex_index',np.int32,1),(m.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(st)*n,t);st.foreach_get(attr,a);h.update(a.tobytes())
 for u in m.uv_layers:
  a=np.zeros(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
def imgs(mat):
 return sorted({hashlib.sha256(n.image.packed_file.data).hexdigest() for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image.packed_file})if mat and mat.node_tree else []
coN=bpy.data.collections.new('01 | near reference specimens - existing geometry');coF=bpy.data.collections.new('02 | far static light specimens - existing LODs');s.collection.children.link(coN);s.collection.children.link(coF)
records=[]
for r,n,fa in zip(specs,near,fars):
 n.calc_loop_triangles();fa.calc_loop_triangles();assert len(n.materials)==len(fa.materials)
 if r['far']==r['near']:
  assert hashgeom(n)==hashgeom(fa)
  fa=n
 nsha=hashgeom(n);fsha=hashgeom(fa)
 mproof=[]
 for i in range(len(n.materials)):
  nm=n.materials[i];fm=fa.materials[i];assert imgs(nm)==imgs(fm)
  mproof.append({'near_material':nm.name,'far_material_prior':fm.name,'same_packed_image_bytes':imgs(nm),'near_far_same_source_images':True})
  # one material reference to the original exactly matching licensed images
  fa.materials[i]=nm
 # preserve geometry and UVs exactly; only static studio arrangement, scale for review.
 assert nsha==hashgeom(n) and fsha==hashgeom(fa)
 no=bpy.data.objects.new(r['key']+' | near | '+r['family'],n);fo=bpy.data.objects.new(r['key']+' | far | '+r['family'],fa);coN.objects.link(no);coF.objects.link(fo)
 for o in (no,fo):
  o.location=(r['x'],0.,-.003);o.rotation_euler.z=r['rot'];o.scale=(r['scale'],)*3
 nr=len(n.loop_triangles);fr=len(fa.loop_triangles)
 records.append({**r,'near_mesh_geometry_UV_SHA':nsha,'far_mesh_geometry_UV_SHA':fsha,'near_triangles':nr,'far_triangles':fr,'old_material_slot_image_bytes_match':mproof,'triangle_reduction_pct':100*(1-fr/nr),'same_studio_specimen_transform':True})
 print('SELECTION',r['key'],r['family'],n.name,fa.name,nr,fr,flush=True)
# A simple neutral review floor, not a new ground/terrain asset. Old CC0 sky reused.
gm=bpy.data.materials.new('Neutral sandy studio art surface');gm.use_nodes=True;ns=gm.node_tree.nodes;lk=gm.node_tree.links;bs=ns.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.22,.164,.103,1);bs.inputs['Roughness'].default_value=.94;bs.inputs['Specular IOR Level'].default_value=.22
geo=ns.new('ShaderNodeTexCoord');noise=ns.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=42;noise.inputs['Detail'].default_value=2.7;lk.new(geo.outputs['Object'],noise.inputs['Vector'])
ramp=ns.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.13;ramp.color_ramp.elements[0].color=(.17,.128,.083,1);ramp.color_ramp.elements[1].position=.86;ramp.color_ramp.elements[1].color=(.29,.221,.141,1)
lk.new(noise.outputs['Fac'],ramp.inputs['Fac']);lk.new(ramp.outputs['Color'],bs.inputs['Base Color'])
bump=ns.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.13;bump.inputs['Distance'].default_value=.006;lk.new(noise.outputs['Fac'],bump.inputs['Height']);lk.new(bump.outputs[0],bs.inputs['Normal'])
bpy.ops.mesh.primitive_plane_add(size=120,location=(0,0,-.018));floor=bpy.context.object;floor.name='Neutral small art inspection plane';floor.data.materials.append(gm)
# Open sky, low side light shows thin leaf and branch silhouettes.
ld=bpy.data.lights.new('Art selection side light','SUN');ld.energy=1.66;ld.angle=math.radians(8.0);ld.color=(1.,.945,.835)
lo=bpy.data.objects.new('Art selection side light',ld);s.collection.objects.link(lo);lo.rotation_euler=Vector((.48,.45,-.74)).to_track_quat('-Z','Y').to_euler()
def cam(name,loc,aim,lens):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=100;return o
nearcam=cam('Near art reference framing',(0,-4.4,1.52),(0,0,.39),39);farcam=cam('Far matching original versus old compact meshes',(0,-8.8,2.65),(0,0,.42),39)
# Use a little closer near framing if one specimen was visually rejected.
if len(specs)==3:
 nearcam.location=(0,-3.55,1.27);nearcam.data.lens=43;nearcam.rotation_euler=(Vector((0,0,.32))-nearcam.location).to_track_quat('-Z','Y').to_euler()
 farcam.location=(0,-5.7,1.95);farcam.data.lens=43;farcam.rotation_euler=(Vector((0,0,.32))-farcam.location).to_track_quat('-Z','Y').to_euler()
portraits={}
for r in specs:
 xx=r['x'];small=r['key']=='A';portraits[r['key']]=cam('Portrait '+r['key']+' | actual near detail',(xx,-1.10 if small else -1.38,.65 if small else .90),(xx,0,.19 if small else .33),74 if small else 58)
s.camera=nearcam;s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.cycles.transparent_max_bounces=24;s.cycles.adaptive_threshold=.078;s.cycles.seed=119;s.cycles.use_animated_seed=False
s.render.resolution_x=1260;s.render.resolution_y=700;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.06
def toggle(far):
 coN.hide_render=far;coF.hide_render=not far;coN.hide_viewport=far;coF.hide_viewport=not far;bpy.context.view_layer.update()
def render(name,camera,far=False,percent=100,samples=48,mask=False,portrait=False):
 toggle(far);s.camera=camera;s.cycles.samples=samples;s.render.resolution_x=680 if portrait else 1260;s.render.resolution_y=680 if portrait else 700;s.render.resolution_percentage=percent;s.render.filepath=str(out/name)
 if mask:s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';floor.hide_render=True
 else:s.render.film_transparent=False;s.render.image_settings.file_format='JPEG';s.render.image_settings.color_mode='RGB';floor.hide_render=False
 bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',name,flush=True)
if '--draft' in sys.argv:
 render('draft-near.jpg',nearcam,False,64,18);render('draft-far-original.jpg',farcam,False,64,18);render('draft-far-light.jpg',farcam,True,64,18);
 for key,pc in portraits.items():render('draft-portrait-'+key+'.jpg',pc,False,65,18,False,True)
 sys.exit(0)
# no external image path; imported legacy fake users omitted before save.
for mm in list(bpy.data.materials):
 if mm.users==0:mm.use_fake_user=False
for im in list(bpy.data.images):
 if im.users==0:im.use_fake_user=False
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+im.name
toggle(False);s.camera=nearcam;s.render.filepath='//near-study.jpg';bpy.context.preferences.filepaths.save_version=0;dst=out/'Dry-Plant-Selection.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
render('near-study.jpg',nearcam,False,100,38);
for key,pc in portraits.items():render('near-portrait-'+key+'.jpg',pc,False,100,42,False,True)
render('far-original.jpg',farcam,False,100,36);render('far-light.jpg',farcam,True,100,36)
render('far-original-alpha.png',farcam,False,100,10,True);render('far-light-alpha.png',farcam,True,100,10,True)
imgs0=[{'name':im.name,'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'px':list(im.size),'colorspace':im.colorspace_settings.name}for im in bpy.data.images if im.type=='IMAGE' and im.packed_file]
assert len(imgs0)==len([im for im in bpy.data.images if im.type=='IMAGE'])
known={v[2]for v in oldq['packed_image_metadata'].values()}
assert {i['sha256'] for i in imgs0}.issubset(known)
assert sha(old)==oldq['candidate_sha256'] and sha(lod)==lodq['candidate_sha256']
bpy.context.view_layer.update()
q={'scope':'independent static decorative civilian plant art specimen selection only; no real plant ecology, environment simulation, weather model, map or navigation, game/military','source_near_PA51_sha256':sha(old),'source_prior_PA51v2_light_sha256':sha(lod),'same_old_source_geometry_no_new_mesh_count':True,'source_family_count':len(specs)-sum(1 for r in specs if r['url'] is None),'old_original_art_stem_family_count':sum(1 for r in specs if r['url'] is None),'specimens':records,'near_selected_expanded_triangles':sum(r['near_triangles']for r in records),'far_selected_expanded_triangles':sum(r['far_triangles']for r in records),'packed_image_dependencies':imgs0,'all_packed_images_from_verified_PA51_SHA':True,'editable_blend_sha256':sha(dst),'editable_blend_bytes':dst.stat().st_size,'actual_frames':{name:sha(out/name)for name in ['near-study.jpg','far-original.jpg','far-light.jpg','far-original-alpha.png','far-light-alpha.png']+['near-portrait-'+key+'.jpg'for key in portraits]},'camera_matrix_near':[list(row)for row in nearcam.matrix_world],'camera_matrix_far':[list(row)for row in farcam.matrix_world],'near_camera_lens':float(nearcam.data.lens),'far_camera_lens':float(farcam.data.lens),'near_portrait_camera_lenses':{key:float(pc.data.lens)for key,pc in portraits.items()},'same_camera_for_far_original_and_light':True,'no_runtime_switching':True}
(w/'raw-QA.json').write_text(json.dumps(q,indent=2))
print('FINISHED',dst.stat().st_size,len(imgs0),q['near_selected_expanded_triangles'],q['far_selected_expanded_triangles'],flush=True)
