import bpy,math,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'PA124-StoneEdge-linked.blend'));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
large=next(c for c in bpy.data.collections if c.name.startswith('PA124 selected existing flagstone cells'))
small=next(c for c in bpy.data.collections if c.name.startswith('PA124 selected existing rounded pebble tile'))
baseobj=bpy.data.objects['Small neutral earth under this art sample']
po=next(iter(small.objects))
# Review of actual first near and medium: lower pale-slab contrast, let damp old lime mineral read warmer, avoid oversized bare studio perimeter.
polys=[];topmin=99
for o in large.objects:
 m=o.data;i=0;v0=0
 while i<len(m.polygons):
  top=m.polygons[i+1];N=len(top.vertices);topmin=min(topmin,min(m.vertices[k].co.z for k in top.vertices))
  polys.append([tuple(m.vertices[k].co)[:2] for k in range(v0+N,v0+2*N)])
  i+=2+2*N;v0+=3*N
 mat=m.materials[0];nt=mat.node_tree;p=nt.nodes.get('Principled BSDF');orig=p.inputs['Base Color'].links[0].from_socket;rough=p.inputs['Roughness'].links[0].from_socket
 tint=nt.nodes.new('ShaderNodeMixRGB');tint.name='PA124 restrained warm damp mineral tint';tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1;tint.inputs[2].default_value=(.76,.70,.59,1);nt.links.new(orig,tint.inputs[1])
 gg=nt.nodes.new('ShaderNodeNewGeometry');n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=3.3;n.inputs['Detail'].default_value=2.1;nt.links.new(gg.outputs['Position'],n.inputs['Vector'])
 v=nt.nodes.new('ShaderNodeMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=.15;v.inputs[2].default_value=.82;nt.links.new(n.outputs['Fac'],v.inputs[0])
 f=nt.nodes.new('ShaderNodeMixRGB');f.blend_type='MULTIPLY';f.inputs[0].default_value=1;nt.links.new(tint.outputs['Color'],f.inputs[1]);nt.links.new(v.outputs[0],f.inputs[2])
 for l in list(p.inputs['Base Color'].links):nt.links.remove(l)
 nt.links.new(f.outputs['Color'],p.inputs['Base Color']);q=nt.nodes.new('ShaderNodeMath');q.operation='ADD';q.inputs[1].default_value=.045;nt.links.new(rough,q.inputs[0])
 for l in list(p.inputs['Roughness'].links):nt.links.remove(l)
 nt.links.new(q.outputs[0],p.inputs['Roughness']);p.inputs['Specular IOR Level'].default_value=.38
pebblemx=max(v.co.z for v in po.data.vertices)
# Preserve exact old copied local pebble geometry/UV and raise only its local placement just enough to feel seated.
shift=max(0,min(.007,topmin-pebblemx-.0015));po.location.z=shift
# Trim the isolated studio sample substrate behind large stones along the actual selected outer sweep,
# leaving a narrow margin instead of a hard rectangular empty band.
xmin=min(-2.7,min(p[0] for poly in polys for p in poly))-.018;xmax=max(2.7,max(p[0] for poly in polys for p in poly))+.018
def atop(x):
 yy=[]
 for poly in polys:
  for j,a in enumerate(poly):
   b=poly[(j+1)%len(poly)]
   if min(a[0],b[0])<=x<=max(a[0],b[0]) and abs(b[0]-a[0])>1e-10:
    t=(x-a[0])/(b[0]-a[0]);yy.append(a[1]+t*(b[1]-a[1]))
 return max(yy) if yy else .43
nn=math.ceil((xmax-xmin)/.045);xs=[xmin+(xmax-xmin)*j/nn for j in range(nn+1)]
y=[max(atop(x-.035),atop(x),atop(x+.035),.43)+.037 for x in xs]
profile=[(xmin,-1.818),(xmax,-1.818)]+[(x,yy) for x,yy in reversed(list(zip(xs,y)))]
n=len(profile);v=[(x,y,z) for z in [-.155,-.033] for x,y in profile]
f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
m=baseobj.data;m.clear_geometry();m.from_pydata(v,[],f);m.update();assert len(m.materials)==1
# Same material test; new composition image closer framing covers important stone-to-pebble interface.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.lens=47;s.camera.location=(-.65,-2.8,1.76);aim(s.camera,(.07,-.14,0));s.render.resolution_x=1280;s.render.resolution_y=850;s.cycles.samples=36;s.render.filepath=str(P/'01-Transition-close.jpg')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA124-StoneEdge-linked.blend'),compress=True)
bpy.ops.render.render(write_still=True)
s.camera.data.lens=40;s.camera.location=(3.5,-5.4,4.3);aim(s.camera,(0,.05,0));s.render.resolution_x=1280;s.render.resolution_y=840;s.cycles.samples=34;s.render.filepath=str(P/'02-Transition-medium.jpg');bpy.ops.render.render(write_still=True)
A=json.loads((P/'assembly.json').read_text());A['revised_pebble_local_z_placement_shift']=shift;A['revised_pebble_visible_top_max_z']=pebblemx+shift;A['slab_top_min_z']=topmin;A['small_visual_top_clearance']=topmin-(pebblemx+shift);A['camera_and_art_review']='Actual first render over-bright pale flagstone and an unnecessary bare rectangle behind. Final warmer darker damp shade, slight art placement rise, trimmed rear sample profile and closer camera.'
m.calc_loop_triangles();A['scene_triangle_counts']['art_only_substrate']=len(m.loop_triangles)
(P/'assembly.json').write_text(json.dumps(A,indent=2,ensure_ascii=False)+'\n');print('shift',shift,'clearance',A['small_visual_top_clearance'])
