/**
 * 钓鱼状态机（纯逻辑，与 three.js 完全解耦，渲染回调由调用方注入）。
 *
 * 状态流：idle → casting(抛竿) → waiting(等待随机 2-6 秒) → bite(咬钩窗口约 0.8s)
 *        → reeling(时机条小游戏) → caught | escaped
 *
 * 时机条小游戏：指针在 [0,1] 往返，press() 时停在绿区(中段)成功；
 * 停在绿区外（越靠近边缘越差）按概率挣脱。
 *
 * 用法示例：
 *   const f = createFishing({ onEvent: (e) => console.log(e) });
 *   f.start('harbor');            // 开始抛竿
 *   requestAnimationFrame(loop);  // 每帧 f.update(dt)
 *   f.press();                    // 咬钩瞬间或时机条内按键
 *   读取 f.state 驱动渲染。
 */
import type { Rng } from './rng';
import { defaultRng, range } from './rng';
import type { FishDef } from './fish-table';

/** 钓点类型（与鱼种表的 spot 维度一致）。 */
export type FishingSpot = 'harbor' | 'reef';

/** 钓鱼状态机状态。 */
export type FishingState =
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'bite'
  | 'reeling'
  | 'caught'
  | 'escaped';

/** 钓鱼事件（供上层渲染/音效/图鉴结算订阅）。 */
export type FishingEvent =
  | { type: 'cast'; spot: FishingSpot }
  | { type: 'bite' }                          // 咬钩，提示玩家尽快 press
  | { type: 'reelStart' }                     // 进入时机条小游戏
  | { type: 'fishCaught'; fishId: string; size: number }
  | { type: 'fishEscaped'; reason: 'missedBite' | 'badReel' | 'cancel' };

/** createFishing 的依赖注入。 */
export interface FishingDeps {
  /** 事件回调（必填，所有状态迁移与结果都经它上报）。 */
  onEvent: (event: FishingEvent) => void;
  /** 随机源（可选，默认 Math.random；自测传固定种子）。 */
  rng?: Rng;
  /** 等待时长区间（可选，默认 [2, 6] 秒）。 */
  waitRange?: [number, number];
  /** 咬钩窗口时长（可选，默认 0.8 秒）。 */
  biteWindow?: number;
  /** 时机条一轮往返时长（可选，默认 1.2 秒）。 */
  reelPeriod?: number;
  /** 绿区中心与半宽（可选，默认中心 0.5、半宽 0.12）。 */
  greenZone?: { center: number; half: number };
  /** 边缘挣脱概率基数（可选，默认 0.6，绿区外按偏离度放大）。 */
  escapeBase?: number;
  /** 真实鱼种抽取（可选；集成时由数据层按钓点/时段提供，缺省用占位 id）。 */
  selectFish?: (spot: FishingSpot) => FishDef | null;
}

/** 时机条渲染所需的公开快照（纯数据，供渲染层取用）。 */
export interface ReelMeter {
  /** 指针当前值 [0,1]，往返移动。 */
  needle: number;
  /** 绿区下界。 */
  greenLow: number;
  /** 绿区上界。 */
  greenHigh: number;
}

/** createFishing 返回的句柄。 */
export interface FishingHandle {
  /** 当前状态（只读）。 */
  readonly state: FishingState;
  /** 抛竿，进入 casting→waiting。spot 决定后续鱼种抽签维度。 */
  start: (spot: FishingSpot) => void;
  /** 玩家按键：咬钩窗口内 = 进入时机条；时机条内 = 判定成功/失败。 */
  press: () => void;
  /** 每帧推进（dt 秒）。 */
  update: (dt: number) => void;
  /** 取消当前流程，回到 idle（不发 fishCaught）。 */
  cancel: () => void;
  /** 静默复位到 idle（钓鱼结算展示结束后由上层调用）。 */
  reset: () => void;
  /** 时机条公开快照（reeling 态才有意义）。 */
  readonly meter: ReelMeter;
  /** 当前钓点（idle 前保持上次值）。 */
  readonly spot: FishingSpot;
}

