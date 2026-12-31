# 日弧 · HelioArc

主翼16/副翼12办公层+共享底层大厅。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | HelioArc-LOD0.glb | 14,561,856 | 245,748 | 3 | `ce445134926852e0936d805bc70f529e1150239f41d8d097efd9302b9ca8af4b` |
| [mid.glb](mid.glb) | HelioArc-LOD1.glb | 6,143,476 | 98,162 | 3 | `630153ae3fd97d96d63ec1b178dcbe2a1ac22b1fa54df10e41da43dee3e3f982` |
| [far.glb](far.glb) | HelioArc-LOD2.glb | 2,835,720 | 38,734 | 3 | `9a887ca2ab056933259e157834b6363e87082997ea24f9feb70351b83f845792` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。

以下原始贴图保留原路径，内容与模型内嵌图像逐字节一致。

- [sources/anodized-bronze.jpg](sources/anodized-bronze.jpg)
- [sources/lime-stone.jpg](sources/lime-stone.jpg)
- [sources/porcelain.jpg](sources/porcelain.jpg)

## 静态核验

有条件使用。近档较重。PA169 显示中档到远档的正面窗格和发光区域几何重合率分别为 90.65% 与 88.83%。极远档仅供远处静态展示，切换时应保留中档。此处重合率来自几何可见性检查。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。
PA46 的极远档另附[衍生成果许可](LICENSE-far.txt)。

源模型归档及其 SHA-256

- PA-43-HelioArc.zip  
  `411843aa6dfec1e2710da3f04ee4b0d558124378082bc2b9c8ea9bf88315a15e`
- PA-46-CrossHeight.zip  
  `aff2c25db6c1849a64e4fd0ddcbecc5c7eb58df44577acebf47239488cb3b6b4`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [bebedouro.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/bebedouro.glb)  
  `27d9107f37b922f49b51534f9c51931daf923ff403d0fc88544d57e5d49b729c`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
