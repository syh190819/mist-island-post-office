import * as THREE from 'three';
import type { Islander } from '../npc/islanders';
import { ENDINGS } from '../data/endings';
import type { LetterData } from '../ui/panels';

export interface QuestDeps {
  mailbox: THREE.Vector3; // 领信点（绿邮筒）
  lighthouse: THREE.Vector3; // 结局点灯点（山顶灯塔）
  islanders: Islander[]; // 与 ISLANDERS / 7 封信索引对齐
  setMarker(target: THREE.Vector3 | null): void;
  setObjective(text: string): void;
  setProgress(delivered: number, total: number): void;
  showPrompt(text: string | null): void; // null = 隐藏
  showToast(text: string, ms?: number): void;
  showComplete(): void; // 灯塔点灯后的结局演出
  showDialogue(name: string, lines: string[], onDone?: () => void): void;
  showLetter(data: LetterData, onClose?: () => void): void;
  advanceDialogue(): void;
  hideLetter(): void;
  onDelivered(delivered: number): void; // 逐封减淡雾
  onFreeMode(): void; // 离开结局界面、恢复自由行走
}

export type QuestPhase =
  | 'pickup'
  | 'approach'
  | 'dialogue'
  | 'handover'
  | 'letter'
  | 'lighting'
  | 'ending'
  | 'free';

const TOTAL = 7;

/** P1 主线：邮筒领信 → 走近岛民对话 → 交付 → 读信 → 进度 1/7..7/7 + 雾减淡一档
 *  → 七封齐后登灯塔点灯 → 结局演出 → 自由模式。每步只由对应阶段的 E 触发，不可重复领送。 */
export class Quest {
  private state: QuestPhase = 'pickup';
  private idx = 0; // 当前信件下标（也是目标岛民下标）
  private ePressed = false;

  constructor(private deps: QuestDeps) {
    this.deps.setMarker(this.deps.mailbox);
    this.deps.setProgress(0, TOTAL);
    this.deps.setObjective('去邮局门口的绿邮筒领信（跟着绿色光柱）');
  }

  pressE(): void {
    this.ePressed = true;
  }

  /** 自测/调试用：当前任务阶段与已送达数 */
  get phase(): QuestPhase {
    return this.state;
  }
  get delivered(): number {
    return this.idx;
  }
  get total(): number {
    return TOTAL;
  }

  /** 结局界面「继续在岛上散步」入口 */
  enterFreeMode(): void {
    if (this.state !== 'ending') return;
    this.state = 'free';
    this.deps.setObjective('自由模式 · 雾散了，在岛上慢慢逛吧');
    this.deps.onFreeMode();
  }

  /** 存档快照：只持久化稳定阶段，瞬时对话/读信阶段退回对应等待阶段 */
  get snapshot(): { phase: QuestPhase; delivered: number } {
    const phase: QuestPhase =
      this.state === 'dialogue' || this.state === 'letter' ? 'approach' : this.state;
    return { phase, delivered: this.idx };
  }

  /** 从存档恢复主线阶段（不重新领信/交付、不重复结算雾档） */
  restore(delivered: number, phase: QuestPhase): void {
    this.idx = Math.max(0, Math.min(TOTAL, Math.floor(delivered)));
    this.ePressed = false;
    const d = this.deps;
    d.setProgress(this.idx, TOTAL);
    d.onDelivered(this.idx);

    if (phase === 'ending') {
      this.state = 'ending';
      d.setMarker(null);
      d.setObjective('灯塔亮了，雾散了');
      d.showPrompt(null);
      d.showComplete();
    } else if (phase === 'free') {
      this.state = 'free';
      d.setMarker(null);
      d.setObjective('自由模式 · 雾散了，在岛上慢慢逛吧');
      d.showPrompt(null);
    } else if (phase === 'lighting' || this.idx >= TOTAL) {
      this.state = 'lighting';
      d.setMarker(d.lighthouse);
      d.setObjective('七封信都送到了！去山顶灯塔点灯（跟着绿色光柱）');
      d.showPrompt(null);
    } else if (phase === 'approach') {
      this.state = 'approach';
      const target = d.islanders[this.idx];
      d.setMarker(target.pos);
      d.setObjective(`把信送给「${target.def.name}」——跟着绿色光柱走`);
      d.showPrompt(null);
    } else {
      this.state = 'pickup';
      d.setMarker(d.mailbox);
      d.setObjective(this.idx === 0 ? '去邮局门口的绿邮筒领信（跟着绿色光柱）' : '回邮局门口的绿邮筒领下一封信');
      d.showPrompt(null);
    }
  }

