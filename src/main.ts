import * as THREE from 'three';
import { buildTerrain, buildSea } from './world/terrain';
import { buildProps } from './world/props';
import { buildSky } from './world/sky';
import { buildCat } from './player/cat';
import { PlayerControls } from './player/controls';
import { buildIslanders } from './npc/islanders';
import { Quest } from './npc/quest';
import { hud } from './ui/hud';
import { initTouchControls } from './ui/touch';
import {
  advanceDialogue,
  hideDialogue,
  hideLetter,
  hideCollection,
  hideFishingMeter,
  initUiDemo,
  mountMuteButton,
  showCollection,
  showDialogue,
  showFishingMeter,
  showLetter,
} from './ui/panels';
import { BOTTLES, ENDINGS, FISH_CATALOG, HIDDEN_LETTER_UNLOCK } from './data';
import { audio } from './audio';
import { createBottles } from './minigames/bottles';
import { createCollectibles } from './minigames/collection';
import { createCollectionBook } from './minigames/collection-book';
import { createFishing } from './minigames/fishing';
import { pickFish } from './minigames/fish-table';
import type { DayPhase, FishDef } from './minigames/fish-table';
import { defaultRng } from './minigames/rng';
import {
  BOTTLE_SPOTS,
  COLLECT_POINTS,
  FISHING_PLACES,
  buildMinigameView,
  nearestFishingPlace,
} from './minigames/scene';
import type { FishingPlace } from './minigames/scene';
import { clearSave, loadSave, writeSave } from './save';

/* ---------- 渲染器 / 场景 / 相机 ---------- */
const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);

/* ---------- 世界 ---------- */
scene.add(buildTerrain());
const sea = buildSea();
scene.add(sea.mesh);

const world = buildProps();
scene.add(world.group);

const sky = buildSky(scene, world.glowMat, world.nightLights);

const cat = buildCat();
scene.add(cat.group);

const islanders = buildIslanders();
scene.add(islanders.group);

const controls = new PlayerControls(
  camera,
  renderer.domElement,
  cat,
  world.boxes,
  [...world.circles, ...islanders.circles],
);

/* ---------- 游戏状态（先声明，供任务回调引用） ---------- */
let started = false;
let timeFrozen = false;
let hour = 10; // 从白天开始
const HOURS_PER_SEC = 24 / 480; // 一昼夜 8 分钟（设计文档口径）
let lastDeliveredForAudio = -1;

/* ---------- P1 小游戏：钓鱼 / 收集 / 漂流瓶 / 图鉴 ---------- */
const STARDUST_NAMES: Record<string, { name: string; desc: string }> = {
  'stardust-1': { name: '风铃草星尘', desc: '花田上方飘落的暖黄微光' },
  'stardust-2': { name: '雾林星尘', desc: '雾林深处安静闪烁的碎光' },
  'stardust-3': { name: '灯塔星尘', desc: '灯塔山坡上最亮的一粒' },
  'stardust-4': { name: '港口星尘', desc: '落在渔港木栈桥边的光' },
  'stardust-5': { name: '邮局星尘', desc: '总是在邮筒附近打转' },
  'stardust-6': { name: '礁石星尘', desc: '退潮时留在礁石上的光斑' },
};
const SHELL_NAMES: Record<string, { name: string; desc: string }> = {
  'shell-1': { name: '潮池螺壳', desc: '礁石滩潮池旁拾到' },
  'shell-2': { name: '月牙贝', desc: '港口沙滩的弯月形贝壳' },
  'shell-3': { name: '雾纹扇贝', desc: '西岸沙地上的浅色扇贝' },
  'shell-4': { name: '邮差小贝', desc: '像一枚小小的邮票' },
  'shell-5': { name: '风车海螺', desc: '花田外沙滩上的海螺' },
  'shell-6': { name: '灯塔鸥贝', desc: '东岸礁石边捡到的贝壳' },
};

const book = createCollectionBook();
const fishEntryById = new Map(FISH_CATALOG.map((f) => [f.id, f]));
const rarityWeight = { 普通: 10, 少见: 4, 稀有: 1.5 } as const;
const fishDefById = new Map<string, FishDef>(
  FISH_CATALOG.map((f) => [
    f.id,
    {
      id: f.id,
      name: f.name,
      habitats: [f.habitat === '渔港' ? 'harbor' : 'reef'],
      phases: [f.time === '昼' ? 'day' : f.time === '黄昏' ? 'dusk' : 'night'],
      rarity: rarityWeight[f.rarity],
      desc: f.description,
    },
  ]),
);
const fishTable: FishDef[] = FISH_CATALOG.map((f) => ({
  id: f.id,
  name: f.name,
  habitats: [f.habitat === '渔港' ? 'harbor' : 'reef'],
  phases: [f.time === '昼' ? 'day' : f.time === '黄昏' ? 'dusk' : 'night'],
  rarity: rarityWeight[f.rarity],
  desc: f.description,
}));
const dayPhase = (h: number): DayPhase => (h >= 5 && h < 17 ? 'day' : h >= 17 && h < 19.5 ? 'dusk' : 'night');

