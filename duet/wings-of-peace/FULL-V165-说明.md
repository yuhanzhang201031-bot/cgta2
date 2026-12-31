# 钢铁前线 V165 · 完整源码（全部改动 + 最新开场片）

写于 2026-12-20。这是目前所有改动合在一起的一份完整源码，可以直接交给下一个模型继续做游戏内全部飞机的发动机尾焰。没有部署，也没有发布任何东西。

## 文件

| 文件 | 是什么 |
|---|---|
| `Steel-Horizon-V165-full-source.zip` | 完整源码（不含 node_modules 和 dist），解压后 `npm ci` 再 `npm run build` 即可。压缩包根目录也放了一份本说明 |
| `Steel-Horizon-V165-full-offline.zip` | 用这份源码构建并打包的离线版，解压后打开 `Steel Horizon Offline.html`。只供测试 |
| `开场片制作脚本/` | 开场片（第三版火焰）的剪辑、调色、火焰生成脚本，原样复制自 `opening-v165/制作脚本/`。开场片本身是视频文件，已在源码 `src/client/dawn.mp4` 里 |

## 里面有什么（按合并顺序）

1. **接入版基线**：`integration/Steel-Horizon-V165-integrated-source.zip`，即 V165 + 50 架座舱面板、新增 10 架喷气机、发动机与推力、机体铆钉接缝、导弹。
2. **历史遗留修复**：`legacy-fixes/legacy-fixes-on-integrated.patch`（AIM-120 本国挂载规则等 13 条）。直接打上。
3. **船只建模修复**：`ships/ships-v165.patch`。直接打上。
4. **开场动画（第三版发动机火焰）**：`opening-v165/Steel-Horizon-Opening-V165.patch`。直接打上。
5. **降落维修（只在本方机场修）**：`repair/v165-landing-repair.patch`，最新版。需要手工合并。
6. **坦克修正 + 建筑物理倒塌**：`ground/patch/V165-ground.patch`。需要手工合并。
7. **新涂装与表演队**：`liveries/补丁/liveries-v165.patch`。需要手工合并。

## 手工合并了哪些地方

后三块是对着原版 V165 做的，在接入版上有 5 处对不上，都按“两边都保留”合并：

- `src/client/game.ts` 两处（维修）：接入版加了导弹特效 `mfx`，维修加了地勤 `crews`。字段声明和退出时的清理两处都同时保留 `mfx` 和 `crews`。
- `src/client/render/models.ts` 一处（坦克）：履带材质那行，接入版已经改成带铆钉细节的写法，只把坦克补丁新增的 `bm.userData.side = o.userData.side` 加了进去。
- `src/client/render/models.ts` 两处（涂装）：在建原型之后加了涂装烘焙（`lvScheme` / `bakeLivery`），在 `painted` 之后加了 `setLiveryGeo`。铆钉细节材质 `detailPaint` 会先调用原漆面的着色器改写再叠加细节，缓存键也合在一起，所以涂装和铆钉能同时生效（逻辑上看过，没在浏览器里看画面）。
- `src/client/ui.ts` 一处（涂装）：接入版的 armory 导入多了 `lookLoadout`，只补了一行 `import { isLivery, liveryGroup } from '../shared/liveries'`。

维修补丁在 `src/shared/match.ts` 和遗留修复改的是不同位置，三方合并后自动通过，两边都在。

`package.json` 现在多了 `test:repair` 脚本，以及坦克建筑补丁带来的两个物理库 `cannon-es`、`@dimforge/rapier3d-compat`（lockfile 已含）。`VERSION.txt` 没改，还是 V165。

**关于开场片**：`opening-v165` 文件夹里单独放的 `dawn.mp4` 和补丁里的那份字节不同，我逐帧解码比对过，画面和声音完全一样，只是封装信息不同，所以源码里用的是补丁里的那份（和开场验证版离线包里的一致）。

## 发动机尾焰的代码在哪（给下一个模型）

游戏内飞机尾焰现在有两套，按机型二选一：

- **通用尾焰（所有飞机的默认）**
  - `src/client/render/models_air.ts`：`flameMaterial()`（约第 625 行起，尾焰着色器，含加力和激波钻石的精灵）、`flameGeometry()`（约第 705 行）。各类喷口的火焰挂点在约第 1338、1372、2375 行附近（`fl.userData.nozR` 是喷口半径，`vec2d` 是二维矢量喷口）。
  - `src/client/render/plume.ts`：每架飞机一份尾焰材质（`plumeInstance`）和流动相位（`advancePlumeFlow`）。
  - `src/client/render/haze.ts`：尾焰热浪扭曲。
  - `src/client/render/airanim.ts`：每帧驱动油门、加力（`abT`）、喷口开合、矢量偏转和尾焰材质参数（约第 30 行、第 80 行、第 127 行起）。
  - `src/client/render/models.ts`：`createModel` 里给每架飞机实例化尾焰、发光和热浪材质。
- **按发动机型号的尾焰（发动机块，有发动机数据的机型）**
  - `src/client/render/engineExhaust.ts`：把通用尾焰换成按发动机型号的尾焰（`attachEngineExhaust` / `animateEngineExhaust`）。
  - `src/client/ext/engines/exhaust.js`：火焰颜色、长度、马赫环（激波钻石）间距和亮度的计算与网格；`engineData.js` 是发动机数据，`enginePerf.js` 是转速滞后和加力点火延迟。
- 导弹尾焰是另外一套：`src/client/ext/missiles/`。

开场片里的火焰是画在视频上的二维特效（`开场片制作脚本/flames3.py`），不是游戏代码，改游戏尾焰不会影响开场片。

## 已验证（在云端，用 V165 自己的 package-lock 装的依赖）

- 类型检查 `tsc --noEmit`：通过。
- 完整构建 `npm run build`（类型检查 + 客户端 + 服务器 + 预压缩）：通过。
- 离线打包 `scripts/pack-offline.sh`：通过，开场片已嵌进离线页面。
- 模拟测试 `simtest`、联网测试 `nettest`（起了构建出的服务器）、维修测试 `landRepairTest`（74 项全过）、挂载检查 `storecheck`、电脑对手挂载 `botorigincheck`（125 架次 0 件别国弹）、突防测试 `penetrationtest`、空中对手 `airbottest`、海战 `navaltest`、航行灯 `navlightcheck`、文案 `i18ncheck`、`v134-locales-check`、地勤 `ground-crew-check`、开场离线检查 `offline-opening-check`：都通过。

## 没验证

- **没有在任何浏览器或手机里打开过**：画面、帧率、开场片在标题页的样子、涂装和铆钉叠在一起的效果、建筑倒塌、地勤动画都没亲眼看过。
- 需要 `@napi-rs/canvas` 的出图检查（如 `air-plume-check`、`plume-transition-check`、`flight-panel-check`、`kestrel-livery-check`、`district-check`）没跑，因为项目的 package.json 里没有这个包，我没有另装。
