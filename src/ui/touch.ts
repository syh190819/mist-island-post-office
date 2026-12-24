/**
 * 移动端触控：左下虚拟摇杆（模拟量移动）+ 右下交互按钮（等价按 E）。
 * 相机旋转复用画布既有的 pointer 拖拽（触摸拖动右半屏即可）。
 * 仅在触摸设备显示；桌面键鼠完全不受影响。?touch=1 可强制显示（截图验收用）。
 */

export interface TouchTarget {
  setTouchMove(x: number, y: number): void;
  fireE(): void;
}

const JOY_RADIUS = 52; // 摇杆头最大偏移 px

export function initTouchControls(target: TouchTarget): void {
  const forced = new URLSearchParams(window.location.search).get('touch') === '1';
  const isTouch =
    forced ||
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window;
  if (!isTouch) return;

  document.body.classList.add('touch-mode');
  const hint = document.getElementById('hud-hint');
  if (hint) hint.textContent = '左摇杆 移动 · 拖动屏幕 转视角 · 点按钮 交互';
  const startHint = document.querySelector('#start-screen .controls');
  if (startHint) startHint.textContent = '左摇杆 移动 · 拖动屏幕 转视角 · 点按钮 交互';

  const root = document.createElement('div');
  root.id = 'touch-controls';
  root.innerHTML = `
    <div id="joystick" aria-label="移动摇杆"><div id="joystick-knob"></div></div>
    <button id="btn-interact" type="button" aria-label="交互">交互</button>
  `;
  document.body.appendChild(root);

  /* ---------- 虚拟摇杆 ---------- */
  const joy = root.querySelector<HTMLElement>('#joystick')!;
  const knob = root.querySelector<HTMLElement>('#joystick-knob')!;
  let joyPointer: number | null = null;

  const setKnob = (dx: number, dy: number) => {
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  const joyMove = (ev: PointerEvent) => {
    const rect = joy.getBoundingClientRect();
    let dx = ev.clientX - (rect.left + rect.width / 2);
    let dy = ev.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) {
      dx = (dx / len) * JOY_RADIUS;
      dy = (dy / len) * JOY_RADIUS;
    }
    setKnob(dx, dy);
    // 屏幕向上 = 前进（iz 正），向右 = 右移（ix 正）；带死区防漂移
    const nx = dx / JOY_RADIUS;
    const ny = -dy / JOY_RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < 0.14) target.setTouchMove(0, 0);
    else target.setTouchMove(nx, ny);
  };
  const joyEnd = () => {
    joyPointer = null;
    setKnob(0, 0);
    target.setTouchMove(0, 0);
  };
  joy.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    joyPointer = ev.pointerId;
    joy.setPointerCapture(ev.pointerId);
    joyMove(ev);
  });
  joy.addEventListener('pointermove', (ev) => {
    if (ev.pointerId === joyPointer) joyMove(ev);
  });
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);

  /* ---------- 交互按钮（文案跟随底部提示） ---------- */
  const btn = root.querySelector<HTMLButtonElement>('#btn-interact')!;
  btn.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    target.fireE();
  });

  const prompt = document.getElementById('prompt');
  const syncBtn = () => {
    if (!prompt) return;
    const visible = !prompt.classList.contains('hidden');
    const text = (prompt.textContent ?? '').replace(/^按\s*E\s*/, '').trim();
    btn.textContent = visible && text ? text : '交互';
    btn.classList.toggle('idle', !visible);
  };
  if (prompt) {
    new MutationObserver(syncBtn).observe(prompt, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      characterData: true,
      subtree: true,
    });
    syncBtn();
  }
}
