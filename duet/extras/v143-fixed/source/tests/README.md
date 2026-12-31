# 自动测试（无浏览器）

用 Node.js + jsdom 打开游戏页面，WebGL 用 mocks.js 里的模拟实现代替，只检查游戏逻辑、
报错和资源释放，不检查画面。

    npm install            # 安装 jsdom 等依赖
    node run.js "../../Steel Horizon Offline.html" "" 3 scen_menu.js

常用场景：scen_menu（主菜单）、scen_btn（每个菜单按钮）、scen_mission（离线任务）、
scen_battle（离线对战出场，环境变量 MAP、MODE、TOD、TS、OBJ、TABS、SPW）、
scen_leak / scen_leak2 / scen_leak3（反复进出检查泄漏）、scen_ti（双岛海线）。
设置 ERRLOG=1 会实时打印报错。输出最后一行 JSON 里的 errors 是报错数。
