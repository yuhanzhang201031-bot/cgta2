"""PA184 final static exterior-art study for the same wsparcie MIT fictional tower.
No real building engineering, interior plans, geography, game functionality or deployment.
"""
from pathlib import Path
import bpy,zipfile,json,hashlib,struct,math
from mathutils import Vector
from collections import defaultdict,Counter
P=Path(__file__).resolve().parent;O=P/'output';O.mkdir(exist_ok=True)
S=P.parent/'PA-182-MITSkyscraperRefine/PA182-MIT原塔裙楼外观独立可选精修.zip'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(S.read_bytes())=='5c67d0ea9293e32aefd54ea575610314460f1ac22fa0365e957c06648b874e90'
with zipfile.ZipFile(S)as z:
 assert z.testzip()is None
 raw=z.read('MITSkyscraper-Podium-Comparison.blend');assert raw==(P.parent/'PA-182-MITSkyscraperRefine/MITSkyscraper-Podium-Comparison.blend').read_bytes()
 tmp=P/'isolated-input.blend';tmp.write_bytes(raw)
 references=[]
 for n in ['rights/upstream-LICENSE','rights/upstream-README.md','rights/upstream-source-checksum.json','rights/upstream-SHA256SUMS.json']:
  b=z.read(n);dest=P/n;dest.parent.mkdir(exist_ok=True);dest.write_bytes(b);references.append({'member':n,'file':n,'bytes':len(b),'sha256':sha(b)})
(P/'dependency.json').write_text(json.dumps({'sourceArchive':str(S.relative_to(P.parent)),'sha256':sha(S.read_bytes()),'member':'MITSkyscraper-Podium-Comparison.blend','memberSHA':sha(raw),'exactRights':references},indent=2,ensure_ascii=False)+'\n')
bpy.ops.wm.open_mainfile(filepath=str(tmp),load_ui=False,use_scripts=False);tmp.unlink()
s=bpy.context.scene
assert not bpy.data.libraries and not any(x.source=='FILE'and not x.packed_file for x in bpy.data.images)
old=bpy.data.objects['Candidate source geometry only, material slot repaired'];older=bpy.data.objects['Original wsparcie default, no modifications']
skirt=[o for o in s.objects if o.type=='MESH' and o.name.startswith('PA182 | ')];assert len(skirt)==8
assert not old.hide_render and older.hide_render and all(not o.hide_render for o in skirt)
base=old.data;base.calc_loop_triangles();assert len(base.loop_triangles)==55440
T=old.matrix_world.copy()
def mesh_geom(m,include_mat=False):
 h=hashlib.sha256()
 for v in m.vertices:h.update(struct.pack('3f',*v.co))
 for po in m.polygons:
  h.update(struct.pack('I',len(po.vertices)));h.update(struct.pack('I'*len(po.vertices),*po.vertices))
  if include_mat:h.update(struct.pack('I',po.material_index))
 for uv in m.uv_layers:
  for v in uv.data:h.update(struct.pack('2f',*v.uv))
 return h.hexdigest()
def matfp(m):
 h=hashlib.sha256();h.update(m.name.encode())
 for n in m.node_tree.nodes:
  h.update(n.name.encode())
  for i in n.inputs:
   if hasattr(i,'default_value'):
    x=i.default_value
    try:y=list(x)
    except TypeError:y=x
    h.update(str(y).encode())
  if hasattr(n,'image')and n.image:h.update(n.image.name.encode())
 return h.hexdigest()
def obproof(obs):
 return [{'name':o.name,'meshSHA':mesh_geom(o.data,True),'matrix':[list(q)for q in o.matrix_world],'slots':[(x.material.name,matfp(x.material))if x.material else None for x in o.material_slots],'triangles':len(o.data.loop_triangles)}for o in sorted(obs,key=lambda x:x.name)]
base_fp=mesh_geom(base);base_old_fp=mesh_geom(base,True);prior_skirt=obproof(skirt);old_slots=[x.name if x else None for x in base.materials]
fin=base.copy();fin.name='PA184 | source geometry intact, selected material indices changed'
finobj=bpy.data.objects.new('PA184 | finished upper exterior candidate',fin);s.collection.objects.link(finobj);finobj.matrix_world=T;finobj.hide_render=True
# Original authored neutral art colors, no external textures, no real glass optical claims.
def mat(name,c,r,metal=0,em=0):
 m=bpy.data.materials.new('PA184 | '+name);m.use_nodes=True;m.diffuse_color=(*c,1);pr=m.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=metal;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=em
 return m
