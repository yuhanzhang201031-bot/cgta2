# 来源、许可证与取舍

## 交付边界

唯一输入为用户提供的 v0 合并源码。每架的底稿文件、ID、作者和授权状态、附加义务、具体变化及前后统计列在 `inventory.csv`。底稿模型使用项目本地路径和原始 ID 定位。原包未逐架列出作者真名、外部模型 URL 或可另外分发的授权，因此不猜测这些信息。授权范围沿用用户指定的本项目私下编辑，保留原署名、版权文件及既有许可，未作对外再授权判断。正式分发前应由权利人确认底稿可分发范围。

E6 新增的轮廓修整、几何纹样、数字笔划、分板与配色均为本次任务自建。使用项目已有的 Three.js API 和美术构建器，不随包复制依赖或原始整机源码。项目已有 Three.js 许可见 v0 的 `licenses/three.txt`。本批次没有引入外部模型、其他游戏提取物、第三方贴图、字体文件或下载脚本，没有新增第三方模型署名或再分发义务。底稿的 `licenses/OPEN-SOURCE-MODELS.json` 仅列有不属于本批次的座舱资产。

## 检索记录

2026-12-26 UTC，优先使用 GitHub 仓库检索。按 30 个 ID 保存 90 条仓库名与描述查询及返回 URL，见 `github-search.json`。每条只记录该次可见的第一页，不能证明网上不存在其他资产。带相似编号的设备、不同变体或其他机型在名称筛选时排除。下列记录是候选的评审结果，均未复制进交付件。

| 作者或维护方 | 仓库及证据 | 许可证与可能义务 | 未采用原因 |
| --- | --- | --- | --- |
| Kent Esbenshade、Dave Culp，README 另列 EnRogue 和 Gary Brown | [alexeijd/F-100](https://github.com/alexeijd/F-100/blob/main/README.md) · README blob d3897cffdb4641f00c1b6fb9c372c6bc3f34888b | README 标注 CC BY-NC-SA，版本未指明。署名、非商业、相同方式共享 | 未建立精确 D 型机身优于底稿的证据，授权带用途限制 |
| Megaf 仓库，原网格作者未从说明中确认 | [Megaf/F-104](https://github.com/Megaf/F-104) · [许可](https://github.com/Megaf/F-104/blob/main/LICENSE.md) · LICENSE blob d159169d1050894d3ea3b98e1c965c4058208fe1 | GPL v2，需保留版权与许可、标明修改、按许可提供相应源码和再分发权利 | README 没有证明是 C 型，也未确认网格级来源和可直接复用的外观优势 |
| OpenSkyHawk | [OpenSkyhawk](https://github.com/OpenSkyHawk/OpenSkyhawk) · README blob 3f3c2bbc40e6f3e7e26666715c410fcf1398e682 | 未发现适用的整机外壳许可，不推定可复用 | 搜索命中内容属于座舱项目，超出机身外形范围 |
| stagworksde，底层文件另有原作者 | [skytrails-aircraft-models](https://github.com/stagworksde/skytrails-aircraft-models) · README blob 6fc8312ece582684606aad6646857c7ca2010c6c | README 区分 MIT 工具与 GPL v2 模型，模型需按 GPL 保留声明和提供源码 | 低面数地图用资产，未确认有适合本批次的高细节同型机身 |
| Richard Harrison 等 | [Zaretto/fg-aircraft](https://github.com/Zaretto/fg-aircraft) · README blob 46a27caff830820266cdfee32028ce6925d1819d | 未认定目标资产许可 | README 所列外观不对应本批次 |
| fgx 团队，原作者未核实 | [fgx-aircraft](https://github.com/fgx/fgx-aircraft) | README.md 读取返回 404，未核实授权，不能据此引用模型 | 未确认目标版本及授权 |

另检索了 [P-59 系列照片目录](https://www.nationalmuseum.af.mil/Upcoming/Photos/igphoto/2000543090/) 和 [F-80C 照片目录](https://www.nationalmuseum.af.mil/Upcoming/Photos/igphoto/2002607968/)。仅保留检索线索，没有下载或复用照片、图样及纹理。模型为游戏美术，新增色带与编号不作为具体展机的史实记录。
