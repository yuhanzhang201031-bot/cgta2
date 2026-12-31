# 钢铁前线 · 新版玩法核心（engine-core）框架方案

版本：方案 v1（2026-12-20）。代码目录：`steel-horizon/engine-core/`。参考：`full-v165/` 的 V165 完整源码（只读，不改）。

这份文档有两个读者：一是你，看新版怎么玩、和旧版有什么不同；二是“提前准备好引擎对接”任务，它要按第 5 节的接口边界把新核心接到现有客户端（渲染、座舱、音效）和服务器上。

---

## 1. 目标和原则

1. **重写的是“玩法核心”**：对局流程、核心循环、规则、模拟（移动、武器、伤害、维修、占点、得分）、AI、网络同步。渲染、模型、座舱、音效、开场片都不在这里，它们通过接口接进来。
2. **服务器权威，同一份代码跑在线和离线**：和旧版一样，Node 服务器和浏览器离线练习用同一份模拟代码。
3. **确定性**：固定步长 40 Hz，所有随机数来自对局种子，实体按编号顺序更新，不读系统时间。同一种子、同一输入，结果逐位一致（测试里有哈希校验）。这让回放、自动测试、平衡测试都可靠。
4. **零依赖**：核心不依赖 three.js 或任何第三方包，自带向量/四元数。服务器更轻，测试直接用 Node 跑。坐标系和单位与旧版完全一致（Y 向上、机头 +Z、米/秒/弧度、地图边长 10240 米、中心为原点），渲染端不用换算。
5. **模块小而清楚**：旧版一个 `match.ts` 1500 行包办一切；新版按系统拆开，每个系统只读写自己负责的数据，接口有类型。
6. **新旧并存**：提供“经典规则”预设，数值和 V165 一致；提供旧协议适配说明（第 7 节），对接期间旧客户端也能接到新核心。

---

## 2. 旧版主玩法摸底（V165）

读的文件：`src/shared/match.ts、entity.ts、physics.ts、combat.ts、vehicles.ts、missiles.ts、naval.ts、armory.ts、landRepair.ts、ai.ts、room.ts、protocol.ts、world.ts`，`src/server/index.ts`，`src/client/net.ts、game.ts`（网络部分）、`deck/`。

### 2.1 旧版怎么玩

- **模式**：空战 / 陆战 / 海战 / 合成（`MODE_CLASSES`），目标是团队死斗或占点。
- **兵力**（tickets）：占点模式 500 + 60×每队人数，死斗 60 + 22×每队人数。损失载具扣兵力：喷气机 6、坦克 5、反坦克车 4、激光车 4、护卫舰 8、驱逐舰 10、巡洋舰 13、战列舰 15，固定激光站 5。
- **占点**：陆地点只算地面载具，海上点只算舰船，空战模式下飞机低于 600 米飞过算占领（半径至少 700 米）。占领速度 陆 0.08/秒、海 0.04/秒 × min(3, 人数差)。每 3 秒，占点多的一方让对方扣 2×点数差。
- **出生**：任意载具随便选，不花钱，阵亡 5 秒后重生（AI 6–12 秒）。出生保护 飞机 4 秒、其他 8 秒，开火即解除。
- **维修**：地面车/舰船按“维修”键（舰船 10 秒、冷却 45 秒；地面车 10 秒，缺人 14 秒，冷却 20 秒）；飞机落在本方机场停稳后地勤维修（小修 0 秒、中修 5 秒、大修 10 秒）；三类补给圈（空 10 秒、陆 8 秒、海 20 秒）满血满弹。
- **伤害**：飞机按部位打掉发动机/操纵/机翼（每次 −0.5）和起火；坦克按装甲区域判穿深、跳弹、乘员、弹药殉爆；舰船三个舱段、进水、起火、弹药库殉爆。
- **武器**：机炮、坦克炮、舰炮群、导弹（红外/雷达/空地/制导炸弹/反舰/防空/驾束/锁定攻顶/鱼雷）、激光、舰载近防（炮、导弹、激光）。
- **AI**：按模式权重挑载具，喷气机、地面车、舰船、无人机、激光站各有行为。
- **网络**：40 Hz 模拟，20 Hz 快照，JSON 数组，所有实体全发。**真人玩家的位置由客户端自己算好发上来**（服务器只拦瞬移），服务器只模拟 AI。

