/**
 * 收集系统：星尘/贝壳等收集点逻辑（距离检测、拾取事件、已拾取集合序列化供存档）。
 *
 * 纯逻辑：点位坐标由调用方传入（与 three 场景解耦），拾取判定按 2D 水平距离
 * （x/z，忽略 y），拾取后从活跃集合移除并记入已拾取集合。
 */
import type { Rng } from './rng';

/** 一个收集点（世界坐标，xz 平面）。 */
export interface CollectPoint {
  /** 唯一 id（同种类型内不重复，作序列化 key）。 */
  id: string;
  /** 世界坐标。 */
  x: number;
  y: number;
  z: number;
}

/** 收集事件。 */
export type CollectEvent =
  | { type: 'picked'; point: CollectPoint }
  | { type: 'restored'; pickedIds: string[] };

/** 已拾取集合的存档形状（可 JSON 序列化）。 */
export interface CollectSave {
  /** 已拾取的点 id 列表。 */
  picked: string[];
}

export interface CollectiblesHandle {
  /** 当前仍可拾取的活跃点位（只读，供渲染）。 */
  readonly active: CollectPoint[];
  /** 玩家位置更新：传入玩家当前 x/z，拾取范围内且未拾取的点触发 picked。 */
  update: (px: number, pz: number) => void;
  /** 拾取半径（默认 1.2）。 */
  readonly radius: number;
  /** 已拾取集合快照。 */
  readonly pickedIds: string[];
  /** 序列化（供 localStorage 存档）。 */
  serialize: () => CollectSave;
  /** 反序列化（从存档恢复已拾取集合）。 */
  deserialize: (save: CollectSave) => void;
  /** 事件回调（可注入，默认空）。 */
  onEvent: (event: CollectEvent) => void;
}

export function createCollectibles(
  points: CollectPoint[],
  opts: { radius?: number; onEvent?: (e: CollectEvent) => void } = {},
): CollectiblesHandle {
  const radius = opts.radius ?? 1.2;
  const onEvent = opts.onEvent ?? (() => {});

  const all = [...points];
  const picked = new Set<string>();
  // 活跃 = 全部 - 已拾取
  const activeList: CollectPoint[] = all.filter((p) => !picked.has(p.id));

  function refreshActive(): void {
    activeList.length = 0;
    for (const p of all) {
      if (!picked.has(p.id)) activeList.push(p);
    }
  }

  function update(px: number, pz: number): void {
    // 收集距离检测：遍历活跃点位，命中即拾取
    for (let i = activeList.length - 1; i >= 0; i--) {
      const p = activeList[i];
      const dx = p.x - px;
      const dz = p.z - pz;
      if (dx * dx + dz * dz <= radius * radius) {
        picked.add(p.id);
        activeList.splice(i, 1);
        onEvent({ type: 'picked', point: p });
      }
    }
  }

  function serialize(): CollectSave {
    return { picked: [...picked] };
  }

  function deserialize(save: CollectSave): void {
    picked.clear();
    for (const id of save.picked) picked.add(id);
    refreshActive();
    onEvent({ type: 'restored', pickedIds: [...picked] });
  }

  return {
    get active() {
      return activeList;
    },
    update,
    get radius() {
      return radius;
    },
    get pickedIds() {
      return [...picked];
    },
    serialize,
    deserialize,
    onEvent,
  };
}
