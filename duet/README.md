# 和平之翼（duet/）

浏览器里玩的 3D 陆海空对战游戏，能离线打电脑，也能开服务器联机，界面有中文、英文、日文。

这个文件夹是 Claude Duet 手上最新的完整源码：**V175M8 四个包合在一起，再打上 2026-12-31 的本周总补丁**（99 个文件，雷达、新飞机、两个战场、导弹、空中停车、地图配合）。V175M12、V175M17 的源码没有收到过，不在里面。

## 先看这几点

- **没有用真的依赖包跑过。** 做总补丁的云端电脑没装 three、tsx、esbuild、vite，检查是用自己写的三维数学替身跑的。装好依赖后要把检查全部重跑一遍，`npm run build` 也要先过一次。
- **没有在真的浏览器和手机上打开过**打完总补丁的版本。
- 仓库是公开的，有几样东西故意没放，见“没放进来的东西”。

## 文件夹

| 位置 | 是什么 |
|---|---|
| `wings-of-peace/` | 游戏的完整源码，要玩、要改都在这里 |
| `extras/` | 为这个项目写过、但没有并进上面那份源码的代码：独立模块、出图和检查工具、制图脚本。游戏运行用不到 |
| `docs/` | 本周总包的说明和检查原文，H1–H5、雷达 L1–L14B、地图配合各包的说明 |
| `文件清单.md` | 每个文件的作用和大小 |

### wings-of-peace/ 里面

| 位置 | 作用 |
|---|---|
| `package.json`、`package-lock.json` | 依赖清单和命令 |
| `tsconfig.json`、`vite.config.ts`、`vite.shots.config.ts` | 类型检查、网页打包、截图用开发服务器的配置 |
| `.env.example` | 服务器能设的环境变量，没有密钥 |
| `index.html`、`public/` | 网页入口、图标、菜单样式、展品页 |
| `src/client/` | 画面、界面、输入、声音、联网。`main.ts` 是入口，`game.ts` 管一局游戏，`ui.ts` 是菜单和机库，`hud.ts` 是战斗界面，`radarScope.ts` 是雷达屏 |
| `src/client/render/` | 飞机、坦克、军舰、地形、天空、特效、座舱和仪表的模型代码 |
| `src/client/ext/` | 外接的模型和展品模块，每个文件夹自带说明、来源和许可 |
| `src/client/intro/`、`street/`、`deck/`、`dive/`、`big/`、`lang/`、`credits/` | 进场动画、街区和倒塌、甲板、潜水、大地图画面、三种语言文字、开源名单 |
| `src/shared/` | 规则和模拟，离线和服务器共用。`match.ts` 一局对战，`room.ts` 房间，`ai.ts` 电脑玩家，`physics.ts` 移动，`combat.ts` 命中和伤害，`vehicles.ts` 载具数据，`missiles.ts` 导弹，`maps.ts` 和 `world.ts` 地图，`nav.ts` 找路 |
| `src/shared/radar/` | 雷达：`specs.ts` 数值，`core.ts` 搜索、跟踪、锁定，`matchRadar.ts` 接进对局，`pilot.ts` 电脑怎么用雷达 |
| `src/shared/flight/` | 超机动飞行模型 |
| `src/shared/duelair.ts`、`duelMatch.ts`、`duelAi.ts`、`duelGunners.ts` | 新飞机离线对战的性能、规则、电脑飞行员、炮手 |
| `src/shared/airfront.ts`、`airfrontMaps.ts` | 不列颠空战、硫磺岛空战 |
| `src/shared/engineOut.ts`、`engineAi.ts`、`mapFit.ts`、`landingAi.ts`、`buildingShape.ts` | 空中停车、地图配合、电脑降落、楼的碰撞外形 |
| `src/server/` | 联机服务器（`index.ts`）和大地图读盘（`bigmaps.ts`） |
| `scripts/` | 测试和检查脚本，离线版打包脚本 |
| `dev/` | 要开着开发服务器和 Chromium 的画面检查、模型查看页 |
| `deploy/`、`Dockerfile`、`render.yaml`、`DEPLOY.md` | 部署用的配置和说明，没有实际部署信息 |
| `licenses/` | 第三方素材和程序的许可全文，`OPEN-SOURCE-MODELS.json` 是游戏内开源名单 |
| `gpt-tasks/`、`CHANGELOG.md`、`STATUS.md`、`REBUILD_REPORT.md`、`MERGE-NOTES.md`、`MAPNOTES.md`、`FULL-V165-说明.md` | 以前的任务书、更新记录和报告，原样保留，里面的日期和状态是当时的 |

### extras/ 里面

