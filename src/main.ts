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
  hideLetter,
  showDialogue,
  showLetter,
} from './ui/panels';
import { ENDINGS } from './data/endings';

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

/* ---------- 任务 ---------- */
const quest = new Quest({
  mailbox: world.mailboxPos,
  lighthouse: world.lighthousePos,
  islanders: islanders.list,
  setMarker: (target) => islanders.setMarker(target),
  setObjective: (text) => hud.setObjective(text),
  setProgress: (n, total) => hud.setProgress(n, total),
  showPrompt: (text) => (text === null ? hud.hidePrompt() : hud.showPrompt(text)),
  showToast: (text, ms) => hud.showToast(text, ms),
  showDialogue,
  showLetter,
  advanceDialogue,
  hideLetter,
  onDelivered: (n) => sky.setFogStage(n),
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
  },
  onFreeMode: () => {
    hud.hideComplete();
    timeFrozen = false;
    hud.showToast(ENDINGS.freeMode.split('\n\n')[0], 5200);
  },
});
controls.onE = () => {
  // 对话逐句推进 / 读信关闭均走同一条 E 或触控交互按钮通道
  if (!document.getElementById('dialogue-screen')!.classList.contains('hidden')) {
    advanceDialogue();
    return;
  }
  if (!document.getElementById('letter-screen')!.classList.contains('hidden')) {
    hideLetter();
    return;
  }
  quest.pressE();
};
document.getElementById('dialogue-screen')!.addEventListener('pointerdown', () => advanceDialogue());
document.getElementById('btn-free-mode')!.addEventListener('click', () => quest.enterFreeMode());
initTouchControls(controls); // 移动端摇杆+交互按钮（桌面自动不显示）

/* ---------- 游戏状态 ---------- */
let started = false;
let timeFrozen = false;
let hour = 10; // 从白天开始
const HOURS_PER_SEC = 24 / 480; // 一昼夜 8 分钟（设计文档口径）

document.getElementById('btn-start')!.addEventListener('click', () => {
  started = true;
  hud.hideStart();
  hud.showHud();
});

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

/* ---------- ?autotest=1 七封信主线闭环自动自测（无头验收用） ----------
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
  const tick = () => quest.update(controls.position);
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

  console.info(
    `${tag} ${
      failures.length === 0
        ? `ALL PASS (${checks}/${checks})：7 信领送闭环 → 雾 7 档 → 灯塔结局 → 自由模式`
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
  !document.getElementById('complete-screen')!.classList.contains('hidden');

function animate(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (started && !timeFrozen) {
    hour = (hour + dt * HOURS_PER_SEC) % 24;
  }
  sky.update(hour);
  sea.update(t);
  const speed = controls.update(dt, started && !modalOpen());
  cat.update(dt, speed);
  islanders.update(dt);
  if (started) quest.update(controls.position);
  renderer.render(scene, camera);
  frames += 1;
  if (frames === 3) {
    // 启动自检标记：无头验收时以此确认游戏正常跑起来（console 只此一条 info，零 error）
    console.info('[mist-island] P0 greybox ready', { mode: shot ?? 'play', hour: +hour.toFixed(2) });
  }
  requestAnimationFrame(animate);
}
animate();
