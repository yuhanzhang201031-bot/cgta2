# Contact sheets and videos for the landing-repair demo, with the HUD countdown drawn like the game's ring.
import json, sys, os, math, subprocess
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
G = {1: '小修', 2: '中修', 3: '大修'}
def font(n): return ImageFont.truetype(F, n)
def hud(im, h, scale=1.0):
    d = ImageDraw.Draw(im, 'RGBA'); W, H = im.size
    if not h: return
    code, left, total, ph = h
    if ph == 2:
        txt = '小修完成，可以起飞'; f = font(int(18 * scale)); tw = d.textlength(txt, font=f)
        x, y = W / 2 - tw / 2 - 14 * scale, H * 0.58
        d.rounded_rectangle([x, y, x + tw + 28 * scale, y + 34 * scale], radius=17 * scale, fill=(0, 0, 0, 130), outline=(255, 207, 106, 115))
        d.text((x + 14 * scale, y + 6 * scale), txt, font=f, fill=(255, 207, 106)); return
    r = 22 * scale; bw = 230 * scale; x0 = W / 2 - bw / 2; y0 = H * 0.58
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + 2 * r + 16 * scale], radius=r + 8 * scale, fill=(0, 0, 0, 130), outline=(255, 207, 106, 115))
    cx, cy = x0 + 8 * scale + r, y0 + 8 * scale + r
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 40), width=max(2, int(5 * scale)))
    p = 1 - left / total if total else 1
    col = (240, 180, 60) if code == 3 else (255, 207, 106)
    if p > 0: d.arc([cx - r, cy - r, cx + r, cy + r], -90, -90 + 360 * p, fill=col, width=max(2, int(5 * scale)))
    tx = cx + r + 10 * scale
    d.text((tx, y0 + 4 * scale), f'{left:.1f} 秒', font=font(int(18 * scale)), fill=(228, 235, 242))
    d.text((tx, y0 + 26 * scale), f'{G[code]} · 地勤维修中', font=font(int(12 * scale)), fill=(255, 207, 106))
    d.text((tx, y0 + 41 * scale), '推油门或滑行会中断维修', font=font(int(10 * scale)), fill=(143, 161, 179))
def caption(im, text, scale=1.0):
    d = ImageDraw.Draw(im, 'RGBA'); f = font(int(17 * scale))
    d.rectangle([0, 0, im.size[0], 30 * scale], fill=(0, 0, 0, 150)); d.text((10 * scale, 5 * scale), text, font=f, fill=(255, 255, 255))
root = sys.argv[1]; out = sys.argv[2]; mode = sys.argv[3]
meta = json.load(open(os.path.join(root, 'frames.json'))) if os.path.exists(os.path.join(root, 'frames.json')) else None
os.makedirs(out, exist_ok=True)
def framesmeta(sc):
    # frames.json is rewritten per run; each scenario dir also gets its own copy
    return json.load(open(os.path.join(root, sc, 'meta.json')))
if mode == 'sheet':
    picks = {'minor': [0.2, 1.0, 2.0, 3.2], 'medium': [0.3, 1.6, 3.6, 5.7], 'major': [0.5, 2.5, 7.0, 10.6], 'cancel': [1.0, 2.9, 3.4, 4.2], 'major-low': [0.5, 2.5, 7.0, 10.6]}
    names = {'minor': '小修（不计时间）', 'medium': '中修（5 秒）', 'major': '大修（10 秒）', 'cancel': '中修途中推油门：维修中断', 'major-low': '大修 · 低画质（手机，人员上限 5）'}
    for sc, ts in picks.items():
        m = framesmeta(sc); fr = m['frames']; ims = []
        for t in ts:
            i = min(range(len(fr)), key=lambda k: abs(fr[k]['t'] - t)); f = fr[i]
            im = Image.open(os.path.join(root, sc, f'f{i:04d}.png')).convert('RGB'); s = im.size[0] / 640
            hud(im, f['hud'], s)
            st = '刚停稳，人员跑来' if f['t'] < 1.2 and f['hud'] else ('维修中' if f['hud'] and f['hud'][3] == 1 else ('已完成，人员散开' if f['t'] > 0 else '降落滑跑'))
            if sc == 'cancel' and f['t'] >= 3: st = '推油门：维修中断，人员散开'
            caption(im, f"{names[sc]} · 停稳后 {f['t']:.1f} 秒 · {st} · 出动 {f['people']} 人", s)
            ims.append(im)
        W, H = ims[0].size; sheet = Image.new('RGB', (W * 2, H * 2))
        for k, im in enumerate(ims): sheet.paste(im, ((k % 2) * W, (k // 2) * H))
        sheet.save(os.path.join(out, f'{sc}.jpg'), quality=86)
elif mode == 'video':
    for sc in ['minor', 'medium', 'major', 'cancel', 'major-low']:
        m = framesmeta(sc); tmp = f'/tmp/vid-{sc}'; os.makedirs(tmp, exist_ok=True)
        names = {'minor': '小修：停稳即修好', 'medium': '中修：5 秒', 'major': '大修：10 秒', 'cancel': '中修途中推油门：中断', 'major-low': '大修 · 低画质'}
        for i, f in enumerate(m['frames']):
            im = Image.open(os.path.join(root, sc, f'f{i:04d}.png')).convert('RGB'); s = im.size[0] / 640
            hud(im, f['hud'], s); caption(im, f"{names[sc]}   t = {f['t']:+.1f} 秒（0 = 停稳）", s); im.save(f'{tmp}/f{i:04d}.png')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(m['fps']), '-i', f'{tmp}/f%04d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', os.path.join(out, f'{sc}.mp4')], check=True)
