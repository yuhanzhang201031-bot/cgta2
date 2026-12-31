"""Visual continuity and framing only, no changes to the existing imported model's geometry."""
from pathlib import Path
import bpy,math,json,random,hashlib,struct
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Terrace-Courtyard-PA155.blend'));s=bpy.context.scene
c=bpy.data.collections['PA155 • new ordinary scenic layers'];rng=random.Random(1739)
stone=bpy.data.materials['Weathered cut limestone — ordinary surface'];band=stone;wall=bpy.data.materials['Weathered exposed ochre stone — scenic facade'];soil=bpy.data.materials['Dark garden soil'];wood=bpy.data.materials['Caramel wood decorative cap'];metal=bpy.data.materials['Rail and ornamental metal satin dark green']
def mk(name,v,f,mat,bevel=0):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);c.objects.link(o);m.materials.append(mat)
 if bevel:md=o.modifiers.new('Soft visual edge','BEVEL');md.width=bevel;md.segments=2
 return o
def box(name,a,b,mat,bevel=0):
 x,y,z=a;X,Y,Z=b
 return mk(name,[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z),(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)],[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],mat,bevel)
def mat(name,col,r=.9,scale=18):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;lk=m.node_tree.links;p=n['Principled BSDF'];p.inputs['Roughness'].default_value=r
 g=n.new('ShaderNodeNewGeometry');t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=3;lk.new(g.outputs['Position'],t.inputs[0]);ra=n.new('ShaderNodeValToRGB')
 ra.color_ramp.elements[0].color=(*(q*.69 for q in col),1);ra.color_ramp.elements[1].color=(*(q*1.25 for q in col),1);lk.new(t.outputs['Fac'],ra.inputs[0]);lk.new(ra.outputs['Color'],p.inputs['Base Color']);b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.29;b.inputs['Distance'].default_value=.028;lk.new(t.outputs['Fac'],b.inputs['Height']);lk.new(b.outputs['Normal'],p.inputs['Normal']);return m
dark=mat('Smoked wood small art-interface shadow',(.104,.066,.045),.85,35)
turf=mat('Quiet mottled olive scenery outside courtyard',(.125,.173,.076),.97,19)
z=2.3645
# Repair the upper apron read as a flat block of tan. Neutral stone blocks and fine CC0 scan grain remain surface-art only.
p=bpy.data.materials['Reused Amal Kumar cobblestone_02 — raised scenery visual PBR'];nt=p.node_tree;nd=nt.nodes;lk=nt.links;b=nd['Principled BSDF'];uv=next(n for n in nd if n.type=='TEX_COORD')
raw=next(n for n in nd if n.type=='TEX_IMAGE' and 'color' in n.image.name)
brick=nd.new('ShaderNodeTexBrick');brick.name='Fine decorative limestone block seams';brick.inputs['Scale'].default_value=1.25;brick.inputs['Mortar Size'].default_value=.015;brick.inputs['Mortar Smooth'].default_value=.013;brick.inputs['Brick Width'].default_value=.72;brick.inputs['Row Height'].default_value=.43;brick.inputs['Color1'].default_value=(.34,.33,.30,1);brick.inputs['Color2'].default_value=(.255,.245,.22,1);brick.inputs['Mortar'].default_value=(.11,.105,.093,1);brick.offset=.5
lk.new(uv.outputs['UV'],brick.inputs['Vector'])
# The source image is retained exactly, mixed gently as close-grain weathering, not intended as a second different pattern.
gr=nd.new('ShaderNodeRGBToBW');lk.new(raw.outputs['Color'],gr.inputs[0])
mapr=nd.new('ShaderNodeMapRange');mapr.inputs['To Min'].default_value=.68;mapr.inputs['To Max'].default_value=1.18;lk.new(gr.outputs[0],mapr.inputs['Value'])
mix=nd.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.28;lk.new(brick.outputs['Color'],mix.inputs[1]);lk.new(mapr.outputs['Result'],mix.inputs[2]);lk.new(mix.outputs[0],b.inputs['Base Color'])
oldnormal=b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].is_linked else None
bump=nd.new('ShaderNodeBump');bump.invert=True;bump.inputs['Strength'].default_value=.38;bump.inputs['Distance'].default_value=.018;lk.new(brick.outputs['Fac'],bump.inputs['Height'])
if oldnormal:lk.new(oldnormal,bump.inputs['Normal'])
lk.new(bump.outputs['Normal'],b.inputs['Normal'])
# Surround artwork with quiet landscape backing rather than a floating tabletop edge.
box('Muted exterior scenic ground backdrop',(-55,-50,-.60),(60,64,-.415),turf)
box('North distant same-height landscaped art background',(-26,19.901,-.415),(31,44,z-.004),turf)
box('South landscaped same-height art background',(-25,-26,-.415),(26,-12.392,z-.004),turf)
# Small soft garden islands in the previously blank upper overlook, with visible rounded ornamental edging.
def ellipse(name,center,r0,r1,z0,z1,material,n=64):
 x,y=center;v=[(x+r0*math.cos(2*math.pi*i/n),y+r1*math.sin(2*math.pi*i/n),zz)for zz in(z0,z1)for i in range(n)]
 f=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]
 return mk(name,v,f,material,.025)
