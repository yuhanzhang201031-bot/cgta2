from pathlib import Path
import bpy,json,struct,hashlib,numpy as np
R=Path(__file__).resolve().parent;S=R/'sources'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for manifest,k in [('原始素材SHA256.json','file'),('Heartbeat-原始素材SHA256.json','filename')]:
 for x in json.loads((R/manifest).read_text()):
  p=S/x[k]
  if not p.exists() and x.get('adopted') is False:continue
  assert p.stat().st_size==x['bytes'] and sha(p)==x['sha256']
def verts(o):return np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices])
def stat(p):
 b=p.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b);g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 assert not g.get('animations') and not g.get('cameras') and not g.get('skins') and all('uri' not in a for a in g['buffers']+g.get('images',[]))
 assert g['asset']['extras']['staticArtOnly'] and len(g.get('images',[]))>=5
 glass=next(m for m in g['materials'] if 'cool clear decorative glazing' in m['name']);assert glass['alphaMode']=='BLEND' and abs(glass['pbrMetallicRoughness']['baseColorFactor'][3]-.19)<.001
 assert any(m.get('normalTexture') for m in g['materials'] if 'tiled surface' in m['name'])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 count=0
 for o in obs:o.data.calc_loop_triangles();count+=len(o.data.loop_triangles)
 a=np.concatenate([verts(o) for o in obs]);return {'file':p.name,'bytes':len(b),'sha256':sha(p),'mesh_objects':len(obs),'triangles':count,'bbox':[a.min(0).tolist(),a.max(0).tolist()],'embedded_images':len(g['images']),'material_count':len(g['materials']),'glass_alpha_mode':glass['alphaMode'],'glass_alpha_factor':glass['pbrMetallicRoughness']['baseColorFactor'][3],'external_uris':0,'animations':0}
s=[stat(p) for p in sorted((R/'models').glob('*.glb'))];a,b=s;assert a['triangles']==23978 and b['triangles']==7210
assert max(abs(x-y) for aa,bb in zip(a['bbox'],b['bbox']) for x,y in zip(aa,bb))<.001
assert abs(a['bbox'][0][2])<.001
bpy.ops.wm.open_mainfile(filepath=str(R/'Mistline-Waiting-Hall-editable.blend'));bpy.context.view_layer.update()
images=[i for i in bpy.data.images if i.source=='FILE' and i.users];assert len(images)>=5 and all(i.packed_file for i in images)
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];box={o.name:(verts(o).min(0),verts(o).max(0)) for o in obs}
base=box['MISTLINE independent base at ground'];paver=box['Paved continuous frontage'];floor=box['Interior flush floor'];contacts=[]
for o in obs:
 if o.name.startswith('CC0 shelter-front pillar'):target=paver[1][2]
 elif o.name.startswith('CC0 adapted indoor waiting bench') or o.name.startswith('CC0 scaled entry doorframe'):target=floor[1][2]
 elif o.name.startswith('Side glazed reveal'):target=box[next(n for n in box if n.startswith('Side glazing sill '))][1][2]
 elif o.name.startswith('Tall front glazed bay'):target=box[next(n for n in box if n.startswith('Front glazed sill'))][1][2]
 else:continue
 lo=box[o.name][0];gap=float(lo[2]-target);assert -.005<=gap<=.006,(o.name,gap);contacts.append({'object':o.name,'visible_base_z':float(lo[2]),'support_or_sill_top_z':float(target),'static_visual_gap_m':gap})
assert len([x for x in contacts if x['object'].startswith('CC0')])==5
assert len(contacts)==17 and abs(base[0][2])<.001
result={'blender':bpy.app.version_string,'static_art_source':'Original assembly with actual licensed CC0 source modules, no real transport site','models':s,'lod_reduction_percent':round((1-b['triangles']/a['triangles'])*100,2),'editable':{'meshes':len(obs),'packed_images':len(images),'file':"Mistline-Waiting-Hall-editable.blend",'sha256':sha(R/'Mistline-Waiting-Hall-editable.blend')},'visual_contact_checks':contacts,'source_asset_presence':[o.name for o in obs if o.name.startswith('CC0')],'scope':'Static visual base/sill contact from editable source bounds; no real structure or navigation/transport physics, FPS or game use claim.'}
(R/'验证.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print('PASS',s,'contacts',len(contacts))
