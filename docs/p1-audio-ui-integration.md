# P1-D 音效 + UI 集成说明（feat/audio-ui）

本分支只新增 `src/audio/`、`src/ui/panels.ts`、`src/ui/demo.ts`，并更新 `index.html` 与 `src/style.css`。
`src/ui/hud.ts` 的旧导出 API 完全未改（`hideStart/showHud/setProgress/setObjective/showPrompt/hidePrompt/showToast/showComplete`），`main.ts` 不改也能正常跑 P0 灰盒。

## 1. main.ts 需要加的几行

```ts
import { audio } from './audio';
import { mountMuteButton, showLetter, showDialogue, advanceDialogue, showCollection } from './ui/panels';

// 首次用户手势后初始化音频（开始按钮点击处）
document.getElementById('btn-start')!.addEventListener('click', () => {
  audio.initAudio();
  mountMuteButton();
  // ... 原有 hud.hideStart() / hud.showHud()
});

// HUD 静音按钮（index.html 已预置 #btn-mute；重复调用安全）
mountMuteButton();

// 昼夜循环里同步环境音（hour 为 0–24，现有 animate 中已有 hour 变量）
audio.setAmbience(hour);

// 交互事件挂钩（按实际 quest / npc / minigames 接入点调用）
audio.playPickup();   // 领信 / 打开信件：showLetter({ from, title, body, sign })
audio.playDeliver();  // 送信成功
audio.playFootstep(); // 猫移动时（模块内已节流 280ms）
audio.playSplash();   // 钓鱼抛竿/上钩（预留）
showDialogue('面包师', ['第一句', '第二句'], () => { /* 结束回调 */ });
// 对话推进：点击 #dialogue-screen 或按 E 时调用 advanceDialogue()
showCollection({ fish: ['银鳞沙丁'], bottles: ['「雾会记得每一封信」'] });
```

> `index.html` 已加载 `src/ui/demo.ts`，仅当 URL 有 `?ui-demo=letter|dialogue|collection` 时自动展示对应面板，正常游玩无影响。若集成时由 `main.ts` 直接调用 `initUiDemo()`，可移除该 script 标签（二选一，不要双重初始化）。

## 2. 模块 API

### `src/audio/index.ts`（WebAudio 全程序化，零音频文件）
- `initAudio()`：首次用户手势后调用；重复调用安全
- `setMuted(bool)` / `toggleMute()` / `isMuted()`：静音状态持久化到 `localStorage['mist-island:audio-muted']`
- `setAmbience(hour)`：昼夜调整海浪/虫鸣强弱（0–24）
- `playFootstep()` / `playDeliver()` / `playPickup()` / `playSplash()` / `playClick()`
- 环境层：滤波白噪声海浪 + 慢 LFO、随机五声音高风铃、低音量 C–Am–F–G 钢琴和弦与稀疏旋律、夜间虫鸣
- 全部 `try/catch` 兜底；无 `AudioContext` 或被浏览器策略阻断时静默不报错

### `src/ui/panels.ts`
- `showLetter({ from, title, body, sign }, onClose?)` / `hideLetter()`：信纸质感（横线、邮戳、落款）
- `showDialogue(name, lines, onDone?)` / `advanceDialogue()` / `hideDialogue()`：逐句推进
- `showCollection(data, onClose?)` / `hideCollection()`：鱼/漂流瓶网格、未解锁剪影、进度条
- `mountMuteButton()`：绑定 HUD 右上角 `#btn-mute`
- `initUiDemo()`：`?ui-demo=...` 演示入口

## 3. 色板与兼容
- 只使用 AGENTS.md 既有色板：雾蓝灰 `#8FA3B0`、奶油白 `#F3EAD8`、陶土红 `#C96F4A`、邮局绿 `#2E7D5B`、灯塔暖黄 `#FFC46B`、深海蓝 `#33566B`、沙色 `#E3D2A8`、草绿 `#7FA05A`；无新增强调色、无音频/图片新依赖。
- 手机宽度 `@media (max-width: 640px)` 适配，卡片宽度以 `calc(100vw - ...)` 约束。

## 4. 验收记录
- `npm run build`：通过（tsc + vite build，0 error）
- 无头 Edge 控制台：`''`、`?ui-demo=letter|dialogue|collection`、`?autotest=1`、`?shot=day` 六种模式页面 ERROR 0；`?autotest=1` 9/9 ALL PASS
- 截图：`docs/screenshots/p1-ui-start.png`、`p1-ui-letter.png`、`p1-ui-dialogue.png`、`p1-ui-collection.png`

## 5. 已知问题 / 留给集成阶段
- 本分支基于 `origin/main` 旧基线 `f9e76ce`；`main` 现为 `52ddc74`（含移动端热修，改过 `index.html`/`src/style.css`），合并时 UI 结构与样式可能有冲突，需在集成阶段手工解冲突。
- `showDialogue` 的「点击继续」由 UI 面板自身 CSS `cursor:pointer` 提示，键盘 E 推进需在 `main.ts` 里调用 `advanceDialogue()`。
- 音频仅在用户手势后启动（浏览器自动播放策略）；无头环境不抛错但不会实际出声。
- P2 待办：手机虚拟摇杆、性能优化、海报/加载页、GitHub Pages 上线。
