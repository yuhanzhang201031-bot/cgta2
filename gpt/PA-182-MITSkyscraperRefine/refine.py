"""PA182 one independent decorative facade revision of wsparcie MIT artwork.
No real site, room plan, actual engineering, game or map. Original source read-only.
"""
from pathlib import Path
import bpy,hashlib,zipfile,json,struct,math,random
from mathutils import Vector
import numpy as np
P=Path(__file__).resolve().parent;O=P/'output';O.mkdir(exist_ok=True)
source=P.parent/'PA-180-office-source-search/private-source/procedural_buildings.blend';sourceSHA='f1065b76b6bfa97a6d958e2fd8e67368765ee0bb0d74d7964b595fcb3a902acc'
assert hashlib.sha256(source.read_bytes()).hexdigest()==sourceSHA
bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False);up=bpy.context.scene
assert not bpy.data.libraries and not any(x.source=='FILE'and not x.packed_file for x in bpy.data.images) and not any(x.use_module for x in bpy.data.texts)and not any(o.animation_data and o.animation_data.drivers for o in bpy.data.objects)
src=bpy.data.objects['skyscraper'];dg=bpy.context.evaluated_depsgraph_get();ev=src.evaluated_get(dg);base=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg);base.calc_loop_triangles();assert len(base.loop_triangles)==55440
T=ev.matrix_world.copy()
def sha_mesh(m):
 h=hashlib.sha256()
 for v in m.vertices:h.update(struct.pack('3f',*v.co))
 for p in m.polygons:h.update(struct.pack('II',len(p.vertices),p.material_index));h.update(struct.pack('I'*len(p.vertices),*p.vertices))
 for uv in m.uv_layers:
  for d in uv.data:h.update(struct.pack('2f',*d.uv))
 return h.hexdigest()
base_fingerprint=sha_mesh(base);candidate=base.copy();candidate.name='PA182 | source evaluated geometry, optional missing material repaired'
missing=[p.index for p in base.polygons if p.material_index>=len(base.materials)or base.materials[p.material_index]is None]
assert len(missing)==368 and sum(len(base.polygons[i].vertices)-2 for i in missing)==736
slots=[ma.name if ma else None for ma in base.materials];assert slots==['glass','metal_medium','parget_dark','metal_light',None]
stage=bpy.data.scenes.new('PA182 | static civilian tower visual comparison');bpy.context.window.scene=stage
original=bpy.data.objects.new('Original wsparcie default, no modifications',base);stage.collection.objects.link(original);original.matrix_world=T
rev=bpy.data.objects.new('Candidate source geometry only, material slot repaired',candidate);stage.collection.objects.link(rev);rev.matrix_world=T;rev.hide_render=True
detailcol=bpy.data.collections.new('PA182 | removable podium decorative façade');stage.collection.children.link(detailcol)
# All newly added materials are original procedural art, no external images.
def material(name,c,r,metal=0,em=0,noise=False):
 m=bpy.data.materials.new('PA182 | '+name);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=r
 p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
 if noise:
  n=192;rng=np.random.default_rng(182);yy,xx=np.mgrid[0:n,0:n];grain=rng.normal(0,.019,(n,n))+.016*np.sin(xx*math.tau/37)*np.cos(yy*math.tau/29)+.012*np.cos(xx*math.tau/14+yy*math.tau/33)
  arr=np.ones((n,n,4),dtype=np.float32)
  for k,b in enumerate(c):arr[:,:,k]=np.clip(b*(1+grain),0,1)
  im=bpy.data.images.new('PA182 original subtle stone pigment',width=n,height=n);im.pixels.foreach_set(arr.ravel());im.pack();tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
 return m
fixed=material('Missing faces only - graphite stone',(.255,.268,.285),.72)
candidate.materials[4]=fixed;assert sha_mesh(candidate)==base_fingerprint
M={
 'stone':material('Quiet sandstone rainscreen',(.38,.355,.31),.68,noise=True),
 'stone_b':material('Muted ash stone accent',(.29,.31,.315),.70),
 'frame':material('Smoked bronze glazing edges',(.112,.104,.087),.42,.42),
 'reveal':material('Deep gray window reveal',(.065,.079,.079),.64),
 'glass_0':material('Cloud gray-blue glazed art',(.105,.18,.20),.24,.23),
 'glass_1':material('Subdued blue gray glazed art',(.083,.144,.17),.30,.25),
 'glass_2':material('Neutral warm sky glazed art',(.16,.21,.215),.25,.2),
 'glass_w':material('Abstract warm backing glazing',(.39,.285,.154),.4,.12,.12),
}
from collections import defaultdict
G=defaultdict(lambda:[[],[]])
def poly(k,points):
 v,f=G[k];i=len(v);v.extend([tuple(x)for x in points]);f.append(tuple(range(i,i+len(points))))
