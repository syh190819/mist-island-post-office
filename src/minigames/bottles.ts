/**
 * 漂流瓶刷新逻辑（纯逻辑）：海滩点位随机刷新、拾取后冷却。
 *
 * 由调用方驱动 update(dt)，瓶子在刷新点随机出现，玩家靠近拾取后进入冷却；
 * 冷却结束后在刷新点再次随机出现。
 */
import type { Rng } from './rng';
import { defaultRng, range } from './rng';

/** 一个海滩刷新点。 */
export interface BottleSpot {
  id: string;
  x: number;
  y: number;
  z: number;
}

/** 当前活跃的漂流瓶（可被拾取）。 */
export interface ActiveBottle {
  spotId: string;
  x: number;
  y: number;
  z: number;
}

/** 漂流瓶事件。 */
export type BottleEvent =
  | { type: 'spawn'; bottle: ActiveBottle }
  | { type: 'picked'; spotId: string };

export interface BottlesHandle {
  /** 当前活跃瓶子列表（只读，供渲染）。 */
  readonly active: ActiveBottle[];
  /** 每帧推进。 */
  update: (dt: number) => void;
  /** 玩家位置检测：靠近即拾取并进入冷却。 */
  updatePlayer: (px: number, pz: number) => void;
  /** 拾取半径。 */
  readonly radius: number;
}

export function createBottles(
  spots: BottleSpot[],
  opts: {
    rng?: Rng;
    /** 刷新延迟区间 [min,max] 秒（默认 [10, 25]）。 */
    spawnDelayRange?: [number, number];
    /** 冷却时长秒（默认 20，拾取后该点冷却）。 */
    cooldown?: number;
    /** 同时最多活跃瓶数（默认 2）。 */
    maxActive?: number;
    radius?: number;
    onEvent?: (e: BottleEvent) => void;
  } = {},
): BottlesHandle {
  const rng = opts.rng ?? defaultRng;
  const [spawnMin, spawnMax] = opts.spawnDelayRange ?? [10, 25];
  const cooldown = opts.cooldown ?? 20;
  const maxActive = opts.maxActive ?? 2;
  const radius = opts.radius ?? 1.2;
  const onEvent = opts.onEvent ?? (() => {});

  const active: ActiveBottle[] = [];
  // 每个点的下次可刷新时间（游戏时间戳）
  const nextSpawnAt = new Map<string, number>();
  let clock = 0;

  function canSpawn(spot: BottleSpot): boolean {
    const t = nextSpawnAt.get(spot.id) ?? 0;
    return clock >= t;
  }

  function spawn(spot: BottleSpot): void {
    active.push({ spotId: spot.id, x: spot.x, y: spot.y, z: spot.z });
    onEvent({ type: 'spawn', bottle: active[active.length - 1] });
  }

  function update(dt: number): void {
    clock += dt;
    // 尝试在可刷新的点刷新，直到达到上限
    if (active.length >= maxActive) return;
    const candidates = spots.filter((s) => canSpawn(s));
    // 随机挑一个可刷新点
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(rng.next() * candidates.length)];
      spawn(pick);
    }
  }

  function updatePlayer(px: number, pz: number): void {
    for (let i = active.length - 1; i >= 0; i--) {
      const b = active[i];
      const dx = b.x - px;
      const dz = b.z - pz;
      if (dx * dx + dz * dz <= radius * radius) {
        active.splice(i, 1);
        // 该点进入冷却：下次可刷新时间 = 当前时间 + 冷却
        nextSpawnAt.set(b.spotId, clock + cooldown + range(rng, 0, cooldown * 0.5));
        onEvent({ type: 'picked', spotId: b.spotId });
      }
    }
  }

  return {
    get active() {
      return active;
    },
    update,
    updatePlayer,
    get radius() {
      return radius;
    },
  };
}
