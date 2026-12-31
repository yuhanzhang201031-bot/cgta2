"""Read V15 sources, validate their consistency, and render a native-size specimen."""
from pathlib import Path
from xml.etree import ElementTree as ET
from functools import lru_cache
import hashlib
import re
import subprocess
import sys
import gi

gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "typography.css").read_text(encoding="utf-8")
assert css.strip() == html.split('<style id="typography">')[1].split("</style>")[0].strip()
assert not re.findall(r'(?:src|href)="(?!#)', html)
ids = re.findall(r'\bid="([^"]+)"', html)
assert len(ids) == len(set(ids)) and set(re.findall(r'href="#([^"]+)"', html)) <= set(ids)
groups = re.findall(r'<g id="([a-z]+)" data-name="([^"]+)" data-tags="[^"]+">(.*?)</g>', html, re.S)
assert len(groups) == len(set(item[1] for item in groups)) == 24
assert {p.stem for p in (root / "icons").glob("*.svg")} == {item[0] for item in groups}
assert re.findall(r'class="tile" data-icon="([a-z]+)"', html) == [item[0] for item in groups]

def geometry(svg):
    return [(node.tag.split("}")[-1], node.attrib) for node in svg if isinstance(node.tag, str)]

def raster(path, size):
    pix = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(path), size, size, True)
    assert pix.get_has_alpha() and pix.get_width() == pix.get_height() == size
    bitmap = Image.frombytes("RGBA", (size, size), pix.get_pixels(), "raw", "RGBA", pix.get_rowstride())
    return bitmap.getchannel("A")

sizes = (16, 24, 32)
masks = {}
digests = set()
coverage = {s: [] for s in sizes}
for name, label, source in groups:
    path = root / "icons" / (name + ".svg")
    svg = ET.parse(path).getroot()
    assert svg.get("viewBox") == "0 0 24 24" and svg.get("aria-label") == label
    assert svg.get("stroke") == "currentColor" and svg.get("stroke-width") == "2"
    assert svg.get("stroke-linecap") == svg.get("stroke-linejoin") == "round"
    assert svg.get("fill") == "none" and svg.get("role") == "img"
    assert geometry(svg) == geometry(ET.fromstring("<g>" + source + "</g>"))
    assert all(tag in ("path", "circle", "rect") for tag, _ in geometry(svg))
    for size in sizes:
        mask = raster(path, size)
        assert mask.getbbox(), (name, size, "empty")
        left, top, right, bottom = mask.getbbox()
        if size >= 24:
            assert left >= 1 and top >= 1 and right <= size-1 and bottom <= size-1, (name, size, mask.getbbox())
        min_alpha, max_alpha = mask.getextrema()
        assert min_alpha == 0 and max_alpha >= 250, (name, size, max_alpha)
        coverage[size].append(sum(mask.getdata()) / (255 * size**2))
        masks[name, size] = mask
        digests.add(hashlib.sha256(mask.tobytes()).digest())
assert len(digests) == len(groups) * len(sizes)
print("PASS  24 HTML glyphs = 24 SVGs, all names, geometry and labels matched.")
print("PASS  72 unique nonempty SVG rasters with peak alpha >= 250/255 and transparent pixels.")
for size, entries in coverage.items():
    print(f"      {size} px: alpha-weighted coverage {min(entries):.1%} to {max(entries):.1%}")

levels = re.findall(
    r'<div class="level">\s*<span[^>]+>([^<]+)</span>\s*'
    r'<span class="example v15-(\w+)">([^<]+)</span>\s*'
    r'<span[^>]+>(\d+) / (\d+) px</span>\s*<span[^>]+>(\d+)</span>', html)
assert len(levels) == 6

def metrics(style):
    size = 16 * float(re.search(r"font-size:\s*([.\d]+)rem", style)[1])
    height = size * float(re.search(r"line-height:\s*([.\d]+)", style)[1])
    return round(size), round(height)

for label, role, text, size, height, weight in levels:
    rule = re.findall(r"\.v15-" + role + r"\s*\{([^}]+)\}", css)
    assert metrics(rule[0]) == (int(size), int(height))
    assert "font-weight: " + weight in rule[0]
    mobile = {"display": (28, 40), "section": (22, 32)}
    assert metrics(rule[-1]) == mobile.get(role, (int(size), int(height)))
print("PASS  6 text levels, 2 mobile overrides, matching standalone stylesheet.")