export function createFishing(deps: FishingDeps): FishingHandle {
  const rng = deps.rng ?? defaultRng;
  const [waitMin, waitMax] = deps.waitRange ?? [2, 6];
  const biteWindow = deps.biteWindow ?? 0.8;
  const reelPeriod = deps.reelPeriod ?? 1.2;
  const green = deps.greenZone ?? { center: 0.5, half: 0.12 };
  const escapeBase = deps.escapeBase ?? 0.6;

  const greenLow = green.center - green.half;
  const greenHigh = green.center + green.half;

  let state: FishingState = 'idle';
  let spot: FishingSpot = 'harbor';

  // 计时
  let timer = 0;         // 当前阶段已用时间
  let waitDuration = 0;  // waiting 阶段总时长（随机）
  let needle = 0;        // 时机条指针
  let needleDir = 1;     // 指针方向

  function setState(s: FishingState): void {
    state = s;
  }

  function start(nextSpot: FishingSpot): void {
    if (state !== 'idle') return; // 不重复抛竿
    spot = nextSpot;
    needle = 0;
    needleDir = 1;
    timer = 0;
    setState('casting');
    deps.onEvent({ type: 'cast', spot });
  }

  function press(): void {
    if (state === 'bite') {
      // 咬钩窗口内按键：进入时机条小游戏
      setState('reeling');
      timer = 0;
      deps.onEvent({ type: 'reelStart' });
      return;
    }
    if (state === 'reeling') {
      // 时机条内按键：判定
      if (needle >= greenLow && needle <= greenHigh) {
        // 成功：落在绿区
        const size = range(rng, 0.15, 0.95); // 鱼的大小（归一化 0..1，供图鉴记录）
        setState('caught');
        deps.onEvent({ type: 'fishCaught', fishId: deps.selectFish?.(spot)?.id ?? pickFishId(spot), size });
      } else {
        // 失败：绿区外，按偏离度计算挣脱概率
        const dist = Math.min(
          Math.abs(needle - greenLow),
          Math.abs(needle - greenHigh),
        );
        const escapeP = escapeBase + (1 - escapeBase) * Math.min(1, dist * 4);
        if (rng.next() < escapeP) {
          setState('escaped');
          deps.onEvent({ type: 'fishEscaped', reason: 'badReel' });
        } else {
          // 惊险脱钩但仍算成功（边缘运气）
          const size = range(rng, 0.15, 0.95);
          setState('caught');
          deps.onEvent({ type: 'fishCaught', fishId: deps.selectFish?.(spot)?.id ?? pickFishId(spot), size });
        }
      }
    }
  }

  function update(dt: number): void {
    switch (state) {
      case 'casting':
        // 抛竿动画结束后立即进入等待（时长由 update 推进，抛竿可视为瞬时）
        timer += dt;
        if (timer >= 0.3) {
          waitDuration = range(rng, waitMin, waitMax);
          timer = 0;
          setState('waiting');
        }
        break;
      case 'waiting':
        timer += dt;
        if (timer >= waitDuration) {
          timer = 0;
          setState('bite');
          deps.onEvent({ type: 'bite' });
        }
        break;
      case 'bite':
        // 咬钩窗口超时未按键 → 逃逸
        timer += dt;
        if (timer >= biteWindow) {
          setState('escaped');
          deps.onEvent({ type: 'fishEscaped', reason: 'missedBite' });
        }
        break;
      case 'reeling':
        // 指针往返移动
        needle += (needleDir * dt) / reelPeriod;
        if (needle >= 1) {
          needle = 1;
          needleDir = -1;
        } else if (needle <= 0) {
          needle = 0;
          needleDir = 1;
        }
        break;
      case 'caught':
      case 'escaped':
      case 'idle':
        break;
    }
  }

  function cancel(): void {
    if (state === 'idle') return;
    setState('idle');
    deps.onEvent({ type: 'fishEscaped', reason: 'cancel' });
  }

  function reset(): void {
    setState('idle');
  }

  const handle: FishingHandle = {
    get state() {
      return state;
    },
    start,
    press,
    update,
    cancel,
    reset,
    get meter() {
      return { needle, greenLow, greenHigh };
    },
    get spot() {
      return spot;
    },
  };
  return handle;
}

/**
 * 占位鱼种选择：真实鱼种由 pickFish(table, spot, phase, rng) 决定。
 * 这里仅按钓点返回一个占位 id（自测与最小闭环用），集成方应替换为
 * pickFish 抽取的真实 fishId。
 */
function pickFishId(spot: FishingSpot): string {
  return spot === 'harbor' ? 'placeholder_harbor' : 'placeholder_reef';
}
