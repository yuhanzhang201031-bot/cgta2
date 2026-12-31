# F33 查重及范围

## 唯一基线

- Wings-of-Peace-Merged-Source.zip，Library v0
- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 对应交接 file ID `file_00000000a7c09211ba12b1843fbc60a1`
- 实测 21,972,211 字节，SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`
- 974 个文件，44 个目录。复用同机上哈希、Library ID 扩展属性、版本属性均吻合的 ZIP，只读检查目录和必要的民用美术定义，没有整包解压或执行游戏代码。

## 已有外观与排除项

先按名称与路径筛选 city、urban、downtown、building、street、district、skyscraper、highrise、facade、apartment、skyline、tower、eastport、metro 等，再对照实际几何。全包未出现 .obj、.gltf、.glb、.fbx 或 .bin 独立文件，故重点审阅过程式外观，不能单凭文件名判断缺失。

| v0 的相关入口 | 已有内容与处理 |
| --- | --- |
| src/client/street/metroArt.ts 的 metroStyle、metroBuilding | twist 扭转收分塔、terrace 多级内收台阶塔、blade 倾斜刀锋楼、frame 框架塔和 pavilion 低层展亭，均跳过。保留旧街面雨篷与店铺现状。 |
| src/client/render/env.ts 的 tower、skyscraper、apartment 分支 | 跳过原单矩形体、矩形收分双段加顶饰、已有普通住宅楼。 |
| src/client/render/metroTowerDecks.ts 的 makeTowerSkyline | 跳过已有箱形远景带。未操作楼层、路径或其他内部功能。 |
| metroGround、metroGarden、metroTowerExhibit、metroShelters、metroTowerWords 中的相关命名 | 未见 F33 或本次完整构型。街具只作为本街区配景，不单独计入新模型数。 |

别名复核含 skybridge、lenticular、crescent、trefoil、clover、diagrid、双塔、连廊、月牙、三叶、菱网、瑶湾。上述文件中未找到本次组合的明确完整外观。以几何复核为准，未将“有高楼”当成“所有街区已有”，也没有对现成楼体仅换色计新。

## 本次新增

仅 `src/client/ext/f33/`，独立注册名 `f33/yaowan`。一块原创虚构滨水街区，五组高层加一座公共配景。楼组按构型计，授权 C、E 实例和 LOD 不重复计数。

| 本组 ID | 轮廓特征 |
| --- | --- |
| tide-gate 潮门 | 对向斜顶、异高双塔、两片 E 后翼、凌空双层边檐和带植栽的水平连接体 |
| amber-lantern 琥珀灯塔 | 双曲鼓腹办公楼、外置菱格遮阳与内收圆屋顶。名称指造型，不含运行中的航标 |
| three-petals 三叶 | 独立收顶的三筒围绕共同轴心，错落顶部与连续垂直肋 |
| cove 月湾 | 凹形内院、双弧挑板和弧向阳台，在平面中保留开口 |
| bookends 书脊 | C 型双卷错位排布，纵深方向相反的弧面端墙与铜色遮阳片 |
| loop-court 环庭 | 低层弧形商业展厅、屋顶种植、定制字标及水池环形雕塑，作为广场配景 |

纯视觉外壳。无坐标定位到现实城市、无真实楼内通道、无导航、碰撞、物理、交通、战斗或其他游戏逻辑。未改动其他目录、公共入口或其他组成果，未发布。
