# 外接模块（钢铁前线 V165 接入）

这里是离线做好的四块独立模块，原样复制进来，只把 `three/addons/` 改成了项目里用的 `three/examples/jsm/`。
每个被 TypeScript 引用的 `.js` 旁边有一个 `.d.ts` 写明类型。

- `newjets/`：10 架新喷气机外形（来自 steel-horizon/new-jets）。
- `airframe/`：机体铆钉、接缝着色器（来自 steel-horizon/airframe-detail）。
- `engines/`：发动机数据、转速滞后、尾焰和马赫环（来自 steel-horizon/engines；喷口三维模型、飞行模型和超机动这次没接）。
- `missiles/`：导弹模型、尾焰、烟迹（来自 steel-horizon/missiles）。