def luminance(value):
    if len(value) == 4:
        value = '#' + ''.join(c*2 for c in value[1:])
    rgb = [int(value[i:i+2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055)**2.4 for c in rgb]
    return sum(c * w for c, w in zip(linear, (0.2126, 0.7152, 0.0722)))

def ratio(a, b):
    lo, hi = sorted([luminance(a), luminance(b)])
    return (hi + 0.05) / (lo + 0.05)

themes = re.findall(r":root([^\{]*)\{([^}]+)\}", html)
assert len(themes) == 4
pairs = [("ink", "paper"), ("ink", "page"), ("muted", "paper"), ("muted", "page"),
         ("muted", "tint"), ("accent", "paper"), ("accent", "tint"), ("accent", "page")]
for selector, rules in themes:
    palette = dict(re.findall(r"--(\w+):\s*(#[\da-f]+)", rules))
    text_ratios = [ratio(palette[a], palette[b]) for a, b in pairs]
    hero = ratio("#ffffff", palette["hero"])
    assert min(text_ratios) >= 4.5 and hero >= 3
    print(f"PASS  {selector.strip() or 'light'}: 8 text pairs min {min(text_ratios):.2f}:1, white/hero base {hero:.2f}:1")

if "--proof" not in sys.argv:
    sys.exit(0)

@lru_cache(None)
def font(size, bold):
    face = "Noto Sans CJK SC:weight=" + ("bold" if bold else "normal")
    filename, index = subprocess.check_output(
        ["fc-match", "-f", "%{file}|%{index}", face], text=True).split("|")
    return ImageFont.truetype(filename, size, index=int(index))

ink, muted, blue, paper = "#181e32", "#55607a", "#304dce", "#ffffff"
page = Image.new("RGB", (1336, 1130), "#f5f6fa")
draw = ImageDraw.Draw(page)

def text(x, y, content, size, color=ink, bold=False, anchor="lm"):
    draw.text((x, y), content, font=font(size, bold), fill=color, anchor=anchor, language="zh-CN")

def block(x, y, width, height, color):
    draw.rounded_rectangle((x, y, x+width-1, y+height-1), radius=18, fill=color)

def glyph(name, size, x, y, color):
    mask = masks[name, size]
    left, top = x-size//2, y-size//2
    page.paste(color, (left, top, left+size, top+size), mask)

text(54, 57, "折页", 36, blue, True)
draw.line((151, 40, 151, 75), fill="#b9c0d4", width=2)
text(184, 58, "通用图标与字体层级", 28, ink, True)
text(1280, 58, "V15    /    软件渲染样张", 18, muted, False, "rm")
block(54, 118, 792, 486, paper)
text(86, 161, "图标库", 22, ink, True)
text(812, 162, "24 px    ·    2 px 描边", 16, muted, False, "rm")
draw.line((86, 201, 814, 201), fill="#dee2ec")
for i, (name, label, _) in enumerate(groups):
    x, y = 145 + 122 * (i % 6), 244 + 94 * (i // 6)
    glyph(name, 24, x, y, ink)
    text(x, y + 34, label, 14, muted, False, "mm")
block(868, 118, 414, 308, "#1d2232")
text(900, 161, "深色小尺寸", 22, paper, True)
text(1250, 162, "16 px", 16, "#b5bfd8", False, "rm")
draw.line((900, 201, 1250, 201), fill="#394056")
for i, (name, _, _) in enumerate(groups):
    glyph(name, 16, 930 + 58*(i%6), 236 + 50*(i//6), "#f4f6ff")
block(868, 446, 414, 158, "#354fd6")
for i, size in enumerate(sizes):
    x = 951 + 124*i
    glyph("folder", size, x, 505, paper)
    text(x, 557, str(size) + " px", 16, paper, False, "mm")
block(54, 626, 1228, 440, paper)
text(86, 667, "字体层级", 22, ink, True)
text(997, 667, "字号 / 行高 (px)", 16, muted, False, "rm")
text(1112, 667, "字重", 16, muted, False, "rm")
text(1249, 667, "小屏 (px)", 16, muted, False, "rm")
for i, (label, role, example, size, height, weight) in enumerate(levels):
    y = 738 + i*56
    draw.line((86, y-30, 1250, y-30), fill="#e7eaf1")
    text(86, y, label, 16, muted)
    text(292, y, example, int(size), ink, int(weight) >= 600)
    text(997, y, size + " / " + height, 16, ink, False, "rm")
    text(1112, y, weight, 16, ink, False, "rm")
    text(1249, y, {"display": "28 / 40", "section": "22 / 32"}.get(role, size + " / " + height),
         16, blue, False, "rm")
text(54, 1098, "librsvg  ·  FreeType  ·  Noto Sans CJK SC", 14, muted)
text(1280, 1098, "图标按实际像素绘制，建议以 100% 查看", 14, muted, False, "rm")
page.save(root / "proof.png", optimize=True)
print("PASS  Wrote proof.png from actual SVG rasters and text samples.")
