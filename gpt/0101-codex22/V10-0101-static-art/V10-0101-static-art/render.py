"""Blender 4.3 background entry point. Imports the delivered GLBs as-is."""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 16
scene.cycles.use_adaptive_sampling = False
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 2
scene.cycles.diffuse_bounces = 1
scene.cycles.glossy_bounces = 1
scene.cycles.seed = 107
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 91
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = .28
scene.world = bpy.data.worlds.new("Overcast fill")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (.59, .76, 1.0, 1)
bg.inputs[1].default_value = .74

sun = bpy.data.lights.new("Afternoon", "SUN")
sun.energy = 3.9
sun.angle = math.radians(4.5)
sun.color = (1, .83, .64)
key = bpy.data.objects.new("Afternoon", sun)
scene.collection.objects.link(key)
key.rotation_euler = Vector((.95, .85, -1.05)).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
scene.camera = cam
panels = []
for lod, expected in enumerate((3636, 316)):
    path = ROOT/f"V10-LOD{lod}.glb"
    before = set(scene.objects)
    outcome = bpy.ops.import_scene.gltf(filepath=str(path))
    assert outcome == {'FINISHED'}
    mesh, = [x for x in scene.objects if x not in before and x.type == "MESH"]
    assert mesh.data.uv_layers and len(mesh.data.materials) == 1
    assert len(mesh.data.polygons) == expected
    maps = {n.image.name: tuple(n.image.size) for n in mesh.active_material.node_tree.nodes
            if n.type == 'TEX_IMAGE' and n.image}
    assert len(maps) == 3 and all(min(v) > 0 for v in maps.values()), maps
    print("IMPORT", path.name, expected, "triangles", maps, flush=True)
    mesh.hide_render = True
    panels.append(mesh)


def shot(name, lod, width, height, location, aim, span=None, quality=91):
    cam.location = location
    cam.rotation_euler = (Vector(aim) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    if span:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = span
    else:
        cam.data.type = "PERSP"
        cam.data.lens = 60
    for i, panel in enumerate(panels):
        panel.hide_render = i != lod
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.image_settings.quality = quality
    output = ROOT/f"{name}.jpg"
    scene.render.filepath = str(output)
    assert bpy.ops.render.render(write_still=True) == {'FINISHED'}
    print("RENDER", name, width, height, output.stat().st_size, flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    if not args or "compare" in args:
        scene.view_settings.exposure = .4
        for i in (0, 1):
            shot(f"compare-{i}", i, 384, 256, (0, -6, 0), (0, 0, 0), 4, 96)
        scene.view_settings.exposure = .28
    if not args or "detail" in args:
        shot("detail", 0, 960, 640, (-1.38, -2.16, .45), (-.14, -.055, -.174), quality=84)
    if not args or "full" in args:
        shot("full", 0, 720, 480, (0, -6, 0), (0, 0, 0), 4, 80)
