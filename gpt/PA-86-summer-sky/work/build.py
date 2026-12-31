import bpy,math,json,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;src=root/'PA-79-sea-polish'/'Northglass-Cape-sea-polish.blend';oldqa=json.loads((src.parent/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==oldqa['new_candidate_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
orig=bpy.data.worlds['01-Daybreaks'];ow=orig.node_tree
before=next(n for n in ow.nodes if n.type=='TEX_ENVIRONMENT')
h=hashlib.sha256(before.image.packed_file.data).hexdigest();source48=json.loads((root/'PA-48-weather'/'SKY-SOURCES.json').read_text());assert h==source48[0]['source_hash_verified']
# New camera-visible artwork copy, leave the source world and all sea/land materials untouched.
new=orig.copy();new.name='PA86 | summer cloud opening - camera only';new.use_fake_user=True;s.world=new
nt=new.node_tree;ns=nt.nodes;lk=nt.links
old_bg=ns.get('Background');old_out=ns.get('World Output');old_env=next(n for n in ns if n.type=='TEX_ENVIRONMENT');old_mapping=next(n for n in ns if n.type=='MAPPING');tc=next(n for n in ns if n.type=='TEX_COORD')
# A continuous angular sampling art warp in the same photograph. No new cloud simulation or geometry.
v=tc.outputs['Generated'];norm=ns.new('ShaderNodeVectorMath');norm.operation='NORMALIZE';lk.new(v,norm.inputs[0]);sep=ns.new('ShaderNodeSeparateXYZ');lk.new(norm.outputs[0],sep.inputs[0]);z=sep.outputs['Z']
def remap(src,a,b,c,d,label):
 n=ns.new('ShaderNodeMapRange');n.name=label;n.label=label;n.clamp=True;n.interpolation_type='SMOOTHERSTEP';n.inputs['From Min'].default_value=a;n.inputs['From Max'].default_value=b;n.inputs['To Min'].default_value=c;n.inputs['To Max'].default_value=d;lk.new(src,n.inputs['Value']);return n.outputs['Result']
def mathn(op,a,b):
 n=ns.new('ShaderNodeMath');n.operation=op
 for i,p in enumerate((a,b)):
  if isinstance(p,(float,int)):n.inputs[i].default_value=p
  else:lk.new(p,n.inputs[i])
 return n.outputs[0]
# Use the original real photographed cloud sector seen in prior PA48. Unlike the first attempted
# elevation warp, this rigid angular sampling preserves photographed cloud proportions.
mv=ns.new('ShaderNodeMapping');mv.vector_type='POINT';mv.name='PA86 photo upper sky sector'
rot=list(old_mapping.inputs['Rotation'].default_value);rot[0]+=math.radians(24)
mv.inputs['Rotation'].default_value=rot;mv.inputs['Location'].default_value=old_mapping.inputs['Location'].default_value;mv.inputs['Scale'].default_value=old_mapping.inputs['Scale'].default_value
lk.new(norm.outputs[0],mv.inputs['Vector'])
env=ns.new('ShaderNodeTexEnvironment');env.image=old_env.image;env.projection='EQUIRECTANGULAR';env.interpolation=old_env.interpolation;env.label='Same CC0 photograph; rigid raised cloud sector from prior PA48';lk.new(mv.outputs['Vector'],env.inputs['Vector'])
# The lower atmosphere remains the source photograph. A broad, irregular, low-amplitude feather
# between two sectors avoids a straight horizontal join without stretching the photographic clouds.
nr=ns.new('ShaderNodeTexNoise');nr.inputs['Scale'].default_value=5.8;nr.inputs['Detail'].default_value=2;nr.inputs['Roughness'].default_value=.6;lk.new(norm.outputs[0],nr.inputs['Vector'])
amp=remap(z,.018,.095,0,.022,'PA86 gentle nonuniform feather amplitude')
perturbed=mathn('ADD',z,mathn('MULTIPLY',mathn('SUBTRACT',nr.outputs['Fac'],.5),amp))
weight=remap(perturbed,.026,.125,0,1,'PA86 low horizon to clear upper cloud feather')
accent=ns.new('ShaderNodeHueSaturation');accent.inputs['Saturation'].default_value=1.06;accent.inputs['Value'].default_value=1.015;lk.new(env.outputs['Color'],accent.inputs['Color'])
color=ns.new('ShaderNodeMixRGB');color.name='PA86 continuous photographic layer blend';lk.new(weight,color.inputs[0]);lk.new(old_env.outputs['Color'],color.inputs[1]);lk.new(accent.outputs['Color'],color.inputs[2])
cam_bg=ns.new('ShaderNodeBackground');cam_bg.name='PA86 visible summer art';cam_bg.inputs['Strength'].default_value=old_bg.inputs['Strength'].default_value;lk.new(color.outputs[0],cam_bg.inputs['Color'])
# Outside the photographic art sky branch (lighting, diffuse, glossy and transmission rays), preserve original world.
path=ns.new('ShaderNodeLightPath');path.label='Only camera rays may see newly composed sky; original scene illumination retained'
mix=ns.new('ShaderNodeMixShader');mix.name='PA86 camera-only artwork gate';lk.new(path.outputs['Is Camera Ray'],mix.inputs[0]);lk.new(old_bg.outputs['Background'],mix.inputs[1]);lk.new(cam_bg.outputs['Background'],mix.inputs[2]);lk.new(mix.outputs[0],old_out.inputs['Surface'])
new['scope']='Static actual CC0 HDR directional composition, camera-visible only; no cloud/weather physics or terrain changes'
s['PA86']='Fictional civilian static summer sky art only'
record={'old_PA79_sha256':sha(src),'source_HDR_sha256':h,'source_HDR_original_author':source48[0]['source']['author'],'source_HDR_url':source48[0]['source']['source'],'source_license':source48[0]['source']['licence'],'used_PA48_previous_photograph_sector_reference':True,'new_external_files':0,'camera_ray_only':True,'photographic_cloud_composition':'Lower original photograph and rigid raised 24-degree cloud-rich sector from the same verified HDR, feathered with a smootherstep and low-amplitude nonuniform visual mask. No sprite repeats, no stretch of cloud proportions, no cloud geometry or physics. First angular warp preview rejected for artificial stripe distortion.'}
(o/'sky-art-proof.json').write_text(json.dumps(record,indent=2,ensure_ascii=False))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(o/'Northglass-Cape-summer-sky.blend'),compress=True)
s.render.resolution_percentage=70;s.cycles.samples=15;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
print('ACTUAL_PREVIEW',flush=True)
