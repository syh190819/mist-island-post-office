/** P1 剧情数据层类型定义 */

/** NPC 对话阶段 */
export type DialoguePhase = 'before' | 'receiving' | 'after';

/** NPC 迟到的信 */
export interface Letter {
  /** 发信人 */
  sender: string;
  /** 信件标题 */
  title: string;
  /** 正文（150-300字） */
  body: string;
  /** 落款 */
  signature: string;
}

/** NPC 三段对话 */
export interface NpcDialogues {
  /** 送达前：猫邮差第一次搭话 */
  before: string[];
  /** 收到信时：读信的反应 */
  receiving: string[];
  /** 送达后：后续闲聊 */
  after: string[];
}

/** 岛民定义 */
export interface IslanderDef {
  /** 英文 key，用于代码引用 */
  key: string;
  /** 中文名 */
  name: string;
  /** 身份/职业 */
  role: string;
  /** 性格一句话 */
  personality: string;
  /** 住哪一带（供集成放位置） */
  homeHint: string;
  /** 三段对话 */
  dialogues: NpcDialogues;
  /** 迟到的信 */
  letter: Letter;
  /** 建议送信顺序（1-7，越小越先送） */
  order: number;
  /** 顺序理由简述 */
  orderReason: string;
}

/** 鱼栖息地 */
export type FishHabitat = '渔港' | '礁石滩';

/** 鱼出没时段 */
export type FishTime = '昼' | '夜' | '黄昏';

/** 稀有度 */
export type FishRarity = '普通' | '少见' | '稀有';

/** 鱼图鉴条目 */
export interface FishEntry {
  id: string;
  name: string;
  rarity: FishRarity;
  habitat: FishHabitat;
  time: FishTime;
  description: string;
  sizeRange: string;
}

/** 漂流瓶条目 */
export interface BottleEntry {
  id: string;
  /** ≤60字 */
  text: string;
  /** 可选的作者暗示 */
  authorHint?: string;
}

/** 结局文案集合 */
export interface EndingTexts {
  /** 点灯前独白 */
  preLighting: string;
  /** 雾散日出描写 */
  fogLift: string;
  /** 庆典场景 */
  celebration: string;
  /** 自由模式提示 */
  freeMode: string;
  /** 制作人员名单占位 */
  credits: string;
}

/** 隐藏信解锁文案 */
export interface HiddenLetterUnlock {
  /** 集齐20条漂流瓶后显示的提示 */
  unlockHint: string;
  /** 隐藏信全文 */
  content: string;
}
