# 微明湾 · 斜阳港街 MW01 ｜ 来源与许可核查

## 实际使用的开放资产

先检索了 GitHub 的 CC0 城市、街区和建筑套件，再选用可以逐件验证原件和权利的 Poly Haven 模型。近街景使用两套真正的模块化建筑立面，另有六组街具和货场道具。屋体、街区、码头和远景以本次原创结构组装。没有从其他游戏或待验素材库提取美术。

[Poly Haven 许可页](https://polyhaven.com/license) 将站内发布的模型和纹理置于 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 下。可修改、商业使用和再分发，署名自愿。站点标志、网页、预览照不随资产授权。CC0 不保证第三方商标等权利。见包内 CC0-1.0.txt。

| 作者 | 原始资产页面 | 授权 | 本样板用途及调整 |
| --- | --- | --- | --- |
| James Ray Cock | [Modular Urban Apartments Facade](https://polyhaven.com/a/modular_urban_apartments_facade) | CC0 1.0 | 3 米公寓单元。重排门窗与檐口，部分平面灰泥按原开孔边界重组三角形并调色，玻璃改用视角反光。 |
| James Ray Cock | [Modular Factory Facade](https://polyhaven.com/a/modular_factory_facade) | CC0 1.0 | 3 米砖库立面和 6 米卷门。重组窗列、砖饰和裙墙，替换玻璃着色。 |
| James Ray Cock | [Outdoor Table Chair Set 01](https://polyhaven.com/a/outdoor_table_chair_set_01) | CC0 1.0 | 沿街咖啡桌与两把折椅。整组转向及缩放。 |
| Kirill Sannikov | [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench) | CC0 1.0 | 堤岸长椅。整体缩放。 |
| James Ray Cock | [Planter Box 03](https://polyhaven.com/a/planter_box_03) | CC0 1.0 | 木花箱。加原创枝叶。 |
| Josh Dean | [Street Lamp 02](https://polyhaven.com/a/street_lamp_02) | CC0 1.0 | 门旁托臂灯。依墙安放。 |
| James Ray Cock | [Wooden Crate 01](https://polyhaven.com/a/wooden_crate_01) | CC0 1.0 | 卸货区箱组。分层堆叠。 |
| Jule Bielitz | [Industrial Storage Cart](https://polyhaven.com/a/industrial_storage_cart) | CC0 1.0 | 库门旁推车。转向摆放。 |
| Rob Tuytel | [Asphalt 02](https://polyhaven.com/a/asphalt_02) | CC0 1.0 | 沥青道路，漫反射及法线。 |
| Amal Kumar | [Clay Roof Tiles 02](https://polyhaven.com/a/clay_roof_tiles_02) | CC0 1.0 | 瓦坡屋面，漫反射。 |
| Rob Tuytel | [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08) | CC0 1.0 | 步行堤岸石铺装，漫反射及法线。 |
| Charlotte Baglioni | [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | CC0 1.0 | 街区基台与货场，漫反射及法线。 |
| Dario Barresi, Charlotte Baglioni | [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004) | CC0 1.0 | 岸墙、板缝与仓库屋面，漫反射。 |
| Rob Tuytel | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | CC0 1.0 | 坡地、绿化带和远山，漫反射。 |

Poly Haven 按资源发布，无对应 Git 提交。以每个原始文件的 SHA-256 固定快照，核对 API 给出的字节数和 MD5。完整的 42 项下载地址、作者分工、哈希、所选节点及来源接口见源码包的 SOURCES.json。模型按 1K glTF 取材，个别公用二进制链接原路径含 8k，实际使用 1K 纹理。将位置、法线、UV、索引编码为小端二进制，选择部分材质，贴图转为 WebP，实例复用。拾取公寓组件时多保留了 a1、a50、a57、a81 四种门墙备件，未计为新增资产或已显示建筑。

## 运行库和再分发

[three.js 作者](https://github.com/mrdoob/three/tree/02d4c5aa091ea8b6137db5bf1ad38819308246e3) · [npm three@0.160.1](https://registry.npmjs.org/three/-/three-0.160.1.tgz) · MIT。固定提交 02d4c5aa091ea8b6137db5bf1ad38819308246e3。原包 SHA-256 为 d462f9bb4a53d0a75f5ebba49ec1c69847f166cd1bd6cbfdd98ce0b5b7988609，已核 npm SHA-512。嵌入原版 three.min.js 的 SHA-256 为 170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa。本地自编着色器通过公开接口使用，无引擎源码修改。分发时保留 MIT 版权和许可全文，入口手记及包内 MIT-Three.txt 均有副本。

本阶段未引入 GPL 代码或模型，以上材料未给本阶段带来 GPL 源码分发义务。若以后与含 GPL 组件的工程合并并对外分发，须针对组合方式和具体版本复核兼容性、保留声明并按适用条款提供对应源码与构建资料。本表不为用户原项目或新增原创部分设定开放许可。

## 仅供观察的民用实景

先查看了下列街景、港区及山城照片。取其尺度、材料和光色关系，未下载到交付包，未用作贴图，也未复刻城市路网。

- 法国拉罗谢尔 · [Guide Charente-Maritime 港边窄面建筑](https://www.guide-charente-maritime.com/fr/tourisme/se-loger/hotels/la-rochelle-455/la-tour-de-nesle-8874.html) · [照片](https://www.guide-charente-maritime.com/_bibli/annonces/8874/hd/la-tour-de-nesle-09.jpg)。灰泥连檐、红瓦与街面遮阳篷。
- 法国拉罗谢尔 · [Camping Direct 街道及连续檐下界面](https://www.campingdirect.com/fr/camping-la-rochelle) · [照片](https://static.secureholiday.net/static/CMS/photos/000/073/000073584.jpeg?format=webp&w=1000)。步行带宽度与商铺分格。
- 日本小樽 · [LIVE JAPAN](https://livejapan.com/ko/in-hokkaido/in-pref-hokkaido/in-sapporo_chitose/article-a0005307/) · [Cotaru 运河街区](https://www.rentalcycle.cotaru.co/en/post/otaru-canal-area-guide-en/)。仓库山墙、连续砖窗与水边护岸。
- 日本尾道 · [Japan Airlines](https://www.jal.co.jp/hk/en/guide-to-japan/destinations/articles/hiroshima/ultimate-wellness-destination-in-hiroshima.html) · [Haruna Travel](https://note.com/harunatravel/n/nd393b09419b0)。山坡屋顶的遮挡层次、林带和远海。

## 原工程只读基准

用户提供的 Wings-of-Peace-Merged-Source.zip v0，SHA-256 为 106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990。只据静态地图美术代码确定对照项，未分发原包内容。未执行混合工程，未改 shared，未发布服务。没有使用往期 V168 样板或其他素材组的成品替代本次基准。