| 文件夹 | 是什么 | 和主源码的关系 |
|---|---|---|
| `radar-v1/` | 按年代分的雷达、反射面积、空空导弹数据表，12-26 做 | **没并进主源码**。主源码用的是后来重做的雷达（H1、L1–L14B）。补丁要打在 V165-1226k 上，这个仓库没有那份源码 |
| `damage-v1/` | 飞机分 14 个部位受损、脱落、拉断，12-26 做 | **没并进主源码**。补丁要打在 1226k 加 `radar-v1` 上。新文件另放在 `新增文件/` |
| `engine-core/`、`engine-bridge/` | 重写的玩法核心和它与旧代码的对接层，没做完 | 没接进游戏，能单独跑测试 |
| `map-200km/` | 从公开测绘数据做 200 公里地图的脚本 | 游戏里的代码已在主源码，地图数据不在 |
| `flight-model/`、`engines/`、`missiles/`、`airframe-detail/` | 飞行模型、发动机、导弹外形、铆钉接缝的独立模块和工具 | 模块已接进主源码，这里是最初的独立版和工具，以主源码为准 |
| `new-jets/`、`coldwar-jets/`、`cockpit-interior/`、`cockpit-panels/`、`instruments/`、`instruments-v2/`、`liveries/`、`ground/`、`ships/`、`vehicle-detail/` | 各块的出图、测量、检查工具和说明 | 做出来的游戏代码已在主源码；旧的整文件副本没有重复放 |
| `duet-parallel/`、`duet-map-fit/`、`替身和检查工具/` | 离线试打、截图脚本；三维数学替身和没装依赖时的检查办法 | 只给检查用 |
| `perf/`、`repair/`、`review/`、`legacy-fixes/`、`integration/`、`round4-1226/`、`round7-1226/`、`merged-1226k/` | 性能、维修、通查、合并时写的检查脚本 | 修复本身已在主源码 |
| `opening-v165/` | 开场片的剪辑和火焰脚本 | 视频没放，见下面 |
| `v143-fixed/` | 更早的 V143 压缩版的修复补丁和测试 | 只留作记录；原版程序包没放，所以不能直接重建 |
| `gpt-handoff/` | 给 GPT 用的数据检查脚本、版本对比脚本 | 只给合并用 |

## 运行方法

要 Node.js 18 以上（开发用的是 22）。

```bash
cd duet/wings-of-peace
npm ci
npm run build
npm start
```

然后打开 http://localhost:8080 。改代码时开两个终端：

```bash
npm run dev:server
```

```bash
npm run dev
```

只玩离线的话，`npm run dev` 一个就够，地址是 http://localhost:5173 。

服务器设置见 `.env.example`。程序不会自己读 `.env`，要这样启动：

```bash
node --env-file=.env dist/server/server.mjs
```

### 测试

```bash
npm run typecheck
npm run test:sim
npm run test:flight
npx tsx scripts/radar/radar-core-check.ts
npx tsx scripts/strike-set-check.ts
npx tsx scripts/mapplay/whole-match.ts pacific combined
```

- `scripts/radar/` 里还有 scan、room、find、loss、pilot、perf、parity 七项雷达检查。
- `npm run test:net` 要先构建并启动服务器。`npm run test:browser`、`npm run test:mp` 要有 Chromium，路径写在 `dev/*.ts` 里。
- 没装依赖时的检查办法在 `extras/替身和检查工具/`：先把 `shim/three` 放进一个 `node_modules` 文件夹，再改脚本里写死的 `/home/user/...` 路径。
- `engine-core`、`engine-bridge` 不用装包，在 `extras/engine-bridge` 里跑 `node --test "test/**/*.test.ts"`。

### 200 公里大地图

数据约 3.6 GB，不在仓库里。有数据时解压到 `wings-of-peace/maps/map200/`（里面要有 `manifest.json`），或者用 `MAPS_DIR` 指过去。没有数据时游戏照常运行，只是地图列表里没有“双峡 200 公里”。重做的脚本在 `extras/map-200km/制作脚本/`，要自己下载公开测绘数据。

## 已完成的功能

- **对战：** 空战、陆战、海战、陆海空混战，离线打电脑或联机开房；占点和歼灭两种目标。
- **地图：** 太平洋、沙漠、高山、都市四张；离线还有库尔斯克坦克战、不列颠空战、硫磺岛空战；200 公里大地图（要另外的数据）。
- **雷达（离线）：** 天线真的在扫，扫到才看见；搜到、跟踪、锁定分开；先不稳再丢；新老告警器不同；每架有自己的扫描角；电脑也只能靠雷达和眼睛。
- **新飞机离线对战：** 21 架有自己的性能和武器；147 架原来只有外形的飞机也有自己的飞行性能。
- **四款导弹：** 鹰击-62、鹰击-8、战斧、风暴阴影能挂、能发射、能被干扰。
- **空中停车：** 被打停、憋停、滑翔、空中重启，玩家和电脑都有。
- **地图配合（离线）：** 电脑坦克过隧道和桥不那么容易卡，电脑飞机会回机场降落补弹，飞机撞楼按画面里的形状算。
- **更早做完的：** 超机动飞行、座舱和仪表、涂装、降落维修、建筑倒塌、性能优化、开源名单。

