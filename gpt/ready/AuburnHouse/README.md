# 赭石庭 · AuburnHouse

10标准客房层+屋内客房层+首层=12占用层。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | AuburnHouse-LOD0.glb | 7,833,468 | 103,450 | 4 | `d95887ab1563c4a717b68b27d90a1e9cea8a0883b51c6459d0af7cf1ec894207` |
| [far.glb](far.glb) | AuburnHouse-LOD1.glb | 4,827,920 | 52,608 | 4 | `fa6182ce4aef04ceb9dfabdf83b533c850a895315509febb3d1a19d833976e83` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。

以下原始贴图保留原路径，内容与模型内嵌图像逐字节一致。

- [sources/ashlar-normal.png](sources/ashlar-normal.png)
- [sources/blue-slate.jpg](sources/blue-slate.jpg)
- [sources/carved-stone.jpg](sources/carved-stone.jpg)
- [sources/honey-ashlar.jpg](sources/honey-ashlar.jpg)

## 静态核验

PA50 终版已修入口。原昼夜实渲对照的轮廓重合率为 99.9774%，夜间平均编码亮度约增加 1.00%。远档仍有 52,608 个三角面。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。

源模型归档及其 SHA-256

- PA-50-AuburnHouse.zip  
  `754598a162216f194e949f32cfbe6726c0a48401ba32b5a4e8564f8b0d91c8f7`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [banco_praca.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/banco_praca.glb)  
  `72e923e6de5a3558a32e3203d2885213ba39f1c5dbbcc049f7b64fcb38b0b32e`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
