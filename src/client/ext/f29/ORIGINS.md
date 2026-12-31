# F29 · 基线、外观查重与来源

## 指定基线

仅使用 Wings-of-Peace-Merged-Source.zip v0。以现有只读副本核对 Library 身份扩展属性和版本，再核对字节数、SHA-256 和 ZIP 目录计数。仅从压缩包内读取必要的外观条目，未解包整站，未执行原包代码。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 任务指定文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- 21,972,211 字节，974 文件，44 目录。
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

## 变更前与变更后

核查原包文件名、外观名录、显示名称、本地化别称和形状选择键。对候选 ID、中英文名做 Unicode NFKC 归一、忽略大小写及常见分隔符，在选定 35 份名录及外观文件的短字符串和路径中检索，六组均未命中。核查 ZIP 文件名录未见独立 GLB、glTF、OBJ、FBX、DAE、STL 或 Blender 模型文件。进一步按车体、行走外形与顶部剪影组合对比程序化美术入口，避免只凭名称作决定。

- 在 `src/shared/vehicles.ts` 只核查地面车辆外观名录。15 个重型车 ID 为 m1a2、leo2a7、chally2、leclerc、t90m、t80bvm、t72b3、type99a、type96b、type10、type90、k2、merkava4、ariete、strv122。另四个为 m3a3、bmp2m、wheeled_atgm、laser_aa。
- 重点比对 `src/client/render/models_ground.ts`、`models_tank.ts`、`ifvDetail.ts`、`groundFinish.ts` 和 `src/client/lang/` 中的名称。原有 Bradley / bradley、BMP-2M / bmp2m、Skorpion / wheeled8 和 HELIOS-M 激光防空车 / laser8 都保留。未沿用既有八轮底盘、完整履带车或固定场景外观。
- 另查 `inspectionCart.ts`、`repairCrew.ts` 及街景 `art.ts`、`rolling.ts`、`harborSedan.ts` 等车辆造型。既有勤务车、厢车和轿车没有以下组合。A、E 和其他 F 组未作为素材来源，未对它们执行写入或运行。此结论只覆盖指定 v0，未把其他未合并成果当作可用资产。

| 新作 | v0 判定 | 区分依据 |
| --- | --- | --- |
| f29_swift · 绯羽 | 未见完整对应 | 双侧羽冠 · 四轮长车身 |
| f29_vault · 穹灯 | 未见完整对应 | 穹顶灯舱 · 六轮平板车 |
| f29_scute · 翠垒 | 未见完整对应 | 三层鳞甲 · 四组短履带 |
| f29_span · 虹桥 | 未见完整对应 | 彩色拱廊 · 双舱宽体车 |
| f29_ray · 雪鳐 | 未见完整对应 | 折翼风筝 · 前滑橇后履带 |
| f29_glow · 紫萤 | 未见完整对应 | 花瓣萤灯 · 后置宽滚轮 |

v0 无同款旧图。图包第一张以基线状态和本次实渲作对照，第二、三张专门比较新增模型的近远景。未将远景或其他车型作为改前图片。

## GitHub 检索与许可

制作前用 GitHub 仓库检索，查询词为 `"low poly" "vehicles" CC0`、`"sci-fi" "rover" CC0 models`、`"stylized" "support vehicle" gltf`、`"sky shield" "vehicle" CC0`、`"vehicle pack" Kenney CC0`。后四个查询当次未返回候选。第一个查询中筛查了下列三个仓库的固定提交说明和车辆目录。检索范围有限，未找到能直接满足这些虚构造型组合的可用成套模型，故逐车自制。未下载候选网格，未采用游戏拆包或外部纹理。

### [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/README.md)

- 固定提交 `7936e2e069c0dee5804eff67b023a3f982af415d`
- 仓库作者 kayquer，仓库注明 Kayque Rotondo 参与开发，源于 Cláudia Dias Roxinol 教育项目的原作。
- 仓库说明为 CC0 1.0，允许修改、商用与再分发，不要求署名。市政箱车、消防车和清运车等为城市套件，不含所需特殊轮廓。

### [Vuena/free-low-poly-toy-cars-cc0](https://github.com/Vuena/free-low-poly-toy-cars-cc0/blob/833c8ed7b16431198b15ea0caef910a08014f1ef/README.md)

- 固定提交 `833c8ed7b16431198b15ea0caef910a08014f1ef`
- 作者 Vuena，仓库为其五款原创玩具车样本。
- 免费样本为 CC0 1.0，允许使用和修改，无强制署名。付费扩展另有许可，不在筛选范围。五款四轮玩具车不匹配本组的顶部美术和底部组合。

### [mintdotgg/free-low-poly-models](https://github.com/mintdotgg/free-low-poly-models/blob/bcb74f5d3b7d1f8e2488e3849a283381d7b40523/README.md)

- 固定提交 `bcb74f5d3b7d1f8e2488e3849a283381d7b40523`
- 整理者 mintdotgg。仓库列出 Quaternius 和 Kenney，[车辆条目](https://github.com/mintdotgg/free-low-poly-models/blob/bcb74f5d3b7d1f8e2488e3849a283381d7b40523/models.json) 的作者为 Kenney。
- 车辆清单标为 CC0-1.0，说明允许修改和商用，免署名。平板车、拖拉机和赛车等公路模型没有所需车体和装饰组合。

## 实际采用项

六辆车的外壳、材质配色、标识、顶饰、远景网格、预览着色器与导出代码均由本任务自制，未引入上述第三方模型，无对应的外部固定提交、许可复制或署名义务。原项目权利声明不变。预览使用浏览器原生 WebGL 2 和系统字体。独立复核仅使用本机缓存的 [Three.js](https://github.com/mrdoob/three.js) 0.186.1（mrdoob 及贡献者，MIT），未在交付包分发其代码。如另行分发该依赖，应保留其版权和许可声明。

