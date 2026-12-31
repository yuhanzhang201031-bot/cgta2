from pathlib import Path
import bpy,struct,json,hashlib,collections
from mathutils import Vector
R=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(R/'sources/barril_chuva.glb')=='f2017ffc51eb9f782dc866350fe98f6b3caba00c18b23a428e550d41f842c0fe'
assert sha(R/'sources/cerca_madeira.glb')=='46adfd08f9b96cd966c817eb0b5c3adda31d72030d6479f4d0e53d7f6de47e99'
def bbox(obs):
 points=[o.matrix_world@Vector(p) for o in obs for p in o.bound_box]
 return [[min(p[i] for p in points) for i in range(3)],[max(p[i] for p in points) for i in range(3)]]
def stats(p):
 d=p.read_bytes();g=json.loads(d[20:20+struct.unpack_from('<I',d,12)[0]])
 assert d[:4]==b'glTF' and struct.unpack_from('<I',d,8)[0]==len(d)
 assert all('uri' not in c for c in g['buffers']+g.get('images',[]))
 assert not g.get('animations') and not g.get('cameras')
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];groups={k:[o for o in obs if o.name.startswith(k)] for k in ['A ·','B ·','C ·','Street','CC0']}
 assert all(len(ls)>0 for ls in groups.values());assert sum(map(len,groups.values()))==len(obs)
 out={}
 for n,ls in groups.items():
  tri=0
  for o in ls:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
  out[n]={'objects':len(ls),'triangles':tri,'bbox':bbox(ls)}
  if n in ['A ·','B ·','C ·']:
   for key in ['True depth wall','Glass recessed','Shutter','roof underlay','ridge cap','gable bargeboard']:assert any(key.lower() in o.name.lower() for o in ls),(n,key)
 bb=bbox(obs)
 # Matched static window pane and flower-trough locations. Use world vertex
 # multisets quantized to 0.0001m, sorted by source material/house.
 panes=collections.Counter();boxes=collections.Counter()
 for o in obs:
  if 'Glass recessed' in o.name or 'Flower box' in o.name:
   target=panes if 'Glass recessed' in o.name else boxes
   for v in o.data.vertices:target[(o.name[:3],o.data.materials[0].name,*[round(q,4) for q in o.matrix_world@v.co])]+=1
 helpers={'window_pane_vertex_signature':hashlib.sha256(repr(sorted(panes.items())).encode()).hexdigest(),'window_pane_vertices':sum(panes.values()),'flower_trough_vertex_signature':hashlib.sha256(repr(sorted(boxes.items())).encode()).hexdigest()}
 return {'decoration_signatures':helpers,'bytes':len(d),'sha256':sha(p),'mesh_objects':len(obs),'triangles':sum(v['triangles'] for v in out.values()),'embedded_images':len(g.get('images',[])),'embedded_buffers':len(g['buffers']),'external_uris':0,'material_count':len(g['materials']),'bounds':bb,'groups':out}
a=stats(R/'Alpine-Lane-near.glb');b=stats(R/'Alpine-Lane-far.glb')
assert b['triangles']<a['triangles']*.6
assert a['decoration_signatures']==b['decoration_signatures'],(a['decoration_signatures'],b['decoration_signatures'])
diff={n:max(abs(i-j) for A,B in zip(a['groups'][n]['bbox'],b['groups'][n]['bbox']) for i,j in zip(A,B)) for n in ('A ·','B ·','C ·')}
assert max(diff.values())<.24,diff
# Pair of imported roofs, nominal separations between three discrete house shells.
for n,k in [('A ·','B ·'),('B ·','C ·')]:
 aa=a['groups'][n]['bbox'];bb=a['groups'][k]['bbox'];assert bb[0][0]>aa[1][0]+.20,(n,k,aa,bb)
bpy.ops.wm.open_mainfile(filepath=str(R/'Alpine-Lane.blend'));S=bpy.context.scene
imgs=[I for I in bpy.data.images if I.users and I.source=='FILE'];assert all(I.packed_file for I in imgs)
assert len(S.timeline_markers)==2;S.frame_set(1);e1=bpy.data.lights['Afternoon sun'].energy;S.frame_set(2);e2=bpy.data.lights['Afternoon sun'].energy;assert e1>e2
out={'blender':bpy.app.version_string,'near':a,'far':b,'house_bounds_max_deltas_m':diff,'near_far_pane_and_flower_trough_material_world_vertices_match':True,'triangle_reduction_percent':round(100*(1-b['triangles']/a['triangles']),2),'editable_pack_images':len(imgs),'timeline_lighting':{'day_sun':e1,'evening_sun':e2},'third_party_small_props':['barril_chuva','cerca_madeira'],'game_integration_tested':False,'runtime_performance_tested':False}
(R/'verification.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(out)
