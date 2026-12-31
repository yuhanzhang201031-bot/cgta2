# source 文件夹

玩游戏不需要这个文件夹。它用来重建主程序、复现展品优化和跑自动测试，详见上一级的「修复说明.md」。

- `python3 build.py --check`：确认原版能逐字节还原，再套用 game/patches/ 里的补丁，写出上一级的主程序。
- `exhibit-tools/optimize_exhibits.py <原版 V143 的 exhibits 目录> <输出目录>`：重新生成优化后的展品页。
  rastercmp.js、glcmp.js、svgcmp.js 用来对比原版和优化版的渲染结果。
- `tests/`：无浏览器自动测试，见 tests/README.md。
