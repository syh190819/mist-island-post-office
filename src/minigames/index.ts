/**
 * minigames 模块统一出口：钓鱼、鱼种表、收集、图鉴、漂流瓶。
 * 集成方只从本文件 import 即可拿到全部纯逻辑模块与类型。
 */

export { createFishing } from './fishing';
export type {
  FishingSpot,
  FishingState,
  FishingEvent,
  FishingDeps,
  FishingHandle,
  ReelMeter,
} from './fishing';

export { pickFish, SAMPLE_FISH_TABLE } from './fish-table';
export type { FishDef, DayPhase } from './fish-table';

export { createCollectibles } from './collection';
export type {
  CollectPoint,
  CollectEvent,
  CollectSave,
  CollectiblesHandle,
} from './collection';

export { createCollectionBook } from './collection-book';
export type {
  BookCategory,
  BookEntry,
  CollectionBookSave,
  CollectionBookHandle,
} from './collection-book';

export { createBottles } from './bottles';
export type {
  BottleSpot,
  ActiveBottle,
  BottleEvent,
  BottlesHandle,
} from './bottles';

export { defaultRng, mulberry32Rng, range, intRange } from './rng';
export type { Rng } from './rng';
