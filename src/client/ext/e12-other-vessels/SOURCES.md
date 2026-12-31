# E12 素材来源与许可记录

## 随包内容

| 项目 | 作者或来源 | 授权及义务 | 使用方式 |
| --- | --- | --- | --- |
| Ternlight、Lantern Reef、Borealis 的新增外观 | 本次 E12 原创，基于用户交付的 v0 虚构船型 | 按用户委托用于本项目，v0 的已有权利及声明仍适用 | 沿用宿主的轮廓、配色、舱室基准、原有材质和距离切换。新几何、字形和颜色由本目录代码生成 |
| Saffron | 本次 E12 原创，虚构的历史风格沿海商船 | 无第三方模型许可或署名附加项 | 分段船壳、货舱、甲板、驾驶室、吊杆、搭载小艇和索具均在本目录生成 |
| Juniper | 本次 E12 原创，虚构的历史风格港区支援船 | 无第三方模型许可或署名附加项 | 分段船壳、支架、棚顶、木箱、舱楼、护舷和搭载小艇均在本目录生成 |
| 画面检查 | 本次 E12 离线渲染 | v0 美术使用范围同原项目 | 图包保留原画面像素。图册采用设备自带字体，无字体文件 |
| Three.js 0.186.1 | [three.js authors](https://github.com/mrdoob/three.js/blob/r186/LICENSE) | MIT。若分发库或其重要部分，保留版权与许可全文 | 沿用 v0 依赖，不在此 ZIP 中重新分发库代码 |
| esbuild 0.25.12 | [Evan Wallace](https://github.com/evanw/esbuild/blob/v0.25.12/LICENSE.md) | MIT。若分发工具或其重要部分，保留版权与许可全文 | 仅构建和离线检查，沿用 v0 开发依赖 |

外部模型、网格、图片、贴图、字体文件及外部游戏提取资源的引入数量均为零。未对用户原作设定新的公开许可证。现有项目依赖的 MIT 许可副本见 `DEPENDENCY-NOTICES.txt`。审阅差异仅含必要的 v0 上下文。

## 唯一底稿

- 用户发送的 `Wings-of-Peace-Merged-Source.zip` v0，21,972,211 字节。Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。
- SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。共 1,018 个条目，逐条 CRC 校验通过。
- 用于造型对位的渲染文件包括 `src/client/render/workboats.ts`、`models_naval.ts` 的船壳网格函数、`models_bb.ts` 的斜面块、`kit.ts`、`studioBrush.ts`、`marinePack.ts`、`shipLod.ts`。苏-35S 的外观参照为 `su35CanopyArt.ts` 中贴面封边、玻璃色阶和小尺寸反光处理。没有引入飞机零件。
- 本地临时测试使用 v0 三款民船的绘制轮廓数据及渲染器所需的曲面取样函数。未改写底稿或项目共享目录，也未打包原站脚本。

## 先查 GitHub，再查开放素材

检索日期为工作环境 UTC 2026-12-26。下表均为未采用候选。仅查看索引和许可说明，未下载这些模型。义务一栏仅记录候选页所述授权边界，不代表已经获得额外权利。

| 检索对象 | 发布者、URL | 页面许可和潜在义务 | 排除原因 |
| --- | --- | --- | --- |
| 调查船 | [NTNU Ship Lab / shiplab，Gunnerus](https://github.com/shiplab/gunnerus) | 数据集 CC BY-NC 4.0。署名、标示修改、保留许可链接，并限制商业使用。工程文档另列 CC BY-SA 4.0 | 非商业限制，且不匹配原船。未使用工程文档 |
| 旧式船型 | [lukebrady 展示项目](https://github.com/lukebrady/blackwake-pirate-ship-viewer) 中列出的 Kenney 资产 | 该项目将特定船模标为 CC0 1.0，无强制署名。项目代码授权另计 | 帆船题材与既有作业船及本次两艘蒸汽风格展示船不匹配 |
| 货船 | [Hellenic / cargo-ship](https://github.com/Hellenic/cargo-ship) | 仓库标 MIT，使用适用部分需保留版权及许可。无单一网格的可核验独立来源 | 交互游戏项目，未采用任何游戏资源 |
| 货船 | [ShubhraneelG-ui / cargoShip3JS](https://github.com/ShubhraneelG-ui/cargoShip3JS) | 自述仅列学习及演示使用，未查到该 GLB 作者和完整修改、再分发许可 | 无法确认可按项目需求修改和分发 |
| 货船 | [Kenney，Watercraft Kit / Ship Cargo A，Flockbay 条目](https://flockbay.com/assets/ship-cargo-a/) | 条目标注 CC0 1.0，无强制署名。原作者页面未独立复核 | 未见适合 v0 的贴合式舱壁、历史风格货舱与分级网格 |
| 救援艇 | [kernelCAD，Rescue lifeboat](https://kernelcad.com/catalog/marine/rescue-lifeboat/) | 页面列 CC0 1.0，无强制署名。未列独立个人作者 | 低面数小道具，无法提供现有救援船甲板所需细节 |
| 商船 | [Grab3D，Cargo Ship](https://grab3d.com/models/vehicles/cargo-ship/) | 页面列 CC0 1.0，无强制署名。原始作者资料在未下载的包内，未单独核验 | 现代风格集装箱船，外形与目标年代不匹配，亦未决定替换现有补给船 |

许可索引见 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)、[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)、[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 和 [MIT](https://opensource.org/license/mit)。

检索词记录如下。

- `site:github.com civilian rescue boat lifeboat 3D model glb CC0 tugboat coastguard`
- `site:github.com research vessel oceanographic survey ship model gltf CC0 3D`
- `site:github.com cargo ship steamship merchant vessel freighter low poly 3d model CC0 license`
- `site:github.com "cargo ship" .glb "license" freighter 3D model asset`
- `site:github.com ship cargo steamer model .obj transport 3D merchant CC-BY`
- `CC0 rescue boat lifeboat CC0 3D model free boat ship game gltf search and rescue`
- `cargo ship steamer 3D model glb CC0 public domain cargo vessel steam boat Blender historic asset`

