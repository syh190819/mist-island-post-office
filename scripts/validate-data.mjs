#!/usr/bin/env node
/**
 * P1 剧情数据校验脚本
 * 用法：node scripts/validate-data.mjs
 *
 * 断言：
 *   - 7 位岛民齐全
 *   - 每人 3 段对话（before/receiving/after）+ 1 封信
 *   - 鱼图鉴 12 条
 *   - 漂流瓶 20 条
 *   - id/key 不重复
 *   - 必填字段非空
 */

import { ISLANDERS } from '../src/data/story.ts';
import { FISH_CATALOG } from '../src/data/fish.ts';
import { BOTTLES, HIDDEN_LETTER_UNLOCK } from '../src/data/bottles.ts';
import { ENDINGS } from '../src/data/endings.ts';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    passed++;
  } else {
    console.error(`  ❌ ${message}`);
    failed++;
  }
}

// ─── 岛民校验 ──────────────────────────────
console.log('\n📋 岛民数据校验');

assert(ISLANDERS.length === 7, `岛民数量 = 7（实际 ${ISLANDERS.length}）`);

const islanderKeys = new Set();
for (const npc of ISLANDERS) {
  // key 唯一
  assert(!islanderKeys.has(npc.key), `key "${npc.key}" 不重复`);
  islanderKeys.add(npc.key);

  // 必填字段非空
  assert(typeof npc.name === 'string' && npc.name.trim() !== '', `${npc.key}: name 非空`);
  assert(typeof npc.role === 'string' && npc.role.trim() !== '', `${npc.key}: role 非空`);
  assert(typeof npc.personality === 'string' && npc.personality.trim() !== '', `${npc.key}: personality 非空`);
  assert(typeof npc.homeHint === 'string' && npc.homeHint.trim() !== '', `${npc.key}: homeHint 非空`);
  assert(typeof npc.order === 'number' && npc.order >= 1 && npc.order <= 7, `${npc.key}: order 在 1-7 范围内`);
  assert(typeof npc.orderReason === 'string' && npc.orderReason.trim() !== '', `${npc.key}: orderReason 非空`);

  // 三段对话各 2-4 句
  for (const phase of ['before', 'receiving', 'after']) {
    const lines = npc.dialogues[phase];
    assert(Array.isArray(lines) && lines.length >= 2 && lines.length <= 4,
      `${npc.key}: dialogues.${phase} 有 ${lines?.length ?? 0} 句（需 2-4）`);
    for (const line of lines) {
      assert(typeof line === 'string' && line.trim() !== '', `${npc.key}: dialogues.${phase} 句子非空`);
    }
  }

  // 信件
  const letter = npc.letter;
  assert(letter != null, `${npc.key}: letter 存在`);
  assert(typeof letter.sender === 'string' && letter.sender.trim() !== '', `${npc.key}: letter.sender 非空`);
  assert(typeof letter.title === 'string' && letter.title.trim() !== '', `${npc.key}: letter.title 非空`);
  assert(typeof letter.body === 'string' && letter.body.trim().length >= 150,
    `${npc.key}: letter.body ≥ 150字（实际 ${letter.body?.trim().length ?? 0}）`);
  assert(typeof letter.signature === 'string' && letter.signature.trim() !== '', `${npc.key}: letter.signature 非空`);
}

// order 覆盖 1-7 无遗漏
const orders = ISLANDERS.map(n => n.order).sort((a, b) => a - b);
assert(JSON.stringify(orders) === JSON.stringify([1, 2, 3, 4, 5, 6, 7]),
  `order 覆盖 1-7 无遗漏（实际 [${orders}]）`);

// ─── 鱼图鉴校验 ──────────────────────────────
console.log('\n🐟 鱼图鉴校验');

assert(FISH_CATALOG.length === 12, `鱼条目数 = 12（实际 ${FISH_CATALOG.length}）`);

const fishIds = new Set();
for (const fish of FISH_CATALOG) {
  assert(!fishIds.has(fish.id), `fish id "${fish.id}" 不重复`);
  fishIds.add(fish.id);

  assert(typeof fish.name === 'string' && fish.name.trim() !== '', `fish ${fish.id}: name 非空`);
  assert(['普通', '少见', '稀有'].includes(fish.rarity), `fish ${fish.id}: rarity 合法`);
  assert(['渔港', '礁石滩'].includes(fish.habitat), `fish ${fish.id}: habitat 合法`);
  assert(['昼', '夜', '黄昏'].includes(fish.time), `fish ${fish.id}: time 合法`);
  assert(typeof fish.description === 'string' && fish.description.trim() !== '', `fish ${fish.id}: description 非空`);
  assert(typeof fish.sizeRange === 'string' && fish.sizeRange.trim() !== '', `fish ${fish.id}: sizeRange 非空`);
}

// ─── 漂流瓶校验 ──────────────────────────────
console.log('\n🍾 漂流瓶校验');

assert(BOTTLES.length === 20, `漂流瓶数 = 20（实际 ${BOTTLES.length}）`);

const bottleIds = new Set();
for (const bottle of BOTTLES) {
  assert(!bottleIds.has(bottle.id), `bottle id "${bottle.id}" 不重复`);
  bottleIds.add(bottle.id);

  assert(typeof bottle.text === 'string' && bottle.text.trim() !== '', `bottle ${bottle.id}: text 非空`);
  assert(bottle.text.length <= 60, `bottle ${bottle.id}: text ≤ 60字（实际 ${bottle.text.length}）`);
}

// 隐藏信解锁文案
assert(typeof HIDDEN_LETTER_UNLOCK.unlockHint === 'string' && HIDDEN_LETTER_UNLOCK.unlockHint.trim() !== '',
  'hidden letter unlockHint 非空');
assert(typeof HIDDEN_LETTER_UNLOCK.content === 'string' && HIDDEN_LETTER_UNLOCK.content.trim() !== '',
  'hidden letter content 非空');

// ─── 结局文案校验 ──────────────────────────────
console.log('\n🌅 结局文案校验');

for (const key of ['preLighting', 'fogLift', 'celebration', 'freeMode', 'credits']) {
  assert(typeof ENDINGS[key] === 'string' && ENDINGS[key].trim() !== '', `endings.${key} 非空`);
}

// ─── 汇总 ──────────────────────────────
console.log(`\n${'═'.repeat(40)}`);
console.log(`✅ 通过: ${passed}  ❌ 失败: ${failed}`);

if (failed > 0) {
  console.error('\n⚠️  校验未通过！请修复上述错误。');
  process.exit(1);
} else {
  console.log('\n🎉 全部校验通过！');
  process.exit(0);
}
