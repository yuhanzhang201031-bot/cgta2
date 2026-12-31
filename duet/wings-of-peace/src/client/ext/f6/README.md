# 和平之翼 · F6 静态外观

本增量只有 `src/client/ext/f6/`，无原文件覆盖、无自动注册、无整站启动逻辑。三款均是独立设计的非功能性展品，采用任意美术单位，标识、颜色和编号为原创虚构设计。机头朝 +Z，竖直方向 +Y。未制作挂载、电子对抗、航电、操作、性能、内部结构或任何武器功能。

| 展品 ID | 游戏造型 | 近 / 中 / 远三角面数 |
|---|---|---|
| fa18c · F/A-18C 潮线 06 | 短舱盖、内收肩线、圆弧侧口、浅灰蓝配深蓝橙黄 | 33,004 / 11,792 / 1,856 |
| ea18g · EA-18G 赤曜 26 | 长分段舱盖、宽肩、折角翼端、灰紫配朱红 | 34,540 / 12,696 / 1,908 |
| f16v · F-16V 翠影 46 | 单尾、腹部弧口、隆起肩线、薄荷灰配孔雀绿 | 27,032 / 10,524 / 1,828 |

## 独立查看

将源码 ZIP 解到空目录，在这个目录内执行以下命令。仅需本组源文件和通用渲染工具。无需加载游戏，勿用 file:// 直接打开 TS 入口。

```sh
npm install --no-save --package-lock=false --ignore-scripts three@0.186.1 @types/three@0.186.0 typescript@5.9.3 vite@7.1.12
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 45607 --strictPort
```

- [外观预览入口](http://127.0.0.1:45607/src/client/ext/f6/preview.html) 支持三款外观、五个视角、三档 LOD、鼠标拖动或触摸旋转、滚轮缩放、双击复位、v0 查重对照。固定视角参数可随链接保存。切换 LOD 时保持展示画幅，便于直接检查细节。
- [独立剪影验收](http://127.0.0.1:45607/src/client/ext/f6/verify.html) 对比三档外轮廓，展开下方检测明细可查看 JSON。
- 在空目录执行严格检查的命令为 `node node_modules/typescript/bin/tsc --target ES2022 --module ESNext --moduleResolution bundler --lib ES2022,DOM,DOM.Iterable --strict --skipLibCheck --isolatedModules --noEmit src/client/ext/f6/*.ts`。

## 接口

`index.ts` 只依赖本目录的造型模块和原项目已有的 Three.js。调用 `makeF6Shell('fa18c','near')` 返回独立 Group，档位可用 near、mid、far。调用 `makeF6Lod('ea18g')` 返回自动切档的 THREE.LOD，距离为任意展台单位，迟滞用于抑制反复跳档。实例不共享几何或材质。在不再使用实例时调用 `releaseF6(instance)` 释放。预览页手动切档，自动切档由独立验收页核查。

## v0 查重

输入为 Wings-of-Peace-Merged-Source.zip v0，仅对完整性和必要的外观索引做只读核查。Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，对应 `file_00000000a7c09211ba12b1843fbc60a1`。原包 21,972,211 字节，974 文件和 44 目录。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。

- `src/shared/vehicles.ts` 第 227、231 行名称字段有 F-16C 和 F/A-18E Super Hornet。仅查名录，不执行。美术 `models_air.ts` 第 105、160、388 行可定位 f16、f18 对应的造型族。
- `src/client/flightRoster.ts` 第 73–77 行与 `src/client/render/airStudyMesh.ts` 第 16–17 行可见 F-16A/B/C/D 及 Kestrel、Tern 等独立展品。`models_air.ts` 第 468–485、576–578 行可见训练展品与早期变体的造型映射。末端默认造型回退无法证明已存在某个型号。
- 在编号、别名、涂装及程序几何索引中未发现 F/A-18C、EA-18G 或 F-16V 对应的完整外观。已计入 F18C、FA18C、Legacy Hornet、Growler、Viper、Block 70/72 及中文别名等形式。归档内无 GLB、glTF、OBJ、FBX、DAE、STL、Blend 或 3DS 文件。已有近似型号全部保留。未使用 A/E 组产物。
- `audit-v0.json` 为 49 个相关文件的标签检索结果。可用 Python 3.11+ 运行 `python3 src/client/ext/f6/audit-v0.py /path/to/Wings-of-Peace-Merged-Source.zip` 复查，仅读取 ZIP 名录与标签，输出到标准输出。审查范围不包含未命名的任意二进制几何或其他版本。
- 图包的 00 对照页左侧是基线目录核查，右侧为真实新增外观。三款没有原版同型号的模型渲染。其余图含各档等画幅展示、五视角、手机宽度、无涂装剪影对照。

## 实测与边界

- 测试使用 Node 24、Vite 7.1.12、TypeScript 5.9.3、Three.js 0.186.1、Chromium 138.0.7204.0 和 SwiftShader WebGL。严格类型检查通过。
- `ui-check.json` 记录从预览页真实控件切换的 45 个组合。96 × 64 缩采样均有可见像素，45 个画布摘要不同，预览页未记录脚本或控制台错误。另检查查重开关、拖动、缩放、复位、带参数重载及 390 × 844 窄屏。资源请求仅涉及本目录、Vite 和 Three.js。
- `verification.json` 记录 9 组几何、27 张无彩绘轮廓和 21 个自动切档采样。无非有限属性、越界索引或检测到的零面积三角形。每档有 5 或 6 个独立材质网格。三视角近远轮廓交并比 99.20%–99.66%，同视角各机型近景两两交并比 70.16%–83.31%。按视角统一正交画幅，使用 360 × 238 离屏像素，未做配准、缩放优化或透视矫正。front 字段指斜前。剪影读取触发 Chromium 的同步 ReadPixels 性能警告，离屏验收完成。
- 只做模型图形与页面功能抽查。未运行整站或混合游戏代码，未测试正式菜单、实机性能或连续全角度遮挡，无合并、注册、发布或 shared 写入。版本许可和来源见 `SOURCES.md` 与 `THREE-MIT.txt`。