/** 已读漂流瓶 id（与存档一致；20 瓶按顺序逐一发现，读齐解锁隐藏信） */
let unlockedBottleIds: string[] = [];
let lastBottle: { spotId: string; entry: (typeof BOTTLES)[number] } | null = null;
let lastCaughtFishId: string | null = null;
let fishingPlacePrompt: FishingPlace | null = null;

const collect = createCollectibles(COLLECT_POINTS, {
  radius: 1.25,
  onEvent: (ev) => {
    if (ev.type !== 'picked') return;
    const p = ev.point;
    const kind = p.id.startsWith('stardust-') ? 'stardust' : 'shell';
    const def = kind === 'stardust' ? STARDUST_NAMES[p.id] : SHELL_NAMES[p.id];
    book.unlock(kind, { id: p.id, name: def.name, meta: { desc: def.desc } });
    audio.playPickup();
    hud.showToast(`${kind === 'stardust' ? '拾到星尘' : '拾到贝壳'} · ${def.name}`, 3200);
    saveNow();
  },
});

const bottles = createBottles(BOTTLE_SPOTS, {
  rng: defaultRng,
  spawnDelayRange: [2, 5],
  cooldown: 16,
  maxActive: 2,
  radius: 1.35,
  onEvent: (ev) => {
    if (ev.type === 'spawn') audio.playSplash();
    else if (ev.type === 'picked') pickBottleAt(ev.spotId);
  },
});

const fishing = createFishing({
  onEvent: (ev) => {
    if (ev.type === 'cast' || ev.type === 'bite' || ev.type === 'fishCaught') audio.playSplash();
    if (ev.type === 'fishCaught') {
      lastCaughtFishId = ev.fishId;
      const def = fishDefById.get(ev.fishId);
      if (def) {
        book.unlock('fish', {
          id: def.id,
          name: def.name,
          meta: { desc: def.desc ?? '', size: String(ev.size.toFixed(2)) },
        });
        hud.showToast(`钓到了「${def.name}」· 已记入图鉴`, 3600);
      } else {
        hud.showToast('钓到了一条鱼 · 已记入图鉴', 3200);
      }
      saveNow();
    } else if (ev.type === 'fishEscaped' && ev.reason === 'missedBite') {
      hud.showToast('鱼挣脱了，再试一次吧', 2400);
    }
  },
  selectFish: (spot) => pickFish(fishTable, spot, dayPhase(hour), defaultRng),
});

const minigameView = buildMinigameView(scene);

/** 当前钓鱼结算展示倒计时（钓到/脱钩后 1.4s 自动收竿复位，不卡死） */
let fishingEndTimer = 0;

function saveNow(): void {
  if (!started) return;
  const q = quest.snapshot;
  writeSave({
    version: 1,
    quest: q,
    hour,
    muted: audio.isMuted(),
    book: book.serialize(),
    collect: collect.serialize(),
    bottles: unlockedBottleIds.slice(),
  });
}

function openCollectionView(): void {
  const fd = FISH_CATALOG.map((f) => ({
    name: f.name,
    unlocked: book.has('fish', f.id),
    desc: `${f.habitat} · ${f.time} · ${f.rarity}｜${f.description}`,
  }));
  const bd = BOTTLES.map((b) => ({
    name: `「${b.text.slice(0, 10)}…」`,
    unlocked: book.has('bottle', b.id),
    desc: b.text,
  }));
  const sd = Object.entries(STARDUST_NAMES).map(([id, s]) => ({
    name: s.name,
    unlocked: book.has('stardust', id),
    desc: s.desc,
  }));
  const shd = Object.entries(SHELL_NAMES).map(([id, s]) => ({
    name: s.name,
    unlocked: book.has('shell', id),
    desc: s.desc,
  }));
  showCollection({
    title: '雾岛图鉴',
    fish: fd,
    bottles: bd,
    stardust: sd,
    shell: shd,
    progress: { current: book.totalCount(), total: 12 + BOTTLES.length + COLLECT_POINTS.length },
  });
}

