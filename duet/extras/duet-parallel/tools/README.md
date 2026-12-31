在 Node 里跑真的客户端并截图（不是浏览器）：jsdom + headless-gl + @napi-rs/canvas，虚拟时钟。
装：npm i --ignore-scripts gl@next @napi-rs/canvas jsdom；再到 node_modules/gl 里 npx prebuild-install。
用法见 duel.mjs：duel({repo, look:'spitfire', form:{...}}) 从菜单点进空战；H.run(秒)、H.draw=true、H.grab()。HTML 文字面板不会画出来。

## 补充（H2 交付后）
- `fly.mjs`：用键盘和鼠标输入来飞。`layout.mjs` 和 `shot.mjs`：按样式表算出面板和手机按键的位置，合成一张带界面的图。
- `example-play-and-shoot.mjs`：H2 用的完整例子，参数是 机型 种子 秒数 输出前缀 [touch 宽 高 要拍的状态]。
- 用法：把这个文件夹复制到共享文件夹以外，`npm install`，再 `REPO=你的源码目录 node example-play-and-shoot.mjs f16d 7 60 /tmp/a`。
- 它不是浏览器，说明里请写清楚：文字面板和按键是按样式表补画的。
