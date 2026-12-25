import { ISLANDERS } from './story';
import type { IslanderDef } from './types';

/** 7 位岛民与岛上位置（按 homeHint 对齐现有分区与建筑）。
 *  坐标均取陆地可行走高度，且与 props.ts 的房屋/邮筒/灯塔/树木避让共用这一份数据。 */
export interface NpcDef extends IslanderDef {
  x: number;
  z: number;
  /** 送达反应首句（兼容旧字段；完整三段对话见 dialogues） */
  line: string;
}

const PLACEMENTS: Record<string, { x: number; z: number }> = {
  baker: { x: -6.5, z: 8.0 }, // 小镇中心·面包房门前（烟囱民居 -8.5,5.5）
  fisherman: { x: 5.6, z: 16.4 }, // 渔港码头·旧船屋（栈桥 7,16.8 旁）
  florist: { x: -10.0, z: 11.4 }, // 花店带小院（花田与踏石终点）
  shipwright: { x: -0.8, z: 16.6 }, // 渔港西侧·修船棚（渔网架西侧）
  girl: { x: 8.2, z: 13.8 }, // 渔港·林叔家阁楼（码头高处）
  writer: { x: 4.0, z: -5.4 }, // 山丘半腰·旧书房（旧书房 4,-8 门前）
  keeper: { x: 0.2, z: -13.6 }, // 山丘顶·灯塔（灯塔 2,-16 旁）
};

/** 与 ISLANDERS / LETTERS 索引对齐，按 order 升序（1-7）。 */
export const NPCS: NpcDef[] = [...ISLANDERS]
  .sort((a, b) => a.order - b.order)
  .map((def) => {
    const pos = PLACEMENTS[def.key];
    if (!pos) throw new Error(`missing islander placement: ${def.key}`);
    return { ...def, ...pos, line: def.dialogues.receiving[0] ?? '' };
  });