function pickBottleAt(spotId: string): void {
  const next = BOTTLES.find((b) => !unlockedBottleIds.includes(b.id)) ?? BOTTLES[0];
  if (!unlockedBottleIds.includes(next.id)) unlockedBottleIds.push(next.id);
  book.unlock('bottle', {
    id: next.id,
    name: `「${next.text.slice(0, 10)}…」`,
    meta: { text: next.text },
  });
  lastBottle = { spotId, entry: next };
  audio.playPickup();
  showLetter(
    {
      from: '海滩漂流瓶',
      title: `漂流瓶 · ${next.id.replace('bottle-', '#')}`,
      body: next.text,
      sign: next.authorHint ?? '不知是谁，把它交给了海',
    },
    () => {
      saveNow();
      if (unlockedBottleIds.length === BOTTLES.length && !book.has('bottle', 'hidden-letter')) {
        book.unlock('bottle', {
          id: 'hidden-letter',
          name: '海的信',
          meta: { text: HIDDEN_LETTER_UNLOCK.content },
        });
        showLetter({
          from: '海',
          title: '二十只瓶子之后',
          body: HIDDEN_LETTER_UNLOCK.content,
          sign: HIDDEN_LETTER_UNLOCK.unlockHint,
        });
      }
    },
  );
  hud.showToast('拾到一只漂流瓶，读到了一句小诗', 3200);
  saveNow();
}

function refreshFishingMeter(): void {
  if (fishing.state === 'idle' || fishing.state === 'caught' || fishing.state === 'escaped') {
    hideFishingMeter();
    return;
  }
  const stateText: Record<string, string> = {
    casting: '抛竿中…',
    waiting: '静静等鱼咬钩…',
    bite: '咬钩了！按 E / 交互按钮收竿！',
    reeling: '收竿中 · 指针进入绿区时按 E！',
  };
  showFishingMeter({
    state: stateText[fishing.state] ?? fishing.state,
    label: fishing.spot === 'harbor' ? '渔港' : '礁石滩',
    needle: fishing.meter.needle,
    greenLow: fishing.meter.greenLow,
    greenHigh: fishing.meter.greenHigh,
  });
}

function applyFresh(): void {
  audio.setMuted(false);
  unlockedBottleIds = [];
  lastBottle = null;
  lastCaughtFishId = null;
  fishingPlacePrompt = null;
  lastDeliveredForAudio = 0;
  book.deserialize({ fish: [], bottle: [], stardust: [], shell: [] }, (_c, id) => ({ id, name: id }));
  collect.deserialize({ picked: [] });
  hour = 10;
  timeFrozen = false;
  sky.setFogStage(0);
  sky.setLighthouseLit(false);
  hud.hideComplete();
  hideDialogue();
  hideLetter();
  hideCollection();
  hideFishingMeter();
  fishing.reset();
  fishingEndTimer = 0;
  quest.restore(0, 'pickup');
  clearSave(); // restore 会触发一次 saveNow，最后清档确保重新开始无旧存档
}

function applySave(save: NonNullable<ReturnType<typeof loadSave>>): void {
  audio.setMuted(save.muted);
  unlockedBottleIds = save.bottles.filter((id) => BOTTLES.some((b) => b.id === id));
  lastBottle = null;
  lastCaughtFishId = null;
  fishingPlacePrompt = null;
  lastDeliveredForAudio = save.quest.delivered;
  const resolver = (category: 'fish' | 'bottle' | 'stardust' | 'shell', id: string): {
    id: string;
    name: string;
    meta: Record<string, string | number>;
  } => {
    if (category === 'fish') {
      const f = fishEntryById.get(id);
      return { id, name: f?.name ?? id, meta: { desc: f?.description ?? '' } };
    }
    if (category === 'bottle') {
      if (id === 'hidden-letter') return { id, name: '海的信', meta: { text: HIDDEN_LETTER_UNLOCK.content } };
      const b = BOTTLES.find((x) => x.id === id);
      return { id, name: b ? `「${b.text.slice(0, 10)}…」` : id, meta: { text: b?.text ?? '' } };
    }
    const s = STARDUST_NAMES[id] ?? SHELL_NAMES[id];
    return { id, name: s?.name ?? id, meta: { desc: s?.desc ?? '' } };
  };
  book.deserialize(save.book, resolver);
  collect.deserialize(save.collect);
  hour = save.hour;
  timeFrozen = false;
  sky.setFogStage(save.quest.delivered);
  if (save.quest.phase === 'ending' || save.quest.phase === 'free') sky.setLighthouseLit(true);
  else sky.setLighthouseLit(false);
  hud.hideComplete();
  hideDialogue();
  hideLetter();
  hideCollection();
  hideFishingMeter();
  fishing.reset();
  fishingEndTimer = 0;
  quest.restore(save.quest.delivered, save.quest.phase);
}

