# P1-C 钓鱼与收集模块 · 接入 API 说明

> 模块位置：`src/minigames/`（纯逻辑，与 three.js 完全解耦）
> 分支：`feat/fishing-collect`
> 集成方：`src/ui/`（HUD/图鉴界面）、`src/main.ts`（挂载更新循环）、`src/data/`（真实鱼种表）、`src/save/`（存档）

## 统一入口

所有模块从 `src/minigames/index.ts` 导入：

```ts
import {
  createFishing, pickFish, SAMPLE_FISH_TABLE,
  createCollectibles, createCollectionBook, createBottles,
  defaultRng, mulberry32Rng,
} from './minigames';
```

## 1. 钓鱼状态机 `createFishing(deps)`

纯逻辑，渲染回调由调用方注入。状态流：`idle → casting → waiting(随机2-6s) → bite(约0.8s) → reeling(时机条) → caught | escaped`。

```ts
const fishing = createFishing({
  onEvent: (e) => {
    // e.type: 'cast' | 'bite' | 'reelStart' | 'fishCaught' | 'fishEscaped'
    if (e.type === 'fishCaught') { /* e.fishId, e.size 结算进图鉴 */ }
  },
  rng: defaultRng,          // 可选，自测传 mulberry32Rng(seed)
});

fishing.start('harbor');    // 抛竿（'harbor' | 'reef'）
// 每帧：fishing.update(dt)
// 玩家按键：fishing.press()（咬钩窗口内=进时机条；时机条内=判定）
// 渲染时机条：fishing.meter → { needle, greenLow, greenHigh }（needle 在 [0,1] 往返）
// 读取状态：fishing.state
// 取消：fishing.cancel()
```

**关键约定**：
- `press()` 在 `bite` 态调用 = 咬钩成功进入 `reeling`；在 `reeling` 态调用 = 判定。
- `meter.needle` 落在 `[greenLow, greenHigh]` 内 `press()` 必成功；绿区外按偏离度概率挣脱（`escapeBase` 默认 0.6）。
- `fishCaught` 事件带 `fishId`（当前为占位 id）与 `size`（0.15–0.95 归一化）。

## 2. 鱼种表 `pickFish(table, spot, phase, rng)`

按钓点 + 时段 + 稀有度权重抽取，**不写死剧情数据**（数据层另有会话负责真实 12 种）。

```ts
interface FishDef {
  id: string;
  name: string;
  habitats: ('harbor' | 'reef')[];
  phases: ('day' | 'dusk' | 'night')[];
  rarity: number;   // 权重，越大越常见
  desc?: string;
}

const fish = pickFish(REAL_FISH_TABLE, 'harbor', 'night', rng); // 只抽符合的，无匹配返回 null
```

内置 `SAMPLE_FISH_TABLE`（6 条）仅供自测，集成时替换为真实 12 种。

## 3. 收集系统 `createCollectibles(points, opts)`

星尘/贝壳收集点：距离检测、拾取事件、已拾取集合序列化（供存档）。

```ts
const collect = createCollectibles(points, {
  radius: 1.2,                            // 拾取半径
  onEvent: (e) => { /* e.type: 'picked' | 'restored' */ },
});
collect.update(playerX, playerZ);         // 每帧传玩家 x/z，命中即拾取
collect.active;                           // 仍可拾取的点位（渲染用）
const save = collect.serialize();         // { picked: string[] }
collect.deserialize(save);                // 从存档恢复
```

## 4. 图鉴 `createCollectionBook()`

鱼/瓶子/星尘/贝壳四类已解锁集合 + 进度统计 + 序列化。

```ts
const book = createCollectionBook();
book.unlock('fish', { id: 'sardine', name: '沙丁鱼' });
book.has('fish', 'sardine');              // true
book.counts();                            // { fish, bottle, stardust, shell }
book.totalCount();
const save = book.serialize();
book.deserialize(save, (cat, id) => ({ id, name: id })); // 第二参 resolver 恢复条目名称
```

## 5. 漂流瓶 `createBottles(spots, opts)`

海滩点位随机刷新、拾取后冷却（纯逻辑，每帧 `update(dt)` 推进）。

```ts
const bottles = createBottles(spots, {
  spawnDelayRange: [10, 25],   // 刷新延迟区间
  cooldown: 20,                // 拾取后冷却
  maxActive: 2,                // 同时最多活跃瓶
  radius: 1.2,
  onEvent: (e) => { /* e.type: 'spawn' | 'picked' */ },
});
bottles.update(dt);                 // 每帧推进刷新
bottles.updatePlayer(px, pz);       // 玩家靠近拾取
bottles.active;                     // 活跃瓶列表（渲染用）
```

## 依赖约定

- 全部模块只依赖内部 `rng.ts`（可注入随机源），不 import three.js、不 import 现有业务模块，零新依赖。
- `rng.ts` 提供 `Rng` 接口、`defaultRng`（包装 `Math.random`）、`mulberry32Rng(seed)`（确定性，自测/复现用）。
- 集成方需在 `main.ts` 的渲染循环里对各模块 `update(dt)` 注入帧时长，并把 `meter`/`active` 等快照接到自己的渲染/UI 层。

## 自测

```bash
node scripts/test-minigames.mjs   # esbuild 编译到临时目录，71 条断言
```

覆盖：状态机全流程、咬钩超时逃逸、时机条成功/失败、pickFish 地点时段过滤、收集拾取与序列化往返、图鉴计数、漂流瓶刷新拾取冷却。
