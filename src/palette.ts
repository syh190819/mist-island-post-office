import * as THREE from 'three';

/** AGENTS.md 美术红线：全岛唯一色板，不得引入新的强调色 */
export const PALETTE = {
  fogBlue: 0x8fa3b0, // 雾蓝灰：海与雾
  cream: 0xf3ead8, // 奶油白：建筑
  terra: 0xc96f4a, // 陶土红：屋顶
  postGreen: 0x2e7d5b, // 邮局绿：围巾、邮筒（唯一强调色）
  warmYellow: 0xffc46b, // 灯塔暖黄：光源锚点
  deepSea: 0x33566b, // 深海蓝：辅助
  sand: 0xe3d2a8, // 沙色：辅助
  grass: 0x7fa05a, // 草绿：辅助
} as const;

/** 确定性伪随机（同一 seed 布局可复现） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}
