import type { BottleEntry, HiddenLetterUnlock } from './types';

/** 20条漂流瓶小诗/碎念。海滩随机刷新，集齐解锁隐藏信 */
export const BOTTLES: BottleEntry[] = [
  { id: 'bottle-01', text: '雾来的时候不要跑，站着等它认路', authorHint: '老灯塔员' },
  { id: 'bottle-02', text: '今天的面包烤焦了边，但中间是软的，像道歉', authorHint: '面包师' },
  { id: 'bottle-03', text: '贝壳里住过海的声音，现在只剩回声了' },
  { id: 'bottle-04', text: '有人在礁石上刻了一个名字，潮水磨了三十年还在', authorHint: '修船匠' },
  { id: 'bottle-05', text: '茉莉不怕冷，怕的是没人记得搬它进屋', authorHint: '花店奶奶' },
  { id: 'bottle-06', text: '我把想说的话折成纸船，放到水里才知道它也怕沉' },
  { id: 'bottle-07', text: '失眠的夜晚比白天诚实，星星不说谎', authorHint: '作家' },
  { id: 'bottle-08', text: '渔网捞起来的不是鱼，是昨天没说完的句子', authorHint: '渔夫' },
  { id: 'bottle-09', text: '灯塔的光转一圈要八秒，刚好够想起一个人又放下' },
  { id: 'bottle-10', text: '小女孩把贝壳贴在耳边，听到的不是大海，是妈妈哼的歌', authorHint: '念念' },
  { id: 'bottle-11', text: '猫走路没有声音，但它踩过的地方会长出小小的脚印花' },
  { id: 'bottle-12', text: '有些信不需要邮票，风知道该送给谁' },
  { id: 'bottle-13', text: '退潮后沙滩上的痕迹不是告别，是来过', authorHint: '渔夫' },
  { id: 'bottle-14', text: '雾散的那一刻所有颜色都回来了，包括忘记的那种蓝' },
  { id: 'bottle-15', text: '修好一条船不等于留住一个人，但至少能让下一个人安全地走', authorHint: '修船匠' },
  { id: 'bottle-16', text: '面包凉了可以重新烤，话凉了就只能咽下去', authorHint: '面包师' },
  { id: 'bottle-17', text: '我在书页间夹了一片叶子，多年后打开它还是绿的', authorHint: '作家' },
  { id: 'bottle-18', text: '花开不是为了被看见，是因为根还记得春天', authorHint: '花店奶奶' },
  { id: 'bottle-19', text: '爸爸说的"没事"和妈妈的"没事"意思完全相反', authorHint: '念念' },
  { id: 'bottle-20', text: '灯亮着就不算迷路，哪怕看不见岸', authorHint: '老灯塔员' },
];

/** 集齐20条漂流瓶后解锁的隐藏信 */
export const HIDDEN_LETTER_UNLOCK: HiddenLetterUnlock = {
  unlockHint: '二十个瓶子都捡到了……它们拼在一起，好像是一封完整的信。',
  content: `致捡到这些瓶子的人：

你花了很长时间才把它们找齐吧。谢谢你。

这些碎念不是随手写的。每一条都是这座岛上某个人在某个睡不着的夜晚，对着大海说出口、又后悔说出口的话。海浪把它们冲散了，你又一片片捡回来。

你不知道你在做什么——你在替这座岛缝补记忆。

三十年前有个女孩驶入浓雾再也没有回来。她走后，每个人都把自己的思念装进瓶子扔进海里，以为这样就能轻一点。可瓶子不会消失，思念也不会。它们只是在等一个愿意弯腰去捡的人。

你就是那个人。

现在你可以把这封信放回瓶子里，让它继续漂。也可以留着。不管怎么选，这座岛都记住了你。

——雾岛邮局`,
};
