# 青折角 · VerdeCorner

首层商业+10层窗带=11占用外部层。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | VerdeCorner-Near.glb | 4,356,052 | 56,976 | 6 | `52d12c6dba08b7017df577b581564c7839a2c859e70495c2cf64612d7892c746` |
| [mid.glb](mid.glb) | VerdeCorner-Far.glb | 3,161,108 | 41,116 | 5 | `2f09a565ba5e6d358429f0daaca895285d90fb5e91bf5f61f1560aff98aa6d2b` |
| [far.glb](far.glb) | VerdeCorner-Distant.glb | 2,313,712 | 28,235 | 5 | `8eebbd3d6f929573d3ce201871a6a4f04306c67db1afdab210d0b9413f63d8b2` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。
纹理仅存在于原始 GLB 内。

## 静态核验

PA122 原 Far 作为过渡档，PA132 Distant 作为远档。中档到远档的主视角暮景平均亮度变化为 −0.235%，发光位置重合率为 99.816%。近档多一张浅色砂浆纹理。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。

源模型归档及其 SHA-256

- PA122-青折角L形混合用途楼.zip  
  `95be38209e18d26ae0070170b1b9498b6cd64276d7b0047e385405cc17af1848`
- PA132-青折角更远档独立补件.zip  
  `d1418cde1904721290e63f9f5afc75b2b62eb2a8f8f35b9c977ef143e42d0d53`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [banco_praca.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/banco_praca.glb)  
  `72e923e6de5a3558a32e3203d2885213ba39f1c5dbbcc049f7b64fcb38b0b32e`
- [vaso_planta.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/vaso_planta.glb)  
  `6ad47f7851aa0c12c88aea45abce49b8f1271b583c25dcf104802ec7abca0a56`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
