# PA175 · 无资产图鉴中文输入法保护／真实浏览器阻塞记录

**本轮真实浏览器/真机验收未完成。** 没有安装大浏览器、远程发布测试站点，也没有降低沙箱安全限制。原PA166图鉴、PA147选型交接页和PA-1231-ui普通信息卡原件全部保留。独立修复只有一个明确的图鉴中文搜索缺陷，不冒称整个项目或G16、正式游戏界面通过。

## 实际环境检查
- Chromium 在系统中只有包装器，实际浏览器二进制目标不在。现有 Playwright Python 包不能弥补这个缺失；未下载浏览器。
- 本机另有 WebKitGTK MiniBrowser 及相关库，但当前无 DISPLAY/Wayland 显示，程序确实报不能打开显示，Python GI 缺 WebKit2 typelib。尝试借用现有 Xorg dummy 虚拟显示：禁用 TCP、临时授权 cookie，Xorg 因不能建立监听套接字退出。单独的最小本地 AF_UNIX socket 创建即 EPERM，早于监听或连接，故不试图规避。
- Slicer 中有 QtWebEngine 子进程，但其自带平台插件只有 xcb；系统 PyQt5 的 QtWebEngine/QtWebKit 接口不存在。未尝试混装不同构建的 Qt 插件，也未禁用 Chromium 沙箱。
- 因此，PA166/PA147/信息卡在真实浏览器的折叠、键盘焦点、窄屏边界、缺图视觉、视频播放、复制权限、真机和系统输入法候选窗口尚未重新验收；此前数学布局和模拟事件结论仍只代表其原有范围。详细阻塞在 browser-environment.json。

## 本次确凿源缺陷（非原18项用例重复）
原 PA166 viewer-fixture.js 在 query input 每次触发时直接调用 act() 并重建结果。中文输入法候选字未提交时，带 isComposing 的输入会被当成真正查询；而在组合中按 Escape 也会被旧全局键盘处理清空整个搜索。

新增 test-ime.cjs 分别执行原始和修订的真实 viewer 函数，使用同一规范化的原测试目录和**模拟DOM/合成输入法事件序列**，实际复现：
1. 已搜索“青灰”（1/5）后输入法预编辑变成“青灰q”，旧版立刻提交该临时值、结果变0/5；组合期间 Escape 被 preventDefault，旧查询清空。取消后相同文本才恢复。轨道重建计数从初始2次到最终5次。
2. 新版 compositionstart/compositionend 跟踪预编辑状态，input 在组合期间不提交；Escape 不抢输入法事件。临时“青灰q”继续出现在输入框预编辑文本中，**已提交查询**保持“青灰”及1/5，组合取消时轨道重建仍2次。
3. 从空查询完成“青灰”的组合提交，模拟组合期间两次 input（包含有 isComposing 和无该属性的情况）；旧版轨道计数 [1,2,3,3,4]，新版 [1,1,1,2,2]，完成只刷新一次，紧接同值 input 不重复提交。
4. 遵守原生变体：keydown 中 isComposing 或 legacy keyCode 229 不拦截；组合结束后的普通 Escape 仍清空。实际旧失败与新通过数据均在 ime-regression.json。

单文件改动不触碰模型、样式、图鉴原图、真实目录、开发者许可数据或旧18用例。单文件修订中没有外部依赖。顺序与输入法事件真实浏览器兼容性仍需另外测试，不将模拟序列当成可验证所有操作系统IME。

## 使用
- 保留 PA166 原ZIP，SHA256 9e790d7b7ff1c07a03f3325415853bfa026bcef37bc5fcd8ea9aa798712d684b。
- 原 viewer-fixture.js SHA256 400c0e6973abe8ce99677e95d79998237aaabab7bbb7f33ab52ac1941cfce295。新版 viewer-fixture.js SHA256 568858796254cc6e23748ef2828341c0d38f53cfed03aeb2e5eb9c6303b5aba6。
- 将 PA166 ZIP 解到新的本地文件夹，保持原件作为备份。若原SHA匹配，由使用者明确选择替换工作副本的 viewer-fixture.js，或参考 ime-fix.diff 应用；其他文件不覆盖。
- 新用例：node test-ime.cjs /path/to/unchanged-pa166-folder，从此补件目录执行。运行的是两份真实代码和模拟DOM，需Node18+、无真实素材、无网络。
- 对照旧套件：从原ZIP新解压的无资产目录，叠加单文件修订后实际运行 node test.cjs，旧18项通过，记录 baseline-regression.json。旧测试结果不重复统计为新功能。
- 真浏览器验证建议在有合法本地浏览器的机器打开副本 index.html（无需网络）。选择中文输入法，先查询“青灰”，试输入未提交拼音、Escape取消与确认词；核对检索结果和读屏提示；再核普通 Escape、左右键、窄屏滚动。现有无资产测试页面没有真实素材，不能作为真实图片真实性或移动端通过证据。
- 没有向GitHub提交、发布或改任何游戏或网络系统。
