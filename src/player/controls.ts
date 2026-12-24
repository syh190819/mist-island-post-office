import * as THREE from 'three';
import { islandHeight } from '../world/terrain';
import type { BoxCollider, CircleCollider } from '../world/props';
import type { Cat } from './cat';

const WALK_SPEED = 4.4;
const CAT_RADIUS = 0.34;
const WATER_LEVEL = 0.26; // 低于此高度视为入海，禁止通行
const CAM_DIST = 5.8;

/** WASD/方向键移动 + 鼠标拖拽转视角 + 第三人称跟随相机 + 简单碰撞 */
export class PlayerControls {
  readonly position = new THREE.Vector3(0.8, 0, 15.5);
  camYaw = 0; // 相机方位角（0 = 相机在猫南侧，看向北/-z）
  yaw = Math.PI; // 猫朝向（面向 -z）
  cinematic = false; // 截图模式：固定机位，不再跟随
  private camPitch = 0.42;
  private keys = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(
    private camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
    private cat: Cat,
    private boxes: BoxCollider[],
    private circles: CircleCollider[],
  ) {
    dom.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      this.dragging = true;
      this.lastX = ev.clientX;
      this.lastY = ev.clientY;
      dom.setPointerCapture(ev.pointerId);
    });
    dom.addEventListener('pointermove', (ev) => {
      if (!this.dragging) return;
      const dx = ev.clientX - this.lastX;
      const dy = ev.clientY - this.lastY;
      this.lastX = ev.clientX;
      this.lastY = ev.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = Math.min(1.15, Math.max(-0.02, this.camPitch + dy * 0.0042));
    });
    const stop = () => (this.dragging = false);
    dom.addEventListener('pointerup', stop);
    dom.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat) return;
      this.keys.add(ev.code);
      if (ev.code === 'KeyE') this.fireE(); // E 只在按下瞬间触发一次
    });
    window.addEventListener('keyup', (ev) => this.keys.delete(ev.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** 外部注入 E 键回调（任务交互） */
  onE: (() => void) | null = null;
  fireE(): void {
    this.onE?.();
  }

  /** 移动端虚拟摇杆注入：x 右正、y 前正，均为 -1..1 模拟量 */
  private touchX = 0;
  private touchY = 0;
  setTouchMove(x: number, y: number): void {
    this.touchX = x;
    this.touchY = y;
  }

  /** 截图/测试用：直接摆放猫 */
  setSpawn(x: number, z: number, yaw: number, camYaw: number): void {
    this.position.set(x, islandHeight(x, z), z);
    this.yaw = yaw;
    this.camYaw = camYaw;
  }

  private blocked(x: number, z: number): boolean {
    if (islandHeight(x, z) < WATER_LEVEL) return true;
    if (Math.hypot(x, z) > 22.6) return true; // 不许下海
    for (const c of this.circles) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + CAT_RADIUS) return true;
    }
    for (const b of this.boxes) {
      if (
        x > b.minX - CAT_RADIUS &&
        x < b.maxX + CAT_RADIUS &&
        z > b.minZ - CAT_RADIUS &&
        z < b.maxZ + CAT_RADIUS
      ) {
        return true;
      }
    }
    return false;
  }

  /** 返回 0..1 移动强度（给猫动画用） */
  update(dt: number, inputEnabled: boolean): number {
    let ix = 0;
    let iz = 0;
    if (inputEnabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
      ix += this.touchX;
      iz += this.touchY;
    }

    // 视线前向 F 与右向 R（由相机方位决定）
    const cy = this.camYaw;
    this.tmpForward.set(-Math.sin(cy), 0, -Math.cos(cy));
    this.tmpRight.set(Math.cos(cy), 0, -Math.sin(cy));
    const mx = this.tmpForward.x * iz + this.tmpRight.x * ix;
    const mz = this.tmpForward.z * iz + this.tmpRight.z * ix;
    const len = Math.hypot(mx, mz);
    let moving = false;
    if (len > 1e-4) {
      moving = true;
      const nx = mx / len;
      const nz = mz / len;
      // 模拟量速度：摇杆推多少走多快，键盘恒为全速
      const speed = WALK_SPEED * Math.min(1, len);
      // 轴分离移动 → 沿障碍滑动
      const stepX = this.position.x + nx * speed * dt;
      if (!this.blocked(stepX, this.position.z)) this.position.x = stepX;
      const stepZ = this.position.z + nz * speed * dt;
      if (!this.blocked(this.position.x, stepZ)) this.position.z = stepZ;
      // 平滑转身
      let d = Math.atan2(nx, nz) - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 10);
    }
    this.position.y = islandHeight(this.position.x, this.position.z);

    this.cat.group.position.copy(this.position);
    this.cat.group.rotation.y = this.yaw;

    if (!this.cinematic) {
      const cp = Math.cos(this.camPitch);
      this.lookTarget.set(this.position.x, this.position.y + 1.05, this.position.z);
      this.desired.set(
        this.lookTarget.x + Math.sin(cy) * cp * CAM_DIST,
        this.lookTarget.y + Math.sin(this.camPitch) * CAM_DIST,
        this.lookTarget.z + Math.cos(cy) * cp * CAM_DIST,
      );
      const ground = islandHeight(this.desired.x, this.desired.z) + 0.55;
      if (this.desired.y < ground) this.desired.y = ground; // 相机不入地
      this.camera.position.lerp(this.desired, 1 - Math.exp(-dt * 9));
      this.camera.lookAt(this.lookTarget);
    }
    return moving ? 1 : 0;
  }
}
