# 锌窗庭 · OrielCourt

主翼18/副翼15住宅层+共用首层商店门厅。层数指虚构楼件外观可辨识的窗带或外部层级。

## 模型与贴图

| 文件 | 原模型 | 字节 | 三角面 | 内嵌图像 | SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
| [near.glb](near.glb) | OrielCourt-LOD0.glb | 7,663,376 | 101,672 | 4 | `ffde146e023c0d82d4fe709d16467e4a111471896ed2c41b0c997dc9567084e4` |
| [mid.glb](mid.glb) | OrielCourt-LOD1.glb | 4,880,164 | 51,890 | 4 | `6ea96d2235ebe3f76275ca525895a25c8b6b548167a093ca2a87612229175bd0` |
| [far.glb](far.glb) | OrielCourt-LOD2.glb | 4,032,280 | 37,376 | 4 | `c123b15285365395be030f4196c4ca92b076c80128c5cff8227d947dfd3e2541` |

模型内含全部材质图像，加载时没有外部 URI。原档未提供独立 WebP。

以下原始贴图保留原路径，内容与模型内嵌图像逐字节一致。

- [sources/entry-stone.jpg](sources/entry-stone.jpg)
- [sources/russet-brick.jpg](sources/russet-brick.jpg)
- [sources/russet-normal.png](sources/russet-normal.png)
- [sources/zinc-weathering.jpg](sources/zinc-weathering.jpg)

## 静态核验

PA104 新远档与中档正面轮廓重合率为 100%。PA128 同尺度暮景的近远发光位置重合率约 94.66%，建议保留中档过渡。

Blender 4.3.2 已逐档从空场景重新导入，近远档外接边界一致。三角数按场景实例计，贴图数按每个 GLB 内嵌图像计。上述画面结论来自既有静态实渲和外观核验记录。本次未重新渲染，未验证动态切换、帧率或设备表现。

## 来源与授权

建筑及材质由本项目原创制作，使用范围见随附的[原始许可](LICENSE.txt)。

源模型归档及其 SHA-256

- PA-38-OrielCourt.zip  
  `6e99571f0712ba9a35f6e371d598f0b9120f37989d12881ee5a3e2b646d0f5f5`
- PA-1231-PA104-OrielCourt-LOD2补件.zip  
  `ddf37bb649b594ac47973de24016f4d03d31d8ee18ab8498d83de8ca517f3dc1`

配件来自 Kayque Rotondo 和 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。CC0 1.0 适用于以下上游配件。随附[许可原文](sources/LICENSE)和[作者记录](sources/CITATION.cff)。

- [poste_luz.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/poste_luz.glb)  
  `6187c15c04bc8d4883bd1a27a1d9789d98aa7c2599531dca77b9b58e7bf3d61f`

[原始许可链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) · [原始署名链接](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/CITATION.cff)
