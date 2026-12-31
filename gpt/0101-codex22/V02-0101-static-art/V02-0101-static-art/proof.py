"""Typeset the three Cycles views and the measured results on a single proof sheet."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FONT = Path("/usr/share/fonts/opentype/noto")
paper, ink, muted, accent = "#F6F4EF", "#22251F", "#50574E", "#8E4528"


def proof():
    data = json.loads((ROOT / "measurements.json").read_text(encoding="utf8"))
    sheet = Image.new("RGB", (1272, 766), paper)
    draw = ImageDraw.Draw(sheet)

    def label(x, y, text, size, color=ink, bold=False, align="ls"):
        face = "Bold" if bold else "Regular"
        font = ImageFont.truetype(str(FONT / f"NotoSansCJK-{face}.ttc"), size, index=2)
        draw.text((x, y), text, font=font, fill=color, anchor=align)

    label(40, 48, "V02   /   干土与碎石", 18, accent, True)
    label(38, 106, "远近地面纹理一致性", 42, ink, True)
    label(1232, 62, "Blender 4.3.2   /   Cycles CPU", 19, ink, True, "rs")
    label(1232, 102, "512 × 512 贴图组    ·    固定光照与曝光    ·    正交视图", 18, muted, False, "rs")
    draw.line((40, 133, 1232, 133), "#C9C7BD", 2)

    for i, (file, title, span) in enumerate([
        ("near", "近景 · 偏移混合", "1 × 1"),
        ("far", "远景 · 偏移混合", "8 × 8"),
        ("repeat", "远景 · 直接平铺", "8 × 8"),
    ]):
        x = 40 + 404*i
        label(x, 178, title, 23, ink, True)
        label(x+384, 178, span, 20, muted, False, "rs")
        with Image.open(ROOT / f"{file}.jpg") as view:
            sheet.paste(view.resize((384, 384), Image.Resampling.LANCZOS), (x, 202))
        if i == 1:
            # The corner ticks bracket the 84 x 84 source-pixel comparison patch.
            for a in [-1, 1]:
                for b in [-1, 1]:
                    u, v = x + 192 + a*25, 394 + b*25
                    draw.line([(u-a*9, v), (u, v), (u, v-b*9)], "#FFFFF7", 2)

    label(40, 625, "中图白色角标内为左图取景范围", 18, muted)
    label(40, 666, f"同一区域平均色差  ΔE76  {data['deltaE76_same_footprint']:.2f}", 22, accent, True)
    for x, item, caption in [(444, "far", "深浅变化分散，未见整齐行列"),
                             (848, "repeat", "深色石簇按固定间距重复")]:
        label(x, 625, caption, 18, muted)
        a, b = data[item]["detail_Y_XY_1_to_4"][0]
        label(x, 666, f"横向  {a:.3f}     纵向  {b:.3f}", 22, accent, True)
    draw.line((40, 699, 1232, 699), "#C9C7BD", 1)
    label(40, 737, "横纵数值为远景图平移一块贴图后的亮度细节相关系数。越接近 1，沿该方向的重复越明显。", 17, muted)
    sheet.save(ROOT / "V02-review.jpg", quality=63, optimize=True)


if __name__ == "__main__":
    proof()
