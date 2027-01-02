# metro-bake：把 GPT 的楼和店铺模型处理成游戏用的文件

都市图的公寓楼、图书馆、百货楼和商业街（`src/client/render/metroBlocks.ts`）用的是处理过的模型。这里的脚本把原模型变成
那些文件：近处那一档把颜色并进顶点（`.bin`），远处那一档是几十到几百个面，加一张从五个方向拍的贴图（`.webp`）。
只有换模型或加模型时才要跑；平时构建游戏用不到。

## 要先有什么

- Node 20 以上，在仓库根目录装好依赖：`npm ci`（用到其中的 three、esbuild、playwright-core）。
- 一个浏览器：装了 Chrome 或 Edge 就会自己找到。没有的话运行 `npx playwright-core install chromium`，或用 `--chrome` 指给它。不需要显卡。
- 原模型：`gpt/ready/<文件夹>/near.glb` 和 `far.glb`，仓库里已经有，不用另外下载。它们来自 GPT 的 `gpt/ready-v179-0101` 分支，
  许可在 `licenses/metro-models/`。

| 游戏里的名字 | 文件夹 | 是什么 |
| --- | --- | --- |
| sable | SableSwitch | 底层带商铺的高层住宅 |
| meridian | pa33-meridian-hall | 百货楼 |
| library | tidemark-library | 图书馆 |
| bakery、arcade、brick | `src/client/render/civicBistro/` | 老城区三种街屋（Bistro，CC BY 4.0），`*.near.glb`、`*.far.glb` 直接从那里读 |
| aster、harbor、loom、rill | pa39-aster、pa39-harbor、pa39-loom、pa39-rill | 四种店面 |

## 怎么跑

先拿一个模型试，结果放到别处，不动游戏里的文件：

```
node scripts/metro-bake/bake.mjs --only aster --out /tmp/metro-try
```

成功时会打印一行三角形数、层高和贴图大小，最后是 `1 done`。文件夹里有 `aster.bin`、`aster.webp`、`aster-glow.webp`、`models.json`。

全部重做，直接换掉游戏里的（`src/client/render/metroModels/`）：

```
node scripts/metro-bake/bake.mjs
```

只重做一部分时，`models.json` 里其余的模型保持原样。其他参数看 `--help`。

## 加新模型、换店铺以后

- 新模型：在 `bake.mjs` 的 `MODELS` 里加一行（名字、文件夹、贴图每米几个像素、远处那一档的格子多大），再到 `metroBlocks.ts` 里用它。
- 换了店铺（aster、harbor、loom、rill）：飞机撞店铺用的形状在 `src/shared/metroShops.ts`，跑 `npx tsx scripts/mapplay/shop-shapes-check.ts` 看还对不对得上，对不上就改那张表。
- 不同浏览器版本压出来的 `.webp` 字节会不一样，画面相同，属正常。

## 许可提醒

原七组模型（含 Meridian Hall、Tidemark Library、Loom 等）的整体分发和商用权还要逐组核实，本脚本不是授权依据。加新模型前先确认许可允许修改和分发。
