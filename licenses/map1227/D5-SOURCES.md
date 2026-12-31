# D5 · 阿尔卑斯海岸美术来源

适用普通版 Wings-of-Peace-V175M17-Source.zip，地图重做 2026-12-27。仅在本地使用下列五个文件的像素数据。均取自 zuujis-cc0 的 Poly Haven 镜像，下载时对照各固定提交的 MANIFEST.tsv 核验长度和 SHA-256。作者见各资产原页，允许商业使用和修改。CC0 1.0 许可全文随包，原站 https://polyhaven.com/license 和 https://creativecommons.org/publicdomain/zero/1.0/ 。

## rock_face_03_diff_1k.jpg

- 作者为 Dario Barresi（摄影）、Rico Cilliers（处理），CC0 1.0
- https://polyhaven.com/a/rock_face_03
- https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/rock_face_03/1k/rock_face_03_diff_1k.jpg
- https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/LICENSE
- 927082 字节，SHA-256 为 `ea48e0e47ad42c8bd312476178b1248ec66f0eb19156a26a1c222f2a40caaf2d`

## rock_face_03_disp_1k.jpg

- 作者为 Dario Barresi（摄影）、Rico Cilliers（处理），CC0 1.0
- https://polyhaven.com/a/rock_face_03
- https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/rock_face_03/1k/rock_face_03_disp_1k.jpg
- https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/LICENSE
- 264231 字节，SHA-256 为 `fb053bfd46cef976da9cfee67f045367469cddd69469dcacd67d3fca4bd41545`

## aerial_grass_rock_diff_1k.jpg

- 作者为 Rob Tuytel，CC0 1.0
- https://polyhaven.com/a/aerial_grass_rock
- https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_grass_rock/1k/aerial_grass_rock_diff_1k.jpg
- https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/LICENSE
- 666655 字节，SHA-256 为 `57b8041bfe0d0f01430e4dbaad45e7ddddf0a9fc97317f90dbc51f7b0d9e1b5d`

## aerial_rocks_04_diff_1k.jpg

- 作者为 Rob Tuytel，CC0 1.0
- https://polyhaven.com/a/aerial_rocks_04
- https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_rocks_04/1k/aerial_rocks_04_diff_1k.jpg
- https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/LICENSE
- 841479 字节，SHA-256 为 `5ac472016a6740bd3c62b1d719bf128e0659022fb35853f4e847737522337ffa`

## snow_04_disp_1k.jpg

- 作者为 Rob Tuytel，CC0 1.0
- https://polyhaven.com/a/snow_04
- https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/snow_04/1k/snow_04_disp_1k.jpg
- https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/LICENSE
- 143210 字节，SHA-256 为 `72e073823e0973a2130c0cf66840bd9a79b01b3df5ec8005f32a9cc1c97cdf3c`

## 检索与取舍

本次 GitHub 仓库检索词及结果，检索范围为名称或描述，未做无结果即全网不存在的推断。

1. `polyhaven-textures-stone` · 找到石质系列镜像，选第 3 仓岩壁和主仓航拍岩块、草石。
2. `polyhaven-textures-ground-and-terrain-5` · 找到第五仓并选雪面微起伏。
3. `polyhaven-models-nature-2` · 核过 fir_tree_01 的 1K 清单，六段网格合计超过 470 MB。底稿已有可分级的冷杉，沿用该网格。
4. `polyhaven-textures-wood` · 找到木材系列镜像。木屋保留客户端原有分格窗、夜间亮窗和瓦面图集，无需另引木纹。
5. `alpine chalet cc0` · 未返回匹配的仓库。沿用底稿原 chalet、gable、box 几何和分栋标记。
6. `low poly fir cc0` · 未返回匹配的仓库。
7. `ez-tree` · 查到 Daniel Greenheck 的 MIT 生成器。项目已有 grove，未引入新依赖。
8. `polyhaven-textures-roof` · 未返回匹配的仓库，沿用底稿 roofTileTexture。

候选核对链接（未打包）：

- https://github.com/zuujis-cc0/polyhaven-models-nature-2/blob/5f89c413a214d77895d7cfecb3fdc8d6fc48c1ea/MANIFEST.tsv
- https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/LICENSE

## 离线纹理

把各扫描灰度按均值和标准差标准化，R 保存岩壁颜色与凹凸的组合，G 保存航拍碎岩，B 保存草石和雪面起伏。使用无颜色空间转换的通道采样。高档 WebP 为 1024²，604138 字节，低档为 512²，128720 字节。两档共 732858 字节，每次仅加载一档。光照前将细节叠回原场景，无几何位移。冷杉采用原版 grove.ts 的 fir，木屋复用 env.ts 的分材质批次。在原木屋阳台和屋檐范围内布置构件、改配色，未附加外部建筑或植物模型。