### 2.2 旧版的问题（这次重写要解决的）

| # | 问题 | 后果 |
|---|---|---|
| 1 | `match.ts` 一个类包办出生、消息、武器、弹道、导弹制导、近防、占点、得分、快照 | 改一处牵动全身，很难加新玩法 |
| 2 | `Ent` 是所有兵种字段的大杂烩 | 不清楚哪些字段对哪种载具有效 |
| 3 | 真人移动由客户端说了算 | 加速、穿墙、飞行模型作弊都拦不住；新飞行模型没法在服务器校验 |
| 4 | 飞机状态只有“沿机头的速度” | 没法表达迎角、侧滑，超机动/过失速（另一个任务在做）接不进来 |
| 5 | 随机数用时钟做种子，还有 `Math.random` | 结果不可复现，平衡测试要靠固定种子的补丁 |
| 6 | 所有实体每次全发，JSON | 带宽大，而且客户端拿到全图敌人位置（透视作弊） |
| 7 | 没有“发现/侦察”概念 | 锁定只看距离和角度，雷达、隐身、烟雾作用很弱 |
| 8 | 出生没有代价 | 阵亡没有成本，强载具无限刷，飞机挂满重弹没有取舍 |
| 9 | 建筑在模拟里打不坏 | 建筑倒塌只是客户端动画，不挡视线的变化、战略目标都做不了 |
| 10 | 三套维修机制各自为政 | 规则不统一，新载具类型要写三遍 |
| 11 | 事件是无类型的 `any` | 客户端和服务器容易对不上 |
| 12 | 本地街机规则靠往 `Match` 上挂可选钩子 | 规则扩展没有正式入口 |
| 13 | 服务器上用 three.js 对象，每步大量临时 `new Vector3` | 垃圾回收压力大 |

---

## 3. 新版玩法设计

### 3.1 对局流程（状态机）

```
lobby（等人、选卡组） → warmup（15 秒：可出生、武器保险、不占点）
  → battle（主战斗）
  → overtime（时间到但有点正在被落后方占领时，最多加时 60 秒）
  → ended（20 秒结算） → 回到 warmup（同一房间下一局）
```

结束条件：一方兵力归零；或时间到（加时结束）兵力多者胜，相等平局。

### 3.2 核心循环

```
选卡组（每人最多 5 个载具槽）
  → 花“兵力点”出生（载具 + 挂载）
  → 战斗：侦察发现目标 → 锁定/射击 → 击毁、助攻、占点、炸战略建筑
  → 赚兵力点
  → 回机场/补给点/港口：维修、补弹
  → 阵亡或换车：用攒下的兵力点出生更强的载具，或重挂更重的弹
```

这是旧版没有的“出生代价”：好载具、重挂载要攒点数，阵亡有成本，打得好才能开更贵的东西。这一点是设计上需要你拍板的（见第 10 节），我默认开启，同时保留“经典规则”预设完全按 V165。

### 3.3 兵力点（requisition，“标准规则”默认值，都在 `rules/presets.ts` 一处可调）

| 项目 | 默认值 |
|---|---|
| 开局兵力点 | 400 |
| 出生费用 | 坦克/反坦克车/激光车 100（本局第一辆地面车免费）、喷气机 250、护卫舰 150、驱逐舰 250、巡洋舰 350、战列舰 450 |
| 挂载费用 | 空空弹每枚 +5，空地/制导炸弹/反舰弹每枚 +15 |
| 同一卡组槽重复出生 | 每次 ×1.5，最多 ×3 |
| 保底载具 | 点数不够时，地面模式总能免费出一辆最便宜的地面车，空战模式总能免费出一架不带对地弹的飞机，不会被卡死 |
| 赚点 | 击毁 40 + 10×目标价值；助攻 25；占下一个点 60；摧毁战略建筑 80（按伤害比例分给出过力的人）；侦察助攻 10（你发现的目标 10 秒内被队友击毁） |
| 积分（排行榜） | 沿用旧版：击毁 100 + 价值×10，助攻 40，占点 80 |

“经典规则”预设：出生 0 点、无保底限制、阵亡 5 秒重生、其他数值全按旧版。

