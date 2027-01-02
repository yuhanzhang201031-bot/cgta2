# 整套座舱：从开源飞机模型转换 / Whole cockpits converted from open-source aircraft

`src/client/render/cockpitModels/` 里的座舱由这里的脚本从 FlightGear 开源飞机转换而来，游戏里由 `src/client/render/cockpitModel.ts` 加载。

| 机型 | 来源 | 许可 |
|---|---|---|
| 苏-27 `su27` | https://github.com/yanes19/SU-27SK ，提交 `925cb5317f3c66fa323a9e186e24d574e0b0881d`（Yanes Bechir、FGUK team 等） | GPL-3.0-or-later |

转换后的文件和本目录脚本同样按 GPL-3.0-or-later 提供。原件就是上面那个提交，没有放进仓库（约 74 MB）。**公开发布游戏时，请同时保留一份原件副本**，以防上游删除。

## 怎么重新生成

```
git clone https://github.com/yanes19/SU-27SK upstream/su-27sk && git -C upstream/su-27sk checkout 925cb53
FG_UPSTREAM=upstream xvfb-run -a python3 fgconv.py su27 ../../src/client/render/cockpitModels
```

需要 Python 的 numpy、Pillow、moderngl，以及 gcc 和 node。

## 每步做什么

- `fgload.py`：读 XML 和 AC3D，跟着子模型、偏移、条件和动画走。
- `fgmesh.py`：三角化、法线，转到游戏的座椅坐标（+z 向前，+y 向上，+x 向飞行员左侧）。
- `fgvis.py`：从座椅上七个头部位置看一圈，看不见的面全部去掉。
- `simp.mjs`：减面，分近看和手机两档。
- `ao.c`：给每个角算“能看到多少天空”，做角落暗部和手机上的阳光遮挡。
- `fgconv.py`：把以上串起来，拼贴图，写 `.bin` 和 `.webp`。
- `cockpits.py`：每架的取舍，包括去掉什么、哪些指针会动、材质和漆色。加新机型就在这里加一段，再到 `cockpitModel.ts` 的 `FILES` 里登记。

照片只用来对照，没有放进仓库：Vitaly V. Kuzmin 拍的苏-27 座舱，CC BY-SA 4.0，https://commons.wikimedia.org/wiki/File:Cockpit_of_Sukhoi_Su-27_(2).jpg
