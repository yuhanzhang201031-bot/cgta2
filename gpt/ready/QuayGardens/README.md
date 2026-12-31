# 潮台花园 · QuayGardens

13住宅层+1商业/门厅=14。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | QuayGardens-LOD0.glb | 5,706,972 | 76,904 | 3 | `f2de0154623ac2b81bb8b580682dc03789b8fea3cbdc5d49743b87f8eceb6dc4` |
| [far.glb](far.glb) | QuayGardens-LOD1.glb | 3,403,544 | 32,978 | 3 | `a7ba3ea4d86d9049df3282ae2f4003a33cf7e86865eaf3a21ba583375f49cdb4` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。

以下原始贴图保留原路径，内容与模型内嵌图像逐字节一致。

- [sources/brick-normal.png](sources/brick-normal.png)
- [sources/lime-plaster.jpg](sources/lime-plaster.jpg)
- [sources/ochre-brick.jpg](sources/ochre-brick.jpg)

## 静态核验

PA32 原始两档的轮廓重合率为 99.9946%，夜间平均编码亮度约增加 1.20%。远档适用于中远景。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。

源模型归档及其 SHA-256

- PA-1231-quaytower.zip  
  `2568d7f0f4150c0b6ac16963e6ac62d3c82860dba55967c69a5cde1a398ef09d`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [vaso_planta.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/vaso_planta.glb)  
  `6ad47f7851aa0c12c88aea45abce49b8f1271b583c25dcf104802ec7abca0a56`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
