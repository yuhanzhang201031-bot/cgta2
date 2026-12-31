# D1 地表素材

Poly Haven 资产许可见 https://polyhaven.com/license 和 https://creativecommons.org/publicdomain/zero/1.0/ 。7 个 zuujis-cc0 镜像的 LICENSE 逐字节相同，随附原文 CC0-1.0.txt。作者按 https://api.polyhaven.com/assets?t=textures 的 authors 字段记录，括号表示原站分工。仅使用资产文件，未使用预览图或网站内容。

通过 GitHub 组织 zuujis-cc0 的 polyhaven-textures 系列检索。每组附固定提交链接，下载自镜像或其 MANIFEST.tsv 内列出的 dl.polyhaven.org 原站，逐一核对 Git blob 与清单 SHA-256。所有运行时数据均在本地。

按下方 0 至 14 的顺序逐行排列成 4×4 WebP 图集，最后一格留空。中、高、极高画质每格 1024²，低画质每格 512²。独立高度图每格 512²。原始颜色按通道去均值，以 128 为中心保留亮度与色差，控制反差，再按地图原有色调和材质配色在着色器中还原。原始位移图按 2% 到 98% 分位拉伸，降采样到 512²，压入运行时数组的透明度通道，只用于材质混合和表面明暗。未用于几何位移。低画质只加载独立 512 色彩图集。

## 0 · leafy_grass

Charlotte Baglioni (All)  
https://polyhaven.com/a/leafy_grass  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/leafy_grass/1k/leafy_grass_diff_1k.jpg  
SHA-256 cfa40bc9d9417d1852db8753a8d5917f110c40101179f63543c382e39bc05e4a  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/leafy_grass/1k/leafy_grass_disp_1k.jpg  
SHA-256 3c78000885796046cc90cec2a61abea0f65cd8fb6585ac2a7b5987f73c5aa98e  

## 1 · withered_grass

Charlotte Baglioni (All)  
https://polyhaven.com/a/withered_grass  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/withered_grass/1k/withered_grass_diff_1k.jpg  
SHA-256 8bebfb639ef74f651bc445526c46c845beee52a86d831848b82eb2bbbf2d98ee  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/withered_grass/1k/withered_grass_disp_1k.jpg  
SHA-256 a49673e103a735d0ffecae1cd63d2bb7aba76316bab6dc50b12051537271cbee  

## 2 · brown_mud_dry

Rob Tuytel (All)  
https://polyhaven.com/a/brown_mud_dry  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/brown_mud_dry/1k/brown_mud_dry_diff_1k.jpg  
SHA-256 a56281b644de614787340f3db45e28d2f72ec32fc19a442f99002bae0ab11398  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/brown_mud_dry/1k/brown_mud_dry_disp_1k.jpg  
SHA-256 b903d2b713606b6b5cb5c21628f40399f2be58b4a63ee7b87896138c7a486465  

## 3 · rocky_gravel

Dario Barresi (Processing), Dimitrios Savva (Photography)  
https://polyhaven.com/a/rocky_gravel  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/rocky_gravel/1k/rocky_gravel_diff_1k.jpg  
SHA-256 96ca2e89a5b5d9413217dddaf6b217afccd2cc5ef39a1dbc2a2939aac4cac38e  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/rocky_gravel/1k/rocky_gravel_disp_1k.jpg  
SHA-256 75c9d8a650ecad341718860fc8733357543b2e1cb96280a05712db08457011ec  

## 4 · cliff_side

James Ray Cock (Photography), Jenelle van Heerden (Processing), Dario Barresi (Photography)  
https://polyhaven.com/a/cliff_side  
https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/cliff_side/1k/cliff_side_diff_1k.jpg  
SHA-256 5c6858541108fc34e5726ecf4d8d942d6301155c489e7341619260f2909570c5  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/cliff_side/1k/cliff_side_disp_1k.jpg  
SHA-256 ea5b276f7ecc84e0f8052229499d0db2af56907e26a66768509047fdff3507bd  

## 5 · sand_02

Charlotte Baglioni (All)  
https://polyhaven.com/a/sand_02  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/sand_02/1k/sand_02_diff_1k.jpg  
SHA-256 1429b1930308f623f3d9ff56315b0c894004731c239019353ff9bfefabe70ee9  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/sand_02/1k/sand_02_disp_1k.jpg  
SHA-256 444aa919830734cf18b692a670ecd8d9c684d8c7a7630151aad29e94f861ddd2  

## 6 · damp_sand

eye-candy.xyz (All)  
https://polyhaven.com/a/damp_sand  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/damp_sand/1k/damp_sand_diff_1k.jpg  
SHA-256 3b26e6033205d4c774bb8c48bda8081b5a369e01ac701a0dcaa7ddc1f484f1de  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/damp_sand/1k/damp_sand_disp_1k.jpg  
SHA-256 09c96d60a67116e30803e10630922eff0e3fed39284149fe64e177ed4c25afc2  

## 7 · snow_02