M={
 'steel':mat('Soft graphite exterior frame',(.085,.098,.105),.49,.32),
 'steel_low':mat('Warm charcoal lower frame',(.115,.122,.123),.47,.25),
 'glass_a':mat('Muted blue gray glazing',(.105,.169,.192),.29,.24),
 'glass_b':mat('Soft sky gray glazing',(.182,.229,.248),.25,.20),
 'glass_c':mat('Muted shadow glazing',(.077,.110,.127),.36,.18),
 'glass_w':mat('Sparse warm abstract window',(.42,.30,.17),.39,.10,.18),
 'stone':mat('Warm pale canopy stone',(.45,.405,.335),.65),
 'trim':mat('Quiet bronze ornament edge',(.26,.205,.13),.40,.48),
 'roof':mat('Rooftop weathered soft graphite',(.23,.26,.27),.68,.16),
 'roof_lighter':mat('Pale rooftop equipment cap',(.48,.49,.47),.49,.24),
 'roof_dark':mat('Dark abstract vent relief',(.058,.079,.087),.66,.12),
 'entry_glass':mat('Recessed reflective entry ornament',(.11,.18,.20),.27,.22),
 'welcome':mat('Warm decorative canopy accent',(.80,.58,.31),.45,.00,.45),
}
idx={}
for k in ['steel','steel_low','glass_a','glass_b','glass_c','glass_w']:
 fin.materials.append(M[k]);idx[k]=len(fin.materials)-1