### 3.4 兵力（tickets）

沿用旧版公式和载具价值。新增：**战略建筑**被摧毁时扣对方兵力（指挥所 40、雷达站 15、防空阵地 10、机库 12、油库 12），可以在地图数据里给建筑标“战略目标”。

### 3.5 占点

沿用旧版规则和速度（陆/海/空三种）。新增：占点时显示“争夺中”，占下给参与者兵力点；warmup 阶段不能占。

### 3.6 侦察与发现（新）

每队维护一张“已发现目标”表，10 Hz 更新：

| 来源 | 规则（默认值） |
|---|---|
| 目视 | 发现距离按目标类型：飞机 6 千米（开加力 9 千米）、地面车 1.8 千米（移动中 2.2、开火后 4 秒内 3 千米）、舰船 12 千米；需要地形视线，烟幕挡住，夜间 ×0.5 |
| 雷达 | 飞机用自己的雷达距离（机头 ±60°），隐身系数按比例缩短；舰船 360° 对空 15 千米，掠海导弹 5 千米内才看得到（沿用旧规则）；防空阵地、激光站 6 千米 |
| 队内共享 | 1 秒后队友也能看到（数据链）；丢失目标后保留“最后位置” 4 秒 |

用途：雷达弹锁定必须先被雷达发现；**快照只发本队发现了的敌人**（加上 800 米内的近处目标），客户端拿不到全图敌人位置；侦察助攻给兵力点。

### 3.7 各兵种循环

- **飞机**：机场或空中出生 → 雷达/目视发现 → 空战或对地（挂载有代价）→ 回本方机场降落：地勤维修（**保留你定的小修 0 秒 / 中修 5 秒 / 大修 10 秒**，只在本方机场）+ 补弹（机场补给圈 10 秒）。普通地面能降落、不维修（沿用）。
- **地面车**：出生点出生 → 占点、打车、打建筑 → 野外维修（乘员维修，10 秒，缺人 14 秒，冷却 20 秒，只修到能动）→ 补给点满血满弹（8 秒）。
- **舰船**：港口/海上出生 → 占海上点、反舰、对岸 → 损管（10 秒，冷却 45 秒）→ 港口补给（20 秒）。近防自动/手动、优先级沿用。

### 3.8 维修统一（新结构，旧数值）

所有维修都走同一个“维修作业”：按伤害定级（小/中/大）→ 看能在哪修（本方机场 / 补给点 / 港口 / 野外）→ 计时 → 移动或开油门会打断 → 完成时恢复。飞机降落维修、地面车野外维修、舰船损管、补给圈满血满弹，都是这套作业的不同配置。时长、冷却、恢复多少，全部是旧版数值。地勤动画（维修任务做的 `repairCrew`）只听事件：开始、进度、完成。

### 3.9 建筑破坏进入模拟（新）

建筑在模拟里有“结构值”。高爆弹、炸弹、导弹、舰炮、撞击会扣结构值，穿甲弹几乎不扣。降到 0 发“倒塌”事件，带冲击点、方向、能量，**客户端拿这个事件去跑地面任务做的实时物理倒塌**（`street/collapse/`）。倒塌后这栋楼不再挡视线和弹道，废墟变成低矮障碍。战略建筑倒塌扣兵力（3.4）。

---

## 4. 架构

### 4.1 目录

```
engine-core/
  PLAN.md            本文档
  说明.md            怎么构建、运行、测试，做了什么、没验证什么
  package.json       只有脚本，没有依赖（Node 22 直接跑 TypeScript）
  tsconfig.json
  src/
    core/            数学（无分配的 Vec3/Quat）、种子随机数、事件、哈希、定长时钟
    content/         内容数据结构（载具/武器/弹药/防空系统）、注册表、内置测试内容、旧数据导入后的加载
    world/           地形接口 TerrainPort、参考实现（高度图 + 建筑网格 + 射线）、可破坏建筑
    sim/             实体与组件、对局状态容器、系统调度
    movement/        移动模型接口 MovementModel 和参考模型（空/陆/海，从 V165 移植）
    combat/          武器、炮塔瞄准、弹道、制导律、干扰弹、伤害结算（飞机/装甲/舰船/建筑）、舰载防空
    detect/          侦察发现
    service/         维修作业、补弹
    rules/           对局流程状态机、模式、预设、兵力、占点、兵力点经济、卡组、积分
    ai/              机器人（移植旧行为）
    net/             指令、快照编码（量化 + 按发现过滤）、服务器房间、客户端会话（预测/插值）、本地传输
    match.ts         对外门面：把上面组合成一局对战
  tools/             旧数据导入、无头对局命令行、性能测试
  test/              node:test 测试
```

