"""V04 | Offline software render. Run python3 -B render.py in this directory."""
import ctypes as ct
from io import BytesIO
import os
from pathlib import Path
import sys

from PIL import Image

os.environ.update(EGL_PLATFORM="surfaceless", LIBGL_ALWAYS_SOFTWARE="true",
                  MESA_SHADER_CACHE_DISABLE="true")
ROOT = Path(__file__).resolve().parent
EGL = ct.CDLL("libEGL.so.1")
GL = ct.CDLL("libGLESv2.so.2")
Int = ct.c_int
Ptr = ct.c_void_p
Text = ct.c_char_p
VERTEX = b"""#version 300 es
void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(p, 0.0, 1.0);
}
"""


def attributes(*items):
    return (Int * (len(items) + 1))(*items, 0x3038)  # EGL_NONE


def require_egl(ok):
    if not ok:
        raise RuntimeError(f"EGL error {EGL.eglGetError():#06x}")


def init(width, height):
    for func in (EGL.eglGetDisplay, EGL.eglCreatePbufferSurface, EGL.eglCreateContext):
        func.restype = Ptr
    display = Ptr(EGL.eglGetDisplay(None))
    require_egl(EGL.eglInitialize(display, None, None))
    # Pbuffer, ES3, RGBA8
    config, count = Ptr(), Int()
    flags = attributes(0x3033, 1, 0x3040, 0x40, 0x3024, 8, 0x3023, 8,
                       0x3022, 8, 0x3021, 8)
    require_egl(EGL.eglChooseConfig(display, flags, ct.byref(config), 1, ct.byref(count)))
    if not count.value:
        raise RuntimeError("No RGBA8 OpenGL ES 3 pbuffer")
    size = attributes(0x3057, width, 0x3056, height)
    surface = Ptr(EGL.eglCreatePbufferSurface(display, config, size))
    context = Ptr(EGL.eglCreateContext(display, config, None, attributes(0x3098, 3)))
    require_egl(EGL.eglMakeCurrent(display, surface, surface, context))
    GL.glGetString.restype = Text
    print("Renderer", GL.glGetString(0x1F01).decode())
    print("Version", GL.glGetString(0x1F02).decode())
    return display, surface, context


def check_gl(label):
    error = GL.glGetError()
    if error:
        raise RuntimeError(f"{label} GL error {error:#06x}")


def program():
    result = GL.glCreateProgram()
    for kind, source in ((0x8B31, VERTEX), (0x8B30, (ROOT / "horizon.frag").read_bytes())):
        shader = GL.glCreateShader(kind)
        GL.glShaderSource(shader, 1, ct.byref(Text(source)), None)
        GL.glCompileShader(shader)
        status, log = Int(), ct.create_string_buffer(8192)
        GL.glGetShaderiv(shader, 0x8B81, ct.byref(status))
        if not status.value:
            GL.glGetShaderInfoLog(shader, len(log), None, log)
            raise RuntimeError(log.value.decode())
        GL.glAttachShader(result, shader)
        GL.glDeleteShader(shader)
    GL.glLinkProgram(result)
    GL.glGetProgramiv(result, 0x8B82, ct.byref(status))
    if not status.value:
        GL.glGetProgramInfoLog(result, len(log), None, log)
        raise RuntimeError(log.value.decode())
    GL.glUseProgram(result)
    check_gl("Compile/link")
    return result


def render(width, height, include_control=True):
    display, surface, context = init(width, height)
    try:
        pipeline = program()
        stage = GL.glGetUniformLocation(pipeline, b"stage")
        GL.glUniform2i(GL.glGetUniformLocation(pipeline, b"frame"), width, height)
        GL.glUniform1i(GL.glGetUniformLocation(pipeline, b"sky"), 0)
        GL.glUniform1i(GL.glGetUniformLocation(pipeline, b"cloudLayers"), 7)
        GL.glUniform1i(GL.glGetUniformLocation(pipeline, b"samples"), 4)
        GL.glViewport(0, 0, width, height)
        GL.glDisable(0x0BD0)  # GL_DITHER
        GL.glUniform1i(stage, 0)
        GL.glDrawArrays(4, 0, 3)
        # Keep the entire painted sky for the reflected lookup.
        texture = ct.c_uint()
        GL.glGenTextures(1, ct.byref(texture))
        target = 0x0DE1  # GL_TEXTURE_2D
        GL.glBindTexture(target, texture)
        for axis in (0x2802, 0x2803):
            GL.glTexParameteri(target, axis, 0x812F)  # CLAMP_TO_EDGE
        GL.glTexParameteri(target, 0x2801, 0x2703)  # LINEAR_MIPMAP_LINEAR
        GL.glCopyTexImage2D(target, 0, 0x8058, 0, 0, width, height, 0)
        GL.glGenerateMipmap(target)
        check_gl("Sky pass")
        images = []
        for mode in ((1, 2) if include_control else (1,)):
            GL.glUniform1i(stage, mode)
            GL.glDrawArrays(4, 0, 3)
            data = (ct.c_ubyte * (width * height * 4))()
            GL.glReadPixels(0, 0, width, height, 0x1908, 0x1401, data)
            check_gl("Resolve")
            image = Image.frombytes("RGBA", (width, height), data, "raw", "RGBA", 0, -1)
            images.append(image.convert("RGB"))
        return images
    finally:
        EGL.eglMakeCurrent(display, None, None, None)
        EGL.eglDestroyContext(display, context)
        EGL.eglDestroySurface(display, surface)
        EGL.eglTerminate(display)


if __name__ == "__main__":
    if sys.argv[1:] == ["--study"]:
        render(1280, 540, False)[0].save(ROOT / "study.jpg", quality=96, subsampling=0)
    elif len(sys.argv) == 1:
        art, control = render(2560, 1080)
        encoded = BytesIO()
        art.save(encoded, format="WEBP", lossless=True, method=5)
        print("Lossless bytes", encoded.tell())
        # Both bands use the same crop and 2:1 downsampling. Tests use full frames.
        bands = Image.new("RGB", (1280, 480))
        for index, shot in enumerate((control, art)):
            area = shot.crop((0, 372, 2560, 852))
            bands.paste(area.resize((1280, 240), Image.Resampling.LANCZOS), (0, index * 240))
        evidence = BytesIO()
        bands.save(evidence, format="JPEG", quality=92, subsampling=0)
        print("Comparison bytes", evidence.tell())
        if encoded.tell() + evidence.tell() > 2_205_000:
            raise RuntimeError("Review image sizes before writing")
        (ROOT / "V04.webp").write_bytes(encoded.getvalue())
        (ROOT / "comparison.jpg").write_bytes(evidence.getvalue())
        from check import report
        report(art, control, Image.open(ROOT / "V04.webp").convert("RGB"))
    else:
        raise SystemExit("Usage: python3 -B render.py [--study]")
