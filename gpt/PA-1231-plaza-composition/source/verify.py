"""Independent re-open checks for the packed scene and exact frame lighting presets."""
import bpy,json,hashlib,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
meta=json.loads((root/'composition-check.json').read_text());expected=json.loads((root/'light-presets.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(root/'Amber-Court.blend'));s=bpy.context.scene
frames={}
for fr,key in [(1,'day'),(2,'evening')]:
 s.frame_set(fr);ok=True
 for n,v in expected[key]['lights'].items():
  d=bpy.data.lights[n];assert abs(d.energy-v['energy'])<.005 and max(abs(a-b) for a,b in zip(d.color,v['color']))<.0001
  if 'shadow_soft_size' in v:assert abs(d.shadow_soft_size-v['shadow_soft_size'])<.0001
 bg=s.world.node_tree.nodes['Background'];assert abs(bg.inputs['Strength'].default_value-expected[key]['world']['Strength'])<.0001
 for n,v in expected[key]['emission'].items():
  p=bpy.data.materials[n].node_tree.nodes.get('Principled BSDF');assert abs(p.inputs['Emission Strength'].default_value-v['strength'])<.0001
 frames[str(fr)]={'key':key,'sun_energy':bpy.data.lights['Late afternoon sunshine'].energy,'checked':True}
actual={}
for name,c in meta['placements'].items():
 co=bpy.data.collections[name];objs=[o for o in co.objects if o.type=='MESH']
 for o in objs:o.data.calc_loop_triangles()
 tri=sum(len(o.data.loop_triangles) for o in objs);assert tri==c['triangles_before_layout']
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 lo=[round(min(p[i] for p in pts),5) for i in range(3)];hi=[round(max(p[i] for p in pts),5) for i in range(3)]
 err=max(max(abs(a-b) for a,b in zip(lo,c['boundsMin'])),max(abs(a-b) for a,b in zip(hi,c['boundsMax'])))
 assert err<.0001
 actual[name]={'triangles':tri,'boundsDelta':err,'inputsRawSHA256':hashlib.sha256((root/'source/assets'/c['source']).read_bytes()).hexdigest()}
 assert actual[name]['inputsRawSHA256']==c['sha256']
ext=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file];assert not ext
cam=[o.name for o in bpy.data.objects if o.type=='CAMERA'];assert len(cam)==3
scene_mesh=[o for o in bpy.data.objects if o.type=='MESH']
for o in scene_mesh:o.data.calc_loop_triangles()
alltri=sum(len(o.data.loop_triangles) for o in scene_mesh);assert alltri==meta['tsum_geometry']
q={'totalSceneTriangles':alltri,'packedScene':str(Path(bpy.data.filepath).name),'sourceChecks':actual,'day_evening_presets':frames,'cameras':cam,'externalImages':ext,'packedImages':[i.name for i in bpy.data.images if i.packed_file],'meshObjects':len([o for o in bpy.data.objects if o.type=='MESH'])}
(root/'scene-verification.json').write_text(json.dumps(q,indent=2,ensure_ascii=False))
