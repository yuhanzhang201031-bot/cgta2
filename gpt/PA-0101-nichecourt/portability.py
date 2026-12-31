from pathlib import Path
import bpy,hashlib,json,sys
P=Path(__file__).resolve().parent;path=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene
imgs=[i for i in bpy.data.images if i.source=='FILE'];assert len(imgs)==9 and all(i.packed_file for i in imgs)
assert not bpy.data.libraries
M=json.loads((P/'build-evidence.json').read_text())['lod_stats'];out={}
for lod in (0,1):
 c=bpy.data.collections['Niche Court '+('LOD0 near' if lod==0 else 'LOD1 distant')]
 oo=[o for o in c.objects if o.type=='MESH'];t=0
 for o in oo:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 assert len(oo)==M[str(lod)]['objects'] and t==M[str(lod)]['triangles']
 out[str(lod)]={'objects':len(oo),'triangles':t,'hide_render':c.hide_render}
assert not out['0']['hide_render'] and out['1']['hide_render']
(P/'portable-proof.json').write_text(json.dumps({'opened_from_other_directory':path.resolve().parent!=P.resolve(),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'embedded_image_count':len(imgs),'external_libraries':0,'editable_lod_collections':out},indent=2)+'\n')
