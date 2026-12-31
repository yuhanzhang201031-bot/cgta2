import bpy,math,json,random,hashlib,os
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
root=Path.cwd();out=root/'pack';tex=root/'textures'
params=json.loads((out/'composition-parameters.json').read_text());w=params['width_m'];l=params['length_m'];positions=params['rock_placements']
dep=Path(os.environ.get('PA77_DEPENDENCY_ROOT',str(root.parent)));p64=dep/'PA64-earth-materials/src/brown_mud_03';rocksrc=dep/'PA-51-autumn-slope/work/assets/rock_moss_set_01/rock_moss_set_01.gltf'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def col(n):c=bpy.data.collections.new(n);s.collection.children.link(c);return c
model=col('Creekside path edge · static sample');lights=col('Presentation only cameras and lighting')
def smooth(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def edge(y):return -.25+.23*np.sin(1.36*y+.7)+.09*np.sin(4*y-.35)+.045*np.sin(8.2*y+.48)
def maskfield(X,Y):
 wd=.24+.055*np.sin(2.8*Y+1.);d=X-edge(Y)+.043*np.sin(X*7.2+Y*3.5)
 ww=smooth((d+.12)/wd)
 for c in positions:
  if c['length']<.19:continue
  f=np.exp(-((X-c['x'])/(c['length']*.63))**2-((Y-c['y'])/(c['length']*.53))**2);ww*=1-.42*f
 return ww
# Actual source height is read for static relief only, not preserved as duplicate input texture.
hi=bpy.data.images.load(str(p64/'height.png'));hi.colorspace_settings.name='Non-Color';hw,hh=hi.size;ha=np.empty(len(hi.pixels),dtype=np.float32);hi.pixels.foreach_get(ha);ha=ha.reshape((hh,hw,4))[:,:,0].copy()
lo,p98=np.percentile(ha,[2,98]);bpy.data.images.remove(hi)
def sampleheight(X,Y):
 U=(X/1.3+.33)%1;V=(Y/1.3+.43)%1;x=U*hw-.5;y=V*hh-.5;ix=np.floor(x).astype(int);iy=np.floor(y).astype(int);tx=x-ix;ty=y-iy
 return ha[iy%hh,ix%hw]*(1-tx)*(1-ty)+ha[iy%hh,(ix+1)%hw]*tx*(1-ty)+ha[(iy+1)%hh,ix%hw]*(1-tx)*ty+ha[(iy+1)%hh,(ix+1)%hw]*tx*ty
# Gentle asymmetric bank-side rise and very shallow source-sampled muddy relief.
nx,ny=120,100;X,Y=np.meshgrid(np.linspace(-w/2,w/2,nx+1),np.linspace(-l/2,l/2,ny+1),indexing='ij')
q=maskfield(X,Y);srcz=(sampleheight(X,Y)-(lo+p98)/2)/max(.01,p98-lo)
Z=.027*np.sin(1.9*X+.76*Y)+.018*np.cos(2.2*Y-.4*X)+.012*np.sin(4.2*Y+2*X)+.14*(1-q)+.017*srcz*q
Z+=.045*np.exp(-((X+1.25)/.52)**2-((Y+.2)/1.04)**2)
verts=[(float(X[i,j]),float(Y[i,j]),float(Z[i,j]))for i in range(nx+1)for j in range(ny+1)];faces=[];uv=[]
for i in range(nx):
 for j in range(ny):
  a=i*(ny+1)+j;faces.append((a,a+ny+1,a+ny+2,a+1));uv.extend([(i/nx,j/ny),((i+1)/nx,j/ny),((i+1)/nx,(j+1)/ny),(i/nx,(j+1)/ny)])
m=bpy.data.materials.new('Creek-edge art surface · CC0 wet mud and medium moss phase');m.use_nodes=True;n=m.node_tree.nodes;links=m.node_tree.links;bs=n.get('Principled BSDF')
group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
img={}
for k,linear in [('color',False),('normal',True),('arm',True)]:
 t=n.new('ShaderNodeTexImage');t.label='Source-derived '+k;t.image=bpy.data.images.load(str(tex/f'creek-edge-{k}.jpg'));t.image.colorspace_settings.name='Non-Color'if linear else 'sRGB';img[k]=t
links.new(img['color'].outputs['Color'],bs.inputs['Base Color']);nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=1.;links.new(img['normal'].outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],bs.inputs['Normal'])
sep=n.new('ShaderNodeSeparateColor');links.new(img['arm'].outputs['Color'],sep.inputs['Color']);links.new(sep.outputs['Green'],bs.inputs['Roughness']);links.new(sep.outputs['Blue'],bs.inputs['Metallic'])
oc=n.new('ShaderNodeGroup');oc.node_tree=group;links.new(sep.outputs['Red'],oc.inputs['Occlusion'])
mesh=bpy.data.meshes.new('Shared gradually raised textured path panel');mesh.from_pydata(verts,[],faces);mesh.materials.append(m);mesh.update();u=mesh.uv_layers.new(name='UVMap');u.data.foreach_set('uv',[v for a in uv for v in a])
for p in mesh.polygons:p.use_smooth=True
ground=bpy.data.objects.new('Wet creekside shoulder · 3.6 x 3.0m artistic swatch',mesh);model.objects.link(ground);bpy.context.view_layer.update()
bv=BVHTree.FromObject(ground,bpy.context.evaluated_depsgraph_get())
def gz(x,y):
 p,n,i,d=bv.ray_cast(Vector((x,y,1.5)),Vector((0,0,-1)),3);return p.z if p else None
