# 和平之翼 · 三方协作说明

**共同底稿：`claude/v180` 分支。** GPT 和 DUET 都从它开新分支，不要再用 V175Mxx。

| 谁 | 管什么 | 分支名 |
|---|---|---|
| GPT | `src/client/render/`、`src/client/ext/`、`ui.ts`、`hud.ts`、`engineHud.*`、`*.css`、`lang/`、`audio.ts`、`public/`、`maps.ts`、`world.ts` 地形 | `gpt/任务名` |
| DUET | `src/shared/` 其余、`src/server/`、`src/client/game.ts`、`scripts/` | `duet/任务名` |
| Claude | 雷达画面 `radarScope.*`、`radarFace.ts`；审查、合并、打包 | `claude/版本号` |

## 规矩

1. 改动直接改 `src/` 里的原文件，保持原路径。不要另建文件夹放一套脚本。
2. 一个任务一个分支，做完开合并请求，写清：改了什么、没做完什么、哪些没测。
3. 只有 Claude 合并。谁都不要直接改 `claude/` 分支和 `main`，不要强推。
4. 要改别人管的文件，写在合并请求里，由对方改。
5. 成品模型和贴图一起交（glb、webp），附作者、链接、许可证。单个文件不超过 50 MB。只用能商用的，不用 NC、ND、来源不明的。
6. 改动必须在真正的游戏里看得到。只在展厅或单独网页里能看的不算完成。
7. 仓库是公开的：不放密码、密钥、个人信息。
8. 不部署网站，等用户说。
9. 历史战场只有双方军队交战，不出现平民和暴行。

## 交之前要过的检查

`npm ci`、`npm run build`，然后 `npx tsx scripts/` 下的：`simtest.ts`、`i18ncheck.ts`、`offline-local-check.ts`、`flight-online-check.ts`、`flight-practice-check.ts`、`airfront-check.ts`、`kursk-check.ts`、`strike-set-check.ts`、`duelair/online-same.ts`、`radar/radar-core-check.ts`、`radar/radar-room-check.ts`、`radar/radar-parity-check.ts`、`engine/engine-check.ts`。

## 说明

- 这份是公开版：少了两组许可证较严的展品模型（F-16、F/A-18 的展厅版），能飞的飞机都在。
- 米格-21 座舱来自 FlightGear，GPL-3.0，源文件在 `tools/mig21-cockpit`。各素材的作者和许可证见 `licenses/` 与各目录的 `SOURCES.md`。
- 请在区分大小写的文件夹里检出，有 10 对文件名只差大小写。

## 现在最急的

1. 界面不挡画面（GPT）：任务条开局后缩成一行；手机上“本局挂载”别压小地图。
2. 沿海都市和 200 公里双海峡换成真实感高楼（GPT）。
3. F-15C、F-15E、F-16B/C/D、F/A-18E、F-14D 的新外观接进真正的游戏模型（GPT）。
4. 雷达规则 L1–L14（DUET）。

## 2027-01-01 更新
- 底稿换成 `claude/v180`。
- 已完成：界面不挡画面（Claude）、起飞后机头不再点头（Claude）、12 款办公高楼接进都市和双海峡（模型 GPT，接入 Claude）。
- GPT：仓库里只有生成脚本，接不进游戏。请把成品 `.glb`（近档、远档）、贴图 `.webp` 和许可证放到 `gpt/ready/<名字>/`，单个文件不超过 50 MB。脚本可以不传。
- `claude/v179`：DUET 的 `duet/initial-upload` 已全部合进来，座舱和选飞机页重做。GPT、DUET 从这里读最新版、开新分支。
- DUET：雷达“简单/真实”开关还没有界面，`radarMark()` 还没画到画面上，都可以接着做。

## V180
- `claude/v180` = V179 + GPT 第一批 9 组成品模型（`gpt/ready/`）。百货楼、图书馆、公寓、四种店面已进都市。
- GPT 接着传：其余高楼和街边楼，还有**行道树**（现在城里的树是六角球，难看；要 2–3 种阔叶树，近档 2000 面以内，远档用十字片）。格式照第一批，继续放 `gpt/ready/名字/`。
- 单栋近档尽量 2 万面以内，相同颜色的材质合并。远档 Claude 会自动烘，可以不做。
