from pathlib import Path
import bpy,re,json,collections,hashlib,os
P=Path(__file__).resolve().parent;src=P/'work/VerdeCorner-Far.blend'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='b32cd0635a9f4b27193d12c5c2e95e33cc8a2dabc6c2be0f99a9969f50450ae7'
bpy.ops.wm.open_mainfile(filepath=str(src))
# Source is the original editable PA122 far asset. Select original polygon subset only; no geometry scale or regeneration.
# Established source box vertex order: bottom/top/front/right/back/left.
CF=[{0,3,2,1},{4,5,6,7},{0,1,5,4},{1,2,6,5},{2,3,7,6},{3,0,4,7}]
mode=int(os.environ.get('PA132_MODE','3'))
def choices(o):
 n=o.name;lo=n.lower();m=o.data
 if n=='Verde Corner sign':
  return 'sign_front',lambda f,g,i: all(m.vertices[k].co.z>.0029 for k in f.vertices)
 if re.match(r'^F\d+ deep windows - Graphite$',n) or ('shop window - Graphite' in n):
  # six original trims per opening: two vertical jambs, central mullion, low/high outer transom, interior transom.
  # Preserve outer 3D reveals. On internal slim bars remove hidden sides only.
  return 'glazing_internal_trim',lambda f,g,i: (i%6 not in (2,5) or g==2) if mode==1 else (i%6!=5 or g in (1,2))
 if re.match(r'^F\d+ deep windows - Dark inset$',n) or 'shop window - Dark inset' in n:
  return 'recess_hidden_back',lambda f,g,i:g==2
 if re.match(r'^F\d+ masonry piers - ',n):
  return 'masonry_hidden_caps_and_back',lambda f,g,i:g in (2,3,5)
 if re.match(r'^F\d+ window sill - ',n):
  # A proper projecting top and front remain. End faces of far sills retained in conservative mode 2.
  return 'sill_hidden_surfaces',lambda f,g,i:g in ((1,2) if mode in (1,3) else (1,2,3,5))
 if ('shifted loggia - Graphite' in n or 'chamfer balcony - Graphite' in n):
  # very slim lower rail posts, retain two perpendicular sides along frontage.
  return 'tiny_rail_inner_ends',lambda f,g,i:g in ((2,3) if mode in (1,3) else (2,3,5))
 if n=='Upper setback stanchions - Metal warm':
  return 'tiny_upper_stanchion',lambda f,g,i:g in ((2,3) if mode in (1,3) else (2,3,5))
 if n=='Roof screens - Pale zinc':
  # The existing slats are separate thin volumes. Preserve front, both visible sides, top; delete hidden backs/bottoms.
  # Their world axes vary by roof side, so keep all vertical faces (2..5) and top.
  return 'roof_screen_hidden_bottom',lambda f,g,i:g in (1,2,3,4,5)
 if ('sun hood - Green ceramic' in n or 'glossy vertical ceramic ribs - Green darker' in n):
  return 'small_sunhood_ends',lambda f,g,i:g in ((1,2,3,5) if mode in (1,3) else (0,1,2,3,5))
 return None,None
changes=[];kept=[]
def fp(o):
 m=o.data;uv=m.uv_layers.active
 data=[(tuple(round(x,7) for x in v.co),) for v in m.vertices]
 f=[(tuple(p.vertices),p.material_index,p.use_smooth,tuple(tuple(round(x,7) for x in uv.data[i].uv) for i in p.loop_indices) if uv else ()) for p in m.polygons]
 return hashlib.sha256(repr((data,f)).encode()).hexdigest()
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 n=o.name;old=o.data;rule,select=choices(o);prior=fp(o);nt=sum(len(f.vertices)-2 for f in old.polygons)
 if rule is None:
  kept.append(dict(name=n,triangles=nt,fingerprint=prior))
  continue
 if rule!='sign_front':assert len(old.vertices)%8==0,(n,len(old.vertices))
 take=[]
 for f in old.polygons:
  if rule=='sign_front':fidx,comp=0,0
  else:
   comp=min(f.vertices)//8;assert all(k//8==comp for k in f.vertices),(n,f.index)
   local={k-comp*8 for k in f.vertices};assert local in CF,(n,f.index,local)
   fidx=CF.index(local)
  if select(f,fidx,comp):take.append(f)
 if len(take)==len(old.polygons):
  kept.append(dict(name=n,triangles=nt,fingerprint=prior))
  continue
 assert take,(n,rule)
 used=sorted(set(k for f in take for k in f.vertices));idxmap={k:i for i,k in enumerate(used)}
 verts=[old.vertices[k].co.copy() for k in used];faces=[tuple(idxmap[k] for k in f.vertices) for f in take]
 # Copy original coordinates, per-loop UVs, material slots and smooth flags for retained polygons.
 uv_layers={uv.name:[tuple(uv.data[i].uv) for f in take for i in f.loop_indices] for uv in old.uv_layers}
 md=bpy.data.meshes.new(old.name+' Distant subset');md.from_pydata(verts,[],faces);md.update()
 for mat in old.materials:md.materials.append(mat)
 for f,g in zip(md.polygons,take):f.material_index=g.material_index;f.use_smooth=g.use_smooth
 for name,coords in uv_layers.items():
  uv=md.uv_layers.new(name=name);assert len(uv.data)==len(coords)
  for i,xy in enumerate(coords):uv.data[i].uv=xy
 o.data=md
 after=sum(len(f.vertices)-2 for f in md.polygons)
 changes.append(dict(name=n,rule=rule,oldTriangles=nt,newTriangles=after,removedTriangles=nt-after,oldFingerprint=prior,newFingerprint=fp(o)))
 # Zero geometry transformations; visible window polygons never targeted.
# Save fully editable isolated LOD2, then batch material groups exactly as previous PA122 export.
assert all(fp(bpy.data.objects[x['name']])==x['fingerprint'] for x in kept)
oldtotal=sum(x['triangles'] for x in kept)+sum(x['oldTriangles'] for x in changes);newtotal=sum(x['triangles'] for x in kept)+sum(x['newTriangles'] for x in changes)
assert oldtotal==41116
data={'mode':mode,'oldTriangleCount':oldtotal,'newTriangleCount':newtotal,'reductionPct':100*(1-newtotal/oldtotal),'unchangedGroups':kept,'changes':changes}
(P/'derivation.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(P/'VerdeCorner-Distant.blend'),compress=True)
for mat in list(bpy.data.materials):
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials)==1 and o.data.materials[0]==mat and not o.name.startswith('CC0') and o.name!='Verde Corner sign']
 if len(obs)>1:
  bpy.ops.object.select_all(action='DESELECT')
  for o in obs:o.select_set(True)
  bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name='VerdeCorner-Distant material group '+mat.name
bpy.ops.export_scene.gltf(filepath=str(P/'VerdeCorner-Distant.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
print('Old/New actual source triangles',oldtotal,newtotal,'reduction',data['reductionPct'])
