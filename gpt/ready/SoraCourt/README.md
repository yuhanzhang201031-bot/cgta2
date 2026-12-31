# 空庭 · SoraCourt

左12/中14/右11客房层+同一首层。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | SoraCourt-LOD0.glb | 7,511,916 | 99,100 | 5 | `099b9fb9b6fd607770dccd44b653c36fca9cd3a30739757ee50656dee8899332` |
| [far.glb](far.glb) | SoraCourt-LOD1-v2.glb | 5,785,440 | 68,678 | 5 | `e0273bb3d8bf46936572dad49720ec972dc5ae8cbc5cc2f3d24caac12a586335` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。

以下原始贴图保留原路径，内容与模型内嵌图像逐字节一致。

- [sources/basalt-stone.jpg](sources/basalt-stone.jpg)
- [sources/cedar-grain.jpg](sources/cedar-grain.jpg)
- [sources/shell-stone-normal.png](sources/shell-stone-normal.png)
- [sources/shell-stone.jpg](sources/shell-stone.jpg)
- [sources/white-satin-stone.jpg](sources/white-satin-stone.jpg)

## 静态核验

远档选 PA59-v2，原件近档不变。旧远档夜间编码亮度变化为 +5.718%，修订后为 +0.065%。本组不叠加可选角缝补片。远档仍有 68,678 个三角面。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。

源模型归档及其 SHA-256

- PA-59-SoraCourt.zip  
  `40c928f2a3a353d8e83de9a34a0beaa712539c098a7d2269baec2c075071b533`
- PA-59-v2-SoraCourt.zip  
  `8723934bb94ca5cc867224a2c7e8da5ccb539a557a9ee642190ef1c0494ac03a`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [banco_praca.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/banco_praca.glb)  
  `72e923e6de5a3558a32e3203d2885213ba39f1c5dbbcc049f7b64fcb38b0b32e`
- [vaso_planta.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/vaso_planta.glb)  
  `6ad47f7851aa0c12c88aea45abce49b8f1271b583c25dcf104802ec7abca0a56`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
