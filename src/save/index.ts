/**
 * P1 存档：localStorage 持久化主线进度、图鉴、收集、漂流瓶、时间与静音状态。
 * 纯数据层，不依赖 three.js；读写全部 try/catch 兜底（隐私模式/禁用存储不报错）。
 */
import type { CollectSave } from '../minigames/collection';
import type { CollectionBookSave } from '../minigames/collection-book';
import type { QuestPhase } from '../npc/quest';

export const SAVE_KEY = 'mist-island:save-v1';

export interface SaveData {
  version: 1;
  quest: { phase: QuestPhase; delivered: number };
  hour: number;
  muted: boolean;
  book: CollectionBookSave;
  collect: CollectSave;
  /** 已读过的漂流瓶文案 id（BOTTLES 中的 bottle-xx） */
  bottles: string[];
}

const emptyList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Partial<SaveData>;
    if (obj?.version !== 1 || !obj.quest || typeof obj.quest.delivered !== 'number') return null;
    const b = obj.book ?? ({} as Partial<CollectionBookSave>);
    return {
      version: 1,
      quest: {
        phase: typeof obj.quest.phase === 'string' ? (obj.quest.phase as QuestPhase) : 'pickup',
        delivered: Math.max(0, Math.min(7, Math.floor(obj.quest.delivered))),
      },
      hour: typeof obj.hour === 'number' && Number.isFinite(obj.hour) ? ((obj.hour % 24) + 24) % 24 : 10,
      muted: !!obj.muted,
      book: { fish: emptyList(b.fish), bottle: emptyList(b.bottle), stardust: emptyList(b.stardust), shell: emptyList(b.shell) },
      collect: { picked: emptyList(obj.collect?.picked) },
      bottles: emptyList(obj.bottles),
    };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // 存储不可用时静默跳过，不影响游玩
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function hasSave(): boolean {
  return loadSave() !== null;
}