function beginGame(): void {
  audio.initAudio();
  mountMuteButton();
  started = true;
  hud.hideStart();
  hud.showHud();
  saveNow();
}

/* ---------- 任务 ---------- */
const quest = new Quest({
  mailbox: world.mailboxPos,
  lighthouse: world.lighthousePos,
  islanders: islanders.list,
  setMarker: (target) => islanders.setMarker(target),
  setObjective: (text) => hud.setObjective(text),
  setProgress: (n, total) => hud.setProgress(n, total),
  showPrompt: (text) => (text === null ? hud.hidePrompt() : hud.showPrompt(text)),
  showToast: (text, ms) => {
    if (text.includes('从邮筒里取出')) {
      audio.playPickup();
      saveNow();
    }
    hud.showToast(text, ms);
  },
  showDialogue,
  showLetter,
  advanceDialogue,
  hideLetter,
  onDelivered: (n) => {
    sky.setFogStage(n);
    if (n > lastDeliveredForAudio) audio.playDeliver();
    lastDeliveredForAudio = n;
    saveNow();
  },
  showComplete: () => {
    // 七封信齐 + 登灯塔点灯：雾散日出 + 结局文案，暂停时间做演出
    sky.setLighthouseLit(true);
    hour = 6.6;
    timeFrozen = true;
    document.getElementById('ending-fog-lift')!.textContent = ENDINGS.fogLift;
    document.getElementById('ending-celebration')!.textContent = ENDINGS.celebration;
    document.getElementById('ending-free-mode')!.textContent = ENDINGS.freeMode;
    document.getElementById('ending-credits')!.textContent = ENDINGS.credits;
    hud.showComplete();
    saveNow();
  },
  onFreeMode: () => {
    hud.hideComplete();
    timeFrozen = false;
    hud.showToast(ENDINGS.freeMode.split('\n\n')[0], 5200);
    saveNow();
  },
});
controls.onE = () => {
  // 对话逐句推进 / 读信关闭 / 钓鱼收竿均走同一条 E 或触控交互按钮通道
  if (!document.getElementById('dialogue-screen')!.classList.contains('hidden')) {
    advanceDialogue();
    return;
  }
  if (!document.getElementById('letter-screen')!.classList.contains('hidden')) {
    hideLetter();
    return;
  }
  if (!document.getElementById('collection-screen')!.classList.contains('hidden')) {
    hideCollection();
    return;
  }
  if (fishing.state !== 'idle') {
    fishing.press();
    return;
  }
  if (fishingPlacePrompt) {
    fishing.start(fishingPlacePrompt.id);
    audio.playSplash();
    return;
  }
  quest.pressE();
};

/** 主线提示优先；主线无提示时按钓点距离显示「按 E 抛竿」 */
function updateFishingPrompt(): void {
  const questPromptVisible = !document.getElementById('prompt')!.classList.contains('hidden');
  const place = !questPromptVisible ? nearestFishingPlace(controls.position.x, controls.position.z) : null;
  fishingPlacePrompt = place;
  if (place) hud.showPrompt(`按 E 在「${place.label}」抛竿`);
}
document.getElementById('dialogue-screen')!.addEventListener('pointerdown', () => advanceDialogue());
document.getElementById('btn-free-mode')!.addEventListener('click', () => quest.enterFreeMode());
initTouchControls(controls); // 移动端摇杆+交互按钮（桌面自动不显示）

/* ---------- 开始界面：继续 / 重新开始 ---------- */
initUiDemo(); // 仅 ?ui-demo=... 生效，避免与 index.html 双 script 重复初始化
const savedOnBoot = loadSave();
const btnContinue = document.getElementById('btn-continue')!;
if (savedOnBoot) {
  btnContinue.classList.remove('hidden');
  document.getElementById('btn-start')!.textContent = '重新开始';
  btnContinue.addEventListener('click', () => {
    applySave(savedOnBoot);
    beginGame();
  });
}
document.getElementById('btn-start')!.addEventListener('click', () => {
  if (savedOnBoot && !window.confirm('确定清空当前存档并重新开始吗？')) return;
  applyFresh();
  beginGame();
});
document.getElementById('btn-mute')!.addEventListener('click', () => {
  setTimeout(saveNow, 0);
});
document.getElementById('btn-collection')!.addEventListener('click', () => {
  if (!started) return;
  if (document.getElementById('collection-screen')!.classList.contains('hidden')) openCollectionView();
  else hideCollection();
});
document.getElementById('btn-fishing-cancel')!.addEventListener('click', () => {
  fishing.cancel();
  hideFishingMeter();
});
window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.code === 'Tab') {
    e.preventDefault();
    if (document.getElementById('collection-screen')!.classList.contains('hidden')) openCollectionView();
    else hideCollection();
  } else if (e.code === 'Escape' && fishing.state !== 'idle') {
    fishing.cancel();
    hideFishingMeter();
  }
});
window.addEventListener('beforeunload', () => saveNow());