def make_box(k,c,u,n,z,w,d,h):
 V=Vector((0,0,1));vs=[c+u*(i*w/2)+n*(j*d/2)+V*(z+k*h/2)for k in [-1,1]for i,j in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 for fs in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:poly(k,[vs[i]for i in fs])
# Exact local model-side bounds from currently unassigned source faces, not real site data.
wverts=[T@v.co for v in base.vertices];wings=[]
for i in missing:
 p=base.polygons[i];v=[wverts[k]for k in p.vertices];b=[[min(k[d]for k in v)for d in range(3)],[max(k[d]for k in v)for d in range(3)]]
 if abs(abs(b[0][0])-21)<1e-4 and abs(b[1][0]-b[0][0])<1e-4 and b[1][2]>20 and b[0][2]>-2.01:wings.append({'sourceFaceIndex':i,'bounds':b,'side':1 if b[0][0]>0 else -1})
assert len(wings)==8
rng=random.Random(182);facade_records=[]
def panel(a,u,n,width,lo,hi,bays,wi,side):
 a=Vector(a);u=Vector(u);n=Vector(n);z0=lo+.23;z1=hi-.24;F=11;step=(z1-z0)/F;wid=width/bays;count=0
 def vs(x,z,d):return a+u*x+Vector((0,0,z))+n*d
 def quad(x0,x1,z0,z1,d):return [vs(x0,z0,d),vs(x1,z0,d),vs(x1,z1,d),vs(x0,z1,d)]
 def ring(k,outer,inner):
  for i in range(4):j=(i+1)%4;poly(k,[outer[i],outer[j],inner[j],inner[i]])
 for iz in range(F):
  b=z0+iz*step;t=b+step-.034
  for ix in range(bays):
   l=-width*.5+ix*wid+.025;r=-width*.5+(ix+1)*wid-.025
   # Vertical window proportions vary slightly for podium base via color and sill, not layout.
   padx=.24 if bays==1 else .36;bottom=b+.47 if iz>0 else b+.20;top=t-.34
   outer=quad(l,r,b,t,.205);rim=quad(l+padx,r-padx,bottom,top,.205)
   ring('stone_b' if iz==0 or (iz+wi)%6==0 else 'stone',outer,rim)
   metal0=quad(l+padx+.065,r-padx-.065,bottom+.065,top-.065,.18);ring('frame',rim,metal0)
   inset=quad(l+padx+.10,r-padx-.10,bottom+.10,top-.10,.05);ring('reveal',metal0,inset)
   k='glass_w' if (wi*11+iz*7+ix*3+side)%17==0 else 'glass_'+str((iz*3+wi+ix)%3)
   poly(k,inset)
   # True slim mullion stands ahead of inset pane, not texture. Three visible longitudinal faces only.
   mid=(l+r)/2;bw=.034 if bays==1 else .055
   poly('frame',[vs(mid-bw,bottom+.08,.13),vs(mid+bw,bottom+.08,.13),vs(mid+bw,top-.08,.13),vs(mid-bw,top-.08,.13)])
   for x,direction in [(mid-bw,-1),(mid+bw,1)]:
    poly('frame',[vs(x,bottom+.08,.054),vs(x,bottom+.08,.13),vs(x,top-.08,.13),vs(x,top-.08,.054)])
   count+=1
 # Shallow cap over upper cladding ring on each outer decorative face.
 poly('frame',[vs(-width*.5,z1,.04),vs(width*.5,z1,.04),vs(width*.5,z1,.29),vs(-width*.5,z1,.29)])
 poly('frame',[vs(-width*.5,z1-.075,.29),vs(width*.5,z1-.075,.29),vs(width*.5,z1,.29),vs(-width*.5,z1,.29)])
 facade_records.append({'wing':wi,'side':side,'windows':count,'outwardArtRange':[.05,.29]})
for wi,w in enumerate(wings):
 b=w['bounds'];sg=w['side'];y0,y1=b[0][1],b[1][1];lo,hi=b[0][2],b[1][2];x=sg*21.;yc=(y0+y1)/2
 # Original side wing's three outer sides; only visual overlay, no change of its volume or actual room.
 panel((x,yc,0),(0,sg,0),(sg,0,0),y1-y0-.13,lo,hi,1,wi,0)
 xc=sg*16.5
 panel((xc,y0,0),(1,0,0),(0,-1,0),8.86,lo,hi,2,wi,1)
 panel((xc,y1,0),(-1,0,0),(0,1,0),8.86,lo,hi,2,wi,2)
# Batch by art material and use true UV projection for the procedurally created stone swatch.
objs=[]
for k,(v,f)in sorted(G.items()):
 m=bpy.data.meshes.new('PA182 | '+k);m.from_pydata(v,[],f);m.update();m.materials.append(M[k]);uv=m.uv_layers.new(name='Facade pigment')
 for p in m.polygons:
  d=max(range(3),key=lambda i:abs(p.normal[i]));a,b=[i for i in range(3)if i!=d]
  for l in p.loop_indices:
   co=m.vertices[m.loops[l].vertex_index].co;uv.data[l].uv=(co[a]/2.5,co[b]/2.5)
 ob=bpy.data.objects.new(m.name,m);detailcol.objects.link(ob);ob.hide_render=True;m.calc_loop_triangles();objs.append(ob)
tris=sum(len(ob.data.loop_triangles)for ob in objs);print('PA182 optional relief triangle count',tris,'glass panel art bays',sum(x['windows']for x in facade_records));assert tris<=17000
# Source static original unchanged: material-index/UV/position footprint remains exact.
assert sha_mesh(base)==base_fingerprint and sha_mesh(candidate)==base_fingerprint and [m.name if m else None for m in candidate.materials[:4]]==slots[:4]
def light(n,e,c,rot):
 d=bpy.data.lights.new(n,'SUN');d.energy=e;d.color=c;d.angle=math.radians(12);ob=bpy.data.objects.new(n,d);stage.collection.objects.link(ob);ob.rotation_euler=tuple(math.radians(x)for x in rot)
world=bpy.data.worlds.new('PA182 gallery daylight');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.43,.53,.68,1);world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.64;stage.world=world
light('Gallery diagonal key',2.6,(1,.94,.85),(29,-27,-35));light('Cool side fill',.35,(.68,.82,1),(61,30,120))
cd=bpy.data.cameras.new('PA182 fixed art camera');cam=bpy.data.objects.new('PA182 fixed art camera',cd);stage.collection.objects.link(cam);stage.camera=cam;cd.type='ORTHO'
cams=[('far',(180,-210,145),(0,0,53),145,(840,850)),('near',(92,-132,38),(0,0,16),53,(1120,820))]
stage.render.engine='CYCLES';stage.cycles.samples=24;stage.cycles.seed=182;stage.cycles.use_denoising=False
stage.render.resolution_percentage=100;stage.render.image_settings.file_format='PNG';stage.view_settings.view_transform='AgX';stage.view_settings.look='AgX - Medium High Contrast'
records=[]
def switch(use):
 original.hide_render=use;rev.hide_render=not use
 for ob in objs:ob.hide_render=not use
 bpy.context.view_layer.update()