def garden(center,ra,rb,ground):
 x,y=center;ellipse('Small decorative aged garden island edge',center,ra,rb,ground,ground+.17,stone)
 ellipse('Small garden earth and moss visible inset',center,ra-.16,rb-.16,ground+.17,ground+.185,turf)
 v=[];f=[]
 for q in range(170):
  aa=rng.uniform(0,2*math.pi);rr=(rng.random()**.5)*.88;xx=x+math.cos(aa)*ra*rr;yy=y+math.sin(aa)*rb*rr
  if q%3:
   h=rng.uniform(.06,.18);w=rng.uniform(.018,.043);rot=rng.uniform(0,2*math.pi);i=len(v);v.extend([(xx-w*math.sin(rot),yy+w*math.cos(rot),ground+.185),(xx+w*math.sin(rot),yy-w*math.cos(rot),ground+.185),(xx+.025*math.cos(rot),yy+.025*math.sin(rot),ground+.185+h)]);f.append((i,i+1,i+2))
 mk('Low leaf artwork planted island',v,f,bpy.data.materials['Ordinary ornamental tufts 2'])
garden((7.6,-10.05),2.7,1.12,z);garden((-10.2,-10.04),1.8,1.15,z);garden((-11.05,7.65),1.8,.67,z)
# Old stair-like artwork had a dark unfinished side exposed in the initial composition.
# Add a smooth raised visual stone end profile, cut only as an illustrative exterior silhouette.
xlo=13.70;xhi=14.07;y0=2.65;y1=6.6306;N=9
outline=[(y0,-.012)]
for i in range(N):
 h=z*(i+1)/N;a=y0+(y1-y0)*i/N;b0=y0+(y1-y0)*(i+1)/N
 outline.extend([(a,h-.018),(b0,h-.018)])
outline.extend([(y1,-.012)])
n=len(outline);v=[(x,y,zz)for x in (xlo,xhi)for y,zz in outline]
f=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]
mk('Pale finished scenic stepped side face',v,f,stone,.014)
# Hide visually distracting gap between the original art trestle cap silhouettes and original deck underface.
# Source wood, rail, deck and landing threshold meshes are untouched.
support=next(o for o in s.objects if 'Source Bridge near art | A' in o.name)
plank=next(o for o in s.objects if 'Source Bridge near art | B' in o.name)
pv=[plank.matrix_world@v.co for v in plank.data.vertices]
parts=json.loads((P/'welded-visual-contact.json').read_text())
contacts=[]
for j,q in enumerate(parts):
 a,b=q['min'],q['max'];x0,y0,z0=a;x1,y1,z1=b
 # Old bridge artwork originates over water: some foot silhouettes look suspended in this dry visual staging.
 if q['n']==12 and z1-z0>1.0 and x1-x0<.3 and y1-y0<.28:
  # Simple stone foot display masks tiny height variations on the old uneven art floor.
  box(f'Small worn stone foot-scene accent {j}',(x0-.071,y0-.071,-.013),(x1+.071,y1+.071,z0+.006),stone,.025)
  contacts.append({'role':'foot surface visual contact accent','original_piece_bottom_art_z':z0})
 if q['n']==8 and x1-x0>2 and (y1-y0)<.3:
  near=[v.z for v in pv if y0-.025<=v.y<=y1+.025]
  if near:
   target=min(near);gap=target-z1
   if gap>.035:
    # Independent narrow stained-wood decorative contact shadow, does not alter old structural objects.
    box(f'Stained wood shadow seam artwork {j}',(-1.43,y0+.014,z1-.015),(1.43,y1-.014,target+.018),dark,.018)
    contacts.append({'role':'old cap/deck silhouette continuity accent','old_art_gap':gap})
# Visual camera tighter and diagonal; retain lower and upper levels without miniature-stage edge.
def frame(name,loc,target,lens):
 o=bpy.data.objects[name];o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();o.data.lens=lens
frame('01 Art courtyard overview',(24.1,-11.7,12.2),(-2.4,5.4,3.5),39)
frame('02 Art lower courtyard eye-level',(11.9,4.1,3.95),(-6.3,-1.3,2.62),30)
s.camera=bpy.data.objects['01 Art courtyard overview']
s.cycles.samples=32;s.render.resolution_x=1220;s.render.resolution_y=820
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'Terrace-Courtyard-PA155-final.blend'),compress=True)
(P/'refinement.json').write_text(json.dumps({'initial_problem':'first day images exposed tabletop boundary, overly tan upper apron, dark unfinished step side, and visible original water-bridge wood-cap/deck gaps in a dry art scene','local_material_revised_only':'upper decorative apron surface; existing imported mesh and material data unchanged','new_art_only_contact_accents':contacts,'final_source_bridges_preserved':True},indent=2))
for cam,n in [('01 Art courtyard overview','refined-preview-01.jpg'),('02 Art lower courtyard eye-level','refined-preview-02.jpg')]:
 s.camera=bpy.data.objects[cam];s.render.resolution_x=950;s.render.resolution_y=640;s.cycles.samples=14;s.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
