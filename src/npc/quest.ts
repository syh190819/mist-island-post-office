import * as THREE from 'three';
import type { Islander } from '../npc/islanders';

export interface QuestDeps {
  mailbox: THREE.Vector3; // 领信点（绿邮筒）
  islanders: Islander[]; // 与信件索引对齐
  setMarker(target: THREE.Vector3 | null): void;
  setObjective(text: string): void;
  setProgress(delivered: number): void;
  showPrompt(text: string | null): void; // null = 隐藏
  showToast(text: string, ms?: number): void;
  showComplete(): void;
  onComplete(): void; // 全部送达（雾减淡）
}

const TOTAL = 3;

/** P0 送信闭环：邮筒领信 → 光柱指路 → 走近岛民按 E 交付 → 下一封。
 *  每送完一封都要回邮筒领下一封，流程始终写在 HUD 目标里。 */
export class Quest {
  private state: 'pickup' | 'deliver' | 'done' = 'pickup';
  private idx = 0; // 当前信件下标（也是目标岛民下标）
  private ePressed = false;

  constructor(private deps: QuestDeps) {
    this.deps.setMarker(this.deps.mailbox);
    this.deps.setProgress(0);
    this.deps.setObjective('去邮局门口的绿邮筒领信（跟着绿色光柱）');
  }

  pressE(): void {
    this.ePressed = true;
  }

  /** 自测用：当前任务阶段与已送达数 */
  get phase(): 'pickup' | 'deliver' | 'done' {
    return this.state;
  }
  get delivered(): number {
    return this.idx;
  }

  update(playerPos: THREE.Vector3): void {
    const d = this.deps;
    if (this.state === 'done') {
      d.showPrompt(null);
      this.ePressed = false;
      return;
    }

    if (this.state === 'pickup') {
      const dist = Math.hypot(playerPos.x - d.mailbox.x, playerPos.z - d.mailbox.z);
      if (dist < 2.6) {
        d.showPrompt('按 E 领取信件');
        if (this.ePressed) {
          const target = d.islanders[this.idx];
          this.state = 'deliver';
          d.setMarker(target.pos);
          d.setObjective(`把信送给「${target.def.name}」——跟着绿色光柱走`);
          d.showToast(`从邮筒里取出了给「${target.def.name}」的信`, 3600);
          d.showPrompt(null);
        }
      } else {
        d.showPrompt(null);
      }
    } else if (this.state === 'deliver') {
      const target = d.islanders[this.idx];
      const dist = Math.hypot(playerPos.x - target.pos.x, playerPos.z - target.pos.z);
      if (dist < 2.7) {
        d.showPrompt(`按 E 把信交给「${target.def.name}」`);
        if (this.ePressed) {
          d.showToast(`${target.def.name}：${target.def.line}`, 6000);
          this.idx += 1;
          d.setProgress(this.idx);
          d.showPrompt(null);
          if (this.idx >= TOTAL) {
            this.state = 'done';
            d.setMarker(null);
            d.setObjective('今天的信都送完了！');
            d.showComplete();
            d.onComplete();
          } else {
            this.state = 'pickup';
            d.setMarker(d.mailbox);
            d.setObjective('回邮局门口的绿邮筒领下一封信');
          }
        }
      } else {
        d.showPrompt(null);
      }
    }
    this.ePressed = false;
  }
}