Rob Tuytel (All)  
https://polyhaven.com/a/snow_02  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/snow_02/1k/snow_02_diff_1k.jpg  
SHA-256 523a4e69c90b96d787dd69b897f29a2b3761a017024405c60aa630d1e8e9009a  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/snow_02/1k/snow_02_disp_1k.jpg  
SHA-256 aa3e8bcb3158bd27ce69c60aa6ba73370c3f15009788d4b95371e53b4d8e6214  

## 8 · asphalt_02

Rob Tuytel (All)  
https://polyhaven.com/a/asphalt_02  
https://github.com/zuujis-cc0/polyhaven-textures-asphalt-and-bitumen/blob/a6078abb83dd42a754203a3df95007e2735b0159/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-asphalt-and-bitumen/blob/a6078abb83dd42a754203a3df95007e2735b0159/asphalt_02/1k/asphalt_02_diff_1k.jpg  
SHA-256 1aa5ce99f58a625c71d48cfc3e68b65ca85ccb00f39e045c0a928608a0ea25ed  

https://github.com/zuujis-cc0/polyhaven-textures-asphalt-and-bitumen/blob/a6078abb83dd42a754203a3df95007e2735b0159/asphalt_02/1k/asphalt_02_disp_1k.jpg  
SHA-256 9e651a0fdb6f9749e9cd7a85b0f470b76c4b1a96837bd7ff30fb5f6bea92d3f1  

## 9 · concrete_floor_02

Rob Tuytel (All)  
https://polyhaven.com/a/concrete_floor_02  
https://github.com/zuujis-cc0/polyhaven-textures-concrete/blob/aec5170acc4bcfe672a09f5103e2bb5f016db73d/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-concrete/blob/aec5170acc4bcfe672a09f5103e2bb5f016db73d/concrete_floor_02/1k/concrete_floor_02_diff_1k.jpg  
SHA-256 6db84a6d87dc50508b9d134d6fbd2b7e876b8081a5f43a118a249ca18de73af5  

https://github.com/zuujis-cc0/polyhaven-textures-concrete/blob/aec5170acc4bcfe672a09f5103e2bb5f016db73d/concrete_floor_02/1k/concrete_floor_02_disp_1k.jpg  
SHA-256 83e828fc3a4f3b0bbd9d92757cab67e56b5e22e7f1bbd3f5fbef241f30be6529  

## 10 · aerial_grass_rock

Rob Tuytel (All)  
https://polyhaven.com/a/aerial_grass_rock  
https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_grass_rock/1k/aerial_grass_rock_diff_1k.jpg  
SHA-256 57b8041bfe0d0f01430e4dbaad45e7ddddf0a9fc97317f90dbc51f7b0d9e1b5d  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_grass_rock/1k/aerial_grass_rock_disp_1k.jpg  
SHA-256 c2eb4b602346c28c1641b9976704e177542cca0452d5d96900c790cb58685d46  

## 11 · aerial_rocks_02

Rob Tuytel (All)  
https://polyhaven.com/a/aerial_rocks_02  
https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_rocks_02/1k/aerial_rocks_02_diff_1k.jpg  
SHA-256 708373b2af7fd07ac8de1500556006aaf904c41a99985a849cacc78874f38eac  

https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_rocks_02/1k/aerial_rocks_02_disp_1k.jpg  
SHA-256 f8df3ed278b28255935d90ef0927cae075445a3a761890df79d3c70b468210ef  

## 12 · aerial_sand

Rob Tuytel (All)  
https://polyhaven.com/a/aerial_sand  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/aerial_sand/1k/aerial_sand_diff_1k.jpg  
SHA-256 d5195c44aec087d2a30d3ca3a3fa3458a1898986e0572e9a8043f8245598557a  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/aerial_sand/1k/aerial_sand_disp_1k.jpg  
SHA-256 198c0b945961b4c04e06b1386da65a4873eda6dcc051d03aed10005e85f8a385  

## 13 · snow_field_aerial

Rob Tuytel (All)  
https://polyhaven.com/a/snow_field_aerial  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/snow_field_aerial/1k/snow_field_aerial_col_1k.jpg  
SHA-256 902e1fef8f1bcc2f158fbb118239e29159978fd7b8e241d2d0f404b8dbecf718  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/snow_field_aerial/1k/snow_field_aerial_height_1k.jpg  
SHA-256 4e657d6d49b4f2ca250754cad0fbeead6316d125572395ea1cc131b490b646fe  

## 14 · dirt_aerial_02

Rob Tuytel (All)  
https://polyhaven.com/a/dirt_aerial_02  
https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/LICENSE  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/dirt_aerial_02/1k/dirt_aerial_02_diff_1k.jpg  
SHA-256 6a039c20e1e702733b88c429c06994cc9403c1a049e72af70750db1ea3e3e743  

https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/dirt_aerial_02/1k/dirt_aerial_02_disp_1k.jpg  
SHA-256 4bcc0629ece3eb5e2a2379968f3e8858a6e65cbd89082a8c0e85e2b59cafa97d  