### 4.2 每个 tick 的系统顺序（40 Hz）

| 顺序 | 系统 | 做什么 |
|---|---|---|
| 1 | flow | 阶段切换、AI 出生队列、断线处理 |
| 2 | input | 把玩家指令变成本 tick 的操纵量（兼容模式下校验客户端上报的状态） |
| 3 | ai | 机器人产生操纵量 |
| 4 | movement | 每个能动的实体调用它的 MovementModel |
| 5 | collision | 地面车互相挤开、坠毁、出界 |
| 6 | aiming | 炮塔/舰炮/防空座转向瞄准点 |
| 7 | weapons | 扳机 → 生成弹丸/导弹/激光 |
| 8 | airDefense | 舰载近防自动/手动 |
| 9 | ballistics | 弹丸飞行、命中 → 伤害队列 |
| 10 | guidance | 导弹/炸弹/鱼雷制导与引信 → 伤害队列 |
| 11 | damage | 伤害队列 → 各兵种结算 → 部件、起火、进水、击毁 |
| 12 | status | 起火、进水、告警衰减、激光冷却 |
| 13 | service | 维修作业、补弹 |
| 14 | structures | 建筑结构值、倒塌 |
| 15 | detection | 每 4 tick（10 Hz）更新各队发现表 |
| 16 | objectives | 占点、兵力流失 |
| 17 | economy/score | 消费击毁/占点/建筑事件，加点数和积分 |
| 18 | flow 收尾 | 结束判定 |
| 19 | net | 每 2 tick（20 Hz）给每个玩家生成快照 |

系统之间通过“对局状态”（实体表、弹药表、各队表）和**本 tick 事件列表**交流，不互相调用。

---

## 5. 接口边界（对接任务按这一节接）

所有接口在 `src/` 里有对应的 TypeScript 定义，这里列出要点。坐标、单位、朝向与 V165 相同。

### 5.1 地形 `TerrainPort`（`world/terrain.ts`）

```ts
interface TerrainPort {
  readonly size: number;                          // 地图边长（米），V165 为 10240
  heightAt(x: number, z: number): number;         // 地表高度（海底为负）
  groundAt(x: number, z: number, y?: number): number; // 可站立高度（含桥面、码头，y 用来区分桥上桥下）
  surfAt(x: number, z: number): Surface;          // 'grass'|'sand'|'rock'|'snow'|'road'|'urban'|'runway'|'forest'|'dirt'|'seabed'
  inBounds(x: number, z: number, margin: number): boolean;
  raycast(a: Vec3, b: Vec3, step?: number): number; // 0..1 首个遮挡（地形或未倒塌建筑），-1 无遮挡
  pointInStructure(x: number, y: number, z: number): StructureId | -1;
  circleClear(x: number, y: number, z: number, r: number): boolean;
  structures(): readonly StructureDef[];          // 建筑列表（位置、尺寸、类型、是否战略目标）
  airfields(): readonly Airfield[]; spawns(team): TeamSpawns; captures(): readonly CaptureDef[]; servicePoints(): readonly ServiceDef[];
}
```

参考实现 `HeightmapTerrain` 读取 `tools/import-legacy.ts` 从 V165 地图生成器导出的高度图和建筑表，所以测试用的是真实四张地图。对接时也可以写一个包住 V165 `World` 类的适配器。

### 5.2 移动模型 `MovementModel`（`movement/port.ts`）——**飞行模型任务接这里**

