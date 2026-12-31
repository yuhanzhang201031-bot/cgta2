import bpy,json,struct,hashlib,math
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
report={'blender':bpy.app.version_string,'source_counts':json.loads((out/'mesh-record.json').read_text()),'scope':'civilian static scenic art; no geospatial data, game or deployment'}
def snap(which):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 p=out/('Northglass-Cape-deliver.blend' if which=='blend' else 'Northglass-Cape.glb')
 if which=='blend':bpy.ops.wm.open_mainfile(filepath=str(p))
 else:bpy.ops.import_scene.gltf(filepath=str(p))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==4
 count={}
 for o in obs:
  m=o.data;m.calc_loop_triangles();count[o.name]={'tris':len(m.loop_triangles),'verts':len(m.vertices),'bounds':[round(min((o.matrix_world@v.co)[i] for v in m.vertices),5) for i in range(3)]+[round(max((o.matrix_world@v.co)[i] for v in m.vertices),5) for i in range(3)]}
  assert all(math.isfinite(x) for so in count[o.name]['bounds'] for x in [so])
 im=[i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result'];assert all(i.packed_file and min(i.size)>0 for i in im)
 ret={'sha256':sha(p),'bytes':p.stat().st_size,'objects':count,'total_triangles':sum(x['tris'] for x in count.values()),'images_embedded':[(i.name,[*i.size]) for i in im]}
 if which=='blend':
  skies=json.loads((out/'sky-sources.json').read_text())['assets']
  identities={}
  for q in ('01-Daybreaks','02-Overcast'):
   n=next(n for n in bpy.data.worlds[q].node_tree.nodes if n.type=='TEX_ENVIRONMENT');h=hashlib.sha256(n.image.packed_file.data).hexdigest();a=next(a for a in skies if a['sha256']==h);identities[q]={'source':a['source'],'sha256':h}
  ret['sky_source_sha256_verified']=identities
 return ret
report['blend']=snap('blend');report['glb']=snap('glb')
# Export triangulates quads and may split UV seams; counts and scene extents should remain the same.
assert report['blend']['total_triangles']==report['glb']['total_triangles']
def extents(which):
 vals=[v['bounds'] for v in report[which]['objects'].values()];return [min(v[i] for v in vals) for i in range(3)]+[max(v[i] for v in vals) for i in range(3,6)]
assert max(abs(x-y) for x,y in zip(extents('blend'),extents('glb')))<.002
with open(out/'Northglass-Cape.glb','rb') as f:
 f.seek(12);n,t=struct.unpack('<II',f.read(8));j=json.loads(f.read(n))
 assert all('uri' not in a and 'bufferView' in a for a in j['images']) and all('uri' not in a for a in j['buffers'])
 assert 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[])
 sea=next(m for m in j['meshes'] if m['name'].startswith('Sea |'));assert 'COLOR_0' in sea['primitives'][0]['attributes']
 report['glb']['no_external_texture_or_buffer']=True;report['glb']['vertex_water_tint_exported']=True;report['glb']['no_draco']=True
(out/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print('QA PASS',report['blend']['total_triangles'],len(report['blend']['images_embedded']),len(report['glb']['images_embedded']))
