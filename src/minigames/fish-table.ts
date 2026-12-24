/**
 * 鱼种表接口与抽取逻辑。
 *
 * 不写死剧情数据：这里只定义 FishDef 接口与 pickFish 抽取算法（按
 * habitat/time/rarity 权重），并附 6 条内置示例表供自测；集成时由
 * 数据层（src/data）替换为真实 12 种鱼表。
 */
import type { Rng } from './rng';
import { defaultRng } from './rng';

/** 钓点维度（与钓鱼状态机的 FishingSpot 一致）。 */
export type FishingSpot = 'harbor' | 'reef';

/** 时段维度。 */
export type DayPhase = 'day' | 'dusk' | 'night';

/** 单条鱼的定义。 */
export interface FishDef {
  /** 唯一 id（图鉴 key）。 */
  id: string;
  /** 显示名。 */
  name: string;
  /** 出没钓点。 */
  habitats: FishingSpot[];
  /** 出没时段。 */
  phases: DayPhase[];
  /** 稀有度（权重，越高越常见；如 common=10 / rare=2 / legendary=0.3）。 */
  rarity: number;
  /** 描述文案（可选，图鉴用）。 */
  desc?: string;
}

/**
 * 内置示例表（6 条），仅供自测与最小闭环。
 * 集成时由 src/data 提供真实 12 种鱼表替换。
 */
export const SAMPLE_FISH_TABLE: FishDef[] = [
  { id: 'sardine', name: '沙丁鱼', habitats: ['harbor'], phases: ['day', 'dusk'], rarity: 10, desc: '成群游过港口的银色小鱼。' },
  { id: 'mackerel', name: '鲭鱼', habitats: ['harbor'], phases: ['day'], rarity: 8, desc: '背上泛着蓝绿光泽。' },
  { id: 'lantern', name: '灯笼鱼', habitats: ['reef'], phases: ['night'], rarity: 5, desc: '夜里亮起一点微光。' },
  { id: 'grouper', name: '石斑鱼', habitats: ['reef'], phases: ['day', 'dusk'], rarity: 6, desc: '伏在礁石间，花纹斑驳。' },
  { id: 'eel', name: '海鳗', habitats: ['reef'], phases: ['night'], rarity: 3, desc: '从岩缝里探出头来。' },
  { id: 'goldfin', name: '金鳍鱼', habitats: ['harbor', 'reef'], phases: ['dusk'], rarity: 1, desc: '黄昏时浮出水面的稀客。' },
];

/**
 * 按钓点 + 时段 + 稀有度权重，从鱼表中抽取一条鱼。
 * 只返回符合 habitat 与 phase 的鱼；无匹配时返回 null。
 * 权重 = rarity 值（越大越常见）。
 */
export function pickFish(
  table: FishDef[],
  spot: FishingSpot,
  phase: DayPhase,
  rng: Rng = defaultRng,
): FishDef | null {
  const candidates = table.filter(
    (f) => f.habitats.includes(spot) && f.phases.includes(phase),
  );
  if (candidates.length === 0) return null;

  const total = candidates.reduce((sum, f) => sum + f.rarity, 0);
  let roll = rng.next() * total;
  for (const f of candidates) {
    roll -= f.rarity;
    if (roll < 0) return f;
  }
  // 浮点兜底：返回最后一条
  return candidates[candidates.length - 1];
}
