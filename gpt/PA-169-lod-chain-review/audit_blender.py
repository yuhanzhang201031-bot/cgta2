"""Independent Blender re-import, exterior silhouette/material proxy and two photo sets. Originals read only."""
from pathlib import Path
import bpy,json,math,hashlib,collections,time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
DIR=Path(__file__).resolve().parent
ROOT=DIR.parent
data=json.loads((DIR/'source-proof.json').read_text())
cfg=json.loads((DIR/'config.json').read_text())
N=250
RES=(360,400)
VIEW_DIRECTIONS={'front-oblique':(-1.24,-1.65,.42),'opposite-oblique':(1.24,1.65,.42)}
GLASS_PATS={'foldlight':('glazing','Dusk '),'helioarc':('Curtain pane','Atrium blue-green glazing','Office interior shade','Entrance warm glass'),
'cascade':('Residence glazing',),'oriel':('Residential glass dark','Ground floor glazed entry','Curtained windows'),
'verde':('Glazing ','Amber interior','Cream interior')}
def sha_file(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def jsonsafe(x):return json.dumps(x,indent=2,ensure_ascii=False)+'\n'
def clear():
 bpy.ops.wm.read_factory_settings(use_empty=True)
def world_geometry(m):
 p=ROOT/m['local']
 assert sha_file(p)==m['sha256']
 bpy.ops.import_scene.gltf(filepath=str(p))
 verts=[]; tris=[]; triangle_categories=[]; obj_count=0; slot_count=0; used=collections.Counter()
 gltfmat={x['name']:x for x in m['metadata']['materialDefinitions']}
 for o in bpy.context.scene.objects:
  if o.type!='MESH':continue
  obj_count+=1
  me=o.data;me.calc_loop_triangles();j=len(verts)
  verts.extend([o.matrix_world@v.co for v in me.vertices])
  slot_count+=len(me.materials)
  for t in me.loop_triangles:
   mat=me.materials[t.material_index]; name=mat.name if mat else '(none)';used[name]+=1
   tris.append(tuple(j+int(i) for i in t.vertices))
   glass=any(name.lower().startswith(k.lower()) or (m['identity']=='foldlight' and k=='glazing' and 'glazing' in name.lower()) for k in GLASS_PATS[m['identity']])
   # Blender names normally exact; use only known native material metadata, no guessed alpha behavior.
   raw=gltfmat.get(name,{})
   emit=bool(sum(raw.get('emission',[0,0,0]))>0)
   triangle_categories.append((int(glass)<<1) | (int(emit)<<2) | 1)
 assert len(tris)==m['expectedSceneTriangles'],(m['identity'],m['tier'],len(tris),m['expectedSceneTriangles'])
 xyz=np.array([tuple(v) for v in verts])
 return verts,tris,np.array(triangle_categories,dtype=np.uint8), {'bounds':[xyz.min(0).tolist(),xyz.max(0).tolist()],'triangles':len(tris),'meshObjects':obj_count,'materialSlots':slot_count,'usedMaterials':dict(used),'unknownMaterialNames':sorted(set(used)-set(gltfmat)),'vertexCountIncludingInstances':len(verts)}
def fixed_frames(bounds):
 lo=Vector(bounds[0]); hi=Vector(bounds[1]);center=(lo+hi)/2
 coords=[Vector((x,y,z)) for x in (lo.x,hi.x) for y in (lo.y,hi.y) for z in (lo.z,hi.z)]
 frames={}
 for name,vec in VIEW_DIRECTIONS.items():
  away=Vector(vec).normalized()
  inward=-away
  right=inward.cross(Vector((0,0,1))).normalized();up=right.cross(inward).normalized()
  half=max(max(abs((v-center).dot(right)),abs((v-center).dot(up))) for v in coords)*1.08
  depth=(hi-lo).length*2
  frames[name]={'center':center,'away':away,'right':right,'up':up,'half':half,'depth':depth}
 return frames
def mask(bvh,cat,f):
 # An exterior camera-facing first-surface occupancy ray test, not a picture or interior section.
 out=np.zeros((N,N),dtype=np.uint8); c=f['center']+f['away']*f['depth'];half=f['half'];r=f['right'];u=f['up'];direction=-f['away']
 for y in range(N):
  line=c+u*((1-(y+.5)/N*2)*half)
  for x in range(N):
   pos=line+r*(((x+.5)/N*2-1)*half)
   hit,normal,i,dist=bvh.ray_cast(pos,direction,2*f['depth'])
   if i is not None:out[y,x]=cat[i]
 return out
def render(m,frames):
 if not next(b for b in cfg['buildings'] if b['id']==m['identity'])['freshRender']: return []
 f=frames['front-oblique']; center=f['center']; away=f['away']; camera_data=bpy.data.cameras.new('Common external art camera'); cam=bpy.data.objects.new('Common external art camera',camera_data);bpy.context.collection.objects.link(cam)
 cam.location=center+away*f['depth']; cam.rotation_euler=(-away).to_track_quat('-Z','Y').to_euler()
 camera_data.type='ORTHO';camera_data.ortho_scale=f['half']*2*1.03; camera_data.clip_end=f['depth']*3
 sc=bpy.context.scene;sc.camera=cam
 sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False
 sc.render.resolution_x=RES[0];sc.render.resolution_y=RES[1];sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.film_transparent=True
 sc.render.threads_mode='FIXED';sc.render.threads=2;sc.cycles.device='CPU'
 sc.view_settings.view_transform='AgX';sc.view_settings.exposure=0
 world=bpy.data.worlds.new('Neutral review world');world.use_nodes=True;sc.world=world
 sun=bpy.data.lights.new('Review area daylight','SUN');sun.angle=.13; sun_obj=bpy.data.objects.new('Review area daylight',sun);bpy.context.collection.objects.link(sun_obj);sun_obj.rotation_euler=(math.radians(29),math.radians(-24),math.radians(-35))
 records=[]
 for label,world_color,strength,sun_color,energy in [('day',(.65,.76,1),.48,(1,.90,.80),2.4),('dusk',(.25,.36,.65),.16,(1,.75,.49),.22)]:
  back=world.node_tree.nodes.get('Background');back.inputs['Color'].default_value=(*world_color,1);back.inputs['Strength'].default_value=strength
  sun.color=sun_color;sun.energy=energy
  out=DIR/'renders'/f"{m['identity']}-{m['tier']}-{label}.png";sc.render.filepath=str(out)
  bpy.ops.render.render(write_still=True)
  records.append({'image':str(out.relative_to(DIR)),'sha256':sha_file(out),'bytes':out.stat().st_size,'resolution':RES,'samples':24,'cameraPosition':list(cam.location),'cameraRotationEuler':list(cam.rotation_euler),'orthoScale':camera_data.ortho_scale,'nativeMaterialUnchanged':True,'worldColor':world_color,'worldStrength':strength,'sunColor':sun_color,'sunEnergy':energy,'mode':label})
 return records
stats=[];masks={};frames={}
for m in data['models']:
 clear();verts,tris,cats,s=world_geometry(m)
 if m['tier']=='near':frames[m['identity']]=fixed_frames(s['bounds'])
 ff=frames[m['identity']]
 tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
 for k,f in ff.items():
  arr=mask(tree,cats,f)
  masks[f"{m['identity']}_{m['tier']}_{k}"]=arr
 s['views']={k:{'pixelsOccupied':int((masks[f"{m['identity']}_{m['tier']}_{k}"]>0).sum()),'namedWindowFirstHit':int(((masks[f"{m['identity']}_{m['tier']}_{k}"]&2)>0).sum()),'nativeEmissionFirstHit':int(((masks[f"{m['identity']}_{m['tier']}_{k}"]&4)>0).sum()),'camera':{kk:list(v) if isinstance(v,Vector) else v for kk,v in f.items()}} for k,f in ff.items()}
 del tree,verts,tris,cats
 # Save stats incrementally in case a render fails.
 rec={'identity':m['identity'],'tier':m['tier'],'sha256':m['sha256'],'reimport':s}
 stats.append(rec)
 print('GEOMETRY',m['identity'],m['tier'],s['triangles'],s['meshObjects'],flush=True)
 rec['renders']=render(m,ff)
 (DIR/'blender-audit.json').write_text(jsonsafe({'blender':bpy.app.version_string,'projectionResolution':N,'records':stats}))
 np.savez_compressed(DIR/'outer-masks.npz',**masks)
print('AUDIT_COMPLETE',len(stats),sum(len(r['renders']) for r in stats),flush=True)