changes=Counter();warm_indices=[];source_changes=[]
for po in fin.polygons:
 oldidx=po.material_index;name=old_slots[oldidx];c=T@po.center;n=T.to_3x3()@po.normal
 k=None
 if name=='metal_medium' and c.z>.52:k='steel' if c.z>29 else 'steel_low'
 elif name=='glass':
  # Stable intentional glazing groups, not real occupancy or physical model.
  row=int(math.floor((c.z+2.1)/2.5));axis=c.x if abs(n.y)>=abs(n.x)else c.y;col=int(math.floor((axis+16)/3));side=int(abs(n.x)>.5)+2*int((n.x+n.y)>0)
  seed=(row*17+col*31+side*11)%97
  if c.z>5 and seed in (4,32,73):k='glass_w';warm_indices.append(po.index)
  elif (row//4+col//3+side)%5==0:k='glass_b'
  elif(seed%11 in (0,1)):k='glass_c'
  else:k='glass_a'
 if k:
  po.material_index=idx[k];changes[(name,k)]+=1;source_changes.append({'face':po.index,'originalIndex':oldidx,'newIndex':idx[k]})
assert mesh_geom(fin)==base_fp and mesh_geom(base,True)==base_old_fp
# Independent decorative roof and recessed entry outward-only geometry; no internal plan.
col=bpy.data.collections.new('PA184 | optional roof and entry ornamental geometry');s.collection.children.link(col)
G=defaultdict(lambda:[[],[]])
def box(g,k,x,y,z,w,d,h):
 a,b=G[(g,k)];i=len(a);a.extend([(x+u*w/2,y+v*d/2,z+t*h/2)for t in[-1,1]for u,v in[(-1,-1),(1,-1),(1,1),(-1,1)]])
 b.extend(tuple(i+j for j in p)for p in[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
# Roof plane actual source top 111.7, original parapet top 114; visual ornaments beneath crown.
z=111.70
for x,y,w,d,h in [(-4.7,2.3,5.7,4.5,1.62),(4.9,-2.7,4.3,3.3,1.45)]:
 box('roof','roof',x,y,z+h/2,w,d,h)
 box('roof','roof_lighter',x,y,z+h+.07,w+.17,d+.17,.14)
 # Decorative dark panel and relief louvers on its exposed simple surface only.
 for dy in [-1,1]:
  box('roof','roof_dark',x,y+dy*(d/2+.025),z+.78,w-.64,.05,.92)
  for k in range(8):
   xx=x-(w-.72)*.5+(w-.72)*k/7
   box('roof','roof_lighter',xx,y+dy*(d/2+.065),z+.78,.06,.12,.88)
 for dx in [-1,1]:
  box('roof','roof_dark',x+dx*(w/2+.025),y,z+.78,.07,d-.73,.90)
  for j in range(5):
   yy=y-(d-.82)/2+(d-.82)*j/4;box('roof','roof_lighter',x+dx*(w/2+.075),yy,z+.78,.12,.063,.87)
# Small shallow caps and side screen as art silhouette, no operational detail.
for x,y in [(-6.9,-4.5),(6.9,4.6)]:
 box('roof','roof',x,y,z+.39,1.7,1.05,.78)
 box('roof','roof_lighter',x,y,z+.84,1.85,1.18,.12)
 for i in range(5):box('roof','roof_dark',x-.61+i*.305,y-.54,z+.42,.105,.035,.48)
# Recessed entrance visual ornament at existing source opening x±3 / y=-15..-14.
for x in [-2.25,-.75,.75,2.25]:
 box('entry','entry_glass',x,-14.16,-.76,1.43,.06,2.32)
for x in [-2.96,-1.50,0,1.50,2.96]:
 box('entry','trim',x,-14.27,-.76,.065,.135,2.38)
for z0 in [-1.95,.43]:
 box('entry','trim',0,-14.26,z0,5.95,.14,.072)
# Warm decorative handles/strip, no functional room or entry logic.
for x in [-.43,.43]:box('entry','trim',x,-14.31,-.87,.065,.105,.37)
# shallow cantilever sign-less over-door rain ornament, original glass not occluded.
box('entry','steel_low',0,-15.86,.76,6.66,2.11,.16)
box('entry','stone',0,-15.86,.87,6.78,2.20,.11)
box('entry','trim',0,-16.96,.785,6.72,.065,.19)
box('entry','welcome',0,-16.45,.645,5.82,.11,.035)
for x in [-3.29,3.29]:box('entry','trim',x,-15.82,.54,.09,1.96,.07)
newobs=[]
for (group,k),(v,f)in sorted(G.items()):
 m=bpy.data.meshes.new('PA184 | '+group+' | '+k);m.from_pydata(v,[],f);m.update();m.materials.append(M[k]);m.calc_loop_triangles();ob=bpy.data.objects.new(m.name,m);col.objects.link(ob);ob.hide_render=True;newobs.append(ob)
added=sum(len(o.data.loop_triangles)for o in newobs);assert added<4500
# Verify prior skirt exact, all prior source geometry intact.
assert obproof(skirt)==prior_skirt and mesh_geom(fin)==base_fp and mesh_geom(base,True)==base_old_fp
# Same existing PA182 lighting/camera for full-view; add two independent fixed detail camera poses.
cam=s.camera;cd=cam.data
key=bpy.data.lights['Gallery diagonal key'];fill=bpy.data.lights['Cool side fill'];bg=s.world.node_tree.nodes.get('Background')
day={'key':key.energy,'fill':fill.energy,'keyColor':list(key.color),'fillColor':list(fill.color),'worldColor':list(bg.inputs[0].default_value),'worldStrength':bg.inputs['Strength'].default_value,'exposure':s.view_settings.exposure}
for o in skirt:o.pass_index=5
old.pass_index=1;finobj.pass_index=1
for o in newobs:o.pass_index=2
s.cycles.samples=24;s.cycles.seed=182;s.cycles.use_denoising=False;s.render.image_settings.file_format='PNG';s.render.resolution_percentage=100
cams=[('wide-day',(180,-210,145),(0,0,53),145,(840,850),False),('entry-day',(39,-75,18),(0,-14,3.0),31,(1040,760),False),('roof-day',(58,-83,152),(0,0,112),38,(760,650),False),('wide-dusk',(180,-210,145),(0,0,53),145,(840,850),True)]
records=[]
def switch(on):
 old.hide_render=on;finobj.hide_render=not on
 for o in newobs:o.hide_render=not on
 for o in skirt:o.hide_render=False
 older.hide_render=True;bpy.context.view_layer.update()
def lighting(night):
 if night:
  key.energy=.20;key.color=(1,.67,.42);fill.energy=.08;fill.color=(.58,.72,1);bg.inputs[0].default_value=(.16,.21,.36,1);bg.inputs['Strength'].default_value=.25;s.view_settings.exposure=.48
 else:
  key.energy=day['key'];key.color=day['keyColor'];fill.energy=day['fill'];fill.color=day['fillColor'];bg.inputs[0].default_value=day['worldColor'];bg.inputs['Strength'].default_value=day['worldStrength'];s.view_settings.exposure=day['exposure']
def render(params,use):
 name,loc,tar,scale,wh,night=params;kind='candidate'if use else'original';cam.location=loc;cam.rotation_euler=(Vector(tar)-cam.location).to_track_quat('-Z','Y').to_euler();cd.type='ORTHO';cd.ortho_scale=scale;s.render.resolution_x,s.render.resolution_y=wh;switch(use);lighting(night)
 stem=name+'-'+kind;s.use_nodes=night
 if night:
  layer=s.view_layers[0];layer.use_pass_emit=True;layer.use_pass_object_index=True
  t=s.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');out=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs['Image'],out.inputs[0])
  e=t.nodes.new('CompositorNodeOutputFile');e.base_path=str(O);e.file_slots[0].path=stem+'-emit-';e.format.file_format='PNG';t.links.new(rl.outputs['Emit'],e.inputs[0])
  for index,k in [(5,'existing-skirt'),(1,'main'),(2,'new-ornament')]:
   n=t.nodes.new('CompositorNodeIDMask');n.index=index;n.use_antialiasing=True;t.links.new(rl.outputs['IndexOB'],n.inputs['ID value']);fo=t.nodes.new('CompositorNodeOutputFile');fo.base_path=str(O);fo.file_slots[0].path=stem+'-id-'+k+'-';fo.format.file_format='PNG';fo.format.color_mode='BW';t.links.new(n.outputs['Alpha'],fo.inputs[0])
 s.render.filepath=str(O/(stem+'.png'));bpy.ops.render.render(write_still=True)
 records.append({'file':stem+'.png','sameCameraMatrix':[list(x)for x in cam.matrix_world],'orthoScale':cd.ortho_scale,'resolution':wh,'night':night,'sha256':sha((O/(stem+'.png')).read_bytes())})
for param in cams:render(param,False);render(param,True)
switch(False);assert not old.hide_render and finobj.hide_render and all(o.hide_render for o in newobs);assert mesh_geom(base,True)==base_old_fp and obproof(skirt)==prior_skirt
switch(True);assert mesh_geom(fin)==base_fp
# Export only revised source/building geometry and preserved PA182 skirt.
bpy.ops.object.select_all(action='DESELECT')
for ob in [finobj]+skirt+newobs:ob.select_set(True)
bpy.context.view_layer.objects.active=finobj
bpy.ops.export_scene.gltf(filepath=str(P/'MITSkyscraper-Exterior-Candidate.glb'),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_animations=False)
# Independent static editable scene, old PA182 base still available for reversible material switch.
bpy.data.objects.remove(older,do_unlink=True);bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
s.use_nodes=False;lighting(False);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/'MITSkyscraper-Exterior-Comparison.blend'),compress=True)
assert sha(S.read_bytes())=='5c67d0ea9293e32aefd54ea575610314460f1ac22fa0365e957c06648b874e90'
proof={'scope':'Static imaginary civilian exterior art only. Same PA180 original building identity; no interior, actual design calculations, map or game.','sourceArchiveSHA':sha(S.read_bytes()),'baseGeometryWithoutMaterialSHAOriginalAndNew':base_fp,'originalBaseGeometryAndMaterialFingerprintUnchanged':base_old_fp,'originalBaseGeometryTriangles':55440,'baseShapeUVAndTopologyUnchanged':True,'existingPA182SkirtProofUnchanged':prior_skirt,'existingSkirtTriangles':14176,'newDecorationTriangles':added,'newDecorationMeshes':len(newobs),'changedMaterialFaces':[{'from':a,'to':b,'faces':n}for (a,b),n in sorted(changes.items())],'changedMaterialFaceTotal':len(source_changes),'newWarmWindowArtFaces':len(warm_indices),'newWarmIndices':warm_indices,'reversibleSwitchVerified':True,'sourceArchiveUnchanged':True,'renderRecords':records,'sourceMaterialIndexChanges':source_changes}
(O/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print('PA184',{'addedTriangles':added,'materialChangedFaces':len(source_changes),'warmPanels':len(warm_indices),'newObjects':len(newobs)})