  update(playerPos: THREE.Vector3): void {
    const d = this.deps;
    if (this.state === 'dialogue' || this.state === 'letter' || this.state === 'ending' || this.state === 'free') {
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
          this.state = 'approach';
          d.setMarker(target.pos);
          d.setObjective(`把信送给「${target.def.name}」——跟着绿色光柱走`);
          d.showToast(`从邮筒里取出了给「${target.def.name}」的信`, 3600);
          d.showPrompt(null);
        }
      } else {
        d.showPrompt(null);
      }
    } else if (this.state === 'approach') {
      const target = d.islanders[this.idx];
      const dist = Math.hypot(playerPos.x - target.pos.x, playerPos.z - target.pos.z);
      if (dist < 2.7) {
        d.showPrompt(`按 E 与「${target.def.name}」对话`);
        if (this.ePressed) {
          this.state = 'dialogue';
          d.showPrompt(null);
          d.showDialogue(target.def.name, target.def.dialogues.before, () => {
            if (this.state === 'dialogue') this.state = 'handover';
          });
        }
      } else {
        d.showPrompt(null);
      }
    } else if (this.state === 'handover') {
      const target = d.islanders[this.idx];
      const dist = Math.hypot(playerPos.x - target.pos.x, playerPos.z - target.pos.z);
      if (dist < 2.7) {
        d.showPrompt(`按 E 把信交给「${target.def.name}」`);
        if (this.ePressed) {
          this.state = 'letter';
          d.showPrompt(null);
          d.showDialogue(target.def.name, target.def.dialogues.receiving, () => {
            const letter = target.def.letter;
            d.showLetter(
              {
                from: letter.sender,
                title: letter.title,
                body: letter.body,
                sign: letter.signature,
              },
              () => this.commitDelivery(),
            );
          });
        }
      } else {
        d.showPrompt(null);
      }
    } else if (this.state === 'lighting') {
      const dist = Math.hypot(playerPos.x - d.lighthouse.x, playerPos.z - d.lighthouse.z);
      if (dist < 3.2) {
        d.showPrompt('按 E 点亮灯塔');
        if (this.ePressed) {
          this.state = 'ending';
          d.setMarker(null);
          d.setObjective('灯塔亮了，雾散了');
          d.showPrompt(null);
          d.showComplete();
        }
      } else {
        d.showPrompt(null);
      }
    }
    this.ePressed = false;
  }

  private commitDelivery(): void {
    if (this.state !== 'letter') return; // 防止重复结算
    const target = this.deps.islanders[this.idx];
    this.idx += 1;
    this.deps.setProgress(this.idx, TOTAL);
    this.deps.onDelivered(this.idx);
    this.deps.showToast(`${target.def.name}收下了「${target.def.letter.title}」· 雾又淡了一分`, 3800);
    if (this.idx >= TOTAL) {
      this.state = 'lighting';
      this.deps.setMarker(this.deps.lighthouse);
      this.deps.setObjective('七封信都送到了！去山顶灯塔点灯（跟着绿色光柱）');
      this.deps.showDialogue('猫邮差', ENDINGS.preLighting.split('\n\n'));
    } else {
      this.state = 'pickup';
      this.deps.setMarker(this.deps.mailbox);
      this.deps.setObjective('回邮局门口的绿邮筒领下一封信');
    }
  }
}
