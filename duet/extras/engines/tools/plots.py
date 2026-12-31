# Plots for 说明.md: per-aircraft thrust/weight by load, turn/speed by load,
# thrust curves (mid-throttle differences), spool-up, supermaneuver AoA traces,
# and contact sheets of the engine renders.
# Usage: python3 -I tools/plots.py <engines_dir> <curves.json> <renders_dir>
import sys, json, csv, os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
from PIL import Image, ImageDraw, ImageFont

root, curves_f, renders = sys.argv[1], sys.argv[2], sys.argv[3]
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
font_manager.fontManager.addfont(FONT)
plt.rcParams['font.family'] = font_manager.FontProperties(fname=FONT).get_name()
plt.rcParams['axes.unicode_minus'] = False
out = os.path.join(root, 'preview', 'charts'); os.makedirs(out, exist_ok=True)
C = ['#2a6fdb', '#3aa76d', '#e0a526', '#d1495b']

rows = list(csv.DictReader(open(os.path.join(root, 'data', 'performance-by-load.csv'), encoding='utf-8-sig')))
ids = []
for r in rows:
    if r['id'] not in ids: ids.append(r['id'])
loads = ['满油满弹', '半油半弹', '半油空挂', '少油空挂']
get = lambda i, l, k: float(next(r for r in rows if r['id'] == i and r['载重状态'] == l)[k])

def grouped(metric, title, fname, xlabel):
    fig, ax = plt.subplots(figsize=(11, 15))
    order = sorted(ids, key=lambda i: get(i, '半油半弹', metric))
    h = .2
    for j, l in enumerate(loads):
        ax.barh([k + (j - 1.5) * h for k in range(len(order))], [get(i, l, metric) for i in order], h, label=l, color=C[j])
    ax.set_yticks(range(len(order))); ax.set_yticklabels(order, fontsize=8)
    ax.set_xlabel(xlabel); ax.set_title(title); ax.legend(loc='lower right'); ax.grid(axis='x', alpha=.3)
    fig.tight_layout(); fig.savefig(os.path.join(out, fname), dpi=110); plt.close(fig)

grouped('静推重比(加力)', '50 架飞机在四种载重下的静推重比（有加力按加力算）', 'tw-by-load.png', '推重比')
grouped('4km/0.8M稳定盘旋°/s', '4 km 高度稳定盘旋角速度（按游戏阻力公式 + 重量）', 'turn-by-load.png', '°/s')
grouped('4km最大速度km/h(加力)', '4 km 高度最大速度（游戏内速度，不是真机极速）', 'speed-by-load.png', 'km/h')

cv = json.load(open(curves_f))
fig, axs = plt.subplots(2, 2, figsize=(13, 9))
pick = ['f22', 'su35', 'f16c', 'mig31', 'f4e', 'mig21', 'a10', 'meteorf8', 'av8b']
for i in pick:
    d = cv[i]; mil = d['throttle'][-1] or 1
    axs[0, 0].plot([k * 5 for k in range(21)], [v / mil for v in d['throttle']], label=i)
    axs[0, 1].plot([k / 10 for k in range(31)], d['mach6k'], label=i)
    axs[1, 0].plot([k * .25 for k in range(len(d['spool']))], d['spool'], label=i)
for i in ['f22', 'su35', 'f16c', 'mig31', 'f4e', 'mig21', 'tu22m', 'b1b']:
    d = cv[i]; axs[1, 1].plot([k * 10 for k in range(11)], d['abStage'], label=i)
axs[0, 0].set_title('油门位置 → 推力（占军推比例）：老式涡喷低油门推力弱'); axs[0, 0].set_xlabel('油门 %')
axs[0, 1].set_title('6 km 高度最大推力随马赫数（单台，kN）'); axs[0, 1].set_xlabel('马赫数')
axs[1, 0].set_title('从慢车推到军推的转速响应'); axs[1, 0].set_xlabel('秒')
axs[1, 1].set_title('加力调节：最小加力一跳，再到全加力（单台 kN）'); axs[1, 1].set_xlabel('加力调节 %')
for ax in axs.flat: ax.grid(alpha=.3); ax.legend(fontsize=7)
fig.tight_layout(); fig.savefig(os.path.join(out, 'thrust-curves.png'), dpi=110); plt.close(fig)

tr = json.load(open(os.path.join(root, 'preview', 'supermaneuver', 'supermaneuver-traces.json')))
fig, axs = plt.subplots(2, 2, figsize=(13, 9))
for ax, (mv, title) in zip(axs.flat, [('cobra', '眼镜蛇：拉杆 1.8 秒后松杆（迎角，°）'), ('kulbit', '筋斗：满杆 + 加力 4.5 秒（迎角，°）'), ('fallingLeaf', '落叶飘：半杆 + 左右蹬舵（侧滑角，°）'), ('hardPullNoSM', '不开超机动键直接满杆（迎角，°）')]):
    for i, col in zip(['su57', 'su35', 'f22', 'su27', 'f16c', 'fa18e', 'mig21'], ['#2a6fdb', '#7b4fd6', '#3aa76d', '#e0a526', '#d1495b', '#2bb3c0', '#888']):
        for lk, ls in [('low', '-'), ('full', ':')]:
            k = f'{i}/{lk}/{mv}'
            if k not in tr: continue
            t = [r[0] for r in tr[k]]; y = [r[5] if mv == 'fallingLeaf' else r[1] for r in tr[k]]
            ax.plot(t, y, ls, color=col, label=f'{i} {"少油空挂" if lk == "low" else "满油满弹"}', lw=1.3)
    ax.set_title(title); ax.set_xlabel('秒'); ax.grid(alpha=.3)
axs[0, 0].legend(fontsize=7, ncol=2)
fig.tight_layout(); fig.savefig(os.path.join(out, 'supermaneuver-traces.png'), dpi=110); plt.close(fig)

# contact sheets
eng = json.load(open(os.path.join(renders, 'stats.json')))
f = ImageFont.truetype(FONT, 20)
for tag, name in [('rear', '尾喷口内部（军推）：涡轮叶片、火焰稳定器、隔热衬筒'), ('closeup', '喷口外部（全加力张开，矢量机型带偏转）'), ('plume-ab-sl', '海平面全加力尾焰与马赫环'), ('plume-mil-sl', '海平面军推（无马赫环）'), ('plume-ab-10km', '10 km 全加力（马赫环拉长变淡）')]:
    tw, th, cols = 300, 187, 5
    ids2 = list(eng.keys()); rows_n = (len(ids2) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows_n * (th + 26) + 40), (18, 20, 24)); d = ImageDraw.Draw(sheet)
    d.text((10, 8), name, fill=(230, 230, 230), font=f)
    for k, i in enumerate(ids2):
        p = os.path.join(renders, f'{i}-{tag}.png')
        if not os.path.exists(p): continue
        im = Image.open(p).resize((tw, th)); x, y = (k % cols) * tw, 40 + (k // cols) * (th + 26)
        sheet.paste(im, (x, y)); d.text((x + 6, y + th + 2), f'{i} · {eng[i]["kind"]}', fill=(200, 200, 200), font=ImageFont.truetype(FONT, 16))
    sheet.save(os.path.join(root, 'preview', f'总览-{tag}.png'), optimize=True)
print('ok')
