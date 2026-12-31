# Trajectory figures from out/traces.json:  python3 tools/plots.py out/traces.json preview
import json, sys, math, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
for f in ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc']:
    if os.path.exists(f): font_manager.fontManager.addfont(f); plt.rcParams['font.family'] = font_manager.FontProperties(fname=f).get_name()
plt.rcParams['axes.unicode_minus'] = False
src, outd = sys.argv[1], sys.argv[2]
T = json.load(open(src))
def nose(q):
    x, y, z, w = q  # rotate body +Z
    return (2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y))
def side(ax, tr, title, every=0.3, L=9, top=False):
    t, X, Y, Z = tr['t'], tr['x'], tr['y'], tr['z']
    h = [Z[i] for i in range(len(t))] if not top else Z
    v = Y if not top else X
    ax.plot(h, v, color='#3a6ea5', lw=1.6, label='飞行轨迹（重心）')
    nxt = 0
    for i in range(len(t)):
        if t[i] < nxt: continue
        nxt = t[i] + every
        f = nose(tr['q'][i]); a = tr['alpha'][i]
        c = '#d9822b' if abs(a) > 30 else '#555'
        dx, dy = (f[2], f[1]) if not top else (f[2], f[0])
        ax.plot([h[i]-dx*L*0.35, h[i]+dx*L*0.65], [v[i]-dy*L*0.35, v[i]+dy*L*0.65], color=c, lw=1.2)
        ax.plot(h[i]+dx*L*0.65, v[i]+dy*L*0.65, 'o', ms=2.2, color=c)
    ax.set_title(title, fontsize=11); ax.set_aspect('equal', adjustable='datalim'); ax.grid(alpha=.25)
    ax.set_xlabel('前进距离 m' if not top else '前进距离 m'); ax.set_ylabel('高度 m' if not top else '横向 m')
fig, axs = plt.subplots(2, 2, figsize=(13, 9))
r = T['su35/cobra']; side(axs[0][0], r['trace'], f"眼镜蛇：峰值迎角 {r['peakAlpha']:.0f}°，最低 {r['minV']*3.6:.0f} km/h", 0.25)
r = T['su35/bell']; side(axs[0][1], r['trace'], f"钟形（尾冲）：速度降到 {r['minV']*3.6:.0f} km/h 后机尾在前下滑、机头翻下", 0.5)
r = T['su35/kulbit']; side(axs[1][0], r['trace'], f"Kulbit 筋斗：机头转一整圈，{r['note'].replace('pitched','共转')}", 0.2)
r = T['su35/herbst']; side(axs[1][1], r['trace'], f"赫布斯特（俯视）：大迎角滚转后航向掉头 {r['turn']:.0f}°", 0.4, top=True)
fig.suptitle('苏-35S（半油空挂）四种超机动的模拟轨迹 · 短线为机头指向，橙色 = 迎角超过 30°', fontsize=13)
fig.tight_layout(); fig.savefig(os.path.join(outd, '苏-35S-超机动轨迹.png'), dpi=110); plt.close(fig)

names = {'su35': '苏-35S', 'su57': '苏-57', 'su30sm': '苏-30SM', 'f22': 'F-22', 'su27': '苏-27S', 'mig29': '米格-29', 'f16c': 'F-16C', 'fa18e': 'F/A-18E', 'j20': '歼-20', 'mig31': '米格-31BM', 'su35-full': '苏-35S 满油满弹', 'su27-half': '苏-27S 半油半弹'}
fig, ax = plt.subplots(figsize=(11, 6))
for k, n in names.items():
    r = T['cobra/' + k]; tr = r['trace']
    ax.plot(tr['t'], tr['alpha'], lw=1.5, label=f"{n}：{r['peakAlpha']:.0f}°" + ('' if r['ok'] else '（没做成）'), ls='-' if r['ok'] else '--')
ax.axhline(70, color='#999', lw=.8, ls=':'); ax.text(0.2, 72, '眼镜蛇门槛 70°', color='#777', fontsize=9)
ax.set_xlabel('时间 s'); ax.set_ylabel('迎角 °'); ax.grid(alpha=.25); ax.legend(fontsize=9, ncol=2)
ax.set_title('同一套操作（满杆拉到机头不再上扬，再松杆）下各机型的迎角 · 半油空挂，除非注明')
fig.tight_layout(); fig.savefig(os.path.join(outd, '眼镜蛇-各机型迎角对比.png'), dpi=110); plt.close(fig)
print('ok')
