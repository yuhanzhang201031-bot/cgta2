"""Same static art camera: compare visible original protected vehicle and shop-front surfaces only."""
from pathlib import Path
import bpy,json,collections,hashlib
from mathutils import Vector
R=Path(__file__).resolve().parent;B=R.parent/'PA-1231-parking-composition/PA154-parked-street-art.blend';N=R/'PA163-facade-background-local.blend'
def run(p):
 bpy.ops.wm.open_mainfile(filepath=str(p));S=bpy.context.scene;c=next(o for o in S.objects if o.type=='CAMERA' and o.name.startswith('PA154 01 '));S.camera=c;W,H=1480,920;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=100;bpy.context.view_layer.update();D=bpy.context.evaluated_depsgraph_get();f=c.data.view_frame(scene=S);xmin=min(v.x for v in f);xmax=max(v.x for v in f);ymin=min(v.y for v in f);ymax=max(v.y for v in f);z=f[0].z;rot=c.rotation_euler.to_matrix()
 hits={}
 for y in range(3,H,6):
  for x in range(3,W,6):
   d=rot@Vector((xmin+(x+.5)/W*(xmax-xmin),ymax-(y+.5)/H*(ymax-ymin),z));d.normalize();h,P,n,i,o,M=S.ray_cast(D,c.location,d,distance=300)
   if h:
    nm=o.name;cat='other'
    if nm.startswith('PA154 ') and ' | ' in nm:cat='vehicle'
    elif nm.startswith('PA163 ') and (' | ' in nm or nm.startswith('PA163 Kiln side art')):cat='new_art'
    elif ('Kiln' in nm or 'Folio' in nm) and (nm.startswith('SHOP |') or nm.startswith('BATCH |')):
     cat='protected_shop_front' if n.y<-.45 and P.y<9.2 else 'shop_side_or_roof'
    elif nm.startswith('ROAD | Distant streetscape / Facade ') and P.x<-32.7 and P.x>-72.0 and 9<P.y<19:cat='old_target_shell'
    hits[(x,y)]=(nm,cat,list(P),list(n))
 return hits,{'cam':c.name,'pos':list(c.location),'rot':list(c.rotation_euler),'lens':c.data.lens,'scene_sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
a,ma=run(B);b,mb=run(N);assert all(ma[k]==mb[k] for k in ['cam','pos','rot','lens'])
for category in ['vehicle','protected_shop_front']:
 q=[(pt,v) for pt,v in a.items() if v[1]==category];bad=[{'pixel':pt,'before':v[0],'after':b.get(pt,['MISS'])[0]} for pt,v in q if pt not in b or b[pt][0]!=v[0]]
 print(category,len(q),'changed',len(bad))
 # Store differences and judge actual image; protected vehicle must be exact, front should not be newly obscured.
 if category=='vehicle':assert not bad,bad[:4]
 elif bad:print('front differing pixels',bad[:10])
 stats=locals().setdefault('_stats',{})
 # don't rely on locals modifications below
 if category=='vehicle':vstat={'before_samples':len(q),'changed_first_object_samples':len(bad),'examples':bad[:30]}
 else:fstat={'before_samples':len(q),'changed_first_object_samples':len(bad),'examples':bad[:30]}
# Specifically side visible sample coverage: overlay can only intentionally affect right-facing original surface.
side=[pt for pt,v in a.items() if ('Kiln' in v[0]) and v[3][0]>.5 and v[2][0]>-11.45 and 8.1<v[2][1]<12.6]
new_side=[pt for pt in side if b.get(pt,[''])[0].startswith('PA163 Kiln side art')]
old_target=[pt for pt,v in a.items() if v[1]=='old_target_shell'];replaced=[pt for pt in old_target if b.get(pt,['',''])[1]=='new_art']
counts=collections.Counter()
for pt,v in b.items():
 if v[0].startswith('PA163 ') and ' | ' in v[0]:counts[v[0].split(' | ')[0]]+=1
 if v[0].startswith('PA163 Kiln side art'):counts['Kiln side veneer']+=1
result={'camera_before':ma,'camera_after':mb,'protected_vehicle_first_surface':vstat,'protected_shop_front_first_surface':fstat,'original_kiln_right_side_samples':len(side),'side_samples_covered_by_decorative_new_surface':len(new_side),'old_blank_shell_samples':len(old_target),'old_shell_samples_now_new_art_first_surface':len(replaced),'new_visible_asset_sample_counts':dict(counts),'sample_stride':6,'scope':'Fictional static art visual first-surface audit at same camera; not physical or game collision.'}
(R/'same-camera-art-mask-check.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));print('MASK_PASS',json.dumps(result,ensure_ascii=False))
