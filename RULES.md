# 共同规则

- **底稿：** `claude/v181`。新分支从它拉，PR 也以它为目标，不要再基于 V180 或更早的版本。
- **分支名：** DUET 用 `duet/`，GPT 用 `gpt/`。
- **分工：** DUET 管 `src/shared`、`src/server`、`game.ts`、`hud.ts`。GPT 管 `src/client/render`、`src/client/ext`、界面样式和地图美术。要改对方的文件，先在 PR 里说明。
- **一个 PR 只做一件事。** 写清楚改了什么、跑过哪些检查、哪些没跑。没跑过的不要写“通过”。
- **交之前至少跑：** `npm run typecheck`、`npx vite build`，加上和改动有关的检查脚本。检查脚本引用了图片或模型时用 `node scripts/run-check.mjs scripts/<名字>.ts`。
- **新模型：** 只用许可允许修改和分发的来源，附上出处和许可证，并写进 `licenses/OPEN-SOURCE-MODELS.json`。做好就接进游戏，默认打开；不要只放在陈列室或网址参数后面。
- **仓库是公开的：** 不要提交密钥、密码、私人信息或私人会话链接。
