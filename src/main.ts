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
  islanders: islanders.list,
  setMarker: (target) => islanders.setMarker(target),
  setObjective: (text) => hud.setObjective(text),
  setProgress: (n) => hud.setProgress(n, 3),
  showPrompt: (text) => (text === null ? hud.hidePrompt() : hud.showPrompt(text)),
  showToast: (text, ms) => hud.showToast(text, ms),
  showComplete: () => hud.showComplete(),
  onComplete: () => sky.setFogRelief(0.55), // 3 封信送到 → 雾散一点（呼应设定）
});
controls.onE = () => quest.pressE();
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

/* ---------- ?autotest=1 送信闭环自动自测（无头验收用） ----------
 *  与真实游玩共用同一条代码路径：fireE→pressE、quest.update——主循环里每帧
 *  调用的正是这两个函数；自测里手动逐拍调用，不依赖 rAF 在无头下的调度。 */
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
  const check = (name: string, ok: boolean, detail = '') => {
    console.info(`${tag} ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
    if (!ok) failures.push(name);
  };
  // 模拟主循环的一拍：位置更新后跑一次任务状态机
  const tick = () => quest.update(controls.position);

  check(
    'initial-state',
    quest.phase === 'pickup' && quest.delivered === 0,
    `phase=${quest.phase} delivered=${quest.delivered}`,
  );

  const mb = world.mailboxPos;
  const standByMailbox = () => controls.setSpawn(mb.x + 1.2, mb.z + 0.9, Math.PI, 0);

  standByMailbox();
  tick();
  controls.fireE();
  tick();
  check('pickup-letter-1', quest.phase === 'deliver' && quest.delivered === 0, `phase=${quest.phase}`);

  for (let i = 0; i < 3; i++) {
    const npc = islanders.list[i];
    const d = Math.hypot(npc.pos.x, npc.pos.z) || 1;
    controls.setSpawn(npc.pos.x - (npc.pos.x / d) * 1.6, npc.pos.z - (npc.pos.z / d) * 1.6, Math.PI, 0);
    tick();
    controls.fireE();
    tick();
    const want = i + 1;
    check(
      `deliver-letter-${want}`,
      quest.delivered === want && quest.phase === (want === 3 ? 'done' : 'pickup'),
      `phase=${quest.phase} delivered=${quest.delivered}`,
    );
    if (want < 3) {
      standByMailbox();
      tick();
      controls.fireE();
      tick();
      check(`pickup-letter-${want + 1}`, quest.phase === 'deliver', `phase=${quest.phase}`);
    }
  }
  const completeShown = !document.getElementById('complete-screen')!.classList.contains('hidden');
  check('complete-screen', completeShown);
  console.info(
    `${tag} ${
      failures.length === 0
        ? 'ALL PASS：领信×3 → 交付×3 → 完成结算 全链路自测通过'
        : 'FAILED: ' + failures.join(', ')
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

function animate(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (started && !timeFrozen) {
    hour = (hour + dt * HOURS_PER_SEC) % 24;
  }
  sky.update(hour);
  sea.update(t);
  const speed = controls.update(dt, started);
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