/* ---------- ?shot=day / ?shot=dusk / ?shot=night 复现截图机位 ----------
 *  跳过开始界面、固定时间与机位；不影响正常游玩。 */
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot === 'day' || shot === 'dusk' || shot === 'night') {
  started = true;
  timeFrozen = true;
  hud.hideStart();
  hud.showHud();
  if (shot === 'day') {
    hour = 11.3;
    controls.setSpawn(0.8, 15.5, Math.PI, 0);
    controls.cinematic = true;
    camera.position.set(25, 16, 29);
    camera.lookAt(0, 1.2, 0);
  } else if (shot === 'dusk') {
    // 黄昏近景：猫站在邮局门廊光池里（门廊灯 y2.7 距猫 1.3m，正对镜头、绿围巾可读），
    // 距邮筒 2.28m<2.6 → 底部「按 E 领取信件」提示在位；邮筒+光柱居右、招牌/灯塔入画。
    // 机位经网格搜索（.tmp-search-v2.mjs）：相机与门廊灯在猫同侧 ±60° 内 → 拍到受光面；
    // 视野走廊无近树遮挡（旧机位被 (-3.6,11.2) 阔叶树挡 40%）
    hour = 18.55;
    controls.setSpawn(0.4, 5.9, -0.67, 0);
    controls.cinematic = true;
    camera.position.set(-2.8, 2.2, 10.4);
    camera.lookAt(0.65, 1.85, 5.8);
  } else {
    hour = 22.1;
    controls.setSpawn(0.4, 5.9, -0.67, 0);
    controls.cinematic = true;
    camera.position.set(25, 15, 29);
    camera.lookAt(0, 3.0, -2);
  }
}

/* ---------- ?autotest=1 七封信主线闭环 + P1 小游戏/存档自测（无头验收用） ----------
 *  与真实游玩共用同一条代码路径：交互按钮/E → controls.fireE → controls.onE → quest.pressE，
 *  以及 quest.update；自测里手动逐拍调用，不依赖 rAF 在无头下的调度。 */
const autotest = params.get('autotest') === '1';
if (autotest) {
  started = true;
  timeFrozen = true;
  hud.hideStart();
  hud.showHud();
  runAutotest();
}