```ts
interface Body {                // 所有载具共用
  p: Vec3; v: Vec3;             // 位置、速度向量（不再只有沿机头的速度，迎角/侧滑由 v 与朝向的差得到）
  q: Quat; w: Vec3;             // 朝向、机体角速度（rad/s，机体坐标）
  onGround: boolean; crashed: boolean;
}
interface Controls { throttle; pitch; roll; yaw; steer; ab; brake; gear; flaps; aim: Vec3 }
interface MoveCtx { terrain: TerrainPort; mods: MobilityMods; dt: number; t: number }
interface MovementModel<S = unknown> {
  readonly id: string;                                  // 'air.legacy'、'ground.legacy'、'naval.legacy'、'air.fm2'……
  create(def: VehicleDef, body: Body): S;               // 模型私有状态（油门实际值、起落架、下沉速度……）
  step(body: Body, st: S, c: Controls, def: VehicleDef, ctx: MoveCtx): void;
  telemetry?(body: Body, st: S, def: VehicleDef): Telemetry; // 马赫、过载、迎角等，给 HUD/仪表
  envelope(def: VehicleDef): Envelope;                  // 最大速度、最大加速度、最大角速度（服务器校验用）
}
```

- 按载具在注册表里选模型：`movement.register('air', model)`；某个机型可以单独指定（例如只有支持矢量推力的机型用新模型）。
- 参考模型从 V165 `stepAir/stepGround/stepShip` 移植，行为相同，作为默认和对照。
- **客户端预测也用同一个模型**，所以新飞行模型只要实现这个接口，服务器和客户端自动一致。
- 模型必须确定性：不读时间、不用 `Math.random`，只用 `ctx`。

### 5.3 内容 `ContentRegistry`（`content/`）

载具、武器槽、弹药、导弹、防空系统的数据结构基本沿用 V165 字段名（`VehicleDef`、`Slot`、`MissileSpec`、`ShellSpec`、`AdSystem`），去掉渲染专用字段，增加：

```ts
interface VehicleDef { ...旧字段; cost?: number; tier?: number; movement?: string; sensors?: SensorDef; repairProfile?: string }
interface StructureDef { id; x; y; z; w; d; h; rot; type; integrity: number; strategic?: { tickets: number; kind: string } }
```

`tools/import-legacy.ts` 直接读取 V165 的 `vehicles.ts / missiles.ts / naval.ts / armory.ts / maps.ts`（只读），导出 `content/legacy/*.json` 和地图数据。V165 的载具编号顺序（`VID_LIST`）原样保留在导出数据里，旧协议适配需要它。

### 5.4 对局门面 `Match`（`match.ts`）

```ts
const m = new Match({ opts: RoomOpts, content, terrain, seed, rules: 'standard' | 'classic' | RulesPreset });
m.join(pid, name): PlayerView;  m.leave(pid);  m.setConnected(pid, bool);
m.command(pid, cmd: Command);           // 见 5.5
m.step();                               // 前进一个 tick（1/40 秒）
m.drainEvents(): GameEvent[];           // 本 tick 全部事件（服务器内部用、回放用）
m.snapshotFor(pid): Snapshot;           // 每个玩家自己的快照（已按发现过滤）
m.hash(): number;                       // 状态哈希（确定性校验）
```

`Room`（`net/room.ts`）包住 `Match`，管理连接、20 Hz 发快照，和旧版 `Room` 的职责一样，传输层无关；`LocalTransport` 在浏览器里跑同一个 `Room`。

### 5.5 指令 `Command`（客户端 → 服务器）

```ts
type Command =
  | { t: 'deck'; slots: DeckSlot[] }                          // 选卡组（载具 + 挂载 + 涂装 + 舰载防空）
  | { t: 'spawn'; slot: number; at: SpawnAt }
  | { t: 'input'; seq: number; c: Controls; trig: number; ws: number; lock: number; shell: number }
  | { t: 'act'; a: 'flare' | 'chaff' | 'smoke' | 'repair' | 'gear' | 'adAuto' | 'adPri' | 'shell'; v?: number }
  | { t: 'chat'; m: string }
  | { t: 'suicide' }
  | { t: 'state'; seq: number; body: BodyReport }             // 只在兼容模式下接受（旧客户端），会做包线校验
```

默认是**服务器权威**：客户端只发操纵量，自己用同一模型预测，服务器在快照里回 `ack`（最后处理的 `seq`），客户端据此校正。

### 5.6 事件 `GameEvent`（服务器 → 客户端，有类型）

