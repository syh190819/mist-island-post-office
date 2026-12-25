/**
 * minigames 模块自测：用 esbuild 把 src/minigames/*.ts 编译到临时目录，
 * 动态 import 后跑断言。至少 10 条断言全过才 PASS。
 *
 * 用法（在 worktree 根目录）：node scripts/test-minigames.mjs
 */
import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, '..', 'src', 'minigames');

let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    failures.push(label);
    console.log(`  ✗ ${label}`);
  }
}

// 编译临时目录
const tmp = mkdtempSync(join(tmpdir(), 'minigames-test-'));
const outfile = join(tmp, 'bundle.mjs');

try {
  await build({
    entryPoints: [join(srcDir, 'index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile,
    logLevel: 'silent',
  });

  const mod = await import(pathToFileURL(outfile).href);
  const {
    createFishing,
    pickFish,
    SAMPLE_FISH_TABLE,
    createCollectibles,
    createCollectionBook,
    createBottles,
    mulberry32Rng,
  } = mod;

  console.log('\n=== 1. 钓鱼状态机全流程 ===');
  {
    const events = [];
    const f = createFishing({
      onEvent: (e) => events.push(e),
      rng: mulberry32Rng(42),
      waitRange: [0.05, 0.05], // 缩短等待，加速测试
      biteWindow: 0.5,
      reelPeriod: 1.0,
      greenZone: { center: 0.5, half: 0.5 }, // 全绿区，方便命中
      escapeBase: 0,
    });

    assert(f.state === 'idle', '初始状态为 idle');
    f.start('harbor');
    assert(f.state === 'casting', '抛竿进入 casting');
    assert(events[0].type === 'cast' && events[0].spot === 'harbor', '发出 cast 事件');

    // 推进到 waiting（casting 需 0.3s = 30 帧，waiting 0.05s = 5 帧；35 帧后仍在 waiting 或已进 bite）
    for (let i = 0; i < 32; i++) f.update(0.01); // 0.32s：casting(0.3s) + 少量 waiting
    assert(f.state === 'waiting', '抛竿后进入 waiting');

    // 推进到 bite（waiting 0.05s，再推 20 帧）
    for (let i = 0; i < 20; i++) f.update(0.01);
    assert(f.state === 'bite', '等待后进入 bite 咬钩窗口');
    assert(events.some((e) => e.type === 'bite'), '发出 bite 事件');

    // 咬钩窗口内 press → reeling
    f.press();
    assert(f.state === 'reeling', '咬钩时 press 进入 reeling');
    assert(events.some((e) => e.type === 'reelStart'), '发出 reelStart 事件');

    // 时机条内 press（全绿区 greenLow=0,greenHigh=1 → 必成功）
    f.press();
    assert(f.state === 'caught', '时机条命中绿区 → caught');
    assert(events.some((e) => e.type === 'fishCaught'), '发出 fishCaught 事件');
  }

  console.log('\n=== 2. 咬钩超时逃逸 ===');
  {
    const events = [];
    const f = createFishing({
      onEvent: (e) => events.push(e),
      rng: mulberry32Rng(7),
      waitRange: [0.05, 0.05],
      biteWindow: 0.1,
    });
    f.start('reef');
    for (let i = 0; i < 32; i++) f.update(0.01); // casting(0.3s)→waiting
    for (let i = 0; i < 6; i++) f.update(0.01);  // waiting(0.05s)→bite，仅 6 帧到达
    assert(f.state === 'bite', '进入 bite');
    for (let i = 0; i < 30; i++) f.update(0.01); // 超过 biteWindow(0.1s) 不按
    assert(f.state === 'escaped', '咬钩超时未按键 → escaped');
    assert(events.some((e) => e.type === 'fishEscaped' && e.reason === 'missedBite'), '逃逸原因为 missedBite');
  }

  console.log('\n=== 3. 时机条成功/失败 ===');
  {
    // 失败：窄绿区 + 高挣脱概率，指针不在绿区时按必逃
    const events = [];
    const f = createFishing({
      onEvent: (e) => events.push(e),
      rng: mulberry32Rng(99),
      waitRange: [0.05, 0.05],
      biteWindow: 0.5,
      reelPeriod: 1.0,
      greenZone: { center: 0.5, half: 0.01 }, // 极窄绿区
      escapeBase: 1.0, // 绿区外必逃
    });
    f.start('harbor');
    for (let i = 0; i < 32; i++) f.update(0.01); // casting→waiting
    for (let i = 0; i < 20; i++) f.update(0.01); // waiting→bite
    assert(f.state === 'bite', '进入 bite');
    f.press();
    assert(f.state === 'reeling', '进入 reeling');
    // 指针从 0 开始，前几次必在绿区外（窄绿区 center 0.5）
    f.press();
    assert(f.state === 'escaped', '绿区外 press → escaped');
    assert(events.some((e) => e.type === 'fishEscaped' && e.reason === 'badReel'), '逃逸原因为 badReel');
  }

  console.log('\n=== 4. pickFish 只抽符合地点时段 ===');
  {
    const rng = mulberry32Rng(1234);
    // 港+夜：示例表中无匹配（lantern/eel 是 reef，goldfin 是 dusk）→ null
    assert(pickFish(SAMPLE_FISH_TABLE, 'harbor', 'night', rng) === null, '无匹配时段返回 null');

    // 港+白天：sardine/mackerel 可抽
    for (let i = 0; i < 20; i++) {
      const f = pickFish(SAMPLE_FISH_TABLE, 'harbor', 'day', rng);
      assert(f !== null && f.habitats.includes('harbor') && f.phases.includes('day'), `港白天抽到合法鱼 (${f?.id})`);
    }

    // 礁+夜：lantern/eel 可抽
    for (let i = 0; i < 20; i++) {
      const f = pickFish(SAMPLE_FISH_TABLE, 'reef', 'night', rng);
      assert(f !== null && f.habitats.includes('reef') && f.phases.includes('night'), `礁夜抽到合法鱼 (${f?.id})`);
    }
  }

  console.log('\n=== 5. 收集拾取与序列化往返 ===');
  {
    const points = [
      { id: 's1', x: 0, y: 0, z: 0 },
      { id: 's2', x: 10, y: 0, z: 0 },
      { id: 's3', x: 0, y: 0, z: 10 },
    ];
    const events = [];
    const c = createCollectibles(points, { radius: 1.5, onEvent: (e) => events.push(e) });
    assert(c.active.length === 3, '初始 3 个活跃点');

    c.update(0, 0); // 拾取 s1
    assert(c.pickedIds.includes('s1') && !c.active.some((p) => p.id === 's1'), '靠近拾取 s1');
    assert(events.some((e) => e.type === 'picked' && e.point.id === 's1'), '发出 picked 事件');
    assert(c.active.length === 2, '活跃点减为 2');

    // 序列化往返
    const save = c.serialize();
    const c2 = createCollectibles(points, { radius: 1.5 });
    c2.deserialize(save);
    assert(c2.pickedIds.includes('s1') && c2.active.length === 2, '反序列化恢复已拾取集合');

    // 拾取 s2 后再序列化
    c.update(10, 0);
    assert(c.pickedIds.includes('s2'), '拾取 s2');
    assert(c.serialize().picked.length === 2, '序列化含 2 个已拾取');
  }

  console.log('\n=== 6. 图鉴与漂流瓶 ===');
  {
    const book = createCollectionBook();
    book.unlock('fish', { id: 'sardine', name: '沙丁鱼' });
    book.unlock('fish', { id: 'mackerel', name: '鲭鱼' });
    book.unlock('bottle', { id: 'b1', name: '漂流瓶 1' });
    assert(book.has('fish', 'sardine'), '图鉴 has fish/sardine');
    assert(book.counts().fish === 2, '鱼图鉴计数 2');
    assert(book.totalCount() === 3, '总进度 3');

    // 漂流瓶：刷新 + 拾取冷却
    const spots = [{ id: 'b1', x: 0, y: 0, z: 0 }];
    const bev = [];
    const b = createBottles(spots, {
      rng: mulberry32Rng(5),
      spawnDelayRange: [0, 0],
      cooldown: 10,
      maxActive: 1,
      radius: 1.5,
      onEvent: (e) => bev.push(e),
    });
    b.update(0.01);
    assert(b.active.length === 1, '漂流瓶刷新');
    b.updatePlayer(0, 0); // 拾取
    assert(b.active.length === 0, '漂流瓶被拾取');
    assert(bev.some((e) => e.type === 'picked'), '发出瓶子 picked 事件');
  }

  console.log('\n============================');
  console.log(`通过 ${passed} 条，失败 ${failed} 条`);
  if (failed > 0) {
    console.log('失败断言：');
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  } else {
    console.log('ALL PASS ✓');
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
