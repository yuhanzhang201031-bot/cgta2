"""Render the V08 physical material coupon. Run in Blender, from this folder."""
from math import cos, sin, pi
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parent
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SCENE = bpy.context.scene
WIDTH, HEIGHT = 1.20, 0.75
CENTER = (0, 0, HEIGHT / 2)
ORDER = ("day_far", "day_near", "dusk_near", "dusk_far")


def load(name, is_color=False):
    image = bpy.data.images.load(str(ROOT / (name + ".png")), check_existing=True)
    image.colorspace_settings.name = "sRGB" if is_color else "Non-Color"
    return image


def surface(name, tint=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.8
    if tint:
        shader.inputs["Base Color"].default_value = (*tint, 1)
    return mat, shader


def clay(front):
    mat, shader = surface("Fired clay" if front else "Cut edge")
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new

    def connection(name, socket):
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = load(name, name == "basecolor")
        tex.interpolation = "Linear"
        link(tex.outputs["Color"], socket)

    connection("basecolor", shader.inputs["Base Color"])
    connection("roughness", shader.inputs["Roughness"])
    if front:
        normal = nodes.new("ShaderNodeNormalMap")
        # Local X,Y,Z coincide with the *original* flat U,V,N basis. Using
        # this fixed basis avoids adding relief slopes to the normals twice.
        normal.space = "OBJECT"
        connection("normal_gl", normal.inputs["Color"])
        # Sub-texel texture: fine sand is computed in physical object space.
        coord = nodes.new("ShaderNodeTexCoord")
        grit = nodes.new("ShaderNodeTexNoise")
        grit.inputs["Scale"].default_value = 1010
        grit.inputs["Detail"].default_value = 2.2
        grit.inputs["Roughness"].default_value = 0.68
        link(coord.outputs["Object"], grit.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = 0.00035
        bump.inputs["Strength"].default_value = 0.82
        link(normal.outputs["Normal"], bump.inputs["Normal"])
        link(grit.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


def mesh_object(name, vertices, indices, mat, uv=None):
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(vertices))
    data.vertices.foreach_set("co", np.asarray(vertices, dtype="f").ravel())
    quads = np.asarray(indices, dtype="i")
    data.loops.add(quads.size)
    data.loops.foreach_set("vertex_index", quads.ravel())
    data.polygons.add(len(quads))
    data.polygons.foreach_set("loop_start", np.arange(len(quads), dtype="i") * 4)
    data.update()
    if uv is not None:
        layer = data.uv_layers.new()
        layer.data.foreach_set("uv", np.asarray(uv, dtype="f").ravel())
        data.update()
    data.materials.append(mat)
    obj = bpy.data.objects.new(name, data)
    SCENE.collection.objects.link(obj)
    return obj


def swatch():
    field = load("relief")
    w, h = field.size
    samples = np.empty(w * h * 4, dtype="f")
    field.pixels.foreach_get(samples)
    z = samples[::4] * 0.012
    assert 0.008 < z.max() < 0.012 and 0 <= z.min() < 0.002
    y, x = np.indices((h, w))
    uv = np.stack(((x.ravel() + 0.5) / w, (y.ravel() + 0.5) / h), axis=1)
    points = np.column_stack(((uv[:, 0] - 0.5) * WIDTH, uv[:, 1] * HEIGHT, z))
    corners = np.arange(w * h).reshape(h, w)
    quads = corners[:-1, :-1].reshape(-1, 1) + [0, 1, 1 + w, w]
    face = mesh_object("Clay and lime", points, quads, clay(True), uv[quads])
    # Perimeter only. Map some material around the edge of the thin cut.
    perimeter = np.concatenate((corners[0, :-1], corners[:-1, -1],
                                corners[-1, :0:-1], corners[:0:-1, 0]))
    count = len(perimeter)
    lip = points[perimeter]
    back = lip.copy()
    back[:, 2] = -0.024
    ids = np.arange(count)
    nxt = (ids + 1) % count
    sides = np.column_stack((ids, ids + count, nxt + count, nxt))
    edge_uv = uv[perimeter]
    cut_uv = edge_uv.copy()
    for axis, length in enumerate((WIDTH, HEIGHT)):
        t = cut_uv[:, axis]
        t[t < 0.002] += 0.03 / length
        t[t > 0.998] -= 0.03 / length
    edge = mesh_object("Cut", np.vstack((lip, back)), sides, clay(False),
                       np.vstack((edge_uv, cut_uv))[sides])
    for obj in (face, edge):
        obj.rotation_euler.x = pi / 2
        obj.location.z = -HEIGHT / (2 * h)
    print("V08 | relief (mm)", round(float(z.min()) * 1000, 3),
          round(float(z.max()) * 1000, 3), "| quads", len(quads), flush=True)


def backdrop():
    # Matte, continuous sweep with an unbroken floor contact shadow.
    mat, shader = surface("Slate", (0.058, 0.073, 0.081))
    shader.inputs["Roughness"].default_value = 0.68
    section = [(-10, 0)]
    for angle in np.linspace(0, pi / 2, 48):
        section.append((0.68 + sin(angle), 1 - cos(angle)))
    section.append((1.68, 8))
    vertices = [(x, y, z) for y, z in section for x in (-10, 10)]
    faces = [(j, j+1, j+3, j+2) for j in range(0, len(vertices) - 2, 2)]
    sweep = mesh_object("Sweep", vertices, faces, mat)
    for poly in sweep.data.polygons:
        poly.use_smooth = True


def aim(obj, position, target=CENTER):
    obj.location = position
    obj.rotation_euler = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_euler()


def light(name):
    source = bpy.data.lights.new(name, type="AREA")
    source.shape = "DISK"
    obj = bpy.data.objects.new(name, source)
    SCENE.collection.objects.link(obj)
    return obj


def illuminate(obj, pos, watts, diameter, rgb):
    aim(obj, pos)
    obj.data.energy = watts
    obj.data.size = diameter
    obj.data.color = rgb


def expose(shot):
    dusk, close = shot.startswith("dusk"), shot.endswith("near")
    SCENE.view_settings.exposure = -2.36 if dusk else -2.24
    if dusk:
        sky.inputs["Color"].default_value = (0.20, 0.35, 0.74, 1)
        sky.inputs["Strength"].default_value = 0.30
        illuminate(key, (1.48, -0.47, 0.67), 155, 0.25, (1.0, 0.36, 0.12))
        illuminate(fill, (-0.94, -0.72, 1.58), 46, 1.55, (0.25, 0.46, 1.0))
        illuminate(edge, (-0.44, 0.61, 1.45), 43, 1.1, (0.24, 0.41, 1.0))
    else:
        sky.inputs["Color"].default_value = (0.69, 0.84, 1, 1)
        sky.inputs["Strength"].default_value = 0.43
        illuminate(key, (-1.58, -1.09, 1.91), 445, 0.42, (1, 0.847, 0.70))
        illuminate(fill, (1.12, -1.11, 1.87), 70, 1.9, (0.65, 0.83, 1.0))
        illuminate(edge, (-0.31, 0.56, 1.72), 62, 1.2, (0.75, 0.83, 1))
    if close:
        aim(camera, (0.576, -0.726, 0.604), (0.043, -0.006, 0.377))
        camera.data.lens = 58
    else:
        aim(camera, (1.01, -2.37, 0.975), (0.045, -0.003, 0.353))
        camera.data.lens = 58
    SCENE.render.filepath = str(ROOT / (shot + ".jpg"))
    start = time.monotonic()
    bpy.ops.render.render(write_still=True)
    print("V08 |", shot, "| seconds", round(time.monotonic() - start, 2), flush=True)


bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
SCENE.render.engine = "CYCLES"
SCENE.cycles.device = "CPU"
SCENE.cycles.samples = 24
SCENE.cycles.use_denoising = False
SCENE.cycles.use_auto_tile = False
SCENE.cycles.max_bounces = 3
SCENE.cycles.diffuse_bounces = 2
SCENE.cycles.use_adaptive_sampling = False
SCENE.view_settings.view_transform = "AgX"
SCENE.view_settings.look = "AgX - Medium High Contrast"
SCENE.render.resolution_x = 1080
SCENE.render.resolution_y = 700
SCENE.render.resolution_percentage = 100
SCENE.render.image_settings.file_format = "JPEG"
SCENE.render.image_settings.quality = 91
SCENE.render.image_settings.color_mode = "RGB"
SCENE.render.film_transparent = False
SCENE.render.use_persistent_data = True
SCENE.world = bpy.data.worlds.new("Skylight")
SCENE.world.use_nodes = True
sky = SCENE.world.node_tree.nodes.get("Background")
camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
SCENE.collection.objects.link(camera)
SCENE.camera = camera
key, fill, edge = [light(name) for name in ("Key", "Fill", "Rim")]
print("V08 |", bpy.app.version_string, SCENE.render.engine, SCENE.cycles.device,
      SCENE.cycles.samples, "spp", flush=True)
swatch()
backdrop()
for name in ARGS or ORDER:
    if name not in ORDER:
        raise ValueError("Unknown framing " + name)
    expose(name)
