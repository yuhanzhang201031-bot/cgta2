"""Run with blender -b -t 4 --factory-startup --python-exit-code 1 -P render.py."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
# The first two and the oblique study share the exact same shader in world space.
VIEWS = {
    "near": (1, 672, 672, 12),
    "far": (8, 672, 672, 40),
    "repeat": (8, 672, 672, 40),
    "raking": (None, 1200, 464, 20),
}


def material(scatter):
    mat = bpy.data.materials.new("Dry loam / offset" if scatter else "Dry loam / repeat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    nodes.clear()

    def node(kind, **properties):
        n = nodes.new("ShaderNode" + kind)
        for name, value in properties.items():
            setattr(n, name, value)
        return n

    def connect(socket, source):
        if isinstance(source, bpy.types.NodeSocket):
            link(source, socket)
        else:
            socket.default_value = source

    def vector(operation, a, b):
        n = node("VectorMath", operation=operation)
        connect(n.inputs[0], a)
        connect(n.inputs[3 if operation == "SCALE" else 1], b)
        return n.outputs[0]

    def unary(operation, source):
        n = node("VectorMath", operation=operation)
        link(source, n.inputs[0])
        return n.outputs[0]

    def mix(weight, a, b):
        n = node("MixRGB", blend_type="MIX")
        for i, source in enumerate((weight, a, b)):
            link(source, n.inputs[i])
        return n.outputs[0]

    def fade(t):
        n = node("MapRange", interpolation_type="SMOOTHERSTEP", clamp=True)
        link(t, n.inputs["Value"])
        n.inputs["From Min"].default_value = .36
        n.inputs["From Max"].default_value = .64
        return n.outputs[0]

    uv = node("TexCoord").outputs["Object"]
    samples = [uv]
    if scatter:
        # Only the blend boundary curves. Do not stretch or rotate the rock normals.
        noise = node("TexNoise", noise_dimensions="2D")
        link(uv, noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = 1.65
        noise.inputs["Detail"].default_value = 2.8
        warp = vector("SUBTRACT", noise.outputs["Color"], (.5, .5, .5))
        grid = vector("ADD", vector("SCALE", uv, 1.12), vector("SCALE", warp, .39))
        origin = unary("FLOOR", grid)
        frac = node("SeparateXYZ")
        link(unary("FRACTION", grid), frac.inputs[0])
        wx, wy = fade(frac.outputs["X"]), fade(frac.outputs["Y"])
        samples = []
        for corner in [(0,0,0), (1,0,0), (0,1,0), (1,1,0)]:
            key = vector("ADD", origin, corner)
            offset = node("TexWhiteNoise", noise_dimensions="2D")
            link(key, offset.inputs["Vector"])
            samples.append(vector("ADD", uv, offset.outputs["Color"]))

    def texture(name, space):
        image = bpy.data.images.load(str(ROOT / (name + ".png")), check_existing=True)
        image.colorspace_settings.name = space
        values = []
        for position in samples:
            sampler = node("TexImage", image=image, extension="REPEAT", interpolation="Linear")
            link(position, sampler.inputs["Vector"])
            values.append(sampler.outputs["Color"])
        if scatter:
            a, b, c, d = values
            return mix(wy, mix(wx, a, b), mix(wx, c, d))
        return values[0]

    shader = node("BsdfPrincipled")
    base = texture("soil-color", "sRGB")
    if scatter:
        # Broad, achromatic value variation. Both camera distances evaluate the same field.
        patches = node("TexNoise", noise_dimensions="2D")
        link(uv, patches.inputs["Vector"])
        patches.inputs["Scale"].default_value = .62
        patches.inputs["Detail"].default_value = 3.5
        value = node("Math", operation="MULTIPLY_ADD")
        link(patches.outputs["Fac"], value.inputs[0])
        value.inputs[1].default_value = .56
        value.inputs[2].default_value = .72
        base = vector("SCALE", base, value.outputs[0])
    link(base, shader.inputs["Base Color"])
    link(texture("soil-roughness", "Non-Color"), shader.inputs["Roughness"])
    normal = node("NormalMap", space="TANGENT", uv_map="UVMap")
    link(texture("soil-normal-gl", "Non-Color"), normal.inputs["Color"])
    link(normal.outputs["Normal"], shader.inputs["Normal"])
    link(shader.outputs[0], node("OutputMaterial").inputs["Surface"])
    return mat


def run(requested):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.seed = 20101
    scene.cycles.max_bounces = 0
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.render.resolution_percentage = 100
    scene.render.filter_size = 1.1
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 87
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    world = bpy.data.worlds.new("Neutral sky")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes.get("Background").inputs[0].default_value = (1, 1, 1, 1)
    world.node_tree.nodes.get("Background").inputs[1].default_value = .52
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.rotation_euler = Vector((.84, -.56, -.53)).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy = 3.3
    sun.data.angle = math.radians(4.0)
    bpy.ops.mesh.primitive_plane_add(size=32, calc_uvs=True)
    plane = bpy.context.object
    plane.data.materials.append(material(True))
    plane.data.materials.append(material(False))
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    for name in requested:
        span, w, h, samples = VIEWS[name]
        plane.data.polygons[0].material_index = int(name == "repeat")
        plane.data.update()
        camera.data.type = "ORTHO" if span else "PERSP"
        if span:
            camera.data.ortho_scale = span
            camera.location = (0, 0, 6)
            camera.rotation_euler = (0, 0, 0)
        else:
            camera.data.lens = 33
            camera.location = (0, -.90, .44)
            camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.resolution_x = w
        scene.render.resolution_y = h
        scene.cycles.samples = samples
        scene.render.filepath = str(ROOT / (name + ".jpg"))
        print(f"V02 {bpy.app.version_string} Cycles CPU / {name} {w}x{h}, {samples} spp", flush=True)
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    run(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else list(VIEWS))