function runAutotest(): void {
  const tag = '[mist-island][autotest]';
  const failures: string[] = [];
  let checks = 0;
  const check = (name: string, ok: boolean, detail = '') => {
    checks += 1;
    console.info(`${tag} ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
    if (!ok) failures.push(name);
  };
  const el = (id: string) => document.getElementById(id)!;
  const tick = () => {
    quest.update(controls.position);
    updateFishingPrompt();
  };
  const dialogueOpen = () => !el('dialogue-screen').classList.contains('hidden');
  const letterOpen = () => !el('letter-screen').classList.contains('hidden');
  const promptText = () => el('prompt').textContent ?? '';
  // 触控交互按钮存在时优先走按钮，等价于真实手机上的按 E 路径
  const interactBtn = document.getElementById('btn-interact');
  const fireInteract = () => {
    if (interactBtn) interactBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    else controls.fireE();
  };
  const finishDialogue = () => {
    let guard = 0;
    while (dialogueOpen() && guard++ < 12) fireInteract();
    tick();
  };
  const closeLetter = () => {
    if (letterOpen()) fireInteract();
    tick();
  };

  if (params.get('touch') === '1') {
    check(
      'touch-controls-present',
      !!interactBtn && !!document.getElementById('joystick') && document.body.classList.contains('touch-mode'),
      '摇杆+交互按钮在位',
    );
  }

  check(
    'initial-state',
    quest.phase === 'pickup' && quest.delivered === 0 && el('hud-progress').textContent === '信件 0/7',
    `phase=${quest.phase} delivered=${quest.delivered} hud=${el('hud-progress').textContent}`,
  );

  const mb = world.mailboxPos;
  const standByMailbox = () => controls.setSpawn(mb.x + 1.2, mb.z + 0.9, Math.PI, 0);
  const standByNpc = (npc: (typeof islanders.list)[number]) => {
    const d = Math.hypot(npc.pos.x, npc.pos.z) || 1;
    controls.setSpawn(npc.pos.x - (npc.pos.x / d) * 1.6, npc.pos.z - (npc.pos.z / d) * 1.6, Math.PI, 0);
  };

  check('islanders-count', islanders.list.length === 7, `${islanders.list.length} 位岛民`);
  const fogDensities: number[] = [sky.fogDensity];

  for (let i = 0; i < 7; i++) {
    const npc = islanders.list[i];
    const want = i + 1;

    standByMailbox();
    tick();
    check(`pickup-prompt-${want}`, !el('prompt').classList.contains('hidden') && promptText().includes('领取信件'));
    fireInteract();
    tick();
    check(
      `pickup-letter-${want}`,
      quest.phase === 'approach' && quest.delivered === i,
      `phase=${quest.phase} target=${npc.def.name}`,
    );
    fireInteract(); // 重复按 E 不应重复领信
    tick();
    check(`no-duplicate-pickup-${want}`, quest.phase === 'approach' && quest.delivered === i);

    standByNpc(npc);
    tick();
    check(`dialogue-prompt-${want}`, promptText().includes('对话'));
    fireInteract();
    tick();
    check(
      `before-dialogue-${want}`,
      dialogueOpen() && el('dialogue-name').textContent === npc.def.name,
      `name=${el('dialogue-name').textContent}`,
    );
    finishDialogue();
    check(`handover-ready-${want}`, !dialogueOpen() && quest.phase === 'handover', `phase=${quest.phase}`);

    fireInteract();
    tick();
    check(`receiving-dialogue-${want}`, dialogueOpen() && el('dialogue-name').textContent === npc.def.name);
    finishDialogue();
    check(
      `letter-open-${want}`,
      letterOpen() && el('letter-title').textContent === npc.def.letter.title,
      `title=${el('letter-title').textContent}`,
    );
    closeLetter();

    fogDensities.push(sky.fogDensity);
    check(
      `delivered-${want}`,
      quest.delivered === want && el('hud-progress').textContent === `信件 ${want}/7`,
      `hud=${el('hud-progress').textContent} objective=${el('hud-objective').textContent}`,
    );
    check(
      `fog-notch-${want}`,
      sky.fogDensity < fogDensities[want - 1],
      `${fogDensities[want - 1].toFixed(5)} -> ${sky.fogDensity.toFixed(5)}`,
    );
    fireInteract(); // 在岛民旁重复按 E 不应重复交付
    tick();
    check(
      `no-duplicate-delivery-${want}`,
      quest.delivered === want &&
        (want === 7 ? quest.phase === 'lighting' : quest.phase === 'pickup'),
      `phase=${quest.phase}`,
    );

    if (want < 7) {
      check(`objective-next-${want}`, el('hud-objective').textContent.includes('领下一封信'));
    }
  }

  check(
    'seven-fog-notches',
    new Set(fogDensities.map((d) => d.toFixed(5))).size === 8,
    `8 档雾密度 ${fogDensities.map((d) => d.toFixed(5)).join(' / ')}`,
  );
  check(
    'lighting-phase',
    quest.phase === 'lighting' && el('hud-objective').textContent.includes('灯塔'),
    `phase=${quest.phase} objective=${el('hud-objective').textContent}`,
  );
  if (dialogueOpen()) finishDialogue(); // ENDINGS.preLighting

  controls.setSpawn(world.lighthousePos.x + 2.0, world.lighthousePos.z + 2.0, Math.PI, 0);
  tick();
  check('lighthouse-prompt', promptText().includes('点亮灯塔'));
  fireInteract();
  tick();
  const completeShown = !el('complete-screen').classList.contains('hidden');
  check('ending-triggered', quest.phase === 'ending' && completeShown, `phase=${quest.phase}`);
  check(
    'ending-texts',
    el('ending-fog-lift').textContent === ENDINGS.fogLift &&
      el('ending-celebration').textContent === ENDINGS.celebration &&
      el('ending-free-mode').textContent === ENDINGS.freeMode,
    '结局文案取自 data/endings.ts',
  );
  check(
    'lighthouse-lit-sunrise',
    sky.lighthouseLit && sky.fogDensity < 0.001 && hour === 6.6,
    `lit=${sky.lighthouseLit} fog=${sky.fogDensity.toFixed(5)} hour=${hour}`,
  );

  el('btn-free-mode').click();
  tick();
  check(
    'free-mode',
    quest.phase === 'free' && el('complete-screen').classList.contains('hidden') && !timeFrozen,
    `phase=${quest.phase} timeFrozen=${timeFrozen}`,
  );
  const posBefore = controls.position.clone();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  controls.update(0.1, true);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  check(
    'free-mode-movable',
    controls.position.distanceTo(posBefore) > 0.05,
    `moved=${controls.position.distanceTo(posBefore).toFixed(3)}`,
  );

  /* ---------- P1 收集 / 漂流瓶 / 图鉴 ---------- */
  const star = COLLECT_POINTS.find((p) => p.id.startsWith('stardust-'))!;
  controls.setSpawn(star.x + 0.3, star.z + 0.3, Math.PI, 0);
  collect.update(controls.position.x, controls.position.z);
  check('collect-stardust', collect.pickedIds.includes(star.id) && book.has('stardust', star.id), `id=${star.id}`);

  const shell = COLLECT_POINTS.find((p) => p.id.startsWith('shell-'))!;
  controls.setSpawn(shell.x + 0.3, shell.z + 0.3, Math.PI, 0);
  collect.update(controls.position.x, controls.position.z);
  check('collect-shell', collect.pickedIds.includes(shell.id) && book.has('shell', shell.id), `id=${shell.id}`);

  // 漂流瓶：推进刷新时钟后走近拾取
  let bottleGuard = 0;
  while (bottles.active.length === 0 && bottleGuard++ < 30) bottles.update(0.1);
  const bottle = bottles.active[0];
  check('bottle-spawn', !!bottle, `active=${bottles.active.length}`);
  if (bottle) {
    controls.setSpawn(bottle.x + 0.2, bottle.z + 0.2, Math.PI, 0);
    bottles.updatePlayer(controls.position.x, controls.position.z);
    check('bottle-picked', letterOpen() && !!lastBottle && unlockedBottleIds.length === 1, `id=${lastBottle?.entry.id}`);
    check(
      'bottle-poem-from-data',
      letterOpen() && el('letter-body').textContent === BOTTLES[0].text,
      `text=${el('letter-body').textContent.slice(0, 14)}…`,
    );
    closeLetter();
  }

  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab' }));
  check(
    'collection-tab-open',
    !el('collection-screen').classList.contains('hidden') &&
      el('collection-progress').textContent.includes(String(book.totalCount())),
    el('collection-progress').textContent,
  );
  el('btn-collection-close').click();
  check('collection-tab-close', el('collection-screen').classList.contains('hidden'));

  /* ---------- P1 钓鱼状态机（含钓到入图鉴） ---------- */
  const place = FISHING_PLACES.find((p) => p.id === 'harbor')!;
  controls.setSpawn(place.x, place.z, Math.PI, 0);
  tick();
  check('fishing-prompt', promptText().includes('抛竿'), `prompt=${promptText()}`);
  fireInteract();
  check('fishing-start', fishing.state === 'casting', `state=${fishing.state}`);
  let guard = 0;
  while (fishing.state !== 'bite' && guard++ < 300) fishing.update(0.02);
  check('fishing-bite', fishing.state === 'bite', `state=${fishing.state} guard=${guard}`);
  fireInteract();
  check('fishing-reeling', fishing.state === 'reeling', `state=${fishing.state}`);
  guard = 0;
  while (fishing.state === 'reeling' && guard++ < 600) {
    const m = fishing.meter;
    if (m.needle >= m.greenLow && m.needle <= m.greenHigh) fireInteract();
    else fishing.update(0.02);
  }
  const caughtFishId = lastCaughtFishId;
  check('fishing-caught', fishing.state === 'caught' && !!caughtFishId, `state=${fishing.state} fish=${caughtFishId}`);
  check(
    'fishing-book-unlocked',
    !!caughtFishId && book.has('fish', caughtFishId) && FISH_CATALOG.some((f) => f.id === caughtFishId),
    `fish=${caughtFishId} bookFish=${book.counts().fish}`,
  );
  fishing.reset();
  hideFishingMeter();

  // 脱钩分支：错过咬钩窗口
  fireInteract();
  guard = 0;
  while (fishing.state !== 'bite' && guard++ < 300) fishing.update(0.02);
  guard = 0;
  while (fishing.state === 'bite' && guard++ < 100) fishing.update(0.02);
  check('fishing-missed-bite', fishing.state === 'escaped', `state=${fishing.state}`);
  fishing.reset();
  hideFishingMeter();

  // 取消分支：收竿不卡死
  fireInteract();
  check('fishing-restart', fishing.state === 'casting');
  fishing.cancel();
  check('fishing-cancel', fishing.state === 'idle', `state=${fishing.state}`);

  /* ---------- P1 存档往返 + 重新开始清档 ---------- */
  audio.setMuted(true);
  saveNow();
  const loaded = loadSave();
  check(
    'save-written',
    !!loaded &&
      loaded.version === 1 &&
      loaded.quest.phase === 'free' &&
      loaded.quest.delivered === 7 &&
      loaded.muted === true,
    loaded ? `phase=${loaded.quest.phase} delivered=${loaded.quest.delivered} muted=${loaded.muted}` : 'null',
  );
  check(
    'save-roundtrip-content',
    !!loaded &&
      loaded.book.fish.length === book.serialize().fish.length &&
      loaded.book.stardust.length === book.serialize().stardust.length &&
      loaded.book.shell.length === book.serialize().shell.length &&
      loaded.book.bottle.length === book.serialize().bottle.length &&
      loaded.collect.picked.length === collect.serialize().picked.length &&
      loaded.bottles.length === unlockedBottleIds.length,
    loaded
      ? `fish=${loaded.book.fish.length} bottle=${loaded.book.bottle.length} star=${loaded.book.stardust.length} shell=${loaded.book.shell.length} collect=${loaded.collect.picked.length}`
      : 'null',
  );
  if (loaded) {
    applySave(loaded);
    check(
      'save-restore-stage',
      quest.phase === 'free' && quest.delivered === 7 && sky.lighthouseLit && audio.isMuted(),
      `phase=${quest.phase} delivered=${quest.delivered} lit=${sky.lighthouseLit} muted=${audio.isMuted()}`,
    );
    check(
      'save-restore-no-duplicate',
      book.totalCount() === loaded.book.fish.length + loaded.book.bottle.length + loaded.book.stardust.length + loaded.book.shell.length &&
        el('hud-progress').textContent === '信件 7/7',
      `book=${book.totalCount()} hud=${el('hud-progress').textContent}`,
    );
  }
  applyFresh();
  check(
    'restart-clears-save',
    loadSave() === null &&
      quest.phase === 'pickup' &&
      quest.delivered === 0 &&
      book.totalCount() === 0 &&
      collect.pickedIds.length === 0 &&
      !audio.isMuted(),
    `phase=${quest.phase} delivered=${quest.delivered} book=${book.totalCount()} muted=${audio.isMuted()}`,
  );

  console.info(
    `${tag} ${
      failures.length === 0
        ? `ALL PASS (${checks}/${checks})：7 信闭环 → 雾 7 档 → 灯塔结局 → 自由模式 → 收集/漂流瓶/图鉴 → 钓鱼状态机 → 存档往返/清档`
        : `FAILED (${checks - failures.length}/${checks}): ` + failures.join(', ')
    }`,
  );
}

/* ---------- 自适应 ---------- */
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------- 主循环 ---------- */
const clock = new THREE.Clock();
let t = 0;
let frames = 0;
const modalOpen = () =>
  !document.getElementById('dialogue-screen')!.classList.contains('hidden') ||
  !document.getElementById('letter-screen')!.classList.contains('hidden') ||
  !document.getElementById('collection-screen')!.classList.contains('hidden') ||
  !document.getElementById('complete-screen')!.classList.contains('hidden');

function animate(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (started && !timeFrozen) {
    hour = (hour + dt * HOURS_PER_SEC) % 24;
  }
  sky.update(hour);
  audio.setAmbience(hour);
  sea.update(t);
  const inputEnabled = started && !modalOpen() && fishing.state === 'idle';
  const speed = controls.update(dt, inputEnabled);
  if (started && speed > 0) audio.playFootstep();
  cat.update(dt, speed);
  islanders.update(dt);

  if (started && !modalOpen()) {
    if (fishing.state === 'idle') {
      quest.update(controls.position);
      updateFishingPrompt();
      collect.update(controls.position.x, controls.position.z);
      bottles.updatePlayer(controls.position.x, controls.position.z);
    } else if (fishing.state === 'caught' || fishing.state === 'escaped') {
      fishingEndTimer += dt;
      if (fishingEndTimer >= 1.4) {
        fishing.reset();
        fishingEndTimer = 0;
        hideFishingMeter();
      }
    } else {
      fishingEndTimer = 0;
      fishing.update(dt);
    }
    bottles.update(dt);
    refreshFishingMeter();
  }

  minigameView.sync(collect.active, bottles.active, fishing.state, fishing.spot, t);
  renderer.render(scene, camera);
  frames += 1;
  if (frames === 3) {
    // 启动自检标记：无头验收时以此确认游戏正常跑起来（console 只此一条 info，零 error）
    console.info('[mist-island] P0 greybox ready', { mode: shot ?? 'play', hour: +hour.toFixed(2) });
  }
  requestAnimationFrame(animate);
}
animate();