# Open original authorized rock scans; normalize each source shape by its footprint, reduce excess triangles before sharing.
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(rocksrc));obs=sorted([x for x in bpy.data.objects if x not in before and x.type=='MESH'],key=lambda o:o.name)
assert len(obs)==6
variants=[];variants_stats=[]
for i,o in enumerate(obs):
 mm=o.data.copy();mm.transform(o.matrix_world);vv=[v.co.copy()for v in mm.vertices];mn=[min(x[k]for x in vv)for k in range(3)];mx=[max(x[k]for x in vv)for k in range(3)]
 scale=max(mx[0]-mn[0],mx[1]-mn[1]);cen=Vector(((mn[0]+mx[0])/2,(mn[1]+mx[1])/2,mn[2]));mm.transform(Matrix.Scale(1/scale,4)@Matrix.Translation(-cen))
 mm.calc_loop_triangles();source_count=len(mm.loop_triangles)
 tmp=bpy.data.objects.new('Temporary normalized source rock',mm);s.collection.objects.link(tmp);bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
 mod=tmp.modifiers.new('Static visual mesh simplification','DECIMATE');mod.ratio=min(1.,1900/source_count);mod.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=mod.name);mm=tmp.data
 zz=min(v.co.z for v in mm.vertices);mm.transform(Matrix.Translation((0,0,-zz)));mm.name=f'CC0 moss stone shape {i+1}'
 mm.calc_loop_triangles();variants_stats.append({'shape':i,'source_node':o.name,'source_triangles':source_count,'candidate_triangles':len(mm.loop_triangles)})
 variants.append(mm);bpy.data.objects.remove(tmp,do_unlink=True);bpy.data.objects.remove(o,do_unlink=True)
# Placed rocks use grounded contact: median lowest-band support location, slight embed.
placed=[]
for i,p in enumerate(positions):
 mm=variants[p['shape']];o=bpy.data.objects.new(f'Moss stone {i+1:02}',mm);model.objects.link(o);sc=p['length'];o.scale=(sc,sc,sc*(.72+.11*math.sin(i*1.7)));o.rotation_euler.z=p['angle']
 rm=Matrix.Rotation(p['angle'],3,'Z');zscale=o.scale.z
 vv=[v.co.copy()for v in mm.vertices];h=max(v.z for v in vv);support=[]
 for v in vv:
  if v.z>h*.23:continue
  q=rm@Vector((v.x*sc,v.y*sc,v.z*zscale));g=gz(p['x']+q.x,p['y']+q.y)
  if g is not None:support.append((g,q.z))
 assert support,p
 z=float(np.median([a-b for a,b in support]))-.009
 o.location=(p['x'],p['y'],z)
 clearance=[z+b-a for a,b in support]
 placed.append({'name':o.name,'shape':p['shape'],'length_m':sc,'position':list(o.location),'rotation_z':p['angle'],'min_root_clearance_m':float(min(clearance)),'median_root_clearance_m':float(np.median(clearance)),'support_samples':len(support)})
 assert min(clearance)<.005
# Export static geometry only. The normalized shapes share reusable meshes and original PBR maps.
bpy.ops.object.select_all(action='DESELECT')
for o in model.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'CreeksidePathEdge.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
# Warm, understated park daylight. No water, extra geography or background objects; camera frames only the material sample.
s.world=bpy.data.worlds.new('Soft outdoor neutral sky');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.72,.82,.94,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.47
def lamp(name,kind,loc,target,energy,color,size):
 d=bpy.data.lights.new(name,kind);d.energy=energy;d.color=color
 if kind=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);lights.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
lamp('Late summer soft sun','SUN',(-3,2,5),(0,0,0),1.65,(1,.93,.80),.09)
lamp('Sky reflection on wet mud','AREA',(1.0,1.0,1.75),(0,0,0),24,(.88,.94,1),1.45)
lamp('Soft side daylight','AREA',(-1.1,-.8,2.1),(0,0,0),15,(.94,.96,1),2.)
camD=bpy.data.cameras.new('Near and medium matched scene cameras');cam=bpy.data.objects.new('Near and medium matched scene cameras',camD);lights.objects.link(cam);s.camera=cam
def camera(loc,target,lens):cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camD.lens=lens
camera((.95,-.83,1.07),(-.31,-.1,.045),54)
s.view_settings.view_transform='AgX';s.view_settings.exposure=-.20;s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2
s.render.resolution_x=1080;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'CreeksidePathEdge-editable.blend'),compress=True)
mesh.calc_loop_triangles();count=0
for o in model.objects:o.data.calc_loop_triangles();count+=len(o.data.loop_triangles)
res={'ground_triangles':len(mesh.loop_triangles),'art_patch_dimensions_m':[w,l],'actual_height_range_m':[float(Z.min()),float(Z.max())],'height_source_2k_robust_range':list(map(float,[lo,p98])),'artistic_wet_relief_m':.017,'source_variants':variants_stats,'placements':placed,'mesh_objects':len(model.objects),'unique_mesh_data':len(set(o.data for o in model.objects)),'expanded_triangles':count,'ground_contact':'All instance bottom support sampled from actual BVH; mesh static contact not collision or physics. No water geometry.'}
(out/'geometry-and-contact.json').write_text(json.dumps(res,indent=2))
s.render.filepath=str(out/'01-near-path-edge.jpg');bpy.ops.render.render(write_still=True)
camera((1.30,-.85,2.40),(-.18,.07,.07),39);s.render.filepath=str(out/'02-medium-path-edge.jpg');bpy.ops.render.render(write_still=True)
