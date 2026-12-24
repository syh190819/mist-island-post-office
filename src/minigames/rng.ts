/**
 * 可注入的随机源接口：让钓鱼/收集/漂流瓶等纯逻辑模块与全局 Math.random 解耦，
 * 便于确定性自测（传固定种子 RNG）与存档复现。
 */
export interface Rng {
  /** 返回 [0, 1) 均匀随机数 */
  next(): number;
}

/** 默认随机源：直接包装 Math.random（零成本，可被任意实现替换）。 */
export const defaultRng: Rng = {
  next: () => Math.random(),
};

/**
 * 确定性伪随机（mulberry32）。同一 seed 产出同一序列，供自测与复现。
 * 与 src/palette.ts 的 mulberry32 语义一致，但独立成 Rng 形状，避免模块间耦合。
 */
export function mulberry32Rng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next: () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** 在 [min, max) 内取随机数。 */
export function range(rng: Rng, min: number, max: number): number {
  return min + rng.next() * (max - min);
}

/** 在 [min, max] 内取随机整数（含两端）。 */
export function intRange(rng: Rng, min: number, max: number): number {
  return Math.floor(min + rng.next() * (max - min + 1));
}