def render(kind,params,use):
 name,loc,target,scale,wh=params;cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cd.ortho_scale=scale;stage.render.resolution_x,stage.render.resolution_y=wh
 switch(use);filename=f'{name}-{kind}.png';stage.render.filepath=str(O/filename);bpy.ops.render.render(write_still=True)
 records.append({'name':filename,'cameraMatrix':[list(x)for x in cam.matrix_world],'orthoscale':cd.ortho_scale,'resolution':wh,'sha256':hashlib.sha256((O/filename).read_bytes()).hexdigest()})
for param in cams:render('original',param,False);render('candidate',param,True)
switch(False);assert sha_mesh(base)==base_fingerprint and sha_mesh(candidate)==base_fingerprint and original.hide_render is False and rev.hide_render and all(ob.hide_render for ob in objs)
switch(True)
# Only optional candidate model, source evaluated geometry + independent relief, no stage/light/camera.
bpy.ops.object.select_all(action='DESELECT');rev.select_set(True)
for ob in objs:ob.select_set(True)
bpy.context.view_layer.objects.active=rev
bpy.ops.export_scene.gltf(filepath=str(P/'MITSkyscraper-Podium-Candidate.glb'),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False)
# Editable source only this static comparison scene, original hidden source snapshot available for reversible switch.
bpy.data.scenes.remove(up);bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/'MITSkyscraper-Podium-Comparison.blend'),compress=True)
assert hashlib.sha256(source.read_bytes()).hexdigest()==sourceSHA
proof={'sourceSHA':sourceSHA,'sourceOriginalAuthor':'wsparcie, 2025, MIT','baseGeometryFingerprintOriginalAndCandidate':base_fingerprint,'originalMaterialSlots':slots,'candidateMaterialSlots':[m.name if m else None for m in candidate.materials],'originalTriangles':55440,'sourceUVVertexFaceIndicesUnchanged':True,'originalAssignedMaterialsPreserved':True,'sourceMissingFacesRepaired':len(missing),'sourceMissingTrianglesRepaired':736,'podiumWings':wings,'actualFacadeDecorativeArtBays':sum(x['windows']for x in facade_records),'facadeRecords':facade_records,'detailTriangles':tris,'optionalDetailMeshes':len(objs),'reversibleSwitchVerified':True,'originalFileUnchanged':True,'renderRecords':records,'scope':'Single decorative building source derivative, no real building/room/engineering, game or map. Original default geometry and identity preserved. No new model identity.'}
(O/'geometry-and-render-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
