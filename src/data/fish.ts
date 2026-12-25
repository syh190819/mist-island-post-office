import type { FishEntry } from './types';

/** 12种鱼图鉴。渔港与礁石滩两个钓点，昼夜鱼种不同 */
export const FISH_CATALOG: FishEntry[] = [
  // ─── 渔港·昼 ──────────────────────
  {
    id: 'fish-silver-mullet',
    name: '银梭鲻',
    rarity: '普通',
    habitat: '渔港',
    time: '昼',
    description: '成群结队游过码头阴影，像一把把小银币撒在水里',
    sizeRange: '15-25cm',
  },
  {
    id: 'fish-golden-bream',
    name: '金鳞鲷',
    rarity: '少见',
    habitat: '渔港',
    time: '昼',
    description: '阳光穿过水面时鳞片会闪一下，老渔民说那是好运的信号',
    sizeRange: '20-35cm',
  },
  {
    id: 'fish-jade-perch',
    name: '翡翠鲈',
    rarity: '稀有',
    habitat: '渔港',
    time: '昼',
    description: '只在退潮后的浅湾出现，背鳍带一抹不真实的绿',
    sizeRange: '30-45cm',
  },

  // ─── 渔港·黄昏 ──────────────────────
  {
    id: 'fish-dusk-catfish',
    name: '暮色鲶',
    rarity: '普通',
    habitat: '渔港',
    time: '黄昏',
    description: '黄昏时分从深水区浮上来觅食，胡须比身子还长',
    sizeRange: '25-40cm',
  },
  {
    id: 'fish-amberjack',
    name: '琥珀鰤',
    rarity: '少见',
    habitat: '渔港',
    time: '黄昏',
    description: '身体透着夕阳的颜色，被钓上来时会安静地看着人',
    sizeRange: '35-55cm',
  },

  // ─── 渔港·夜 ──────────────────────
  {
    id: 'fish-lantern-fish',
    name: '提灯鱼',
    rarity: '少见',
    habitat: '渔港',
    time: '夜',
    description: '头顶自带一粒冷光，夜里看像水底飘着的星子',
    sizeRange: '8-15cm',
  },
  {
    id: 'fish-ink-eel',
    name: '墨鳗',
    rarity: '稀有',
    habitat: '渔港',
    time: '夜',
    description: '通体漆黑只有眼睛是白的，据说只在无月之夜出没',
    sizeRange: '40-70cm',
  },

  // ─── 礁石滩·昼 ──────────────────────
  {
    id: 'fish-rock-goby',
    name: '岩虾虎',
    rarity: '普通',
    habitat: '礁石滩',
    time: '昼',
    description: '趴在潮间带的石头上晒太阳，被影子吓到就弹进水洼里',
    sizeRange: '5-12cm',
  },
  {
    id: 'fish-coral-wrasse',
    name: '珊瑚隆头鱼',
    rarity: '少见',
    habitat: '礁石滩',
    time: '昼',
    description: '花纹像手绘的，每一条纹路都不一样',
    sizeRange: '15-28cm',
  },

  // ─── 礁石滩·黄昏 ──────────────────────
  {
    id: 'fish-tide-runner',
    name: '追潮鱼',
    rarity: '普通',
    habitat: '礁石滩',
    time: '黄昏',
    description: '跟着涨潮线来回游动，永远卡在浪头和静水的边界上',
    sizeRange: '10-20cm',
  },
  {
    id: 'fish-mist-ray',
    name: '雾魟',
    rarity: '稀有',
    habitat: '礁石滩',
    time: '黄昏',
    description: '扁平的身体贴着沙底滑过，像一片沉入水中的云',
    sizeRange: '40-60cm',
  },

  // ─── 礁石滩·夜 ──────────────────────
  {
    id: 'fish-star-snapper',
    name: '星斑笛鲷',
    rarity: '稀有',
    habitat: '礁石滩',
    time: '夜',
    description: '身上的斑点在月光下排列得像星座图，岛民叫它"海里的星星"',
    sizeRange: '30-50cm',
  },
];
