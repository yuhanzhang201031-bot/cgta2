# 和平之翼 · E11 战列舰外观补丁

本包只增加十种既有战列舰的外观层。全部源文件位于 `src/client/ext/e11-battleships/`。公用文件的三处接线单独放在 `models_bb.diff` 中，供主合并方审核。只解压本包不会在游戏中启用新外观。

## 接入范围

1. `surface.ts` 按现有分类与 ID 匹配十种调色和布局。位置沿用渲染器的局部 X 横向、Y 向上、Z 向舰首。顶点跟随绘制出来的 `dy` 和 `hb`，不另设世界比例或原点。未识别的 ID 和其他分类保持原样。
2. `hull.ts` 增加贴合舰体的舷缘、铆接线、漆面流痕、雨眉、带压边和玻璃反光的圆舷窗。普通甲板边缘增加格栅、低系缆桩和盘绳。沿用原有 `clearTrim` 为小艇和舷梯留位。保留既有主轮廓，外形变化集中于上缘与细节，不替换船壳。
3. `bridge.ts` 在原有带窗的舰桥层铺设折角窗带、窗框、反光、短肋、百叶、滴水檐与窗台。玻璃亮带来自顶点色，未增加屏幕反射或透明物体排序。取景中保留了部分原有门窗。
4. `deck.ts` 以固定种子绘制 768 × 1024 木纹和同尺寸凹凸图。包含错缝、木塞、纤维、填缝及侧边高光。十型复用一对贴图并缓存分型材质。无需下载资源。
5. `checks/` 包含独立复验工具和临时绘图模板。模板由脚本填入底稿的指定绘图函数后编译，不属于运行入口。

超近景用原有 `dp` 承载细部，缩远后由 `p` 保留桥窗的遮檐、窗台和转角底色。原有木甲板的 UV 投影比例继续生效。漆面接缝复用涂装材质，装饰面复用 `dockTrimMetal`。没有新增帧更新、动画控制器、相机或全局 LOD 阈值。

## 主合并方审阅

在干净 v0 项目根目录保留相对路径展开源码包。下面第一条检查适用性，第二条仅供审核通过后合入使用。若同一公用文件已有其他补丁，应保留现有改动并人工核对三个接线位置。

```sh
git apply --check src/client/ext/e11-battleships/models_bb.diff
git apply src/client/ext/e11-battleships/models_bb.diff
```

公用目标只有 `src/client/render/models_bb.ts`。新增三个导入、在 `house` 的带窗分支调用舰桥外观，在 `hullAndDeck` 的原有修饰后调用舰体外观并为甲板选择材质。撤销独立接线可用 `git apply -R --check` 核对后再以 `git apply -R` 回退本 diff。没有改动其他组文件、共享定义、后端、联机或物理。未触及炮塔、武器、火控和雷达。没有提交或发布。

## 独立复验

测试所用环境为 Linux、Python 3.12、Playwright、Git、Chromium 143.0.7499.0 的 SwiftShader、Node 24、Three.js 0.186.1、@types/three 0.186.0、esbuild 0.25.12、TypeScript 5.9.3。中文截图使用 Noto Sans CJK SC。依赖、浏览器及临时构建产物均不随包分发。可在项目外的独立空目录运行，当前目录只需具备上述 Node 依赖的 node_modules 及写入临时目录的空间。也可用 Playwright 自带的 Chromium 并省略 E11_BROWSER。

```sh
E11_BROWSER=/path/to/chromium python3 /path/to/src/client/ext/e11-battleships/checks/review.py /path/to/Wings-of-Peace-Merged-Source.zip ./e11-new-capture
```

脚本只接受指定哈希的 v0 原件，输出路径必须是新目录。它在临时目录检查和应用 diff，做严格类型检查，按许可范围选取绘图代码并检查打包输入，再由 Playwright 在内存中提供展示页。网络请求只匹配测试页面和本地构建文件。脚本输出十张对照 PNG、一张入口测试截图和 results.json。

详细边界、逐型面数、底稿与检索记录见 `ACCEPTANCE.md` 和 `SOURCES.md`。