## 没做完的

- 《本周任务》里的 K1–K23 一项都没有按要求做，因为细节没有收到。
- **两个雷达开关没有界面：** 离线的“简单雷达”（`settings.simpleRadar`），联机开房时的雷达选项（`RoomOpts.radar`）。联机默认仍是旧规则。
- **屏幕外面的目标框**还画在敌机真实位置，看起来像透视，要改成画在 `game.radarMark(id)`（`hud.ts`）。
- 雷达三档扫描宽度在手机上没有按钮。
- 选飞机页还写着“新增机型共用街机操控”，已经不对了（`formalAirLooks.ts` 的 `lookWords`）。
- 单人飞行练习没有接空中停车；双发只剩一台时机头不会偏。
- 分部位损伤、`engine-core` 新核心没有并进来。

## 已知问题

- `airfront-check` 有一项没过：硫磺岛日本那边一局只出现 6 种飞机，要求 7 种，换随机种子会过。
- `flight-bot-check` 有一项没过：空战里电脑没用过失速机动。没打补丁的 V175M8 也一样，可能是替身的原因。
- `radar-parity-check`、`shipbots`、`engine-check`、`flight-model-check` 因为缺依赖没有跑成。
- `kursk-check` 用时钟当随机种子，偶尔会不过。
- 24 局自动对局第一次过了 22 局，200 公里图有两步读盘太慢（501 和 1163 毫秒），单独重跑都过。
- 电脑起降检查 35 次成 29 次。高山图蓝方机场跑道两头被山挡着，电脑降不下来。
- 高山图东隧道口的坡太陡，坦克会卡；隧道只有 12 米宽，一次只能过一辆。
- 手机横屏上，“超机动”按键盖住了大半个“锁定”按键（`style.css` 的 `.b-pst`）。V175M12 改没改过这里不知道。
- 200 公里图里，联机的红方坦克出生点在坦克找路范围外面。
- 手感全是估的，没有真人飞过。

完整的检查结果在 `docs/本周总包-1231/`。

整理进这个文件夹以后又用替身抽查了几项：雷达核心 117 项、房间 29 项、丢失 61 项、导弹 1487 项、`engine-bridge` 12 项都过，联机默认房间 16 局和总包的结果逐位相同。

## 没放进来的东西

| 没放的 | 原因 | 影响和办法 |
|---|---|---|
| 开场片 `src/client/dawn.mp4`、`dawn.webm`，静帧 `dawn.jpg` | 片子和原声的来源还没确认，公开后收不回来 | `dawn.jpg` 换成了这里新画的渐变图，标题页会直接显示静帧。确认来源后把原来三个文件放回去就行 |
| 私人涂装和兑换码 | 只给本人用 | 源码里只有兑换入口 `privateSkin.ts`，没有图片、加密文件和兑换码 |
| `.openai/hosting.json` | 里面有发布站点的项目编号 | 留了 `hosting.example.json`，发布时自己填 |
| 200 公里地图数据，9 个压缩包共 3.6 GB | 单个文件超过 GitHub 的 100 MB 上限 | 见上面“200 公里大地图” |
| 各版本的离线版网页、构建产物、旧的整包源码 | 构建产物，或已被主源码取代 | `npm run build` 后用 `scripts/pack-offline.sh` 打包离线版 |
| 已经并进主源码的旧补丁、旧的整文件副本 | 内容已在主源码，放两份会混 | 不影响 |
| `extras/` 各块的预览图、视频、跑分原始数据 | 不是代码，体积大 | 用各自的工具可以重新生成 |
| V143 的压缩程序包 | 构建产物 | 只影响 `extras/v143-fixed` 重建 |

## 许可

- 仓库没有写整体的开源许可，所以默认保留全部权利。要不要加、加哪种，由仓库主人决定。
- 第三方素材各有自己的许可（CC0、CC BY、CC BY-SA、GPL、MIT、OFL、ODbL），全文在 `wings-of-peace/licenses/` 和 `src/client/ext/*/` 里，转发时要一起保留。`f16`、`f18`、`f19`、`f20`、米格-21 座舱等用了 GPL 的模型，会影响整个游戏能选哪种许可。
- 查过来源记录，没发现用了禁止转发或限非商业的素材，标了这类许可的只是当时没采用的候选。`public/` 里的图标和菜单背景图没有写来源。
- `wings-of-peace/README.md` 是早期写的，里面“没有第三方素材”那句已经过时，以这里为准。