```ts
type GameEvent =
  | { k: 'spawn'; e; def; team; owner; loadout } | { k: 'despawn'; e }
  | { k: 'shot'; e; slot; p; v; shell }          | { k: 'launch'; m; e; spec; target }
  | { k: 'hit'; tgt; by; p; result; dmg; modules; part; surface? } | { k: 'explode'; p; size; medium; m? }
  | { k: 'intercept'; m; by; how } | { k: 'decoy'; m; by }
  | { k: 'kill'; victim; killer; cause; assists } | { k: 'cap'; zone; team } | { k: 'phase'; phase; until }
  | { k: 'repair'; e; job; stage: 'start' | 'done' | 'cancel'; grade; seconds } | { k: 'rearm'; e }
  | { k: 'structure'; s; integrity; p; dir; energy } | { k: 'collapse'; s; p; dir; energy }
  | { k: 'spotted'; team; e } | { k: 'warn'; e; kind: 'rwr' | 'mws' | 'laser' | 'torp' }
  | { k: 'rp'; pid; delta; reason } | { k: 'blocked'; e; slot; why } | { k: 'msg'; code; args }
```

### 5.7 快照 `Snapshot`（每个玩家一份）

- 20 Hz；实体字段量化（位置 1 厘米、四元数 1/32767、速度 1 厘米/秒……）。
- 只含本队实体 + 本队已发现的敌人 + 800 米内实体（防透视）。
- `me`：自己载具的私有数据（弹药、冷却、锁定、部件、维修进度、兵力点）。
- 编码：本地传输直接传对象；网络用二进制编码（`net/codec.ts`），JSON 也支持（调试）。

### 5.8 客户端会话 `ClientSession`（`net/client.ts`）

不依赖 three.js 和 DOM：收快照/事件，做本机预测与校正、其他实体插值（100 毫秒缓冲），对外给 `entities()`（可直接喂渲染）、`events()`（喂特效/音效/地勤动画/建筑倒塌）、`me()`（喂 HUD/座舱仪表）。

### 5.9 规则模块 `RuleModule`（`rules/`）

替代旧版往 `Match` 上挂的 `localArcade` 钩子。规则模块可以订阅事件、修改出生费用、给伤害加系数、加自定义阶段。离线街机规则（闪避、卡牌）以后可以写成规则模块，不再侵入核心。

---

## 6. 和现有内容怎么衔接

| 现有内容 | 在新核心里的位置 | 衔接方式 |
|---|---|---|
| 50 架飞机（含新增 10 架）、坦克、舰船数据 | `content/` | `import-legacy` 从 V165 源码导出；新增 10 架如果已在 V165 完整版的数据里就一起导出 |
| 发动机与推力（engines/） | 移动模型参数 | 推重比、干推比、矢量推力标志作为 `VehicleDef` 字段，参考空中模型读取；尾焰渲染不变，读快照里的油门/加力/喷口偏转 |
| 新飞行模型（flight-model/，并行任务） | `MovementModel` | 实现 5.2 接口并注册为 `air` 模型即可，服务器和客户端预测同时生效 |
| 导弹数据与外观（missiles/） | `content/` + `combat/guidance` | 导弹参数沿用；外观只看事件里的导弹编号 |
| 船只模型修复（ships/） | 只影响渲染和命中外形 | 舰体命中用旧版 `hull.ts` 的外形公式移植（`combat/hull.ts`） |
| 降落维修（repair/） | `service/` | 小修/中修/大修和时长原样搬进统一维修作业；地勤动画听 `repair` 事件 |
| 建筑物理倒塌（ground/） | `world/structures` | 模拟决定何时倒塌，发 `collapse` 事件；客户端用 ground 任务的物理模块演出 |
| 座舱、仪表（并行任务） | 只读 `me` 和遥测 | 移动模型 `telemetry()` 提供马赫、过载、迎角、高度、垂直速度等 |
| 涂装、表演队 | 不涉及 | 出生时的涂装编号原样带在实体上 |
| 性能优化（perf/，并行任务） | 不冲突 | 新核心本身就按零分配、空间网格、按发现过滤快照设计；perf 任务的结论可以互相参考 |

---

## 7. 旧协议兼容（对接期间的过渡）

对接任务可以写一个 `LegacyBridge`，让 V165 客户端不改网络代码就能连新核心：

- 旧 `{t:'spawn', vid, loadout, at, ad, skin, cl, look}` → 新 `deck`（一个槽）+ `spawn`。
- 旧 `{t:'st', d:[x,y,z,qx,qy,qz,qw,speed,ty,tp,ax,ay,az,thr,cp,cr,cy,flags], trig, ws, lock, sh}` → 新 `state` 指令（兼容模式）+ 扳机/锁定字段。
- 旧 `{t:'act', a, v}` → 新 `act`。
- 新事件 → 旧事件码：`shot→shot`、`launch→msl`、`hit→hit`、`explode→boom/imp`、`kill→kill`、`cap→cap`、`repair→rep/lrep/svc`、`intercept→ciwskill/laserkill/sammiss`、`blocked→blk`，`collapse` 旧版没有（新功能）。
- 新快照 → 旧 `snap` 数组：字段表见 `net/legacy-map.md`（我会在实现网络阶段写出来），载具编号用导出的 `VID_LIST`。

---

## 8. 确定性和性能预算

- 固定步长 1/40 秒，模拟里不读时间、不用 `Math.random`；随机数按系统分流（同一个种子派生出 AI、弹道散布、伤害判定等各自的流），一个系统多抽一次不影响别的系统。
- 实体按编号顺序更新；集合遍历都用数组。
- 热路径零分配：数学函数写进传入的对象；弹丸、导弹用对象池。
- 空间网格（256 米格）做弹丸、导弹、侦察的粗筛。
- 目标：32 个实体（16 对 16）+ 200 发在飞弹丸时，一个 tick 在 Node 上 < 1 毫秒（40 Hz 时占用 4%）。具体数字以基准测试为准，写进 `说明.md`。

---

## 9. 分阶段实现和验收

| 阶段 | 内容 | 验收 |
|---|---|---|
| 0 | 方案、工程骨架、数学/随机/事件、构建与测试脚本 | `tsc` 通过，单元测试通过 |
| 1 | 内容结构 + 旧数据导入（载具、武器、导弹、防空、四张地图） | 导出数量和 V165 一致；地形查询与 V165 抽样一致 |
| 2 | 实体、调度、移动模型接口 + 三个参考模型移植 | 起飞、爬升、降落、坦克上坡、舰船转向测试；与 V165 公式对照 |
| 3 | 武器、炮塔瞄准、弹道、制导、干扰、伤害结算、舰载防空 | 穿深/跳弹/部件/进水用例；导弹命中率统计 |
| 4 | 规则：流程状态机、预设、兵力、占点、兵力点、卡组、积分 | 一局完整流程测试；经典预设数值与旧版一致 |
| 5 | 侦察发现、维修作业、补弹、建筑结构与倒塌 | 降落维修 0/5/10 秒；雷达/隐身/烟幕用例；倒塌后不挡视线 |
| 6 | AI 机器人（空/陆/海/无人机/激光站） | 无头整局对战能打完，有击毁、有占点 |
| 7 | 网络：指令、快照编码、按发现过滤、房间、客户端预测/插值、本地传输 | 回环测试：两个客户端、预测误差、带宽统计 |
| 8 | 工具与报告：无头对局命令行、确定性检查、性能基准、`说明.md`、旧协议对照表 | 同种子两次结果哈希一致；基准数字 |

每完成一个阶段在任务上更新进度。

---

## 10. 需要你拍板的设计问题（已先选默认值继续做）

1. **出生要不要花兵力点**：默认“标准规则”要花（3.3），“经典规则”和 V165 一样免费。房间可选。
2. **快照只发已发现的敌人**：默认开（防透视，也让雷达、隐身、烟幕有意义）。代价是远处没被发现的敌人在小地图上看不到，和旧版体验不同。
3. **服务器权威移动**：默认开（防作弊，新飞行模型能在服务器校验）。代价是高延迟时本机预测偶尔会被校正。旧客户端过渡期用兼容模式。
4. **建筑打得坏，战略建筑扣兵力**：默认开。地图上哪些建筑算战略目标，导入时按类型自动标一批（机库、雷达、油库等），之后可手工调。
5. **加时**：默认开，最多 60 秒。

这些都在 `rules/presets.ts` 里，改一个值就行。
